// Redesigned AI Study Notes: complete-coverage notes, topic summaries
// (shared cache), specific AI error codes. Fake AI; needs MongoDB.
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
import { NOTE_SECTIONS, NOTES_TEXT_FORMAT, buildNotesPrompt, completeSystemPrompt, tidyText, validateNoteContent } from '../src/services/notesGenerator.js';
import { TopicSummaryStore, checkSummary } from '../src/services/topicSummary.js';
import { AiServiceError, GenerationError } from '../src/services/questionGenerator.js';
import { classifyHttp } from '../src/services/aiErrors.js';
import { templateFor } from '../src/data/contentTemplates.js';
import { syllabusFor } from '../src/data/syllabusTrees/index.js';

const body = 'Work is done when a force moves its point of application through a displacement. '.repeat(8);
const fullContent = (n = 6) => ({
  overview: 'Work, energy and power for RRB exams.',
  explanation: Array.from({ length: n }, (_, i) => ({ heading: `Part ${i + 1}`, body })),
  concepts: [{ term: 'Work', definition: 'W = F·s·cosθ' }],
  examples: [{ title: 'Ex', problem: 'F = 10 N, s = 2 m', steps: ['W = 10 × 2'], answer: '20 J' }],
  flowcharts: [], graphs: [], tables: [], codeExamples: [],
  formulas: [{ name: 'Work', expression: 'W = F s cosθ', meaning: 'F force (N), s displacement (m)' }],
  tips: ['θ = 90° → zero work'], mistakes: ['Forgetting cosθ'], keyPoints: ['SI unit joule'], quickRevision: ['W = Fs cosθ'],
  mcqs: Array.from({ length: 8 }, (_, i) => ({ question: `Q${i}?`, options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: 'a' })),
  nextTopics: ['Energy'],
});

// ── Pure ────────────────────────────────────────────────────────────────────
test('complete notes: thin or cut-down answers are rejected, standard notes unchanged', () => {
  assert.ok(validateNoteContent(fullContent(), NOTE_SECTIONS, { coverage: 'complete' }));
  assert.throws(() => validateNoteContent(fullContent(2), NOTE_SECTIONS, { coverage: 'complete' }), GenerationError);
  // Prompt v3: complete notes carry no MCQs (practice is generated separately).
  assert.deepEqual(validateNoteContent({ ...fullContent(), mcqs: [] }, NOTE_SECTIONS, { coverage: 'complete' }).mcqs, []);
  assert.deepEqual(validateNoteContent(fullContent(), NOTE_SECTIONS, { coverage: 'complete' }).mcqs, [], 'MCQs dropped from complete notes');
  assert.equal(validateNoteContent(fullContent(), NOTE_SECTIONS).mcqs.length, 8, 'standard notes keep MCQs');
  assert.ok(validateNoteContent(fullContent(2), NOTE_SECTIONS), 'standard has no floor');
  // Complete keeps more material than standard.
  const many = { ...fullContent(16), examples: Array.from({ length: 10 }, () => fullContent().examples[0]) };
  assert.equal(validateNoteContent(many, NOTE_SECTIONS, { coverage: 'complete' }).explanation.length, 16);
  assert.equal(validateNoteContent(many, NOTE_SECTIONS).explanation.length, 10);
  // v5 repetition check: ten copies of one example are one example.
  assert.equal(validateNoteContent(many, NOTE_SECTIONS, { coverage: 'complete' }).examples.length, 1);
});

test('complete prompt: syllabus scope, subject guide, no difficulty level; science inside GA', () => {
  const p = buildNotesPrompt({
    exam: { name: 'RRB NTPC' }, subject: { name: 'General Awareness' }, topic: { name: 'Physics › Work' },
    concept: { path: 'General Science › Physics › Work', patterns: ['numerical'] },
    language: 'hi', level: 'exam', sections: NOTE_SECTIONS, coverage: 'complete',
    subjectGuide: 'GENERAL SCIENCE guide', scope: '- Work\n  - Positive work\n  - Zero work',
  });
  assert.ok(p.includes('- Zero work') && p.includes('GENERAL SCIENCE guide') && p.includes('Cover EVERY item'));
  assert.ok(!p.includes('Level:'), 'no difficulty level');
  assert.ok(p.includes('कार्य (Work)'), 'Hindi keeps English technical terms');
  assert.ok(p.includes('Never present an invented question as a previous-year question'));
  assert.ok(p.includes('mcqs: ALWAYS an empty list'));
  assert.equal(templateFor('general_awareness', 'ga.general_science.physics').id, 'science');
  assert.equal(templateFor('general_awareness', 'ga.history').id, 'history_gk');
});

test('topic summary validation', () => {
  assert.throws(() => checkSummary({ covers: '', keyConcepts: [] }), GenerationError);
  const s = checkSummary({ covers: 'Work and energy', keyConcepts: ['a', 'b'], definitions: [{ term: 'W', definition: '' }], formulas: [], principles: [], examFocus: [] });
  assert.deepEqual(s.definitions, [], 'incomplete definitions dropped');
});

// ── HTTP ────────────────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_notes_redesign';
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

const fakeNotes = {
  calls: [],
  failNext: null,
  async generate(req) {
    this.calls.push(req);
    if (this.failNext) {
      const e = this.failNext;
      this.failNext = null;
      throw e;
    }
    return { content: fullContent(), model: 'fake-notes' };
  },
};
const fakeSummary = {
  calls: 0,
  async generate({ language }) {
    this.calls++;
    return { summary: checkSummary({ covers: language === 'hi' ? 'कार्य' : 'Work', keyConcepts: ['Positive work', 'Zero work'] }), model: 'fake' };
  },
};

let db;
let server;
let base;
let token;
before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: { generate: async () => ({ questions: [], isPreview: true }) },
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 500 }),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: fakeNotes,
    topicSummaries: new TopicSummaryStore(db),
    summaryGenerator: fakeSummary,
  });
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  token = (await call('POST', '/auth/register', { name: 'Test User', mobile: '9200000001', email: 'n1@example.com', password: 'password123', targetExamId: 'rrb_ntpc' })).body.token;
});
after(async () => {
  server?.close();
  await db.db.dropDatabase();
  await db.client.close();
});

async function call(method, path, payload, auth = token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// Notes are generated for ONE leaf only (2026-12-02); parent nodes are rejected (NOT_LEAF).
const NODE = 'ga.general_science.physics.physics_basics';

test('complete notes for a syllabus node: all sections, sub-tree scope, saved once, labelled complete', async () => {
  const req = { examId: 'rrb_ntpc', nodeId: NODE, language: 'en', coverage: 'complete', requestKey: 'complete-key-0001' };
  const r = await call('POST', '/notes/generate', req);
  assert.equal(r.status, 201);
  const sent = fakeNotes.calls.at(-1);
  assert.equal(sent.coverage, 'complete');
  assert.deepEqual(sent.sections, NOTE_SECTIONS, 'no section picker: everything');
  assert.ok(sent.scope.trim().length > 0, 'the selected leaf is the scope');
  assert.ok(sent.subjectGuide.startsWith('GENERAL SCIENCE'));
  const saved = await db.studyNotes.findOne({ _id: r.body.id });
  assert.equal(saved.coverage, 'complete');
  assert.equal(saved.syllabusNodeId, NODE);
  // Retried request (e.g. after a timeout) → the same note, no second AI call.
  const calls = fakeNotes.calls.length;
  const again = await call('POST', '/notes/generate', req);
  assert.equal(again.body.id, r.body.id);
  assert.equal(fakeNotes.calls.length, calls);
  // Invalid node → 400 before any AI call.
  assert.equal((await call('POST', '/notes/generate', { ...req, nodeId: 'ga.nope', requestKey: 'complete-key-0002' })).status, 400);
  assert.equal(fakeNotes.calls.length, calls);
});

test('single-leaf rule: parent nodes rejected (NOT_LEAF); hierarchy must match the leaf path; nothing generated', async () => {
  const calls = fakeNotes.calls.length;
  const notesBefore = await db.studyNotes.countDocuments({});
  const base = { examId: 'rrb_ntpc', language: 'en', coverage: 'complete' };
  // Chapter and parent topic → 400 NOT_LEAF, before any AI call.
  for (const [i, id] of ['ga.general_science', 'ga.general_science.physics'].entries()) {
    const r = await call('POST', '/notes/generate', { ...base, nodeId: id, requestKey: `leaf-rule-000${i}` });
    assert.deepEqual([r.status, r.body.code], [400, 'NOT_LEAF'], id);
  }
  // Correct hierarchy for the leaf → accepted.
  const selection = { subjectId: 'general_awareness', chapterId: 'ga.general_science', topicId: 'ga.general_science.chemistry', subtopicId: 'ga.general_science.chemistry.chemistry_basics' };
  const ok = await call('POST', '/notes/generate', { ...base, nodeId: selection.subtopicId, selection, requestKey: 'leaf-rule-ok-01' });
  assert.equal(ok.status, 201);
  assert.equal((await db.studyNotes.findOne({ _id: ok.body.id })).syllabusNodeId, selection.subtopicId, 'notes only for the selected leaf');
  // Wrong chapter / topic / subject / subtopic ≠ nodeId → 400 SELECTION_MISMATCH.
  for (const [field, value] of [['chapterId', 'ga.history'], ['topicId', 'ga.general_science.physics'], ['subjectId', 'general_science'], ['subtopicId', 'ga.general_science.physics.physics_basics']]) {
    const r = await call('POST', '/notes/generate', { ...base, nodeId: selection.subtopicId, selection: { ...selection, [field]: value }, requestKey: `leaf-mismatch-${field}` });
    assert.deepEqual([r.status, r.body.code], [400, 'SELECTION_MISMATCH'], field);
  }
  // Extra (unknown) selection fields are refused too.
  const extra = await call('POST', '/notes/generate', { ...base, nodeId: selection.subtopicId, selection: { ...selection, extra: 'x' }, requestKey: 'leaf-extra-01' });
  assert.equal(extra.status, 400);
  assert.equal(fakeNotes.calls.length, calls + 1, 'only the valid leaf request called the AI');
  assert.equal(await db.studyNotes.countDocuments({}), notesBefore + 1);
});

test('saved notes on parent nodes (before the single-leaf rule) stay readable', async () => {
  const leaf = await db.studyNotes.findOne({ syllabusNodeId: NODE });
  const legacyId = 'legacy-parent-note';
  await db.studyNotes.insertOne({ ...leaf, _id: legacyId, syllabusNodeId: 'ga.general_science', requestKey: 'legacy-parent-key', cacheKey: null });
  const r = await call('GET', `/notes/${legacyId}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.id, legacyId);
});

test('AI failures return specific codes; nothing saved or counted', async () => {
  const before = await db.studyNotes.countDocuments({});
  const quota = await db.aiGenerationLog.countDocuments({});
  const cases = [
    // Errors as the Gemini client tags them (status / finish reason, not message text).
    [classifyHttp(503, { error: { status: 'UNAVAILABLE', message: 'This model is currently experiencing high demand.' } }), 503, 'AI_OVERLOADED'],
    [Object.assign(new AiServiceError('timed out after 180000ms', true), { timedOut: true, code: 'AI_TIMEOUT' }), 503, 'AI_TIMEOUT'],
    [Object.assign(new GenerationError('The AI response was cut off before it finished.'), { code: 'AI_TRUNCATED' }), 502, 'AI_TRUNCATED'],
    [new GenerationError('The AI notes did not cover the whole topic. Nothing was saved; please try again.'), 502, 'AI_INCOMPLETE'],
    [new AiServiceError('AI Study Notes are not available: the server has no AI key configured.', false), 503, 'AI_NOT_CONFIGURED'],
  ];
  for (const [err, status, code] of cases) {
    fakeNotes.failNext = err;
    const r = await call('POST', '/notes/generate', { examId: 'rrb_ntpc', nodeId: NODE, coverage: 'complete', requestKey: `fail-${code}-0001` });
    assert.equal(r.status, status, code);
    assert.equal(r.body.code, code);
  }
  assert.equal(await db.studyNotes.countDocuments({}), before);
  assert.equal(await db.aiGenerationLog.countDocuments({}), quota);
});

test('topic summary: generated once per exam × topic × language, then served from cache', async () => {
  const first = await call('POST', '/notes/topic-summary', { examId: 'rrb_ntpc', nodeId: NODE, language: 'en' });
  assert.equal(first.status, 200);
  assert.equal(first.body.source, 'ai');
  assert.deepEqual(first.body.summary.keyConcepts, ['Positive work', 'Zero work']);
  const second = await call('POST', '/notes/topic-summary', { examId: 'rrb_ntpc', nodeId: NODE, language: 'en' });
  assert.equal(second.body.source, 'cache');
  assert.equal(fakeSummary.calls, 1);
  const hi = await call('POST', '/notes/topic-summary', { examId: 'rrb_ntpc', nodeId: NODE, language: 'hi' });
  assert.equal(hi.body.summary.covers, 'कार्य');
  assert.equal(fakeSummary.calls, 2);
  assert.equal((await call('POST', '/notes/topic-summary', { examId: 'rrb_ntpc', nodeId: 'ga.nope' })).status, 400);
  assert.equal((await call('POST', '/notes/topic-summary', { examId: 'rrb_ntpc', nodeId: NODE }, null)).status, 401);
  assert.equal(await db.studyNotes.countDocuments({ syllabusNodeId: NODE, coverage: { $exists: false } }), 0, 'a summary never creates a note');
});

test('a retry while the first request is still generating joins it: one AI call, one note, one quota entry', async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const original = fakeNotes.generate;
  const slow = original.bind(fakeNotes);
  fakeNotes.generate = async (req) => {
    await gate;
    return slow(req);
  };
  try {
    const calls = fakeNotes.calls.length;
    const quota = await db.aiGenerationLog.countDocuments({});
    const req = { examId: 'rrb_ntpc', nodeId: NODE, coverage: 'complete', requestKey: 'inflight-key-0001' };
    const first = call('POST', '/notes/generate', req);
    await new Promise((r) => setTimeout(r, 50));
    const retry = call('POST', '/notes/generate', req);
    await new Promise((r) => setTimeout(r, 50));
    release();
    const [a, b] = await Promise.all([first, retry]);
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal(a.body.id, b.body.id);
    assert.equal(fakeNotes.calls.length, calls + 1, 'one AI call');
    assert.equal(await db.studyNotes.countDocuments({ requestKey: 'inflight-key-0001' }), 1);
    assert.equal(await db.aiGenerationLog.countDocuments({}), quota + 1, 'counted once');
  } finally {
    fakeNotes.generate = original; // restore (delete removed the method for later tests)
  }
});

test('complete notes v3: heading levels, charts and diagram specs are validated', () => {
  const c = validateNoteContent({
    ...fullContent(),
    explanation: [{ level: 1, heading: 'Motion', body }, { level: 2, heading: 'Speed', body }, { level: 9, heading: 'x', body }, { heading: 'old', body }, { level: 3, heading: 'y', body }],
    charts: [
      { type: 'bar', title: 'Sales', unit: 'units', labels: ['A', 'B', 'C'], values: [10, 20, 15], caption: 'Illustrative data' },
      { type: 'pie', title: 'Share', unit: '%', labels: ['A', 'B'], values: [60, 40], caption: '' },
      { type: 'donut', title: 'Unknown type → bar', unit: '', labels: ['A', 'B'], values: [1, 2], caption: '' },
      { type: 'bar', title: 'Mismatch', unit: '', labels: ['A', 'B'], values: [1], caption: '' },
      { type: 'pie', title: 'Negative', unit: '', labels: ['A', 'B'], values: [-1, 2], caption: '' },
    ],
    diagrams: [
      { title: 'Human eye', kind: 'labelled diagram', parts: [{ label: 'Cornea', description: 'refracts light' }, { label: 'Retina', description: 'forms image' }], explanation: 'Front to back.' },
      { title: 'One part only', kind: 'x', parts: [{ label: 'a', description: '' }], explanation: '' },
    ],
  }, NOTE_SECTIONS, { coverage: 'complete' });
  // v5: up to 4 levels (e.g. संधि → स्वर संधि → प्रकार → दीर्घ संधि); 9 clamps to 4.
  assert.deepEqual(c.explanation.map((e) => e.level), [1, 2, 4, 1, 3]);
  assert.deepEqual(c.charts.map((x) => x.title), ['Sales', 'Share', 'Unknown type → bar']);
  assert.equal(c.charts[2].type, 'bar');
  assert.deepEqual(c.diagrams.map((d) => d.title), ['Human eye']);
});

test('notes v4: run-together points split onto lines; decimals, years and tables untouched', () => {
  assert.equal(tidyText('Layers: 1. Application 2. Presentation 3. Session'), 'Layers:\n1. Application\n2. Presentation\n3. Session');
  assert.equal(tidyText('Protocols • HTTP • FTP • DNS'), 'Protocols\n- HTTP\n- FTP\n- DNS');
  assert.equal(tidyText('g = 9.8 m/s² and version 2.0 (1984).'), 'g = 9.8 m/s² and version 2.0 (1984).');
  assert.equal(tidyText('| 1. a | 2. b |'), '| 1. a | 2. b |');
  assert.equal(tidyText('a\r\n\r\n\r\n\r\nb'), 'a\n\nb');
  // Already well-formatted text is unchanged.
  const good = '### Application Layer\n\n**Definition:** Provides services.\n\n- HTTP\n- FTP\n\n1. Step one\n2. Step two';
  assert.equal(tidyText(good), good);
});

test('notes v4: repeated sections dropped (longer copy kept); text tidied before saving', () => {
  const c = validateNoteContent({
    ...fullContent(),
    explanation: [
      { level: 1, heading: 'OSI Model', body: 'Short.' },
      { level: 1, heading: 'osi model', body: 'A much longer explanation: 1. Application 2. Presentation' },
      { level: 2, heading: 'Application Layer', body },
      { level: 2, heading: 'Presentation Layer', body },
      { level: 2, heading: 'Session Layer', body },
    ],
  }, NOTE_SECTIONS, { coverage: 'complete' });
  assert.deepEqual(c.explanation.map((e) => e.heading), ['osi model', 'Application Layer', 'Presentation Layer', 'Session Layer']);
  assert.equal(c.explanation[0].body, 'A much longer explanation:\n1. Application\n2. Presentation');
});

test('notes v4 prompt: textbook rules, Markdown subset, depth by exam, CS/IT guidance', () => {
  const sys = completeSystemPrompt('GUIDE');
  for (const s of ['MANDATORY WRITING RULES', 'every numbered point on its OWN line', '**Definition:**', 'DEPTH BY EXAM', 'Computer Science / IT', 'OSI']) {
    assert.ok(sys.includes(s), s);
  }
  assert.ok(sys.includes(NOTES_TEXT_FORMAT));
  assert.ok(!sys.includes('no markdown symbols'), 'the old plain-text rule is gone');
  assert.ok(NOTES_TEXT_FORMAT.includes('No emojis, no HTML, no LaTeX'));
});

test('single-leaf rule across subjects: parents rejected, the first leaf of each chapter accepted', async () => {
  const subjects = [
    ['rrb_group_d', 'physics'], ['rrb_group_d', 'chemistry'], ['rrb_group_d', 'biology'],
    ['ibps_so_it', 'computer_networks'], ['ibps_so_it', 'operating_systems'], ['ibps_so_it', 'dbms'],
    ['ibps_so_it', 'data_structures'], ['ibps_so_it', 'algorithms'], ['ssc_cgl', 'statistics'],
  ];
  let n = 0;
  for (const [examId, subjectId] of subjects) {
    const tree = syllabusFor(examId, subjectId);
    const chapter = tree.chapters(examId)[0];
    const topic = tree.childIds(examId, chapter.nodeId)[0];
    for (const parent of [chapter.nodeId, topic]) {
      const r = await call('POST', '/notes/generate', { examId, nodeId: parent, coverage: 'complete', requestKey: `across-parent-${n++}` });
      assert.deepEqual([r.status, r.body.code], [400, 'NOT_LEAF'], `${subjectId}: ${parent}`);
    }
    const leaf = tree.leafIds(examId, chapter.nodeId)[0];
    const path = tree.pathOf(leaf).map((p) => p.nodeId);
    const selection = { subjectId, chapterId: path[0], topicId: path[1] ?? null, subtopicId: leaf };
    const ok = await call('POST', '/notes/generate', { examId, nodeId: leaf, selection, coverage: 'complete', requestKey: `across-leaf-${n++}` });
    assert.equal(ok.status, 201, `${subjectId}: ${leaf}`);
    assert.equal((await db.studyNotes.findOne({ _id: ok.body.id })).syllabusNodeId, leaf);
  }
});
