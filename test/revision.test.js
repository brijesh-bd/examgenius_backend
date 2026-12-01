// Quick Revision: subject-aware validation, shared cache, progress, Library,
// search and admin review — against a real local MongoDB (own database).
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
import { SampleQuestionGenerator, GenerationError } from '../src/services/questionGenerator.js';
import { getSyllabus, listCategories } from '../src/services/examService.js';
import { RevisionStore, buildRevisionPrompt, checkRevision, subjectKind, KIND_GUIDE, SUBJECT_KINDS } from '../src/services/quickRevision.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_revision';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: { free: { setsPerDay: 10, aiSetsPerDay: 1, maxQuestionsPerSet: 10, maxSaved: 10, customCount: false }, pro: {}, trialDays: 7, offers: [] },
};

const pts = (n, p = 'Point') => Array.from({ length: n }, (_, i) => `${p} number ${i + 1} about this chapter.`);
const hiPts = (n) => Array.from({ length: n }, (_, i) => `यह अध्याय का महत्वपूर्ण बिंदु संख्या ${i + 1} है।`);
const formula = (i) => ({
  group: 'Basics',
  name: `Formula ${i}`,
  formula: `P${i} = (V/T) × 100`,
  meaning: 'Share of the total expressed per hundred.',
  symbols: [{ symbol: 'V', meaning: 'value' }, { symbol: 'T', meaning: 'total' }],
  conditions: 'T ≠ 0',
  example: { problem: '400 out of 500?', steps: ['400/500 = 0.8', '0.8 × 100 = 80'], answer: '80%' },
  shortcut: '',
});
function goodContent(kind, language = 'en') {
  const P = language === 'hi' ? hiPts : pts;
  return {
    overview: language === 'hi'
      ? 'यह अध्याय प्रतिशत की मूल अवधारणा, सूत्र और परीक्षा में पूछे जाने वाले प्रश्नों के प्रकार समझाता है।'
      : 'This chapter covers the core idea, the main rules and the exam patterns of the topic in detail.',
    definitions: [{ term: 'Term', definition: 'Definition' }],
    concepts: [{ heading: 'Rule A', body: 'Body A' }, { heading: 'Rule B', body: 'Body B' }, { heading: 'Rule C', body: 'Body C' }, { heading: 'Rule D', body: 'Body D' }],
    formulas: kind === 'mathematics' ? [formula(1), formula(2), formula(3)] : [],
    reactions: [],
    examples: [{ title: 'E', problem: 'P', steps: ['s1'], answer: 'A' }, { title: 'E2', problem: 'P2', steps: ['s1'], answer: 'B' }],
    facts: P(10, 'Fact'),
    timeline: [],
    vocabulary: [],
    tables: [{ title: 'T', headers: ['A', 'B'], rows: [['1', '2']] }],
    tricks: [], confusions: [], mistakes: [],
    examPoints: P(4),
    lastMinute: P(6),
    quiz: [{ question: 'Q?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'b' }],
    diagram: null,
  };
}

class FakeRevisionAi {
  calls = 0;
  fail = false;
  delayMs = 0;
  last = null;
  async generate(req) {
    this.calls++;
    this.last = req;
    if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
    if (this.fail) throw new GenerationError('The revision content was incomplete. Please try again.');
    return { ...checkRevision(goodContent(req.kind, req.language), req), model: 'fake-revision' };
  }
}

let db;
let server;
let base;
const ai = new FakeRevisionAi();
const cgl = getSyllabus('ssc_cgl').subjects;
const quant = cgl.find((s) => s.id === 'quant');
const chapter = quant.topics[0];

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
  const r = await call('POST', '/auth/register', { name: 'Rev Student', mobile, password: 'password123', targetExamId: 'ssc_cgl' });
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
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    questionReports: db.questionReports,
    revisionStore: new RevisionStore(db),
    revisionGenerator: ai,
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

test('every syllabus subject of every exam gets a revision format (no exam is hardcoded)', () => {
  for (const c of listCategories()) {
    for (const e of c.exams) {
      for (const s of getSyllabus(e.id)?.subjects ?? []) {
        for (const t of s.topics) assert.ok(SUBJECT_KINDS.includes(subjectKind(s, t.name)), `${e.id}/${s.id}/${t.id}`);
      }
    }
  }
  for (const k of SUBJECT_KINDS) assert.ok(KIND_GUIDE[k], k);
  assert.equal(subjectKind({ id: 'quant', name: 'Mathematics' }, 'Percentage'), 'mathematics');
  assert.equal(subjectKind({ id: 'general_science', name: 'General Science' }, 'Light and optics'), 'physics');
  assert.equal(subjectKind({ id: 'computer', name: 'Computer Knowledge' }, 'Networking'), 'computer');
  const p = buildRevisionPrompt({ exam: { name: 'SSC CGL' }, subject: quant, chapter: 'Percentage', scope: '- Percentage', language: 'hi', kind: 'mathematics' });
  assert.match(p, /EVERY important exam formula/);
  assert.match(p, /Hindi \(Devanagari\)/);
});

test('validation: maths needs complete formulas; incomplete parts dropped; wrong language / thin content refused', () => {
  const req = { kind: 'mathematics', language: 'en' };
  const ok = checkRevision(goodContent('mathematics'), req);
  assert.equal(ok.content.formulas.length, 3);
  assert.equal(ok.content.formulas[0].symbols.length, 2);

  // A formula without a solved example is dropped; then too few formulas → refused.
  const noExample = goodContent('mathematics');
  noExample.formulas[2] = { ...noExample.formulas[2], example: { problem: '', steps: [], answer: '' } };
  assert.throws(() => checkRevision(noExample, req), (e) => e instanceof GenerationError && e.problems.includes('formulas'));

  // Hindi requested, English written → refused.
  assert.throws(() => checkRevision(goodContent('general_awareness', 'en'), { kind: 'general_awareness', language: 'hi' }), (e) => e.problems.includes('language'));
  const hi = checkRevision(goodContent('general_awareness', 'hi'), { kind: 'general_awareness', language: 'hi' });
  assert.ok(hi.content.facts.length >= 8);

  // Unverifiable "asked in" claims are removed; a vague diagram is not kept; duplicates removed.
  const c = goodContent('computer');
  c.examPoints = [...c.examPoints, 'This was asked in SSC CGL 2023 twice.', c.examPoints[0]];
  c.diagram = { title: 'Guess', parts: [{ label: 'A', description: 'x' }] };
  const out = checkRevision(c, { kind: 'computer', language: 'en' });
  assert.ok(!out.content.examPoints.some((x) => /asked in/i.test(x)));
  assert.equal(out.content.examPoints.length, 4, 'duplicate dropped');
  assert.equal(out.content.diagram, null);
  assert.ok(out.quality.dropped.includes('diagram'));
  // Bad quiz items are removed (one correct answer, four distinct options).
  const q = goodContent('general');
  q.quiz.push({ question: 'Bad', options: ['a', 'a', 'b', 'c'], correctIndex: 0, explanation: '' });
  assert.equal(checkRevision(q, { kind: 'general', language: 'en' }).content.quiz.length, 1);

  const thin = { overview: 'short', lastMinute: [], examPoints: [] };
  assert.throws(() => checkRevision(thin, req), (e) => e.problems.includes('overview') && e.problems.includes('lastMinute'));
});

test('tree: every subject and chapter of the exam, with availability and progress', async () => {
  const { token } = await register('9100000001');
  const r = await call('GET', '/revision/tree?examId=ssc_cgl&language=en', undefined, token);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.subjects.map((s) => s.id), cgl.map((s) => s.id));
  for (const s of r.body.subjects) assert.equal(s.chapters.length, cgl.find((x) => x.id === s.id).topics.length);
  assert.ok(r.body.subjects.flatMap((s) => s.chapters).every((c) => c.available === false));
  // Future exams work the same (any catalog exam).
  for (const examId of ['rrb_ntpc', 'ibps_so_it', 'ssc_je']) {
    assert.equal((await call('GET', `/revision/tree?examId=${examId}`, undefined, token)).status, 200, examId);
  }
});

test('generate once, shared with every student; no duplicate copies; Library + progress per student', async () => {
  const a = await register('9100000002');
  const b = await register('9100000003');
  const path = `/revision/content?examId=ssc_cgl&itemId=${chapter.id}&language=en`;
  assert.equal((await call('GET', path, undefined, a.token)).body.code, 'REVISION_NOT_GENERATED');

  // Two students open the same new chapter at once → one AI call, one copy.
  ai.delayMs = 150;
  const [ra, rb] = await Promise.all([
    call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: chapter.id, language: 'en' }, a.token),
    call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: chapter.id, language: 'en' }, b.token),
  ]);
  ai.delayMs = 0;
  assert.equal(ai.calls, 1);
  assert.deepEqual([ra.status, rb.status].sort(), [200, 201]);
  assert.equal(ra.body.id, rb.body.id);
  assert.equal(ra.body.kind, 'mathematics');
  assert.equal(ai.last.kind, 'mathematics');
  assert.ok(ra.body.content.formulas.length >= 3);
  assert.equal(await db.revisionContent.countDocuments({}), 1);
  assert.equal(await db.aiGenerationLog.countDocuments({ feature: 'revision' }), 1, 'quota counted once, for the new AI copy');

  // Later readers: cache, no AI.
  const again = await call('GET', path, undefined, b.token);
  assert.equal(again.status, 200);
  assert.equal(again.body.source, 'cache');
  assert.equal(ai.calls, 1);

  // Hindi is a separate copy.
  const hi = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: chapter.id, language: 'hi' }, a.token);
  assert.equal(hi.status, 201);
  assert.equal(hi.body.language, 'hi');

  // Bookmark / revised are per student.
  const flags = await call('PUT', '/revision/progress', { examId: 'ssc_cgl', itemId: chapter.id, language: 'en', bookmarked: true, revised: true }, a.token);
  assert.equal(flags.body.revised, true);
  const treeA = await call('GET', '/revision/tree?examId=ssc_cgl&language=en', undefined, a.token);
  const nodeA = treeA.body.subjects.find((s) => s.id === 'quant').chapters.find((c) => c.id === chapter.id);
  assert.deepEqual([nodeA.available, nodeA.bookmarked, nodeA.revised], [true, true, true]);
  assert.equal(treeA.body.recent[0].itemId, chapter.id);
  const treeB = await call('GET', '/revision/tree?examId=ssc_cgl&language=en', undefined, b.token);
  assert.equal(treeB.body.subjects.find((s) => s.id === 'quant').chapters.find((c) => c.id === chapter.id).revised, false);

  // My Library → Quick Revision (category SSC; never mixed with others).
  const lib = await call('GET', '/revision/library?category=ssc', undefined, a.token);
  assert.equal(lib.body.total, 2, 'English + Hindi copies opened');
  assert.equal((await call('GET', '/revision/library?category=railway', undefined, a.token)).body.total, 0);
  const bm = await call('GET', '/revision/library?category=ssc&bookmarked=true', undefined, a.token);
  assert.equal(bm.body.total, 1);
  const sum = await call('GET', '/revision/library/summary', undefined, a.token);
  assert.deepEqual(sum.body.categories, [{ category: 'ssc', count: 2 }]);

  // Search: chapter names and published text.
  const s1 = await call('GET', `/revision/search?examId=ssc_cgl&language=en&q=${encodeURIComponent(chapter.name.slice(0, 5))}`, undefined, a.token);
  assert.ok(s1.body.results.some((x) => x.itemId === chapter.id && x.available));
  const s2 = await call('GET', '/revision/search?examId=ssc_cgl&language=en&q=Formula%202', undefined, a.token);
  assert.ok(s2.body.results.some((x) => x.itemId === chapter.id && x.snippet));
});

test('failed / incomplete AI output is never published; admin reject → regenerated as a new version', async () => {
  const { token, user } = await register('9100000004');
  const other = quant.topics[1];
  ai.fail = true;
  const bad = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: other.id, language: 'en' }, token);
  ai.fail = false;
  assert.ok(bad.status >= 400);
  assert.equal(await db.revisionContent.countDocuments({ itemId: other.id }), 0);

  const first = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: other.id, language: 'en' }, token);
  assert.equal(first.body.version, 1);
  assert.equal((await call('GET', '/admin/revision', undefined, token)).status, 403);
  await db.users.updateOne({ _id: user.id }, { $set: { role: 'admin' } });
  const queue = await call('GET', '/admin/revision?status=published', undefined, token);
  assert.ok(queue.body.items.some((x) => x._id === first.body.id));
  assert.equal(queue.body.items[0].content, undefined, 'list without full content');

  await call('POST', `/admin/revision/${first.body.id}/review`, { action: 'reject', comment: 'wrong example' }, token);
  assert.equal((await call('GET', `/revision/content?examId=ssc_cgl&itemId=${other.id}&language=en`, undefined, token)).status, 404);
  const second = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: other.id, language: 'en' }, token);
  assert.equal(second.status, 201);
  assert.equal(second.body.version, 2);
  const ok = await call('POST', `/admin/revision/${second.body.id}/review`, { action: 'approve' }, token);
  assert.equal(ok.body.status, 'approved');
  assert.equal((await call('GET', `/revision/content?examId=ssc_cgl&itemId=${other.id}&language=en`, undefined, token)).body.status, 'approved');

  // Unknown chapter for the exam.
  assert.equal((await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: 'nope.x', language: 'en' }, token)).status, 400);
});
