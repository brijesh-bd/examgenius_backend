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
import { getSyllabus, learningItems, listCategories } from '../src/services/examService.js';
import { RevisionStore, REVISION_VERSION, buildRevisionPrompt, checkRevision, equationBalance, unexplainedSymbols, subjectKind, KIND_GUIDE, SUBJECT_KINDS } from '../src/services/quickRevision.js';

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
const hiPts = (n, p = 'बिंदु') => Array.from({ length: n }, (_, i) => `यह अध्याय का महत्वपूर्ण ${p} संख्या ${i + 1} है।`);
const formula = (i) => ({
  group: 'Basics',
  name: `Formula ${i}`,
  formula: `P${i} = (V/T) × 100`,
  meaning: 'Share of the total expressed per hundred.',
  symbols: [{ symbol: `P${i}`, meaning: 'percentage' }, { symbol: 'V', meaning: 'value' }, { symbol: 'T', meaning: 'total' }],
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
    facts: language === 'hi' ? hiPts(10, 'तथ्य') : pts(10, 'Fact'),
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
  const res = await fetch((path.startsWith('http') ? '' : base) + path, {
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
  server = await startServer();
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

/** One API instance on the shared test DB (a 2nd call = a 2nd backend instance with its own memory). */
async function startServer() {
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
    revisionLease: { leasePollMs: 40 },
  });
  const s = app.listen(0);
  await new Promise((r) => s.once('listening', r));
  return s;
}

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
  assert.equal(ok.content.formulas[0].symbols.length, 3);

  // A formula without a solved example is dropped (the rest are kept — no fixed minimum count)…
  const noExample = goodContent('mathematics');
  noExample.formulas[2] = { ...noExample.formulas[2], example: { problem: '', steps: [], answer: '' } };
  const kept = checkRevision(noExample, req);
  assert.equal(kept.content.formulas.length, 2);
  assert.ok(kept.quality.dropped.some((d) => d.startsWith('formula:Formula 3:incomplete')));
  // …but a maths copy with neither formulas nor solved examples is refused.
  const none = goodContent('mathematics');
  none.formulas = none.formulas.map((f) => ({ ...f, example: { problem: '', steps: [], answer: '' } }));
  none.examples = [];
  assert.throws(() => checkRevision(none, req), (e) => e instanceof GenerationError && e.problems.includes('formulas'));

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

// ── v2 validation: subject kinds, formulas, equations, quiz, language, claims ──

const en = (k) => ({ kind: k, language: 'en' });
const refused = (fn, problem) => assert.throws(fn, (e) => e instanceof GenerationError && e.code === 'AI_INCOMPLETE' && (!problem || e.problems.includes(problem)));

test('every subject kind: valid English and Hindi output passes; empty kind-core is refused', () => {
  for (const kind of SUBJECT_KINDS) {
    for (const language of ['en', 'hi']) {
      const out = checkRevision(goodContent(kind, language), { kind, language });
      assert.equal(out.quality.passed, true, `${kind}/${language}`);
      assert.equal(out.quality.revisionVersion, REVISION_VERSION);
      assert.equal(out.quality.factCheck, 'structural-only');
    }
    // Overview + points only (nothing of the subject's core) is not a revision.
    const bare = { overview: goodContent(kind).overview, examPoints: pts(3), lastMinute: pts(4, 'Recap') };
    refused(() => checkRevision(bare, en(kind)));
  }
});

test('small chapter: no fixed minimums that force filler (1 formula, no quiz, empty optional fields)', () => {
  const small = {
    overview: 'This short unit covers a single rule for successive percentage change used in exams.',
    formulas: [{
      name: 'Successive change', formula: 'R = a + b + (ab/100)', meaning: 'Net % change after two changes.',
      symbols: [{ symbol: 'R', meaning: 'net change %' }, { symbol: 'a, b', meaning: 'the two changes %' }],
      conditions: '', example: { problem: '+10% then +20%?', steps: ['10 + 20 + 200/100', '= 32'], answer: '32%' }, shortcut: '',
    }],
    examPoints: ['Use the sign of each change.', 'A decrease is a negative value.'],
    lastMinute: ['R = a + b + ab/100', 'Decrease → negative sign', 'Works for price × quantity too'],
    quiz: [], tables: [], facts: [],
  };
  const out = checkRevision(small, en('mathematics'));
  assert.equal(out.content.formulas.length, 1);
  assert.deepEqual(out.content.quiz, []);
  assert.equal(out.content.diagram, null);
});

test('formulas: relation, brackets, every symbol explained, answer reached in steps; LaTeX repaired; units kept', () => {
  assert.deepEqual(unexplainedSymbols('v = u + at', [{ symbol: 'v' }, { symbol: 'u' }, { symbol: 'a' }, { symbol: 't' }]), []);
  assert.deepEqual(unexplainedSymbols('SI = (P × R × T)/100', [{ symbol: 'P' }, { symbol: 'R' }, { symbol: 'T' }]), ['SI']);
  assert.deepEqual(unexplainedSymbols('A = P(1 + R/100)ⁿ', [{ symbol: 'A' }, { symbol: 'P' }, { symbol: 'R' }, { symbol: 'n' }]), []);

  const c = goodContent('mathematics');
  c.formulas.push(
    { ...formula(4), name: 'No relation', formula: 'P4 × V × T' },
    { ...formula(5), name: 'Brackets', formula: 'P5 = ((V/T) × 100' },
    { ...formula(6), name: 'Missing symbol', formula: 'P6 = (V/T) × K' },
    { ...formula(7), name: 'Wrong answer', example: { problem: '400 of 500?', steps: ['400/500 = 0.8', '0.8 × 100 = 80'], answer: '75%' } },
    { ...formula(8), name: 'Latex', formula: 'P8 = \\frac{V}{T} \\times 100' },
  );
  const out = checkRevision(c, en('mathematics'));
  const names = out.content.formulas.map((f) => f.name);
  assert.deepEqual(names, ['Formula 1', 'Formula 2', 'Formula 3', 'Latex']);
  assert.equal(out.content.formulas[3].formula, 'P8 = (V)/(T) × 100');
  for (const reason of ['no-relation', 'brackets', 'symbols(K)', 'answer-not-in-steps']) assert.ok(out.quality.dropped.some((d) => d.includes(reason)), reason);

  // Mostly broken formulas → the copy is not trusted.
  const broken = goodContent('mathematics');
  broken.formulas = [formula(1), { ...formula(2), formula: 'nothing' }, { ...formula(3), formula: 'P3 = X' }];
  refused(() => checkRevision(broken, en('mathematics')), 'formulas');

  // Physics: symbol units preserved.
  const ph = goodContent('physics');
  ph.formulas = [{
    name: 'First equation of motion', formula: 'v = u + at', meaning: 'Final velocity under uniform acceleration.',
    symbols: [{ symbol: 'v', meaning: 'final velocity', unit: 'm/s' }, { symbol: 'u', meaning: 'initial velocity', unit: 'm/s' }, { symbol: 'a', meaning: 'acceleration', unit: 'm/s²' }, { symbol: 't', meaning: 'time', unit: 's' }],
    conditions: 'Uniform acceleration only.', example: { problem: 'u = 2 m/s, a = 3 m/s², t = 4 s', steps: ['v = 2 + 3 × 4', 'v = 14 m/s'], answer: '14 m/s' }, shortcut: '',
  }];
  const p = checkRevision(ph, en('physics'));
  assert.equal(p.content.formulas[0].symbols[2].unit, 'm/s²');
});

test('chemistry: equations need an arrow and balanced atoms (parseable ones); conditions allowed', () => {
  assert.equal(equationBalance('2H₂ + O₂ → 2H₂O'), 'balanced');
  assert.equal(equationBalance('H₂ + O₂ → H₂O'), 'unbalanced');
  assert.equal(equationBalance('Ca(OH)₂ + CO₂ → CaCO₃ + H₂O'), 'balanced');
  assert.equal(equationBalance('CaCO₃ →(heat) CaO + CO₂'), 'balanced');
  assert.equal(equationBalance('N₂ + 3H₂ ⇌ 2NH₃'), 'balanced');
  assert.equal(equationBalance('Zinc reacts with acid'), 'invalid');
  assert.equal(equationBalance('Glucose + O₂ → energy'), 'unchecked');

  const c = goodContent('chemistry');
  c.reactions = [
    { equation: '2H₂ + O₂ → 2H₂O', note: 'Combustion' },
    { equation: 'Fe + O₂ → Fe₂O₃', note: 'Rusting (unbalanced)' },
    { equation: 'Zn + 2HCl → ZnCl₂ + H₂', note: '' },
    { equation: 'Zn + 2HCl → ZnCl₂ + H₂', note: 'duplicate' },
  ];
  const out = checkRevision(c, en('chemistry'));
  assert.deepEqual(out.content.reactions.map((r) => r.equation), ['2H₂ + O₂ → 2H₂O', 'Zn + 2HCl → ZnCl₂ + H₂']);
  assert.ok(out.quality.dropped.some((d) => d.includes('unbalanced')));

  const bad = goodContent('chemistry');
  bad.reactions = [{ equation: 'H₂ + O₂ → H₂O', note: '' }, { equation: 'Na + Cl₂ → NaCl', note: '' }, { equation: '2H₂ + O₂ → 2H₂O', note: '' }];
  refused(() => checkRevision(bad, en('chemistry')), 'reactions');
});

test('quiz structure, duplicates across sections, placeholder entries', () => {
  const c = goodContent('general');
  c.quiz = [
    { question: 'Index as text?', options: ['A. one', 'B. two', 'C. three', 'D. four'], correctIndex: '2', explanation: 'three' },
    { question: 'Out of range?', options: ['a', 'b', 'c', 'd'], correctIndex: 4, explanation: '' },
    { question: 'Three options?', options: ['a', 'b', 'c'], correctIndex: 0, explanation: '' },
    { question: 'Same options?', options: ['x', 'X', 'y', 'z'], correctIndex: 0, explanation: '' },
    { question: 'Index as text?', options: ['p', 'q', 'r', 's'], correctIndex: 1, explanation: 'dup' },
  ];
  c.examPoints = [...c.examPoints, c.facts[0], 'N/A', '-', 'लागू नहीं'];
  c.mistakes = [c.facts[1].toUpperCase()];
  c.definitions.push({ term: 'Empty', definition: 'None' });
  const out = checkRevision(c, en('general'));
  assert.equal(out.content.quiz.length, 1);
  assert.deepEqual(out.content.quiz[0].options, ['one', 'two', 'three', 'four']);
  assert.equal(out.content.quiz[0].correctIndex, 2);
  assert.equal(out.content.examPoints.length, 4, 'fact repeated as exam point + placeholders removed');
  assert.deepEqual(out.content.mistakes, [], 'same point in another section (case-insensitive) removed');
  assert.ok(!out.content.definitions.some((d) => d.term === 'Empty'));
});

test('language consistency over the whole response, not only the overview', () => {
  const hi = goodContent('biology', 'hi');
  hi.facts = [...hiPts(3), ...pts(7, 'English fact sentence that should have been Hindi')];
  refused(() => checkRevision(hi, { kind: 'biology', language: 'hi' }), 'language');

  const enMixed = goodContent('computer');
  enMixed.facts = [...pts(4), ...hiPts(6)];
  refused(() => checkRevision(enMixed, en('computer')), 'language');

  // A Hindi copy may keep English technical abbreviations; English-subject examples stay in the tested language.
  const hiOk = goodContent('computer', 'hi');
  hiOk.facts.push('TCP (Transmission Control Protocol) एक विश्वसनीय प्रोटोकॉल है जो डेटा सही क्रम में पहुँचाता है।');
  assert.ok(checkRevision(hiOk, { kind: 'computer', language: 'hi' }).content.facts.some((f) => f.startsWith('TCP')));
  const eng = goodContent('english', 'hi');
  eng.concepts[0] = { heading: 'Subject-verb agreement', body: 'एकवचन कर्ता के साथ एकवचन क्रिया आती है।', correct: 'He goes to school.', incorrect: 'He go to school.' };
  const e = checkRevision(eng, { kind: 'english', language: 'hi' });
  assert.equal(e.content.concepts[0].incorrect, 'He go to school.');
});

test('unverifiable previous-year claims and undated time-sensitive claims are removed', () => {
  const ga = goodContent('general_awareness');
  ga.facts = [
    ...ga.facts,
    'The current RBI Governor heads the Monetary Policy Committee.',
    'Recently the repo rate was changed.',
    'Repo rate was 6.5% as of February 2024.',
    'This question was asked in SSC CGL 2022 exam.',
    'Previous year papers often test Article 21.',
  ];
  ga.examPoints = [...ga.examPoints, 'यह प्रश्न पिछले वर्ष पूछा गया था।'];
  const out = checkRevision(ga, en('general_awareness'));
  assert.ok(out.content.facts.includes('Repo rate was 6.5% as of February 2024.'), 'dated fact kept');
  for (const gone of ['current RBI Governor', 'Recently', 'asked in', 'Previous year']) assert.ok(!out.content.facts.some((f) => f.includes(gone)), gone);
  assert.ok(!out.content.examPoints.some((f) => f.includes('पूछा')));
  assert.ok(out.quality.dropped.includes('facts:undated-time-sensitive'));
  assert.ok(out.quality.dropped.includes('facts:unverifiable-claim'));

  // With a reference date the time-sensitive item stays; asOf without a year is ignored.
  ga.asOf = 'March 2025';
  assert.equal(checkRevision(ga, en('general_awareness')).content.asOf, 'March 2025');
  assert.ok(checkRevision(ga, en('general_awareness')).content.facts.some((f) => f.startsWith('Recently')));
  ga.asOf = 'recently';
  assert.equal(checkRevision(ga, en('general_awareness')).content.asOf, '');

  // Physics "current" is not a time word.
  const ph = goodContent('physics');
  ph.facts.push('Electric current is measured in amperes.');
  assert.ok(checkRevision(ph, en('physics')).content.facts.includes('Electric current is measured in amperes.'));
});

// ── Cache versioning, old copies, multi-instance generation ────────────────

test('older-version copies stay readable (outdated), searchable and in the tree; regenerated only on request', async () => {
  const { token } = await register('9100000010');
  const t = quant.topics[2];
  const sv = (await db.revisionContent.findOne({}))?.syllabusVersion;
  assert.ok(sv !== undefined, 'a copy from earlier tests gives the syllabus version');
  // A v1 document as stored by the first release (no revisionVersion field, v1 content shape).
  await db.revisionContent.insertOne({
    _id: 'legacy-v1', key: `${t.id}:en:s${sv}:v1`, itemId: t.id, topicId: t.id, subjectId: 'quant', chapter: t.name, kind: 'mathematics', language: 'en',
    syllabusVersion: sv, examIds: ['ssc_cgl'], version: 1, status: 'published', createdAt: new Date(Date.now() - 86_400_000), updatedAt: new Date(Date.now() - 86_400_000),
    content: { overview: 'Legacy overview of the chapter for compatibility.', concepts: [{ heading: 'Old rule', body: 'Zebracrossing legacy text' }], formulas: [], lastMinute: pts(5), examPoints: pts(3), quiz: [], diagram: null },
    quality: { passed: true },
  });

  const path = `/revision/content?examId=ssc_cgl&itemId=${t.id}&language=en`;
  const before = ai.calls;
  const old = await call('GET', path, undefined, token);
  assert.equal(old.status, 200);
  assert.equal(old.body.outdated, true);
  assert.equal(old.body.id, 'legacy-v1');
  assert.equal(old.body.content.concepts[0].heading, 'Old rule');
  assert.equal(ai.calls, before, 'reading never calls the AI');
  const tree = await call('GET', '/revision/tree?examId=ssc_cgl&language=en', undefined, token);
  assert.equal(tree.body.subjects.find((s) => s.id === 'quant').chapters.find((c) => c.id === t.id).available, true);
  const found = await call('GET', '/revision/search?examId=ssc_cgl&language=en&q=Zebracrossing', undefined, token);
  assert.ok(found.body.results.some((r) => r.itemId === t.id && r.snippet));

  // The student asks for the new format → a new current-version copy; the old one is kept.
  const fresh = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: t.id, language: 'en' }, token);
  assert.equal(fresh.status, 201);
  assert.equal(fresh.body.outdated, false);
  assert.equal(ai.calls, before + 1);
  assert.equal(await db.revisionContent.countDocuments({ itemId: t.id, language: 'en' }), 2);
  assert.ok(await db.revisionContent.findOne({ _id: 'legacy-v1', status: 'published' }), 'old copy untouched');
  const saved = await db.revisionContent.findOne({ _id: fresh.body.id });
  assert.equal(saved.revisionVersion, REVISION_VERSION);
  assert.equal(saved.key, RevisionStore.key({ itemId: t.id, language: 'en', syllabusVersion: sv }));
  const now = await call('GET', path, undefined, token);
  assert.deepEqual([now.body.id, now.body.outdated], [fresh.body.id, false]);
  // Cache hit for the next request: no AI.
  const hit = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: t.id, language: 'en' }, token);
  assert.deepEqual([hit.status, hit.body.source, ai.calls], [200, 'cache', before + 1]);
  // One Library entry per chapter × language for this student.
  assert.equal(await db.revisionProgress.countDocuments({ itemId: t.id }), 1);
});

test('two backend instances: one AI call per chapter copy (shared lease); failure releases the lease', async () => {
  const second = await startServer();
  const base2 = `http://127.0.0.1:${second.address().port}/api/v1`;
  try {
    const a = await register('9100000011');
    const b = await register('9100000012');
    const t = quant.topics[3];
    const before = ai.calls;
    ai.delayMs = 250;
    const [ra, rb] = await Promise.all([
      call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: t.id, language: 'en' }, a.token),
      call('POST', `${base2}/revision/generate`, { examId: 'ssc_cgl', itemId: t.id, language: 'en' }, b.token),
    ]);
    ai.delayMs = 0;
    assert.equal(ai.calls, before + 1, 'one AI call across both instances');
    assert.equal(ra.body.id, rb.body.id);
    assert.equal(await db.revisionContent.countDocuments({ itemId: t.id }), 1);
    assert.equal(await db.aiGenerationLog.countDocuments({ feature: 'revision', topicId: t.id }), 1, 'quota counted once');
    const doc = await db.revisionContent.findOne({ itemId: t.id });
    assert.equal((await db.sectionJobs.findOne({ _id: `revision:${doc.key}` })).state, 'done');
    for (const s of [a, b]) assert.equal((await call('GET', '/revision/library?category=ssc', undefined, s.token)).body.total, 1, 'auto-saved to each Library');

    // A failed generation releases the lease: an immediate retry on the other instance generates.
    const u = quant.topics[4];
    ai.fail = true;
    const bad = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: u.id, language: 'en' }, a.token);
    ai.fail = false;
    assert.ok(bad.status >= 400);
    assert.equal(await db.aiGenerationLog.countDocuments({ feature: 'revision', topicId: u.id }), 0, 'failed attempt not counted');
    const retry = await call('POST', `${base2}/revision/generate`, { examId: 'ssc_cgl', itemId: u.id, language: 'en' }, b.token);
    assert.equal(retry.status, 201);
  } finally {
    second.close();
  }
});

test('single-leaf rule: a chapter split into units is a parent (NOT_LEAF, no AI call); its units and old chapter copies still work', async () => {
  const { token } = await register('9100000013');
  // Any SSC CGL chapter that has learning units.
  let parent = null;
  for (const s of getSyllabus('ssc_cgl').subjects) {
    const units = (learningItems('ssc_cgl', s.id)?.items ?? []).filter((u) => u.unitName);
    if (units.length) {
      parent = { topicId: units[0].topicId, unitId: units[0].id };
      break;
    }
  }
  assert.ok(parent, 'a chapter with units exists');
  const before = ai.calls;
  const r = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: parent.topicId, language: 'en' }, token);
  assert.deepEqual([r.status, r.body.code], [400, 'NOT_LEAF']);
  assert.equal(ai.calls, before, 'refused before any AI call');
  // The unit (a leaf) is generated normally.
  const unit = await call('POST', '/revision/generate', { examId: 'ssc_cgl', itemId: parent.unitId, language: 'en' }, token);
  assert.equal(unit.status, 201);
  // A chapter-level copy saved before the rule stays readable.
  const sv = (await db.revisionContent.findOne({}))?.syllabusVersion;
  await db.revisionContent.insertOne({
    _id: 'legacy-chapter-copy', key: RevisionStore.key({ itemId: parent.topicId, language: 'en', syllabusVersion: sv }), itemId: parent.topicId,
    topicId: parent.topicId, subjectId: 'x', chapter: 'Old chapter copy', kind: 'general', language: 'en', syllabusVersion: sv, examIds: ['ssc_cgl'],
    version: 1, status: 'published', createdAt: new Date(), updatedAt: new Date(), content: { overview: 'Old chapter-level revision content.', lastMinute: [], examPoints: [] },
  });
  const old = await call('GET', `/revision/content?examId=ssc_cgl&itemId=${parent.topicId}&language=en`, undefined, token);
  assert.deepEqual([old.status, old.body.id], [200, 'legacy-chapter-copy']);
});
