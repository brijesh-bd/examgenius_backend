// Current Affairs learning: Study Notes, Quick Revision, Practice Questions and
// Mock Tests generated ONLY from verified Current Affairs records.
//
// Grounding: the selected verified records are numbered R1…Rn and sent to the
// AI as the only factual source. Every key fact / revision fact / question must
// cite at least one valid R-number; uncited items, items citing unknown records
// and previous-year-question claims are dropped. Too little valid output →
// AI_INCOMPLETE (nothing saved). Source references are appended by the server
// from the records themselves, never written by the AI.
//
// Shared cache (collection ca_content, _id = cache key):
//   key = sha256(schema, prompt, content type, exam family, normalised period,
//         category, topic, search text, language, source fingerprint)
//   fingerprint = sha256 of the matching records' ids + verification times, so
//   a newly verified (or re-verified) record yields a NEW key — old entries are
//   kept (students' saved notes / sessions hold their own copies anyway).
// Claiming generation is atomic: insertOne on the unique _id, or a conditional
// update that takes over only a failed / invalidated / expired-lock entry.
// Never "findOne then insert".
import crypto from 'node:crypto';
import { z } from 'zod';

import { CA_CATEGORIES, parseSelection, publicSelection, selectionQuery } from './currentAffairs.js';
import { GeminiJsonClient } from './geminiClient.js';
import { checkRevision } from './quickRevision.js';
import { validateNoteContent } from './notesGenerator.js';
import { AiServiceError, GenerationError } from './questionGenerator.js';

export const CA_SCHEMA_VERSION = 1;
export const CA_PROMPT_VERSION = 1;
export const CA_TYPES = ['notes', 'revision', 'practice', 'mock'];
/** Records sent to the AI at most (narrow the selection beyond this). */
export const MAX_RECORDS = 40;
/** Fewest verified records that make each type meaningful. */
export const MIN_RECORDS = { notes: 1, revision: 1, practice: 2, mock: 3 };
const LOCK_MS = 4 * 60_000;
const POOL_SIZE = 30;
const PYQ = /\b(previous[- ]year|pyq|asked in (ssc|rrb|ibps|sbi|upsc)|appeared in (the )?(ssc|rrb|ibps|sbi))/i;
const REF = /\bR(\d{1,2})\b/g;
const CA_SUBJECT = { id: 'current_affairs', name: 'Current Affairs' };
const CA_NOTE_SECTIONS = ['explanation', 'definitions', 'keyPoints', 'revision', 'formulas'];

const sha = (x) => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
/** practice and mock share one question pool. */
const poolType = (type) => (type === 'notes' || type === 'revision' ? type : 'questions');

/** Stable fingerprint of a record set (ids + verification time). */
export function fingerprint(records) {
  return sha(records.map((r) => `${r._id}:${new Date(r.verifiedAt ?? r.updatedAt ?? 0).toISOString()}`).sort()).slice(0, 24);
}

export function cacheKey({ type, sel, language, fp }) {
  const parts = {
    schema: CA_SCHEMA_VERSION,
    prompt: CA_PROMPT_VERSION,
    type: poolType(type),
    family: sel.family,
    period: sel.period,
    category: sel.category,
    topic: sel.topic,
    q: sel.q,
    language,
    fp,
  };
  return `ca_${sha(parts).slice(0, 40)}`;
}

/** The records as the AI sees them: R-numbers, dates, sources; nothing else. */
export function sourceBlock(records, language) {
  return records
    .map((r, i) => {
      const hi = language === 'hi' && r.summary?.hi;
      const lines = [
        `[R${i + 1}] ${r.publishedOn} · ${CA_CATEGORIES.find((c) => c.id === r.category)?.en ?? r.category} · ${r.topic}`,
        `Title: ${hi && r.title.hi ? r.title.hi : r.title.en}`,
        `Summary: ${hi ? r.summary.hi : r.summary.en}`,
        ...(r.keyFacts?.length ? [`Key facts: ${r.keyFacts.join(' | ')}`] : []),
        `Sources: ${r.sources.map((s) => `${s.publisher}${s.primary ? ' (primary)' : ''}`).join(', ')}`,
      ];
      return lines.join('\n');
    })
    .join('\n\n');
}

/** Record references cited in a text, as 0-based indexes (only valid ones). */
export function refsIn(text, n) {
  const out = new Set();
  for (const m of String(text ?? '').matchAll(REF)) {
    const i = Number(m[1]) - 1;
    if (i >= 0 && i < n) out.add(i);
  }
  return [...out];
}
const cites = (text, n) => refsIn(text, n).length > 0 && !hasUnknownRef(text, n);
const hasUnknownRef = (text, n) => [...String(text ?? '').matchAll(REF)].some((m) => Number(m[1]) < 1 || Number(m[1]) > n);

/** Server-built source list (never AI-written). */
export function sourceRefs(records, language) {
  return records.map((r, i) => ({
    ref: `R${i + 1}`,
    recordId: r._id,
    publishedOn: r.publishedOn,
    category: r.category,
    topic: r.topic,
    title: language === 'hi' && r.title.hi ? r.title.hi : r.title.en,
    verifiedAt: r.verifiedAt ?? null,
    sources: r.sources.map((s) => ({ url: s.url, publisher: s.publisher, primary: Boolean(s.primary) })),
  }));
}

const RULES = (language) => `STRICT RULES
- The numbered records [R1]…[Rn] below are the ONLY source of time-sensitive facts (names, dates, numbers, places, appointments, awards, results, schemes). Do NOT add any such fact from your own memory.
- You MAY explain general, stable background concepts (what an institution does, what a term means) without a citation.
- Every fact, key point or question taken from a record MUST end with its record number(s) in brackets, e.g. "(R2)" or "(R1, R3)".
- Never claim that something was asked in a previous-year exam (no "PYQ", no "asked in SSC 2024").
- If the records do not support something, leave it out.
- Write in ${language === 'hi' ? 'Hindi (Devanagari script); keep proper nouns and abbreviations as they are' : 'English'}.`;

const NOTES_SCHEMA = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    explanation: { type: 'array', items: { type: 'object', properties: { heading: { type: 'string' }, body: { type: 'string' }, level: { type: 'integer' } }, required: ['heading', 'body'] } },
    keyPoints: { type: 'array', items: { type: 'string' } },
    definitions: { type: 'array', items: { type: 'object', properties: { term: { type: 'string' }, definition: { type: 'string' } }, required: ['term', 'definition'] } },
    tables: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, headers: { type: 'array', items: { type: 'string' } }, rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } } }, required: ['headers', 'rows'] } },
    revision: { type: 'array', items: { type: 'string' } },
  },
  required: ['overview', 'explanation', 'keyPoints', 'revision'],
};

const REVISION_SCHEMA = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    facts: { type: 'array', items: { type: 'string' } },
    timeline: { type: 'array', items: { type: 'object', properties: { when: { type: 'string' }, event: { type: 'string' } }, required: ['when', 'event'] } },
    definitions: { type: 'array', items: { type: 'object', properties: { term: { type: 'string' }, definition: { type: 'string' } }, required: ['term', 'definition'] } },
    tables: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, headers: { type: 'array', items: { type: 'string' } }, rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } } }, required: ['headers', 'rows'] } },
    examPoints: { type: 'array', items: { type: 'string' } },
    lastMinute: { type: 'array', items: { type: 'string' } },
  },
  required: ['overview', 'facts', 'examPoints', 'lastMinute'],
};

const QUESTIONS_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          sourceRefs: { type: 'array', items: { type: 'string' } },
          difficulty: { type: 'string' },
        },
        required: ['question', 'options', 'correctIndex', 'explanation', 'sourceRefs'],
      },
    },
  },
  required: ['questions'],
};

export function buildPrompt(type, { records, language, examName, label }) {
  const head = `Exam: ${examName}\nSelection: ${label}\n\n${RULES(language)}\n\nVERIFIED RECORDS\n${sourceBlock(records, language)}\n\n`;
  if (type === 'notes') {
    return `${head}TASK: exam-oriented Study Notes on these current affairs.
- overview: 3–6 sentences.
- explanation: sections (level 1) in this order where the records allow: "Important developments", "Background concepts", "Institutional and policy context", "Exam relevance". Bodies use "- " bullets; cite records.
- keyPoints: key facts and figures, each citing its record(s).
- definitions: important abbreviations and terms (term + definition).
- tables: comparison tables only when the records support them (cite in cells).
- revision: 5–10 one-line revision points, each citing its record(s).`;
  }
  if (type === 'revision') {
    return `${head}TASK: concise Quick Revision.
- overview: 2–3 sentences (at least 40 characters).
- facts: important facts and figures, one line each, each citing its record(s).
- timeline: important dates from the records (when = the date, event cites the record).
- definitions: definitions / abbreviations.
- tables: short comparisons when the records support them.
- examPoints: at least 2 exam-focused takeaways, each citing its record(s).
- lastMinute: at least 3 one-line last-minute points, each citing its record(s).`;
  }
  return `${head}TASK: ${POOL_SIZE} single-correct multiple-choice questions for exam practice.
- Each question tests a fact from the records; four plausible, distinct options; exactly one correct (correctIndex 0–3).
- explanation: why the answer is right, citing the record(s).
- sourceRefs: the record numbers used, e.g. ["R2"].
- Spread questions across the records; no two questions about the same fact.
- difficulty: easy, medium or hard.`;
}

const DEVANAGARI = /[ऀ-ॿ]/;
const strip = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Validated notes content (existing Study Notes shape) or GenerationError. */
export function checkCaNotes(json, { records, language }) {
  const n = records.length;
  const raw = json && typeof json === 'object' ? json : {};
  const keyPoints = (raw.keyPoints ?? []).map(strip).filter((k) => k && cites(k, n) && !PYQ.test(k));
  const revision = (raw.revision ?? []).map(strip).filter((k) => k && cites(k, n) && !PYQ.test(k));
  const explanation = (raw.explanation ?? []).filter((s) => s?.heading && s?.body && !PYQ.test(s.body) && !hasUnknownRef(s.body, n));
  const content = validateNoteContent(
    {
      overview: raw.overview,
      explanation: explanation.map((s) => ({ ...s, level: 1 })),
      keyPoints,
      quickRevision: revision,
      definitions: (raw.definitions ?? []).filter((d) => !PYQ.test(d?.definition ?? '')),
      tables: raw.tables ?? [],
    },
    // 'formulas' keeps comparison tables (the notes validator files tables there).
    CA_NOTE_SECTIONS,
    // 'standard': no completeness floor — CA notes are only as long as the records support.
    { coverage: 'standard' },
  );
  if (keyPoints.length < Math.min(3, n) || !content.explanation?.length) {
    throw new GenerationError('The generated notes did not cite the verified records well enough. Please try again.');
  }
  if (language === 'hi' && !DEVANAGARI.test(`${content.overview}${keyPoints.join('')}`)) {
    throw new GenerationError('The notes were not written in Hindi. Please try again.');
  }
  return content;
}

/** Validated revision content (existing Quick Revision shape) or GenerationError. */
export function checkCaRevision(json, { records, language }) {
  const n = records.length;
  const raw = json && typeof json === 'object' ? json : {};
  const ok = (s) => s && cites(s, n) && !PYQ.test(s);
  const filtered = {
    overview: raw.overview,
    facts: (raw.facts ?? []).map(strip).filter(ok),
    timeline: (raw.timeline ?? []).filter((t) => t?.when && ok(strip(t.event))),
    definitions: raw.definitions ?? [],
    tables: raw.tables ?? [],
    examPoints: (raw.examPoints ?? []).map(strip).filter(ok),
    lastMinute: (raw.lastMinute ?? []).map(strip).filter(ok),
  };
  // 'general' format floor (3 items): a small set of verified records cannot fill the GA chapter floor (5).
  const { content } = checkRevision(filtered, { kind: 'general', language });
  if (content.facts.length < Math.min(3, n) || !content.examPoints.length) {
    throw new GenerationError('The generated revision did not cite the verified records well enough. Please try again.');
  }
  if (language === 'hi' && !DEVANAGARI.test(`${content.overview}${content.facts.join('')}`)) {
    throw new GenerationError('The revision was not written in Hindi. Please try again.');
  }
  return content;
}

/** Validated question pool or GenerationError. Each question keeps its source record ids. */
export function checkCaQuestions(json, { records, language, minCount = 5 }) {
  const n = records.length;
  const seen = new Set();
  const out = [];
  for (const q of json?.questions ?? []) {
    const question = strip(q?.question);
    const options = (q?.options ?? []).map(strip);
    const refs = [...new Set((q?.sourceRefs ?? []).flatMap((r) => refsIn(r, n)).concat(refsIn(q?.explanation, n)))];
    const key = question.toLowerCase();
    if (!question || seen.has(key)) continue;
    if (options.length !== 4 || options.some((o) => !o) || new Set(options.map((o) => o.toLowerCase())).size !== 4) continue;
    if (!Number.isInteger(q?.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) continue;
    if (!strip(q?.explanation) || !refs.length || PYQ.test(question) || PYQ.test(q.explanation)) continue;
    if (language === 'hi' && !DEVANAGARI.test(question)) continue;
    seen.add(key);
    out.push({
      question,
      options,
      correctIndex: q.correctIndex,
      explanation: strip(q.explanation),
      difficulty: ['easy', 'medium', 'hard'].includes(q?.difficulty) ? q.difficulty : 'medium',
      sourceRecordIds: refs.map((i) => records[i]._id),
    });
  }
  if (out.length < minCount) throw new GenerationError('Not enough valid questions could be built from the verified records. Please try again.');
  return out;
}

/** Gemini-backed generator with the configured models, fallback and bounded retries. */
export function createCaGenerator(aiConfig, { fetchImpl = fetch, log = console } = {}) {
  if (!aiConfig.geminiApiKey) {
    return {
      async generate() {
        throw new AiServiceError('Current Affairs learning is not available: the server has no AI key configured.', false);
      },
    };
  }
  const models = [...new Set([...(aiConfig.notesModels ?? []), ...(aiConfig.geminiModels ?? [])])];
  const client = new GeminiJsonClient({ apiKey: aiConfig.geminiApiKey, timeoutMs: Math.max(aiConfig.timeoutMs ?? 0, 180_000), fetchImpl, log });
  return {
    async generate(type, ctx) {
      const schema = type === 'notes' ? NOTES_SCHEMA : type === 'revision' ? REVISION_SCHEMA : QUESTIONS_SCHEMA;
      const check = type === 'notes' ? checkCaNotes : type === 'revision' ? checkCaRevision : checkCaQuestions;
      // Per model: one jittered retry for brief errors (GeminiJsonClient); then the next
      // configured model; when ALL are overloaded, two more rounds with growing waits.
      const { json, model, usage, fallbackFrom } = await client.generate({
        models,
        overloadWaitsMs: (aiConfig.caOverloadWaitsMs ?? [4000, 10000]).map((ms) => ms + Math.floor(Math.random() * 1000)),
        label: `ca-${type}`,
        systemPrompt: 'You write exam-preparation material for Indian government exams strictly from the verified records you are given.',
        prompt: buildPrompt(type, ctx),
        schema,
        temperature: 0.2,
        maxOutputTokens: 32_768,
        validate: (raw) => check(raw, ctx),
      });
      return { content: json, model, usage, fallbackFrom };
    },
  };
}

/** Shared generated content + admin audit log. */
export class CaContentStore {
  constructor({ caContent, caContentAudit }, { lockMs = LOCK_MS } = {}) {
    this.col = caContent;
    this.audit = caContentAudit;
    this.lockMs = lockMs;
  }

  ready(key) {
    return this.col.findOne({ _id: key, status: 'ready' });
  }

  /**
   * Atomic claim. → { owner } (this caller generates), { doc } (ready), or
   * { busy: true } (someone else holds a live lock).
   */
  async claim(key, meta) {
    const owner = crypto.randomUUID();
    const now = new Date();
    const lockUntil = new Date(now.getTime() + this.lockMs);
    try {
      await this.col.insertOne({ _id: key, ...meta, status: 'generating', owner, lockUntil, createdAt: now, updatedAt: now });
      return { owner };
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
    const taken = await this.col.findOneAndUpdate(
      { _id: key, $or: [{ status: { $in: ['failed', 'invalidated'] } }, { status: 'generating', lockUntil: { $lt: now } }] },
      { $set: { status: 'generating', owner, lockUntil, updatedAt: now }, $unset: { error: '' } },
      { returnDocument: 'after' },
    );
    if (taken) return { owner };
    const doc = await this.col.findOne({ _id: key });
    if (doc?.status === 'ready') return { doc };
    return { busy: true };
  }

  /** Saves validated content only while this owner still holds the lock. */
  async complete(key, owner, fields) {
    const r = await this.col.findOneAndUpdate(
      { _id: key, owner, status: 'generating' },
      { $set: { ...fields, status: 'ready', readyAt: new Date(), updatedAt: new Date() }, $unset: { owner: '', lockUntil: '' } },
      { returnDocument: 'after' },
    );
    return r;
  }

  async fail(key, owner, code) {
    await this.col.updateOne(
      { _id: key, owner, status: 'generating' },
      { $set: { status: 'failed', error: code, updatedAt: new Date() }, $unset: { owner: '', lockUntil: '' } },
    );
  }

  async invalidate(key, { adminId, reason }) {
    const r = await this.col.findOneAndUpdate(
      { _id: key, status: { $ne: 'invalidated' } },
      { $set: { status: 'invalidated', invalidatedBy: adminId, invalidatedAt: new Date(), invalidReason: reason, updatedAt: new Date() }, $unset: { owner: '', lockUntil: '' } },
      { returnDocument: 'after' },
    );
    await this.audit.insertOne({ _id: crypto.randomUUID(), action: 'invalidate', key, adminId, reason, found: Boolean(r), at: new Date() });
    return r;
  }

  list({ status, type, limit = 50 }) {
    const q = {};
    if (status) q.status = status;
    if (type) q.type = poolType(type);
    return this.col.find(q, { projection: { content: 0 } }).sort({ updatedAt: -1 }).limit(limit).toArray();
  }
}

const Lang = z.enum(['en', 'hi']);
const GenerateBody = z.object({
  examId: z.string().max(60),
  language: Lang.default('en'),
  // Practice/mock only (plan limits apply).
  count: z.number().int().min(5).max(100).optional(),
  requestKey: z.string().min(8).max(100).optional(),
  selection: z.record(z.string(), z.unknown()).default({}),
});

const labelOf = (sel) => {
  const p = sel.period;
  const per = p.kind === 'month'
    ? `${p.year}-${String(p.month).padStart(2, '0')}${p.week ? ` week ${p.week}` : ''}`
    : p.kind === 'months'
      ? p.months.join(', ')
      : p.kind === 'range'
        ? `${p.from} to ${p.to}`
        : 'latest six months';
  const cat = sel.category ? CA_CATEGORIES.find((c) => c.id === sel.category)?.en : 'All categories';
  return [`Current Affairs ${per}`, cat, sel.topic, sel.q ? `"${sel.q}"` : null].filter(Boolean).join(' · ');
};

export function registerCaLearningRoutes(api, deps) {
  const {
    requireAuth, httpError, isAdmin, findExam, records: recordStore, content, generator, notes, notesQuota,
    practice, library, subscription, seenBy, toPublicNote, toPublicSession, aiErrorInfo,
    now = () => new Date(), waitMs = 20_000, pollMs = 500, log = console, config = {},
  } = deps;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const selectionOf = (input) => {
    try {
      return parseSelection(input);
    } catch (err) {
      if (err.code) throw httpError(400, err.message, err.code);
      throw err;
    }
  };

  /** Selection + exam + verified records, with the insufficient / too-large checks. */
  async function resolve(type, body) {
    const exam = findExam(body.examId);
    if (!exam) throw httpError(404, 'Unknown exam', 'UNKNOWN_EXAM');
    const sel = selectionOf({ ...body.selection, examId: exam.id });
    if (sel.period.kind === 'window') throw httpError(400, 'Choose a month, weeks, several months or a date range first.', 'PERIOD_REQUIRED');
    const query = selectionQuery(sel, now());
    const total = await recordStore.count(query);
    if (total === 0) throw httpError(404, 'There are no verified current affairs for this selection.', 'CA_NO_RECORDS');
    if (total < MIN_RECORDS[type]) {
      throw Object.assign(httpError(422, 'Not enough verified current affairs for this. Choose a wider period or another category.', 'CA_INSUFFICIENT_RECORDS'), { details: { available: total, needed: MIN_RECORDS[type] } });
    }
    if (total > MAX_RECORDS) {
      throw Object.assign(httpError(422, `This selection has ${total} records. Narrow it to ${MAX_RECORDS} or fewer (a week, a category or a topic).`, 'CA_SELECTION_TOO_LARGE'), { details: { available: total, max: MAX_RECORDS } });
    }
    const records = await recordStore.records(query, MAX_RECORDS);
    return { exam, sel, records, fp: fingerprint(records), label: labelOf(sel) };
  }

  /** Shared content for (type, selection, language): cache → wait → generate. */
  async function sharedContent(type, ctx, language) {
    const key = cacheKey({ type, sel: ctx.sel, language, fp: ctx.fp });
    const hit = await content.ready(key);
    if (hit) return { doc: hit, source: 'cache', key };
    const deadline = Date.now() + waitMs;
    for (;;) {
      const c = await content.claim(key, {
        type: poolType(type),
        family: ctx.sel.family,
        selection: publicSelection(ctx.sel, now()),
        language,
        fingerprint: ctx.fp,
        recordIds: ctx.records.map((r) => r._id),
        schemaVersion: CA_SCHEMA_VERSION,
        promptVersion: CA_PROMPT_VERSION,
      });
      if (c.doc) return { doc: c.doc, source: 'cache', key };
      if (c.owner) return { owner: c.owner, key };
      if (Date.now() > deadline) throw httpError(202, 'This content is being prepared. Please try again in a minute.', 'CA_GENERATING');
      await sleep(pollMs);
      const late = await content.ready(key);
      if (late) return { doc: late, source: 'cache', key };
    }
  }

  async function generateShared(type, ctx, language, userId) {
    const got = await sharedContent(type, ctx, language);
    if (got.doc) return got;
    const started = Date.now();
    try {
      await notesQuota?.check(userId);
      const r = await generator.generate(poolType(type) === 'questions' ? 'questions' : type, {
        records: ctx.records,
        language,
        examName: ctx.exam.name,
        label: ctx.label,
      });
      const doc = await content.complete(got.key, got.owner, {
        content: r.content,
        sources: sourceRefs(ctx.records, language),
        model: r.model,
        label: ctx.label,
      });
      if (!doc) throw httpError(409, 'This content changed while it was being prepared. Please try again.', 'CA_CONFLICT');
      await notesQuota?.record(userId, { topicId: `ca:${got.key}`, model: r.model });
      log.log?.(`[ca-learn] ${type} key=${got.key.slice(0, 12)} source=ai model=${r.model}${r.fallbackFrom ? ` (fallback from ${r.fallbackFrom})` : ''} ms=${Date.now() - started} tokens in=${r.usage?.promptTokenCount ?? '-'} out=${r.usage?.candidatesTokenCount ?? '-'}`);
      return { doc, source: 'ai', key: got.key };
    } catch (err) {
      const code = aiErrorInfo(err)?.body?.code ?? err.code ?? 'SERVER_ERROR';
      await content.fail(got.key, got.owner, code);
      log.log?.(`[ca-learn] ${type} key=${got.key.slice(0, 12)} failed after ${Date.now() - started}ms: ${code}`);
      throw err;
    }
  }

  const sendError = (res, err) => {
    const ai = aiErrorInfo(err);
    if (ai) return res.status(ai.status).json(ai.body);
    throw err;
  };

  // ── Study Notes: shared content → the student's own note (Library, bookmark, progress stay private) ──
  api.post('/current-affairs/learn/notes', requireAuth, async (req, res) => {
    const body = GenerateBody.parse(req.body);
    const ctx = await resolve('notes', body);
    try {
      const got = await generateShared('notes', ctx, body.language, req.user._id);
      const own = await notes.findByCacheKey(req.user._id, got.key, ctx.exam.id);
      if (own) return res.json({ source: 'saved', note: toPublicNote(own), sources: got.doc.sources });
      const c = got.doc.content;
      // Source references: appended by the server from the verified records.
      const refs = got.doc.sources.map((s) => `- **${s.ref}** ${s.publishedOn} · ${s.title} — ${s.sources.map((x) => `${x.publisher}: ${x.url}`).join('; ')}`).join('\n');
      const heading = body.language === 'hi' ? 'स्रोत संदर्भ' : 'Source references';
      const { note } = await notes.create({
        userId: req.user._id,
        requestKey: body.requestKey ?? null,
        exam: ctx.exam,
        subject: CA_SUBJECT,
        topic: { id: `ca:${got.key}`, name: got.doc.label },
        language: body.language,
        level: 'exam',
        sections: CA_NOTE_SECTIONS,
        content: { ...c, explanation: [...(c.explanation ?? []), { heading, body: refs, level: 1 }] },
        model: got.doc.model ?? null,
        extra: { coverage: 'complete', cacheKey: got.key, currentAffairs: { selection: got.doc.selection, recordIds: got.doc.recordIds, fingerprint: got.doc.fingerprint } },
      });
      res.status(201).json({ source: got.source, note: toPublicNote(note), sources: got.doc.sources });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ── Quick Revision: shared content returned in the Quick Revision copy shape ──
  api.post('/current-affairs/learn/revision', requireAuth, async (req, res) => {
    const body = GenerateBody.parse(req.body);
    const ctx = await resolve('revision', body);
    try {
      const got = await generateShared('revision', ctx, body.language, req.user._id);
      res.json({
        source: got.source,
        sources: got.doc.sources,
        copy: {
          id: got.key,
          examId: ctx.exam.id,
          itemId: `ca:${got.key}`,
          subjectName: CA_SUBJECT.name,
          chapter: got.doc.label,
          kind: 'general_awareness',
          language: body.language,
          version: 1,
          status: 'published',
          updatedAt: new Date(got.doc.readyAt ?? got.doc.updatedAt).toISOString(),
          content: got.doc.content,
        },
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ── Practice and Mock Test: a new session from the shared question pool ──
  const startSet = (type) => async (req, res) => {
    const body = GenerateBody.parse(req.body);
    const ctx = await resolve(type, body);
    const count = body.count ?? (type === 'mock' ? 20 : 10);
    // Same requestKey (double tap, retry) → the same set, no second quota use.
    if (body.requestKey) {
      const prev = await library.findByRequestKey(req.user._id, body.requestKey);
      if (prev) {
        const s = await practice.findSession(req.user._id, prev.sessionId);
        if (s) return res.status(201).json({ source: 'saved', session: toPublicSession(s) });
      }
    }
    const reservation = type === 'mock'
      ? await subscription.reserveMock(req.user)
      : await subscription.reserveGeneration(req.user, { count, source: 'bank' });
    const release = () => (type === 'mock' ? subscription.releaseMock(reservation) : subscription.release(reservation));
    try {
      const got = await generateShared(type, ctx, body.language, req.user._id);
      // No repeats: questions this student already had (any earlier session) are skipped.
      const seen = new Set(await seenBy(req.user._id));
      const pool = got.doc.content.map((q, i) => ({ ...q, bankId: `${got.key}:${i}` }));
      const fresh = pool.filter((q) => !seen.has(q.bankId));
      if (fresh.length < Math.min(count, 5)) {
        throw Object.assign(httpError(409, 'You have already practised every question for this selection. Choose another period or category.', 'CA_NO_NEW_QUESTIONS'), { details: { available: fresh.length } });
      }
      const picked = fresh.slice(0, count);
      const correctMark = config.practice?.correctMark ?? 1;
      const negativeMark = config.practice?.negativeMark ?? 0.25;
      const questions = picked.map((q) => ({
        id: crypto.randomUUID(),
        bankId: q.bankId,
        topicId: 'current_affairs',
        topicName: got.doc.label,
        subjectId: CA_SUBJECT.id,
        subjectName: CA_SUBJECT.name,
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        difficulty: q.difficulty,
        sourceRecordIds: q.sourceRecordIds,
        ...(type === 'mock' ? { marks: correctMark, negative: negativeMark } : {}),
      }));
      const mock = type === 'mock'
        ? {
            kind: 'custom',
            difficulty: 'mixed',
            sections: [{ name: CA_SUBJECT.name, subjectId: CA_SUBJECT.id, questions: questions.length, minutes: null }],
            totalMarks: questions.length * correctMark,
            marking: [{ marks: correctMark, negative: negativeMark }],
          }
        : null;
      const timeLimitSeconds = questions.length * (config.practice?.secondsPerQuestion ?? 60);
      const setId = crypto.randomUUID();
      const session = await practice.createSession({
        setId, userId: req.user._id, exam: ctx.exam, subjects: [CA_SUBJECT.name], topics: [got.doc.label], difficulty: 'mixed',
        requestedCount: questions.length, isPreview: false, questionSource: got.source === 'ai' ? 'ai' : 'bank',
        questions, timeLimitSeconds, mock,
      });
      await library.createSet({
        id: setId, userId: req.user._id, requestKey: body.requestKey ?? null, exam: ctx.exam,
        subjects: [CA_SUBJECT], topics: [{ id: 'current_affairs', name: got.doc.label, subjectId: CA_SUBJECT.id }],
        difficulty: 'mixed', language: body.language, questions: session.questions, sessionId: session._id,
        source: got.source === 'ai' ? { bank: 0, ai: questions.length } : { bank: questions.length, ai: 0 }, mock, timeLimitSeconds,
      });
      res.status(201).json({ source: got.source, session: toPublicSession(session), sources: got.doc.sources });
    } catch (err) {
      await release();
      sendError(res, err);
    }
  };
  api.post('/current-affairs/learn/practice', requireAuth, startSet('practice'));
  api.post('/current-affairs/learn/mock', requireAuth, startSet('mock'));

  // ── Status: is content for this selection ready, being prepared, or missing? ──
  api.get('/current-affairs/learn/status', requireAuth, async (req, res) => {
    const type = z.enum(CA_TYPES).parse(req.query.type);
    const language = Lang.default('en').parse(req.query.language);
    const exam = findExam(String(req.query.examId ?? ''));
    if (!exam) throw httpError(404, 'Unknown exam', 'UNKNOWN_EXAM');
    const { type: _t, language: _l, ...rest } = req.query;
    const sel = selectionOf({ ...rest, examId: exam.id });
    const query = selectionQuery(sel, now());
    const total = await recordStore.count(query);
    if (!total || total > MAX_RECORDS || sel.period.kind === 'window') return res.json({ state: 'unavailable', total });
    const records = await recordStore.records(query, MAX_RECORDS);
    const key = cacheKey({ type, sel, language, fp: fingerprint(records) });
    const doc = await content.col.findOne({ _id: key }, { projection: { status: 1, lockUntil: 1 } });
    const state = !doc ? 'none' : doc.status === 'generating' && doc.lockUntil < now() ? 'none' : doc.status;
    res.json({ state, total });
  });

  // ── Admin: list, invalidate and regenerate shared content (audited) ──
  const adminOnly = (req) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'FORBIDDEN');
  };
  api.get('/admin/current-affairs/content', requireAuth, async (req, res) => {
    adminOnly(req);
    const q = z.object({ status: z.enum(['generating', 'ready', 'failed', 'invalidated']).optional(), type: z.enum(CA_TYPES).optional() }).parse(req.query);
    res.json({ items: await content.list(q) });
  });
  api.post('/admin/current-affairs/content/:key/invalidate', requireAuth, async (req, res) => {
    adminOnly(req);
    const b = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const doc = await content.invalidate(req.params.key, { adminId: req.user._id, reason: b.reason });
    if (!doc) throw httpError(404, 'Content not found or already invalidated', 'NOT_FOUND');
    // The next student request regenerates it (claim takes over invalidated entries).
    res.json({ key: doc._id, status: doc.status });
  });
}
