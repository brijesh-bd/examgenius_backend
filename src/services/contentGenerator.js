import crypto from 'node:crypto';

import { examsSharing } from './syllabusTree.js';
import { findExam, getSyllabus } from './examService.js';
import { subjectSuperseded, syllabusFor } from '../data/syllabusTrees/index.js';
import { GeminiJsonClient, isLiteModel } from './geminiClient.js';
import { isDailyQuota } from './aiLog.js';
import { createQuestionGenerator, checkAnswerConsistency } from './questionGenerator.js';
import { createQuestionTranslator } from './questionTranslator.js';
import { createBilingualGenerator, languagePolicy } from './bilingualGeneration.js';
import { closeEnough, computeExpected } from './answerCheck.js';
import { hasLang, langsOf } from './questionBank.js';
import {
  DIAGRAM_SCHEMA, MARKDOWN_SCHEMA, NOTES_SYSTEM, REVISION_SYSTEM,
  buildDiagramPrompt, buildNotesPrompt, buildRevisionPrompt, diagramState, finishNotes, looksHindi,
} from './contentMarkdown.js';

/**
 * Admin content generator — ONE service for the admin API (contentRoutes.js)
 * and the CLI (scripts/generate.js).
 *
 *   unit   = a row of the student exam page (see contentUnits): a syllabus-tree
 *            leaf (notes, questions), a chapter's practice topic (revision), or a
 *            flat syllabus topic for subjects without a tree (every type)
 *   item   = unit × type × lang ('notes' | 'revision'); questions are ONE item
 *            per unit (bilingual records: lang = requested langs joined, e.g. "hi,en")
 *
 * Storage: topic_content (notes / revision, `<type>:<nodeId>:<lang>`, draft →
 * published), questionBank (status 'pending', origin 'content_generator' →
 * 'approved' on publish), content_jobs (items[] with status / attempts / lease),
 * ai_usage_daily (IST day: calls, tokens, estimated cost; kept forever).
 *
 * Nothing is ever auto-published. Lite-model output is flagged `lite: true`.
 *
 * Diagrams: every note needs a valid one. A missing / broken diagram is asked
 * for again on its own (DIAGRAM_TRIES); a note that still has none is kept as a
 * draft flagged "diagram missing" and cannot be published. fixDiagrams() adds or
 * repairs just the diagram of existing notes. On a published note the new text
 * waits in `proposal` until an admin publishes it; students keep the old copy.
 */

export const CONTENT_TYPES = ['notes', 'revision', 'questions'];
export const CONTENT_LANGS = ['en', 'hi'];
export const JOB_STATUSES = ['queued', 'running', 'paused_quota', 'paused', 'cancelled', 'done', 'partial', 'failed'];
const ACTIVE_JOB = ['queued', 'running'];
const TERMINAL_ITEM = ['done', 'failed', 'skipped'];

const IST_MS = 5.5 * 3600_000;
/** YYYY-MM-DD of the IST day. */
export const istDay = (d = new Date()) => new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);
/** Next IST midnight after [d] (when daily Gemini quotas reset for us). */
export function nextIstMidnight(d = new Date()) {
  const ist = new Date(d.getTime() + IST_MS);
  ist.setUTCHours(24, 0, 0, 0);
  return new Date(ist.getTime() - IST_MS);
}

/** Config with defaults (config.content, env CONTENT_*). */
export function contentConfig(cfg = {}) {
  return {
    concurrency: Math.max(1, Math.min(cfg.concurrency ?? 2, 4)),
    priceInPerM: cfg.priceInPerM ?? 0.3,
    priceOutPerM: cfg.priceOutPerM ?? 2.5,
    secondsPerCall: cfg.secondsPerCall ?? 25,
    questionBatch: cfg.questionBatch ?? 10,
    maxAttempts: cfg.maxAttempts ?? 3,
    rateLimitWaitMs: cfg.rateLimitWaitMs ?? 30_000,
    leaseMs: cfg.leaseMs ?? 10 * 60_000,
    // Rough token sizes per call, for the estimate only.
    tokens: {
      notes: { in: 1500, out: 3500 },
      diagram: { in: 600, out: 300 },
      revision: { in: 900, out: 900 },
      questionBatch: { in: 2500, out: 14_000 },
      translateBatch: { in: 9000, out: 9000 },
      ...(cfg.tokens ?? {}),
    },
  };
}

const MATHS_RE = /quant|math|arith|reason|aptitude|numerical/i;

/**
 * Maths / reasoning check for a generated question: the last number of the
 * explanation must be the correct option's value (numeric options), the
 * generator's own consistency checks must pass, and where the question is a
 * simple stated sum (percentage, average, interest, LCM/HCF, BODMAS) our own
 * calculation must agree. Returns problems (empty = keep).
 */
export function numberCheck(q) {
  const problems = [...checkAnswerConsistency(q, { requireFinal: false })];
  const nums = (s) => (String(s ?? '').replace(/(\d),(?=\d)/g, '$1').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const values = (q.options ?? []).map((o) => {
    const n = nums(o);
    return n.length === 1 ? n[0] : null;
  });
  const correct = values[q.correctIndex];
  if (values.every((v) => v != null) && correct != null) {
    const last = nums(q.explanation).at(-1);
    if (last == null) problems.push('explanation has no final number');
    else if (!closeEnough(correct, last)) problems.push('explanation final number differs from the correct option');
  }
  const expected = computeExpected(q.question);
  if (expected != null && (correct == null || !closeEnough(expected, correct))) problems.push('server calculation disagrees');
  return [...new Set(problems)];
}

/// ── Units ───────────────────────────────────────────────────────────────────
//
// Units are exactly the rows of the STUDENT exam page (exam-genius-web
// exam-home-logic `unitsOf`, fed by GET /syllabus/:examId/:subjectId/tree):
//
//   subject WITH a syllabus tree (syllabusFor; learn scope: superseded
//   chapters and retired nodes left out, as tree.tree() does):
//     notes / questions → final-level leaves of every chapter (a leaf chapter
//                         is its own unit), ids like rm.number_system.types.classification.natural
//     revision          → one per chapter, stored under the chapter's practice
//                         topic (= /me/topic-status chapterOf, what the
//                         revision tab opens), e.g. quant.number_system
//   subject WITHOUT a tree: the exam's syllabus topics (scope 'topic'), e.g.
//                         general_awareness.history, for every type.

/** Subjects of the exam shown to students (superseded subjects left out). */
function examSubjectsOf(exam, subjectId) {
  const all = (getSyllabus(exam.id)?.subjects ?? []).filter((s) => !subjectSuperseded(exam.id, s.id));
  if (!subjectId) return all;
  const s = all.find((x) => x.id === subjectId);
  if (!s) throw Object.assign(new Error(`Unknown subject ${subjectId}`), { code: 'UNKNOWN_SUBJECT', status: 404 });
  return [s];
}

/**
 * Student-facing structure: [{ id, name, tree|null, chapters:[{ node (tree.tree()
 * node), topicId, topicName }], topics }] — the same nodes the exam page lists.
 */
export function studentSubjects(examId, { subjectId = null } = {}) {
  const exam = findExam(examId);
  if (!exam || !getSyllabus(examId)) throw Object.assign(new Error(`Unknown exam ${examId}`), { code: 'UNKNOWN_EXAM', status: 404 });
  return {
    exam,
    subjects: examSubjectsOf(exam, subjectId).map((s) => {
      const tree = syllabusFor(exam.id, s.id);
      const chapters = tree
        ? tree.tree(exam.id).map((node) => {
          const t = tree.practiceTopic(exam.id, node.nodeId);
          return { node, topicId: t.id, topicName: t.name };
        })
        : [];
      return { id: s.id, name: s.name, tree, chapters, topics: s.topics };
    }),
  };
}

/** Exams whose tree shows this node under the same practice topic (shared content). */
function sharingExams(tree, examId, nodeId, chapterId, topicId) {
  return [...new Set([examId, ...tree.examIds().filter((e) => {
    try {
      return tree.isApplicable(e, nodeId) && tree.practiceTopic(e, chapterId).id === topicId;
    } catch {
      return false;
    }
  })])];
}

/**
 * { exam, leaves, chapters } units for the request. leaves: notes + questions;
 * chapters: revision. Selection by any id the admin / CLI sees: subject,
 * chapter, any tree node, practice topic, flat topic. Unknown ids → UNKNOWN_NODE.
 */
export function contentUnits(examId, { subjectId = null, nodeIds = [] } = {}) {
  const { exam, subjects } = studentSubjects(examId, { subjectId });
  const leaves = [];
  const chapters = [];
  for (const s of subjects) {
    const base = { subjectId: s.id, subjectName: s.name, examId, examNames: [exam.name] };
    if (!s.tree) {
      for (const t of s.topics) {
        const u = {
          ...base, nodeId: t.id, name: t.name, scope: 'topic', topicId: t.id, topicName: t.name, chapterId: t.id,
          examIds: [...new Set([examId, ...examsSharing(t.id)])], path: [s.name, t.name], pathIds: [t.id],
          patterns: [], difficulty: 'mixed', match: [s.id, t.id],
        };
        leaves.push(u);
        chapters.push(u);
      }
      continue;
    }
    const tree = s.tree;
    const difficulty = tree.difficulty(exam.id);
    for (const ch of s.chapters) {
      const chapterId = ch.node.nodeId;
      const leafIds = tree.leafIds(exam.id, chapterId);
      for (const id of leafIds) {
        const path = tree.pathOf(id);
        const n = path.at(-1);
        leaves.push({
          ...base, nodeId: id, name: n.titleEn, scope: 'node', topicId: ch.topicId, topicName: ch.topicName, chapterId,
          examIds: sharingExams(tree, exam.id, id, chapterId, ch.topicId),
          path: [s.name, ...path.map((p) => p.titleEn)], pathIds: path.map((p) => p.nodeId),
          patterns: n.patterns ?? [], difficulty,
          match: [s.id, ch.topicId, ...path.map((p) => p.nodeId)],
        });
      }
      const existing = chapters.find((c) => c.nodeId === ch.topicId);
      if (existing) {
        existing.leafIds.push(...leafIds);
        existing.match.push(chapterId, ...leafIds);
      } else {
        chapters.push({
          ...base, nodeId: ch.topicId, name: ch.node.titleEn, scope: 'chapter', topicId: ch.topicId, topicName: ch.topicName, chapterId,
          examIds: sharingExams(tree, exam.id, chapterId, chapterId, ch.topicId),
          path: [s.name, ch.node.titleEn], pathIds: [chapterId], patterns: [], difficulty, leafIds: [...leafIds],
          match: [s.id, ch.topicId, chapterId, ...leafIds],
        });
      }
    }
  }
  const wanted = [...new Set(nodeIds.filter(Boolean))];
  if (!wanted.length) return { exam, leaves, chapters };
  const known = new Set([...leaves, ...chapters].flatMap((u) => u.match));
  const unknown = wanted.filter((id) => !known.has(id));
  if (unknown.length) throw Object.assign(new Error(`Not in the ${exam.name} syllabus: ${unknown.slice(0, 5).join(', ')}`), { code: 'UNKNOWN_NODE', status: 400, unknown });
  const pick = (list) => list.filter((u) => u.match.some((id) => wanted.includes(id)));
  return { exam, leaves: pick(leaves), chapters: pick(chapters) };
}

/** Leaf units (notes / questions). */
export function resolveUnits(examId, opts = {}) {
  return contentUnits(examId, opts).leaves;
}

/** One unit by its stored id (leaf, flat topic, or the revision chapter topic). */
function unitById(examId, nodeId, type) {
  const { leaves, chapters } = contentUnits(examId, { nodeIds: [nodeId] });
  const u = (type === 'revision' ? chapters : leaves).find((x) => x.nodeId === nodeId);
  if (!u) throw Object.assign(new Error(`${nodeId} is not a ${type} unit of ${examId}`), { code: 'UNKNOWN_NODE', permanent: true });
  return u;
}

export const contentId = (type, nodeId, lang) => `${type}:${nodeId}:${lang}`;

// ── Usage ───────────────────────────────────────────────────────────────────

/** fetch wrapper that counts every Gemini call and its tokens into ai_usage_daily. */
export function meteredFetch(usage, fetchImpl = fetch) {
  return async (url, opts) => {
    const res = await fetchImpl(url, opts);
    let tokens = null;
    try {
      if (res.ok) tokens = (await res.clone().json())?.usageMetadata ?? null;
    } catch {
      tokens = null;
    }
    await usage.record({
      calls: 1,
      inputTokens: tokens?.promptTokenCount ?? 0,
      outputTokens: (tokens?.candidatesTokenCount ?? 0) + (tokens?.thoughtsTokenCount ?? 0),
    }).catch(() => {});
    return res;
  };
}

export class UsageMeter {
  constructor(col, cfg = contentConfig()) {
    this.col = col;
    this.cfg = cfg;
  }

  cost(inputTokens, outputTokens) {
    return (inputTokens * this.cfg.priceInPerM + outputTokens * this.cfg.priceOutPerM) / 1e6;
  }

  async record({ calls = 0, inputTokens = 0, outputTokens = 0 }, now = new Date()) {
    if (!this.col) return;
    await this.col.updateOne(
      { _id: istDay(now) },
      { $inc: { calls, inputTokens, outputTokens, estCostUsd: this.cost(inputTokens, outputTokens) }, $set: { updatedAt: now } },
      { upsert: true },
    );
  }

  async summary(now = new Date()) {
    const days = Array.from({ length: 7 }, (_, i) => istDay(new Date(now.getTime() - i * 86_400_000)));
    const rows = this.col ? await this.col.find({ _id: { $in: days } }).toArray() : [];
    const by = new Map(rows.map((r) => [r._id, r]));
    const t = by.get(days[0]) ?? {};
    return {
      today: { calls: t.calls ?? 0, inputTokens: t.inputTokens ?? 0, outputTokens: t.outputTokens ?? 0, estCostUsd: round4(t.estCostUsd ?? 0) },
      last7: days.reverse().map((d) => ({ date: d, calls: by.get(d)?.calls ?? 0, estCostUsd: round4(by.get(d)?.estCostUsd ?? 0) })),
    };
  }
}
const round4 = (n) => Math.round(n * 10_000) / 10_000;

// ── AI (live) ───────────────────────────────────────────────────────────────

/**
 * Live AI for content: notes / revision through GeminiJsonClient (model
 * fallback, per-model daily quota), questions through the existing bilingual
 * generator. Every call is metered (calls + tokens) through `usage`.
 * Returns null without a Gemini key (jobs then fail with AI_NOT_CONFIGURED).
 */
export function createContentAi(aiConfig, bankConfig, { usage, log = console, fetchImpl = fetch } = {}) {
  if (!aiConfig?.geminiApiKey) return null;
  const f = usage ? meteredFetch(usage, fetchImpl) : fetchImpl;
  const client = new GeminiJsonClient({ apiKey: aiConfig.geminiApiKey, timeoutMs: Math.max(aiConfig.timeoutMs ?? 0, 180_000), fetchImpl: f, log });
  const textModels = [...new Set([...(aiConfig.notesModels ?? []), ...(aiConfig.geminiModels ?? [])])];
  const base = createQuestionGenerator({ ...aiConfig, fallbackToSamples: false }, { fetchImpl: f, log });
  const translator = createQuestionTranslator(aiConfig, bankConfig ?? {}, { fetchImpl: f });
  const questionGenerator = translator
    ? createBilingualGenerator({ generator: base, translator, fixedLangOf: languagePolicy(bankConfig ?? {}), log })
    : base;
  const markdownCall = async (label, systemPrompt, prompt, maxOutputTokens) => {
    const r = await client.generate({
      models: textModels, label, systemPrompt, prompt, schema: MARKDOWN_SCHEMA, temperature: 0.4, maxOutputTokens,
      overloadWaitsMs: [5000, 12_000],
      validate: (j) => {
        if (!String(j?.markdown ?? '').trim()) throw Object.assign(new Error('empty markdown'), { code: 'AI_EMPTY', transient: true });
        return j;
      },
    });
    return { title: String(r.json.title ?? '').trim(), markdown: String(r.json.markdown).trim(), model: r.model };
  };
  return {
    notes: (unit, lang) => markdownCall('content-notes', NOTES_SYSTEM, buildNotesPrompt(unit, lang), 16_384),
    revision: (unit, lang) => markdownCall('content-revision', REVISION_SYSTEM, buildRevisionPrompt(unit, lang), 8192),
    async diagram(unit, lang, problems, markdown) {
      const r = await client.generate({
        models: textModels, label: 'content-diagram', systemPrompt: NOTES_SYSTEM, prompt: buildDiagramPrompt(unit, lang, problems, markdown),
        schema: DIAGRAM_SCHEMA, temperature: 0.2, maxOutputTokens: 2048,
      });
      return String(r.json?.mermaid ?? '');
    },
    async questions({ exam, topics, difficulty, count }) {
      return questionGenerator.generate({ exam, stage: null, topics, difficulty, count, language: 'en' });
    },
  };
}

// ── Service ─────────────────────────────────────────────────────────────────

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

export class ContentGenerator {
  /**
   * @param db collections map (connectDb) — topicContent, contentJobs, aiUsageDaily, questionBank
   * @param bank QuestionBank (insert path for questions)
   * @param ai createContentAi(...) result, or a fake in tests; null = AI not configured
   */
  constructor({ db, bank, ai = null, config = {}, log = console, now = () => new Date(), sleep = sleepMs }) {
    this.db = db;
    this.bank = bank;
    this.ai = ai;
    this.cfg = contentConfig(config);
    this.log = log;
    this.now = now;
    this.sleep = sleep;
    this.usage = new UsageMeter(db.aiUsageDaily, this.cfg);
    this.busy = false;
  }

  // ── Status / plan ─────────────────────────────────────────────────────────

  /**
   * Per-unit status keyed by the unit's stored id:
   * { notes:{en,hi}, revision:{en,hi}, questions:{approved,pending} }.
   * Questions: node units count their own leaf's questions, chapter units
   * their leaves', flat topics the whole topic.
   */
  async statusOf(units) {
    const out = Object.fromEntries(units.map((u) => [u.nodeId, {
      notes: { en: 'none', hi: 'none' }, revision: { en: 'none', hi: 'none' }, questions: { approved: 0, pending: 0 },
    }]));
    if (!units.length) return out;
    const docs = await this.db.topicContent
      .find({ nodeId: { $in: units.map((u) => u.nodeId) } }, { projection: { type: 1, nodeId: 1, lang: 1, status: 1 } })
      .toArray();
    for (const d of docs) if (out[d.nodeId]?.[d.type]) out[d.nodeId][d.type][d.lang] = d.status;
    const rows = await this.db.questionBank.aggregate([
      { $match: { topicId: { $in: [...new Set(units.map((u) => u.topicId))] }, status: { $in: ['approved', 'pending', 'needs_review'] } } },
      { $group: { _id: { t: '$topicId', n: '$nodeId', s: '$status' }, c: { $sum: 1 } } },
    ]).toArray();
    for (const u of units) {
      const leafSet = u.scope === 'chapter' ? new Set(u.leafIds) : null;
      for (const r of rows) {
        const hit = u.scope === 'topic' ? r._id.t === u.topicId : u.scope === 'chapter' ? leafSet.has(r._id.n) : r._id.n === u.nodeId;
        if (!hit) continue;
        if (r._id.s === 'approved') out[u.nodeId].questions.approved += r.c;
        else out[u.nodeId].questions.pending += r.c;
      }
    }
    return out;
  }

  /**
   * Items of a request: notes / questions per leaf unit, revision per chapter
   * unit (see contentUnits). skipExisting marks existing content as skipped.
   */
  async plan({ examId, subjectId = null, nodeIds = [], types = CONTENT_TYPES, count = 20, langs = ['en', 'hi'], skipExisting = true }) {
    const { leaves, chapters } = contentUnits(examId, { subjectId, nodeIds });
    const want = (t) => types.includes(t);
    const leafUnits = want('notes') || want('questions') ? leaves : [];
    const chapterUnits = want('revision') ? chapters : [];
    const status = await this.statusOf([...new Map([...leafUnits, ...chapterUnits].map((u) => [u.nodeId, u])).values()]);
    const items = [];
    const qLang = [...new Set(langs)].join(',');
    const add = (u, type, lang) => {
      let skip = false;
      if (skipExisting) {
        if (type === 'questions') {
          const q = status[u.nodeId].questions;
          skip = q.approved + q.pending >= count;
        } else {
          skip = status[u.nodeId][type][lang] !== 'none';
        }
      }
      items.push({
        id: crypto.randomUUID().slice(0, 8),
        nodeId: u.nodeId, name: u.name, type, lang,
        ...(type === 'questions' ? { count } : {}),
        status: skip ? 'skipped' : 'queued',
        attempts: 0, error: null,
      });
    };
    for (const u of leafUnits) {
      if (want('notes')) for (const l of new Set(langs)) add(u, 'notes', l);
      if (want('questions')) add(u, 'questions', qLang);
    }
    for (const u of chapterUnits) for (const l of new Set(langs)) add(u, 'revision', l);
    const units = [...new Set(items.map((i) => i.nodeId))];
    return { units, leaves: leafUnits, chapters: chapterUnits, items };
  }

  /** Calls / time / cost estimate of the items still to run. */
  estimateItems(items, { langs = ['en', 'hi'] } = {}) {
    const t = this.cfg.tokens;
    let calls = 0;
    let tin = 0;
    let tout = 0;
    const add = (n, k) => {
      calls += n;
      tin += n * k.in;
      tout += n * k.out;
    };
    for (const it of items) {
      if (it.status === 'skipped') continue;
      if (it.type === 'notes') add(1, t.notes);
      else if (it.type === 'revision') add(1, t.revision);
      else {
        const batches = Math.ceil((it.count ?? 20) / this.cfg.questionBatch);
        add(batches, t.questionBatch);
        // English first, then a translation call per batch (always: records are bilingual).
        if (langs.includes('hi') || langs.includes('en')) add(batches, t.translateBatch);
      }
    }
    return {
      aiCalls: calls,
      estSeconds: Math.round((calls * this.cfg.secondsPerCall) / this.cfg.concurrency),
      estCostUsd: round4(this.usage.cost(tin, tout)),
    };
  }

  async estimate(request) {
    const { units, items } = await this.plan(request);
    return {
      units: units.length,
      items: items.length,
      skipped: items.filter((i) => i.status === 'skipped').length,
      ...this.estimateItems(items, request),
    };
  }

  // ── Jobs ──────────────────────────────────────────────────────────────────

  async createJob(request, { actorId = null, label = null } = {}) {
    const { items } = await this.plan(request);
    const now = this.now();
    const job = {
      _id: crypto.randomUUID(),
      status: items.some((i) => i.status === 'queued') ? 'queued' : 'done',
      request: normalizeRequest(request),
      ...(label ? { label } : {}),
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
      pausedUntil: null,
      items,
    };
    await this.db.contentJobs.insertOne(job);
    return job;
  }

  async getJob(id) {
    return this.db.contentJobs.findOne({ _id: id });
  }

  async listJobs({ limit = 50 } = {}) {
    return this.db.contentJobs.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
  }

  async cancel(id) {
    const r = await this.db.contentJobs.findOneAndUpdate(
      { _id: id, status: { $in: ['queued', 'running', 'paused_quota', 'paused'] } },
      { $set: { status: 'cancelled', updatedAt: this.now(), finishedAt: this.now() } },
      { returnDocument: 'after' },
    );
    return r ?? null;
  }

  async resume(id) {
    const job = await this.getJob(id);
    if (!job) return null;
    if (!['paused_quota', 'paused', 'cancelled', 'failed', 'done', 'partial'].includes(job.status)) return job;
    // Failed items get another go on resume; done / skipped stay.
    const items = job.items.map((it) => (it.status === 'failed' || it.status === 'running' ? { ...it, status: 'queued', error: null, attempts: 0 } : it));
    const status = items.some((it) => it.status === 'queued') ? 'queued' : 'done';
    await this.db.contentJobs.updateOne({ _id: id }, { $set: { items, status, pausedUntil: null, updatedAt: this.now() }, $unset: { finishedAt: '' } });
    return this.getJob(id);
  }

  async retryItem(id, itemId) {
    const job = await this.getJob(id);
    const item = job?.items.find((i) => i.id === itemId);
    if (!item) return null;
    if (item.status === 'running') return job;
    await this.db.contentJobs.updateOne(
      { _id: id },
      {
        $set: { 'items.$[i].status': 'queued', 'items.$[i].error': null, 'items.$[i].attempts': 0, updatedAt: this.now(), ...(ACTIVE_JOB.includes(job.status) ? {} : { status: 'queued', pausedUntil: null }) },
        $unset: { finishedAt: '' },
      },
      { arrayFilters: [{ 'i.id': itemId }] },
    );
    return this.getJob(id);
  }

  /** Current quota pause (the latest paused_quota job's pausedUntil), or null. */
  async pausedUntil() {
    const j = await this.db.contentJobs.find({ status: 'paused_quota' }).sort({ pausedUntil: -1 }).limit(1).next();
    return j?.pausedUntil ?? null;
  }

  /**
   * Housekeeping + run every runnable job (worker tick). Quota-paused jobs
   * whose pause is over go back to queued; items left `running` by a crashed
   * server (stale lease) go back to queued.
   */
  async runJobs() {
    if (this.busy) return;
    this.busy = true;
    try {
      const now = this.now();
      await this.db.contentJobs.updateMany({ status: 'paused_quota', pausedUntil: { $lte: now } }, { $set: { status: 'queued', pausedUntil: null, updatedAt: now } });
      await this.db.contentJobs.updateMany(
        { items: { $elemMatch: { status: 'running', leaseUntil: { $lt: now } } } },
        { $set: { 'items.$[i].status': 'queued', 'items.$[i].leaseUntil': null } },
        { arrayFilters: [{ 'i.status': 'running', 'i.leaseUntil': { $lt: now } }] },
      );
      for (;;) {
        const job = await this.db.contentJobs.find({ status: { $in: ACTIVE_JOB } }).sort({ createdAt: 1 }).limit(1).next();
        if (!job) break;
        const outcome = await this.runJob(job._id);
        if (outcome === 'paused_quota') break; // every job would hit the same daily quota
      }
    } finally {
      this.busy = false;
    }
  }

  /**
   * Runs one job until every item is finished, the job is cancelled or the
   * daily AI quota pauses it. onProgress(item, job) after each item.
   * Returns the final job status.
   */
  async runJob(jobId, { onProgress = null } = {}) {
    let job = await this.getJob(jobId);
    if (!job || !ACTIVE_JOB.includes(job.status)) return job?.status ?? null;
    await this.db.contentJobs.updateOne({ _id: jobId }, { $set: { status: 'running', startedAt: job.startedAt ?? this.now(), updatedAt: this.now() } });
    const state = { stop: null };
    const worker = async () => {
      while (!state.stop) {
        const current = await this.getJob(jobId);
        if (!current || current.status !== 'running') {
          state.stop = current?.status ?? 'cancelled';
          return;
        }
        const item = current.items.find((i) => i.status === 'queued');
        if (!item) return;
        const claimed = await this.#setItem(jobId, item.id, { status: 'running', leaseUntil: new Date(this.now().getTime() + this.cfg.leaseMs), startedAt: this.now() }, 'queued');
        if (!claimed) continue;
        const outcome = await this.#runItem(current, item);
        if (onProgress) onProgress({ ...item, ...outcome.set }, await this.getJob(jobId));
        if (outcome.pause) state.stop = 'paused_quota';
      }
    };
    await Promise.all(Array.from({ length: this.cfg.concurrency }, worker));
    job = await this.getJob(jobId);
    if (state.stop === 'paused_quota') {
      const until = nextIstMidnight(this.now());
      await this.db.contentJobs.updateOne({ _id: jobId, status: 'running' }, { $set: { status: 'paused_quota', pausedUntil: until, updatedAt: this.now() } });
      this.log.warn?.(`[content] job ${jobId} paused: daily AI quota used up (resumes ${until.toISOString()})`);
      return 'paused_quota';
    }
    if (job.status !== 'running') return job.status;
    const open = job.items.filter((i) => !TERMINAL_ITEM.includes(i.status));
    if (open.length) return 'running';
    const allFailed = job.items.length > 0 && job.items.every((i) => i.status === 'failed');
    const anyFailed = job.items.some((i) => i.status === 'failed');
    const status = allFailed ? 'failed' : anyFailed ? 'partial' : 'done';
    await this.db.contentJobs.updateOne({ _id: jobId, status: 'running' }, { $set: { status, finishedAt: this.now(), updatedAt: this.now() } });
    return status;
  }

  async #setItem(jobId, itemId, fields, fromStatus = null) {
    const set = Object.fromEntries(Object.entries(fields).map(([k, v]) => [`items.$[i].${k}`, v]));
    // The claim condition is in the query: updatedAt alone would count as "modified".
    const r = await this.db.contentJobs.updateOne(
      { _id: jobId, ...(fromStatus ? { items: { $elemMatch: { id: itemId, status: fromStatus } } } : {}) },
      { $set: { ...set, updatedAt: this.now() } },
      { arrayFilters: [{ 'i.id': itemId, ...(fromStatus ? { 'i.status': fromStatus } : {}) }] },
    );
    return r.modifiedCount > 0;
  }

  /** One item with retries: 429 → wait and retry; daily quota → pause the job. */
  async #runItem(job, item) {
    const req = job.request;
    let attempts = item.attempts ?? 0;
    for (;;) {
      attempts++;
      try {
        if (!this.ai) throw Object.assign(new Error('AI is not configured (GEMINI_API_KEY)'), { code: 'AI_NOT_CONFIGURED', permanent: true });
        const unit = unitById(item.examId ?? req.examId, item.nodeId, item.type);
        const result = item.mode === 'diagram' ? await this.#diagramOnly(unit, item, job._id) : await this.produce(unit, item, job._id);
        const set = { status: 'done', attempts, error: null, leaseUntil: null, finishedAt: this.now(), result };
        await this.#setItem(job._id, item.id, set);
        return { set };
      } catch (err) {
        if (isDailyQuota(err)) {
          const set = { status: 'queued', attempts: attempts - 1, error: 'Daily AI quota used up — paused', leaseUntil: null };
          await this.#setItem(job._id, item.id, set);
          return { set, pause: true };
        }
        const message = String(err?.message ?? err).slice(0, 300);
        if (!err?.permanent && attempts < this.cfg.maxAttempts) {
          if (err?.quotaExhausted) {
            const wait = this.cfg.rateLimitWaitMs * attempts;
            this.log.warn?.(`[content] ${item.type} ${item.nodeId}: rate-limited — retrying in ${wait}ms`);
            await this.sleep(wait);
          }
          await this.#setItem(job._id, item.id, { attempts, error: message });
          continue;
        }
        const set = { status: 'failed', attempts, error: message, leaseUntil: null, finishedAt: this.now() };
        await this.#setItem(job._id, item.id, set);
        return { set };
      }
    }
  }

  // ── Producing content ─────────────────────────────────────────────────────

  async produce(unit, item, jobId) {
    if (item.type === 'questions') return this.#questions(unit, item, jobId);
    const lang = item.lang;
    let out = await (item.type === 'notes' ? this.ai.notes(unit, lang) : this.ai.revision(unit, lang));
    if (lang === 'hi' && !looksHindi(out.markdown)) {
      throw Object.assign(new Error('Hindi output was not in Hindi'), { code: 'AI_WRONG_LANGUAGE' });
    }
    let diagramOk = false;
    let markdown = out.markdown;
    if (item.type === 'notes') {
      ({ markdown, diagramOk } = await finishNotes(markdown, (problems, text) => this.ai.diagram(unit, lang, problems, text)));
      if (!diagramOk) this.log.warn?.(`[content] notes ${unit.nodeId} (${lang}): no valid diagram — saved as "diagram missing"`);
    } else {
      markdown = markdown.replace(/```mermaid[\s\S]*?```/g, '').trim();
    }
    const now = this.now();
    const _id = contentId(item.type, unit.nodeId, lang);
    await this.db.topicContent.updateOne(
      { _id },
      {
        $set: {
          type: item.type, nodeId: unit.nodeId, topicId: unit.topicId, subjectId: unit.subjectId, examIds: unit.examIds, lang,
          title: out.title || unit.name, status: 'draft', markdown, model: out.model ?? null, lite: isLiteModel(out.model ?? ''),
          diagramOk: item.type === 'notes' ? diagramOk : false, jobId, updatedAt: now, publishedAt: null, publishedBy: null,
        },
        $setOnInsert: { createdAt: now },
        $unset: { proposal: '' },
      },
      { upsert: true },
    );
    return { contentId: _id, diagramOk, lite: isLiteModel(out.model ?? '') };
  }

  /** Adds / repairs only the diagram of a saved note; its text stays as it is. */
  async #diagramOnly(unit, item, jobId) {
    const _id = contentId('notes', unit.nodeId, item.lang);
    const doc = await this.db.topicContent.findOne({ _id });
    if (!doc) throw Object.assign(new Error('This note no longer exists'), { code: 'NOT_FOUND', permanent: true });
    const before = doc.proposal?.markdown ?? doc.markdown;
    const r = await finishNotes(before, (problems, text) => this.ai.diagram(unit, item.lang, problems, text));
    if (!r.diagramOk) {
      if (r.error) throw r.error;
      throw Object.assign(new Error(`No valid diagram after several tries: ${r.problems.join('; ')}`), { code: 'DIAGRAM_MISSING', permanent: true });
    }
    const now = this.now();
    // Guarded on the text we started from: an edit / regeneration meanwhile wins.
    const saved = await this.db.topicContent.updateOne(
      { _id, updatedAt: doc.updatedAt },
      doc.status === 'published'
        ? { $set: { proposal: { markdown: r.markdown, jobId, at: now }, updatedAt: now } }
        : { $set: { markdown: r.markdown, diagramOk: true, updatedAt: now }, $unset: { proposal: '' } },
    );
    if (!saved.matchedCount) throw Object.assign(new Error('The note changed while its diagram was being made'), { code: 'CHANGED' });
    return { contentId: _id, diagramOk: true, waitsForReview: true };
  }

  /** Notes (draft and published, both languages) whose diagram is missing or cannot be drawn. */
  async #badDiagramNotes({ examId = null, ids = null } = {}) {
    const cursor = this.db.topicContent
      .find({ type: 'notes', ...(examId ? { examIds: examId } : {}), ...(ids ? { _id: { $in: ids } } : {}) })
      .sort({ title: 1, _id: 1 });
    const out = [];
    for await (const d of cursor) if (diagramState(currentMarkdown(d)).state !== 'ok') out.push(d);
    return out;
  }

  /**
   * One job that makes only the diagrams of notes without a valid one.
   * ids = the picked notes (null = all of them, optionally of one exam). Notes
   * that are fine or already waiting in a running job are left out.
   * Returns the job, or null when there is nothing to do.
   */
  async fixDiagrams({ ids = null, examId = null } = {}, { actorId = null } = {}) {
    const docs = await this.#badDiagramNotes({ ids, examId });
    const open = await this.db.contentJobs.find({ status: { $in: ['queued', 'running', 'paused_quota', 'paused'] }, 'items.mode': 'diagram' }).toArray();
    const waiting = new Set(open.flatMap((j) => j.items.filter((i) => i.mode === 'diagram' && !TERMINAL_ITEM.includes(i.status)).map((i) => contentId('notes', i.nodeId, i.lang))));
    const items = docs.filter((d) => !waiting.has(d._id)).map((d) => ({
      id: crypto.randomUUID().slice(0, 8),
      nodeId: d.nodeId, name: d.title, type: 'notes', mode: 'diagram', lang: d.lang,
      // The exam whose syllabus has this node (the filter's exam when it shares the note).
      examId: examId && d.examIds?.includes(examId) ? examId : d.examIds?.[0],
      status: 'queued', attempts: 0, error: null,
    }));
    if (!items.length) return null;
    const now = this.now();
    const job = {
      _id: crypto.randomUUID(),
      status: 'queued',
      request: normalizeRequest({ examId: items[0].examId, nodeIds: [...new Set(items.map((i) => i.nodeId))], types: ['notes'], langs: [...new Set(items.map((i) => i.lang))], skipExisting: false }),
      label: 'diagrams',
      createdBy: actorId, createdAt: now, updatedAt: now, pausedUntil: null, items,
    };
    await this.db.contentJobs.insertOne(job);
    return job;
  }

  async #questions(unit, item, jobId) {
    const exam = findExam(unit.examId);
    const topics = [{
      id: unit.topicId,
      name: unit.topicName,
      subjectId: unit.subjectId,
      subjectName: unit.subjectName,
      // Node units: the leaf as the only concept (questions tagged nodeId = leaf,
      // topicId = the chapter's practice topic — what student node scope queries).
      ...(unit.scope === 'node'
        ? { concepts: [{ nodeId: unit.nodeId, name: unit.name, path: unit.path.slice(1, -1).join(' › '), patterns: unit.patterns ?? [], syllabusPath: unit.pathIds }] }
        : {}),
    }];
    const total = item.count ?? 20;
    // Practice of a tree leaf is served at the exam's syllabus difficulty; flat topics get a mix.
    let plan = [[unit.difficulty, total]];
    if (!unit.difficulty || unit.difficulty === 'mixed') {
      plan = [['easy', Math.round(total * 0.3)], ['hard', Math.round(total * 0.3)]];
      plan.splice(1, 0, ['medium', total - plan[0][1] - plan[1][1]]);
    }
    const maths = MATHS_RE.test(unit.subjectId ?? '');
    let saved = 0;
    let dropped = 0;
    let lite = false;
    for (const [difficulty, n] of plan) {
      for (let left = n; left > 0; left -= this.cfg.questionBatch) {
        const count = Math.min(left, this.cfg.questionBatch);
        const r = await this.ai.questions({ exam, topics, difficulty, count });
        if (r.isPreview) throw Object.assign(new Error('AI unavailable (sample questions returned)'), { code: 'AI_BUSY' });
        let qs = r.questions.map((q) => ({ ...q, difficulty, topicId: unit.topicId, nodeId: unit.scope === 'node' ? unit.nodeId : null }));
        if (maths) {
          const keep = qs.filter((q) => !numberCheck(q).length);
          dropped += qs.length - keep.length;
          qs = keep;
        }
        const isLite = isLiteModel(r.model ?? '') || qs.some((q) => q.needsReview);
        lite ||= isLite;
        if (!qs.length) continue;
        const stored = await this.bank.add(qs, {
          examId: unit.examId,
          language: 'en',
          model: r.model ?? null,
          examsOf: () => unit.examIds,
          subjectOf: () => unit.subjectId,
          overrides: (q) => ({
            status: 'pending',
            origin: 'content_generator',
            jobId,
            nodeIds: unit.scope === 'node' ? [...unit.pathIds] : [unit.topicId],
            lite: isLite || Boolean(q.needsReview),
            updatedAt: this.now(),
          }),
        });
        saved += stored.length;
      }
    }
    if (!saved) throw Object.assign(new Error(`No valid questions${dropped ? ` (${dropped} failed the number check)` : ''}`), { code: 'NO_VALID_QUESTIONS' });
    return { saved, dropped, lite };
  }

  // ── Review / publish ──────────────────────────────────────────────────────

  /** status 'diagram' = notes of any status whose diagram is missing or invalid. */
  async review({ status = 'draft', kind = null, examId = null, page = 1, pageSize = 20 }) {
    if (status === 'diagram') {
      const bad = await this.#badDiagramNotes({ examId });
      return { items: bad.slice((page - 1) * pageSize, page * pageSize).map((d) => textRow(d)), total: bad.length, page, pageSize };
    }
    const kinds = kind ? [kind] : ['notes', 'revision', 'questions'];
    const textKinds = kinds.filter((k) => k !== 'questions');
    // A published note with a new diagram waiting for approval is listed with the drafts.
    const tf = { ...(status === 'draft' ? { $or: [{ status }, { proposal: { $exists: true } }] } : { status }), ...(textKinds.length === 1 ? { type: textKinds[0] } : { type: { $in: textKinds } }), ...(examId ? { examIds: examId } : {}) };
    const qf = { origin: 'content_generator', status: status === 'published' ? 'approved' : { $in: ['pending', 'needs_review'] }, ...(examId ? { examIds: examId } : {}) };
    const [tn, qn] = await Promise.all([
      textKinds.length ? this.db.topicContent.countDocuments(tf) : 0,
      kinds.includes('questions') ? this.db.questionBank.countDocuments(qf) : 0,
    ]);
    const skip = (page - 1) * pageSize;
    const items = [];
    if (skip < tn) {
      const docs = await this.db.topicContent.find(tf).sort({ updatedAt: -1, _id: 1 }).skip(skip).limit(pageSize).toArray();
      items.push(...docs.map((d) => textRow(d)));
    }
    if (items.length < pageSize && qn) {
      const qskip = Math.max(0, skip - tn);
      const docs = await this.db.questionBank.find(qf).sort({ createdAt: -1, _id: 1 }).skip(qskip).limit(pageSize - items.length).toArray();
      items.push(...docs.map(questionRow));
    }
    return { items, total: tn + qn, page, pageSize };
  }

  async reviewItem(kind, id) {
    if (kind === 'questions') {
      const d = await this.db.questionBank.findOne({ _id: id });
      if (!d) return null;
      const { _id, fingerprint: _f, textKey: _t, ...rest } = d;
      return { kind, id: _id, ...rest };
    }
    const d = await this.db.topicContent.findOne({ _id: id, type: kind });
    if (!d) return null;
    const { _id, proposal, ...rest } = d;
    return {
      kind, id: _id, ...rest,
      ...(proposal ? { markdown: proposal.markdown, update: true } : {}),
      ...(kind === 'notes' ? { diagram: diagramState(currentMarkdown(d)).state } : {}),
    };
  }

  /**
   * items: [{kind,id}] → { changed, blocked }. Notes without a valid diagram
   * are never published: they come back in `blocked` [{kind,id,title,diagram}].
   */
  async setPublished(items, publish, actorId) {
    let n = 0;
    const blocked = [];
    const now = this.now();
    for (const { kind, id } of items) {
      if (kind === 'questions') {
        const r = await this.db.questionBank.updateOne(
          { _id: id, status: publish ? { $in: ['pending', 'needs_review'] } : 'approved' },
          { $set: { status: publish ? 'approved' : 'pending', reviewedBy: actorId, reviewedAt: now, updatedAt: now } },
        );
        n += r.modifiedCount;
      } else if (publish) {
        const d = await this.db.topicContent.findOne({ _id: id, type: kind });
        if (!d || (d.status !== 'draft' && !d.proposal)) continue;
        const markdown = currentMarkdown(d);
        if (kind === 'notes') {
          const { state } = diagramState(markdown);
          if (state !== 'ok') {
            blocked.push({ kind, id, title: d.title, diagram: state });
            continue;
          }
        }
        const r = await this.db.topicContent.updateOne(
          { _id: id, type: kind, updatedAt: d.updatedAt },
          {
            $set: { status: 'published', markdown, ...(kind === 'notes' ? { diagramOk: true } : {}), publishedAt: now, publishedBy: actorId, updatedAt: now },
            $unset: { proposal: '' },
          },
        );
        n += r.modifiedCount;
      } else {
        const r = await this.db.topicContent.updateOne(
          { _id: id, type: kind, status: 'published' },
          { $set: { status: 'draft', publishedAt: null, publishedBy: null, updatedAt: now } },
        );
        n += r.modifiedCount;
      }
    }
    return { changed: n, blocked };
  }

  /** Single-item job that regenerates one notes / revision copy or adds questions for a question's node. */
  async regenerate(kind, id, { actorId = null } = {}) {
    const item = await this.reviewItem(kind, id);
    if (!item) return null;
    const nodeId = kind === 'questions' ? (item.nodeId ?? item.topicId) : item.nodeId;
    const examId = item.examIds?.[0] ?? item.examId;
    const request = kind === 'questions'
      ? { examId, nodeIds: [nodeId], types: ['questions'], count: 10, langs: ['en', 'hi'], skipExisting: false }
      : { examId, nodeIds: [nodeId], types: [kind], langs: [item.lang], skipExisting: false };
    return this.createJob(request, { actorId, label: `regenerate ${kind} ${id}` });
  }

  // ── Students ──────────────────────────────────────────────────────────────

  /**
   * Published availability keyed by the ids the student exam page uses:
   * tree nodes (leaves; chapters and subtopics aggregate their leaves), the
   * chapters' practice topics (revision / test rows: chapterOf), flat topics
   * of subjects without a tree, and subjects. Revision of a tree node = its
   * chapter's revision.
   */
  async availability(examId, { subjectId = null, lang = null } = {}) {
    let subjects;
    try {
      ({ subjects } = studentSubjects(examId, { subjectId }));
    } catch {
      return null;
    }
    const ids = new Set();
    const topicIds = new Set();
    for (const s of subjects) {
      for (const t of s.topics) topicIds.add(t.id);
      for (const ch of s.chapters) {
        topicIds.add(ch.topicId);
        const walk = (n) => {
          ids.add(n.nodeId);
          n.children.forEach(walk);
        };
        walk(ch.node);
      }
    }
    const docs = await this.db.topicContent
      .find({ status: 'published', nodeId: { $in: [...ids, ...topicIds] }, ...(lang ? { lang } : {}) }, { projection: { type: 1, nodeId: 1 } })
      .toArray();
    const has = new Set(docs.map((d) => `${d.type}:${d.nodeId}`));
    const rows = await this.db.questionBank.aggregate([
      { $match: { source: 'ai', status: 'approved', examIds: examId, topicId: { $in: [...topicIds] }, ...(lang ? { $and: [hasLang(lang)] } : {}) } },
      { $group: { _id: { t: '$topicId', n: '$nodeId' }, c: { $sum: 1 } } },
    ]).toArray();
    const byTopic = new Map();
    const byNode = new Map();
    for (const r of rows) {
      byTopic.set(r._id.t, (byTopic.get(r._id.t) ?? 0) + r.c);
      if (r._id.n) byNode.set(r._id.n, (byNode.get(r._id.n) ?? 0) + r.c);
    }
    const nodes = {};
    const merge = (id, v) => {
      const o = nodes[id];
      nodes[id] = o ? { notes: o.notes || v.notes, revision: o.revision || v.revision, questions: Math.max(o.questions, v.questions) } : v;
    };
    for (const s of subjects) {
      const parts = [];
      if (!s.chapters.length) {
        for (const t of s.topics) {
          const v = { notes: has.has(`notes:${t.id}`), revision: has.has(`revision:${t.id}`), questions: byTopic.get(t.id) ?? 0 };
          merge(t.id, v);
          parts.push(v);
        }
      }
      for (const ch of s.chapters) {
        const revision = has.has(`revision:${ch.topicId}`);
        const visit = (n) => {
          let v;
          if (!n.children.length) {
            v = { notes: has.has(`notes:${n.nodeId}`), revision, questions: byNode.get(n.nodeId) ?? 0 };
          } else {
            const kids = n.children.map(visit);
            v = { notes: kids.some((k) => k.notes), revision, questions: kids.reduce((a, k) => a + k.questions, 0) };
          }
          merge(n.nodeId, v);
          return v;
        };
        const v = visit(ch.node);
        // The chapter's practice topic (revision tab, chapter tests): its whole question pool.
        merge(ch.topicId, { notes: v.notes, revision, questions: byTopic.get(ch.topicId) ?? 0 });
        parts.push(v);
      }
      nodes[s.id] = {
        notes: parts.some((p) => p.notes), revision: parts.some((p) => p.revision),
        questions: parts.reduce((a, p) => a + p.questions, 0),
      };
    }
    return { nodes };
  }

  /** Published copy in [lang], else in the other language (fallbackLang). */
  async published(type, nodeId, lang = 'en') {
    const order = [lang, ...CONTENT_LANGS.filter((l) => l !== lang)];
    for (const l of order) {
      const d = await this.db.topicContent.findOne({ _id: contentId(type, nodeId, l), status: 'published' });
      if (d) {
        return {
          nodeId, title: d.title, lang: d.lang, markdown: d.markdown, publishedAt: d.publishedAt,
          ...(l !== lang ? { fallbackLang: l } : {}),
        };
      }
    }
    return null;
  }
}

function normalizeRequest(r) {
  return {
    examId: r.examId,
    subjectId: r.subjectId ?? null,
    nodeIds: [...(r.nodeIds ?? [])],
    types: [...(r.types ?? CONTENT_TYPES)],
    count: r.count ?? 20,
    langs: [...(r.langs ?? ['en', 'hi'])],
    skipExisting: r.skipExisting ?? true,
  };
}

const preview = (s, n = 200) => String(s ?? '').replace(/```[\s\S]*?```/g, ' ').replace(/[#*_>`|]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

/** The text an admin reviews: the waiting diagram update, else the note itself. */
const currentMarkdown = (d) => d.proposal?.markdown ?? d.markdown;

function textRow(d) {
  const diagram = d.type === 'notes' ? diagramState(currentMarkdown(d)).state : null;
  return {
    kind: d.type, id: d._id, nodeId: d.nodeId, title: d.title, lang: d.lang, status: d.status,
    lite: Boolean(d.lite), model: d.model ?? null, updatedAt: d.updatedAt, preview: preview(d.markdown),
    // 'ok' | 'missing' | 'invalid', checked on the text itself (null: revision has no diagram rule).
    diagram, diagramOk: diagram ? diagram === 'ok' : null,
    ...(d.proposal ? { update: true } : {}),
  };
}

function questionRow(d) {
  const langs = langsOf(d);
  const block = d.en ?? d.hi ?? {};
  return {
    kind: 'questions', id: d._id, nodeId: d.nodeId ?? d.topicId, title: preview(block.question, 120), lang: langs.join(','),
    status: d.status === 'approved' ? 'published' : 'draft', lite: Boolean(d.lite), model: d.model ?? null,
    updatedAt: d.updatedAt ?? d.createdAt, preview: preview(block.question),
  };
}

/** Summary row of a job for lists. */
export function jobSummary(j) {
  const counts = { total: j.items.length, done: 0, failed: 0, skipped: 0, running: 0, queued: 0 };
  for (const i of j.items) if (i.status in counts) counts[i.status]++;
  return {
    id: j._id, status: j.status, createdAt: j.createdAt, updatedAt: j.updatedAt, pausedUntil: j.pausedUntil ?? null,
    label: j.label ?? null, counts, request: j.request,
  };
}

/** Full job for the API. */
export function publicJob(j) {
  return {
    ...jobSummary(j),
    startedAt: j.startedAt ?? null,
    finishedAt: j.finishedAt ?? null,
    items: j.items.map((i) => ({
      id: i.id, nodeId: i.nodeId, name: i.name, type: i.type, lang: i.lang, status: i.status, ...(i.mode ? { mode: i.mode } : {}),
      ...(i.error ? { error: i.error } : {}), attempts: i.attempts ?? 0, ...(i.result ? { result: i.result } : {}),
    })),
  };
}
