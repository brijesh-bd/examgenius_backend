// Practice as a learning mode: approved bank only, unseen first per student,
// instant feedback, history, wrong / bookmarked / weak modes. Real MongoDB.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { BankPools } from '../src/services/bankPools.js';
import { QuestionHistory } from '../src/services/learnPractice.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { getSyllabus } from '../src/services/examService.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_learn';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25, weak: { minAttempts: 3, maxAccuracy: 0.6 } },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

let db, server, base, bank;
const quant = getSyllabus('ssc_cgl').subjects.find((s) => s.id === 'quant');
const T1 = quant.topics[0].id;
const T2 = quant.topics[1].id;
let seq = 0;
const q = (topicId, difficulty = 'easy', extra = {}) => {
  const n = seq++;
  return {
    topicId, difficulty, validation: { status: 'passed' },
    question: `Learn question ${n} on ${topicId}, what is the value?`,
    options: [`l${n}a`, `l${n}b`, `l${n}c`, `l${n}d`], correctIndex: n % 4, explanation: `Explanation ${n}.`,
    steps: ['Step one', 'Step two'], wrongReasons: ['x', 'y', 'z', 'w'], ...extra,
  };
};
const noAi = { generate: async () => { throw new Error('AI must not be called in learning practice'); } };

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
async function register(mobile) {
  const r = await call('POST', '/auth/register', { name: 'Learner', mobile, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.token;
}
const start = (token, body) => call('POST', '/learn/start', { examId: 'ssc_cgl', language: 'en', ...body }, token);
/** Answers every question of a session: right ones when [right], else wrong. */
async function answerAll(token, s, right) {
  for (const x of s.questions) {
    const doc = await db.questionBank.findOne({ 'en.question': x.question });
    const pick = right ? doc.correctIndex : (doc.correctIndex + 1) % 4;
    const r = await call('POST', `/learn/${s.sessionId}/answer`, { questionId: x.id, selectedIndex: pick }, token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
  }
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
    questionGenerator: noAi,
    bank,
    pools: new BankPools({ poolConfig: db.poolConfig, bank: db.questionBank }),
    questionHistory: new QuestionHistory(db.userQuestionHistory),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 20 }),
    sectionGenerator: noAi,
    notesGenerator: noAi,
    questionReports: db.questionReports,
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;

  const opts = { examId: 'ssc_cgl', language: 'en', examsOf: () => ['ssc_cgl'], subjectOf: () => 'quant' };
  await bank.add(Array.from({ length: 5 }, () => q(T1)), opts);
  await bank.add(Array.from({ length: 4 }, () => q(T2)), opts);
  // Never served: pending (not validated), and another exam's question.
  await bank.add([q(T1, 'easy', { validation: null, question: 'Pending question that must never be served?' })], opts);
  await bank.add([q(T1, 'easy', { question: 'Other exam question that must never be served?' })], { ...opts, examId: 'rrb_ntpc', examsOf: () => ['rrb_ntpc'] });
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('options: subjects and chapters with approved counts for this exam only', async () => {
  const token = await register('9876511111');
  const r = await call('GET', '/learn/options?examId=ssc_cgl&language=en', undefined, token);
  assert.equal(r.status, 200);
  // Learning-only subjects (Physics/Chemistry/Biology, Computer Networks) are not Practice subjects.
  const alp = await call('GET', '/learn/options?examId=rrb_alp&language=en', undefined, token);
  assert.deepEqual(alp.body.subjects.map((s) => s.id), ['quant', 'reasoning', 'general_science', 'technical']);
  const so = await call('GET', '/learn/options?examId=ibps_so_it&language=en', undefined, token);
  assert.ok(!so.body.subjects.some((s) => s.id === 'computer_networks'));
  const sub = r.body.subjects.find((s) => s.id === 'quant');
  assert.equal(sub.topics.find((t) => t.id === T1).available, 5, 'pending and other-exam questions not counted');
  assert.deepEqual(r.body.stages, []);
  assert.ok(r.body.difficulties.includes('mixed'));
});

test('chapter practice: no answers up front; instant feedback once; history recorded; no AI', async () => {
  const token = await register('9876511112');
  const r = await start(token, { mode: 'chapter', topicIds: [T1], count: 3 });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.questions.length, 3);
  assert.equal(r.body.timeLimitSeconds, null, 'learning mode has no timer');
  const text = JSON.stringify(r.body);
  assert.ok(!text.includes('correctIndex') && !text.includes('Explanation'), 'answers hidden before answering');
  assert.ok(!text.includes('must never be served'));

  const first = r.body.questions[0];
  const a1 = await call('POST', `/learn/${r.body.sessionId}/answer`, { questionId: first.id, selectedIndex: 0 }, token);
  assert.equal(a1.status, 200);
  assert.equal(typeof a1.body.correct, 'boolean');
  assert.ok(Number.isInteger(a1.body.correctIndex));
  assert.match(a1.body.explanation, /Explanation/);
  assert.equal(a1.body.wrongReasons.length, 4);
  const a2 = await call('POST', `/learn/${r.body.sessionId}/answer`, { questionId: first.id, selectedIndex: 3 }, token);
  assert.equal(a2.body.selectedIndex, 0, 'first answer wins');
  const h = await db.userQuestionHistory.find({}).toArray();
  assert.equal(h.length, 1);
  assert.equal(h[0].attempts, 1);

  // Resume returns feedback only for the answered question.
  const resumed = await call('GET', `/learn/${r.body.sessionId}`, undefined, token);
  assert.deepEqual(Object.keys(resumed.body.learn.feedback), [first.id]);
  assert.equal(resumed.body.learn.summary.attempted, 1);
});

test('unseen first; partial set says so; exhausted → explained, revision only on request', async () => {
  const token = await register('9876511113');
  const s1 = (await start(token, { mode: 'chapter', topicIds: [T1], count: 3 })).body;
  await answerAll(token, s1, true);
  const s2 = await start(token, { mode: 'chapter', topicIds: [T1], count: 3 });
  assert.equal(s2.status, 201);
  assert.equal(s2.body.questions.length, 2, 'only the 2 unseen ones');
  assert.equal(s2.body.shortBy, 1);
  const seen = new Set(s1.questions.map((x) => x.question));
  assert.ok(s2.body.questions.every((x) => !seen.has(x.question)), 'no repeat while unseen exist');
  await answerAll(token, s2.body, true);

  const s3 = await start(token, { mode: 'chapter', topicIds: [T1], count: 3 });
  assert.equal(s3.status, 409);
  assert.match(JSON.stringify(s3.body), /UNSEEN_EXHAUSTED/);
  const s4 = await start(token, { mode: 'chapter', topicIds: [T1], count: 3, allowRepeat: true });
  assert.equal(s4.status, 201);
  assert.equal(s4.body.learn.repeats, 3);

  // Another student still gets every question (one student's history hides nothing from others).
  const other = await register('9876511114');
  const o = await start(other, { mode: 'chapter', topicIds: [T1], count: 5 });
  assert.equal(o.body.questions.length, 5);
});

test('wrong / bookmarked modes use only the student\'s own list', async () => {
  const token = await register('9876511115');
  let r = await start(token, { mode: 'wrong' });
  assert.equal(r.status, 409);
  const s = (await start(token, { mode: 'chapter', topicIds: [T2], count: 2 })).body;
  await answerAll(token, s, false);
  const b = await call('POST', `/learn/${s.sessionId}/bookmark`, { questionId: s.questions[0].id, bookmarked: true }, token);
  assert.equal(b.status, 200);

  r = await start(token, { mode: 'wrong', count: 10 });
  assert.equal(r.status, 201);
  assert.deepEqual(new Set(r.body.questions.map((x) => x.question)), new Set(s.questions.map((x) => x.question)));
  r = await start(token, { mode: 'bookmarked', count: 10 });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body.questions.map((x) => x.question), [s.questions[0].question]);
  assert.equal(r.body.learn.bookmarks.length, 1);
});

test('weak topics need enough attempts; performance totals and accuracy', async () => {
  const token = await register('9876511116');
  const s = (await start(token, { mode: 'chapter', topicIds: [T2], count: 2 })).body;
  await answerAll(token, s, false);
  let r = await start(token, { mode: 'weak' });
  assert.equal(r.status, 409, '2 attempts are not enough to call a topic weak');
  assert.match(JSON.stringify(r.body), /NO_WEAK_TOPICS/);
  const s2 = (await start(token, { mode: 'chapter', topicIds: [T2], count: 2 })).body;
  await answerAll(token, s2, false);

  const p = await call('GET', '/learn/performance?examId=ssc_cgl', undefined, token);
  assert.equal(p.status, 200);
  assert.equal(p.body.total.attempts, 4);
  assert.equal(p.body.total.accuracy, 0);
  assert.deepEqual(p.body.weakTopics.map((w) => w.topicId), [T2]);
  r = await start(token, { mode: 'weak', allowRepeat: true, count: 4 });
  assert.equal(r.status, 201, JSON.stringify(r.body));

  const fin = await call('POST', `/learn/${s2.sessionId}/finish`, {}, token);
  assert.deepEqual(fin.body, { total: 2, attempted: 2, correct: 0, incorrect: 2, accuracy: 0 });
});

test('a submitted bank practice test also feeds the history (once)', async () => {
  const token = await register('9876511117');
  const g = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [T2], difficulty: 'easy', count: 2, language: 'en', source: 'bank' }, token);
  assert.equal(g.status, 201, JSON.stringify(g.body));
  const answers = Object.fromEntries(g.body.questions.map((x) => [x.id, 0]));
  for (let i = 0; i < 2; i++) {
    const r = await call('POST', `/practice/${g.body.sessionId}/submit`, { answers, timeTakenSeconds: 30 }, token);
    assert.equal(r.status, 200);
  }
  const userId = (await db.users.findOne({ mobile: '9876511117' }))._id;
  const rows = await db.userQuestionHistory.find({ userId }).toArray();
  assert.equal(rows.length, 2);
  assert.ok(rows.every((x) => x.attempts === 1));
});

test('chapter mode with a nodeId: parents refused (NOT_LEAF); one leaf accepted with leaf + ancestor scope', async () => {
  const token = await register('9876519999');
  const { syllabusFor } = await import('../src/data/syllabusTrees/index.js');
  const tree = syllabusFor('ssc_cgl', 'quant');
  const chapter = tree.chapters('ssc_cgl')[0];
  const parent = await start(token, { mode: 'chapter', nodeId: chapter.nodeId, subjectId: 'quant', count: 2 });
  assert.deepEqual([parent.status, parent.body.code], [400, 'NOT_LEAF']);
  const leaf = tree.leafIds('ssc_cgl', chapter.nodeId)[0];
  const r = await start(token, { mode: 'chapter', nodeId: leaf, subjectId: 'quant', count: 2 });
  // No bank questions exist for this leaf's practice topic in the fixtures: validated, then "empty".
  assert.notEqual(r.status, 400, JSON.stringify(r.body));
});
