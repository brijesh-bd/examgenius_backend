// Mock Paper Bank: generation → validation → review → publication → shared
// attempts; immutability, versions, jobs, replenishment, auto-publish policy.
// Real MongoDB in its own database (examgenius_test_papers).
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
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { getSyllabus, findExam } from '../src/services/examService.js';
import { mockPatterns } from '../src/data/examPatterns.js';
import { provisionSuperAdmin } from '../src/services/adminAccess.js';
import { PaperBank, validatePaper, scopeOf } from '../src/services/paperBank.js';
import { testLanguageIssues } from '../src/services/languageAudit.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_papers';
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

let db;
let server;
let base;
let bank;
let papers;
let topUpImpl = null;
let superToken;
let adminToken; // admin with 'papers' only
let studentA;
let studentB;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// Options without digits so the numeric answer-consistency check stays quiet.
const word = (n) => n.toString(26).split('').map((c) => String.fromCharCode(97 + parseInt(c, 26))).join('');
let seq = 0;
const q = (topicId, difficulty) => {
  const n = seq++;
  const w = word(n + 1000);
  return {
    topicId, difficulty, validation: { status: 'passed' },
    question: `Paper bank sample question ${w} about ${topicId}?`,
    options: [`first ${w}`, `second ${w}`, `third ${w}`, `fourth ${w}`],
    correctIndex: n % 4,
    explanation: `Because of rule ${w}.`,
  };
};

let mobile = 9500000000;
async function register() {
  const m = String(mobile++);
  const r = await call('POST', '/auth/register', { name: `P ${m}`, mobile: m, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { token: r.body.token, id: r.body.user.id, mobile: m };
}

before(async () => {
  assert.ok(pattern, 'SSC CGL needs a verified pattern for this test');
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  papers = new PaperBank(db, { translator: fakeTranslator, bank, topUp: (...a) => (topUpImpl ? topUpImpl(...a) : []), log: { warn() {} } });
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
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;

  // Enough approved English questions for several papers in every section.
  for (const sec of pattern.sections) {
    const s = subjects.find((x) => x.id === sec.subjectId);
    const qs = [];
    for (let i = 0; i < sec.questions * 3; i++) qs.push(q(s.topics[i % s.topics.length].id, ['easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'easy', 'easy', 'medium', 'hard'][i % 10]));
    await bank.add(qs, { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => s.id });
  }

  const sup = await register();
  await provisionSuperAdmin(db, sup.mobile);
  superToken = (await call('POST', '/auth/login', { identifier: sup.mobile, password: 'password123' })).body.token;
  const adm = await register();
  await call('PATCH', `/admin/users/${adm.id}/role`, { role: 'admin', permissions: ['papers'] }, superToken);
  adminToken = adm.token;
  studentA = await register();
  studentB = await register();
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

async function generateOne(language = 'en', token = adminToken) {
  const r = await call('POST', '/admin/papers/generate', { patternId: pattern.id, language, count: 1 }, token);
  assert.ok([200, 202].includes(r.status), JSON.stringify(r.body));
  await papers.runJobs();
  return papers.jobs.findOne({ _id: r.body.job.id });
}

let published; // the first published paper
let scoreA;

test('students and non-paper admins cannot use the paper admin API', async () => {
  assert.equal((await call('GET', '/admin/papers', undefined, studentA.token)).status, 403);
  assert.equal((await call('POST', '/admin/papers/generate', { patternId: pattern.id, language: 'en' }, studentA.token)).status, 403);
});

test('generation builds a complete, validated paper that waits for review', async () => {
  const job = await generateOne();
  assert.equal(job.status, 'succeeded', JSON.stringify(job.error));
  assert.equal(job.produced.length, 1);
  const p = await papers.get(job.produced[0]);
  assert.equal(p.status, 'pending_review', JSON.stringify(p.validation.errors.slice(0, 3)));
  assert.equal(p.questions.length, pattern.totalQuestions);
  assert.equal(p.validation.passed, true);
  // Pattern order and official marking per section.
  let i = 0;
  for (const sec of pattern.sections) {
    for (const x of p.questions.slice(i, i + sec.questions)) {
      assert.equal(x.subjectId, sec.subjectId);
      assert.equal(x.marks, sec.marksPerQuestion);
      assert.equal(x.negative, sec.negativePerQuestion);
    }
    i += sec.questions;
  }
  assert.equal(new Set(p.questions.map((x) => x.bankId)).size, p.questions.length);
  assert.equal(job.aiQuestions, 0, 'no AI when the bank is enough');

  // Not visible to students; cannot be started.
  const dash = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, studentA.token);
  assert.equal(dash.body.patterns.find((x) => x.id === pattern.id).papers.length, 0);
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: p._id }, studentA.token);
  assert.equal(st.status, 404);
  assert.equal(st.body.code, 'PAPER_UNAVAILABLE');

  // Admin preview includes answer keys and the report.
  const full = await call('GET', `/admin/papers/${p._id}`, undefined, adminToken);
  assert.equal(full.status, 200);
  assert.equal(typeof full.body.questions[0].correctIndex, 'number');
  assert.ok(full.body.validation);
  published = p;
});

test('publishing requires approval; reject requires a reason', async () => {
  const pub = await call('POST', `/admin/papers/${published._id}/publish`, {}, adminToken);
  assert.equal(pub.status, 409);
  assert.equal(pub.body.code, 'BAD_STATUS');
  assert.equal((await call('POST', `/admin/papers/${published._id}/review`, { action: 'reject' }, adminToken)).body.code, 'COMMENT_REQUIRED');
  const ok = await call('POST', `/admin/papers/${published._id}/review`, { action: 'approve' }, adminToken);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.status, 'approved');
  const p2 = await call('POST', `/admin/papers/${published._id}/publish`, {}, adminToken);
  assert.equal(p2.status, 200, JSON.stringify(p2.body));
  assert.equal(p2.body.status, 'published');
  const audit = await db.adminAudit.countDocuments({ targetId: published._id, action: { $in: ['paper_approved', 'paper_published'] } });
  assert.equal(audit, 2);
});

test('one published paper, independent attempts for each student', async () => {
  const dash = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, studentA.token);
  const listed = dash.body.patterns.find((x) => x.id === pattern.id).papers;
  assert.equal(listed.length, 1);
  assert.equal(listed[0].attempt.status, 'not_attempted');
  assert.equal(listed[0].questions, undefined, 'no questions in the listing');

  const a = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: published._id, requestKey: 'paperA-start-1' }, studentA.token);
  const b = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: published._id, requestKey: 'paperB-start-1' }, studentB.token);
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(b.status, 201);
  assert.notEqual(a.body.sessionId, b.body.sessionId);
  const sa = await db.sessions.findOne({ _id: a.body.sessionId });
  const sb = await db.sessions.findOne({ _id: b.body.sessionId });
  assert.deepEqual(sa.questions.map((x) => x.bankId), published.questions.map((x) => x.bankId));
  assert.deepEqual(sb.questions.map((x) => x.bankId), published.questions.map((x) => x.bankId));
  assert.equal(sa.mock.paperId, published._id);
  assert.equal(sa.mock.paperVersion, 1);
  // No answer key before submission.
  assert.equal(a.body.questions[0].correctIndex, undefined);
  assert.equal(a.body.questions[0].explanation, undefined);

  // A answers everything correctly and submits; B is still in progress.
  const answers = Object.fromEntries(sa.questions.map((x) => [x.id, x.correctIndex]));
  const sub = await call('POST', `/practice/${a.body.sessionId}/submit`, { answers, timeTakenSeconds: 100 }, studentA.token);
  assert.equal(sub.status, 200, JSON.stringify(sub.body));
  // Sectional timing: only the open section's answers count at this moment (server rule).
  assert.ok(sub.body.score > 0);
  scoreA = sub.body.score;

  const da = (await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, studentA.token)).body.patterns.find((x) => x.id === pattern.id).papers[0];
  const db2 = (await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, studentB.token)).body.patterns.find((x) => x.id === pattern.id).papers[0];
  assert.equal(da.attempt.status, 'completed');
  assert.equal(db2.attempt.status, 'in_progress');
  assert.equal(db2.attempt.sessionId, b.body.sessionId);
});

test('bilingual paper: the same questions in Hindi; a Hindi test has English only in the English section', async () => {
  const p = await papers.get(published._id);
  assert.deepEqual(p.languages, ['en', 'hi']);
  assert.equal(p.bilingual, true);
  // Every question has both versions (English Language: English text in both), same key and 4 options.
  for (const x of p.questions) {
    assert.ok(x.i18n.en && x.i18n.hi, `Q ${x.bankId} has both versions`);
    assert.equal(x.i18n.en.options.length, 4);
    assert.equal(x.i18n.hi.options.length, 4);
    if (x.subjectId === 'english') {
      assert.equal(x.fixedLang, 'en');
      assert.equal(x.i18n.hi.question, x.i18n.en.question, 'English section stays English');
    }
  }
  assert.deepEqual(testLanguageIssues(p.questions, 'hi'), []);
  assert.deepEqual(testLanguageIssues(p.questions, 'en'), []);
  // Listed for Hindi students too; a Hindi attempt gets the SAME questions in Hindi.
  const hiStudent = await register();
  const dash = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=hi', undefined, hiStudent.token);
  const row = dash.body.patterns.find((x) => x.id === pattern.id);
  assert.ok(row.papers.some((x) => x.id === published._id));
  assert.ok(row.sections.some((sec) => sec.subjectId === 'quant' && sec.name === 'गणित'), 'section names in Hindi');
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: published._id, language: 'hi' }, hiStudent.token);
  assert.equal(st.status, 201, JSON.stringify(st.body));
  assert.equal(st.body.lang, 'hi');
  const sess = await db.sessions.findOne({ _id: st.body.sessionId });
  assert.deepEqual(sess.questions.map((x) => x.bankId), p.questions.map((x) => x.bankId), 'same questions, same order');
  assert.deepEqual(sess.questions.map((x) => x.correctIndex), p.questions.map((x) => x.correctIndex));
  for (const x of st.body.questions) {
    if (x.subjectId === 'english') assert.ok(!/[ऀ-ॿ]/.test(x.question), 'English section question stays English');
    else assert.match(x.question, /[ऀ-ॿ]/, 'every other question in Hindi');
    assert.notEqual(x.section, 'Quantitative Aptitude');
  }
  assert.ok(st.body.mock.sections.every((sec) => /[ऀ-ॿ]/.test(sec.name)), 'section names in Hindi');
  // Leave attempt statistics of the later tests unchanged.
  await db.sessions.deleteMany({ _id: st.body.sessionId });
  await db.practiceSets.deleteMany({ sessionId: st.body.sessionId });
});

test('publishing is blocked while a question lacks a language; missing questions are listed', async () => {
  const v2 = await papers.newVersion(published._id, 'test');
  const ack = (await papers.get(v2._id)).validation.warnings.map((w) => w.code);
  await papers.approve(v2._id, 'test', null, { acknowledgeWarnings: ack });
  await papers.unpublish(published._id, 'test');
  // Question 0 loses its Hindi version and the AI cannot translate it.
  const q0 = v2.questions.find((x) => x.subjectId !== 'english');
  const idx = v2.questions.indexOf(q0);
  const saved = await db.questionBank.findOne({ _id: q0.bankId });
  const lang = saved.sourceLang === 'hi' ? 'en' : 'hi';
  await db.questionBank.updateOne({ _id: q0.bankId }, { $unset: { [lang]: '' } });
  const failing = { model: 'down', translate: async (args) => args.questions.map(() => ({ error: 'option_1_numbers_differ' })) };
  const blocked = new PaperBank(db, { bank, translator: failing, log: { info() {}, warn() {}, error() {} } });
  await assert.rejects(blocked.publish(v2._id, 'test', { acknowledgeWarnings: ack }), (e) => {
    assert.equal(e.code, 'TRANSLATION_MISSING');
    assert.deepEqual(e.details.questions.map((m) => [m.index, m.bankId, m.missing]), [[idx, q0.bankId, [lang]]]);
    return true;
  });
  assert.equal((await papers.get(v2._id)).status, 'approved', 'not published');
  // Translation works again → published, bilingual.
  const ok = await papers.publish(v2._id, 'test', { acknowledgeWarnings: ack });
  assert.equal(ok.status, 'published');
  assert.ok((await db.questionBank.findOne({ _id: q0.bankId }))[lang], 'translation saved to the bank');
  // Back to the original paper for the next tests.
  await papers.unpublish(v2._id, 'test');
  await papers.publish(published._id, 'test');
  await db.mockPapers.deleteOne({ _id: v2._id });
});

test('published papers are immutable; changes create a new version; history is kept', async () => {
  const rep = await call('POST', `/admin/papers/${published._id}/questions/0/replace`, {}, adminToken);
  assert.equal(rep.status, 409);
  assert.equal(rep.body.code, 'PAPER_IMMUTABLE');

  const v2 = await call('POST', `/admin/papers/${published._id}/new-version`, {}, adminToken);
  assert.equal(v2.status, 201, JSON.stringify(v2.body));
  assert.equal(v2.body.version, 2);
  assert.equal(v2.body.supersedes, published._id);
  assert.equal(v2.body.status, 'pending_review');

  // The draft copy can change; the original does not.
  const before = (await papers.get(v2.body.id)).questions[0].bankId;
  const r = await call('POST', `/admin/papers/${v2.body.id}/questions/0/replace`, {}, adminToken);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.notEqual(r.body.questions[0].bankId, before);
  assert.equal(r.body.questions[0].section, published.questions[0].section);
  assert.equal((await papers.get(published._id)).questions[0].bankId, published.questions[0].bankId);

  // Unpublish the original: no new starts, but B's attempt is still submittable.
  assert.equal((await call('POST', `/admin/papers/${published._id}/unpublish`, {}, adminToken)).status, 200);
  const again = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: published._id }, studentA.token);
  assert.equal(again.body.code, 'PAPER_UNAVAILABLE');
  const active = await db.sessions.findOne({ userId: studentB.id, 'mock.paperId': published._id });
  const sb = await call('POST', `/practice/${active._id}/submit`, { answers: {}, timeTakenSeconds: 10 }, studentB.token);
  assert.equal(sb.status, 200);
  // A's earlier result is unchanged.
  const ra = await db.results.findOne({ userId: studentA.id });
  assert.equal(ra.score, scoreA);
  // Republish.
  assert.equal((await call('POST', `/admin/papers/${published._id}/publish`, {}, adminToken)).status, 200);
});

test('a question rejected in the bank blocks approval / publication', async () => {
  const job = await generateOne();
  const p = await papers.get(job.produced[0]);
  assert.equal(p.status, 'pending_review');
  await db.questionBank.updateOne({ _id: p.questions[3].bankId }, { $set: { status: 'rejected' } });
  const ap = await call('POST', `/admin/papers/${p._id}/review`, { action: 'approve' }, adminToken);
  assert.equal(ap.status, 409);
  assert.equal(ap.body.code, 'VALIDATION_FAILED');
  assert.ok(ap.body.details.errors.some((e) => e.code === 'QUESTION_NOT_APPROVED'));
  assert.equal((await papers.get(p._id)).status, 'failed');
  // Replacing the bad question makes it reviewable again.
  const r = await call('POST', `/admin/papers/${p._id}/questions/3/replace`, {}, adminToken);
  assert.equal(r.body.status, 'pending_review', JSON.stringify(r.body.validation?.errors));
  const rj = await call('POST', `/admin/papers/${p._id}/review`, { action: 'reject', comment: 'Too many repeats' }, adminToken);
  assert.equal(rj.body.status, 'rejected');
});

test('validatePaper: structural, marking and duplicate errors', () => {
  const subjMap = new Map(subjects.map((s) => [s.id, s]));
  const qs = published.questions.map((x) => ({ ...x }));
  qs[1] = { ...qs[0] }; // duplicate
  qs[2] = { ...qs[2], marks: 99 };
  qs[4] = { ...qs[4], explanation: '' };
  const v = validatePaper(
    { ...published, questions: qs.slice(0, -1) },
    { pattern, subjects: subjMap, bankState: new Map(qs.map((x) => [x.bankId, { status: 'approved' }])) },
  );
  const codes = new Set(v.errors.map((e) => e.code));
  assert.equal(v.passed, false);
  for (const c of ['COUNT_MISMATCH', 'DUPLICATE_QUESTION', 'MARKING_MISMATCH', 'Q_NO_EXPLANATION', 'SECTION_MISMATCH']) assert.ok(codes.has(c), c);
});

test('one active job per exam stage; insufficient questions fail without AI; retry', async () => {
  // English-only pool for this test (publishing earlier papers translated some questions).
  const withHi = await db.questionBank.find({ 'hi.question': { $exists: true } }, { projection: { hi: 1 } }).toArray();
  await db.questionBank.updateMany({ _id: { $in: withHi.map((d) => d._id) } }, { $unset: { hi: '' } });
  const a = await papers.enqueue({ patternId: pattern.id, language: 'hi', count: 1 });
  const b = await papers.enqueue({ patternId: pattern.id, language: 'hi', count: 1 });
  assert.equal(a.created, true);
  assert.equal(b.created, false);
  assert.equal(b.job._id, a.job._id);
  await papers.runJobs();
  const j = await papers.jobs.findOne({ _id: a.job._id });
  assert.equal(j.status, 'failed');
  assert.equal(j.error.code, 'INSUFFICIENT_QUESTIONS');
  assert.equal(j.aiQuestions, 0);
  assert.equal(await papers.papers.countDocuments({ scope: scopeOf(pattern.id, 'hi') }), 0, 'no paper on failure');

  const list = await call('GET', '/admin/paper-jobs?status=failed', undefined, adminToken);
  assert.ok(list.body.items.some((x) => x.id === j._id));
  const rt = await call('POST', `/admin/paper-jobs/${j._id}/retry`, {}, adminToken);
  assert.equal(rt.status, 202);
  assert.equal(rt.body.job.retryOf, j._id);
  await papers.runJobs();
  for (const d of withHi) await db.questionBank.updateOne({ _id: d._id }, { $set: { hi: d.hi } });
});

test('AI top-up fills the bank only for a short section and is flagged for review', async () => {
  // English-only pool (publishing earlier papers translated some questions into Hindi).
  const withHi = await db.questionBank.find({ 'hi.question': { $exists: true } }, { projection: { hi: 1 } }).toArray();
  await db.questionBank.updateMany({ _id: { $in: withHi.map((d) => d._id) } }, { $unset: { hi: '' } });
  // A Hindi paper: no Hindi questions, so every section is short. The fake
  // top-up "writes" approved Hindi questions into the shared bank.
  let calls = 0;
  topUpImpl = async ({ exam: ex, subject, language, count }) => {
    calls++;
    const qs = [];
    for (let i = 0; i < count; i++) {
      const x = q(subject.topics[i % subject.topics.length].id, ['easy', 'medium', 'medium', 'hard'][i % 4]);
      qs.push({ ...x, question: `हिंदी प्रश्न ${x.question}`, explanation: `कारण ${x.explanation}` });
    }
    const stored = await bank.add(qs, { examId: ex.id, language, model: 'fake-ai', subjectOf: () => subject.id });
    return stored.map((s) => s.bankId);
  };
  await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/hi`, { autoPublish: true }, superToken);
  try {
    const job = await generateOne('hi');
    assert.equal(job.status, 'succeeded', JSON.stringify(job.error));
    // Every section is short in Hindi except the English Language section,
    // whose (English) questions serve Hindi papers as they are.
    const nonEnglish = pattern.sections.filter((sec) => sec.subjectId !== 'english');
    assert.ok(calls >= nonEnglish.length);
    assert.ok(job.aiQuestions >= nonEnglish.reduce((a, sec) => a + sec.questions, 0));
    const p = await papers.get(job.produced[0]);
    assert.ok(p.validation.warnings.some((w) => w.code === 'AI_GENERATED'));
    assert.equal(p.status, 'pending_review', 'AI-written papers are never auto-published');
  } finally {
    topUpImpl = null;
    await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/hi`, { autoPublish: false }, superToken);
    for (const d of withHi) await db.questionBank.updateOne({ _id: d._id }, { $set: { hi: d.hi } });
  }
});

test('auto-publish: off by default, Super Admin only, global emergency switch', async () => {
  const cfg = await call('GET', '/admin/paper-config', undefined, adminToken);
  const row = cfg.body.scopes.find((s) => s.scope === scopeOf(pattern.id, 'en'));
  assert.equal(row.config.autoPublish, false);
  assert.equal(row.config.replenishEnabled, false);
  assert.equal(cfg.body.global.autoPublishDisabled, false);

  const denied = await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { autoPublish: true }, adminToken);
  assert.equal(denied.status, 403);
  assert.equal((await call('PUT', '/admin/paper-config-global', { autoPublishDisabled: true }, adminToken)).status, 403);

  // Clean bank-only papers on a scope with auto-publish on: published automatically.
  assert.equal((await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { autoPublish: true, difficultyMix: { easy: 0.3, medium: 0.5, hard: 0.2 } }, superToken)).status, 200);
  const job = await generateOne();
  const p = await papers.get(job.produced[0]);
  const clean = p.validation.passed && p.validation.warnings.length === 0;
  assert.ok(clean, JSON.stringify(p.validation.warnings));
  assert.equal(p.status, 'published');
  assert.equal(p.autoPublished, true);

  // Emergency switch: nothing is auto-published any more.
  assert.equal((await call('PUT', '/admin/paper-config-global', { autoPublishDisabled: true }, superToken)).status, 200);
  const job2 = await generateOne();
  assert.equal(job2.status, 'succeeded', JSON.stringify(job2.error));
  assert.equal((await papers.get(job2.produced[0])).status, 'pending_review');
  await call('PUT', '/admin/paper-config-global', { autoPublishDisabled: false }, superToken);
  await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { autoPublish: false }, superToken);
});

test('replenishment queues one capped job only when published inventory is low', async () => {
  const scope = scopeOf(pattern.id, 'en');
  const published = await papers.papers.countDocuments({ scope, status: 'published' });
  const inReview = await papers.papers.countDocuments({ scope, status: { $in: ['pending_review', 'approved'] } });
  // Disabled scope: nothing.
  assert.deepEqual(await papers.replenish(), []);
  const bad = await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { minInventory: 9, targetInventory: 3 }, adminToken);
  assert.equal(bad.body.code, 'BAD_CONFIG');
  await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { replenishEnabled: true, minInventory: published + 1, targetInventory: published + inReview + 5, batchSize: 2 }, adminToken);
  const queued = await papers.replenish();
  assert.equal(queued.length, 1);
  const job = await papers.jobs.findOne({ _id: queued[0] });
  assert.equal(job.requested, 2, 'capped by the batch size');
  assert.equal(job.trigger, 'replenish');
  assert.deepEqual(await papers.replenish(), [], 'no duplicate job while one is active');
  await papers.runJobs();
  // Enough papers awaiting review: no new job.
  await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { targetInventory: published + 1, minInventory: published + 1 }, adminToken);
  assert.deepEqual(await papers.replenish(), []);
  await call('PUT', `/admin/paper-config/${encodeURIComponent(pattern.id)}/en`, { replenishEnabled: false }, adminToken);
});

test('statistics and overview count papers and attempts', async () => {
  const s = await call('GET', '/admin/papers/stats', undefined, adminToken);
  assert.equal(s.status, 200);
  assert.ok(s.body.papers.published >= 1);
  const top = s.body.topPapers.find((x) => x.paperId === published._id);
  assert.equal(top.attempts, 2);
  assert.equal(top.completed, 2);
  assert.equal(typeof top.averagePercent, 'number');
  const ov = await call('GET', '/admin/overview', undefined, adminToken);
  assert.ok(ov.body.papers.published >= 1);
  assert.ok(ov.body.papers.failedJobs >= 1);
  const list = await call('GET', '/admin/papers?status=published', undefined, adminToken);
  assert.ok(list.body.items.every((x) => x.status === 'published' && x.questions === undefined));
});

test('the existing on-the-fly full-length start still works (older app builds)', async () => {
  const r = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', patternId: pattern.id }, studentA.token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.questions.length, pattern.totalQuestions);
});
