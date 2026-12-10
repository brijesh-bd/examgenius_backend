// AI Study Notes v6: structured visuals (schema v2), block-by-block streaming
// (protocol 2), shared cache reuse, concurrency, reconnection, cross-server
// lease, Hindi and English. The REAL Gemini notes generator runs against a
// fake, slow network stream. Real MongoDB in its own database.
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
import { NotesCache } from '../src/services/notesCache.js';
import { GeminiNotesGenerator, RESPONSE_SCHEMA, completeSystemPrompt, previewBlock, validateNoteContent } from '../src/services/notesGenerator.js';
import { createBlockExtractor, finishedParagraphs } from '../src/services/noteBlockStream.js';
import { VISUAL_SCHEMA_VERSION, validateNoteVisual, validateNoteVisuals } from '../src/services/noteVisuals.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_notes_blocks';

// ── Fixtures ─────────────────────────────────────────────────────────────────
const V = {
  diagram: {
    kind: 'diagram', title: 'Figure: Process State Transition Diagram', layout: 'top_to_bottom',
    nodes: [
      { id: 'new', label: 'New', description: 'Process is being created', shape: 'rounded_rectangle' },
      { id: 'ready', label: 'Ready', description: 'Waiting for the CPU' },
      { id: 'running', label: 'Running', description: 'Executing' },
      { id: 'waiting', label: 'Waiting', description: 'Waiting for I/O' },
      { id: 'terminated', label: 'Terminated', shape: 'stadium' },
    ],
    edges: [
      { from: 'new', to: 'ready', label: 'Admitted' },
      { from: 'ready', to: 'running', label: 'Dispatch' },
      { from: 'running', to: 'ready', label: 'Interrupt' },
      { from: 'running', to: 'waiting', label: 'I/O wait' },
      { from: 'waiting', to: 'ready', label: 'I/O done' },
      { from: 'running', to: 'terminated', label: 'Exit' },
    ],
    caption: 'Five-state model', explanation: 'A process moves between states on scheduling and I/O events.',
  },
  flowchart: {
    kind: 'flowchart', title: 'Figure: Page fault handling',
    nodes: [
      { id: 's', label: 'Access page', role: 'start' },
      { id: 'd', label: 'Page in memory?', role: 'decision' },
      { id: 'use', label: 'Use the frame', role: 'process' },
      { id: 'load', label: 'Load page from disk', role: 'io' },
      { id: 'e', label: 'Continue', role: 'end' },
    ],
    edges: [
      { from: 's', to: 'd' }, { from: 'd', to: 'use', label: 'Yes' }, { from: 'd', to: 'load', label: 'No' },
      { from: 'load', to: 'use' }, { from: 'use', to: 'e' },
    ],
  },
  chart: { kind: 'chart', title: 'Figure: Burst times', chartType: 'bar', dataKind: 'illustrative', unit: 'ms', categories: ['P1', 'P2', 'P3'], series: [{ name: 'Burst', data: [24, 3, 3] }] },
  graph: { kind: 'graph', title: 'Figure: v–t graph', xLabel: 'Time (s)', yLabel: 'Velocity (m/s)', curves: [{ name: 'v', points: [{ x: 2, y: 10 }, { x: 0, y: 0 }, { x: 4, y: 20 }] }] },
  table: { kind: 'table', title: 'Table: Process vs Thread', columns: ['Aspect', 'Process', 'Thread'], rows: [{ cells: ['Memory', 'Own address space', 'Shared'] }, { cells: ['Switch cost', 'High', 'Low'] }] },
  formula: { kind: 'formula', title: 'Turnaround time', expression: 'TAT = CT − AT', variables: [{ symbol: 'CT', meaning: 'Completion time', unit: 'ms' }, { symbol: 'AT', meaning: 'Arrival time' }] },
};
const BAD = { kind: 'diagram', title: 'Broken', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'zzz' }] };

const para = (lang, n) => (lang === 'hi' ? `प्रक्रिया प्रबंधन का अनुच्छेद ${n}। यह ऑपरेटिंग सिस्टम का महत्वपूर्ण कार्य है।` : `Paragraph ${n}: process management is an important function of an operating system, with "quotes", {braces} and [brackets].`);
const body = (lang, k) => [1, 2, 3].map((n) => para(lang, `${k}.${n}`)).join('\n\n');
const noteJson = (lang = 'en') => ({
  overview: lang === 'hi' ? 'प्रक्रिया प्रबंधन (Process Management) का परिचय।' : 'Process management introduction.',
  explanation: [
    { level: 1, heading: lang === 'hi' ? 'प्रक्रिया अवस्थाएँ' : 'Process States', body: body(lang, 1), visuals: [V.diagram, BAD] },
    { level: 2, heading: lang === 'hi' ? 'पेज फ़ॉल्ट' : 'Page Fault', body: body(lang, 2), visuals: [V.flowchart] },
    { level: 2, heading: 'Scheduling', body: body(lang, 3), visuals: [V.chart, V.formula] },
    { level: 2, heading: 'Process vs Thread', body: body(lang, 4), visuals: [V.table] },
    { level: 2, heading: 'Motion', body: body(lang, 5), visuals: [V.graph] },
  ],
  concepts: [{ term: 'PCB', definition: 'Process Control Block holds process state.' }],
  examples: [], formulas: [], tables: [], codeExamples: [], flowcharts: [], graphs: [], charts: [], diagrams: [],
  tips: ['Remember the five states.'], mistakes: [], keyPoints: ['Ready → Running is dispatch.'], quickRevision: ['Five states'], mcqs: [], nextTopics: [],
});

// ── Unit: visual contract ────────────────────────────────────────────────────
test('every visual kind validates into its own canonical shape (schema v2)', () => {
  for (const [kind, raw] of Object.entries(V)) {
    const r = validateNoteVisual(raw);
    assert.ok(r.visual, `${kind}: ${r.reason}`);
    assert.equal(r.visual.kind, kind);
    assert.equal(r.visual.v, VISUAL_SCHEMA_VERSION);
  }
  const d = validateNoteVisual(V.diagram).visual;
  assert.equal(d.nodes.length, 5);
  assert.equal(d.edges.length, 6);
  assert.equal(d.nodes[0].shape, 'rounded_rectangle');
  const f = validateNoteVisual(V.flowchart).visual;
  assert.equal(f.nodes.find((n) => n.role === 'decision').shape, 'diamond');
  assert.equal(f.nodes.find((n) => n.role === 'start').shape, 'stadium');
  assert.deepEqual(validateNoteVisual(V.graph).visual.curves[0].points.map((p) => p.x), [0, 2, 4], 'sorted by x');
  assert.equal(validateNoteVisual(V.chart).visual.chartType, 'bar');
  assert.equal(validateNoteVisual(V.chart).visual.dataKind, 'illustrative');
});

test('broken visuals are dropped with a reason, never repaired or invented', () => {
  const cases = [
    [BAD, 'edge_unknown_node'],
    [{ ...V.diagram, edges: [] }, 'no_edges'],
    [{ ...V.diagram, nodes: [V.diagram.nodes[0], { ...V.diagram.nodes[0] }] }, 'node_duplicate'],
    [{ ...V.flowchart, edges: V.flowchart.edges.filter((e) => e.label !== 'No') }, 'decision_needs_labelled_branches'],
    [{ ...V.flowchart, edges: [...V.flowchart.edges, { from: 'e', to: 's' }] }, 'end_has_exit'],
    [{ ...V.flowchart, nodes: [...V.flowchart.nodes, { id: 'orphan', label: 'Orphan' }] }, 'flow_unreachable_step'],
    [{ ...V.flowchart, nodes: V.flowchart.nodes.filter((n) => n.role !== 'end') }, 'edge_unknown_node'],
    [{ ...V.chart, series: [{ name: 'Burst', data: [24, 3] }] }, 'visual_values_invalid'],
    [{ ...V.chart, chartType: 'pie', series: [{ name: 'x', data: [-1, 3, 3] }] }, 'visual_values_invalid'],
    [{ ...V.graph, curves: [{ points: [{ x: 1, y: 'a' }, { x: 2, y: 3 }] }] }, 'graph_points_invalid'],
    [{ ...V.table, rows: [{ cells: ['a', 'b'] }] }, 'table_row_width'],
    [{ ...V.formula, expression: '' }, 'formula_empty'],
    [{ kind: 'image', title: 'x' }, 'kind_unknown'],
    [{ ...V.diagram, title: '' }, 'title_missing'],
  ];
  for (const [raw, reason] of cases) assert.equal(validateNoteVisual(raw).reason, reason, reason);
  const { visuals, dropped } = validateNoteVisuals([V.diagram, BAD, V.table]);
  assert.equal(visuals.length, 2);
  assert.deepEqual(dropped.map((x) => x.reason), ['edge_unknown_node']);
});

test('note validation keeps valid section visuals, drops broken ones, and old notes still validate', () => {
  const c = validateNoteContent(noteJson(), undefined, { coverage: 'complete' });
  assert.equal(c.explanation[0].visuals.length, 1, 'broken diagram dropped, section kept');
  assert.equal(c.explanation[0].visuals[0].kind, 'diagram');
  assert.deepEqual(c.explanation.map((s) => s.visuals?.map((v) => v.kind) ?? []), [['diagram'], ['flowchart'], ['chart', 'formula'], ['table'], ['graph']]);
  // A v5 note (no visuals, old diagram specs) is still valid and unchanged in shape.
  const old = { ...noteJson(), explanation: noteJson().explanation.map(({ visuals: _v, ...s }) => s), diagrams: [{ title: 'OSI', kind: 'architecture', parts: [{ label: 'Physical' }, { label: 'Data link' }] }] };
  const oc = validateNoteContent(old, undefined, { coverage: 'complete' });
  assert.ok(oc.explanation.every((s) => !('visuals' in s)));
  assert.equal(oc.diagrams.length, 1);
});

test('AI contract: explicit reading order, visuals inside sections, no invented chart data', () => {
  assert.deepEqual(RESPONSE_SCHEMA.propertyOrdering.slice(0, 2), ['overview', 'explanation']);
  const sec = RESPONSE_SCHEMA.properties.explanation.items;
  assert.deepEqual(sec.propertyOrdering, ['level', 'heading', 'body', 'visuals']);
  assert.ok(!sec.required.includes('visuals'), 'visuals are optional');
  assert.deepEqual(sec.properties.visuals.items.properties.kind.enum, ['diagram', 'flowchart', 'chart', 'graph', 'table', 'formula']);
  const sys = completeSystemPrompt('');
  assert.match(sys, /NEVER invent statistics to make a chart/);
  assert.match(sys, /every node and edge must match the explanation/);
  assert.match(sys, /never a misleading figure/);
  assert.match(sys, /Hindi notes: same coverage/);
  assert.doesNotMatch(sys, /the app cannot draw as a picture/);
});

test('block extractor: complete blocks only, any chunking, Unicode; drafts are finished paragraphs', () => {
  for (const lang of ['en', 'hi']) {
    const doc = noteJson(lang);
    const text = JSON.stringify(doc);
    for (let run = 0; run < 20; run++) {
      const blocks = [];
      const drafts = [];
      const x = createBlockExtractor({ onBlock: (b) => blocks.push(b), onDraft: (d) => drafts.push(d) });
      let i = 0;
      while (i < text.length) {
        i = Math.min(text.length, i + 1 + Math.floor(Math.random() * 40));
        x.push(text.slice(0, i));
      }
      const exp = blocks.filter((b) => b.key === 'explanation');
      assert.equal(exp.length, 5);
      exp.forEach((b, k) => {
        assert.equal(b.index, k);
        assert.deepEqual(b.value, doc.explanation[k], 'never a half-written block');
      });
      assert.deepEqual(blocks.find((b) => b.key === 'overview').value, doc.overview);
      for (const d of drafts) {
        const fp = finishedParagraphs(d.value.body);
        if (fp) assert.ok(doc.explanation[d.index].body.startsWith(fp + '\n\n'), 'draft text is whole paragraphs');
      }
    }
  }
  // previewBlock applies the saved-note rules to one block.
  assert.equal(previewBlock('explanation', { ...noteJson().explanation[0] }).visuals.length, 1);
  assert.equal(previewBlock('explanation', { heading: 'h' }), null);
  assert.equal(previewBlock('nextTopics', 'x'), null, 'study-next comes from the syllabus only');
});

// ── End to end ───────────────────────────────────────────────────────────────
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: 'k', geminiModels: ['m'], notesModels: ['gemini-test'], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500, timeoutMs: 20_000 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};
let db;
const servers = [];
let base;
let baseB;
const tokens = {};
let aiCalls = 0;
let chunkDelayMs = 25;
let failNext = false;

/** Fake Gemini: streams the notes JSON in small SSE chunks with a delay (Hindi when asked). */
function fakeFetch(url, init) {
  aiCalls++;
  const hindi = String(init?.body ?? '').includes('Devanagari');
  const text = JSON.stringify(noteJson(hindi ? 'hi' : 'en'));
  const size = 120;
  const parts = [];
  for (let i = 0; i < text.length; i += size) parts.push(text.slice(i, i + size));
  const fail = failNext;
  failNext = false;
  const enc = new TextEncoder();
  let i = 0;
  const stream = new ReadableStream({
    async pull(ctl) {
      await new Promise((r) => setTimeout(r, chunkDelayMs));
      if (fail && i === Math.floor(parts.length / 2)) return ctl.error(new Error('socket hang up'));
      if (i >= parts.length) return ctl.close();
      const last = i === parts.length - 1;
      ctl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: parts[i++] }] }, ...(last ? { finishReason: 'STOP' } : {}) }], ...(last ? { usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20 } } : {}) })}\n\n`));
    },
  });
  return Promise.resolve(new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } }));
}

function makeApp() {
  return createApp({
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
    // The single-request stream (NOTES_PARALLEL=false); parallel parts: notesParallel.test.js.
    notesGenerator: new GeminiNotesGenerator({ geminiApiKey: 'k', notesModels: ['gemini-test'], timeoutMs: 20_000, notesParallel: false }, fakeFetch, { warn() {}, error() {}, log() {} }),
    notesCache: new NotesCache(db),
    notesStreamOptions: { waitPollMs: 100, waitMaxMs: 30_000, heartbeatMs: 1000, log: { log() {}, error() {} } },
  });
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  // Two backend servers on one database (cross-server test); A is the default.
  for (const app of [makeApp(), makeApp()]) {
    await new Promise((r) => {
      const s = app.listen(0, r);
      servers.push(s);
    });
  }
  base = `http://127.0.0.1:${servers[0].address().port}/api/v1`;
  baseB = `http://127.0.0.1:${servers[1].address().port}/api/v1`;
  for (let n = 0; n < 8; n++) {
    const r = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Block Tester', mobile: `93100000${String(n).padStart(2, '0')}`, password: 'password123', targetExamId: 'rrb_group_d' }),
    });
    tokens[n] = (await r.json()).token;
  }
});
after(async () => {
  for (const s of servers) s.close();
  await db.db.dropDatabase();
  await db.client.close();
});

async function stream(user, payload, { stopAfter = null, at = base } = {}) {
  const ctl = new AbortController();
  const t0 = Date.now();
  const res = await fetch(`${at}/notes/generate/stream`, {
    method: 'POST',
    signal: ctl.signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${tokens[user]}` },
    body: JSON.stringify(payload),
  });
  if (!res.headers.get('content-type')?.startsWith('text/event-stream')) return { status: res.status, json: await res.json(), events: [] };
  const events = [];
  let aborted = false;
  const dec = new TextDecoder();
  let buf = '';
  try {
    for await (const bytes of res.body) {
      buf += dec.decode(bytes, { stream: true });
      let cut;
      while ((cut = buf.indexOf('\n\n')) >= 0) {
        const raw = buf.slice(0, cut);
        buf = buf.slice(cut + 2);
        const name = /^event: (.+)$/m.exec(raw)?.[1];
        const data = /^data: (.+)$/m.exec(raw)?.[1];
        if (name) events.push({ name, data: JSON.parse(data), ms: Date.now() - t0 });
        if (stopAfter?.(events)) {
          aborted = true;
          ctl.abort();
          return { events, aborted };
        }
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  }
  return { events, aborted };
}
const req = (node, key, extra = {}) => ({ examId: 'rrb_group_d', nodeId: node, language: 'en', requestKey: key, protocol: 2, ...extra });
const ofName = (r, n) => r.events.filter((e) => e.name === n);
const done = (r) => ofName(r, 'done')[0]?.data;
