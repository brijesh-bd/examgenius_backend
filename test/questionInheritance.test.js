// Step 3.0 (revised 2026-12-02, "leaf + ancestor"): a selected leaf uses its own
// questions (direct) plus its ancestors' and untagged chapter questions (inherited), never siblings.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank, scopeNodes } from '../src/services/questionBank.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { syllabusFor } from '../src/data/syllabusTrees/index.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_inheritance';
const EXAM = 'rrb_tech_gr3';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: { free: { setsPerDay: 50, aiSetsPerDay: 1, maxQuestionsPerSet: 10, maxSaved: 10, customCount: false }, pro: {}, trialDays: 7, offers: [] },
};

// gs.physics (chapter) › units (topic) › errors (subtopic) › least_count / error_types / significant_figures (concepts)
const T = 'gs.physics.units';
const S = 'gs.physics.units.errors';
const L1 = 'gs.physics.units.errors.least_count';
const L2 = 'gs.physics.units.errors.error_types';
const OTHER = 'gs.physics.units.si_units.prefixes'; // same topic, different subtopic
const tree = syllabusFor(EXAM, 'general_science');
const topicId = tree.practiceTopic(EXAM, 'gs.physics').id;

let db;
let server;
let base;
let token;
const doc = (id, nodeId) => ({
  _id: id, topicId, nodeId, language: 'en', source: 'ai', difficulty: tree.difficulty(EXAM), status: 'approved', examIds: [EXAM],
  question: `Question ${id}?`, options: ['a', 'b', 'c', 'd'], answerIndex: 0, explanation: 'e', fingerprint: `fp-${id}`,
});

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
const avail = (nodeIds) => call('GET', `/questions/bank/availability?examId=${EXAM}&subjectId=general_science&nodeIds=${nodeIds.join(',')}`);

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
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const r = await call('POST', '/auth/register', { name: 'Inherit', mobile: '9100000099', password: 'password123', targetExamId: EXAM });
  token = r.body.token;
  await db.questionBank.insertMany([
    doc('q_leaf', L1), // direct for L1, S, T
    doc('q_sibling', L2), // direct for S and T, never for L1
    doc('q_subtopic', S), // inherited for S and T; NOT for L1 (above the selection)
    doc('q_topic', T), // inherited for T only
    doc('q_other', OTHER), // another subtopic: never inherited by L1
    { ...doc('q_chapter', null) }, // chapter-level, no node tag: inherited by every leaf of the chapter
  ]);
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('scopeNodes: union without duplicates', () => {
  assert.deepEqual(scopeNodes(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
  assert.deepEqual(scopeNodes(['a']), ['a']);
});

test('leaf selected: own question direct; its ancestors and untagged chapter questions inherited; never a sibling', async () => {
  const r = await avail([L1]);
  assert.equal(r.status, 200);
  // direct: q_leaf · inherited: q_subtopic (S), q_topic (T), q_chapter (no node, same practice topic)
  // excluded: q_sibling (L2), q_other (another subtopic)
  assert.deepEqual([r.body.available, r.body.direct, r.body.inherited], [4, 1, 3]);
  assert.equal(r.body.direct + r.body.inherited, r.body.available, 'no double counting');
});

test('a sibling leaf gets the same inherited pool but never L1\'s own question', async () => {
  const r = await avail([L2]);
  assert.deepEqual([r.body.available, r.body.direct, r.body.inherited], [4, 1, 3]);
});

test('bank set for a leaf: inherited questions included with their ORIGINAL node (no credit to the leaf)', async () => {
  const bank = new QuestionBank(db.questionBank, db.sessions);
  const picked = await bank.pickSet({
    topicIds: [topicId], nodeIds: [L1], inheritedNodeIds: tree.pathOf(L1).slice(0, -1).map((p) => p.nodeId), includeUntagged: true,
    difficulty: tree.difficulty(EXAM), language: 'en', count: 10, examId: EXAM,
  });
  const ids = picked.map((q) => q.bankId).sort();
  assert.deepEqual(ids, ['q_chapter', 'q_leaf', 'q_subtopic', 'q_topic']);
  assert.equal(new Set(ids).size, ids.length, 'no duplicates');
  assert.equal(picked.find((q) => q.bankId === 'q_topic').nodeId, T, 'served question keeps its own node');
  assert.equal((await db.questionBank.findOne({ _id: 'q_subtopic' })).nodeId, S, 'mapping preserved');
  // Old behaviour (no inheritance): only the leaf's own question.
  const old = await bank.availability({ topicIds: [topicId], nodeIds: [L1], difficulty: tree.difficulty(EXAM), language: 'en', examId: EXAM });
  assert.deepEqual([old.total, old.direct, old.inherited], [1, 1, 0]);
});
