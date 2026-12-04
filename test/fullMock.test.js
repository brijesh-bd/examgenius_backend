// Full-length mock tests: server-owned clock, expiry, sectional windows,
// idempotent submit, analysis + revision recommendations. Real MongoDB in its
// own database (examgenius_test_fullmock), dropped before and after.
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
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { getSyllabus } from '../src/services/examService.js';
import { effectiveAnswers, mockClock, ruleAnalysis, sectionWindows, GRACE_MS } from '../src/services/mockSession.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_fullmock';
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
// Test clock: real time + offset (sessions are stamped with real time on creation).
let offsetMs = 0;
const clock = () => new Date(Date.now() + offsetMs);
let analyzerMode = 'none'; // none | ok | fail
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
const q = (topicId, difficulty) => {
  const n = seq++;
  return {
    topicId, difficulty, validation: { status: 'passed' },
    question: `Full mock bank question number ${n} on ${topicId}?`,
    options: [`o${n} a`, `o${n} b`, `o${n} c`, `o${n} d`],
    correctIndex: n % 4,
    explanation: 'Explanation.',
  };
};

let mobile = 9300000000;
async function token() {
  const r = await call('POST', '/auth/register', { name: 'Full Mock', mobile: String(mobile++), password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.token;
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  const bank = new QuestionBank(db.questionBank, db.sessions);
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
    mockNow: clock,
    mockAnalyzer: {
      async analyze(facts) {
        if (analyzerMode === 'fail') throw new Error('AI down');
        return { summary: `Summary for ${facts.examName}`, tips: ['Tip'] };
      },
    },
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const s of cglSubjects) {
    const qs = [];
    for (let i = 0; i < 60; i++) qs.push(q(s.topics[i % s.topics.length].id, ['easy', 'medium', 'hard'][i % 3]));
    await bank.add(qs, { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => s.id });
  }
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

const startFull = (tok, key) => call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', language: 'en', difficulty: 'mixed', requestKey: key }, tok);

// ── Pure logic ───────────────────────────────────────────────────────────────

test('clock: remaining time from the server deadline; expired after the limit', () => {
  const start = new Date('2026-01-01T10:00:00Z');
  const s = { startedAt: start, endsAt: new Date(start.getTime() + 3600_000), timeLimitSeconds: 3600, questions: [], mock: {} };
  assert.equal(mockClock(s, new Date(start.getTime() + 600_000)).remainingSeconds, 3000);
  assert.equal(mockClock(s, new Date(start.getTime() + 3600_000)).expired, true);
  assert.equal(mockClock(s, new Date(start.getTime() + 3600_000)).closed, false, 'grace for the last save');
  assert.equal(mockClock(s, new Date(start.getTime() + 3600_000 + GRACE_MS)).closed, true);
  assert.equal(mockClock({ questions: [] }).governed, false, 'older sessions are not governed');
});

test('sectional windows: only the open section can change; others keep server answers', () => {
  const start = new Date('2026-01-01T10:00:00Z');
  const questions = ['a1', 'a2', 'b1', 'b2'].map((id) => ({ id, options: ['x', 'y', 'z', 'w'] }));
  const s = {
    startedAt: start, endsAt: new Date(start.getTime() + 20 * 60_000), timeLimitSeconds: 1200, questions,
    mock: { sectionalTiming: true, sections: [{ name: 'A', questions: 2, minutes: 10 }, { name: 'B', questions: 2, minutes: 10 }] },
    progress: { answers: { a1: 1 } },
  };
  assert.equal(sectionWindows(s).length, 2);
  // Minute 5: section A open; B not started → B answers ignored.
  assert.deepEqual(effectiveAnswers(s, { a1: 2, a2: 3, b1: 0 }, new Date(start.getTime() + 5 * 60_000)), { a1: 2, a2: 3 });
  // Minute 15: A frozen at its saved answer, B editable.
  assert.deepEqual(effectiveAnswers(s, { a1: 3, b1: 0 }, new Date(start.getTime() + 15 * 60_000)), { a1: 1, b1: 0 });
  // After the deadline: only saved answers count.
  assert.deepEqual(effectiveAnswers(s, { a1: 3, b1: 0, b2: 1 }, new Date(start.getTime() + 25 * 60_000)), { a1: 1 });
});

test('rule analysis: weak/strong subjects and topics come only from the attempt', () => {
  const reviews = [
    ...Array.from({ length: 4 }, (_, i) => ({ topicId: 't1', topicName: 'DBMS', subjectId: 's1', subjectName: 'IT', correctIndex: 0, selectedIndex: i === 0 ? 0 : 1, negative: 0.5 })),
    ...Array.from({ length: 4 }, () => ({ topicId: 't2', topicName: 'Series', subjectId: 's2', subjectName: 'Reasoning', correctIndex: 0, selectedIndex: 0, negative: 0.5 })),
  ];
  const result = {
    total: 8, correct: 5, incorrect: 3, timeTakenSeconds: 600, autoSubmitted: false, reviews,
    subjectStats: [
      { subjectId: 's1', subjectName: 'IT', total: 4, correct: 1, incorrect: 3, score: -0.5, maxScore: 8 },
      { subjectId: 's2', subjectName: 'Reasoning', total: 4, correct: 4, incorrect: 0, score: 8, maxScore: 8 },
    ],
  };
  const a = ruleAnalysis(result, { timeLimitSeconds: 1200 });
  assert.deepEqual(a.weakSubjects, ['s1']);
  assert.deepEqual(a.strongSubjects, ['s2']);
  assert.equal(a.weakTopics[0].topicId, 't1');
  assert.equal(a.weakTopics.length, 1);
  assert.ok(a.insights.some((i) => i.code === 'NEGATIVE_MARKS' && i.value === 1.5));
});

// ── API ─────────────────────────────────────────────────────────────────────

test('full-length start: server deadline, sectional pattern data, no answers in the session', async () => {
  const tok = await token();
  const s = (await startFull(tok, 'fm-key-00001')).body;
  assert.equal(s.questions.length, 100);
  assert.ok(s.clock?.governed, JSON.stringify(s.clock));
  assert.equal(s.clock.remainingSeconds <= 3600 && s.clock.remainingSeconds > 3590, true);
  assert.equal(s.mock.sectionalTiming, true, 'SSC CGL Tier-I: 15 min per section (official)');
  assert.equal(s.mock.stage, 'Tier-I');
  assert.ok(s.mock.patternVersion >= 1);
  assert.ok(s.mock.source.urls.length > 0);
  for (const x of s.questions) assert.equal(x.correctIndex, undefined);
  const stored = await db.sessions.findOne({ _id: s.sessionId });
  assert.ok(stored.startedAt instanceof Date && stored.endsAt instanceof Date);
});

test('expiry: late progress refused; late submit scores the last saved answers (auto-submitted)', async () => {
  const tok = await token();
  const s = (await startFull(tok, 'fm-key-00002')).body;
  const stored = await db.sessions.findOne({ _id: s.sessionId });
  const [q1, q2] = stored.questions; // both in section 1 (open at the start)
  const save = await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: { [q1.id]: q1.correctIndex }, current: 1 }, tok);
  assert.equal(save.status, 204);
  offsetMs = 2 * 3600_000; // two hours later
  try {
    const late = await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: { [q1.id]: q1.correctIndex, [q2.id]: q2.correctIndex } }, tok);
    assert.equal(late.status, 409);
    assert.equal(late.body.code, 'MOCK_EXPIRED');
    const sub = await call('POST', `/practice/${s.sessionId}/submit`, { answers: { [q1.id]: q1.correctIndex, [q2.id]: q2.correctIndex }, timeTakenSeconds: 10 }, tok);
    assert.equal(sub.status, 200);
    assert.equal(sub.body.correct, 1, 'the answer sent after expiry does not count');
    assert.equal(sub.body.autoSubmitted, true);
    assert.equal(sub.body.timeTakenSeconds, 3600, 'time measured by the server, capped at the limit');
    // Idempotent: a second submit returns the same result unchanged.
    const again = await call('POST', `/practice/${s.sessionId}/submit`, { answers: {}, timeTakenSeconds: 1 }, tok);
    assert.equal(again.body.resultId, sub.body.resultId);
    assert.equal(again.body.score, sub.body.score);
  } finally {
    offsetMs = 0;
  }
});

test('sectional timing on the server: a closed section cannot be changed by a later save', async () => {
  const tok = await token();
  const s = (await startFull(tok, 'fm-key-00003')).body;
  const stored = await db.sessions.findOne({ _id: s.sessionId });
  const first = stored.questions[0]; // section 1
  const wrong = (first.correctIndex + 1) % 4;
  await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: { [first.id]: wrong } }, tok);
  offsetMs = 20 * 60_000; // section 2 is open
  try {
    await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: { [first.id]: first.correctIndex } }, tok);
    const sub = await call('POST', `/practice/${s.sessionId}/submit`, { answers: { [first.id]: first.correctIndex }, timeTakenSeconds: 1200 }, tok);
    assert.equal(sub.body.correct, 0);
    assert.equal(sub.body.incorrect, 1, 'section 1 answer stayed as saved before it closed');
  } finally {
    offsetMs = 0;
  }
});

test('other users cannot read, save or submit a session', async () => {
  const owner = await token();
  const other = await token();
  const s = (await startFull(owner, 'fm-key-00004')).body;
  assert.equal((await call('GET', `/mock/sessions/${s.sessionId}`, undefined, other)).status, 404);
  assert.equal((await call('PUT', `/mock/sessions/${s.sessionId}/progress`, { answers: {} }, other)).status, 409);
  assert.equal((await call('POST', `/practice/${s.sessionId}/submit`, { answers: {}, timeTakenSeconds: 1 }, other)).status, 404);
  assert.equal((await call('GET', '/mock/results/res_nope/analysis', undefined, owner)).status, 404);
});

test('analysis: AI summary when available, cached; rule-based fallback when AI fails', async () => {
  const tok = await token();
  const s = (await startFull(tok, 'fm-key-00005')).body;
  const stored = await db.sessions.findOne({ _id: s.sessionId });
  const answers = {};
  stored.questions.slice(0, 6).forEach((x) => (answers[x.id] = (x.correctIndex + 1) % 4)); // 6 wrong
  const sub = (await call('POST', `/practice/${s.sessionId}/submit`, { answers, timeTakenSeconds: 100 }, tok)).body;

  analyzerMode = 'fail';
  const rules = await call('GET', `/mock/results/${sub.resultId}/analysis`, undefined, tok);
  assert.equal(rules.status, 200);
  assert.equal(rules.body.source, 'rules');
  assert.equal(rules.body.negativeMarks, 3);
  assert.ok(rules.body.recommendations.length >= 1);
  assert.ok(rules.body.recommendations.every((r) => r.topicId && r.incorrect >= 1));

  analyzerMode = 'ok';
  const ai = await call('GET', `/mock/results/${sub.resultId}/analysis`, undefined, tok);
  assert.equal(ai.body.source, 'ai');
  assert.match(ai.body.ai.summary, /SSC CGL/);
  // The score is never changed by analysis.
  const result = await call('GET', `/practice/results/${sub.resultId}`, undefined, tok);
  assert.equal(result.body.score, sub.score);
  analyzerMode = 'none';
});

test('retake: a new attempt with its own clock; previous result unchanged', async () => {
  const tok = await token();
  const s = (await startFull(tok, 'fm-key-00006')).body;
  const first = (await call('POST', `/practice/${s.sessionId}/submit`, { answers: {}, timeTakenSeconds: 5 }, tok)).body;
  const retake = await call('POST', `/library/sets/${s.setId}/start`, {}, tok);
  assert.equal(retake.status, 201);
  assert.notEqual(retake.body.sessionId, s.sessionId);
  assert.ok(retake.body.clock?.governed);
  assert.equal(retake.body.mock.sectionalTiming, true);
  const old = await call('GET', `/practice/results/${first.resultId}`, undefined, tok);
  assert.equal(old.body.score, first.score);
});
