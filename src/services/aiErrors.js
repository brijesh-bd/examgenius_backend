import { AiServiceError, GenerationError } from './questionGenerator.js';
import { isDailyQuota } from './aiLog.js';

/**
 * One place that decides what an AI failure IS, from facts — the HTTP status
 * and Gemini's finish / block reason — never from message text.
 *
 * Every classified error carries `code` (sent to the app), `temporary`
 * (retrying later can help) and, where relevant, `transient` (the client may
 * retry / fall back automatically, nothing was produced) or `permanent`
 * (stop at once: retrying cannot help).
 */

/** code → HTTP status for the app, whether a later retry can help, default text. */
export const AI_ERRORS = {
  AI_QUOTA_EXHAUSTED: { status: 503, temporary: true, message: 'Many students are generating at the same time. Please try again in 1 minute.' },
  // Free-tier daily quota used up on every model: nothing new until it resets.
  AI_DAILY_LIMIT: { status: 503, temporary: false, message: "Today's AI limit has been reached. You can still open the notes and questions that are already prepared; new content can be created again tomorrow." },
  AI_NOT_CONFIGURED: { status: 503, temporary: false, message: 'AI service is not configured correctly.' },
  AI_AUTH_FAILED: { status: 503, temporary: false, message: 'AI service authentication failed. Please contact the administrator.' },
  AI_BAD_REQUEST: { status: 503, temporary: false, message: 'The AI service rejected this request. Please contact support if it keeps happening.' },
  AI_MODEL_NOT_FOUND: { status: 503, temporary: false, message: 'The configured AI model is not available. Please contact the administrator.' },
  AI_TIMEOUT: { status: 503, temporary: true, message: 'The AI took too long to answer. Please try again.' },
  AI_OVERLOADED: { status: 503, temporary: true, message: 'The AI model is overloaded right now (high demand at Google). Please try again in a minute.' },
  AI_PROVIDER_ERROR: { status: 503, temporary: true, message: 'The AI service had an internal error. Please try again.' },
  AI_GATEWAY_ERROR: { status: 503, temporary: true, message: 'The AI service could not be reached through its gateway. Please try again.' },
  AI_NETWORK: { status: 503, temporary: true, message: 'The server could not reach the AI service. Please try again.' },
  AI_BUSY: { status: 503, temporary: true, message: 'AI is busy right now. Please try again shortly.' },
  AI_INTERRUPTED: { status: 502, temporary: true, message: 'The AI stream was interrupted. Nothing was saved.' },
  AI_TRUNCATED: { status: 502, temporary: true, message: 'The AI response was cut off before it finished.' },
  AI_DECLINED: { status: 502, temporary: false, message: 'The AI declined this request. Try another topic.' },
  AI_INVALID_RESPONSE: { status: 502, temporary: true, message: 'The AI returned an invalid response. Nothing was saved.' },
  AI_EMPTY: { status: 502, temporary: true, message: 'The AI returned an empty response.' },
  AI_INCOMPLETE: { status: 502, temporary: true, message: 'The AI response was incomplete. Nothing was saved.' },
};

const tag = (err, flags) => Object.assign(err, flags);

/** HTTP status → [code, automatic retry / fallback allowed]. */
function statusCode(status) {
  if (status === 401 || status === 403) return ['AI_AUTH_FAILED', false];
  if (status === 404) return ['AI_MODEL_NOT_FOUND', false];
  if (status === 408) return ['AI_TIMEOUT', true];
  if (status === 429) return ['AI_QUOTA_EXHAUSTED', false];
  if (status === 503) return ['AI_OVERLOADED', true];
  if (status === 502 || status === 504) return ['AI_GATEWAY_ERROR', true];
  if (status >= 500) return ['AI_PROVIDER_ERROR', true];
  return ['AI_BAD_REQUEST', false]; // 400 and any other 4xx
}

/**
 * A failed Gemini HTTP response → a tagged AiServiceError.
 * `quota` is filled by the caller for 429 (quotaInfo).
 */
export function classifyHttp(status, body, { quota = null, log = console } = {}) {
  const detail = `HTTP ${status} ${body?.error?.status ?? ''}: ${body?.error?.message ?? ''}`.trim().split('\n')[0];
  const [code, transient] = statusCode(status);
  const base = { code, httpStatus: status };
  if (status === 404) return tag(new AiServiceError(detail, true), { ...base, modelMissing: true });
  if (status === 429) return tag(new AiServiceError(detail, true), { ...base, quotaExhausted: true, quota, retryAfterSeconds: quota?.retryAfterSeconds ?? null });
  if (transient) return tag(new AiServiceError(detail, true), { ...base, transient: true });
  // 400 / 401 / 403 / other 4xx: configuration or request problem — never retried.
  log.error?.(`Gemini rejected the request (${detail}) — check GEMINI_API_KEY / model / request`);
  const text = code === 'AI_AUTH_FAILED' ? AI_ERRORS.AI_AUTH_FAILED.message : 'AI service is not configured correctly.';
  return tag(new AiServiceError(text, false), { ...base, permanent: true });
}

/** Gemini finish reasons that mean the content was blocked (not a technical failure). */
const BLOCKED = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'IMAGE_SAFETY', 'LANGUAGE']);

/**
 * Checks a Gemini response's finish / block reason. Returns an error to
 * throw, or null when the output may be used.
 *   blocked (prompt or candidate) → AI_DECLINED (not retried: same request, same block)
 *   MAX_TOKENS                    → AI_TRUNCATED (not retried: a second paid call would be cut too)
 */
export function classifyFinish({ finishReason, blockReason, hasCandidate = true }) {
  if (blockReason) return tag(new GenerationError('The AI declined this request. Try another topic.'), { code: 'AI_DECLINED', blockReason });
  if (!hasCandidate) return tag(new GenerationError('The AI returned an empty response.'), { code: 'AI_EMPTY', transient: true, empty: true });
  if (BLOCKED.has(finishReason)) return tag(new GenerationError('The AI declined this request. Try another topic.'), { code: 'AI_DECLINED', finishReason });
  if (finishReason === 'MAX_TOKENS') return tag(new GenerationError('The AI response was cut off before it finished.'), { code: 'AI_TRUNCATED', finishReason });
  return null;
}

/** Codes for errors created without one (validators, older code paths). */
function legacyCode(err) {
  if (err instanceof GenerationError) return err.interrupted ? 'AI_INTERRUPTED' : 'AI_INCOMPLETE';
  if (err.quotaExhausted) return 'AI_QUOTA_EXHAUSTED';
  if (err.retryable === false) return 'AI_NOT_CONFIGURED';
  if (err.timedOut) return 'AI_TIMEOUT';
  return 'AI_BUSY';
}

/**
 * Why an AI call failed, for JSON responses and streamed (SSE) errors alike;
 * null when the error is not an AI error. Body fields (additive; older apps
 * read only `error` and `code`):
 *   retryable     — trying again later can help
 *   stage         — before_output | streaming | validating (when known)
 *   fallbackTried — another model was tried
 *   saved         — false: nothing from this generation was saved
 */
/** What a student reads for any AI failure other than a used-up quota. */
export const STUDENT_MESSAGE = 'We could not prepare this right now. Please try again.';

export function aiErrorInfo(err) {
  if (!(err instanceof GenerationError) && !(err instanceof AiServiceError)) return null;
  let code = AI_ERRORS[err.code] ? err.code : legacyCode(err);
  // A per-minute limit was already waited out and retried by the AI clients;
  // a DAILY one cannot be waited for: say so, and the apps link saved content.
  if (code === 'AI_QUOTA_EXHAUSTED' && isDailyQuota(err)) code = 'AI_DAILY_LIMIT';
  const def = AI_ERRORS[code];
  // Generation errors carry a precise message; provider errors get the safe
  // default text (the raw provider message can contain internal details).
  // Students see ONE short text per situation: the quota message, or a
  // general one. The real reason (Gemini status and message, code, stage) is
  // only in the server log (logGeminiHttpError, ai_generation lines).
  const message = code === 'AI_QUOTA_EXHAUSTED' || code === 'AI_DAILY_LIMIT' ? def.message : STUDENT_MESSAGE;
  const body = {
    error: message,
    code,
    retryable: def.temporary,
    ...(err.stage ? { stage: err.stage } : {}),
    fallbackTried: Boolean(err.fallbackTried),
    saved: false,
  };
  if (code === 'AI_QUOTA_EXHAUSTED') body.details = { retryAfterSeconds: err.retryAfterSeconds ?? null };
  return { status: err instanceof GenerationError ? 502 : def.status, body };
}
