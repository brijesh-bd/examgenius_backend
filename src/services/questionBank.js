import crypto from 'node:crypto';

import { normalizeVisual, visualHash, visualIssues } from './questionVisual.js';
import { languageModeOf, questionLangOfMode } from '../data/subjectLanguage.js';

// ── Bilingual record ──────────────────────────────────────────────────────────
//
// One bank record = one question in BOTH languages:
//
//   { _id, examIds[], subjectId, topicId, nodeId, difficulty, stage,
//     en: { question, options[4], explanation, steps, concept, tip, wrongReasons },
//     hi: { …same },
//     correctIndex,            // same for both languages (options match 1:1)
//     formula, visual,         // language-neutral
//     sourceLang,              // language the AI wrote it in ('en' for new questions)
//     translation: { status: 'pending' | 'done' | 'failed', … },
//     source, status, fingerprint, textKey, createdAt, … }
//
// A language block exists only when that language is complete, so "has this
// language" is `<lang>.question` being present. Records written before this
// format (one language, flat fields + `language`) are converted by
// `npm run migrate-bilingual`; the readers below still accept them meanwhile.

export const LANGS = Object.freeze(['en', 'hi']);

/** Text fields that differ per language (everything else is shared). */
export const LANG_FIELDS = Object.freeze(['question', 'options', 'explanation', 'steps', 'concept', 'tip', 'wrongReasons']);

/** Legacy flat fields that the migration moves into a language block. */
export const LEGACY_FIELDS = Object.freeze([...LANG_FIELDS, 'language']);

/** Mongo condition: the record has this language (new format or legacy flat). */
export function hasLang(language) {
  return {
    $or: [
      { [`${language}.question`]: { $type: 'string' } },
      { language, question: { $type: 'string' } },
      // Language subjects (English / Hindi Language) exist in one language only
      // and are served in it whatever the student picked.
      { fixedLang: { $in: LANGS } },
    ],
  };
}

/** The [language] block of a record (new or legacy), or null if it has none. */
export function langBlock(d, language) {
  if (!d || !language) return null;
  if (d[language]?.question != null) return d[language];
  if (d.language === language && d.question != null) {
    return Object.fromEntries(LANG_FIELDS.map((f) => [f, d[f] ?? (f === 'steps' ? [] : null)]));
  }
  return null;
}

/** Languages a record can be served in. */
export const langsOf = (d) => LANGS.filter((l) => langBlock(d, l));

/** Language the record was written in (legacy records: their only language). */
export const sourceLangOf = (d) => d.sourceLang ?? d.language ?? langsOf(d)[0] ?? 'en';

/**
 * Pure conversion of one legacy record to the bilingual format (a Mongo
 * update), or null when it is already converted. Nothing is dropped: every
 * legacy text field goes into the block of its language, and the other
 * language is marked for translation.
 */
export function migrateDoc(d) {
  if (d.language == null || d.question == null) return null;
  const lang = d.language;
  const other = LANGS.find((l) => l !== lang);
  return {
    $set: {
      [lang]: langBlock(d, lang),
      sourceLang: lang,
      translation: d[other]?.question != null ? { status: 'done' } : { status: 'pending', to: other },
      migratedAt: new Date(),
    },
    $unset: Object.fromEntries(LEGACY_FIELDS.map((f) => [f, ''])),
  };
}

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
  /**
   * @param translator optional (live AI): fills a missing language on demand
   * @param onDemand per-request cap of on-demand translation
   */
  constructor(bank, sessions, { nearDuplicateThreshold = 0.85, translator = null, onDemand = { maxQuestions: 15, maxMs: 20000 }, maxTranslationAttempts = 3 } = {}) {
    this.bank = bank;
    this.sessions = sessions;
    this.nearDuplicateThreshold = nearDuplicateThreshold;
    this.translator = translator;
    this.onDemand = onDemand;
    this.maxTranslationAttempts = maxTranslationAttempts;
  }

  /**
   * On-demand translation budget for ONE request (shared by every pick of
   * that request): at most `maxQuestions` questions within `maxMs`.
   */
  budget({ maxQuestions = this.onDemand.maxQuestions, maxMs = this.onDemand.maxMs } = {}) {
    return { left: maxQuestions, deadline: Date.now() + maxMs };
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
   *
   * Every returned question is in [language] (or is a language-subject
   * question, which has one language by design). When the set is short and a
   * translator is configured, questions still waiting for that language are
   * translated on the spot (within [budget]), saved, then served; a question
   * whose translation fails is skipped — never served in the wrong language.
   */
  async pick({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, count, excludeIds = [], eligibleOnly = false, examId = null, stage = null, budget = undefined }) {
    if (count <= 0 || topicIds.length === 0) return [];
    // Practice keeps its old pool (minus rejected); mock tests use approved only.
    const common = { source: 'ai', _id: { $nin: excludeIds }, ...(eligibleOnly ? ELIGIBLE : NOT_REJECTED), ...scopeFilter({ examId, stage }) };
    if (difficulty && difficulty !== 'mixed') common.difficulty = difficulty;
    // Concept-scoped sets only use questions tagged with one of those concepts
    // (direct) or with a node between the selection and those concepts (inherited).
    const nodeCond = nodeIds ? [nodeScope(nodeIds, inheritedNodeIds, includeUntagged)] : [];
    // hasLang() and nodeScope() are both $or conditions, so they go in $and.
    const base = { ...common, $and: [hasLang(language), ...nodeCond] };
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
    const out = picked.slice(0, count).map((d) => fromBankDoc(d, language)).filter((q) => servableIn(q, language));
    if (out.length < count && this.translator) {
      const missing = {
        ...common,
        topicId: { $in: topicIds },
        _id: { $nin: [...excludeIds, ...out.map((q) => q.bankId)] },
        [`${language}.question`]: { $exists: false },
        fixedLang: { $exists: false },
        'translation.status': 'pending',
        ...(nodeCond.length ? { $and: nodeCond } : {}),
      };
      const b = budget ?? this.budget();
      const want = Math.min(b.left, (count - out.length) * 2);
      if (want > 0) {
        const docs = await this.bank.aggregate([{ $match: missing }, { $sample: { size: want } }]).toArray();
        const done = await this.translateDocs(docs, language, b);
        out.push(...done.slice(0, count - out.length).map((d) => fromBankDoc(d, language)));
      }
    }
    return out;
  }

  /**
   * Adds [to] to these records (translation checked like any translation),
   * saves it, and returns the records that now have it. Failures are counted
   * on the record (status 'failed' after maxTranslationAttempts); an AI outage
   * or the end of [budget] just stops (nothing is marked).
   */
  async translateDocs(docs, to, budget = null, translator = this.translator) {
    if (!translator) return [];
    const ok = [];
    const groups = new Map();
    for (const d of docs) {
      if (langBlock(d, to)) {
        ok.push(d);
        continue;
      }
      const from = sourceLangOf(d);
      if (from === to || !langBlock(d, from) || d.fixedLang === 'hi') continue;
      const mode = d.fixedLang === 'en' ? 'explanation' : 'full';
      const key = `${from}|${mode}`;
      groups.set(key, [...(groups.get(key) ?? []), d]);
    }
    for (const [key, list] of groups) {
      const [from, mode] = key.split('|');
      for (let i = 0; i < list.length; i += 10) {
        if (budget && (budget.left <= 0 || Date.now() >= budget.deadline)) return ok;
        const batch = list.slice(i, i + 10).slice(0, budget ? budget.left : 10);
        if (budget) budget.left -= batch.length;
        const flat = batch.map((d) => ({ ...langBlock(d, from), correctIndex: d.correctIndex, topicId: d.topicId, subjectId: d.subjectId ?? null, difficulty: d.difficulty }));
        let results;
        try {
          const call = translator.translate({ questions: flat, from, to, mode });
          results = budget ? await withDeadline(call, budget.deadline) : await call;
        } catch {
          return ok; // AI unavailable / out of time: skip, the backfill will retry
        }
        for (const [k, d] of batch.entries()) {
          const r = results[k];
          if (r?.block) {
            const translation = { status: 'done', at: new Date(), model: translator.model ?? null, ...(mode === 'explanation' ? { mode } : {}) };
            const src = langBlock(d, from);
            const block = mode === 'explanation' ? { ...r.block, question: src.question, options: [...src.options] } : r.block;
            const u = await this.bank.updateOne({ _id: d._id, [`${to}.question`]: { $exists: false } }, { $set: { [to]: block, translation } });
            if (u.matchedCount) ok.push({ ...d, [to]: block, translation });
          } else {
            const attempts = (d.translation?.attempts ?? 0) + 1;
            await this.bank.updateOne({ _id: d._id, 'translation.status': 'pending' }, {
              $set: {
                'translation.attempts': attempts,
                'translation.lastError': String(r?.error ?? 'missing').slice(0, 300),
                ...(attempts >= this.maxTranslationAttempts ? { 'translation.status': 'failed' } : {}),
              },
            });
          }
        }
      }
    }
    return ok;
  }

  /**
   * Stored questions matching the filters: `total`, and `unseen` (not in
   * this student's recent tests). Used to check a bank set BEFORE creating it.
   */
  async availability({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, seenIds = [], examId = null, stage = null }) {
    const match = { source: 'ai', topicId: { $in: topicIds }, ...NOT_REJECTED, ...scopeFilter({ examId, stage }) };
    if (difficulty && difficulty !== 'mixed') match.difficulty = difficulty;
    match.$and = [hasLang(language), ...(nodeIds ? [nodeScope(nodeIds, inheritedNodeIds, includeUntagged)] : [])];
    const [total, seen] = await Promise.all([
      this.bank.countDocuments(match),
      seenIds.length ? this.bank.countDocuments({ ...match, _id: { $in: seenIds } }) : 0,
    ]);
    // A question has ONE nodeId, so direct (tagged to the selected leaf) and
    // inherited (ancestors / untagged chapter questions) never overlap.
    const inherited = nodeIds
      ? total - (await this.bank.countDocuments({ ...match, $and: [...(match.$and ?? []), { nodeId: { $in: nodeIds } }] }))
      : 0;
    // Not yet in [language] but translatable on demand (live AI only).
    const translatable = this.translator
      ? await this.bank.countDocuments({
        source: 'ai', topicId: { $in: topicIds }, ...NOT_REJECTED, ...scopeFilter({ examId, stage }),
        ...(difficulty && difficulty !== 'mixed' ? { difficulty } : {}),
        [`${language}.question`]: { $exists: false }, fixedLang: { $exists: false }, 'translation.status': 'pending',
        ...(nodeIds ? { $and: [nodeScope(nodeIds, inheritedNodeIds, includeUntagged)] } : {}),
      })
      : 0;
    return { total, unseen: total - seen, direct: total - inherited, inherited, translatable };
  }

  /**
   * A full bank set: unseen questions first; when those run out, questions
   * the student has met before (never more than the bank holds).
   *
   * `repeatOrder` (bank ids, most useful first: wrong answers, then the ones
   * seen longest ago) orders the repeats; without it they are random, as before.
   * The result carries `repeats`: how many questions were already seen.
   */
  async pickSet({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, count, seenIds = [], repeatOrder = null, examId = null, stage = null, budget = undefined }) {
    const scope = { topicIds, nodeIds, inheritedNodeIds, includeUntagged, difficulty, language, examId, stage, budget };
    const fresh = await this.pick({ ...scope, count, excludeIds: seenIds });
    if (fresh.length >= count) return Object.assign(fresh, { repeats: 0 });
    let again = [];
    if (repeatOrder?.length) {
      // Ordered repeats among the seen questions that match this request.
      again = await this.#ordered(scope, repeatOrder, count - fresh.length);
    }
    if (fresh.length + again.length < count) {
      again.push(...(await this.pick({ ...scope, count: count - fresh.length - again.length, excludeIds: [...fresh, ...again].map((q) => q.bankId) })));
    }
    return Object.assign([...fresh, ...again], { repeats: again.length });
  }

  /** The first [count] of [ids] (in their order) that match a pick scope, as questions. */
  async #ordered(scope, ids, count) {
    const match = new Set(await this.#matchingIds(scope, ids));
    const take = ids.filter((id) => match.has(id)).slice(0, count);
    const docs = new Map((await this.bank.find({ _id: { $in: take } }).toArray()).map((d) => [d._id, d]));
    return take.filter((id) => docs.has(id)).map((id) => fromBankDoc(docs.get(id), scope.language));
  }

  /** Ids among [ids] that match a pick scope (same filters as pick). */
  async #matchingIds({ topicIds, nodeIds = null, inheritedNodeIds = [], includeUntagged = false, difficulty, language, examId, stage, eligibleOnly = false }, ids) {
    const match = { _id: { $in: ids }, source: 'ai', topicId: { $in: topicIds }, ...(eligibleOnly ? ELIGIBLE : NOT_REJECTED), ...scopeFilter({ examId, stage }) };
    if (difficulty && difficulty !== 'mixed') match.difficulty = difficulty;
    match.$and = [hasLang(language), ...(nodeIds ? [nodeScope(nodeIds, inheritedNodeIds, includeUntagged)] : [])];
    return (await this.bank.find(match, { projection: { _id: 1 } }).toArray()).map((d) => d._id);
  }

  /**
   * Stores AI questions and returns them with their `bankId`, ready to put
   * into a session. Each question is stored in its own source language
   * (`q.sourceLang`, else [language]) with its validated translation, if any.
   *
   * Near-duplicates of a stored question of the same topic (or of an earlier
   * question in this batch) are NOT saved and not returned.
   *
   * `serveIn`: return each question in this language; questions without it
   * (translation failed / pending) are left out of the returned list.
   */
  // `overrides`: extra fields on every stored record, object or (q) => object
  // (admin content generator: status 'pending', origin, jobId, nodeIds, lite).
  async add(questions, { examId, language, model, subjectOf = () => null, examsOf = () => [examId], stage = null, pools = null, serveIn = null, overrides = null }) {
    const opts = { examId, language, model, subjectOf, examsOf, stage, serveIn, overrides };
    if (!pools) return this.#add(questions, opts);
    // Capacity recheck: count + insert under the pool locks, so parallel
    // generations never approve past a pool's target.
    const keys = questions.map((q) => pools.constructor.lockKey({ topicId: q.topicId, difficulty: q.difficulty }));
    return pools.withLock(keys, () => this.#add(questions, { ...opts, pools }));
  }

  async #add(questions, { examId, language, model, subjectOf, examsOf, stage, serveIn, pools = null, overrides = null }) {
    const now = new Date();
    const srcOf = (q) => q.sourceLang ?? language;
    const keys = questions.map((q) => questionKey(q));
    // Near-duplicates: compared with every stored question of the same topic.
    const stored = await this.bank
      .find(
        { topicId: { $in: [...new Set(questions.map((q) => q.topicId))] }, status: { $ne: 'rejected' } },
        { projection: { topicId: 1, en: 1, hi: 1, language: 1, question: 1, visual: 1 } },
      )
      .toArray();
    const known = stored.map((d) => ({ topicId: d.topicId, texts: Object.fromEntries(LANGS.map((l) => [l, langBlock(d, l)?.question])), v: visualHash(d.visual) }));
    // Free room per pool (topic x difficulty), from the database.
    const room = new Map();
    if (pools) {
      for (const q of questions) {
        const k = `${q.topicId}|${q.difficulty}`;
        if (room.has(k)) continue;
        const r = await pools.room({ topicId: q.topicId, difficulty: q.difficulty }, q.subjectId ?? subjectOf(q.topicId));
        room.set(k, r.room);
      }
    }
    const docs = [];
    const kept = [];
    questions.forEach((q0, i) => {
      // Language subjects follow their languageMode whoever stores the question.
      const sid = q0.subjectId ?? subjectOf(q0.topicId);
      const q = { ...q0, fixedLang: q0.fixedLang ?? questionLangOfMode(languageModeOf(sid, q0.topicId)) };
      const lang = srcOf(q);
      const opts = { threshold: this.nearDuplicateThreshold, visualA: visualHash(q.visual) };
      if (known.some((k) => k.topicId === q.topicId && isNearDuplicate(q.question, k.texts[lang], { ...opts, visualB: k.v }))) return; // skipped, never saved
      const issues = qualityIssues(q, lang);
      if (q.validation?.status !== 'passed') issues.push('not_validated');
      // Fallback (Flash-Lite) question: kept out of every pool until it is
      // regenerated with the primary model (scripts/regenerate-needs-review.js).
      if (q.needsReview) issues.push('lite_model');
      // Pool full: keep the question, but for admin review (never auto-approved past target).
      const k = `${q.topicId}|${q.difficulty}`;
      if (!issues.length && pools) {
        const left = room.get(k) ?? Infinity;
        if (left <= 0) issues.push('over_capacity');
        else room.set(k, left - 1);
      }
      // Shared mock tests only use approved questions; anything doubtful waits for an admin.
      docs.push({
        ...bankDoc(q, { examId, language: lang, model, now }),
        examIds: [...new Set([examId, ...examsOf(q.topicId)])].filter(Boolean),
        stage,
        textKey: keys[i],
        subjectId: q.subjectId ?? subjectOf(q.topicId),
        status: q.needsReview ? 'needs_review' : issues.length ? 'pending' : 'approved',
        qualityIssues: issues,
        duplicateOf: null,
        reportCount: 0,
        ...(typeof overrides === 'function' ? overrides(q) : overrides ?? {}),
      });
      kept.push(q);
      known.push({ topicId: q.topicId, texts: { [lang]: q.question }, v: visualHash(q.visual) });
    });
    const out = await this.#insert(docs, kept);
    if (!serveIn) return out;
    // In the student's language, from the stored record (both languages attached).
    return docs
      .map((d, i) => (langBlock(d, serveIn) || d.fixedLang ? { ...fromBankDoc(d, serveIn), id: out[i].id ?? crypto.randomUUID() } : null))
      .filter(Boolean);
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
        { $match: { source: 'ai', topicId: { $in: topicIds }, ...ELIGIBLE, ...scopeFilter({ examId, stage }), $and: [hasLang(language)] } },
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
    const match = { source: 'ai', topicId: { $in: topicIds }, ...ELIGIBLE, ...scopeFilter({ examId, stage }), _id: { $nin: seenIds }, $and: [hasLang(language)] };
    if (difficulty && difficulty !== 'mixed') match.difficulty = difficulty;
    return this.bank.countDocuments(match);
  }

  /**
   * [count] distinct approved questions: unseen first, then seen; difficulty
   * null = any level. Never returns duplicates (excludeIds grows as it picks).
   * unseenOnly: no seen questions. repeatOrder (bank ids): which seen ones come
   * first; without it they are random.
   */
  async pickEligible({ topicIds, difficulty = null, language, count, excludeIds = [], seenIds = [], examId = null, stage = null, budget = undefined, unseenOnly = false, repeatOrder = null }) {
    const fresh = await this.pick({ topicIds, difficulty, language, count, excludeIds: [...excludeIds, ...seenIds], eligibleOnly: true, examId, stage, budget });
    if (fresh.length >= count || unseenOnly) return fresh;
    const excluded = new Set([...excludeIds, ...fresh.map((q) => q.bankId)]);
    const first = repeatOrder?.length
      ? await this.#ordered({ topicIds, difficulty, language, examId, stage, eligibleOnly: true }, repeatOrder.filter((id) => !excluded.has(id)), count - fresh.length)
      : [];
    const again = await this.pick({
      topicIds, difficulty, language, count: count - fresh.length - first.length, examId, stage, budget,
      excludeIds: [...excluded, ...first.map((q) => q.bankId)], eligibleOnly: true,
    });
    return [...fresh, ...first, ...again];
  }

  // ── Moderation ────────────────────────────────────────────────────────────

  /** Admin queue page. Bank records hold no user data. */
  async listForReview({ status = 'pending', page = 1, pageSize = 20 }) {
    const q = { status };
    const [total, items] = await Promise.all([
      this.bank.countDocuments(q),
      this.bank.find(q).sort({ reportCount: -1, createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    // Admin screens read flat text: show the source language, keep both blocks.
    return { total, page, pageSize, items: items.map(flatForAdmin) };
  }

  /** approve / reject; an admin may fix the answer key at the same time. */
  async review(id, { action, correctIndex = null, reviewer }) {
    const doc = await this.bank.findOne({ _id: id });
    if (!doc) return null;
    const set = { status: action === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date(), reviewedBy: reviewer };
    if (correctIndex !== null) {
      const n = langBlock(doc, sourceLangOf(doc))?.options?.length ?? 0;
      if (correctIndex < 0 || correctIndex >= n) throw new Error('correctIndex out of range');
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
// Admin content generator questions are served only after an admin publishes them (approved).
const NOT_REJECTED = { status: { $nin: HIDDEN_STATUSES }, $nor: [{ origin: 'content_generator', status: { $ne: 'approved' } }] };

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

const NUM = /^-?\d+(?:[.,]\d+)*$/;

/**
 * Near-duplicate test for two question texts of the same topic and language:
 * the same numbers (as a multiset) AND word overlap (Jaccard) >= threshold.
 * "20% of 40" vs "30% of 40" are different questions (numbers differ); a
 * rephrased copy with the same numbers is a near-duplicate. Charts / tables
 * must also carry the same data.
 */
export function isNearDuplicate(a, b, { threshold = 0.85, visualA = null, visualB = null } = {}) {
  if (!a || !b) return false;
  if ((visualA || visualB) && visualA !== visualB) return false;
  const ta = textKey(a).split(' ').filter(Boolean);
  const tb = textKey(b).split(' ').filter(Boolean);
  const nums = (t) => t.filter((w) => NUM.test(w)).sort().join('|');
  if (nums(ta) !== nums(tb)) return false;
  const wa = new Set(ta.filter((w) => !NUM.test(w)));
  const wb = new Set(tb.filter((w) => !NUM.test(w)));
  if (!wa.size && !wb.size) return true;
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / (wa.size + wb.size - inter) >= threshold;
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
  const other = LANGS.find((l) => l !== language);
  // Hindi Language: one language by design. English Language: the Hindi
  // block keeps the English question / options with a Hindi explanation.
  const keep = Boolean(q.translations?.[other]?.question) && q.fixedLang !== 'hi';
  const mode = q.fixedLang === 'en' ? { mode: 'explanation' } : {};
  return {
      _id: crypto.randomUUID(),
      fingerprint: fingerprint(language, q),
      source: 'ai',
      examId,
      model: q.model ?? model ?? null,
      topicId: q.topicId,
      nodeId: q.nodeId ?? null,
      validation: q.validation ?? null,
      difficulty: q.difficulty,
      [language]: Object.fromEntries(LANG_FIELDS.map((f) => [f, q[f] ?? (f === 'steps' ? [] : null)])),
      // Translation provided with the question (same option order), when any.
      // English Language: the Hindi version always carries the English question and options.
      ...(keep ? { [other]: q.fixedLang === 'en' ? { ...q.translations[other], question: q.question, options: [...q.options] } : q.translations[other] } : {}),
      sourceLang: language,
      // Language subjects: the language of the question text, whatever the test language.
      ...(q.fixedLang ? { fixedLang: q.fixedLang } : {}),
      translation: q.fixedLang === 'hi'
        ? { status: 'not_applicable' }
        : keep
          ? { status: 'done', at: now, ...mode }
          : { status: 'pending', to: other, ...mode, ...(q.translationError ? { lastError: String(q.translationError).slice(0, 300) } : {}) },
      correctIndex: q.correctIndex,
      formula: q.formula ?? null,
      finalAnswer: q.finalAnswer ?? null,
      // Chart / table data (only when the question has one; validated shape).
      ...(normalizeVisual(q.visual).visual ? { visual: normalizeVisual(q.visual).visual } : {}),
      createdAt: now,
  };
}

/** Admin review row: flat text of the source language, plus both blocks. */
function flatForAdmin(d) {
  const lang = sourceLangOf(d);
  return { ...d, ...langBlock(d, lang), language: lang, languages: langsOf(d) };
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

/** Session question in one language (a record lacking it is never picked). */
export function fromBankDoc(d, language = sourceLangOf(d)) {
  const t = langBlock(d, language) ?? langBlock(d, d.fixedLang) ?? langBlock(d, sourceLangOf(d));
  return {
    id: crypto.randomUUID(), // per-session id; bankId links back to the bank
    bankId: d._id,
    topicId: d.topicId,
    subjectId: d.subjectId ?? null,
    nodeId: d.nodeId ?? null,
    validation: d.validation ?? null,
    difficulty: d.difficulty,
    question: t.question,
    options: t.options,
    correctIndex: d.correctIndex,
    explanation: t.explanation,
    formula: d.formula,
    steps: t.steps,
    concept: t.concept,
    tip: t.tip,
    wrongReasons: t.wrongReasons,
    visual: d.visual ?? null,
    // Every language the record has: the session keeps them, so the app can
    // switch language mid-test with the same question ids.
    i18n: Object.fromEntries(langsOf(d).map((l) => [l, langBlock(d, l)])),
    lang: langBlock(d, language) ? language : (d.fixedLang ?? sourceLangOf(d)),
    // Language subjects: question text in this one language in every test.
    fixedLang: d.fixedLang ?? null,
  };
}

/**
 * May this question appear in a [lang] test? Only in [lang], or a language
 * subject question (English Language in a Hindi test, Hindi Language in an
 * English test), which exists in one language by design.
 */
export const servableIn = (q, lang) => q.lang === lang || Boolean(q.fixedLang);

/**
 * A stored session / paper question shown in [lang]: its [lang] text when it
 * has one (same id, answer key and options order), else unchanged.
 */
export function inLanguage(q, lang) {
  const t = q.i18n?.[lang];
  return t ? { ...q, ...t, lang } : q;
}

/** Questions of a [lang] test that break the language rule (should be none). */
export const languageViolations = (questions, lang) => questions.filter((q) => !servableIn(q, lang));

function withDeadline(promise, deadline) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('translation time budget used up')), Math.max(0, deadline - Date.now()));
    }),
  ]).finally(() => clearTimeout(timer));
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}
