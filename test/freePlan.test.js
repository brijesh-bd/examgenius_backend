// Free / Pro model (2026-12-11): the first chapter of every subject is free,
// the rest is Pro (PRO_REQUIRED); one free full-length test per account; no
// free trial. Real local MongoDB, own database (dropped before and after).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { SubscriptionService, LimitError } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { QuestionHistory } from '../src/services/learnPractice.js';
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { getSyllabus } from '../src/services/examService.js';
import { freeChapterIds, isNodeFree } from '../src/services/freeAccess.js';
import { examTreeSubjects, syllabusFor } from '../src/data/syllabusTrees/index.js';
import { config as appConfig } from '../src/config.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_free_plan';
const EXAM = 'ssc_cgl';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: 0, maxQuestionsPerSet: 30, maxSaved: null, customCount: false, mocksPerDay: null, freeChaptersPerSubject: 1, fullMocksTotal: 1 },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    offers: [],
  },
};

let db;
let server;
let base;
let subs;
const subjects = getSyllabus(EXAM).subjects;
const treeSubject = subjects.find((s) => examTreeSubjects(EXAM).includes(s.id));
const tree = syllabusFor(EXAM, treeSubject.id);
const [firstChapter, secondChapter] = tree.chapters(EXAM);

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
  const mobile = `98${String(76000000 + seq++).padStart(8, '0')}`;
  const r = await call('POST', '/auth/register', { name: 'Free Student', mobile, password: 'password123', targetExamId: EXAM });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}
const makePro = (userId) =>
  db.users.updateOne({ _id: userId }, { $set: { plan: { tier: 'pro', source: 'manual', expiresAt: new Date(Date.now() + 86_400_000) } } });

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  subs = new SubscriptionService(db, config.plans);
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new SampleQuestionGenerator(),
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: subs,
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 20 }),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    questionReports: db.questionReports,
    questionHistory: new QuestionHistory(db.userQuestionHistory),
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

test('config: one free chapter per subject, one full-length test, no AI sets, no trial, no daily limits', () => {
  assert.equal(appConfig.plans.free.freeChaptersPerSubject, 1);
  assert.equal(appConfig.plans.free.fullMocksTotal, 1);
  assert.equal(appConfig.plans.free.aiSetsPerDay, 0);
  assert.equal(appConfig.plans.trialDays, undefined);
  for (const plan of [appConfig.plans.free, appConfig.plans.pro]) {
    for (const k of ['setsPerDay', 'mocksPerDay', 'questionsPerDay']) assert.equal(k in plan, false, k);
  }
});

test('freeChapterIds: the first chapter the exam page shows, per exam and subject', () => {
  assert.deepEqual(freeChapterIds('rrb_ntpc', 'quant'), ['rm.number_system']);
  assert.deepEqual(freeChapterIds(EXAM, treeSubject.id), [firstChapter.nodeId]);
  assert.deepEqual(freeChapterIds(EXAM, treeSubject.id, 2), [firstChapter.nodeId, secondChapter.nodeId]);
  assert.deepEqual(freeChapterIds('ibps_rrb_so_it', 'professional_it'), ['pk.engineering_mathematics']);
  // A subject superseded by another (Data Structures → Professional Knowledge) has no chapter of its own.
  assert.deepEqual(freeChapterIds('ibps_rrb_so_it', 'data_structures'), []);
  assert.deepEqual(freeChapterIds('no_such_exam', 'quant'), []);
});

test('isNodeFree: chapter, every sub-topic under it and its practice topic; not other chapters', () => {
  const leaf = tree.leafIds(EXAM, firstChapter.nodeId)[0];
  assert.equal(isNodeFree(EXAM, treeSubject.id, firstChapter.nodeId), true);
  assert.equal(isNodeFree(EXAM, null, leaf), true, 'subject found from the node');
  assert.equal(isNodeFree(EXAM, null, tree.practiceTopic(EXAM, firstChapter.nodeId).id), true);
  assert.equal(isNodeFree(EXAM, treeSubject.id, secondChapter.nodeId), false);
  assert.equal(isNodeFree(EXAM, null, tree.leafIds(EXAM, secondChapter.nodeId)[0]), false);
  assert.equal(isNodeFree(EXAM, null, `${firstChapter.nodeId}x`), false, 'a longer id is not a child');
  assert.equal(isNodeFree(EXAM, null, 'not.a.node'), false);
  assert.equal(isNodeFree(EXAM, null, secondChapter.nodeId, 2), true);
  assert.equal(isNodeFree(EXAM, null, secondChapter.nodeId, null), true, 'no chapter limit');
  assert.equal(isNodeFree('rrb_ntpc', null, 'quant.number_system'), true);
  assert.equal(isNodeFree('rrb_ntpc', null, 'quant.percentage'), false);
});

test('subscription status: no trial fields; free chapters and full-length tests; POST /subscription/trial is gone', async () => {
  const { token } = await register();
  const s = await call('GET', '/subscription', undefined, token);
  assert.equal(s.status, 200);
  assert.equal('trialAvailable' in s.body, false);
  assert.equal('trialDays' in s.body, false);
  assert.equal(s.body.limits.freeChaptersPerSubject, 1);
  assert.equal(s.body.limits.aiSetsPerDay, 0);
  assert.deepEqual(s.body.fullMocks, { total: 1, used: 0, left: 1 });
  assert.equal((await call('POST', '/subscription/trial', {}, token)).status, 404);
});

test('syllabus tree and flat syllabus carry free / locked per viewer', async () => {
  const flagsOf = (nodes) => Object.fromEntries(nodes.map((n) => [n.nodeId, [n.free, n.locked]]));
  // Logged out = Free.
  const anon = await call('GET', `/syllabus/${EXAM}/${treeSubject.id}/tree`);
  assert.deepEqual(flagsOf(anon.body.nodes)[firstChapter.nodeId], [true, false]);
  assert.deepEqual(flagsOf(anon.body.nodes)[secondChapter.nodeId], [false, true]);
  const first = anon.body.nodes.find((n) => n.nodeId === firstChapter.nodeId);
  assert.ok(first.children.length && first.children.every((c) => c.free && !c.locked), 'sub-topics of the free chapter are free');
  const second = anon.body.nodes.find((n) => n.nodeId === secondChapter.nodeId);
  assert.ok(second.children.every((c) => !c.free && c.locked));

  const free = await register();
  assert.deepEqual(flagsOf((await call('GET', `/syllabus/${EXAM}/${treeSubject.id}/tree`, undefined, free.token)).body.nodes)[secondChapter.nodeId], [false, true]);
  const pro = await register();
  await makePro(pro.user.id);
  const proTree = (await call('GET', `/syllabus/${EXAM}/${treeSubject.id}/tree`, undefined, pro.token)).body.nodes;
  assert.deepEqual(flagsOf(proTree)[firstChapter.nodeId], [true, false], 'FREE badge stays for Pro');
  assert.ok(proTree.every((n) => n.locked === false));

  const flat = (await call('GET', `/exams/${EXAM}/syllabus`, undefined, free.token)).body.subjects;
  for (const s of flat) {
    assert.equal(s.topics.filter((t) => !t.locked).length >= 1, true, s.id);
    for (const t of s.topics) assert.equal(t.locked, !t.free, t.id);
  }
});

test('practice sets: PRO_REQUIRED outside the free chapter on Free, open on Pro', async () => {
  const locked = subjects.flatMap((s) => s.topics).find((t) => !isNodeFree(EXAM, null, t.id));
  const body = { examId: EXAM, topicIds: [locked.id], difficulty: 'easy', count: 2, language: 'en', source: 'bank' };
  const free = await register();
  const r = await call('POST', '/questions/generate', body, free.token);
  assert.equal(r.status, 403);
  assert.equal(r.body.code, 'PRO_REQUIRED');
  assert.deepEqual(r.body.details.locked, [locked.id]);
  const leaf = tree.leafIds(EXAM, secondChapter.nodeId)[0];
  const node = await call('POST', '/questions/generate', { examId: EXAM, subjectId: treeSubject.id, selectedNodeIds: [leaf], count: 2, language: 'en' }, free.token);
  assert.equal(node.body.code, 'PRO_REQUIRED');

  const open = subjects.flatMap((s) => s.topics).find((t) => isNodeFree(EXAM, null, t.id));
  assert.notEqual((await call('POST', '/questions/generate', { ...body, topicIds: [open.id] }, free.token)).body?.code, 'PRO_REQUIRED');
  // Quick (mixed daily) sets stay open to everyone.
  assert.notEqual((await call('POST', '/questions/generate', { examId: EXAM, mode: 'quick', count: 2, language: 'en' }, free.token)).body?.code, 'PRO_REQUIRED');

  const pro = await register();
  await makePro(pro.user.id);
  assert.notEqual((await call('POST', '/questions/generate', body, pro.token)).body?.code, 'PRO_REQUIRED');
});

test('chapter / subject tests: PRO_REQUIRED outside the free chapter on Free', async () => {
  const subject = subjects[0];
  const locked = subject.topics.find((t) => !isNodeFree(EXAM, subject.id, t.id));
  const free = await register();
  const chapter = await call('POST', '/mock/start', { examId: EXAM, kind: 'chapter', subjectIds: [subject.id], topicIds: [locked.id], count: 10, language: 'en' }, free.token);
  assert.deepEqual([chapter.status, chapter.body.code], [403, 'PRO_REQUIRED']);
  const whole = await call('POST', '/mock/start', { examId: EXAM, kind: 'subject', subjectIds: [subject.id], count: 10, language: 'en' }, free.token);
  assert.deepEqual([whole.status, whole.body.code], [403, 'PRO_REQUIRED']);

  const pro = await register();
  await makePro(pro.user.id);
  const p = await call('POST', '/mock/start', { examId: EXAM, kind: 'chapter', subjectIds: [subject.id], topicIds: [locked.id], count: 10, language: 'en' }, pro.token);
  assert.notEqual(p.body?.code, 'PRO_REQUIRED');
});

test('full-length tests: one per Free account (atomic), then PRO_REQUIRED; unlimited on Pro', async () => {
  const { user } = await register();
  const doc = await db.users.findOne({ _id: user.id });
  const first = await subs.reserveFullMock(doc);
  assert.ok(first);
  await assert.rejects(() => subs.reserveFullMock(doc), (e) => e instanceof LimitError && e.code === 'PRO_REQUIRED' && e.details.reason === 'FULL_MOCKS');
  // A failed start gives the test back.
  await subs.releaseFullMock(first);
  const again = await subs.reserveFullMock(doc);
  assert.ok(again);
  assert.equal((await db.users.findOne({ _id: user.id })).fullMocksUsed, 1);

  // Two taps at once: only one wins.
  const other = await register();
  const otherDoc = await db.users.findOne({ _id: other.user.id });
  const results = await Promise.allSettled([subs.reserveFullMock(otherDoc), subs.reserveFullMock(otherDoc)]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);

  // Over the API: the used free test → PRO_REQUIRED before any question is picked.
  const r = await call('POST', '/mock/start', { examId: EXAM, kind: 'full', language: 'en' }, other.token);
  assert.deepEqual([r.status, r.body.code, r.body.details.reason], [403, 'PRO_REQUIRED', 'FULL_MOCKS']);
  const status = await call('GET', '/subscription', undefined, other.token);
  assert.deepEqual(status.body.fullMocks, { total: 1, used: 1, left: 0 });

  await makePro(other.user.id);
  const proDoc = await db.users.findOne({ _id: other.user.id });
  assert.equal(await subs.reserveFullMock(proDoc), null, 'Pro: no limit');
  assert.notEqual((await call('POST', '/mock/start', { examId: EXAM, kind: 'full', language: 'en' }, other.token)).body?.code, 'PRO_REQUIRED');
});

test('assertOpen: knownOnly leaves ids outside the exam syllabus (current affairs) open', () => {
  const free = { _id: 'u-free' };
  assert.throws(() => subs.assertOpen(free, EXAM, [secondChapter.nodeId]), (e) => e.code === 'PRO_REQUIRED');
  assert.doesNotThrow(() => subs.assertOpen(free, EXAM, ['ca.2026_12.economy'], null, { knownOnly: true }));
  assert.throws(() => subs.assertOpen(free, EXAM, ['ca.2026_12.economy', secondChapter.nodeId], null, { knownOnly: true }));
  const pro = { _id: 'u-pro', plan: { tier: 'pro', expiresAt: new Date(Date.now() + 60_000) } };
  assert.doesNotThrow(() => subs.assertOpen(pro, EXAM, [secondChapter.nodeId]));
});

// ── Unlimited attempts of an open chapter ───────────────────────────────────

/** [n] approved bank questions (correct option 0) of one flat topic. */
async function seedBank(topicId, n, prefix) {
  await db.questionBank.insertMany(Array.from({ length: n }, (_, i) => ({
    _id: `${prefix}${i}`, fingerprint: `${prefix}${i}`, source: 'ai', status: 'approved', topicId, difficulty: ['easy', 'medium', 'hard'][i % 3],
    language: 'en', sourceLang: 'en', examIds: [EXAM], correctIndex: 0, createdAt: new Date(),
    en: { question: `${prefix} question ${i}?`, options: ['a', 'b', 'c', 'd'], explanation: 'e', steps: [] },
  })));
}
const bankIds = async (sessionId) => (await db.sessions.findOne({ _id: sessionId })).questions.map((q) => q.bankId);
/** Submits: the questions in [wrong] (bank ids) get a wrong answer, the rest the right one. */
async function submit(sessionId, token, wrong = []) {
  const s = await db.sessions.findOne({ _id: sessionId });
  const answers = Object.fromEntries(s.questions.map((q) => [q.id, wrong.includes(q.bankId) ? 1 : 0]));
  const r = await call('POST', `/practice/${sessionId}/submit`, { answers, timeTakenSeconds: 5 }, token);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}
const flat = subjects.find((s) => !examTreeSubjects(EXAM).includes(s.id) && !s.learningOnly && s.topics.length > 1) ?? treeSubject;
const freeTopic = flat.topics.find((t) => isNodeFree(EXAM, flat.id, t.id));
const proTopic = flat.topics.find((t) => !isNodeFree(EXAM, flat.id, t.id));

test('attempts never lock: practice and chapter test of an open chapter, again and again (real plan limits)', async () => {
  const saved = { ...config.plans };
  Object.assign(config.plans, { free: { ...appConfig.plans.free }, pro: { ...appConfig.plans.pro } });
  subs.cfg = config.plans;
  try {
    await seedBank(freeTopic.id, 12, 'free');
    await seedBank(proTopic.id, 12, 'locked');
    const set = (topicId, token) => call('POST', '/questions/generate', { examId: EXAM, topicIds: [topicId], difficulty: 'mixed', count: 5, language: 'en' }, token);
    const mock = (topicId, token) => call('POST', '/mock/start', { examId: EXAM, kind: 'chapter', subjectIds: [flat.id], topicIds: [topicId], count: 5, language: 'en' }, token);

    const free = await register();
    const pro = await register();
    await makePro(pro.user.id);
    for (const start of [set, mock]) {
      const sessions = new Set();
      for (let i = 0; i < 6; i++) {
        const r = await start(freeTopic.id, free.token);
        assert.equal(r.status, 201, `free attempt ${i + 1}: ${JSON.stringify(r.body)}`);
        assert.equal(r.body.questions.length, 5);
        sessions.add(r.body.sessionId);
        await submit(r.body.sessionId, free.token);
        const l = await start(proTopic.id, free.token);
        assert.deepEqual([l.status, l.body.code], [403, 'PRO_REQUIRED']);
        assert.equal((await start(proTopic.id, pro.token)).status, 201, `pro attempt ${i + 1}`);
      }
      assert.equal(sessions.size, 6, 'every attempt is its own set');
    }
    const status = (await call('GET', `/me/topic-status?examId=${EXAM}&subjectId=${flat.id}`, undefined, free.token)).body.statuses[freeTopic.id];
    assert.equal(status.practice.attempts, 6);
    assert.equal(status.mock.attempts, 6);
    const s = (await call('GET', '/subscription', undefined, free.token)).body;
    assert.equal(s.limits.setsPerDay, null);
    assert.equal(s.remainingToday.sets, null);
    assert.equal(s.usageToday.sets, 6);
  } finally {
    Object.assign(config.plans, saved);
  }
});

for (const kind of ['practice', 'mock']) {
  test(`${kind}: unseen questions first, then repeats with the wrong answers first; best score kept`, async () => {
    const { token, user } = await register();
    const start = () => (kind === 'practice'
      ? call('POST', '/questions/generate', { examId: EXAM, topicIds: [freeTopic.id], difficulty: 'mixed', count: 6, language: 'en' }, token)
      : call('POST', '/mock/start', { examId: EXAM, kind: 'chapter', subjectIds: [flat.id], topicIds: [freeTopic.id], count: 6, language: 'en' }, token));
    const one = (await start()).body;
    const a = await bankIds(one.sessionId);
    const wrong = a.slice(0, 2);
    assert.equal(one.practiceAgain, null);
    await submit(one.sessionId, token, wrong);
    const two = (await start()).body;
    const b = await bankIds(two.sessionId);
    assert.equal(two.practiceAgain, null);
    assert.equal(new Set([...a, ...b]).size, 12, 'the second set is all new');
    await submit(two.sessionId, token);
    const three = (await start()).body;
    assert.deepEqual(three.practiceAgain, { repeats: 6, unseen: 0 });
    const c = await bankIds(three.sessionId);
    assert.ok(wrong.every((id) => c.includes(id)), 'mistakes come back first');
    await submit(three.sessionId, token, c);
    const st = (await call('GET', `/me/topic-status?examId=${EXAM}&subjectId=${flat.id}`, undefined, token)).body.statuses[freeTopic.id][kind];
    assert.equal(st.attempts, 3);
    if (kind === 'practice') assert.deepEqual([st.bestCorrect, st.bestTotal], [6, 6]);
    else assert.ok(st.bestScore === st.bestMax && st.lastScore < 0, JSON.stringify(st));
    assert.equal(await db.results.countDocuments({ userId: user.id }), 3, 'every attempt is saved');
  });
}

test('chapter tests open for chapters that have no flat topic, and for learning-only subjects', async () => {
  const { token } = await register();
  for (const [examId, topicId] of [['ibps_so_it', 'pk.engineering_mathematics'], ['rrb_group_d', 'physics.units_measurements']]) {
    await db.questionBank.insertMany(Array.from({ length: 6 }, (_, i) => ({
      _id: `${topicId}${i}`, fingerprint: `${topicId}${i}`, source: 'ai', status: 'approved', topicId, difficulty: 'medium',
      language: 'en', sourceLang: 'en', examIds: [examId], correctIndex: 0, createdAt: new Date(),
      en: { question: `${topicId} ${i}?`, options: ['a', 'b', 'c', 'd'], explanation: 'e', steps: [] },
    })));
    for (let i = 0; i < 3; i++) {
      const r = await call('POST', '/mock/start', { examId, kind: 'chapter', topicIds: [topicId], count: 5, language: 'en' }, token);
      assert.equal(r.status, 201, `${examId} ${topicId}: ${JSON.stringify(r.body)}`);
      assert.equal(r.body.questions.length, 5);
    }
  }
  const bad = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: ['no.such'], count: 5, language: 'en' }, token);
  assert.notEqual(bad.status, 201);
});
