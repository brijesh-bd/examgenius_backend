// Mock tests: stored questions first, AI only for the shortfall (MOCK_AI_TOPUP_MAX),
// against a real local MongoDB (own database, dropped before and after).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { getSyllabus } from '../src/services/examService.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_mock_topup';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: 'k', geminiModels: ['m'], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500, mockAiTopUpMax: 12 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

const quant = getSyllabus('ssc_cgl').subjects.find((s) => s.id === 'quant');
let seq = 0;
const q = (topicId, difficulty) => {
  const n = seq++;
  return {
    id: `q${n}`, topicId, difficulty, validation: { status: 'passed' },
    question: `Top-up question number ${n} about ${topicId}?`,
    options: [`o${n} a`, `o${n} b`, `o${n} c`, `o${n} d`], correctIndex: n % 4, explanation: 'Because.', steps: [],
  };
};

/** Fake live AI: valid questions for the requested topics; records every call; can fail. */
const ai = {
  calls: [],
  fail: false,
  async generate({ topics, difficulty, count }) {
    this.calls.push({ difficulty, count, topics: topics.map((t) => t.id) });
    await new Promise((r) => setTimeout(r, 20));
    if (this.fail) throw Object.assign(new Error('AI is busy'), { code: 'AI_OVERLOADED', transient: true });
    return { questions: Array.from({ length: count }, (_, i) => q(topics[i % topics.length].id, difficulty)), isPreview: false, model: 'fake' };
  },
};

let db;
let server;
let base;
let bank;
const logs = [];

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
  const r = await call('POST', '/auth/register', { name: 'Top-up Student', mobile, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.token;
}
const chapterMock = (topicId, extra = {}) => ({ examId: 'ssc_cgl', kind: 'chapter', topicIds: [topicId], difficulty: 'mixed', language: 'en', count: 10, ...extra });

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
    questionGenerator: ai,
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
    timingLog: { info: (line) => logs.push(JSON.parse(line)) },
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async () => {
  server?.closeAllConnections();
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('empty chapter: the AI writes the missing questions (every level at once), then the test starts', async () => {
  const token = await register('9123400001');
  ai.calls.length = 0;
  const r = await call('POST', '/mock/start', chapterMock(quant.topics[0].id), token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.questions.length, 10);
  assert.deepEqual(ai.calls.map((c) => c.difficulty).sort(), ['easy', 'hard', 'medium'], 'one request per level, in parallel');
  assert.equal(ai.calls.reduce((a, c) => a + c.count, 0), 10, 'only the shortfall');
  const line = logs.findLast((l) => l.event === 'mock_start');
  assert.equal(line.outcome, 'ok');
  assert.equal(line.aiAdded, 10);
  assert.ok('aiTopUp' in line.steps && 'seen' in line.steps, JSON.stringify(line.steps));
});

test('enough NEW stored questions: no AI call at all', async () => {
  // Another student: the 10 questions written above are all new to them.
  const token = await register('9123400002');
  ai.calls.length = 0;
  const r = await call('POST', '/mock/start', chapterMock(quant.topics[0].id), token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(ai.calls.length, 0);
});

test('shortfall bigger than MOCK_AI_TOPUP_MAX: the AI writes at most the cap', async () => {
  const token = await register('9123400003');
  ai.calls.length = 0;
  const r = await call('POST', '/mock/start', chapterMock(quant.topics[1].id, { count: 25, acceptAvailable: true }), token);
  assert.equal(ai.calls.reduce((a, c) => a + c.count, 0), 12, 'capped');
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.questions.length, 12, 'the test uses what is available (acceptAvailable)');
});

test('another attempt: seen questions are used again without asking the AI', async () => {
  const token = await register('9123400004');
  assert.equal((await call('POST', '/mock/start', chapterMock(quant.topics[0].id), token)).status, 201);
  ai.calls.length = 0;
  const again = await call('POST', '/mock/start', chapterMock(quant.topics[0].id), token);
  assert.equal(again.status, 201, JSON.stringify(again.body));
  assert.equal(again.body.questions.length, 10);
  assert.deepEqual(again.body.practiceAgain, { repeats: 10, unseen: 0 });
  assert.equal(ai.calls.length, 0);
});

test('AI down: the test is still built from the stored questions', async () => {
  const token = await register('9123400006');
  ai.fail = true;
  ai.calls.length = 0;
  try {
    const r = await call('POST', '/mock/start', chapterMock(quant.topics[0].id, { count: 20, acceptAvailable: true }), token);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.questions.length, 10);
    assert.ok(ai.calls.length > 0, 'the AI was tried');
    assert.ok(logs.some((l) => l.event === 'mock_ai_topup' && l.outcome === 'error'));
  } finally {
    ai.fail = false;
  }
});

test('MOCK_AI_TOPUP_MAX=0 keeps mock tests bank-only (409 when short)', async () => {
  const saved = config.ai.mockAiTopUpMax;
  config.ai.mockAiTopUpMax = 0;
  try {
    // The cap is read when the routes are registered: a new app.
    const app = createApp({
      config, users: new UserStore(db.users), practice: new PracticeStore(db, config.practice), questionGenerator: ai, bank,
      subscription: new SubscriptionService(db, config.plans), library: new LibraryStore(db), notes: new NotesStore(db),
      progress: new LearningProgressStore(db), sectionCache: new SectionCache(db), sectionJobs: new SectionJobs(db),
      notesQuota: new NotesQuota(db, { perHour: 20 }), sectionGenerator: {}, notesGenerator: {}, questionReports: db.questionReports, timingLog: null,
    });
    const s = app.listen(0);
    await new Promise((r) => s.once('listening', r));
    const url = `http://127.0.0.1:${s.address().port}/api/v1`;
    const token = await register('9123400005');
    ai.calls.length = 0;
    const r = await fetch(`${url}/mock/start`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(chapterMock(quant.topics[2].id)) });
    assert.equal(r.status, 409);
    assert.equal(ai.calls.length, 0);
    s.closeAllConnections();
    s.close();
  } finally {
    config.ai.mockAiTopUpMax = saved;
  }
});
