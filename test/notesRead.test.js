// Published notes "read" marks (2026-12-11): POST/DELETE /content/notes/read,
// counted by GET /me/topic-status (exam page ✓) and Home recent activity.
// Real local MongoDB, own database (dropped before and after).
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
import { examTreeSubjects, syllabusFor } from '../src/data/syllabusTrees/index.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_notes_read';
const EXAM = 'ssc_cgl';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: 0, maxQuestionsPerSet: 30, maxSaved: null, customCount: false, freeChaptersPerSubject: 1, fullMocksTotal: 1 },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    offers: [],
  },
};

let db;
let server;
let base;
const subject = getSyllabus(EXAM).subjects.find((s) => examTreeSubjects(EXAM).includes(s.id));
const tree = syllabusFor(EXAM, subject.id);
const [first, second] = tree.chapters(EXAM);
const freeLeaf = tree.leafIds(EXAM, first.nodeId)[0];
const otherFreeLeaf = tree.leafIds(EXAM, first.nodeId)[1] ?? freeLeaf;
const lockedLeaf = tree.leafIds(EXAM, second.nodeId)[0];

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
async function register() {
  const mobile = `97${String(65000000 + seq++).padStart(8, '0')}`;
  const r = await call('POST', '/auth/register', { name: 'Reader', mobile, password: 'password123', targetExamId: EXAM });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new SampleQuestionGenerator(),
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 20 }),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    notesRead: db.notesRead,
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('POST /content/notes/read is idempotent: one record, first readAt kept', async () => {
  const { token, user } = await register();
  const a = await call('POST', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf }, token);
  assert.equal(a.status, 200, JSON.stringify(a.body));
  assert.deepEqual([a.body.read, a.body.created, a.body.nodeId], [true, true, freeLeaf]);
  const b = await call('POST', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf }, token);
  assert.deepEqual([b.status, b.body.created, b.body.readAt], [200, false, a.body.readAt]);
  // Two taps at once: still one record.
  await Promise.all([1, 2, 3].map(() => call('POST', '/content/notes/read', { examId: EXAM, nodeId: otherFreeLeaf }, token)));
  assert.equal(await db.notesRead.countDocuments({ userId: user.id, nodeId: freeLeaf }), 1);
  assert.equal(await db.notesRead.countDocuments({ userId: user.id, nodeId: otherFreeLeaf }), 1);
  const doc = await db.notesRead.findOne({ userId: user.id, nodeId: freeLeaf });
  assert.equal(doc.examId, EXAM);
  assert.ok(doc.readAt instanceof Date);
  assert.equal(doc.titleEn, tree.getNode(freeLeaf).titleEn);
});

test('read route: login needed, unknown ids 404, locked chapters need Pro', async () => {
  const { token } = await register();
  assert.equal((await call('POST', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf })).status, 401);
  assert.equal((await call('POST', '/content/notes/read', { examId: 'no_exam', nodeId: freeLeaf }, token)).status, 404);
  assert.equal((await call('POST', '/content/notes/read', { examId: EXAM, nodeId: 'zz.not.a.node' }, token)).status, 404);
  const locked = await call('POST', '/content/notes/read', { examId: EXAM, nodeId: lockedLeaf }, token);
  assert.deepEqual([locked.status, locked.body.code], [403, 'PRO_REQUIRED']);
});

test('topic status counts read notes (✓ on the exam page); DELETE takes the mark back', async () => {
  const { token } = await register();
  const status = () => call('GET', `/me/topic-status?examId=${EXAM}&subjectId=${subject.id}`, undefined, token);
  assert.equal((await status()).body.statuses[freeLeaf]?.notes, undefined);
  await call('POST', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf }, token);
  const s = await status();
  assert.equal(s.body.statuses[freeLeaf].notes.read, true);
  assert.ok(s.body.statuses[freeLeaf].notes.at);
  const del = await call('DELETE', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf }, token);
  assert.deepEqual([del.status, del.body.read], [200, false]);
  assert.equal((await status()).body.statuses[freeLeaf]?.notes, undefined);
  // Unmarking twice is fine.
  assert.equal((await call('DELETE', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf }, token)).status, 200);
});

test('Home recent activity shows "Read notes: <topic>" with a link back to the notes', async () => {
  const { token } = await register();
  await call('POST', '/content/notes/read', { examId: EXAM, nodeId: freeLeaf }, token);
  const r = await call('GET', '/me/recent-activity', undefined, token);
  const item = r.body.items.find((i) => i.key === `notesRead:${EXAM}:${freeLeaf}`);
  assert.ok(item, JSON.stringify(r.body.items));
  assert.deepEqual([item.type, item.status.kind, item.title], ['notes', 'read', tree.getNode(freeLeaf).titleEn]);
  assert.equal(item.link, `/notes/${EXAM}/${encodeURIComponent(freeLeaf)}?scope=node&subject=${subject.id}`);
});
