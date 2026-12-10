// Streamed AI Study Notes (SSE): events, shared cache, saved notes,
// regenerate, joining a running generation, disconnect + resume, errors,
// and the Gemini stream client's fallback rules. Fake AI; needs MongoDB.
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
import { NOTE_SECTIONS, NOTES_PROMPT_VERSION, completeSystemPrompt, completeUserPrompt, previewNoteContent, validateNoteContent } from '../src/services/notesGenerator.js';
import { GeminiJsonClient, resetModelQuota, streamJson } from '../src/services/geminiClient.js';
import { parsePartialJson } from '../src/services/partialJson.js';
import { AiServiceError, GenerationError } from '../src/services/questionGenerator.js';
import { classifyHttp } from '../src/services/aiErrors.js';

const body = 'Work is done when a force moves its point of application through a displacement. '.repeat(8);
const fullContent = () => ({
  overview: 'Work, energy and power.',
  explanation: Array.from({ length: 6 }, (_, i) => ({ heading: `Part ${i + 1}`, body })),
  concepts: [{ term: 'Work', definition: 'W = F s cosθ' }],
  examples: [{ title: 'Ex', problem: 'F = 10 N, s = 2 m', steps: ['W = 10 × 2'], answer: '20 J' }],
  flowcharts: [], graphs: [], tables: [], codeExamples: [],
  formulas: [{ name: 'Work', expression: 'W = F s cosθ', meaning: 'F force, s displacement' }],
  tips: ['t'], mistakes: ['m'], keyPoints: ['k'], quickRevision: ['r'],
  mcqs: Array.from({ length: 8 }, (_, i) => ({ question: `Q${i}?`, options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: 'a' })),
  nextTopics: ['AI suggestion (replaced)'],
});

// ── Pure: partial JSON, preview, prompt split, cache key ────────────────────
test('partial JSON: every prefix of a real answer is readable; preview keeps well-formed items', () => {
  const text = JSON.stringify(fullContent());
  let unreadable = 0;
  for (let i = 20; i <= text.length; i += 7) if (parsePartialJson(text.slice(0, i)) === null) unreadable++;
  assert.equal(unreadable, 0);
  assert.deepEqual(parsePartialJson(text), fullContent());
  const half = previewNoteContent(parsePartialJson(text.slice(0, Math.floor(text.length * 0.4))));
  assert.ok(half.overview && half.explanation.length >= 1 && half.mcqs.length === 0, 'MCQs only once complete');
  assert.equal(previewNoteContent(parsePartialJson('{"over')), null);
});

test('prompt: static system prefix per subject; request-specific part only in the user message', () => {
  const sys = completeSystemPrompt('GENERAL SCIENCE guide');
  assert.equal(sys, completeSystemPrompt('GENERAL SCIENCE guide'), 'identical prefix → cacheable');
  assert.ok(sys.includes('Cover EVERY item') && sys.includes('GENERAL SCIENCE guide'));
  const user = completeUserPrompt({ exam: { name: 'RRB Group D' }, subject: { name: 'GS' }, topic: { name: 'Work' }, language: 'hi', scope: '- Work\n  - Zero work' });
  assert.ok(user.includes('- Zero work') && user.includes('कार्य (Work)'));
  assert.ok(!user.includes('Cover EVERY item'), 'guide is not repeated per request');
  assert.ok(!sys.includes('RRB Group D'), 'no request data in the cached prefix');
});

test('cache key changes with language, syllabus version and prompt version', () => {
  const k = (x = {}) => NotesCache.key({ examId: 'rrb_group_d', targetId: 'gs.physics.work_energy', language: 'en', syllabusVersion: 1, ...x });
  assert.equal(k(), k());
  assert.notEqual(k(), k({ language: 'hi' }));
  assert.notEqual(k(), k({ syllabusVersion: 2 }));
  assert.notEqual(k(), k({ examId: 'rrb_alp' }));
  assert.equal(NOTES_PROMPT_VERSION, 7); // v7: beginner-first teaching (new cache keys)
});

// ── Gemini stream client ─────────────────────────────────────────────────────
const sseResponse = (chunks, { status = 200, breakAfter = null, eol = '\n' } = {}) => {
  const enc = new TextEncoder();
  let i = 0;
  const stream = new ReadableStream({
    pull(ctl) {
      if (breakAfter !== null && i === breakAfter) return ctl.error(new Error('socket hang up'));
      if (i >= chunks.length) return ctl.close();
      ctl.enqueue(enc.encode(`data: ${JSON.stringify(chunks[i++])}${eol}${eol}`));
    },
  });
  return new Response(stream, { status, headers: { 'content-type': 'text/event-stream' } });
};
const textChunks = (text, n = 5, finish = 'STOP') => {
  const size = Math.ceil(text.length / n);
  return Array.from({ length: n }, (_, i) => ({
    candidates: [{ content: { parts: [{ text: text.slice(i * size, (i + 1) * size) }] }, ...(i === n - 1 ? { finishReason: finish } : {}) }],
    ...(i === n - 1 ? { usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 5000, cachedContentTokenCount: 0 } } : {}),
  }));
};
const client = (responses) => {
  const seen = [];
  const c = new GeminiJsonClient({
    apiKey: 'k',
    timeoutMs: 5000,
    log: { warn() {}, error() {} },
    fetchImpl: async (url) => {
      seen.push(url.split('/models/')[1].split(':')[0]);
      const r = responses.shift();
      return typeof r === 'function' ? r() : r;
    },
  });
  return { c, seen };
};
const overloaded = () => new Response(JSON.stringify({ error: { status: 'UNAVAILABLE', message: 'high demand' } }), { status: 503 });

test('stream client: chunks arrive progressively; usage and time to first token recorded', async () => {
  const text = JSON.stringify(fullContent());
  const { c } = client([sseResponse(textChunks(text))]);
  const seenLengths = [];
  const r = await streamJson(c, { models: ['m1'], label: 't', systemPrompt: '', prompt: '', schema: {}, onText: (t) => seenLengths.push(t.length) });
  assert.equal(seenLengths.length, 5);
  assert.ok(seenLengths.every((n, i) => i === 0 || n > seenLengths[i - 1]));
  assert.deepEqual(r.json, fullContent());
  assert.equal(r.usage.candidatesTokenCount, 5000);
  assert.ok(r.ttfbMs !== null && r.aiMs >= r.ttfbMs);
});

test('stream client: CRLF-separated events (as Gemini sends them) are read', async () => {
  const text = JSON.stringify(fullContent());
  const { c } = client([sseResponse(textChunks(text), { eol: '\r\n' })]);
  const r = await streamJson(c, { models: ['m1'], label: 't', systemPrompt: '', prompt: '', schema: {} });
  assert.deepEqual(r.json, fullContent());
});

test('stream client: fallback only BEFORE output; interrupted / cut-off output is final (no second paid call)', async () => {
  const text = JSON.stringify(fullContent());
  // Overloaded before any output → the same model is retried after a wait…
  let x = client([overloaded(), sseResponse(textChunks(text))]);
  assert.equal((await streamJson(x.c, { models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {}, overloadRetriesMs: [0] })).model, 'm1');
  assert.deepEqual(x.seen, ['m1', 'm1']);
  // …and once its retries are used up, the next model.
  x = client([overloaded(), overloaded(), sseResponse(textChunks(text))]);
  assert.equal((await streamJson(x.c, { models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {}, overloadRetriesMs: [0] })).model, 'm2');
  assert.deepEqual(x.seen, ['m1', 'm1', 'm2']);
  // Every model overloaded every time → the overload error, after bounded tries.
  x = client([overloaded(), overloaded(), overloaded(), overloaded()]);
  const busy = await streamJson(x.c, { models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {}, overloadRetriesMs: [0] }).catch((e) => e);
  assert.ok(busy instanceof AiServiceError && busy.transient);
  assert.equal(x.seen.length, 4);
  // Busy model, then a model out of daily quota → report busy, not "limit reached".
  const quota = () => new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', message: 'quota', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaDimensions: { model: 'm2' } }] }] } }), { status: 429 });
  x = client([overloaded(), overloaded(), quota()]);
  const mixed = await streamJson(x.c, { models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {}, overloadRetriesMs: [0] }).catch((e) => e);
  assert.ok(mixed.transient && !mixed.quotaExhausted, 'busy, not quota');
  resetModelQuota();
  // Broken after output started → AI_INTERRUPTED-type error, m2 never called.
  x = client([sseResponse(textChunks(text), { breakAfter: 2 }), sseResponse(textChunks(text))]);
  const err = await streamJson(x.c, { models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {} }).catch((e) => e);
  assert.ok(err instanceof GenerationError && err.interrupted && err.partial);
  assert.deepEqual(x.seen, ['m1']);
  // MAX_TOKENS → never saved, not retried.
  x = client([sseResponse(textChunks(text, 4, 'MAX_TOKENS')), sseResponse(textChunks(text))]);
  const cut = await streamJson(x.c, { models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {} }).catch((e) => e);
  assert.match(cut.message, /cut off/);
  assert.deepEqual(x.seen, ['m1']);
});

// ── HTTP (SSE) ───────────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_notes_stream';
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

/** Streams 3 partials, then the full content; `gate` holds it mid-way. */
const fake = {
  calls: 0,
  gate: null,
  failNext: null,
  requests: [],
  async generateStream(req, { onPartial }) {
    this.calls++;
    this.requests.push(req);
    if (this.failNext) {
      const e = this.failNext;
      this.failNext = null;
      throw e;
    }
    const full = fullContent();
    onPartial(previewNoteContent({ overview: full.overview }));
    onPartial(previewNoteContent({ overview: full.overview, explanation: full.explanation.slice(0, 2) }));
    if (this.gate) await this.gate;
    onPartial(previewNoteContent({ ...full, mcqs: [] }));
    return { content: validateNoteContent(full, NOTE_SECTIONS, { coverage: 'complete' }), model: 'fake', usage: { promptTokenCount: 1, candidatesTokenCount: 2 }, ttfbMs: 5, aiMs: 20 };
  },
};

let db;
let server;
let base;
const tokens = {};
// Kept so a test can make one MongoDB write fail on purpose.
const stores = {};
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
    notes: (stores.notes = new NotesStore(db)),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: (stores.quota = new NotesQuota(db, { perHour: 500 })),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: fake,
    notesCache: (stores.cache = new NotesCache(db)),
  });
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const [n, mobile] of [['a', '9300000001'], ['b', '9300000002'], ['c', '9300000003']]) {
    const r = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Stream Tester', mobile, password: 'password123', targetExamId: 'rrb_group_d' }),
    });
    tokens[n] = (await r.json()).token;
  }
});
after(async () => {
  server?.close();
  await db.db.dropDatabase();
  await db.client.close();
});

/** Opens the stream and collects events until it ends (or `stopAfter` says stop). */
async function stream(user, payload, { stopAfter = null } = {}) {
  const ctl = new AbortController();
  const res = await fetch(`${base}/notes/generate/stream`, {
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
        if (name) events.push({ name, data: JSON.parse(data) });
        if (stopAfter?.(events)) {
          aborted = true;
          ctl.abort();
          return { status: res.status, events, aborted };
        }
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  }
  return { status: res.status, events, aborted };
}
// Leaf nodes only (single-subtopic Study Notes, 2026-12-02).
const NODE = 'gs.physics.work_energy.work.work_def';
const req = (key, extra = {}) => ({ examId: 'rrb_group_d', nodeId: NODE, language: 'en', requestKey: key, ...extra });
const names = (r) => r.events.map((e) => (e.name === 'status' ? `status:${e.data.stage}` : e.name));
const done = (r) => r.events.find((e) => e.name === 'done')?.data;

test('two students start the same new topic together: ONE AI call, the second joins the stream', async () => {
  let release;
  fake.gate = new Promise((r) => (release = r));
  const before = fake.calls;
  const p1 = stream('a', req('join-a-0001', { language: 'hi' }));
  await new Promise((r) => setTimeout(r, 80));
  const p2 = stream('c', req('join-c-0001', { language: 'hi' }));
  await new Promise((r) => setTimeout(r, 80));
  release();
  const [r1, r2] = await Promise.all([p1, p2]);
  fake.gate = null;
  assert.equal(fake.calls, before + 1);
  assert.deepEqual([done(r1).source, done(r2).source].sort(), ['ai', 'joined']);
  const joined = [r1, r2].find((r) => done(r).source === 'joined');
  assert.equal(joined.events.find((e) => e.name === 'status' && e.data.stage === 'generating').data.joined, true);
  assert.ok(joined.events.some((e) => e.name === 'partial'), 'joiner sees the text written so far');
  assert.notEqual(done(r1).note.id, done(r2).note.id, 'each student gets their own note');
});

// ── M3: personalised notes, heading levels, repetition ──────────────────────
test('prompt v5: variant style only in the user part; heading hierarchy, examples and no-repetition rules', () => {
  const user = completeUserPrompt({ exam: { name: 'SSC CGL' }, subject: { name: 'Hindi' }, topic: { name: 'संधि' }, language: 'hi', variant: 'exam_focused' });
  assert.ok(user.startsWith('STYLE: EXAM-FOCUSED NOTES'));
  assert.ok(!completeUserPrompt({ exam: { name: 'x' }, subject: { name: 'y' }, topic: { name: 'z' }, language: 'en' }).includes('STYLE:'));
  const sys = completeSystemPrompt('');
  for (const s of ['HEADING HIERARCHY', 'दीर्घ स्वर संधि', '"#####', 'EXAMPLES (high priority', 'NO REPETITION', 'A summary, not a copy']) {
    assert.ok(sys.includes(s), s);
  }
});

test('bold-only lines become sub-headings; labels stay; repeated passages are removed but no section is emptied', async () => {
  const { tidyText, removeRepetition } = await import('../src/services/notesGenerator.js');
  assert.equal(tidyText('**दीर्घ स्वर संधि**\nजब दो सवर्ण स्वर मिलते हैं।'), '#### दीर्घ स्वर संधि\nजब दो सवर्ण स्वर मिलते हैं।');
  assert.equal(tidyText('**Definition:**\ntext'), '**Definition:**\ntext');
  assert.equal(tidyText('a **bold** word'), 'a **bold** word');
  const long = 'A repeated passage that explains the whole rule in detail so that it is long enough to count as repetition, with a worked example and an exam point.';
  const c = removeRepetition({
    explanation: [{ body: `${long}\n\nFirst only.` }, { body: `${long}\n\nSecond only.` }, { body: long }],
    examples: [{ problem: 'हिम + आलय' }, { problem: 'हिम  +  आलय' }, { problem: 'विद्या + आलय' }],
    concepts: [{ term: 'संधि' }, { term: 'संधि' }],
    formulas: [], keyPoints: [long, 'k'], quickRevision: ['r', 'r'], tips: [], mistakes: [],
  });
  assert.equal(c.explanation[1].body, 'Second only.');
  assert.equal(c.explanation[2].body, long, 'a section is never emptied');
  assert.equal(c.examples.length, 2);
  assert.equal(c.concepts.length, 1);
  assert.deepEqual(c.quickRevision, ['r']);
  assert.deepEqual(c.keyPoints, ['k'], 'summary lines may not copy long passages');
});

// ── Shared notes v2: one copy per exam family where the content is identical ──
test('shared key: same family + same scope shares; other family, scope or language does not', () => {
  const base = { targetId: NODE, language: 'en', syllabusVersion: 3, scopeText: 'Work: definition' };
  const k = (o) => NotesCache.scopedKey({ ...base, ...o });
  assert.equal(k({ examId: 'rrb_group_d' }), k({ examId: 'rrb_alp' }), 'Railway exams share');
  assert.notEqual(k({ examId: 'rrb_group_d' }), k({ examId: 'ssc_cgl' }), 'other family');
  assert.notEqual(k({ examId: 'rrb_group_d' }), k({ examId: 'rrb_alp', scopeText: 'Work: definition + units' }), 'other scope');
  assert.notEqual(k({ examId: 'rrb_group_d' }), k({ examId: 'rrb_group_d', language: 'hi' }), 'Hindi kept separate');
  assert.match(NotesCache.familyExam({ id: 'rrb_alp', name: 'RRB ALP' }).name, /^Railway examinations \(/);
});

// ── MongoDB failures around a successful generation ─────────────────────────
/** Makes store[method] fail once, then behave normally again. */
const failOnce = (store, method) => {
  const real = store[method];
  store[method] = async () => {
    store[method] = real;
    throw new Error('MongoServerSelectionError: connection refused');
  };
};
