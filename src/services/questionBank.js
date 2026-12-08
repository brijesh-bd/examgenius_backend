import crypto from 'node:crypto';

import { normalizeVisual, visualHash, visualIssues } from './questionVisual.js';

/**
 * Node ids a concept-scoped request may use: the selected leaf (direct) plus
 * the ancestors of that leaf (inherited — questions tagged to its subtopic,
 * topic or chapter). Never siblings or other chapters. Questions keep their
 * own nodeId; inherited ones are counted separately and never credited to the
 * leaf.
 */
export const scopeNodes = (nodeIds, inheritedNodeIds = []) => [...new Set([...nodeIds, ...inheritedNodeIds])];

/**
 * Mongo condition on `nodeId` for a concept scope. `includeUntagged`: also
 * questions of the requested chapter-level practice topics that carry no
 * nodeId (chapter-level questions = inherited by every leaf of that chapter).
 */
export function nodeScope(nodeIds, inheritedNodeIds = [], includeUntagged = false) {
  const inScope = { nodeId: { $in: scopeNodes(nodeIds, inheritedNodeIds) } };
  return includeUntagged ? { $or: [inScope, { nodeId: null }] } : inScope;
}

/**
 * Shared bank of validated AI questions (`questionBank` collection).
 *
 * Every question Gemini generates is stored once and reused for other
 * students, so most practice sets cost nothing. Students are not served
 * questions they have already seen in their own recent tests.
 */
export class QuestionBank {
  /**
   * @param {import('mongodb').Collection} bank
   * @param {import('mongodb').Collection} sessions
   */
  constructor(bank, sessions) {
    this.bank = bank;
    this.sessions = sessions;
  }

  /** Bank ids this student met in their last [limit] tests. */
  async seenBy(userId, limit = 300) {
    const rows = await this.sessions
      .find({ userId }, { projection: { 'questions.bankId': 1 } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    const ids = new Set();
    for (const s of rows) for (const q of s.questions ?? []) if (q.bankId) ids.add(q.bankId);
    return [...ids];
  }

  /**
   * Up to [count] unseen AI questions for these topics/level/language,
   * spread across the requested topics as evenly as the bank allows.
   */
  async pick({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, count, excludeIds = [], eligibleOnly = false, examId = null, stage = null }) {
    if (count <= 0 || topicIds.length === 0) return [];
    // Practice keeps its old pool (minus rejected); mock tests use approved only.
    const base = { language, source: 'ai', _id: { $nin: excludeIds }, ...(eligibleOnly ? ELIGIBLE : NOT_REJECTED), ...scopeFilter({ examId, stage }) };
    if (difficulty && difficulty !== 'mixed') base.difficulty = difficulty;
    // Concept-scoped sets only use questions tagged with one of those concepts
    // (direct) or with a node between the selection and those concepts (inherited).
    if (nodeIds) base.$and = [nodeScope(nodeIds, inheritedNodeIds, includeUntagged)];
    const perTopic = Math.ceil(count / topicIds.length);
    // One sample per topic, all at once (a subject mock has dozens of topics:
    // one query after another added up to seconds).
    const picked = (
      await Promise.all(
        topicIds.map((topicId) => this.bank.aggregate([{ $match: { ...base, topicId } }, { $sample: { size: perTopic } }]).toArray()),
      )
    ).flat();
    // Top up from any requested topic if some topics were thin.
    if (picked.length < count) {
      const have = picked.map((q) => q._id);
      const more = await this.bank
        .aggregate([
          { $match: { ...base, topicId: { $in: topicIds }, _id: { $nin: [...excludeIds, ...have] } } },
          { $sample: { size: count - picked.length } },
        ])
        .toArray();
      picked.push(...more);
    }
    shuffle(picked);
    return picked.slice(0, count).map(fromBankDoc);
  }

  /**
   * Stored questions matching the filters: `total`, and `unseen` (not in
   * this student's recent tests). Used to check a bank set BEFORE creating it.
   */
  async availability({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, seenIds = [], examId = null, stage = null }) {
    const match = { language, source: 'ai', topicId: { $in: topicIds }, ...NOT_REJECTED, ...scopeFilter({ examId, stage }) };
    if (difficulty && difficulty !== 'mixed') match.difficulty = difficulty;
    if (nodeIds) match.$and = [nodeScope(nodeIds, inheritedNodeIds, includeUntagged)];
    const [total, seen] = await Promise.all([
      this.bank.countDocuments(match),
      seenIds.length ? this.bank.countDocuments({ ...match, _id: { $in: seenIds } }) : 0,
    ]);
    // A question has ONE nodeId, so direct (tagged to the selected leaf) and
    // inherited (ancestors / untagged chapter questions) never overlap.
    const inherited = nodeIds
      ? total - (await this.bank.countDocuments({ ...match, $and: [...(match.$and ?? []), { nodeId: { $in: nodeIds } }] }))
      : 0;
    return { total, unseen: total - seen, direct: total - inherited, inherited };
  }

  /**
   * A full bank set: unseen questions first; when those run out, questions
   * the student has met before (never more than the bank holds).
   */
  async pickSet({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, count, seenIds = [], examId = null, stage = null }) {
    const fresh = await this.pick({ topicIds, nodeIds, inheritedNodeIds, includeUntagged, difficulty, language, count, excludeIds: seenIds, examId, stage });
    if (fresh.length >= count) return fresh;
    const again = await this.pick({
      topicIds,
      nodeIds,
      inheritedNodeIds,
      includeUntagged,
      difficulty,
      language,
      examId,
      stage,
      count: count - fresh.length,
      excludeIds: fresh.map((q) => q.bankId),
    });
    return [...fresh, ...again];
  }

  /**
   * Stores AI questions (skipping duplicates) and returns them with their
   * `bankId`, ready to put into a session.
   */
  async add(questions, { examId, language, model, subjectOf = () => null, examsOf = () => [examId], stage = null, pools = null }) {
    if (!pools) return this.#add(questions, { examId, language, model, subjectOf, examsOf, stage });
    // Capacity recheck: count + insert under the pool locks, so parallel
    // generations never approve past a pool's target.
    const keys = questions.map((q) => pools.constructor.lockKey({ topicId: q.topicId, language, difficulty: q.difficulty }));
    return pools.withLock(keys, () => this.#add(questions, { examId, language, model, subjectOf, examsOf, stage, pools }));
  }

  async #add(questions, { examId, language, model, subjectOf, examsOf, stage, pools = null }) {
    const now = new Date();
    // Near-duplicates: same question text in the same language (options may differ).
    const keys = questions.map((q) => questionKey(q));
    const twins = new Map(
      (await this.bank
        .find({ language, textKey: { $in: keys } }, { projection: { textKey: 1 } })
        .toArray()).map((d) => [d.textKey, d._id]),
    );
    // Free room per pool (topic × language × difficulty), from the database.
    const room = new Map();
    if (pools) {
      for (const q of questions) {
        const k = `${q.topicId}|${q.difficulty}`;
        if (room.has(k)) continue;
        const r = await pools.room({ topicId: q.topicId, language, difficulty: q.difficulty }, q.subjectId ?? subjectOf(q.topicId));
        room.set(k, r.room);
      }
    }
    const docs = questions.map((q, i) => {
      const issues = qualityIssues(q, language);
      if (q.validation?.status !== 'passed') issues.push('not_validated');
      // Fallback (Flash-Lite) question: kept out of every pool until it is
      // regenerated with the primary model (scripts/regenerate-needs-review.js).
      if (q.needsReview) issues.push('lite_model');
      const duplicateOf = twins.get(keys[i]) ?? null;
      if (duplicateOf) issues.push('near_duplicate');
      // Pool full: keep the question, but for admin review (never auto-approved past target).
      const k = `${q.topicId}|${q.difficulty}`;
      if (!issues.length && pools) {
        const left = room.get(k) ?? Infinity;
        if (left <= 0) issues.push('over_capacity');
        else room.set(k, left - 1);
      }
      // Shared mock tests only use approved questions; anything doubtful waits for an admin.
      return {
        ...bankDoc(q, { examId, language, model, now }),
        examIds: [...new Set([examId, ...examsOf(q.topicId)])].filter(Boolean),
        stage,
        textKey: keys[i],
        subjectId: q.subjectId ?? subjectOf(q.topicId),
        status: q.needsReview ? 'needs_review' : issues.length ? 'pending' : 'approved',
        qualityIssues: issues,
        duplicateOf,
        reportCount: 0,
      };
    });
    return this.#insert(docs, questions);
  }

  async #insert(docs, questions) {
    if (docs.length) {
      try {
        await this.bank.insertMany(docs, { ordered: false });
      } catch (err) {
        // Duplicate fingerprints are expected (same question generated twice).
        if (err?.code !== 11000 && !err?.writeErrors?.every?.((e) => e.code === 11000)) throw err;
      }
    }
    return docs.map((d, i) => ({ ...questions[i], bankId: d._id }));
  }

  count(filter = {}) {
    return this.bank.countDocuments(filter);
  }

  // ── Mock tests: approved pool only ────────────────────────────────────────

  /**
   * Approved questions per topic and difficulty for one language:
   * Map topicId → { total, easy, medium, hard }.
   */
  async eligibleCounts({ topicIds, language, examId = null, stage = null }) {
    const rows = await this.bank
      .aggregate([
        { $match: { language, source: 'ai', topicId: { $in: topicIds }, ...ELIGIBLE, ...scopeFilter({ examId, stage }) } },
        { $group: { _id: { t: '$topicId', d: '$difficulty' }, n: { $sum: 1 } } },
      ])
      .toArray();
    const out = new Map();
    for (const { _id, n } of rows) {
      const c = out.get(_id.t) ?? { total: 0, easy: 0, medium: 0, hard: 0 };
      c.total += n;
      if (_id.d in c) c[_id.d] += n;
      out.set(_id.t, c);
    }
    return out;
  }

  /** Approved questions of these topics this student has NOT met yet (mock tests: AI writes only the rest). */
  eligibleUnseenCount({ topicIds, difficulty = null, language, seenIds = [], examId = null, stage = null }) {
    const match = { language, source: 'ai', topicId: { $in: topicIds }, ...ELIGIBLE, ...scopeFilter({ examId, stage }), _id: { $nin: seenIds } };
    if (difficulty && difficulty !== 'mixed') match.difficulty = difficulty;
    return this.bank.countDocuments(match);
  }

  /**
   * [count] distinct approved questions: unseen first, then seen; difficulty
   * null = any level. Never returns duplicates (excludeIds grows as it picks).
   */
  async pickEligible({ topicIds, difficulty = null, language, count, excludeIds = [], seenIds = [], examId = null, stage = null }) {
    const fresh = await this.pick({ topicIds, difficulty, language, count, excludeIds: [...excludeIds, ...seenIds], eligibleOnly: true, examId, stage });
    if (fresh.length >= count) return fresh;
    const again = await this.pick({
      topicIds, difficulty, language, count: count - fresh.length, examId, stage,
      excludeIds: [...excludeIds, ...fresh.map((q) => q.bankId)], eligibleOnly: true,
    });
    return [...fresh, ...again];
  }

  // ── Moderation ────────────────────────────────────────────────────────────

  /** Admin queue page. Bank records hold no user data. */
  async listForReview({ status = 'pending', page = 1, pageSize = 20 }) {
    const q = { status };
    const [total, items] = await Promise.all([
      this.bank.countDocuments(q),
      this.bank.find(q).sort({ reportCount: -1, createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    return { total, page, pageSize, items };
  }

  /** approve / reject; an admin may fix the answer key at the same time. */
  async review(id, { action, correctIndex = null, reviewer }) {
    const doc = await this.bank.findOne({ _id: id });
    if (!doc) return null;
    const set = { status: action === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date(), reviewedBy: reviewer };
    if (correctIndex !== null) {
      if (correctIndex < 0 || correctIndex >= doc.options.length) throw new Error('correctIndex out of range');
      set.correctIndex = correctIndex;
    }
    await this.bank.updateOne({ _id: id }, { $set: set });
    return { ...doc, ...set };
  }

  /**
   * Called after a student report: the question is hidden AT ONCE (status
   * 'reported': no practice set or mock test picks it) until an admin
   * approves it again or rejects it.
   */
  async noteReport(id, reportCount) {
    await this.bank.updateOne({ _id: id }, { $set: { reportCount } });
    await this.bank.updateOne(
      { _id: id, status: { $nin: ['rejected', 'reported'] } },
      { $set: { status: 'reported', reportedAt: new Date() }, $addToSet: { qualityIssues: 'reported' } },
    );
  }
}

/** Eligible for shared mock tests: approved only (legacy rows need `npm run bank-moderation`). */
export const ELIGIBLE = { status: 'approved' };
// Practice may still use pending questions; never rejected, reported (hidden
// until an admin looks) or fallback-model ones waiting to be regenerated.
export const HIDDEN_STATUSES = ['rejected', 'reported', 'needs_review'];
const NOT_REJECTED = { status: { $nin: HIDDEN_STATUSES } };

/**
 * Exam-wise isolation: only questions mapped to this exam (`examIds`). A stage
 * request also accepts all-level questions (stage null / missing).
 */
export function scopeFilter({ examId = null, stage = null } = {}) {
  const f = {};
  if (examId) f.examIds = examId;
  if (stage) f.stage = { $in: [stage, null] };
  return f;
}

/** Normalised question text for near-duplicate detection. */
export function textKey(text) {
  return String(text ?? '').toLowerCase().replace(/[\s\p{P}]+/gu, ' ').trim();
}

/**
 * Near-duplicate key of a whole question: its text, plus its chart / table
 * when it has one ("Study the bar graph…" with different data is a different
 * question). Unchanged for questions without a visual.
 */
export function questionKey(q) {
  const v = visualHash(q?.visual);
  return v ? `${textKey(q.question)} #v${v}` : textKey(q?.question);
}

/**
 * Structural quality checks run before a question can be shared. Content
 * correctness was already checked by the generator (validation.status).
 */
export function qualityIssues(q, language) {
  const issues = [];
  const text = String(q.question ?? '').trim();
  if (text.length < 10) issues.push('question_too_short');
  if (!Array.isArray(q.options) || q.options.length < 2) issues.push('options_missing');
  else {
    if (q.options.some((o) => !String(o ?? '').trim())) issues.push('empty_option');
    if (new Set(q.options.map((o) => textKey(o))).size !== q.options.length) issues.push('duplicate_options');
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.options.length) issues.push('bad_answer_key');
  }
  if (!String(q.explanation ?? '').trim()) issues.push('no_explanation');
  if (!['easy', 'medium', 'hard'].includes(q.difficulty)) issues.push('bad_difficulty');
  if (!q.topicId) issues.push('no_topic');
  // Language match: Hindi needs Devanagari; English must not be mostly Devanagari.
  const deva = (text.match(/[ऀ-ॿ]/g) ?? []).length;
  if (language === 'hi' && deva === 0) issues.push('language_mismatch');
  if (language === 'en' && deva > text.length / 3) issues.push('language_mismatch');
  // Charts / tables: valid data, used by the solution; never a reference to a missing graph.
  issues.push(...visualIssues(q));
  return issues;
}

function bankDoc(q, { examId, language, model, now }) {
  return {
      _id: crypto.randomUUID(),
      fingerprint: fingerprint(language, q),
      source: 'ai',
      examId,
      language,
      model: q.model ?? model ?? null,
      topicId: q.topicId,
      nodeId: q.nodeId ?? null,
      validation: q.validation ?? null,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      formula: q.formula ?? null,
      steps: q.steps ?? [],
      finalAnswer: q.finalAnswer ?? null,
      concept: q.concept ?? null,
      tip: q.tip ?? null,
      wrongReasons: q.wrongReasons ?? null,
      // Chart / table data (only when the question has one; validated shape).
      ...(normalizeVisual(q.visual).visual ? { visual: normalizeVisual(q.visual).visual } : {}),
      createdAt: now,
  };
}

/**
 * Same question text + options (+ chart / table data) in the same language =
 * same question. Questions without a visual keep their original fingerprint.
 */
export function fingerprint(language, q) {
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const v = visualHash(q.visual);
  return crypto
    .createHash('sha256')
    .update([language, norm(q.question), ...q.options.map(norm).sort(), ...(v ? [`visual:${v}`] : [])].join('|'))
    .digest('hex');
}

function fromBankDoc(d) {
  return {
    id: crypto.randomUUID(), // per-session id; bankId links back to the bank
    bankId: d._id,
    topicId: d.topicId,
    subjectId: d.subjectId ?? null,
    nodeId: d.nodeId ?? null,
    validation: d.validation ?? null,
    difficulty: d.difficulty,
    question: d.question,
    options: d.options,
    correctIndex: d.correctIndex,
    explanation: d.explanation,
    formula: d.formula,
    steps: d.steps,
    concept: d.concept,
    tip: d.tip,
    wrongReasons: d.wrongReasons,
    visual: d.visual ?? null,
  };
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}
