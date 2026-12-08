import crypto from 'node:crypto';

import { sampleQuestionBank } from '../data/sampleQuestions.js';
// Circular import with geminiClient.js is safe: both only use each other's
// exports inside functions, never at module load.
import { isLiteModel, isPerModelQuota, noteModelQuota, orderByQuota, quotaInfo } from './geminiClient.js';
import { closeEnough, computeExpected } from './answerCheck.js';
import { classifyFinish, classifyHttp } from './aiErrors.js';
import { errorFields, logAi, logGeminiHttpError, quotaBackoffMs } from './aiLog.js';
import { normalizeVisual, visualHash, visualIssues } from './questionVisual.js';

/**
 * A generator takes a validated request:
 *   { exam: {id,name}, topics: [{id,name,subjectName}], difficulty, count, language }
 * and resolves to { questions: Question[], isPreview: boolean }.
 * Question = { id, topicId, difficulty, question, options[4], correctIndex,
 *              explanation, formula?, steps[], concept?, tip?, wrongReasons?,
 *              visual? }   (visual: chart / table data, services/questionVisual.js)
 */
export function createQuestionGenerator(aiConfig, { fetchImpl = fetch, log = console } = {}) {
  if (!aiConfig.geminiApiKey) return new SampleQuestionGenerator();
  const live = new GeminiQuestionGenerator(aiConfig, fetchImpl, log);
  return aiConfig.fallbackToSamples ? new FallbackGenerator(live, new SampleQuestionGenerator(), log) : live;
}

// ── Preview mode ────────────────────────────────────────────────────────────

/** Serves the bundled bank: exact topics first, then same subject, same level. */
export class SampleQuestionGenerator {
  constructor(bank = sampleQuestionBank) {
    this.bank = bank;
  }

  async generate({ topics, difficulty, count }) {
    // Sample questions are not tagged with concepts: never pass them off as in scope.
    if (topics.some((t) => t.concepts?.length)) {
      throw new GenerationError('Concept practice needs live AI, which is not available right now.');
    }
    const topicIds = new Set(topics.map((t) => t.id));
    const subjects = new Set(topics.map((t) => subjectOf(t.id)));
    const atLevel = this.bank.filter((q) => q.difficulty === difficulty);
    const exact = atLevel.filter((q) => topicIds.has(q.topicId));
    const related = atLevel.filter(
      (q) => !topicIds.has(q.topicId) && subjects.has(subjectOf(q.topicId)),
    );
    const questions = [...exact, ...related].slice(0, count).map((q) => ({
      ...q,
      // Fresh ids so a question can appear in many sessions independently.
      id: crypto.randomUUID(),
      steps: mathSubjects.has(subjectOf(q.topicId)) ? splitSteps(q.explanation) : [],
    }));
    return { questions, isPreview: true };
  }
}

const subjectOf = (topicId) => topicId.split('.')[0];
const mathSubjects = new Set(['quant', 'math', 'maths', 'arithmetic']);

/** "A. B. C." → ["A.", "B.", "C."] (only when there are 2+ sentences). */
export function splitSteps(text) {
  const parts = text
    .split(/(?<=[.;])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length < 2 ? [] : parts;
}

// ── Live AI: Google Gemini ──────────────────────────────────────────────────

const LEVEL_GUIDE = {
  easy: 'the easier questions that appear in the actual paper — direct application of one concept, solvable in under 30 seconds by a prepared candidate',
  medium: 'the typical question in the actual paper — two steps or a common trap, solvable in 45–60 seconds',
  hard: 'the toughest questions seen in recent actual papers — multi-step, close distractors, still solvable in about 90 seconds without a calculator',
};

const SYSTEM_PROMPT = `You are a senior paper setter for Indian government recruitment exams (RRB, SSC, IBPS, SBI).
You write original multiple-choice questions that match the real exam's pattern, syllabus and standard — the same style, wording and number ranges candidates see in the actual paper and in previous year papers.

Rules for every question:
- Exactly 4 options, all distinct and plausible; exactly one is correct. Wrong options should reflect common mistakes.
- correctIndex is the 0-based index of the correct option. Randomise its position across questions.
- Work out the answer yourself before writing the options, and double-check every calculation. A wrong answer key is the worst possible error.
- explanation: why the correct answer is right, in simple language a student can follow (1–4 sentences).
- For mathematics / reasoning: give "formula" (the key formula, or "" if none) and "steps" (the step-by-step working, 2–6 short steps, include a shortcut method as the last step when one exists). For factual subjects (history, general awareness, polity, science) leave "formula" as "" and "steps" empty; keep the explanation short and factual.
- finalAnswer: for mathematics / quantitative aptitude / reasoning with a calculated answer, ONLY the final result of your working, as a plain number (e.g. "8.25", "1250", "3/4"), no units or words; it must equal the correct option's value AND be the last number of the explanation and of the steps. Solve first, then write the options from that result. For factual questions use "".
- concept: one sentence naming the underlying concept.
- tip: one practical learning or exam tip.
- wrongReasons: exactly 4 strings, one per option in order; for each WRONG option say briefly why it is wrong (the common mistake behind it); for the correct option use "".
- Use ₹ for money and Indian context where natural. No questions that depend on pictures, photos or drawn figures.
- Data Interpretation (bar / line / pie charts, tables): put ALL the data in "visual" — never in the question text, never "refer to the graph" without data. The question must be solvable from the visual alone, and the explanation / steps must quote the visual's values they use.
  - visual.type: "bar", "grouped_bar" (2+ series side by side), "stacked_bar" (2+ series, non-negative), "line", "pie" or "doughnut" (one series, non-negative values, e.g. percentages or amounts), or "data_table".
  - Charts: "title", "categories" (2–12 labels, e.g. years or names), "series" ([{ "name", "data" }], one number per category, same order), "xAxisLabel", "yAxisLabel", "unit" (e.g. "₹ crore", "%", "units").
  - Tables: "title", "columns" (2–6 headers), "rows" (2–10 rows; one string per column; numbers written as plain numbers), "unit".
  - Realistic exam-level values (SSC CGL / IBPS PO DI style); several questions may share one chart, but each question repeats the full visual.
  - Every other question: omit "visual".
- These are original practice questions. Never claim or imply that a question is from a previous year's paper (PYQ).
- For current affairs topics, stick to stable facts and avoid events whose details may have changed.
- Never repeat a question; vary the sub-concepts within each topic.
- topicId must be one of the topic ids given in the request.
- When the request lists concepts, every question must test exactly one listed concept: set nodeId to that concept's id, follow one of its question patterns, and never drift into other concepts or chapters.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          topicId: { type: 'STRING' },
          nodeId: { type: 'STRING' },
          question: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctIndex: { type: 'INTEGER' },
          explanation: { type: 'STRING' },
          formula: { type: 'STRING' },
          steps: { type: 'ARRAY', items: { type: 'STRING' } },
          finalAnswer: { type: 'STRING' },
          concept: { type: 'STRING' },
          tip: { type: 'STRING' },
          wrongReasons: { type: 'ARRAY', items: { type: 'STRING' } },
          // Data Interpretation only (optional): chart or table data, checked by questionVisual.js.
          visual: {
            type: 'OBJECT',
            nullable: true,
            properties: {
              type: { type: 'STRING', enum: ['bar', 'grouped_bar', 'stacked_bar', 'line', 'pie', 'doughnut', 'data_table'] },
              title: { type: 'STRING' },
              xAxisLabel: { type: 'STRING' },
              yAxisLabel: { type: 'STRING' },
              unit: { type: 'STRING' },
              categories: { type: 'ARRAY', items: { type: 'STRING' } },
              series: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: { name: { type: 'STRING' }, data: { type: 'ARRAY', items: { type: 'NUMBER' } } },
                  required: ['name', 'data'],
                },
              },
              columns: { type: 'ARRAY', items: { type: 'STRING' } },
              // Objects, not nested arrays: the most widely supported schema shape.
              rows: {
                type: 'ARRAY',
                items: { type: 'OBJECT', properties: { cells: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['cells'] },
              },
            },
            required: ['type', 'title'],
          },
        },
        required: ['topicId', 'question', 'options', 'correctIndex', 'explanation', 'steps', 'concept', 'tip', 'wrongReasons'],
      },
    },
  },
  required: ['questions'],
};

/**
 * HTTP statuses worth trying another model for (overload / server).
 * 429 (quota exhausted) is NOT here: it fails at once — no retry, no model
 * switch, no sample fallback — so the student is told to try later.
 */

export class GeminiQuestionGenerator {
  constructor({ geminiApiKey, geminiModels, timeoutMs, questionBatchSize = 10, aiParallelCalls = 3 }, fetchImpl = fetch, log = console) {
    this.apiKey = geminiApiKey;
    this.models = geminiModels;
    this.timeoutMs = timeoutMs;
    this.fetch = fetchImpl;
    this.log = log;
    // A set is written as batches of at most this many questions, in parallel.
    this.batchSize = Math.max(1, questionBatchSize);
    // Requests in flight at once on this server (every student's batches share it).
    this.limit = createLimiter(aiParallelCalls);
  }

  buildPrompt({ exam, stage = null, topics, difficulty, count, language, batch = null }) {
    // Parallel batches of one set: each starts at a different topic and is
    // told to vary, so the batches do not all write the same first questions.
    const ordered = batch ? [...topics.slice(batch.index % topics.length), ...topics.slice(0, batch.index % topics.length)] : topics;
    const topicList = ordered
      .map((t) => {
        const head = `- ${t.id}: ${t.name} (${t.subjectName})`;
        if (!t.concepts?.length) return head;
        const concepts = t.concepts
          .map((c) => `    - nodeId ${c.nodeId}: ${c.path ? `${c.path} › ` : ''}${c.name}. Patterns: ${c.patterns.join('; ')}`)
          .join('\n');
        return `${head}\n  Concepts (use ONLY these; spread questions across them):\n${concepts}`;
      })
      .join('\n');
    const lang =
      language === 'hi'
        ? 'Write the question, options, explanation, steps, concept, tip and wrongReasons in Hindi (Devanagari script). Keep numbers, formulas and proper nouns as usual.'
        : 'Write everything in clear, simple English.';
    return `Exam: ${exam.name}${exam.scheme ? `
Exam pattern (official notice): ${exam.scheme}` : ''}
${stage ? `Exam stage: ${stage.name}. Set every question at the level, speed and pattern of THIS stage of ${exam.name}${stage.verified ? '' : ' (stage pattern not officially verified: follow the stage name only, invent no pattern figures)'}. Difficulty below is relative to this stage, not to school level.
` : ''}Difficulty: ${difficulty} — ${LEVEL_GUIDE[difficulty]}.
Number of questions: ${count}
Spread the questions evenly across these syllabus topics:
${topicList}

${lang}${batch ? `
This is batch ${batch.index + 1} of ${batch.total} of one practice set, written in parallel. Avoid the most obvious textbook questions${batch.index > 0 ? ', and lean towards the less common sub-concepts, question patterns and number ranges' : ''} so the batches do not overlap.` : ''}
Write ${count} exam-level questions for ${exam.name}.`;
  }

  async generate(request) {
    // One structured log line per practice-set generation.
    const t0 = Date.now();
    const stats = { attempts: 0, models: [] };
    try {
      const r = await this.#generateBatches(request, stats);
      logAi(this.log, 'ai_generation', {
        op: 'questions', mode: 'json', outcome: 'ok', model: r.model, primaryModel: this.models[0],
        attempts: stats.attempts, retries: stats.attempts - r.batches, fallbackUsed: r.model !== this.models[0],
        modelsTried: [...new Set(stats.models)], durationMs: Date.now() - t0, requested: request.count, delivered: r.questions.length,
        batches: r.batches, batchMs: r.batchMs,
      });
      return r;
    } catch (err) {
      logAi(this.log, 'ai_generation', {
        op: 'questions', mode: 'json', outcome: 'error', primaryModel: this.models[0], attempts: stats.attempts,
        retries: Math.max(0, stats.attempts - 1), fallbackUsed: stats.models.length > 1, modelsTried: stats.models,
        durationMs: Date.now() - t0, requested: request.count, ...errorFields(err),
      });
      throw err;
    }
  }

  /**
   * A set of more than `batchSize` questions: several short requests AT THE
   * SAME TIME (e.g. 40 = 4 × 10) instead of one long one. Each batch asks for
   * one spare question, so a rejected question rarely needs a second,
   * sequential request. Duplicates across batches are dropped. A failed
   * batch is tried once more; if it fails again the set is delivered with
   * the questions that are ready (the route refunds the rest), unless no
   * batch worked at all.
   */
  async #generateBatches(request, stats) {
    const sizes = splitBatches(request.count, this.batchSize);
    const run = (n, index) => {
      const t = Date.now();
      const batch = sizes.length > 1 ? { index, total: sizes.length } : null;
      return this.limit(() => this.#generate({ ...request, count: n, ask: n + (n >= 3 ? 1 : 0), batch }, stats)).then((r) => ({ ...r, ms: Date.now() - t }));
    };
    let settled = await Promise.allSettled(sizes.map(run));
    // Some batches worked, some did not (each already tried every model): one
    // more try for the failed ones, so the set is complete. When EVERY batch
    // failed the AI is down or out of quota: fail at once, no extra wait.
    const again = settled.map((s, i) => (s.status === 'rejected' && retryableBatch(s.reason) ? i : -1)).filter((i) => i >= 0);
    if (again.length && settled.some((s) => s.status === 'fulfilled')) {
      const retried = await Promise.allSettled(again.map((i) => run(sizes[i], i)));
      settled = settled.map((s, i) => (again.includes(i) ? retried[again.indexOf(i)] : s));
    }
    const ok = settled.filter((s) => s.status === 'fulfilled').map((s) => s.value);
    if (!ok.length) {
      const errors = settled.map((s) => s.reason);
      // The most telling error: used-up quota / bad key first, then the first one.
      throw errors.find((e) => e?.quotaExhausted) ?? errors.find((e) => e instanceof AiServiceError && !e.retryable) ?? errors[0];
    }
    const questions = dedupeQuestions(ok.flatMap((r) => r.questions)).slice(0, request.count);
    return { questions, isPreview: false, model: ok[0].model, batches: sizes.length, batchMs: ok.map((r) => r.ms) };
  }

  async #generate(request, stats) {
    // `ask`: questions requested from the AI (the batch size + a spare one).
    const prompt = this.buildPrompt({ ...request, count: request.ask ?? request.count });
    const maxOutputTokens = questionTokenBudget(request.ask ?? request.count);
    let lastError = null;
    // A model whose daily quota is used up goes last (it was tried before and failed).
    const order = orderByQuota(this.models);
    for (let i = 0, quotaWaits = 0; i < order.length; i++) {
      const model = order[i];
      try {
        stats.attempts++;
        stats.models.push(model);
        const raw = await this.#call(model, prompt, maxOutputTokens);
        // Keep the spare question too: it replaces one dropped as a duplicate of another batch.
        const keep = request.ask ?? request.count;
        let questions = this.#validate(raw, { ...request, count: keep });
        if (questions.length === 0) throw new GenerationError('No valid questions were generated. Please try again.');
        // Invalid questions were rejected: ask once more for the missing ones.
        const missing = request.count - questions.length;
        if (missing > 0) {
          try {
            const extra = await this.#call(model, this.buildPrompt({ ...request, count: missing }), questionTokenBudget(missing));
            questions = [...questions, ...this.#validate(extra, request, questions).slice(0, missing)];
          } catch (err) {
            this.log.warn?.(`Top-up generation failed (${err.message}); keeping ${questions.length} questions`);
          }
        }
        // Flash-Lite (fallback) questions are flagged: never added to the shared
        // pool as approved; regenerated with the primary model later
        // (scripts/regenerate-needs-review.js).
        const needsReview = isLiteModel(model);
        return { questions: questions.slice(0, keep).map((q) => ({ ...q, model, needsReview })), isPreview: false, model };
      } catch (err) {
        lastError = err;
        if (err instanceof AiServiceError && !err.retryable) throw err; // bad key etc.
        if (err.quotaExhausted) {
          // Per-minute limit: wait a little (2 s, 4 s …) and try the same model again.
          const wait = quotaBackoffMs(err, quotaWaits);
          if (wait != null) {
            this.log.warn?.(`[questions] ${model} rate-limited — retrying in ${wait}ms`);
            quotaWaits++;
            await new Promise((r) => setTimeout(r, wait));
            i--;
            continue;
          }
          noteModelQuota(model, err);
          // This model's own (e.g. daily) quota is used up: the next model has its own.
          if (isPerModelQuota(err.quota) && i < order.length - 1) {
            this.log.warn?.(`[questions] ${model} quota used up — trying ${order[i + 1]}`);
            continue;
          }
          this.log.error?.(`[questions] Gemini quota exhausted on every model: ${JSON.stringify(err.quota)}`);
          throw err;
        }
        this.log.warn?.(`Gemini ${model} failed (${err.message}); trying next model`);
      }
    }
    throw lastError instanceof AiServiceError || lastError instanceof GenerationError
      ? lastError
      : new AiServiceError('AI is busy right now. Please try again shortly.', true);
  }

  #call(model, prompt, maxOutputTokens = null) {
    return callGeminiJson({
      apiKey: this.apiKey, model, timeoutMs: this.timeoutMs, fetchImpl: this.fetch, log: this.log,
      system: SYSTEM_PROMPT, prompt, schema: RESPONSE_SCHEMA, temperature: 0.7, maxOutputTokens, label: 'questions',
    });
  }

  #validate(raw, { topics, difficulty, count }, already = []) {
    return filterQuestions(raw?.questions ?? [], topics, already)
      .slice(0, count)
      .map((q) => ({
        id: crypto.randomUUID(),
        topicId: q.topicId,
        nodeId: conceptScope(topics) ? q.nodeId : null,
        validation: { status: 'passed', checks: VALIDATION_CHECKS, scoped: Boolean(conceptScope(topics)) },
        difficulty,
        question: q.question.trim(),
        options: q.options.map((o) => o.trim()),
        correctIndex: q.correctIndex,
        explanation: q.explanation.trim(),
        formula: q.formula?.trim() ? q.formula.trim() : null,
        steps: Array.isArray(q.steps) ? q.steps.map((s) => String(s).trim()).filter(Boolean) : [],
        finalAnswer: q.finalAnswer?.trim() || null,
        concept: q.concept?.trim() || null,
        tip: q.tip?.trim() || null,
        wrongReasons:
          Array.isArray(q.wrongReasons) && q.wrongReasons.length === 4
            ? q.wrongReasons.map((s) => (String(s).trim() ? String(s).trim() : null))
            : null,
        // Already checked by filterQuestions (canonical shape); absent for normal questions.
        ...(q.visual ? { visual: q.visual } : {}),
      }));
  }
}

/** `count` split into near-equal batches of at most `size` (25, 10 → [9, 8, 8]). */
export function splitBatches(count, size) {
  if (count <= size) return [count];
  const n = Math.ceil(count / size);
  return Array.from({ length: n }, (_, i) => Math.floor(count / n) + (i < count % n ? 1 : 0));
}

/**
 * Output-token cap for `n` questions: ~1,500 per question (steps, wrong-
 * option reasons, sometimes a chart) plus room for the model's thinking,
 * which Gemini counts in the same budget. Generous on purpose: a cut-off
 * answer is rejected, so a tight cap would cost a whole new request.
 */
export const questionTokenBudget = (n) => Math.min(65_536, 8_192 + 1_500 * Math.max(1, n));

/** A failed batch worth one more try (busy model, broken / unreadable answer). */
export function retryableBatch(err) {
  if (!err || err.quotaExhausted || err.permanent) return false;
  if (err instanceof AiServiceError && !err.retryable) return false;
  return err.code !== 'AI_DECLINED' && err.code !== 'AI_TRUNCATED';
}

/** Same question text (and same chart data) once only, across batches. */
export function dedupeQuestions(questions) {
  const seen = new Set();
  return questions.filter((q) => {
    const key = `${normText(q.question)}${q.visual ? `#${visualHash(q.visual)}` : ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** At most `max` tasks at once; the rest wait their turn (FIFO). */
export function createLimiter(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--;
        next();
      });
  };
  return (fn) =>
    new Promise((resolve, reject) => {
      queue.push({ fn, resolve, reject });
      next();
    });
}

/**
 * One Gemini JSON request (structured output). Shared by question generation
 * and translation: same timeout, error classification and parsing.
 */
export async function callGeminiJson({ apiKey, model, timeoutMs, fetchImpl = fetch, log = console, system, prompt, schema, temperature = 0.7, maxOutputTokens = null, label = 'gemini' }) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: schema,
            temperature,
            ...(maxOutputTokens ? { maxOutputTokens } : {}),
          },
        }),
      },
    );
  } catch (err) {
    throw err.name === 'AbortError'
      ? Object.assign(new AiServiceError('AI request timed out', true), { transient: true, timedOut: true, code: 'AI_TIMEOUT' })
      : Object.assign(new AiServiceError('AI network error', true), { transient: true, code: 'AI_NETWORK' });
  } finally {
    clearTimeout(timer);
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    logGeminiHttpError(log, { label, model, status: res.status, body });
    // Same classification as every other AI call (HTTP status, never message text).
    // 404 here moves on to the next model (generate() loop), as before.
    const err = classifyHttp(res.status, body, { quota: res.status === 429 ? quotaInfo(body, model) : null, log: log });
    if (err.quotaExhausted) err.message = `HTTP 429 ${err.quota?.geminiStatus ?? ''}: ${body?.error?.message ?? ''}`.split('\n')[0];
    throw err;
  }

  const candidate = body?.candidates?.[0];
  // Blocked / cut off / empty: from Gemini's finish and block reasons.
  const blocked = classifyFinish({ finishReason: candidate?.finishReason, blockReason: body?.promptFeedback?.blockReason, hasCandidate: Boolean(candidate) });
  if (blocked) {
    if (blocked.code === 'AI_DECLINED') blocked.message = 'The AI declined this request. Try different topics.';
    throw blocked;
  }
  const text = (candidate.content?.parts ?? []).map((p) => p.text ?? '').join('');
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new GenerationError('The AI response could not be read. Please try again.'), { code: 'AI_INVALID_RESPONSE' });
  }
}

/** Tries live AI; if it fails for a retryable reason, serves labelled samples. */
export class FallbackGenerator {
  constructor(primary, fallback, log = console) {
    this.primary = primary;
    this.fallback = fallback;
    this.log = log;
  }

  async generate(request) {
    try {
      return await this.primary.generate(request);
    } catch (err) {
      if (err instanceof AiServiceError && !err.retryable) throw err;
      // Quota used up: say so instead of quietly serving sample questions.
      if (err.quotaExhausted) throw err;
      this.log.warn?.(`Live AI unavailable (${err.message}); serving sample questions`);
      return this.fallback.generate(request);
    }
  }
}

export const VALIDATION_CHECKS = [
  'structure',
  'four_unique_options',
  'single_answer_index',
  'concept_scope',
  'answer_explanation_consistency',
  'no_duplicates',
];

const normText = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

/** topicId → Set(concept nodeIds) when the request is concept-scoped, else null. */
export function conceptScope(topics) {
  if (!topics.some((t) => t.concepts?.length)) return null;
  return new Map(topics.map((t) => [t.id, new Set((t.concepts ?? []).map((c) => c.nodeId))]));
}

/**
 * Keeps only questions that pass every check: structure, concept scope,
 * answer/solution consistency, and no duplicates (also against [already]).
 */
export function filterQuestions(questions, topics, already = []) {
  const allowed = new Set(topics.map((t) => t.id));
  const scope = conceptScope(topics);
  // Same text with different chart data is a different DI question.
  const keyOf = (q) => `${normText(q.question)}${q.visual ? `#${visualHash(q.visual)}` : ''}`;
  const seen = new Set(already.map(keyOf));
  return questions.filter((q) => {
    if (!isValidQuestion(q, allowed)) return false;
    if (scope && !scope.get(q.topicId)?.has(q.nodeId)) return false;
    if (checkAnswerConsistency(q, { requireFinal: true }).length) return false;
    // Charts / tables: valid data that the solution actually uses; never a
    // reference to a graph that was not supplied. Dropped, never repaired.
    const { visual, issues } = normalizeVisual(q.visual);
    if (issues.length) return false;
    q.visual = visual ?? undefined;
    if (visualIssues(q).length) return false;
    const key = keyOf(q);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Numbers in a string ("₹1,250.50" → 1250.5, "3/4" → 0.75). */
export function numbersIn(text) {
  const out = [];
  const clean = String(text ?? '').replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  for (const m of clean.matchAll(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g)) {
    const [a, b] = m[0].split('/').map((x) => Number(x.trim()));
    out.push(b ? a / b : a);
  }
  return out;
}

const same = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/**
 * Checks the answer key against the question's own worked solution, for
 * options that are single numbers: all four values distinct, the correct
 * value appears in the explanation/steps, and the explanation's final
 * result is not a WRONG option. Returns problems (empty = consistent).
 * This cannot prove the mathematics right; it rejects keys that
 * contradict their own working.
 */
export function checkAnswerConsistency(q, { requireFinal = false } = {}) {
  const problems = [];
  const values = q.options.map((o) => {
    const ns = numbersIn(o);
    return ns.length === 1 ? ns[0] : null;
  });
  if (values.some((v) => v === null)) {
    // Text options: a stated final answer must not be a WRONG option.
    const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/[.\s]+$/, '');
    const fa = norm(q.finalAnswer);
    if (fa && q.options.some((o, i) => i !== q.correctIndex && norm(o) === fa) && norm(q.options[q.correctIndex]) !== fa) {
      problems.push('final answer is a wrong option');
    }
    return problems;
  }
  if (new Set(values.map((v) => v.toFixed(6))).size !== 4) problems.push('two options have the same value');
  const working = [q.explanation, ...(Array.isArray(q.steps) ? q.steps : [])].join(' ');
  const nums = numbersIn(working);
  const correct = values[q.correctIndex];
  if (nums.length && !nums.some((n) => same(n, correct))) problems.push('correct option value not found in the solution');
  const tail = numbersIn(String(q.explanation).split('=').at(-1));
  const final = tail.at(-1);
  if (String(q.explanation).includes('=') && final != null && !same(final, correct) && values.some((v, i) => i !== q.correctIndex && same(v, final))) {
    problems.push('solution ends on a wrong option');
  }
  // The AI's own final numeric answer (separate field): must be the correct
  // option's value and the last number of the explanation / last step.
  // Worked (maths / reasoning) questions must give it.
  const stated = numbersIn(q.finalAnswer).at(-1);
  const worked = Array.isArray(q.steps) && q.steps.some((s) => String(s).trim());
  if (stated == null) {
    // New AI output must state it; stored (older) questions never had the field.
    if (worked && requireFinal) problems.push('final answer missing');
  } else {
    if (!same(stated, correct)) problems.push('final answer does not match the correct option');
    const lastOf = (text) => numbersIn(text).at(-1);
    const endings = [lastOf(q.explanation), worked ? lastOf(q.steps.filter((s) => String(s).trim()).at(-1)) : null].filter((v) => v != null);
    if (endings.length && !endings.some((v) => same(v, stated))) problems.push('explanation does not end on the final answer');
  }
  // Our own calculation, where the question is a simple fully stated sum.
  const expected = computeExpected(q.question);
  if (expected != null && !closeEnough(expected, correct)) problems.push('server calculation disagrees with the answer key');
  return problems;
}

/** Drops malformed questions so the app never shows a broken MCQ. */
export function isValidQuestion(q, allowedTopicIds) {
  return (
    q &&
    typeof q.question === 'string' &&
    typeof q.explanation === 'string' &&
    Array.isArray(q.options) &&
    allowedTopicIds.has(q.topicId) &&
    q.question.trim().length > 0 &&
    q.explanation.trim().length > 0 &&
    q.options.length === 4 &&
    q.options.every((o) => typeof o === 'string' && o.trim().length > 0) &&
    new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4 &&
    Number.isInteger(q.correctIndex) &&
    q.correctIndex >= 0 &&
    q.correctIndex <= 3
  );
}

export class GenerationError extends Error {}

/** AI provider problem. retryable=false means configuration (e.g. bad key). */
export class AiServiceError extends Error {
  constructor(message, retryable) {
    super(message);
    this.retryable = retryable;
  }
}
