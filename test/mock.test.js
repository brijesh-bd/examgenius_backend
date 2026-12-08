// Universal mock tests + shared-bank moderation, against a real local MongoDB
// (own database examgenius_test_mock, dropped before and after).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank, qualityIssues } from '../src/services/questionBank.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { getSyllabus, findExam, listCategories } from '../src/services/examService.js';
import { levelPlan } from '../src/services/mockTests.js';
import { mockPatterns } from '../src/data/examPatterns.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_mock';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

let db;
let server;
let base;
let bank;
const PASSED = { status: 'passed' };
const cgl = findExam('ssc_cgl');
const cglSubjects = getSyllabus('ssc_cgl').subjects;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

let seq = 0;
const q = (topicId, difficulty, extra = {}) => {
  const n = seq++;
  return {
    topicId, difficulty, validation: PASSED,
    question: `Mock bank question number ${n} about topic ${topicId}?`,
    options: [`opt ${n} a`, `opt ${n} b`, `opt ${n} c`, `opt ${n} d`],
    correctIndex: n % 4,
    explanation: 'Worked explanation.',
    ...extra,
  };
};

async function register(mobile) {
  const r = await call('POST', '/auth/register', { name: 'Mock Student', mobile, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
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
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;

  // Shared bank seeded by "other students": 30 approved English questions per
  // CGL subject (10 per level), spread over its chapters.
  for (const s of cglSubjects) {
    const qs = [];
    for (let i = 0; i < 30; i++) qs.push(q(s.topics[i % s.topics.length].id, ['easy', 'medium', 'hard'][i % 3]));
    await bank.add(qs, { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => s.id });
  }
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('quality checks: structure, answer key, language; pending unless validated', async () => {
  assert.deepEqual(qualityIssues(q('t', 'easy'), 'en'), []);
  assert.ok(qualityIssues({ ...q('t', 'easy'), correctIndex: 7 }, 'en').includes('bad_answer_key'));
  assert.ok(qualityIssues({ ...q('t', 'easy'), options: ['a', 'A', 'b', 'c'] }, 'en').includes('duplicate_options'));
  assert.ok(qualityIssues(q('t', 'easy'), 'hi').includes('language_mismatch'));
  assert.deepEqual(qualityIssues({ ...q('t', 'easy'), question: 'प्रतिशत का सूत्र क्या है? (उत्तर चुनें)' }, 'hi'), []);

  const topic = cglSubjects[0].topics[0].id;
  const [unvalidated] = await bank.add([q(topic, 'easy', { validation: null })], { examId: 'ssc_cgl', language: 'en' });
  const doc = await db.questionBank.findOne({ _id: unvalidated.bankId });
  assert.equal(doc.status, 'pending');
  assert.ok(doc.qualityIssues.includes('not_validated'));
  assert.equal(doc.userId, undefined, 'no personal data in the shared bank');

  // Same text, different options → near duplicate of a stored question: not saved.
  const before = await db.questionBank.countDocuments({ topicId: topic });
  const twin = { ...q(topic, 'easy'), question: doc.en.question, options: ['w', 'x', 'y', 'z'] };
  const stored = await bank.add([twin], { examId: 'ssc_cgl', language: 'en' });
  assert.deepEqual(stored, [], 'near-duplicate skipped');
  assert.equal(await db.questionBank.countDocuments({ topicId: topic }), before);
});

test('patterns: verified SSC CGL is usable; unverified railway is not; SSC JE has one stage per engineering part', () => {
  const [p] = mockPatterns(cgl);
  assert.equal(p.available, true);
  assert.equal(p.totalQuestions, 100);
  assert.equal(p.durationMinutes, 60);
  assert.ok(p.sections.every((s) => s.marksPerQuestion === 2 && s.negativePerQuestion === 0.5));
  assert.equal(mockPatterns(findExam('rrb_ntpc'))[0].unavailableReason, 'NOT_VERIFIED');
  // SSC JE: the engineering part follows the part opted → one stage per part, each mapped to its subject.
  const je = mockPatterns(findExam('ssc_je'));
  assert.deepEqual(je.map((x) => x.stage), ['Paper-I (Civil)', 'Paper-I (Electrical)', 'Paper-I (Mechanical)']);
  assert.deepEqual(je.map((x) => x.sections[2].subjectId), ['je_civil', 'je_electrical', 'je_mechanical']);
  assert.ok(je.every((x) => x.available));
  // New objective stages read from the official notices on 2026-12-08 (MCQ parts only).
  const stage = (id, s) => mockPatterns(findExam(id)).find((x) => x.stage === s);
  assert.deepEqual(
    [stage('ssc_cgl', 'Tier-II Paper-I'), stage('ssc_chsl', 'Tier-II')].map((x) => [x.available, x.totalQuestions, x.totalMarks, x.durationMinutes, x.sectionalTiming]),
    [[true, 150, 450, 135, true], [true, 135, 405, 135, true]],
  );
  assert.ok(stage('ssc_cgl', 'Tier-II Paper-I').sections.every((s) => s.marksPerQuestion === 3 && s.negativePerQuestion === 1));
  assert.deepEqual([stage('ibps_po', 'Mains'), stage('ibps_clerk', 'Mains')].map((x) => [x.totalQuestions, x.totalMarks, x.durationMinutes]), [[170, 200, 160], [160, 200, 125]]);
  for (const id of ['ibps_rrb_po', 'ibps_rrb_clerk']) {
    assert.equal(stage(id, 'Mains').sections[3].subjectId, 'english');
    assert.equal(stage(id, 'Mains (Hindi Language)').sections[3].subjectId, 'hindi');
  }
  // RRB NTPC CBT-2: stage listed, figures not yet read from an official CEN → not ready.
  assert.deepEqual(stage('rrb_ntpc', 'CBT-2').problems, ['NOT_VERIFIED', 'NO_SECTIONS']);
  // Only RRB Technician Gr-I Signal still has sections without a syllabus subject (no such subject yet).
  for (const c of listCategories()) for (const e of c.exams) {
    for (const p of mockPatterns(e)) assert.ok(!p.problems.includes('UNMAPPED_SECTION') || e.id === 'rrb_tech_gr1_signal', `${e.id} ${p.stage}`);
  }
  // IBPS/SBI: penalty clause read from the official notifications on 2026-12-04
  // (negativeVerified) → enabled, with the penalty as a quarter of each question's marks.
  for (const id of ['ibps_po', 'ibps_clerk', 'ibps_rrb_po', 'ibps_rrb_clerk', 'ibps_so_it', 'sbi_po', 'sbi_clerk']) {
    for (const p of mockPatterns(findExam(id))) {
      assert.equal(p.available, true, id);
      assert.ok(p.source.verifiedOn && p.source.title, id);
      for (const s of p.sections) assert.ok(Math.abs(s.negativePerQuestion * 4 - s.marksPerQuestion) < 0.001, id);
    }
  }
  // IBPS RRB SO IT: no official section table read yet → still not verified.
  assert.equal(mockPatterns(findExam('ibps_rrb_so_it'))[0].unavailableReason, 'NOT_VERIFIED');
  // Railway: only Station Master (read from its CEN) is enabled.
  for (const id of ['rrb_ntpc', 'rrb_group_d', 'rrb_alp', 'rrb_je', 'rrb_tech_gr1_signal', 'rrb_tech_gr3']) {
    assert.equal(mockPatterns(findExam(id))[0].available, false, id);
  }
  assert.equal(mockPatterns(findExam('rrb_station_master'))[0].available, true);
  assert.deepEqual(levelPlan('mixed', 25), [['easy', 8], ['medium', 12], ['hard', 5]]);
});

test('first-time student: dashboard counts come from the shared bank', async () => {
  const { token } = await register('9000000001');
  const r = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=en', undefined, token);
  assert.equal(r.status, 200);
  assert.equal(r.body.subjects.length, cglSubjects.length);
  for (const s of r.body.subjects) assert.equal(s.available.total, 30, s.id);
  assert.equal(r.body.patterns[0].available, true);
  assert.equal(r.body.activeSessionId, null);
  // Learning-only subjects (Computer Networks, Physics/Chemistry/Biology) are never mock sections;
  // the exams keep exactly their previous mock subjects (General Science, Professional Knowledge …).
  const gd = await call('GET', '/mock/dashboard?examId=rrb_group_d&language=en', undefined, token);
  assert.deepEqual(gd.body.subjects.map((s) => s.id), ['quant', 'reasoning', 'general_science', 'general_awareness']);
  const so = await call('GET', '/mock/dashboard?examId=ibps_so_it&language=en', undefined, token);
  assert.deepEqual(so.body.subjects.map((s) => s.id), ['reasoning', 'english', 'quant', 'professional_it']);
  // Hindi: these questions have no Hindi version yet, except the English
  // Language section, whose English questions are used in Hindi tests as they are.
  const hi = await call('GET', '/mock/dashboard?examId=ssc_cgl&language=hi', undefined, token);
  assert.equal(hi.body.totalAvailable, 30);
  assert.equal(hi.body.subjects.find((s) => s.id === 'english').available.total, 30);
  assert.equal(hi.body.subjects.find((s) => s.id === 'english').languageMode, 'english_only');
});

test('full-length test: pattern, marking, no answers, no duplicates, scoring, Library, retake', async () => {
  const { token } = await register('9000000002');
  const start = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', language: 'en', difficulty: 'mixed', requestKey: 'full-key-0001' }, token);
  assert.equal(start.status, 201, JSON.stringify(start.body));
  const s = start.body;
  assert.equal(s.questions.length, 100);
  assert.equal(s.timeLimitSeconds, 3600);
  assert.equal(s.mock.kind, 'full');
  assert.equal(s.mock.totalMarks, 200);
  assert.equal(s.mock.sections.length, 4);
  for (const x of s.questions) {
    assert.equal(x.correctIndex, undefined);
    assert.equal(x.explanation, undefined);
    assert.equal(x.marks, 2);
  }
  const stored = await db.sessions.findOne({ _id: s.sessionId });
  assert.equal(new Set(stored.questions.map((x) => x.bankId)).size, 100, 'no duplicate questions');
  // Free plan (maxQuestionsPerSet 30) still gets a 100-question mock, and no
  // AI/daily-set quota is used: mock access is a separate entitlement.
  assert.equal((await call('GET', '/auth/me', undefined, token)).body.user?.plan ?? 'free', 'free');
  assert.equal(await db.usage.countDocuments({}), 0, 'mock tests never touch generation quota');

  // Same requestKey → same test (no second set).
  const again = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', language: 'en', requestKey: 'full-key-0001' }, token);
  assert.equal(again.body.sessionId, s.sessionId);

  // Answer: first 10 correct, next 4 wrong → 10×2 − 4×0.5 = 18.
  const answers = {};
  stored.questions.slice(0, 10).forEach((x) => (answers[x.id] = x.correctIndex));
  stored.questions.slice(10, 14).forEach((x) => (answers[x.id] = (x.correctIndex + 1) % 4));
  const sub = await call('POST', `/practice/${s.sessionId}/submit`, { answers, timeTakenSeconds: 1200 }, token);
  assert.equal(sub.status, 200);
  assert.equal(sub.body.score, 18);
  assert.equal(sub.body.maxScore, 200);
  assert.equal(sub.body.correct, 10);
  assert.equal(sub.body.incorrect, 4);
  assert.equal(sub.body.unattempted, 86);
  assert.equal(sub.body.mockKind, 'full');
  assert.equal(sub.body.subjectStats.length, 4);
  assert.equal(sub.body.reviews[0].correctIndex, stored.questions[0].correctIndex, 'answers only after submit');

  // History + Library integration.
  const hist = await call('GET', '/mock/history?examId=ssc_cgl', undefined, token);
  assert.equal(hist.body.total, 1);
  assert.equal(hist.body.items[0].kind, 'mock');
  assert.equal(hist.body.items[0].stats.attempts, 1);
  const practiceOnly = await call('GET', '/library/sets?category=ssc&kind=practice', undefined, token);
  assert.equal(practiceOnly.body.total, 0);

  // Retake: same questions, same pattern timing and marking.
  const retake = await call('POST', `/library/sets/${hist.body.items[0].id}/start`, {}, token);
  assert.equal(retake.status, 201);
  assert.equal(retake.body.timeLimitSeconds, 3600);
  assert.equal(retake.body.mock.kind, 'full');
  assert.equal(retake.body.questions[0].marks, 2);
});

test('insufficient questions: count shown, never a silent smaller test; accept available', async () => {
  const { token } = await register('9000000003');
  const subj = cglSubjects[0];
  const r = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'subject', subjectIds: [subj.id], count: 50, language: 'en', difficulty: 'easy' }, token);
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'MOCK_INSUFFICIENT');
  assert.equal(r.body.details.available, 10);
  assert.equal(r.body.details.requested, 50);

  const ok = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'subject', subjectIds: [subj.id], count: 50, language: 'en', difficulty: 'easy', acceptAvailable: true }, token);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.questions.length, 10);

  // Full-length on an unverified pattern is refused.
  const ntpc = await call('POST', '/mock/start', { examId: 'rrb_ntpc', kind: 'full', language: 'en' }, token);
  assert.equal(ntpc.status, 409);
  assert.equal(ntpc.body.code, 'PATTERN_UNAVAILABLE');
});

test('chapter and custom tests, custom duration; chapters must match the exam', async () => {
  const { token } = await register('9000000004');
  const [a, b] = cglSubjects;
  await bank.add(Array.from({ length: 6 }, () => q(a.topics[0].id, 'medium')), { examId: 'ssc_cgl', language: 'en', subjectOf: () => a.id });
  const ch = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: [a.topics[0].id], count: 5, language: 'en' }, token);
  assert.equal(ch.status, 201, JSON.stringify(ch.body));
  assert.ok(ch.body.questions.every((x) => x.topicId === a.topics[0].id));

  const custom = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'custom', subjectIds: [a.id, b.id], count: 20, durationMinutes: 15, language: 'en', difficulty: 'mixed' }, token);
  assert.equal(custom.status, 201, JSON.stringify(custom.body));
  assert.equal(custom.body.questions.length, 20);
  assert.equal(custom.body.timeLimitSeconds, 900);
  assert.deepEqual(new Set(custom.body.questions.map((x) => x.subjectId)), new Set([a.id, b.id]));

  const bad = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: ['no.such.topic'], language: 'en' }, token);
  assert.equal(bad.status, 400);
});

test('autosave and resume; closed after submit', async () => {
  const { token } = await register('9000000005');
  const s = (await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'subject', subjectIds: [cglSubjects[1].id], count: 5, language: 'en' }, token)).body;
  const first = s.questions[0].id;
  const save = await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: { [first]: 2 }, marked: [first], visited: [first], current: 1, remainingSeconds: 200 }, token);
  assert.equal(save.status, 204);
  const dash = await call('GET', '/mock/dashboard?examId=ssc_cgl', undefined, token);
  assert.equal(dash.body.activeSessionId, s.sessionId);
  const resumed = await call('GET', `/mock/sessions/${s.sessionId}`, undefined, token);
  assert.equal(resumed.body.progress.answers[first], 2);
  assert.equal(resumed.body.progress.remainingSeconds, 200);
  assert.deepEqual(resumed.body.progress.marked, [first]);

  await call('POST', `/practice/${s.sessionId}/submit`, { answers: { [first]: 2 }, timeTakenSeconds: 100 }, token);
  assert.equal((await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: {} }, token)).status, 409);
  assert.equal((await call('GET', `/mock/sessions/${s.sessionId}`, undefined, token)).status, 409);
  const after = await call('GET', '/mock/dashboard?examId=ssc_cgl', undefined, token);
  assert.equal(after.body.activeSessionId, null);
});

test('reports pull a question back for review; admin approves/rejects; rejected never served', async () => {
  const students = [];
  for (const m of ['9000000011', '9000000012', '9000000013']) students.push(await register(m));
  let target;
  const chapter = cglSubjects[2].topics[0].id;
  await bank.add(Array.from({ length: 6 }, () => q(chapter, 'medium')), { examId: 'ssc_cgl', language: 'en', subjectOf: () => cglSubjects[2].id });
  for (const { token } of students) {
    const s = (await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: [cglSubjects[2].topics[0].id], count: 5, language: 'en', acceptAvailable: true }, token)).body;
    const stored = await db.sessions.findOne({ _id: s.sessionId });
    target ??= stored.questions[0].bankId;
    const qid = stored.questions.find((x) => x.bankId === target)?.id;
    if (!qid) continue; // this student did not get it
    assert.equal((await call('POST', '/mock/questions/report', { sessionId: s.sessionId, questionId: qid, reason: 'wrong_answer' }, token)).status, 204);
  }
  const reported = await db.questionBank.findOne({ _id: target });
  const reportCount = await db.questionReports.countDocuments({ bankId: target });
  assert.equal(reported.reportCount, reportCount);
  if (reportCount >= 3) assert.equal(reported.status, 'pending');

  // Admin only.
  const [student] = students;
  assert.equal((await call('GET', '/admin/questions', undefined, student.token)).status, 403);
  await db.users.updateOne({ _id: student.user.id }, { $set: { role: 'admin' } });
  const queue = await call('GET', '/admin/questions?status=pending', undefined, student.token);
  assert.equal(queue.status, 200);
  assert.ok(queue.body.total >= 1);
  assert.equal(queue.body.items[0].fingerprint, undefined);

  const rej = await call('POST', `/admin/questions/${target}/review`, { action: 'reject' }, student.token);
  assert.equal(rej.body.status, 'rejected');
  const practiceRows = await bank.pick({ topicIds: [reported.topicId], difficulty: reported.difficulty, language: 'en', count: 50 });
  assert.ok(!practiceRows.some((x) => x.bankId === target), 'rejected never served in practice');
  const mockRows = await bank.pickEligible({ topicIds: [reported.topicId], language: 'en', count: 50 });
  assert.ok(!mockRows.some((x) => x.bankId === target), 'rejected never served in mocks');

  const fix = await call('POST', `/admin/questions/${target}/review`, { action: 'approve', correctIndex: 1 }, student.token);
  assert.equal(fix.body.status, 'approved');
  assert.equal(fix.body.correctIndex, 1);
});

test('daily mock limit: independent sets until the plan limit; a failed test gives its slot back', async () => {
  config.plans.free.mocksPerDay = 2;
  try {
    const token = (await register('9411100099')).token;
    const body = (key) => ({ examId: 'ssc_cgl', kind: 'full', language: 'en', difficulty: 'mixed', requestKey: key });
    const a = await call('POST', '/mock/start', body('limit-key-0001'), token);
    assert.equal(a.status, 201, JSON.stringify(a.body));
    // Same requestKey again = the same test, not a second slot.
    assert.equal((await call('POST', '/mock/start', body('limit-key-0001'), token)).body.sessionId, a.body.sessionId);
    // A test that cannot be built does not use a slot.
    const bad = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: ['no.such.topic'], language: 'en' }, token);
    assert.equal(bad.status, 400);
    const b = await call('POST', '/mock/start', body('limit-key-0002'), token);
    assert.equal(b.status, 201);
    assert.notEqual(b.body.sessionId, a.body.sessionId, 'independent second set');
    const c = await call('POST', '/mock/start', body('limit-key-0003'), token);
    assert.equal(c.status, 403);
    assert.equal(c.body.code, 'DAILY_MOCKS');
  } finally {
    delete config.plans.free.mocksPerDay;
  }
});
