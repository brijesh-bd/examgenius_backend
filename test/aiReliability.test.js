// AI reliability: stream time limits (first output / gap / overall deadline),
// notes backup-model configuration. Fake fetch; no MongoDB, no real AI.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { GeminiJsonClient, resetModelQuota, streamJson } from '../src/services/geminiClient.js';
import { notesModelList } from '../src/config.js';
import { AiServiceError, GenerationError, GeminiQuestionGenerator } from '../src/services/questionGenerator.js';
import { aiErrorInfo, classifyFinish, classifyHttp } from '../src/services/aiErrors.js';

afterEach(() => resetModelQuota());

const enc = new TextEncoder();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Gemini-style SSE: `chunks` are Gemini JSON chunks; `delays[i]` ms before chunk i; `stallAfter` = never sends more. */
function slowSse(chunks, { delays = [], stallAfter = null, raw = null } = {}) {
  let i = 0;
  let cancelled = false;
  const stream = new ReadableStream({
    async pull(ctl) {
      if (stallAfter !== null && i >= stallAfter) {
        // Hang until the client aborts (cancel() is called then); bounded so a
        // bug can never keep the test process alive.
        for (let t = 0; !cancelled && t < 300; t++) await sleep(10);
        return ctl.close();
      }
      if (i >= chunks.length) return ctl.close();
      await sleep(delays[i] ?? 0);
      const payload = raw?.[i] ?? `data: ${JSON.stringify(chunks[i])}\r\n\r\n`;
      i++;
      ctl.enqueue(enc.encode(payload));
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

const textChunks = (text, n = 5, finish = 'STOP') => {
  const size = Math.ceil(text.length / n);
  return Array.from({ length: n }, (_, i) => ({
    candidates: [{ content: { parts: [{ text: text.slice(i * size, (i + 1) * size) }] }, ...(i === n - 1 ? { finishReason: finish } : {}) }],
    ...(i === n - 1 ? { usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20 } } : {}),
  }));
};

/** A fetch that honours the abort signal like the real one (rejects with AbortError). */
function client(responses, stream) {
  const seen = [];
  const c = new GeminiJsonClient({
    apiKey: 'k',
    timeoutMs: 5000,
    stream,
    log: { warn() {}, error() {}, info() {} },
    sleep: async () => {},
    fetchImpl: async (url, { signal }) => {
      seen.push(url.split('/models/')[1].split(':')[0]);
      const r = responses.shift();
      const res = typeof r === 'function' ? await r(signal) : r;
      if (!res?.body) return res;
      // Tie the body to the abort signal (undici does this for real fetches).
      const reader = res.body.getReader();
      const body = new ReadableStream({
        async pull(ctl) {
          const aborted = new Promise((_, rej) => {
            if (signal.aborted) rej(Object.assign(new Error('aborted'), { name: 'AbortError' }));
            signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
          });
          try {
            const { value, done } = await Promise.race([reader.read(), aborted]);
            if (done) ctl.close();
            else ctl.enqueue(value);
          } catch (e) {
            reader.cancel().catch(() => {});
            ctl.error(e);
          }
        },
      });
      return new Response(body, { status: res.status, headers: res.headers });
    },
  });
  return { c, seen };
}

const content = { overview: 'x'.repeat(200), explanation: [{ heading: 'h', body: 'b'.repeat(400) }] };
const args = (extra = {}) => ({ models: ['m1', 'm2'], label: 't', systemPrompt: '', prompt: '', schema: {}, overloadRetriesMs: [], ...extra });

// ── Stage 1: stream time limits ─────────────────────────────────────────────

test('long stream: total time far above the old single timer still succeeds while chunks keep coming', async () => {
  // 8 chunks, 60 ms apart = ~480 ms total; first output 200 ms, gap 150 ms.
  const text = JSON.stringify(content);
  const { c, seen } = client([slowSse(textChunks(text, 8), { delays: Array(8).fill(60) })], { firstOutputMs: 200, idleMs: 150, deadlineMs: 5000 });
  const r = await streamJson(c, args());
  assert.deepEqual(r.json, content);
  assert.deepEqual(seen, ['m1']);
});

test('no first output in time: nothing was produced, so the next model is tried (no paid output lost)', async () => {
  const text = JSON.stringify(content);
  const { c, seen } = client([slowSse([], { stallAfter: 0 }), slowSse(textChunks(text))], { firstOutputMs: 80, idleMs: 1000, deadlineMs: 5000 });
  const r = await streamJson(c, args());
  assert.equal(r.model, 'm2');
  assert.deepEqual(seen, ['m1', 'm2']);
});

test('no first output from any model: AI_TIMEOUT, transient, bounded attempts', async () => {
  const { c, seen } = client([slowSse([], { stallAfter: 0 }), slowSse([], { stallAfter: 0 })], { firstOutputMs: 60, idleMs: 1000, deadlineMs: 5000 });
  const err = await streamJson(c, args()).catch((e) => e);
  assert.ok(err instanceof AiServiceError && err.timedOut && err.transient, err.message);
  assert.equal(err.code, 'AI_TIMEOUT');
  assert.deepEqual(seen, ['m1', 'm2']);
});

test('stream stalls after output started: final, stopped by the gap limit, never a second paid call', async () => {
  const text = JSON.stringify(content);
  const { c, seen } = client([slowSse(textChunks(text, 5), { stallAfter: 2 }), slowSse(textChunks(text))], { firstOutputMs: 1000, idleMs: 80, deadlineMs: 5000 });
  const started = Date.now();
  const err = await streamJson(c, args()).catch((e) => e);
  assert.ok(err instanceof GenerationError && err.interrupted && err.partial && err.timedOut);
  assert.equal(err.abortedBy, 'idle');
  assert.deepEqual(seen, ['m1']);
  assert.ok(Date.now() - started < 1000, 'stopped by the gap limit, not a longer timer');
});

test('overall deadline: a never-ending trickle is stopped at the deadline', async () => {
  const text = JSON.stringify(content);
  const { c, seen } = client([slowSse(textChunks(text, 40), { delays: Array(40).fill(30) })], { firstOutputMs: 1000, idleMs: 1000, deadlineMs: 200 });
  const started = Date.now();
  const err = await streamJson(c, args()).catch((e) => e);
  assert.ok(err instanceof GenerationError && err.timedOut);
  assert.equal(err.abortedBy, 'deadline');
  assert.deepEqual(seen, ['m1']);
  assert.ok(Date.now() - started < 800);
});

test('overall deadline covers retries: no new attempt starts after it', async () => {
  const { c, seen } = client([slowSse([], { stallAfter: 0 }), slowSse([], { stallAfter: 0 })], { firstOutputMs: 1000, idleMs: 1000, deadlineMs: 100 });
  const err = await streamJson(c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_TIMEOUT');
  assert.ok(err.deadline);
  assert.deepEqual(seen, ['m1'], 'm2 is not started after the deadline');
});

// ── Notes backup model (config) ─────────────────────────────────────────────

test('notes backup model: off by default, gemini-3.5-flash appended only when enabled', () => {
  assert.deepEqual(notesModelList({}), ['gemini-3.8-flash']);
  assert.deepEqual(notesModelList({ GEMINI_NOTES_FALLBACK_ENABLED: 'false' }), ['gemini-3.8-flash']);
  assert.deepEqual(notesModelList({ GEMINI_NOTES_FALLBACK_ENABLED: 'true' }), ['gemini-3.8-flash', 'gemini-3.5-flash']);
  assert.deepEqual(
    notesModelList({ GEMINI_NOTES_MODELS: 'a', GEMINI_NOTES_FALLBACK_ENABLED: 'true', GEMINI_NOTES_FALLBACK_MODELS: 'b,c' }),
    ['a', 'b', 'c'],
  );
});

test('primary fails before output: backup disabled → error; backup enabled → backup answers', async () => {
  const text = JSON.stringify(content);
  const overloaded = () => new Response(JSON.stringify({ error: { status: 'UNAVAILABLE', message: 'high demand' } }), { status: 503 });
  // Disabled: only the primary is in the list.
  let x = client([overloaded()]);
  const err = await streamJson(x.c, args({ models: notesModelList({}) })).catch((e) => e);
  assert.ok(err instanceof AiServiceError && err.transient);
  assert.deepEqual(x.seen, ['gemini-3.8-flash']);
  // Enabled: the backup answers.
  x = client([overloaded(), slowSse(textChunks(text))]);
  const r = await streamJson(x.c, args({ models: notesModelList({ GEMINI_NOTES_FALLBACK_ENABLED: 'true' }) }));
  assert.equal(r.model, 'gemini-3.5-flash');
  assert.deepEqual(x.seen, ['gemini-3.8-flash', 'gemini-3.5-flash']);
});

// ── Stage 2: classification from HTTP status and finish reasons ─────────────

const httpRes = (status, extra = {}) =>
  new Response(JSON.stringify({ error: { status: 'X', message: 'internal detail key=abc', ...extra } }), { status });
const okJson = (obj, finishReason = 'STOP', extra = {}) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason }], ...extra }), { status: 200 });

test('every HTTP status maps to a code and a retry policy (stream)', async () => {
  const cases = [
    // status, code, models called
    [400, 'AI_BAD_REQUEST', ['m1']],
    [401, 'AI_AUTH_FAILED', ['m1']],
    [403, 'AI_AUTH_FAILED', ['m1']],
    [404, 'AI_MODEL_NOT_FOUND', ['m1', 'm2']],
    [408, 'AI_TIMEOUT', ['m1', 'm2']],
    [500, 'AI_PROVIDER_ERROR', ['m1', 'm2']],
    [502, 'AI_GATEWAY_ERROR', ['m1', 'm2']],
    [503, 'AI_OVERLOADED', ['m1', 'm2']],
    [504, 'AI_GATEWAY_ERROR', ['m1', 'm2']],
  ];
  for (const [status, code, seenModels] of cases) {
    const { c, seen } = client([httpRes(status), httpRes(status)]);
    const err = await streamJson(c, args()).catch((e) => e);
    assert.equal(err.code, code, `HTTP ${status}`);
    assert.equal(err.httpStatus, status);
    assert.deepEqual(seen, seenModels, `HTTP ${status} attempts`);
    const info = aiErrorInfo(err);
    assert.equal(info.body.code, code);
    assert.equal(info.body.saved, false);
    assert.equal(info.body.stage, 'before_output');
    assert.equal(info.body.fallbackTried, seenModels.length > 1, `HTTP ${status} fallbackTried`);
    assert.ok(!info.body.error.includes('key=abc'), 'provider details never reach the student');
  }
  // Permanent errors: retrying cannot help; temporary ones can.
  assert.equal(aiErrorInfo(classifyHttp(401, {}, { log: {} })).body.retryable, false);
  assert.equal(aiErrorInfo(classifyHttp(400, {}, { log: {} })).body.retryable, false);
  assert.equal(aiErrorInfo(classifyHttp(503, {})).body.retryable, true);
  assert.equal(aiErrorInfo(classifyHttp(408, {})).body.retryable, true);
});

test('HTTP 429: short limit → backoff retries on the same model; then quota code with retry-after, no model switch for a project-wide quota', async () => {
  const quota = () => new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', message: 'quota', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '30s' }] } }), { status: 429 });
  const { c, seen } = client([quota(), quota(), quota()]);
  const err = await streamJson(c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_QUOTA_EXHAUSTED');
  assert.deepEqual(seen, ['m1', 'm1', 'm1'], 'two waits (exponential backoff), then give up');
  const info = aiErrorInfo(err);
  assert.equal(info.status, 503);
  assert.equal(info.body.details.retryAfterSeconds, 30);
  assert.equal(info.body.retryable, true);
});

test('non-streamed calls: 408 / 500 / 504 retried once then next model; 401 stops at once', async () => {
  const cases = [
    [408, 'AI_TIMEOUT', ['m1', 'm1', 'm2', 'm2']],
    [500, 'AI_PROVIDER_ERROR', ['m1', 'm1', 'm2', 'm2']],
    [504, 'AI_GATEWAY_ERROR', ['m1', 'm1', 'm2', 'm2']],
    [401, 'AI_AUTH_FAILED', ['m1']],
  ];
  for (const [status, code, expected] of cases) {
    const { c, seen } = client(Array.from({ length: 4 }, () => httpRes(status)));
    const err = await c.generate(args()).catch((e) => e);
    assert.equal(err.code, code, `HTTP ${status}`);
    assert.deepEqual(seen, expected, `HTTP ${status}`);
  }
});

test('safety / recitation / prompt blocks → AI_DECLINED, never retried', async () => {
  for (const finish of ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT']) {
    const { c, seen } = client([slowSse(textChunks('{"a":1}', 1, finish)), slowSse(textChunks('{"a":1}', 1))]);
    const err = await streamJson(c, args()).catch((e) => e);
    assert.equal(err.code, 'AI_DECLINED', finish);
    assert.deepEqual(seen, ['m1']);
    assert.equal(aiErrorInfo(err).body.retryable, false);
  }
  // Prompt blocked before any candidate (promptFeedback.blockReason).
  let x = client([slowSse([{ promptFeedback: { blockReason: 'SAFETY' } }]), slowSse(textChunks('{"a":1}', 1))]);
  let err = await streamJson(x.c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_DECLINED');
  // Non-streamed.
  x = client([new Response(JSON.stringify({ promptFeedback: { blockReason: 'OTHER' } }), { status: 200 })]);
  err = await x.c.generate(args()).catch((e) => e);
  assert.equal(err.code, 'AI_DECLINED');
  x = client([okJson({ a: 1 }, 'SAFETY')]);
  err = await x.c.generate(args()).catch((e) => e);
  assert.equal(err.code, 'AI_DECLINED');
  assert.deepEqual(x.seen, ['m1']);
});

test('invalid JSON: malformed stream chunk / unreadable final JSON → AI_INVALID_RESPONSE, not a "network" error', async () => {
  // A broken SSE chunk after output started.
  let x = client([slowSse([textChunks('{"a":', 1)[0], {}], { raw: [null, 'data: {not json\r\n\r\n'] })]);
  let err = await streamJson(x.c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_INVALID_RESPONSE');
  assert.ok(!err.interrupted);
  assert.deepEqual(x.seen, ['m1'], 'output had started: no second paid call');
  // Complete stream whose text is not JSON.
  x = client([slowSse(textChunks('this is not json', 2))]);
  err = await streamJson(x.c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_INVALID_RESPONSE');
  assert.equal(err.stage, 'streaming');
  assert.equal(aiErrorInfo(err).status, 502);
});

test('empty response → AI_EMPTY; next model tried because nothing was produced', async () => {
  const empty = () => slowSse([{ candidates: [{ content: { parts: [{ text: '' }] }, finishReason: 'STOP' }] }]);
  const { c, seen } = client([empty(), empty()]);
  const err = await streamJson(c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_EMPTY');
  assert.deepEqual(seen, ['m1', 'm2']);
  assert.equal(aiErrorInfo(err).body.fallbackTried, true);
});

test('MAX_TOKENS (stream and non-stream) → AI_TRUNCATED, no second paid call', async () => {
  let x = client([slowSse(textChunks('{"a":1', 2, 'MAX_TOKENS')), slowSse(textChunks('{"a":1}', 1))]);
  let err = await streamJson(x.c, args()).catch((e) => e);
  assert.equal(err.code, 'AI_TRUNCATED');
  assert.deepEqual(x.seen, ['m1']);
  x = client([okJson({ a: 1 }, 'MAX_TOKENS'), okJson({ a: 1 })]);
  err = await x.c.generate(args()).catch((e) => e);
  assert.equal(err.code, 'AI_TRUNCATED');
  assert.deepEqual(x.seen, ['m1']);
});

test('validation failure after a complete stream → stage "validating", nothing saved', async () => {
  const { c } = client([slowSse(textChunks(JSON.stringify(content), 2))]);
  const fail = () => {
    throw new GenerationError('The AI notes did not cover the whole topic.');
  };
  const err = await streamJson(c, args({ validate: fail })).catch((e) => e);
  const info = aiErrorInfo(err);
  assert.equal(info.body.code, 'AI_INCOMPLETE');
  assert.equal(info.body.stage, 'validating');
  assert.equal(info.body.saved, false);
});

test('practice-set generator uses the same classification (408 → next model, 401 stops, MAX_TOKENS → truncated)', async () => {
  const mk = (responses) => {
    const seen = [];
    const g = new GeminiQuestionGenerator(
      { geminiApiKey: 'k', geminiModels: ['m1', 'm2'], timeoutMs: 1000 },
      async (url) => {
        seen.push(url.split('/models/')[1].split(':')[0]);
        return responses.shift();
      },
      { warn() {}, error() {} },
    );
    return { g, seen };
  };
  const reqQ = { exam: { name: 'E' }, topics: [{ id: 't', name: 'T', subjectName: 'S' }], difficulty: 'easy', count: 2, language: 'en' };
  let x = mk([httpRes(408), httpRes(408)]);
  let err = await x.g.generate(reqQ).catch((e) => e);
  assert.equal(err.code, 'AI_TIMEOUT');
  assert.deepEqual(x.seen, ['m1', 'm2']);
  x = mk([httpRes(401), httpRes(401)]);
  err = await x.g.generate(reqQ).catch((e) => e);
  assert.equal(err.code, 'AI_AUTH_FAILED');
  assert.deepEqual(x.seen, ['m1']);
  x = mk([okJson({ questions: [] }, 'MAX_TOKENS'), okJson({ questions: [] }, 'MAX_TOKENS')]);
  err = await x.g.generate(reqQ).catch((e) => e);
  assert.equal(err.code, 'AI_TRUNCATED');
});

test('classifyFinish: normal stop is fine; unknown reasons with valid output are not failures', () => {
  assert.equal(classifyFinish({ finishReason: 'STOP' }), null);
  assert.equal(classifyFinish({ finishReason: null }), null);
  assert.equal(classifyFinish({ finishReason: 'OTHER' }), null);
});

// ── Stage 3: incremental preview cost ───────────────────────────────────────
import { createBlockExtractor } from '../src/services/noteBlockStream.js';

test('block extractor: the open section is parsed only when a draft is wanted (no per-chunk re-parse)', () => {
  const body = 'Sentence one. '.repeat(4000) + '\n\n' + 'More text. '.repeat(4000);
  const text = JSON.stringify({ overview: 'o', explanation: [{ heading: 'h', body }, { heading: 'h2', body: 'b' }] });
  let drafts = 0;
  let asked = 0;
  let allow = 3; // the caller's throttle allows three drafts
  const blocks = [];
  const x = createBlockExtractor({
    onBlock: (b) => blocks.push(b),
    onDraft: () => drafts++,
    wantsDraft: () => (asked++, allow-- > 0),
  });
  for (let i = 1; i <= text.length; i += 97) x.push(text.slice(0, i));
  x.push(text);
  assert.ok(asked > 100, 'asked on every chunk while a section is open');
  assert.equal(drafts, 3, 'parsed only when allowed');
  // Completed blocks are unaffected by the throttle.
  assert.deepEqual(blocks.map((b) => `${b.key}:${b.index}`), ['overview:0', 'explanation:0', 'explanation:1']);
  assert.equal(blocks[1].value.body, body);
});

// ── Stage 4: structured logs ────────────────────────────────────────────────
import { requestIdMiddleware, withRequestId } from '../src/services/aiLog.js';

function capturingClient(responses) {
  const lines = [];
  const c = new GeminiJsonClient({
    apiKey: 'SECRET-KEY-123',
    timeoutMs: 5000,
    log: { warn() {}, error() {}, info: (l) => lines.push(JSON.parse(l)) },
    sleep: async () => {},
    fetchImpl: async () => responses.shift(),
  });
  return { c, lines };
}

test('structured log per streamed generation: request id, model, retries, fallback, first output, duration, tokens', async () => {
  const text = JSON.stringify(content);
  const overloaded = () => new Response(JSON.stringify({ error: { status: 'UNAVAILABLE', message: 'busy' } }), { status: 503 });
  const { c, lines } = capturingClient([overloaded(), slowSse(textChunks(text))]);
  await withRequestId('req-abcdef12', () => streamJson(c, args()));
  const line = lines.find((l) => l.event === 'ai_generation');
  assert.equal(line.requestId, 'req-abcdef12');
  assert.equal(line.op, 't');
  assert.equal(line.mode, 'stream');
  assert.equal(line.outcome, 'ok');
  assert.equal(line.model, 'm2');
  assert.equal(line.primaryModel, 'm1');
  assert.equal(line.attempts, 2);
  assert.equal(line.retries, 1);
  assert.equal(line.fallbackUsed, true);
  assert.deepEqual(line.modelsTried, ['m1', 'm2']);
  assert.ok(Number.isFinite(line.firstOutputMs) && Number.isFinite(line.durationMs));
  assert.deepEqual(line.tokens, { input: 10, output: 20, cached: 0, thoughts: 0 });
  assert.ok(!JSON.stringify(lines).includes('SECRET-KEY-123'), 'never logs the API key');
});

test('structured log on failure: code, HTTP status, stage; non-streamed calls too', async () => {
  let x = capturingClient([new Response('{}', { status: 401 })]);
  await withRequestId('req-fail0001', () => streamJson(x.c, args()).catch(() => {}));
  let line = x.lines.find((l) => l.event === 'ai_generation');
  assert.equal(line.outcome, 'error');
  assert.equal(line.code, 'AI_AUTH_FAILED');
  assert.equal(line.httpStatus, 401);
  assert.equal(line.stage, 'before_output');
  assert.equal(line.requestId, 'req-fail0001');
  x = capturingClient([okJson({ a: 1 })]);
  await x.c.generate(args());
  line = x.lines.find((l) => l.event === 'ai_generation');
  assert.equal(line.mode, 'json');
  assert.equal(line.outcome, 'ok');
  assert.equal(line.attempts, 1);
  assert.equal(line.fallbackUsed, false);
});

test('request id middleware: reuses a safe X-Request-Id, replaces unsafe ones, echoes it back', () => {
  const run = (incoming) => {
    const headers = {};
    let seen = null;
    requestIdMiddleware({ get: () => incoming }, { setHeader: (k, v) => (headers[k] = v) }, () => (seen = withRequestId ? headers['x-request-id'] : null));
    return { header: headers['x-request-id'], seen };
  };
  assert.equal(run('client-req-0001').header, 'client-req-0001');
  assert.notEqual(run('bad id with spaces & stuff').header, 'bad id with spaces & stuff');
  assert.match(run(undefined).header, /^[0-9a-f-]{36}$/);
});
