import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';

/**
 * Structured (one JSON object per line) logs for AI generation, so a failure
 * can be traced by request id. Never contains prompts, API keys, tokens,
 * passwords or student details — only ids, models, timings and outcomes.
 *
 * The request id comes from the HTTP request (X-Request-Id or a new UUID)
 * through AsyncLocalStorage, so services do not have to pass it around.
 */
const context = new AsyncLocalStorage();

/** Express middleware: one request id per HTTP request (echoed in X-Request-Id). */
export function requestIdMiddleware(req, res, next) {
  const incoming = String(req.get?.('x-request-id') ?? '');
  // Only a short, safe id from the client is reused; anything else is replaced.
  const id = /^[A-Za-z0-9._-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  req.id = id;
  res.setHeader('x-request-id', id);
  context.run({ requestId: id }, next);
}

export const currentRequestId = () => context.getStore()?.requestId ?? null;

/** Runs `fn` with a request id (background jobs, tests). */
export const withRequestId = (requestId, fn) => context.run({ requestId }, fn);

/** Token counts from Gemini usageMetadata (null when unknown). */
export function tokenUsage(usage) {
  if (!usage) return null;
  return {
    input: usage.promptTokenCount ?? null,
    output: usage.candidatesTokenCount ?? null,
    cached: usage.cachedContentTokenCount ?? 0,
    thoughts: usage.thoughtsTokenCount ?? 0,
  };
}

/**
 * Writes one structured line. `event` is e.g. "ai_generation" or "ai_save".
 * Undefined fields are dropped; the line is JSON so log tools can query it.
 */
export function logAi(log, event, fields) {
  const line = { ts: new Date().toISOString(), event, requestId: currentRequestId(), ...fields };
  for (const k of Object.keys(line)) if (line[k] === undefined) delete line[k];
  const write = log?.info ?? log?.log;
  try {
    write?.call(log, JSON.stringify(line));
  } catch {
    // Logging must never break a generation.
  }
  return line;
}

/**
 * Where the time of one request goes, step by step (for the slow-path logs):
 *   const t = stepTimer();
 *   const seen = await t.step('seen', () => bank.seenBy(id));
 *   t.done(log, 'practice_generate', { examId, outcome: 'ok' });
 * → one line `{event, steps: {seen: 12, ai: 8300, …}, totalMs, slowest}`.
 * Steps that run in parallel are timed separately (their sum can exceed totalMs).
 */
export function stepTimer(now = () => Date.now()) {
  const t0 = now();
  const steps = {};
  return {
    steps,
    async step(name, fn) {
      const s = now();
      try {
        return await fn();
      } finally {
        steps[name] = (steps[name] ?? 0) + (now() - s);
      }
    },
    done(log, event, fields = {}) {
      const slowest = Object.entries(steps).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      return logAi(log, event, { ...fields, totalMs: now() - t0, steps, slowest });
    },
  };
}

/** Fields describing a failed AI call (code, status, stage), from a tagged error. */
export function errorFields(err) {
  if (!err) return {};
  return {
    code: err.code ?? null,
    httpStatus: err.httpStatus ?? null,
    stage: err.stage ?? null,
    message: String(err.message ?? '').slice(0, 200),
  };
}
