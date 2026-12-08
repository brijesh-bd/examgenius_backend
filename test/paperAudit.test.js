// Production-readiness audit of the Mock Paper Bank: concurrency, restart
// recovery, AI budget races, AI failures, server clock, tampering, access
// control, visibility, leakage and data integrity. Real MongoDB in its own
// database (examgenius_test_paper_audit), dropped before and after.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { fakeTranslator } from './helpers/fakeTranslator.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { AiServiceError, SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { getSyllabus, findExam } from '../src/services/examService.js';
import { mockPatterns } from '../src/data/examPatterns.js';
import { provisionSuperAdmin } from '../src/services/adminAccess.js';
import { PaperBank, scopeOf, createPaperTopUp } from '../src/services/paperBank.js';
import { GRACE_MS } from '../src/services/mockSession.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_paper_audit';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false, mocksPerDay: 1000 },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

const exam = findExam('ssc_cgl');
const pattern = mockPatterns(exam).find((p) => p.available);
const subjects = getSyllabus('ssc_cgl').subjects;
const silent = { warn() {}, log() {} };

let db;
let server;
let base;
let bank;
let papers;
let offsetMs = 0;
const clock = () => new Date(Date.now() + offsetMs);
let topUpImpl = null;
let superToken;
let paper; // published paper used by the student tests

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, raw: text };
}

const word = (n) => n.toString(26).split('').map((c) => String.fromCharCode(97 + parseInt(c, 26))).join('');
let seq = 0;
const q = (topicId, difficulty, prefix = 'Audit') => {
  const n = seq++;
  const w = word(n + 3000);
  return {
    topicId, difficulty, validation: { status: 'passed' },
    question: `${prefix} question ${w} on ${topicId}?`,
    options: [`alpha ${w}`, `beta ${w}`, `gamma ${w}`, `delta ${w}`],
    correctIndex: n % 4,
    explanation: `Reason ${w}.`,
  };
};
const levels = ['easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'easy', 'easy', 'medium', 'hard'];

let mobile = 9700000000;
async function register() {
  const m = String(mobile++);
  const r = await call('POST', '/auth/register', { name: `A ${m}`, mobile: m, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { token: r.body.token, id: r.body.user.id, mobile: m };
}

/** A second PaperBank on the same database = another server / a restarted one. */
const another = (topUp = (...a) => (topUpImpl ? topUpImpl(...a) : [])) => new PaperBank(db, { translator: fakeTranslator, bank, topUp, log: silent });

before(async () => {
  assert.ok(pattern, 'SSC CGL needs a verified pattern');
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  papers = another();
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new SampleQuestionGenerator(),
    bank,
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 20 }),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    questionReports: db.questionReports,
    adminDb: db,
    paperBank: papers,
    mockNow: clock,
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;

  for (const sec of pattern.sections) {
    const s = subjects.find((x) => x.id === sec.subjectId);
    const qs = [];
    for (let i = 0; i < sec.questions * 4; i++) qs.push(q(s.topics[i % s.topics.length].id, levels[i % 10]));
    await bank.add(qs, { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => s.id });
  }
  const sup = await register();
  await provisionSuperAdmin(db, sup.mobile);
  superToken = (await call('POST', '/auth/login', { identifier: sup.mobile, password: 'password123' })).body.token;

  // One published paper for the student tests.
  const { job } = await papers.enqueue({ patternId: pattern.id, language: 'en', count: 1 });
  await papers.runJobs();
  const id = (await papers.jobs.findOne({ _id: job._id })).produced[0];
  await papers.approve(id, 'test');
  paper = await papers.publish(id, 'test');
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

// ── Access control ───────────────────────────────────────────────────────────

test('every admin paper endpoint: 401 without login, 403 for students', async () => {
  const stu = await register();
  const routes = [
    ['GET', '/admin/papers'], ['GET', '/admin/papers/stats'], ['GET', `/admin/papers/${paper._id}`],
    ['POST', '/admin/papers/generate'], ['POST', `/admin/papers/${paper._id}/review`],
    ['POST', `/admin/papers/${paper._id}/publish`], ['POST', `/admin/papers/${paper._id}/unpublish`],
    ['POST', `/admin/papers/${paper._id}/revalidate`], ['POST', `/admin/papers/${paper._id}/questions/0/replace`],
    ['POST', `/admin/papers/${paper._id}/new-version`], ['GET', '/admin/paper-jobs'],
    ['POST', '/admin/paper-jobs/x/retry'], ['GET', '/admin/paper-config'],
    ['PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`], ['PUT', '/admin/paper-config-global'],
    ['GET', '/admin/overview'], ['GET', '/admin/users'], ['GET', '/admin/audit'], ['GET', '/admin/questions'],
  ];
  for (const [m, p] of routes) {
    assert.equal((await call(m, p, m === 'GET' ? undefined : {})).status, 401, `${m} ${p} anonymous`);
    assert.equal((await call(m, p, m === 'GET' ? undefined : {}, stu.token)).status, 403, `${m} ${p} student`);
  }
  // A forged / foreign-secret token is rejected too.
  const jwt = (await import('jsonwebtoken')).default;
  const forged = jwt.sign({ sub: stu.id, role: 'super_admin' }, 'not-the-secret');
  assert.equal((await call('GET', '/admin/papers', undefined, forged)).status, 401);
  // A role claim inside a VALID token is ignored: the role is read from the database.
  const claimed = jwt.sign({ sub: stu.id, role: 'super_admin', isAdmin: true }, config.jwtSecret);
  assert.equal((await call('GET', '/admin/papers', undefined, claimed)).status, 403);
});

// ── Jobs: concurrency, restart, retry ────────────────────────────────────────

test('parallel generate requests for one stage create exactly one job', async () => {
  const rs = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/admin/papers/generate', { patternId: pattern.id, language: 'en', count: 1 }, superToken)));
  assert.equal(rs.filter((r) => r.body.created).length, 1);
  assert.equal(new Set(rs.map((r) => r.body.job.id)).size, 1);
  assert.equal(await db.mockPaperJobs.countDocuments({ scope: scopeOf(pattern.id, 'en'), active: true }), 1);
  // Two "servers" run the queue at the same time: the job runs once.
  const jobId = rs[0].body.job.id;
  await Promise.all([another().runJobs(), another().runJobs()]);
  const j = await db.mockPaperJobs.findOne({ _id: jobId });
  assert.equal(j.status, 'succeeded');
  assert.equal(j.attempts, 1, 'claimed once');
  assert.equal(j.produced.length, 1);
  assert.equal(await db.mockPapers.countDocuments({ 'origin.jobId': jobId }), 1, 'no duplicate paper');
});

test('a job interrupted by a server restart is resumed after its lock expires', async () => {
  const now = new Date();
  await db.mockPaperJobs.insertOne({
    _id: 'job_restart', scope: scopeOf(pattern.id, 'en'), patternId: pattern.id, language: 'en', requested: 1,
    trigger: 'manual', requestedBy: 'test', retryOf: null, status: 'running', active: true, attempts: 1,
    runAfter: now, lockedUntil: new Date(now.getTime() + 60_000), produced: [], failedPapers: 0, aiQuestions: 0, error: null, log: [], createdAt: now,
  });
  // Still locked by the (dead) server: not taken yet.
  assert.equal(await another().runJobs(), 0);
  await db.mockPaperJobs.updateOne({ _id: 'job_restart' }, { $set: { lockedUntil: new Date(now.getTime() - 1000) } });
  // "Restarted" server: a brand-new PaperBank instance.
  assert.equal(await another().runJobs(), 1);
  const j = await db.mockPaperJobs.findOne({ _id: 'job_restart' });
  assert.equal(j.status, 'succeeded');
  assert.equal(j.attempts, 2);
  assert.equal(j.active, false);
});

test('a queued retry waits for its retry time', async () => {
  await db.mockPaperJobs.insertOne({
    _id: 'job_later', scope: 'x:later:en', patternId: pattern.id, language: 'en', requested: 1, trigger: 'manual',
    status: 'queued', active: true, attempts: 1, runAfter: new Date(Date.now() + 3_600_000), produced: [], log: [], createdAt: new Date(),
  });
  assert.equal(await another().runJobs(), 0);
  await db.mockPaperJobs.deleteOne({ _id: 'job_later' });
});

// ── AI budget and AI failures ────────────────────────────────────────────────

test('parallel generations can never exceed the monthly AI budget', async () => {
  await papers.setGlobalConfig({ monthlyAiQuestionBudget: 30 }, 'test');
  const used0 = await papers.aiUsedThisMonth();
  let written = 0;
  // Every Hindi section is short (no Hindi questions); the fake AI is slow so calls overlap.
  topUpImpl = async ({ exam: ex, subject, language, count }) => {
    await new Promise((r) => setTimeout(r, 30));
    written += count;
    const qs = Array.from({ length: count }, (_, i) => ({ ...q(subject.topics[i % subject.topics.length].id, 'medium', 'बजट प्रश्न') }));
    return (await bank.add(qs, { examId: ex.id, language, model: 'fake', subjectOf: () => subject.id })).map((s) => s.bankId);
  };
  try {
    const runs = await Promise.allSettled(
      Array.from({ length: 4 }, () => another().generatePaper({ patternId: pattern.id, language: 'hi', allowAi: true })),
    );
    assert.ok(runs.every((r) => r.status === 'rejected' && r.reason.code === 'INSUFFICIENT_QUESTIONS'));
    const used = (await papers.aiUsedThisMonth()) - used0;
    assert.ok(written <= 30 - used0, `AI wrote ${written} with a budget of 30`);
    assert.equal(used, written, 'the counter matches what the AI actually wrote');
    // Budget exhausted: the next run asks the AI for nothing.
    written = 0;
    await another().generatePaper({ patternId: pattern.id, language: 'hi', allowAi: true }).catch(() => {});
    assert.equal(written, 0);
  } finally {
    topUpImpl = null;
    await papers.setGlobalConfig({ monthlyAiQuestionBudget: 500 }, 'test');
  }
});

test('an AI failure mid-job: stored questions counted, the rest of the reservation returned, no duplicates on retry', async () => {
  // Real adapter: the 2nd AI call of the run fails transiently.
  let calls = 0;
  const generator = {
    async generate({ topics, difficulty, count, language }) {
      calls++;
      if (calls === 2) throw new AiServiceError('model overloaded', true);
      return {
        model: 'fake',
        questions: Array.from({ length: count }, (_, i) => ({
          ...q(topics[i % topics.length].id, difficulty, 'पुनःप्रयास प्रश्न'),
          question: `पुनःप्रयास प्रश्न ${difficulty} ${i} ${topics[i % topics.length].id}?`,
          options: [`क ${i}`, `ख ${i}`, `ग ${i}`, `घ ${i}`].map((o) => `${o} ${difficulty}`),
        })),
      };
    },
  };
  const realTopUp = createPaperTopUp({ questionGenerator: generator, bank, examsOf: () => ['ssc_cgl'], maxPerCall: 40 });
  const pb = another(realTopUp);
  const before = await pb.aiUsedThisMonth();
  const { job } = await pb.enqueue({ patternId: pattern.id, language: 'hi', count: 1 });
  await pb.runJobs();
  let j = await db.mockPaperJobs.findOne({ _id: job._id });
  assert.equal(j.status, 'queued', 'transient AI error → retried later');
  assert.equal(j.error.code, 'GENERATION_ERROR');
  const firstCall = await db.questionBank.countDocuments({ model: 'fake', 'hi.question': /^पुनःप्रयास/ });
  assert.ok(firstCall > 0);
  assert.equal(j.aiQuestions, firstCall, 'questions stored before the failure are counted');
  assert.equal((await pb.aiUsedThisMonth()) - before, firstCall, 'unused reservation was given back');

  // Retry: the generator writes the same texts again → the bank stores no duplicates.
  calls = 10;
  await db.mockPaperJobs.updateOne({ _id: job._id }, { $set: { runAfter: new Date(0) } });
  await pb.runJobs();
  j = await db.mockPaperJobs.findOne({ _id: job._id });
  const dupes = await db.questionBank.aggregate([
    { $match: { 'hi.question': { $exists: true } } }, { $group: { _id: '$fingerprint', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } },
  ]).toArray();
  assert.equal(dupes.length, 0, 'no duplicate questions in the bank');
  assert.ok(['failed', 'succeeded'].includes(j.status));
});

// ── Students: visibility, concurrency, clock, scoring ────────────────────────

test('only published papers are listed or startable (every other status is hidden)', async () => {
  const stu = await register();
  const hidden = [];
  for (const status of ['failed', 'pending_review', 'approved', 'rejected', 'unpublished']) {
    const id = `pap_hidden_${status}`;
    await db.mockPapers.insertOne({ ...paper, _id: id, status, title: `Hidden ${status}`, number: 900 + hidden.length });
    hidden.push(id);
  }
  const dash = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, stu.token);
  const listed = dash.body.patterns.flatMap((p) => p.papers.map((x) => x.id));
  for (const id of hidden) {
    assert.ok(!listed.includes(id), `${id} listed`);
    const s = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: id }, stu.token);
    assert.equal(s.body.code, 'PAPER_UNAVAILABLE', id);
  }
  assert.ok(listed.includes(paper._id));
  // Bilingual paper: listed in BOTH languages (same questions); never for other exams.
  const hi = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=hi', undefined, stu.token);
  assert.ok(hi.body.patterns.flatMap((p) => p.papers.map((x) => x.id)).includes(paper._id));
  const other = await call('GET', '/mock/dashboard?examId=rrb_ntpc&language=en', undefined, stu.token);
  assert.ok(!other.body.patterns.flatMap((p) => p.papers ?? []).some((x) => x.id === paper._id));
  const wrongExam = await call('POST', '/mock/start', { examId: 'rrb_ntpc', kind: 'full', paperId: paper._id }, stu.token);
  assert.equal(wrongExam.body.code, 'PAPER_UNAVAILABLE');
  await db.mockPapers.deleteMany({ _id: { $in: hidden } });
});

test('nothing secret leaks to students', async () => {
  const stu = await register();
  const dash = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, stu.token);
  const row = JSON.stringify(dash.body.patterns.flatMap((p) => p.papers));
  for (const k of ['correctIndex', 'explanation', '"questions"', 'validation', 'bankId', 'history']) assert.ok(!row.includes(k), k);
  const s = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: paper._id }, stu.token);
  const body = JSON.stringify(s.body);
  for (const k of ['correctIndex', 'explanation', 'aiGenerated', 'wrongReasons']) assert.ok(!body.includes(`"${k}"`), k);
  const bad = await call('POST', '/admin/papers/x/publish', {}, superToken);
  assert.ok(!bad.raw.includes('at ') || !bad.raw.includes('.js:'), 'no stack traces');
  assert.ok(!/passwordHash|jwtSecret|GEMINI/i.test(JSON.stringify((await call('GET', '/auth/me', undefined, stu.token)).body)));
});

test('many students attempt the same paper at once; each attempt is independent', async () => {
  const students = await Promise.all(Array.from({ length: 8 }, () => register()));
  const starts = await Promise.all(students.map((s, i) => call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: paper._id, requestKey: `concurrent-${i}-xyz` }, s.token)));
  assert.ok(starts.every((r) => r.status === 201));
  assert.equal(new Set(starts.map((r) => r.body.sessionId)).size, 8);
  const sessions = await db.sessions.find({ _id: { $in: starts.map((r) => r.body.sessionId) } }).toArray();
  for (const s of sessions) assert.deepEqual(s.questions.map((x) => x.bankId), paper.questions.map((x) => x.bankId));
  // Different answers → different scores, submitted in parallel.
  const subs = await Promise.all(sessions.map((s) => {
    const owner = students[starts.findIndex((r) => r.body.sessionId === s._id)];
    const k = students.indexOf(owner);
    const answers = Object.fromEntries(s.questions.slice(0, k + 1).map((x) => [x.id, x.correctIndex]));
    return call('POST', `/practice/${s._id}/submit`, { answers, timeTakenSeconds: 1 }, owner.token);
  }));
  assert.ok(subs.every((r) => r.status === 200));
  const byStudent = new Map(subs.map((r, i) => [r.body.sessionId, r.body.correct]));
  assert.equal(new Set(byStudent.values()).size, 8, 'scores are per student');
  // The same student retrying the same start request (double tap) gets ONE session.
  const one = students[0];
  const dup = await Promise.all(Array.from({ length: 3 }, () => call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: paper._id, requestKey: 'double-tap-key-1' }, one.token)));
  assert.equal(new Set(dup.map((r) => r.body.sessionId)).size, 1);
});

test('server clock: tampering ignored, autosave, resume, expiry, auto-submit, marking', async () => {
  const a = await register();
  const start = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: paper._id }, a.token);
  const sid = start.body.sessionId;
  const s = await db.sessions.findOne({ _id: sid });
  assert.equal(new Date(s.endsAt) - new Date(s.startedAt), pattern.durationMinutes * 60_000);
  assert.equal(s.mock.paperId, paper._id);

  // Answer in the open section: 3 right, 2 wrong (section 0 when sections are timed).
  const sec0 = pattern.sections[0];
  const first = s.questions.slice(0, sec0.questions);
  const answers = {};
  first.slice(0, 3).forEach((x) => { answers[x.id] = x.correctIndex; });
  first.slice(3, 5).forEach((x) => { answers[x.id] = (x.correctIndex + 1) % 4; });
  // The client also tries to give itself more time: out-of-range values are
  // rejected, and an in-range value never moves the server deadline.
  const absurd = await call('PUT', `/mock/sessions/${sid}/progress`, { answers, remainingSeconds: 999_999 }, a.token);
  assert.equal(absurd.status, 400);
  const save = await call('PUT', `/mock/sessions/${sid}/progress`, { answers, marked: [], visited: [], current: 4, remainingSeconds: 24 * 3600 }, a.token);
  assert.equal(save.status, 204);
  const after = await db.sessions.findOne({ _id: sid });
  assert.equal(String(after.endsAt), String(s.endsAt), 'deadline unchanged');

  // Resume (app restart): saved answers come back; dashboard says in progress.
  const resumed = await call('GET', `/mock/sessions/${sid}`, undefined, a.token);
  assert.deepEqual(resumed.body.progress.answers, answers);
  const d1 = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, a.token);
  const row1 = d1.body.patterns.flatMap((p) => p.papers).find((x) => x.id === paper._id);
  assert.equal(row1.attempt.status, 'in_progress');
  assert.equal(row1.attempt.sessionId, sid);

  // Time passes beyond the deadline + grace.
  offsetMs = pattern.durationMinutes * 60_000 + GRACE_MS + 5_000;
  try {
    const late = await call('PUT', `/mock/sessions/${sid}/progress`, { answers: {}, marked: [], visited: [], current: 0 }, a.token);
    assert.equal(late.body.code, 'MOCK_EXPIRED');
    const d2 = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, a.token);
    assert.equal(d2.body.patterns.flatMap((p) => p.papers).find((x) => x.id === paper._id).attempt.status, 'expired');

    // The app auto-submits; a tampered body (all correct + fake score / time) is ignored.
    const cheat = Object.fromEntries(s.questions.map((x) => [x.id, x.correctIndex]));
    const sub = await call('POST', `/practice/${sid}/submit`, { answers: cheat, timeTakenSeconds: 1, score: 9999, correct: 100, autoSubmitted: false }, a.token);
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    const r = sub.body;
    assert.equal(r.correct, 3, 'only the last saved answers count after the deadline');
    assert.equal(r.incorrect, 2);
    const expected = 3 * sec0.marksPerQuestion - 2 * sec0.negativePerQuestion;
    assert.equal(Math.round(r.score * 1000) / 1000, Math.round(expected * 1000) / 1000, 'official negative marking');
    assert.equal(r.maxScore, pattern.totalMarks);
    assert.equal(r.autoSubmitted, true);
    assert.ok(r.timeTakenSeconds >= pattern.durationMinutes * 60 && r.timeTakenSeconds <= pattern.durationMinutes * 60 + 60, 'server-measured time');
    // Section-wise scoring.
    const sj = r.subjectStats.find((x) => x.subjectId === sec0.subjectId);
    assert.equal(sj.correct, 3);
    assert.equal(sj.incorrect, 2);
    assert.equal(Math.round(sj.score * 1000), Math.round(expected * 1000));
    for (const other of r.subjectStats.filter((x) => x.subjectId !== sec0.subjectId)) assert.equal(other.score, 0);

    // Duplicate submissions (retries / double taps) return the same result.
    const again = await Promise.all(Array.from({ length: 3 }, () => call('POST', `/practice/${sid}/submit`, { answers: cheat, timeTakenSeconds: 5 }, a.token)));
    assert.ok(again.every((x) => x.body.resultId === r.resultId && x.body.score === r.score));
    assert.equal(await db.results.countDocuments({ sessionId: sid }), 1);
    // Submitted: no more autosave, session closed.
    assert.equal((await call('GET', `/mock/sessions/${sid}`, undefined, a.token)).body.code, 'MOCK_CLOSED');
  } finally {
    offsetMs = 0;
  }
});

test('a student cannot reach another student\'s attempt or result', async () => {
  const a = await register();
  const b = await register();
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: paper._id }, a.token);
  const sid = st.body.sessionId;
  assert.equal((await call('GET', `/mock/sessions/${sid}`, undefined, b.token)).status, 404);
  assert.notEqual((await call('PUT', `/mock/sessions/${sid}/progress`, { answers: {} }, b.token)).status, 204);
  assert.equal((await call('POST', `/practice/${sid}/submit`, { answers: {}, timeTakenSeconds: 1 }, b.token)).status, 404);
  const sub = await call('POST', `/practice/${sid}/submit`, { answers: {}, timeTakenSeconds: 1 }, a.token);
  assert.equal((await call('GET', `/practice/results/${sub.body.resultId}`, undefined, b.token)).status, 404);
  assert.equal((await call('GET', `/mock/results/${sub.body.resultId}/analysis`, undefined, b.token)).status, 404);
  const set = (await db.sessions.findOne({ _id: sid })).setId;
  assert.equal((await call('POST', `/library/sets/${set}/start`, {}, b.token)).status, 404);
  // A's own progress was not touched by B.
  assert.equal((await db.sessions.findOne({ _id: sid })).progress ?? null, null);
});

// ── Integrity: immutability, history, retake after unpublish ────────────────

test('unpublish / new version never change attempts or results; retake honours unpublishing', async () => {
  const a = await register();
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: paper._id }, a.token);
  const s = await db.sessions.findOne({ _id: st.body.sessionId });
  const answers = Object.fromEntries(s.questions.slice(0, 4).map((x) => [x.id, x.correctIndex]));
  const sub = await call('POST', `/practice/${s._id}/submit`, { answers, timeTakenSeconds: 1 }, a.token);
  const resultBefore = await db.results.findOne({ _id: sub.body.resultId });
  const snapshot = JSON.stringify((await db.mockPapers.findOne({ _id: paper._id })).questions);

  // In-place edits are refused by every path.
  await assert.rejects(papers.replaceQuestion(paper._id, 0, { actorId: 'test' }), (e) => e.code === 'PAPER_IMMUTABLE');
  // New version, then unpublish the original.
  const v2 = await papers.newVersion(paper._id, 'test');
  assert.equal(v2.supersedes, paper._id);
  await papers.replaceQuestion(v2._id, 0, { actorId: 'test' });
  await papers.unpublish(paper._id, 'test');
  assert.equal(JSON.stringify((await db.mockPapers.findOne({ _id: paper._id })).questions), snapshot, 'original untouched');
  assert.deepEqual(await db.results.findOne({ _id: sub.body.resultId }), resultBefore, 'result untouched');
  assert.equal((await call('GET', `/practice/results/${sub.body.resultId}`, undefined, a.token)).body.score, resultBefore.score);

  // Library "Retake" of an unpublished paper is refused (no new attempt).
  const retake = await call('POST', `/library/sets/${s.setId}/start`, {}, a.token);
  assert.equal(retake.status, 409);
  assert.equal(retake.body.code, 'PAPER_UNAVAILABLE');
  // Republished: retake works again and is a new, independent attempt.
  await papers.publish(paper._id, 'test');
  const ok = await call('POST', `/library/sets/${s.setId}/start`, {}, a.token);
  assert.equal(ok.status, 201);
  assert.notEqual(ok.body.sessionId, s._id);
  assert.equal((await db.sessions.findOne({ _id: ok.body.sessionId })).mock.paperId, paper._id);
  await db.mockPapers.deleteOne({ _id: v2._id });
});

test('status changes are race-safe: parallel publish / approve succeed once', async (t) => {
  // English-original pool: Hindi fixtures of earlier tests (odd options on
  // purpose) got English versions when their papers became bilingual.
  const hiFixtures = await db.questionBank.find({ sourceLang: 'hi', 'en.question': { $exists: true } }, { projection: { en: 1 } }).toArray();
  await db.questionBank.updateMany({ _id: { $in: hiFixtures.map((d) => d._id) } }, { $unset: { en: '' } });
  t.after(async () => { for (const d of hiFixtures) await db.questionBank.updateOne({ _id: d._id }, { $set: { en: d.en } }); });
  const { job } = await papers.enqueue({ patternId: pattern.id, language: 'en', count: 1 });
  await papers.runJobs();
  const id = (await db.mockPaperJobs.findOne({ _id: job._id })).produced[0];
  // This test is about races, not warnings: accept whatever the random pick produced.
  const ack = (await papers.get(id)).validation.warnings.map((w) => w.code);
  const appr = await Promise.allSettled(Array.from({ length: 4 }, () => another().approve(id, 'test', null, { acknowledgeWarnings: ack })));
  assert.equal(appr.filter((r) => r.status === 'fulfilled').length, 1, JSON.stringify(appr.map((r) => r.reason?.message ?? r.status)));
  const ack2 = (await papers.get(id)).validation.warnings.map((w) => w.code);
  const pub = await Promise.allSettled(Array.from({ length: 4 }, () => another().publish(id, 'test', { acknowledgeWarnings: ack2 })));
  assert.equal(pub.filter((r) => r.status === 'fulfilled').length, 1, JSON.stringify(pub.map((r) => r.reason?.code ?? r.status)));
  const p = await db.mockPapers.findOne({ _id: id });
  assert.equal(p.history.filter((h) => h.action === 'published').length, 1);
});

test('statistics match the database', async () => {
  const s = await call('GET', '/admin/papers/stats', undefined, superToken);
  for (const status of ['published', 'pending_review', 'failed', 'approved', 'rejected', 'unpublished']) {
    assert.equal(s.body.papers[status], await db.mockPapers.countDocuments({ status }), status);
  }
  assert.equal(s.body.jobs.failed, await db.mockPaperJobs.countDocuments({ status: 'failed' }));
  assert.equal(s.body.aiQuestionsThisMonth, await papers.aiUsedThisMonth());
  const top = s.body.topPapers.find((x) => x.paperId === paper._id);
  assert.equal(top.attempts, await db.sessions.countDocuments({ 'mock.paperId': paper._id }));
  const list = await call('GET', '/admin/papers?status=published', undefined, superToken);
  assert.equal(list.body.total, await db.mockPapers.countDocuments({ status: 'published' }));
  // Auto-publish stayed off throughout the audit.
  const cfg = await call('GET', '/admin/paper-config', undefined, superToken);
  assert.ok(cfg.body.scopes.every((x) => x.config.autoPublish === false));
});

test('indexes that guarantee uniqueness exist', async () => {
  const jobIdx = await db.mockPaperJobs.indexes();
  const unique = jobIdx.find((i) => i.key.scope === 1 && i.unique);
  assert.ok(unique?.partialFilterExpression?.active === true, 'one active job per scope');
  const resIdx = await db.results.indexes();
  assert.ok(resIdx.some((i) => i.key.sessionId === 1 && i.unique), 'one result per session');
  const bankIdx = await db.questionBank.indexes();
  assert.ok(bankIdx.some((i) => i.key.fingerprint === 1 && i.unique), 'no duplicate questions');
});
