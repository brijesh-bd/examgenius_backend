import { AiServiceError, GenerationError } from './questionGenerator.js';
import { classifyFinish, classifyHttp } from './aiErrors.js';
import { errorFields, logAi, logGeminiHttpError, quotaBackoffMs, tokenUsage } from './aiLog.js';

/**
 * Gemini JSON calls shared by the AI Study Notes generators.
 *
 * Error policy:
 *  - Quota exhausted (HTTP 429 RESOURCE_EXHAUSTED): logged with the quota
 *    metric, model and retry delay, then the request fails at once — no
 *    retry and no switch to another model (the student retries later).
 *  - Transient (500/502/503/504, timeout, network): retried ONCE on the same
 *    model after a short backoff (streamed notes: twice, 4 s then 10 s), then
 *    the next model (logged).
 *  - A model whose per-model daily quota is used up is remembered until
 *    Gemini's retryDelay and tried last, not first.
 *  - Model not found (404): no retry; the next model is tried.
 *  - Permanent (400 bad request, 401/403 key/permission): no retry, no
 *    fallback — the request fails immediately (retrying cannot help).
 *  - Cut-off output (finishReason MAX_TOKENS) or unreadable JSON: the result
 *    is never used; treated like a transient failure.
 * Every failure and the final outcome are logged, so a model switch is
 * never silent.
 */

/** Overall cap of one streamed generation (all attempts and models). */
export const DEFAULT_STREAM_DEADLINE_MS = 480_000;

/**
 * Models whose per-model quota (e.g. free tier: N requests/day/model) is used
 * up, until Gemini's retryDelay passes. Such a model is tried LAST instead of
 * first, so every request no longer starts with a sure failure.
 */
const quotaCooldown = new Map(); // model → epoch ms when it may work again
export function noteModelQuota(model, err, now = Date.now()) {
  if (!err?.quotaExhausted || !isPerModelQuota(err.quota)) return;
  const secs = err.retryAfterSeconds ?? 3600;
  quotaCooldown.set(model, now + Math.min(secs, 26 * 3600) * 1000);
}
export function orderByQuota(models, now = Date.now()) {
  const ok = (m) => (quotaCooldown.get(m) ?? 0) <= now;
  return [...models.filter(ok), ...models.filter((m) => !ok(m))];
}
export const resetModelQuota = () => quotaCooldown.clear();

/** Flash-Lite is not allowed for study notes (too shallow). */
export const isLiteModel = (m) => /lite/i.test(m);

export class GeminiJsonClient {
  constructor({ apiKey, timeoutMs, stream = null, fetchImpl = fetch, log = console, backoffMs = 2500, sleep }) {
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
    // Streamed calls: first output / gap between chunks / overall deadline.
    this.stream = {
      firstOutputMs: stream?.firstOutputMs ?? timeoutMs,
      idleMs: stream?.idleMs ?? timeoutMs,
      deadlineMs: stream?.deadlineMs ?? DEFAULT_STREAM_DEADLINE_MS,
    };
    this.fetch = fetchImpl;
    this.log = log;
    this.backoffMs = backoffMs;
    this.sleep = sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  /**
   * Tries each model in order (one retry for transient errors per model).
   * Resolves to { json, model, usage, fallbackFrom } or throws the last error.
   */
  async generate({ overloadWaitsMs = [], ...args }) {
    // One structured log line per generation (all attempts / models included).
    const stats = { attempts: 0, models: new Set() };
    const t0 = Date.now();
    try {
      const r = await this.#generateRounds(overloadWaitsMs, args, stats);
      logAi(this.log, 'ai_generation', {
        op: args.label, mode: 'json', outcome: 'ok', model: r.model, primaryModel: args.models?.[0],
        attempts: stats.attempts, retries: stats.attempts - 1, fallbackUsed: Boolean(r.fallbackFrom),
        modelsTried: [...stats.models], durationMs: Date.now() - t0, tokens: tokenUsage(r.usage),
      });
      return r;
    } catch (err) {
      logAi(this.log, 'ai_generation', {
        op: args.label, mode: 'json', outcome: 'error', model: err?.model, primaryModel: args.models?.[0],
        attempts: stats.attempts, retries: Math.max(0, stats.attempts - 1), fallbackUsed: stats.models.size > 1,
        modelsTried: [...stats.models], durationMs: Date.now() - t0, ...errorFields(err),
      });
      throw err;
    }
  }

  async #generateRounds(overloadWaitsMs, args, stats) {
    // `overloadWaitsMs` (opt-in): when EVERY model failed only because it was
    // overloaded / unavailable (503, timeouts), wait and try the whole list
    // again — Gemini overload usually clears within seconds. Quota, bad
    // requests and invalid output are never retried this way.
    for (let round = 0; ; round++) {
      try {
        return await this.#generateOnce(args, stats);
      } catch (err) {
        const busy = err?.transient && !err?.quotaExhausted && !err?.permanent && !(err instanceof GenerationError);
        if (!busy || round >= overloadWaitsMs.length) throw err;
        this.log.warn?.(`[${args.label}] all models busy — waiting ${overloadWaitsMs[round]}ms, then trying again (round ${round + 2})`);
        await this.sleep(overloadWaitsMs[round]);
      }
    }
  }

  async #generateOnce({ models, label, systemPrompt, prompt, schema, temperature = 0.4, maxOutputTokens, validate }, stats = { attempts: 0, models: new Set() }) {
    let lastError = null;
    const failed = [];
    const tried = new Set();
    for (const model of orderByQuota(models)) {
      let quotaWaits = 0;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          stats.attempts++;
          stats.models.add(model);
          const { json, usage } = await this.#call({ model, systemPrompt, prompt, schema, temperature, maxOutputTokens });
          const value = validate ? validate(json) : json;
          const fellBack = model !== models[0];
          if (failed.length) {
            this.log.warn?.(
              `[${label}] ${fellBack ? `fallback result: ${model} (instead of ${models[0]})` : `${model} retry`} succeeded after: ${failed.join('; ')}`,
            );
          }
          return { json: value, model, usage, fallbackFrom: fellBack ? models[0] : null };
        } catch (err) {
          lastError = err;
          tried.add(model);
          err.fallbackTried = tried.size > 1;
          err.model ??= model;
          const reason = `${model} attempt ${attempt}: ${err.message}`;
          failed.push(reason);
          this.log.warn?.(`[${label}] ${reason}`);
          if (err.permanent) throw err; // bad key / bad request: stop now
          // Cut off (MAX_TOKENS) or blocked: another paid call would end the same way.
          if (err.code === 'AI_TRUNCATED' || err.code === 'AI_DECLINED') throw err;
          if (err.quotaExhausted) {
            // A per-minute limit: wait a little and try this model again.
            // (Waits do not use up the model's normal retry.)
            const wait = quotaBackoffMs(err, quotaWaits);
            if (wait != null) {
              this.log.warn?.(`[${label}] ${model} rate-limited — retrying in ${wait}ms`);
              quotaWaits++;
              await this.sleep(wait);
              attempt--;
              continue;
            }
            noteModelQuota(model, err);
            // A per-MODEL limit (e.g. free-tier requests per day per model):
            // the next model has its own allowance, so try it (no retry of
            // this one). A project-wide limit: switching would only burn more.
            if (isPerModelQuota(err.quota) && model !== models.at(-1)) {
              this.log.warn?.(`[${label}] ${model} daily/model quota used up — trying the next model`);
              break;
            }
            this.log.error?.(`[${label}] Gemini quota exhausted — not retried, no model switch: ${JSON.stringify(err.quota)}`);
            throw err;
          }
          if (err.modelMissing) break; // try the next model, no retry
          if (attempt === 1 && err.transient) {
            await this.sleep(this.backoffMs + Math.floor(Math.random() * 1000));
            continue;
          }
          break;
        }
      }
    }
    this.log.error?.(`[${label}] all models failed: ${failed.join('; ')}`);
    throw lastError instanceof AiServiceError || lastError instanceof GenerationError
      ? lastError
      : new AiServiceError('AI is busy right now. Please try again shortly.', true);
  }

  async #call({ model, systemPrompt, prompt, schema, temperature, maxOutputTokens }) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), this.timeoutMs);
    let res;
    try {
      res = await this.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: schema,
            temperature,
            ...(maxOutputTokens ? { maxOutputTokens } : {}),
          },
        }),
      });
    } catch (err) {
      throw err.name === 'AbortError'
        ? tag(new AiServiceError(`timed out after ${this.timeoutMs}ms`, true), { transient: true, timedOut: true, code: 'AI_TIMEOUT' })
        : tag(new AiServiceError('network error', true), { transient: true, code: 'AI_NETWORK' });
    } finally {
      clearTimeout(timer);
    }

    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw httpFailure(res.status, body, model, this.log);
    const candidate = body?.candidates?.[0];
    // Blocked / cut off: from Gemini's finish and block reasons. A cut-off
    // answer is NOT retried (the same request would be cut again: a second
    // paid call for nothing).
    const blocked = classifyFinish({ finishReason: candidate?.finishReason, blockReason: body?.promptFeedback?.blockReason, hasCandidate: Boolean(candidate) });
    if (blocked) throw blocked;
    const text = (candidate.content?.parts ?? []).map((p) => p.text ?? '').join('');
    if (!text.trim()) throw tag(new GenerationError('The AI returned an empty response.'), { transient: true, empty: true, code: 'AI_EMPTY' });
    try {
      return { json: JSON.parse(text), usage: body.usageMetadata ?? null };
    } catch {
      throw tag(new GenerationError('The AI response could not be read.'), { transient: true, code: 'AI_INVALID_RESPONSE' });
    }
  }
}

/** A failed Gemini HTTP response → a tagged error (same policy for normal and streamed calls). */
function httpFailure(status, body, model, log) {
  logGeminiHttpError(log, { model, status, body });
  return classifyHttp(status, body, { quota: status === 429 ? quotaInfo(body, model) : null, log });
}

/**
 * Streamed JSON generation (Gemini `streamGenerateContent?alt=sse`).
 * `onText(fullTextSoFar)` is called as chunks arrive. Model fallback (per-
 * model quota, overload, missing model, transient error) happens ONLY before
 * the first chunk: once output has started, a failure is final — never a
 * silent second paid generation. Resolves to { json, model, usage, ttfbMs, aiMs }.
 */
export async function streamJson(client, opts) {
  // One structured log line per streamed generation (all attempts included).
  const stats = { attempts: 0, models: new Set() };
  const t0 = Date.now();
  const base = { op: opts.label, mode: 'stream', primaryModel: opts.models?.[0] };
  try {
    const r = await streamJsonInner(client, opts, stats);
    logAi(client.log, 'ai_generation', {
      ...base, outcome: 'ok', model: r.model, attempts: stats.attempts, retries: stats.attempts - 1,
      fallbackUsed: r.model !== opts.models?.[0], modelsTried: [...stats.models],
      firstOutputMs: r.ttfbMs, durationMs: Date.now() - t0, tokens: tokenUsage(r.usage),
    });
    return r;
  } catch (err) {
    logAi(client.log, 'ai_generation', {
      ...base, outcome: 'error', model: err?.model, attempts: stats.attempts, retries: Math.max(0, stats.attempts - 1),
      fallbackUsed: stats.models.size > 1, modelsTried: [...stats.models], durationMs: Date.now() - t0, ...errorFields(err),
    });
    throw err;
  }
}

async function streamJsonInner(client, { models, label, systemPrompt, prompt, schema, temperature = 0.4, maxOutputTokens, validate, onText = () => {}, overloadRetriesMs, signal = null }, stats) {
  let lastError = null;
  const failed = [];
  // Overloaded (503) / network errors before any output: wait and retry the
  // same model (nothing was generated, so nothing is paid twice).
  const waits = overloadRetriesMs ?? client.overloadRetriesMs ?? [4000, 10000];
  const order = orderByQuota(models);
  // A model that was only BUSY can still answer soon; report that rather than
  // another model's used-up quota ("limit reached" would be misleading).
  let lastBusy = null;
  const tried = new Set();
  if (order[0] !== models[0]) client.log.warn?.(`[${label}] ${models[0]} quota used up earlier — trying ${order[0]} first`);
  // Separate limits (not one timer for the whole stream): the first text must
  // arrive within firstOutputMs, then no gap between chunks may exceed idleMs,
  // and the whole generation (every attempt and model) ends at deadlineAt.
  const limits = client.stream ?? { firstOutputMs: client.timeoutMs, idleMs: client.timeoutMs, deadlineMs: DEFAULT_STREAM_DEADLINE_MS };
  const deadlineAt = Date.now() + limits.deadlineMs;
  for (const model of order) {
   let quotaWaits = 0;
   for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    let text = '';
    let usage = null;
    let finishReason = null;
    let ttfbMs = null;
    let blockReason = null;
    let validating = false;
    const ctl = new AbortController();
    let timer = null;
    let abortedBy = null; // 'first_output' | 'idle' | 'deadline'
    const arm = (ms, reason) => {
      clearTimeout(timer);
      const left = deadlineAt - Date.now();
      const [wait, why] = left <= ms ? [Math.max(0, left), 'deadline'] : [ms, reason];
      timer = setTimeout(() => {
        abortedBy = why;
        ctl.abort();
      }, wait);
    };
    const timeoutError = () =>
      abortedBy === 'deadline'
        ? `stopped at the overall deadline (${limits.deadlineMs}ms)`
        : abortedBy === 'idle'
          ? `no output for ${limits.idleMs}ms`
          : `timed out after ${limits.firstOutputMs}ms waiting for the first output`;
    arm(limits.firstOutputMs, 'first_output');
    // The caller gave up (e.g. another part of the same notes failed): stop
    // this stream at once instead of paying for output nobody will use.
    const cancel = () => {
      abortedBy = 'cancelled';
      ctl.abort();
    };
    signal?.addEventListener('abort', cancel);
    try {
      if (signal?.aborted) cancel();
      if (abortedBy === 'cancelled') throw cancelledError();
      if (Date.now() >= deadlineAt) {
        abortedBy = 'deadline';
        throw tag(new AiServiceError(timeoutError(), true), { timedOut: true, deadline: true, code: 'AI_TIMEOUT' });
      }
      stats.attempts++;
      stats.models.add(model);
      let res;
      try {
        res = await client.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
          method: 'POST',
          signal: ctl.signal,
          headers: { 'content-type': 'application/json', 'x-goog-api-key': client.apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature, ...(maxOutputTokens ? { maxOutputTokens } : {}) },
          }),
        });
      } catch (err) {
        if (err.name === 'AbortError') {
          throw tag(new AiServiceError(timeoutError(), true), { transient: abortedBy !== 'deadline', timedOut: true, deadline: abortedBy === 'deadline', code: 'AI_TIMEOUT' });
        }
        throw tag(new AiServiceError('network error', true), { transient: true, code: 'AI_NETWORK' });
      }
      if (!res.ok) throw httpFailure(res.status, await res.json().catch(() => ({})), model, client.log);

      // SSE: "data: {json}\n\n" events.
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        for await (const bytes of res.body) {
          // Gemini separates SSE events with CRLF ("\r\n\r\n"): normalise first.
          buffer = (buffer + decoder.decode(bytes, { stream: true })).replace(/\r\n/g, '\n');
          let cut;
          while ((cut = buffer.indexOf('\n\n')) >= 0) {
            const event = buffer.slice(0, cut);
            buffer = buffer.slice(cut + 2);
            const data = event.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
            if (!data) continue;
            let chunk;
            try {
              chunk = JSON.parse(data);
            } catch {
              throw tag(new GenerationError('The AI returned an invalid response. Nothing was saved.'), { code: 'AI_INVALID_RESPONSE', badChunk: true, partial: text.length > 0 });
            }
            if (chunk.promptFeedback?.blockReason) blockReason = chunk.promptFeedback.blockReason;
            const cand = chunk.candidates?.[0];
            const piece = (cand?.content?.parts ?? []).map((p) => p.text ?? '').join('');
            if (piece) {
              if (ttfbMs === null) ttfbMs = Date.now() - started;
              text += piece;
              // Text is flowing: from now on only the gap between chunks counts.
              arm(limits.idleMs, 'idle');
              onText(text);
            }
            if (cand?.finishReason) finishReason = cand.finishReason;
            if (chunk.usageMetadata) usage = chunk.usageMetadata;
          }
        }
      } catch (err) {
        if (err.badChunk) throw err;
        // Waiting for the first text timed out: nothing was produced, so the
        // same / next model may still answer (no paid output is thrown away).
        // At the overall deadline nothing more is tried.
        if (err.name === 'AbortError' && !text) {
          const deadline = abortedBy === 'deadline';
          throw tag(new AiServiceError(timeoutError(), true), { transient: !deadline, deadline, timedOut: true, code: 'AI_TIMEOUT' });
        }
        // The stream broke after output started: final (no second paid call).
        throw tag(
          new GenerationError(err.name === 'AbortError' ? 'The AI took too long and the stream was stopped. Nothing was saved.' : 'The AI stream was interrupted. Nothing was saved.'),
          {
            interrupted: true,
            partial: text.length > 0,
            code: err.name === 'AbortError' && abortedBy === 'deadline' ? 'AI_TIMEOUT' : 'AI_INTERRUPTED',
            ...(err.name === 'AbortError' ? { timedOut: true, abortedBy } : {}),
          },
        );
      }
      const blocked = classifyFinish({ finishReason, blockReason });
      if (blocked) throw blocked;
      if (!text) throw tag(new GenerationError('The AI returned an empty response.'), { transient: true, empty: true, code: 'AI_EMPTY' });
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        throw tag(new GenerationError('The AI response could not be read.'), { code: 'AI_INVALID_RESPONSE' });
      }
      validating = true;
      const value = validate ? validate(json) : json;
      if (failed.length) client.log.warn?.(`[${label}] stream result from ${model} after: ${failed.join('; ')}`);
      return { json: value, model, usage, ttfbMs, aiMs: Date.now() - started };
    } catch (caught) {
      const err = abortedBy === 'cancelled' ? cancelledError() : caught;
      if (err.cancelled) throw err;
      lastError = err;
      tried.add(model);
      err.stage ??= validating ? 'validating' : text.length > 0 ? 'streaming' : 'before_output';
      err.fallbackTried = tried.size > 1;
      err.model ??= model;
      failed.push(`${model}: ${err.message}`);
      client.log.warn?.(`[${label}] ${model} stream: ${err.message}`);
      // Output already reached the student, or a content/validation problem: stop.
      if (text.length > 0 || err instanceof GenerationError && !err.empty) throw err;
      if (err.permanent || err.deadline) throw err;
      // A per-minute 429 before any output: wait (exponential backoff) and retry this model.
      const quotaWait = quotaBackoffMs(err, quotaWaits);
      if (quotaWait != null && Date.now() + quotaWait < deadlineAt) {
        client.log.warn?.(`[${label}] ${model} rate-limited — retrying in ${quotaWait}ms`);
        quotaWaits++;
        await client.sleep(quotaWait);
        continue;
      }
      noteModelQuota(model, err);
      if (err.transient) lastBusy = err;
      if (err.quotaExhausted && !(isPerModelQuota(err.quota) && model !== order.at(-1))) throw lastBusy ?? err;
      if (err.transient && attempt < waits.length) {
        const ms = Math.min(waits[attempt] + Math.floor(Math.random() * 1000), Math.max(0, deadlineAt - Date.now()));
        client.log.warn?.(`[${label}] ${model} busy — retry ${attempt + 1}/${waits.length} in ${ms}ms`);
        await client.sleep(ms);
        continue;
      }
      // Nothing was produced: the next model may answer.
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
    break;
   }
  }
  throw lastError instanceof AiServiceError || lastError instanceof GenerationError
    ? lastError
    : new AiServiceError('AI is busy right now. Please try again shortly.', true);
}

/** `RetryInfo.retryDelay` ("72364s") from a Gemini error body, in seconds. */
export function retryDelaySeconds(body) {
  const info = (body?.error?.details ?? []).find((d) => String(d?.['@type'] ?? '').endsWith('RetryInfo'));
  const m = /^([\d.]+)s$/.exec(info?.retryDelay ?? '');
  return m ? Number(m[1]) : null;
}

/**
 * What a 429 says: HTTP status, Gemini error status, quota metric/id/limit
 * (QuotaFailure), model and the suggested wait (RetryInfo).
 */
export function quotaInfo(body, model) {
  const details = body?.error?.details ?? [];
  const failure = details.find((d) => String(d?.['@type'] ?? '').endsWith('QuotaFailure'));
  return {
    httpStatus: 429,
    geminiStatus: body?.error?.status ?? null,
    model,
    violations: (failure?.violations ?? []).map((v) => ({
      metric: v.quotaMetric ?? null,
      id: v.quotaId ?? null,
      limit: v.quotaValue ?? null,
      dimensions: v.quotaDimensions ?? null,
    })),
    retryAfterSeconds: retryDelaySeconds(body),
  };
}

/** True when every violated quota is scoped to one model (another model may still have quota). */
export function isPerModelQuota(quota) {
  const v = quota?.violations ?? [];
  return v.length > 0 && v.every((x) => x.dimensions?.model || /PerModel/i.test(x.id ?? ''));
}

/** A stream stopped on purpose by its caller (never retried, never shown to a student). */
function cancelledError() {
  return tag(new AiServiceError('cancelled by the caller', false), { cancelled: true, code: 'AI_CANCELLED' });
}

function tag(err, flags) {
  return Object.assign(err, flags);
}
