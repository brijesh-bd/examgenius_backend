// Home → Recent activity (GET /me/recent-activity): latest notes / practice /
// mock / revision of one student, newest first, one per topic or test —
// against a real local MongoDB (own database).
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
import { RevisionStore } from '../src/services/quickRevision.js';
import { findExam } from '../src/services/examService.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_recent';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: { free: { setsPerDay: 10, aiSetsPerDay: 1, maxQuestionsPerSet: 10, maxSaved: 10, customCount: false }, pro: {}, trialDays: 7, offers: [] },
};
const unused = { generate: async () => { throw new Error('unused'); } };

let db;
let server;
let base;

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
  const r = await call('POST', '/auth/register', { name: 'Recent Student', mobile, password: 'password123', targetExamId: 'rrb_ntpc' });
  assert.equal(r.status, 201);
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
    sectionGenerator: unused,
    notesGenerator: unused,
    questionReports: db.questionReports,
    revisionStore: new RevisionStore(db),
    revisionGenerator: unused,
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

const exam = () => findExam('rrb_ntpc');
const q = (i) => ({ id: `q${i}`, topicId: 'percentage', question: `Q${i}?`, options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: '.', steps: [] });
const practice = () => new PracticeStore(db, config.practice);
const tick = () => new Promise((r) => setTimeout(r, 15));
const recent = async (token) => (await call('GET', '/me/recent-activity', undefined, token)).body.items;

function practiceSet(userId, id = 'node_pct_basics') {
  return practice().createSession({
    userId, exam: exam(), subjects: ['Mathematics'], topics: ['Percentage'], difficulty: 'medium', requestedCount: 10,
    questions: Array.from({ length: 10 }, (_, i) => q(i)), isPreview: false, lang: 'en', topicIds: ['percentage'], subjectIds: ['maths'],
    target: { scope: 'node', id, subjectId: 'maths', name: 'Percentage basics', nameHi: 'प्रतिशत मूल बातें' },
  });
}

test('a new student has no recent activity; the route needs a sign-in', async () => {
  const { token } = await register('9000000001');
  assert.deepEqual((await call('GET', '/me/recent-activity', undefined, token)).body, { items: [] });
  assert.equal((await call('GET', '/me/recent-activity')).status, 401);
});

test('a read note and an unfinished practice set show, newest first, with links back', async () => {
  const { token, user } = await register('9000000002');
  const { note } = await new NotesStore(db).create({
    userId: user.id, exam: exam(), subject: { id: 'maths', name: 'Mathematics' }, topic: { id: 'percentage', name: 'Percentage' },
    language: 'en', level: 'standard', sections: [], content: {}, model: 'fake',
  });
  await tick();
  const set = await practiceSet(user.id);
  const saved = await call('PUT', `/practice/sessions/${set._id}/progress`, { answers: { q0: 1, q1: 0, q2: 2, q3: 0, q4: 1, q5: 3 }, current: 6 }, token);
  assert.equal(saved.status, 204);

  let items = await recent(token);
  assert.deepEqual(items.map((i) => i.type), ['practice', 'notes']);
  const [p, n] = items;
  assert.equal(p.examName, exam().name);
  assert.equal(p.subjectName, 'Mathematics');
  assert.equal(p.title, 'Percentage basics');
  assert.equal(p.titleHi, 'प्रतिशत मूल बातें');
  assert.deepEqual(p.status, { state: 'in_progress', kind: 'stopped', answered: 6, total: 10 });
  assert.equal(p.link, `/practice/rrb_ntpc/node_pct_basics?scope=node&subject=maths&resume=${set._id}`);
  assert.equal(n.title, 'Percentage');
  assert.deepEqual(n.status, { state: 'done', kind: 'read' });
  assert.equal(n.link, `/notes/view/${note._id}`);
  assert.ok(!Number.isNaN(Date.parse(p.at)));

  // Opening the note again moves it to the top.
  await tick();
  assert.equal((await call('GET', `/notes/${note._id}`, undefined, token)).status, 200);
  items = await recent(token);
  assert.deepEqual(items.map((i) => i.type), ['notes', 'practice']);

  // The saved answers come back for resume.
  const session = (await call('GET', `/practice/sessions/${set._id}`, undefined, token)).body;
  assert.equal(Object.keys(session.progress.answers).length, 6);
});

test('the same topic counts once (newest), a submitted set shows its score, at most 4 items', async () => {
  const { token, user } = await register('9000000003');
  const first = await practiceSet(user.id);
  await call('POST', `/practice/${first._id}/submit`, { answers: { q0: 0, q1: 0, q2: 1 }, timeTakenSeconds: 30 }, token);
  await tick();
  const again = await practiceSet(user.id);
  await call('POST', `/practice/${again._id}/submit`, { answers: { q0: 0, q1: 0, q2: 0, q3: 0 }, timeTakenSeconds: 30 }, token);
  let items = await recent(token);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].status, { state: 'done', kind: 'scored', correct: 4, total: 10 });
  assert.equal(items[0].link, '/practice/rrb_ntpc/node_pct_basics?scope=node&subject=maths');

  for (const id of ['a', 'b', 'c', 'd']) {
    await tick();
    await practiceSet(user.id, `node_${id}`);
  }
  await tick();
  await new RevisionStore(db).touch(user.id, {
    examId: 'rrb_ntpc', examName: exam().name, category: exam().categoryId, itemId: 'maths:percentage',
    subjectId: 'maths', subjectName: 'Mathematics', chapter: 'Percentage', language: 'en',
  });
  items = await recent(token);
  assert.equal(items.length, 4);
  assert.equal(items[0].type, 'revision');
  assert.equal(items[0].link, '/revision/rrb_ntpc/maths%3Apercentage');
  assert.deepEqual(items.slice(1).map((i) => i.link.split('?')[0]), ['/practice/rrb_ntpc/node_d', '/practice/rrb_ntpc/node_c', '/practice/rrb_ntpc/node_b']);
});

test('mock tests: unfinished → exam page (resume), submitted → result with score', async () => {
  const { token, user } = await register('9000000004');
  const open = await practice().createSession({
    userId: user.id, exam: exam(), subjects: ['Mathematics'], topics: ['Percentage'], difficulty: 'mixed', requestedCount: 4,
    questions: Array.from({ length: 4 }, (_, i) => ({ ...q(i), marks: 2, negative: 0.5 })), isPreview: false, timeLimitSeconds: 600,
    mock: { kind: 'subject', sections: [{ name: 'Maths', subjectId: 'maths', questions: 4 }], totalMarks: 8 },
  });
  let [item] = await recent(token);
  assert.equal(item.type, 'mock');
  assert.equal(item.mockKind, 'subject');
  assert.equal(item.title, 'Mathematics');
  assert.equal(item.status.state, 'in_progress');
  assert.equal(item.link, `/mock-tests/exam/${open._id}`);

  const res = (await call('POST', `/practice/${open._id}/submit`, { answers: { q0: 0, q1: 0, q2: 1 }, timeTakenSeconds: 60 }, token)).body;
  [item] = await recent(token);
  assert.deepEqual(item.status, { state: 'done', kind: 'scored', score: 3.5, maxScore: 8 });
  assert.equal(item.link, `/mock-tests/result/${res.resultId}`);
});

test("practice progress cannot be saved on a submitted set or another student's set", async () => {
  const a = await register('9000000005');
  const b = await register('9000000006');
  const set = await practiceSet(a.user.id);
  assert.equal((await call('PUT', `/practice/sessions/${set._id}/progress`, { answers: {} }, b.token)).status, 409);
  await call('POST', `/practice/${set._id}/submit`, { answers: {}, timeTakenSeconds: 5 }, a.token);
  assert.equal((await call('PUT', `/practice/sessions/${set._id}/progress`, { answers: { q0: 1 } }, a.token)).status, 409);
});

test('topic status: one call gives notes / revision / practice / test status of a whole subject', async () => {
  const { token, user } = await register('9000000007');
  const leaf = 'rm.number_system.types.classification.natural';
  const chapter = 'quant.number_system';

  let r = await call('GET', '/me/topic-status?examId=rrb_ntpc&subjectId=quant', undefined, token);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.statuses, {});
  assert.equal(r.body.chapterOf[leaf], chapter);
  assert.equal(r.body.chapterOf['rm.number_system'], chapter);

  await new NotesStore(db).create({
    userId: user.id, exam: exam(), subject: { id: 'quant', name: 'Mathematics' }, topic: { id: leaf, name: 'Natural numbers' },
    language: 'en', level: 'standard', sections: [], content: {}, model: 'fake',
  });
  await new RevisionStore(db).touch(user.id, { examId: 'rrb_ntpc', examName: exam().name, category: exam().categoryId, itemId: chapter, subjectId: 'quant', subjectName: 'Mathematics', chapter: 'Number System', language: 'en' });
  const s1 = await practiceSet(user.id, leaf);
  await call('POST', `/practice/${s1._id}/submit`, { answers: { q0: 0, q1: 0, q2: 0 }, timeTakenSeconds: 30 }, token);
  const s2 = await practiceSet(user.id, leaf);
  await call('POST', `/practice/${s2._id}/submit`, { answers: { q0: 0, q1: 0, q2: 0, q3: 0, q4: 0, q5: 0, q6: 0, q7: 0 }, timeTakenSeconds: 30 }, token);
  await practiceSet(user.id, leaf); // unfinished: not an attempt
  const mock = await practice().createSession({
    userId: user.id, exam: exam(), subjects: ['Mathematics'], topics: ['Number System'], difficulty: 'mixed', requestedCount: 4, isPreview: false,
    questions: Array.from({ length: 4 }, (_, i) => ({ ...q(i), topicId: chapter, marks: 1, negative: 0.25 })), timeLimitSeconds: 300,
    topicIds: [chapter], subjectIds: ['quant'], mock: { kind: 'chapter', sections: [], totalMarks: 4 },
  });
  await call('POST', `/practice/${mock._id}/submit`, { answers: { q0: 0, q1: 1 }, timeTakenSeconds: 60 }, token);

  r = await call('GET', '/me/topic-status?examId=rrb_ntpc&subjectId=quant', undefined, token);
  const leafStatus = r.body.statuses[leaf];
  assert.equal(leafStatus.notes.read, true);
  assert.deepEqual({ ...leafStatus.practice, at: undefined }, { attempts: 2, bestCorrect: 8, bestTotal: 10, at: undefined });
  assert.equal(r.body.statuses[chapter].revision.viewed, true);
  assert.deepEqual({ ...r.body.statuses[chapter].mock, at: undefined }, { attempts: 1, lastScore: 0.75, lastMax: 4, bestScore: 0.75, bestMax: 4, at: undefined });

  // Another student sees none of it; unknown subject → 404.
  const other = await register('9000000008');
  assert.deepEqual((await call('GET', '/me/topic-status?examId=rrb_ntpc&subjectId=quant', undefined, other.token)).body.statuses, {});
  assert.equal((await call('GET', '/me/topic-status?examId=rrb_ntpc&subjectId=nope', undefined, token)).status, 404);
});

test('topic status works for every exam and subject in the catalog (nothing hard-coded)', async () => {
  const { token } = await register('9000000009');
  const { listCategories, getSyllabus } = await import('../src/services/examService.js');
  for (const c of listCategories()) {
    for (const e of c.exams) {
      for (const s of getSyllabus(e.id)?.subjects ?? []) {
        const r = await call('GET', `/me/topic-status?examId=${e.id}&subjectId=${s.id}`, undefined, token);
        assert.equal(r.status, 200, `${e.id}/${s.id}`);
      }
    }
  }
});
