// Complete study notes written as PARALLEL PARTS (NOTE_PARTS): one streamed
// request per part at the same time, merged into one validated note. The
// REAL Gemini notes generator runs against a fake streaming network that
// answers each part with only the fields of that part's schema.
// End-to-end tests use real MongoDB in their own database.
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
import {
  GeminiNotesGenerator, NOTE_PARTS, NOTE_SECTIONS, RESPONSE_SCHEMA, partSchema, partUserPrompt, retryablePart, sumUsage,
} from '../src/services/notesGenerator.js';
import { GenerationError } from '../src/services/questionGenerator.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_notes_parallel';
const quiet = { warn() {}, error() {}, log() {}, info() {} };

const para = (n) => `Paragraph ${n}: work is done when a force moves a body; it is measured in joules.`;
const NOTE = {
  overview: 'Work, energy and power: the basics.',
  explanation: [1, 2, 3, 4, 5].map((k) => ({ level: k === 1 ? 1 : 2, heading: `Section ${k}`, body: [1, 2, 3].map((n) => para(`${k}.${n}`)).join('\n\n') })),
  concepts: [{ term: 'Work', definition: 'Force × displacement in the direction of the force.' }],
  formulas: [{ name: 'Work', expression: 'W = F × d', meaning: 'F force, d displacement' }],
  tables: [], codeExamples: [], flowcharts: [], graphs: [], charts: [], diagrams: [],
  keyPoints: ['1 J = 1 N × 1 m'],
  nextTopics: ['Power'],
  tips: ['Check that force and displacement are in the same direction.'],
  mistakes: ['Taking work as positive when the force opposes motion.'],
  quickRevision: ['W = F d cos θ'],
  examples: [{ title: 'Pushing a box', problem: 'A 10 N force moves a box 2 m. Find the work.', steps: ['W = F × d', 'W = 10 × 2'], answer: '20 J' }],
};

/**
 * Fake Gemini: answers with the fields of the request's schema only, in small
 * SSE chunks. `plan[part]` (an array, one entry per call of that part) can
 * make a call break mid-stream ('break') or be slow (a delay in ms).
 */
function makeFake({ plan = {}, chunkMs = 10 } = {}) {
  const calls = [];
  const fetchImpl = (url, init) => {
    const body = JSON.parse(init.body);
    const fields = Object.keys(body.generationConfig.responseSchema.properties);
    const part = NOTE_PARTS.find((p) => p.fields.join() === fields.join())?.id ?? 'single';
    const n = calls.filter((c) => c.part === part).length;
    const how = plan[part]?.[n] ?? 'ok';
    const call = { part, aborted: false, prompt: body.contents[0].parts[0].text, maxOutputTokens: body.generationConfig.maxOutputTokens };
    calls.push(call);
    init.signal?.addEventListener('abort', () => (call.aborted = true));
    const text = JSON.stringify(Object.fromEntries(fields.map((f) => [f, NOTE[f]])));
    const pieces = [];
    for (let i = 0; i < text.length; i += 60) pieces.push(text.slice(i, i + 60));
    const enc = new TextEncoder();
    let i = 0;
    const stream = new ReadableStream({
      async pull(ctl) {
        await new Promise((r) => setTimeout(r, typeof how === 'number' ? how : chunkMs));
        if (init.signal?.aborted) return ctl.error(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        if (how === 'break' && i === Math.floor(pieces.length / 2)) return ctl.error(new Error('socket hang up'));
        if (i >= pieces.length) return ctl.close();
        const last = i === pieces.length - 1;
        ctl.enqueue(enc.encode(`data: ${JSON.stringify({
          candidates: [{ content: { parts: [{ text: pieces[i++] }] }, ...(last ? { finishReason: 'STOP' } : {}) }],
          ...(last ? { usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } } : {}),
        })}\n\n`));
      },
    });
    return Promise.resolve(new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } }));
  };
  return { fetchImpl, calls };
}

const generator = (fake) =>
  new GeminiNotesGenerator({ geminiApiKey: 'k', notesModels: ['gemini-test'], timeoutMs: 20_000, stream: { firstOutputMs: 5000, idleMs: 5000, deadlineMs: 30_000 } }, fake.fetchImpl, quiet);
const request = {
  exam: { id: 'rrb_group_d', name: 'RRB Group D' }, subject: { id: 'gs', name: 'General Science' }, topic: { id: 't', name: 'Work' },
  concept: null, language: 'en', scope: 'Work', subjectGuide: '', coverage: 'complete', sections: NOTE_SECTIONS, variant: 'standard',
};

// ── Units ────────────────────────────────────────────────────────────────────
test('parts cover every notes field exactly once (no gaps, no overlaps)', () => {
  const fields = NOTE_PARTS.flatMap((p) => p.fields);
  assert.equal(new Set(fields).size, fields.length, 'a field belongs to one part only');
  const all = Object.keys(RESPONSE_SCHEMA.properties).filter((k) => k !== 'mcqs');
  assert.deepEqual([...fields].sort(), all.sort(), 'every field except legacy mcqs');
  const s = partSchema(['tips', 'overview']);
  assert.deepEqual(s.propertyOrdering, ['overview', 'tips'], 'keeps the reading order');
  assert.deepEqual(s.properties.tips, RESPONSE_SCHEMA.properties.tips, 'same item shape as the full schema');
});

test('each part prompt keeps the full request and names only its own fields', () => {
  const p = partUserPrompt(request, NOTE_PARTS[2]);
  assert.match(p, /SYLLABUS SCOPE/);
  assert.match(p, /Fill ONLY these fields: tips, mistakes, quickRevision\./);
  assert.match(p, /The other parts write: overview, explanation \| /);
});

test('retry policy: broken / unreadable / busy → once; quota, bad key, truncated, blocked, cancelled → never', () => {
  assert.equal(retryablePart(new GenerationError('incomplete')), true);
  assert.equal(retryablePart({ interrupted: true }), true);
  assert.equal(retryablePart({ transient: true }), true);
  assert.equal(retryablePart({ transient: true, quotaExhausted: true }), false);
  assert.equal(retryablePart({ permanent: true }), false);
  assert.equal(retryablePart(Object.assign(new GenerationError('cut'), { code: 'AI_TRUNCATED' })), false);
  assert.equal(retryablePart(Object.assign(new GenerationError('no'), { code: 'AI_DECLINED' })), false);
  assert.equal(retryablePart({ cancelled: true, transient: true }), false);
  assert.equal(retryablePart({ timedOut: true, deadline: true }), false);
  assert.deepEqual(sumUsage([{ promptTokenCount: 1, candidatesTokenCount: 2 }, null, { promptTokenCount: 3 }]).promptTokenCount, 4);
});

test('parts run in parallel (at most 3 at once): faster than one after another', async () => {
  const fake = makeFake({ chunkMs: 15 });
  const progress = [];
  const blocks = [];
  const t0 = Date.now();
  const r = await generator(fake).generateStream(request, { onBlock: (b) => blocks.push(b), onProgress: (p) => progress.push(p), wantsPartial: () => false });
  const ms = Date.now() - t0;
  assert.equal(fake.calls.length, 4);
  assert.deepEqual(fake.calls.map((c) => c.part).sort(), ['concept', 'examples', 'facts', 'tricks']);
  // AI_PARALLEL_CALLS (3): three parts start together, the fourth waits for a free slot.
  const firstDone = progress.findIndex((p) => p.state === 'done');
  assert.equal(progress.slice(0, firstDone).filter((p) => p.state === 'writing').length, 3);
  assert.equal(progress.filter((p) => p.state === 'waiting').length, 4, 'every part starts as waiting');
  assert.equal(progress.filter((p) => p.state === 'done').length, 4);
  assert.equal(progress.at(-1).done, 4);
  // Merged and validated like a single-request note.
  assert.equal(r.content.overview, NOTE.overview);
  assert.equal(r.content.explanation.length, 5);
  assert.equal(r.content.tips.length, 1);
  assert.equal(r.content.examples[0].answer, '20 J');
  assert.equal(r.content.formulas[0].expression, 'W = F × d');
  assert.equal(r.usage.candidatesTokenCount, 200, 'tokens of all parts added up');
  assert.equal(r.parts.length, 4);
  // Blocks of every part were streamed (keys never collide between parts).
  for (const key of ['overview', 'explanation', 'concepts', 'tips', 'examples']) assert.ok(blocks.some((b) => b.key === key), key);
  const slowest = Math.max(...r.parts.map((p) => p.ms));
  const sum = r.parts.reduce((a, p) => a + p.ms, 0);
  assert.ok(ms < sum * 0.85, `parallel: ${ms}ms total vs ${sum}ms summed (${slowest}ms slowest)`);
  // Output budgets are per part, not the whole-notes maximum everywhere.
  assert.equal(fake.calls.find((c) => c.part === 'tricks').maxOutputTokens, 12_288);
});

test('a part that breaks mid-stream is retried ONCE; only its own blocks are reset; the note completes', async () => {
  const fake = makeFake({ plan: { tricks: ['break'] } });
  const resets = [];
  const progress = [];
  const r = await generator(fake).generateStream(request, { onBlock() {}, onReset: (w) => resets.push(w), onProgress: (p) => progress.push(p), wantsPartial: () => false });
  assert.equal(fake.calls.filter((c) => c.part === 'tricks').length, 2);
  assert.equal(fake.calls.length, 5, 'the other parts were not called again');
  assert.ok(progress.some((p) => p.part === 'tricks' && p.state === 'retrying'));
  for (const w of resets) assert.deepEqual(w.keys, ['tips', 'mistakes', 'quickRevision']);
  assert.equal(r.content.mistakes.length, 1);
});

test('a part that fails twice ends the generation and CANCELS the parts still writing', async () => {
  // Concept part is slow; examples breaks twice quickly.
  const fake = makeFake({ plan: { concept: [40, 40], examples: ['break', 'break'] }, chunkMs: 5 });
  await assert.rejects(
    generator(fake).generateStream(request, { onBlock() {}, wantsPartial: () => false }),
    (err) => err.part === 'examples' && err.code === 'AI_INTERRUPTED',
  );
  const concept = fake.calls.find((c) => c.part === 'concept');
  assert.equal(concept.aborted, true, 'the slow part was stopped, not paid to the end');
  assert.equal(fake.calls.filter((c) => c.part === 'examples').length, 2);
});

test('legacy protocol 1 previews merge the parts (overview first, then each finished part)', async () => {
  const fake = makeFake();
  const partials = [];
  await generator(fake).generateStream(request, { onPartial: (c) => partials.push(c), partialEveryMs: 0 });
  assert.ok(partials.length > 0);
  const last = partials.at(-1);
  assert.equal(last.overview, NOTE.overview);
  assert.ok(last.tips.length && last.examples.length && last.concepts.length, 'finished parts are in the preview');
});

test('NOTES_PARALLEL=false keeps the single-request stream', async () => {
  const fake = makeFake();
  const g = new GeminiNotesGenerator({ geminiApiKey: 'k', notesModels: ['gemini-test'], timeoutMs: 20_000, notesParallel: false }, fake.fetchImpl, quiet);
  const r = await g.generateStream(request, { wantsPartial: () => false });
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0].part, 'single');
  assert.equal(r.content.examples.length, 1);
});

// ── End to end: SSE progress events ──────────────────────────────────────────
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
let server;
let base;
const tokens = [];
const e2eFake = makeFake({ plan: { facts: ['break'] }, chunkMs: 40 });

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
    notesGenerator: generator(e2eFake),
    notesCache: new NotesCache(db),
    notesStreamOptions: { waitPollMs: 100, waitMaxMs: 30_000, heartbeatMs: 1000, log: { log() {}, error() {} } },
  });
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (let n = 0; n < 2; n++) {
    const r = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Parallel Tester', mobile: `93200000${String(n).padStart(2, '0')}`, password: 'password123', targetExamId: 'rrb_group_d' }),
    });
    tokens[n] = (await r.json()).token;
  }
});
after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

async function sse(user, payload, onEvent = () => {}) {
  const res = await fetch(`${base}/notes/generate/stream`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${tokens[user]}` },
    body: JSON.stringify(payload),
  });
  const events = [];
  const dec = new TextDecoder();
  let buf = '';
  for await (const bytes of res.body) {
    buf += dec.decode(bytes, { stream: true });
    let cut;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      const name = /^event: (.+)$/m.exec(raw)?.[1];
      const data = /^data: (.+)$/m.exec(raw)?.[1];
      if (name) {
        events.push({ name, data: JSON.parse(data) });
        onEvent(events.at(-1));
      }
    }
  }
  return events;
}

test('SSE: progress per part, a retried part resets only its own blocks, a second student joins the SAME generation', async () => {
  const payload = (key) => ({ examId: 'rrb_group_d', nodeId: 'gs.physics.work_energy.work.work_def', language: 'en', requestKey: key, protocol: 2 });
  // The second student starts once the first one's parts are being written.
  let writing;
  const started = new Promise((r) => (writing = r));
  const first = sse(0, payload('parallel-key-0001'), (e) => e.name === 'block' && writing());
  const [a, b] = await Promise.all([first, started.then(() => sse(1, payload('parallel-key-0002')))]);
  assert.equal(e2eFake.calls.length, 5, '4 parts + 1 retry of the broken part; the joiner made no AI call');
  for (const events of [a, b]) {
    const done = events.find((e) => e.name === 'done')?.data;
    assert.ok(done, JSON.stringify(events.at(-1)));
    assert.equal(done.note.content.explanation.length, 5);
    assert.ok(events.some((e) => e.name === 'progress'), 'progress events reach every listener');
  }
  assert.equal(a.find((e) => e.name === 'done').data.source, 'ai');
  assert.equal(b.find((e) => e.name === 'done').data.source, 'joined');
  const progress = a.filter((e) => e.name === 'progress').map((e) => e.data);
  assert.ok(progress.some((p) => p.part === 'facts' && p.state === 'retrying'));
  assert.deepEqual(progress.at(-1).parts, { concept: 'done', facts: 'done', tricks: 'done', examples: 'done' });
  assert.equal(progress.at(-1).done, 4);
  // After a reset, the server re-sends the blocks of the parts that were not reset.
  const resetAt = a.findIndex((e) => e.name === 'reset');
  if (resetAt >= 0) {
    const before = a.slice(0, resetAt).filter((e) => e.name === 'block' && e.data.key === 'overview');
    const after = a.slice(resetAt).filter((e) => e.name === 'block' && e.data.key === 'overview');
    if (before.length) assert.ok(after.length, 'overview re-sent after the facts reset');
  }
  // Timing of every part is logged and sent with done.
  assert.equal(a.find((e) => e.name === 'done').data.timing.parts.length, 4);
});
