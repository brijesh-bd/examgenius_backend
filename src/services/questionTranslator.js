import { AiServiceError, callGeminiJson, checkAnswerConsistency, isValidQuestion, numbersIn } from './questionGenerator.js';
import { LANG_FIELDS } from './questionBank.js';
import { SYMBOL_STRICT_SUBJECTS } from '../data/subjectLanguage.js';

/**
 * Translates validated questions into the other language (en ↔ hi) for the
 * bilingual bank. The translation is a rendering of the SAME question: same
 * option order, same answer, same numbers — never a new question.
 *
 * `translate({ questions, from, to, mode })` → one entry per input question, in
 * order: `{ block }` (validated text fields in [to]) or `{ error }`.
 * Questions failing the checks are sent again (only those), up to `retries`
 * extra times.
 *
 * mode 'full' (default): every text field is translated.
 * mode 'explanation': English Language questions — question and options stay
 * exactly as written (English in every paper); only the explanation, steps,
 * concept, tip and wrong-answer reasons are translated.
 */

const DEVANAGARI = /[ऀ-ॿ]/g;

const STYLE = {
  hi: `Translate into Hindi (Devanagari) exactly as the official Hindi version of an SSC / IBPS / SBI / RRB question paper is written.
- Use the standard Hindi terminology of these papers (e.g. साधारण ब्याज, चक्रवृद्धि ब्याज, मूलधन, लाभ प्रतिशत, क्रय मूल्य, विक्रय मूल्य, अनुपात, समानुपात, औसत, चाल, दूरी, समय, क्षेत्रफल, आयतन, परिमाप, कथन, निष्कर्ष, तर्क, कूट भाषा, श्रेणी, दिशा), not a word-by-word machine translation.
- Keep every number, formula, symbol, unit (km, kg, ₹, %, m², cm) and proper noun exactly as written; write numbers in international digits (0-9), never in Devanagari digits.
- Terms that Hindi papers keep in English (e.g. CPU, RAM, GDP, RBI, NABARD, SEBI, Repo Rate, ISRO) stay in English or in their usual Hindi-paper form.`,
  en: `Translate into English exactly as the official English version of an SSC / IBPS / SBI / RRB question paper is written.
- Use standard exam terminology (simple interest, compound interest, principal, cost price, selling price, ratio, average, speed, statement, conclusion, coding-decoding, series, direction).
- Keep every number, formula, symbol, unit and proper noun exactly as written; write numbers in international digits (0-9).`,
};

const SYSTEM = `You translate multiple-choice questions of Indian government recruitment exams.
Rules (each is mandatory):
- Translate; never change, solve, improve or reorder anything. The meaning, the facts and the answer stay identical.
- options: exactly 4, in EXACTLY the same order as the source; option i of the translation is the translation of option i of the source.
- Translate every field that is present: question, options, explanation, steps, concept, tip, wrongReasons (same order and length). Leave a field empty only if the source field is empty.
- Return one item per source question, with the same "ref".`;

const EXPLANATION_ONLY = `These questions belong to the ENGLISH LANGUAGE section, which stays in English in every paper.
- Copy "question" and "options" EXACTLY as given (do not translate them).
- Translate only explanation, steps, concept, tip and wrongReasons. Quote English words, sentences and options in their original English inside the translated explanation.`;

const BLOCK_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          ref: { type: 'INTEGER' },
          question: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          explanation: { type: 'STRING' },
          steps: { type: 'ARRAY', items: { type: 'STRING' } },
          concept: { type: 'STRING', nullable: true },
          tip: { type: 'STRING', nullable: true },
          wrongReasons: { type: 'ARRAY', items: { type: 'STRING', nullable: true }, nullable: true },
        },
        required: ['ref', 'question', 'options', 'explanation'],
      },
    },
  },
  required: ['items'],
};

/** Text fields of a flat question, as sent for translation. */
export function sourceBlock(q) {
  return Object.fromEntries(LANG_FIELDS.map((f) => [f, q[f] ?? (f === 'steps' ? [] : null)]));
}

const sortedNums = (s) => numbersIn(String(s ?? '')).map((n) => n.toFixed(6)).sort().join(',');
// Maths symbols that must survive translation unchanged (× and x, ÷ and / are
// told apart on purpose: the translation must not rewrite them).
const SYMBOLS = /[=+×÷√%^<>≤≥≠π∠°]/g;
const sortedSymbols = (s) => (String(s ?? '').match(SYMBOLS) ?? []).sort().join('');
// Latin letter groups: series (ACE, BDF), codes (PQRS), persons (A, B, C).
// "A" and "I" are left out on both sides: in English they are usually the
// article / pronoun ("A train …"), which a Hindi sentence does not keep.
const sortedLetters = (s) => (String(s ?? '').match(/\b[A-Z]{1,8}\b/g) ?? []).filter((w) => w !== 'A' && w !== 'I').sort().join(',');
const devaShare = (s) => {
  const letters = String(s ?? '').replace(/[\s\d\p{P}\p{S}]/gu, '');
  return letters.length ? (String(s).match(DEVANAGARI) ?? []).length / letters.length : 0;
};

/**
 * Problems of translation [t] of source question [src] (flat, with
 * correctIndex) from [from] to [to]. Empty = valid.
 */
export function translationIssues(src, t, { from, to, mode = 'full' }) {
  const issues = [];
  if (!t || typeof t !== 'object') return ['missing'];
  if (mode === 'explanation') return explanationIssues(src, t, { to });
  const text = String(t.question ?? '').trim();
  if (text.length < 5) issues.push('question_missing');
  if (!Array.isArray(t.options) || t.options.length !== 4) return [...issues, 'options_not_4'];
  if (t.options.some((o) => !String(o ?? '').trim())) issues.push('empty_option');
  if (new Set(t.options.map((o) => String(o).trim().toLowerCase())).size !== 4) issues.push('duplicate_options');
  if (!String(t.explanation ?? '').trim() && String(src.explanation ?? '').trim()) issues.push('explanation_missing');
  // Options map 1:1: option i carries the same numbers as source option i.
  src.options.forEach((o, i) => {
    if (sortedNums(o) !== sortedNums(t.options[i])) issues.push(`option_${i + 1}_numbers_differ`);
  });
  if (sortedNums(src.question) !== sortedNums(text)) issues.push('question_numbers_differ');
  // Maths / Reasoning: symbols and letter groups (series, codes) unchanged; only words are translated.
  if (SYMBOL_STRICT_SUBJECTS.has(src.subjectId)) {
    const all = (q) => [q.question, ...(q.options ?? [])].join(' \n ');
    if (sortedSymbols(all(src)) !== sortedSymbols(all(t))) issues.push('symbols_differ');
    if (sortedLetters(all(src)) !== sortedLetters(all(t))) issues.push('letter_groups_differ');
  }
  // Script: Hindi text is mostly Devanagari; English text has none.
  if (to === 'hi' && devaShare(text) < 0.5) issues.push('not_hindi');
  if (to === 'en' && (text.match(DEVANAGARI) ?? []).length > 0) issues.push('not_english');
  for (const f of ['steps', 'wrongReasons']) {
    if (Array.isArray(src[f]) && src[f].length && (!Array.isArray(t[f]) || t[f].length !== src[f].length)) issues.push(`${f}_length`);
  }
  // English produced from Hindi must pass the same answer checks as a new English question.
  if (to === 'en' && from === 'hi') {
    const en = { ...src, ...t, correctIndex: src.correctIndex };
    if (!isValidQuestion(en, new Set([src.topicId]))) issues.push('english_invalid');
    issues.push(...checkAnswerConsistency(en).map((p) => `answer_check: ${p}`));
  }
  return issues;
}

/** English Language: only the explanation part is translated (question / options are copied). */
function explanationIssues(src, t, { to }) {
  const issues = [];
  const ex = String(t.explanation ?? '').trim();
  if (!ex) issues.push('explanation_missing');
  else if (to === 'hi' && devaShare(ex) < 0.3) issues.push('explanation_not_hindi');
  if (Array.isArray(src.steps) && src.steps.length && (!Array.isArray(t.steps) || t.steps.length !== src.steps.length)) issues.push('steps_length');
  return issues;
}

/** Normalised block (trimmed strings, nulls for empty optional fields). */
function cleanBlock(t, src, mode = 'full') {
  const s = (v) => (v == null ? null : String(v).trim() || null);
  const fixed = mode === 'explanation';
  return {
    // English Language: the question and options are the English originals, always.
    question: fixed ? src.question : String(t.question).trim(),
    options: fixed ? [...src.options] : t.options.map((o) => String(o).trim()),
    explanation: s(t.explanation) ?? '',
    steps: Array.isArray(t.steps) ? t.steps.map((x) => String(x).trim()).filter(Boolean) : [],
    concept: s(t.concept),
    tip: s(t.tip),
    wrongReasons: Array.isArray(src.wrongReasons) && Array.isArray(t.wrongReasons) && t.wrongReasons.length === src.wrongReasons.length
      ? t.wrongReasons.map(s)
      : null,
  };
}

export class GeminiQuestionTranslator {
  constructor({ geminiApiKey, geminiModels, timeoutMs }, { fetchImpl = fetch, log = console, retries = 2, batchSize = 10 } = {}) {
    this.apiKey = geminiApiKey;
    this.models = geminiModels;
    this.timeoutMs = timeoutMs;
    this.fetch = fetchImpl;
    this.log = log;
    this.retries = retries;
    this.batchSize = batchSize;
    this.model = null;
  }

  buildPrompt(questions, { from, to, mode = 'full' }) {
    const items = questions.map((q, ref) => ({ ref, ...sourceBlock(q) }));
    return `${STYLE[to]}${mode === 'explanation' ? `\n\n${EXPLANATION_ONLY}` : ''}\n\nSource language: ${from === 'hi' ? 'Hindi' : 'English'}. Translate these ${items.length} question(s):\n${JSON.stringify(items)}`;
  }

  /** Raw model output for one batch: Map ref → translated fields. */
  async #request(questions, langs) {
    const prompt = this.buildPrompt(questions, langs);
    let lastError = null;
    for (const model of this.models) {
      try {
        const raw = await callGeminiJson({
          apiKey: this.apiKey, model, timeoutMs: this.timeoutMs, fetchImpl: this.fetch, log: this.log,
          system: SYSTEM, prompt, schema: BLOCK_SCHEMA, temperature: 0.2,
        });
        this.model = model;
        return new Map((raw?.items ?? []).map((it) => [it.ref, it]));
      } catch (err) {
        lastError = err;
        if ((err instanceof AiServiceError && !err.retryable) || err.quotaExhausted) throw err;
        this.log.warn?.(`[translate] ${model} failed (${err.message}); trying next model`);
      }
    }
    throw lastError ?? new AiServiceError('Translation unavailable', true);
  }

  async translate({ questions, from, to, mode = 'full' }) {
    const out = questions.map(() => ({ error: 'not_attempted' }));
    let todo = questions.map((_, i) => i);
    for (let attempt = 0; attempt <= this.retries && todo.length; attempt++) {
      const failed = [];
      for (let i = 0; i < todo.length; i += this.batchSize) {
        const idx = todo.slice(i, i + this.batchSize);
        const got = await this.#request(idx.map((k) => questions[k]), { from, to, mode });
        idx.forEach((k, ref) => {
          const t = got.get(ref);
          const issues = translationIssues(questions[k], t, { from, to, mode });
          if (issues.length) {
            out[k] = { error: issues.join('; ') };
            failed.push(k);
          } else {
            out[k] = { block: cleanBlock(t, questions[k], mode) };
          }
        });
      }
      todo = failed;
    }
    return out;
  }
}

/** Live translator when a Gemini key is configured; null in preview mode. */
export function createQuestionTranslator(aiConfig, bankConfig = {}, opts = {}) {
  if (!aiConfig.geminiApiKey) return null;
  return new GeminiQuestionTranslator(aiConfig, { retries: bankConfig.translationRetries ?? 2, ...opts });
}
