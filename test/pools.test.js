// Global question bank: exam-wise mapping, stages, capacity pools, Mixed
// difficulty, AI-only-when-needed. Real local MongoDB (own test database).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp, splitCount } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { BankPools, examStages, examsForTopic } from '../src/services/bankPools.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { getSyllabus } from '../src/services/examService.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_pools';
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

let db, server, base, bank, pools;
const quant = getSyllabus('ssc_cgl').subjects.find((s) => s.id === 'quant');
const TOPIC = quant.topics[0].id;
let seq = 0;
const q = (topicId, difficulty) => {
  const n = seq++;
  return {
    topicId, difficulty, validation: { status: 'passed' },
    question: `Pool question ${n} on ${topicId}, find the value?`,
    options: [`p${n}a`, `p${n}b`, `p${n}c`, `p${n}d`], correctIndex: n % 4, explanation: 'Because.',
  };
};

/** Fake AI: records each call; writes [count] valid questions at the asked level. */
const ai = {
  calls: [],
  async generate(req) {
    this.calls.push({ difficulty: req.difficulty, count: req.count, stage: req.stage?.id ?? null });
    return { isPreview: false, model: 'fake', questions: Array.from({ length: req.count }, () => q(req.topics[0].id, req.difficulty)) };
  },
};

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
  const r = await call('POST', '/auth/register', { name: 'Pool Student', mobile, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.token;
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  pools = new BankPools({ poolConfig: db.poolConfig, bank: db.questionBank });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: ai,
    bank,
    pools,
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
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('default capacity: Maths 2,000 per topic split 600 / 800 / 600; other subjects 600', async () => {
  const c = await pools.configFor({ topicId: TOPIC, subjectId: 'quant' });
  assert.equal(c.capacity, 2000);
  assert.deepEqual(splitCount(2000, c.distribution), [['easy', 600], ['medium', 800], ['hard', 600]]);
  assert.deepEqual(['easy', 'medium', 'hard'].map((d) => BankPools.targetFor(c, d)), [600, 800, 600]);
  // Other subjects: the configured default (600), overridable per subject / topic.
  assert.equal((await pools.configFor({ topicId: 'x', subjectId: 'english' })).capacity, 600);
  await pools.setConfig('topic:x', { capacity: 900 }, 'admin');
  assert.equal((await pools.configFor({ topicId: 'x', subjectId: 'english' })).capacity, 900);
  await db.poolConfig.deleteOne({ _id: 'topic:x' });
  assert.equal(splitCount(10, c.distribution).map(([, n]) => n).reduce((a, b) => a + b), 10);
});

test('stages come only from official patterns; no stages for exams without one', () => {
  const po = examStages('ibps_po').map((s) => s.id);
  assert.ok(po.includes('prelims') && po.includes('mains'));
  assert.ok(!po.includes('interview'));
  assert.deepEqual(examStages('ssc_cgl'), []);
  assert.deepEqual(examStages('rrb_ntpc'), []);
});

test('exam mapping by syllabus topic id; strict exam filter; stage pools include all-level', async () => {
  assert.ok(examsForTopic(TOPIC).includes('ssc_cgl'));
  const [a] = await bank.add([q(TOPIC, 'easy')], { examId: 'ssc_cgl', language: 'en', examsOf: () => ['ssc_cgl'] });
  const [m] = await bank.add([q(TOPIC, 'easy')], { examId: 'ssc_cgl', language: 'en', examsOf: () => ['ssc_cgl'], stage: 'mains' });
  const pick = (examId, stage = null) =>
    bank.pick({ topicIds: [TOPIC], difficulty: 'easy', language: 'en', count: 50, examId, stage }).then((r) => r.map((x) => x.bankId));
  assert.deepEqual(await pick('some_other_exam'), [], 'never served to an unmapped exam');
  assert.ok((await pick('ssc_cgl')).includes(a.bankId));
  const prelims = await pick('ssc_cgl', 'prelims');
  assert.ok(prelims.includes(a.bankId), 'all-level question serves every stage');
  assert.ok(!prelims.includes(m.bankId), 'a Mains question is not served for Prelims');
  assert.ok((await pick('ssc_cgl', 'mains')).includes(m.bankId));
  const doc = await db.questionBank.findOne({ _id: a.bankId });
  assert.deepEqual(doc.examIds, ['ssc_cgl']);
  assert.equal(doc.stage, null);
});

test('capacity: never approved past target, even with parallel saves; extras wait for admin', async () => {
  const topic = quant.topics[1].id;
  await pools.setConfig(`topic:${topic}`, { capacity: 4, distribution: { easy: 1, medium: 0, hard: 0 } }, 'admin');
  const batch = () => Array.from({ length: 3 }, () => q(topic, 'easy'));
  await Promise.all([
    bank.add(batch(), { examId: 'ssc_cgl', language: 'en', pools, subjectOf: () => 'quant' }),
    bank.add(batch(), { examId: 'ssc_cgl', language: 'en', pools, subjectOf: () => 'quant' }),
  ]);
  assert.equal(await db.questionBank.countDocuments({ topicId: topic, status: 'approved' }), 4);
  const held = await db.questionBank.find({ topicId: topic, status: 'pending' }).toArray();
  assert.equal(held.length, 2, 'nothing deleted');
  assert.ok(held.every((d) => d.qualityIssues.includes('over_capacity')));
  assert.equal(await pools.count({ topicId: topic, language: 'en', difficulty: 'easy' }), 4);
});

test('generate: full pool → stored questions, no AI call; partial → AI writes only the gap', async () => {
  const token = await register('9876500001');
  const topic = quant.topics[2].id;
  await pools.setConfig(`topic:${topic}`, { capacity: 5, distribution: { easy: 0, medium: 1, hard: 0 } }, 'admin');
  await bank.add(Array.from({ length: 8 }, () => q(topic, 'medium')), {
    examId: 'ssc_cgl', language: 'en', pools, subjectOf: () => 'quant', examsOf: examsForTopic,
  });
  ai.calls.length = 0;
  let r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'medium', count: 4, language: 'en', source: 'ai' }, token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(ai.calls.length, 0, 'no AI call when the pool is full');
  assert.equal(r.body.questions.length, 4);

  // 4 of the 8 stored are still unseen: they come first; the AI writes only the other 2.
  await pools.setConfig(`topic:${topic}`, { capacity: 7 }, 'admin');
  r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'medium', count: 6, language: 'en', source: 'ai' }, token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(ai.calls, [{ difficulty: 'medium', count: 2, stage: null }]);
  assert.equal(r.body.questions.length, 6);
  assert.equal(new Set(r.body.questions.map((x) => x.question)).size, 6, 'no question twice');
});

test('generate: unseen stored questions first — the AI writes only the shortfall; a covered set makes no AI call', async () => {
  const token = await register('9876500009');
  const topic = quant.topics[5].id;
  // No capacity target: only "unseen first" decides.
  await bank.add(Array.from({ length: 3 }, () => q(topic, 'easy')), {
    examId: 'ssc_cgl', language: 'en', pools, subjectOf: () => 'quant', examsOf: examsForTopic,
  });
  ai.calls.length = 0;
  let r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'easy', count: 5, language: 'en', source: 'ai' }, token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(ai.calls.map((c) => c.count), [2], '3 stored + 2 new');
  assert.equal(r.body.questions.length, 5);

  // Another student: all 5 are unseen for them → no AI call at all.
  const other = await register('9876500010');
  ai.calls.length = 0;
  r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'easy', count: 5, language: 'en', source: 'ai' }, other);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(ai.calls.length, 0, 'the pool covered the set');
  assert.equal(r.body.questionSource, 'bank');
});

test('generate: Mixed splits AI calls by distribution; stage is validated', async () => {
  const token = await register('9876500002');
  const topic = quant.topics[3].id;
  ai.calls.length = 0;
  let r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'mixed', count: 10, language: 'en', source: 'ai' }, token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(ai.calls.map((c) => [c.difficulty, c.count]), [['easy', 3], ['medium', 4], ['hard', 3]]);

  r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'easy', count: 5, language: 'en', source: 'ai', stage: 'mains' }, token);
  assert.equal(r.status, 400);
  assert.match(JSON.stringify(r.body), /BAD_STAGE/);

  r = await call('GET', '/exams/ibps_po/stages', undefined, token);
  assert.equal(r.status, 200);
  assert.ok(r.body.stages.some((s) => s.id === 'mains'));
});

test('admin pool routes: admins only; bad distribution refused; inventory counts approved only', async () => {
  const token = await register('9876500003');
  let r = await call('GET', '/admin/bank/inventory', undefined, token);
  assert.equal(r.status, 403);
  await db.users.updateOne({ mobile: '9876500003' }, { $set: { role: 'admin' } });
  r = await call('PUT', '/admin/bank/pools/subject:quant', { distribution: { easy: 0.5, medium: 0.5, hard: 0.5 } }, token);
  assert.equal(r.status, 400);
  r = await call('PUT', '/admin/bank/pools/subject:quant', { capacity: 2500 }, token);
  assert.equal(r.status, 200);
  assert.equal(r.body.capacity, 2500);
  r = await call('GET', '/admin/bank/inventory?examId=ssc_cgl&language=en', undefined, token);
  assert.equal(r.status, 200);
  const t = r.body.topics.find((x) => x.topicId === quant.topics[1].id);
  assert.equal(t.approved, 4);
  assert.ok(r.body.pending >= 2);
});
