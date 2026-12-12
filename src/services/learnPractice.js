import { z } from 'zod';

import { findExam, getSyllabus } from './examService.js';
import { ELIGIBLE, fromBankDoc, hasLang, scopeFilter } from './questionBank.js';
import { LeafSelection, singleLeaf } from './leafSelection.js';
import { examStages } from './bankPools.js';

/**
 * Practice = LEARNING mode (separate from mock tests):
 *   - questions come only from APPROVED shared-bank questions for the exam
 *     (no AI call, no AI quota);
 *   - unseen questions first, per student (`user_question_history`);
 *   - instant feedback after each answer, no timer, no negative marking;
 *   - modes: chapter, subject, mixed, weak topics, wrong questions, bookmarks.
 *
 * History is one row per student × canonical question (_id = userId:bankId):
 * first/last attempt, attempts, correct/wrong counts, last status, bookmark.
 * Mock tests and AI practice also feed it on submit (recordSubmit).
 */
export const LEARN_MODES = ['chapter', 'subject', 'mixed', 'weak', 'wrong', 'bookmarked'];
export const WEAK_DEFAULTS = { minAttempts: 10, maxAccuracy: 0.6 };

export class QuestionHistory {
  /** @param {import('mongodb').Collection} col */
  constructor(col) {
    this.col = col;
  }

  static id(userId, bankId) {
    return `${userId}:${bankId}`;
  }

  async record(userId, examId, q, correct, at = new Date()) {
    if (!q.bankId) return;
    await this.col.updateOne(
      { _id: QuestionHistory.id(userId, q.bankId) },
      {
        $setOnInsert: { userId, bankId: q.bankId, bookmarked: false },
        $set: {
          examId, lastAt: at, lastStatus: correct ? 'correct' : 'incorrect',
          topicId: q.topicId ?? null, subjectId: q.subjectId ?? null, difficulty: q.difficulty ?? null,
        },
        // $min: set on the first attempt, also when the row already exists
        // because the question was served (markServed) before it was answered.
        $min: { firstAt: at },
        $inc: { attempts: 1, correctCount: correct ? 1 : 0, wrongCount: correct ? 0 : 1 },
      },
      { upsert: true },
    );
  }

  /**
   * Practice sets: every question served counts as SEEN at once (not only
   * when answered). Served-only rows have attempts 0, so statistics, weak
   * topics and "attempted" lists (attempts > 0) are unchanged.
   */
  async markServed(userId, examId, questions, at = new Date()) {
    const ops = questions.filter((q) => q.bankId).map((q) => ({
      updateOne: {
        filter: { _id: QuestionHistory.id(userId, q.bankId) },
        update: {
          $setOnInsert: { userId, bankId: q.bankId, attempts: 0, correctCount: 0, wrongCount: 0, lastStatus: null, bookmarked: false },
          $set: { examId, lastSeenAt: at, topicId: q.topicId ?? null, subjectId: q.subjectId ?? null, difficulty: q.difficulty ?? null },
          $min: { firstSeenAt: at },
          $inc: { timesServed: 1 },
        },
        upsert: true,
      },
    }));
    if (ops.length) await this.col.bulkWrite(ops, { ordered: false });
  }

  /** Bank ids this student has seen (served or answered) in these topics. */
  async seenIn(userId, topicIds) {
    return this.ids(userId, { topicId: { $in: topicIds } });
  }

  /**
   * "Practice again" order for seen questions of these topics: wrong answers
   * first, then everything else, each by the time it was last seen (oldest first).
   */
  async repeatOrder(userId, topicIds) {
    const rows = await this.col
      .find({ userId, topicId: { $in: topicIds } }, { projection: { bankId: 1, lastStatus: 1, lastAt: 1, lastSeenAt: 1 } })
      .toArray();
    const when = (r) => Math.max(new Date(r.lastAt ?? 0).getTime(), new Date(r.lastSeenAt ?? 0).getTime());
    return rows
      .sort((a, b) => (a.lastStatus === 'incorrect' ? 0 : 1) - (b.lastStatus === 'incorrect' ? 0 : 1) || when(a) - when(b))
      .map((r) => r.bankId);
  }

  /** Answered questions of a submitted test (unanswered ones are not "attempted"). */
  async recordSubmit(session, answers) {
    const at = new Date();
    for (const q of session.questions ?? []) {
      const picked = answers?.[q.id];
      if (!Number.isInteger(picked) || !q.bankId) continue;
      await this.record(session.userId, session.examId, q, picked === q.correctIndex, at);
    }
  }

  async setBookmark(userId, examId, q, bookmarked) {
    await this.col.updateOne(
      { _id: QuestionHistory.id(userId, q.bankId) },
      {
        $setOnInsert: { userId, bankId: q.bankId, attempts: 0, correctCount: 0, wrongCount: 0, lastStatus: null, firstAt: null, lastAt: null },
        $set: { examId, bookmarked, topicId: q.topicId ?? null, subjectId: q.subjectId ?? null, difficulty: q.difficulty ?? null, bookmarkedAt: new Date() },
      },
      { upsert: true },
    );
  }

  async ids(userId, filter = {}) {
    const rows = await this.col.find({ userId, ...filter }, { projection: { bankId: 1 } }).toArray();
    return rows.map((r) => r.bankId);
  }

  async bookmarkedOf(userId, bankIds) {
    const rows = await this.col.find({ userId, bankId: { $in: bankIds }, bookmarked: true }, { projection: { bankId: 1 } }).toArray();
    return new Set(rows.map((r) => r.bankId));
  }

  /** Totals + per subject / topic / difficulty, weak topics (enough attempts only). */
  async performance(userId, examId, weak = WEAK_DEFAULTS) {
    const match = { userId, examId, attempts: { $gt: 0 } };
    const group = (key) =>
      this.col
        .aggregate([
          { $match: match },
          { $group: { _id: key, questions: { $sum: 1 }, attempts: { $sum: '$attempts' }, correct: { $sum: '$correctCount' }, wrong: { $sum: '$wrongCount' } } },
        ])
        .toArray();
    const [all, bySubject, byTopic, byDifficulty, bookmarked, frequentlyWrong] = await Promise.all([
      group(null),
      group('$subjectId'),
      group('$topicId'),
      group('$difficulty'),
      this.col.countDocuments({ userId, examId, bookmarked: true }),
      this.col.countDocuments({ ...match, wrongCount: { $gte: 2 } }),
    ]);
    const shape = (r) => ({
      questions: r.questions, attempts: r.attempts, correct: r.correct, incorrect: r.wrong,
      accuracy: r.attempts ? r.correct / r.attempts : null,
    });
    const t = all[0] ?? { questions: 0, attempts: 0, correct: 0, wrong: 0 };
    const topics = byTopic.filter((r) => r._id).map((r) => ({ topicId: r._id, ...shape(r) }));
    return {
      total: shape(t),
      subjects: bySubject.filter((r) => r._id).map((r) => ({ subjectId: r._id, ...shape(r) })),
      topics,
      difficulties: byDifficulty.filter((r) => r._id).map((r) => ({ difficulty: r._id, ...shape(r) })),
      // Weak = enough attempts AND low accuracy (never from one or two questions).
      weakTopics: topics
        .filter((r) => r.attempts >= weak.minAttempts && r.accuracy < weak.maxAccuracy)
        .sort((a, b) => a.accuracy - b.accuracy)
        .map((r) => r.topicId),
      weakRule: weak,
      bookmarked,
      frequentlyWrong,
    };
  }
}

/** Feedback shown after an answer (answer key revealed only now). */
function feedback(q, selectedIndex) {
  return {
    questionId: q.id,
    selectedIndex,
    correct: selectedIndex === q.correctIndex,
    correctIndex: q.correctIndex,
    explanation: q.explanation ?? '',
    steps: q.steps ?? [],
    formula: q.formula ?? null,
    concept: q.concept ?? null,
    tip: q.tip ?? null,
    wrongReasons: q.wrongReasons ?? null,
  };
}

function summaryOf(session) {
  const answered = Object.values(session.learn?.answers ?? {});
  const correct = answered.filter((a) => a.correct).length;
  return {
    total: session.questions.length,
    attempted: answered.length,
    correct,
    incorrect: answered.length - correct,
    accuracy: answered.length ? correct / answered.length : null,
  };
}

export function registerLearnRoutes(api, { requireAuth, httpError, bank, bankCol, practice, history, toPublicSession, weak = WEAK_DEFAULTS, subscription = null }) {
  const examOr404 = (id) => {
    const exam = findExam(id);
    if (!exam) throw httpError(404, 'Unknown exam');
    return exam;
  };
  // Learning-only subjects have no bank pools; Practice keeps its existing subjects.
  const subjectsOf = (examId) => (getSyllabus(examId)?.subjects ?? []).filter((s) => !s.learningOnly);

  /** Public learn session: no answers, except feedback for questions already answered. */
  async function publicLearn(s) {
    const marks = await history.bookmarkedOf(s.userId, s.questions.map((q) => q.bankId).filter(Boolean));
    const answers = s.learn?.answers ?? {};
    return {
      ...toPublicSession(s),
      learn: {
        mode: s.learn.mode,
        stage: s.learn.stage ?? null,
        language: s.learn.language,
        repeats: s.learn.repeats ?? 0,
        finishedAt: s.learn.finishedAt ?? null,
        bookmarks: s.questions.filter((q) => marks.has(q.bankId)).map((q) => q.id),
        feedback: Object.fromEntries(
          Object.entries(answers).map(([qid, a]) => [qid, feedback(s.questions.find((q) => q.id === qid), a.selectedIndex)]),
        ),
        summary: summaryOf(s),
      },
    };
  }

  // Selector data: stages (official only), subjects → chapters with approved counts.
  api.get('/learn/options', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), language: z.enum(['en', 'hi']).default('en'), stage: z.string().max(40).optional() }).parse(req.query);
    const exam = examOr404(q.examId);
    const subjects = subjectsOf(exam.id);
    const counts = await bank.eligibleCounts({ topicIds: subjects.flatMap((s) => s.topics.map((t) => t.id)), language: q.language, examId: exam.id, stage: q.stage ?? null });
    const n = (id) => counts.get(id)?.total ?? 0;
    res.json({
      examId: exam.id,
      stages: examStages(exam.id),
      difficulties: ['easy', 'medium', 'hard', 'mixed'],
      modes: LEARN_MODES,
      subjects: subjects.map((s) => ({
        id: s.id,
        name: s.name,
        available: s.topics.reduce((a, t) => a + n(t.id), 0),
        topics: s.topics.map((t) => ({ id: t.id, name: t.name, available: n(t.id) })),
      })),
    });
  });

  const StartBody = z.object({
    examId: z.string().max(60),
    mode: z.enum(LEARN_MODES),
    stage: z.string().max(40).optional(),
    subjectId: z.string().max(60).optional(),
    topicIds: z.array(z.string().max(80)).max(60).default([]),
    // 'chapter' mode: the ONE selected final-level leaf (project-wide rule);
    // a flat topic is accepted only for a subject without a syllabus tree.
    nodeId: z.string().max(160).optional(),
    selection: LeafSelection.optional(),
    difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('mixed'),
    language: z.enum(['en', 'hi']).default('en'),
    count: z.number().int().min(1).max(50).default(10),
    // Student chose to revise questions they have already attempted.
    allowRepeat: z.boolean().default(false),
  });

  api.post('/learn/start', requireAuth, async (req, res) => {
    const body = StartBody.parse(req.body);
    const exam = examOr404(body.examId);
    const stage = body.stage ?? null;
    if (stage && !examStages(exam.id).some((s) => s.id === stage)) throw httpError(400, 'Unknown stage for this exam', 'BAD_STAGE');
    const userId = req.user._id;
    const subjects = subjectsOf(exam.id);
    const topicInfo = new Map(subjects.flatMap((s) => s.topics.map((t) => [t.id, { topic: t, subject: s }])));

    let picked = [];
    let repeats = 0;
    if (body.mode === 'wrong' || body.mode === 'bookmarked') {
      // Revision of the student's own list (already attempted by definition).
      const filter = body.mode === 'wrong' ? { examId: exam.id, lastStatus: 'incorrect' } : { examId: exam.id, bookmarked: true };
      const ids = await history.ids(userId, filter);
      if (ids.length === 0) throw httpError(409, body.mode === 'wrong' ? 'No wrong answers to revise yet.' : 'No bookmarked questions yet.', 'LEARN_EMPTY');
      const match = { _id: { $in: ids }, $and: [hasLang(body.language)], ...ELIGIBLE, ...scopeFilter({ examId: exam.id, stage }) };
      if (body.difficulty !== 'mixed') match.difficulty = body.difficulty;
      if (body.topicIds.length) match.topicId = { $in: body.topicIds };
      const docs = await bankCol.aggregate([{ $match: match }, { $sample: { size: body.count } }]).toArray();
      if (docs.length === 0) throw httpError(409, 'None of those questions match this language / level.', 'LEARN_EMPTY');
      picked = docs.map((d) => fromDoc(d, body.language));
      repeats = picked.length;
    } else {
      let topicIds;
      // Leaf scope (chapter mode): the leaf (direct) + its ancestors and the
      // chapter's untagged questions (inherited); never siblings.
      let leafScope = null;
      if (body.mode === 'chapter' && body.nodeId) {
        // Single-leaf request: validated (one leaf, right hierarchy).
        const one = singleLeaf(exam, subjects, { nodeIds: [body.nodeId], subjectId: body.subjectId ?? null, selection: body.selection ?? null });
        const path = one.tree.pathOf(one.nodeId);
        topicIds = [one.tree.practiceTopic(exam.id, path[0].nodeId).id];
        leafScope = { nodeIds: [one.nodeId], inheritedNodeIds: path.slice(0, -1).map((p) => p.nodeId), includeUntagged: true };
      } else if (body.mode === 'chapter') {
        // Chapter-level practice pools (flat topics) stay until every flat
        // topic is mapped to tree leaves (see report, 2026-12-02).
        topicIds = body.topicIds;
      } else if (body.mode === 'subject') topicIds = subjects.find((s) => s.id === body.subjectId)?.topics.map((t) => t.id) ?? [];
      else if (body.mode === 'mixed') topicIds = body.subjectId
        ? subjects.find((s) => s.id === body.subjectId)?.topics.map((t) => t.id) ?? []
        : [...topicInfo.keys()];
      else {
        const perf = await history.performance(userId, exam.id, weak);
        topicIds = perf.weakTopics;
        if (topicIds.length === 0) {
          throw Object.assign(httpError(409, `No weak topics yet: a topic needs at least ${weak.minAttempts} attempts first.`, 'NO_WEAK_TOPICS'), { details: weak });
        }
      }
      if (!topicIds.length) throw httpError(400, 'Select a subject or chapter');
      if (topicIds.some((id) => !topicInfo.has(id))) throw httpError(400, 'Unknown chapter for this exam');
      // Free plan: a chosen chapter must be free; subject / mixed / weak sets
      // use only the free chapters (PRO_REQUIRED when none is left).
      if (subscription) {
        if (body.mode === 'chapter') subscription.assertOpen(req.user, exam.id, body.nodeId ? [body.nodeId] : topicIds, body.subjectId ?? null);
        else {
          const open = topicIds.filter((id) => subscription.canOpen(req.user, exam.id, id));
          if (!open.length) subscription.assertOpen(req.user, exam.id, topicIds);
          topicIds = open;
        }
      }

      const attempted = await history.ids(userId, { examId: exam.id, attempts: { $gt: 0 } });
      const difficulty = body.difficulty === 'mixed' ? null : body.difficulty;
      const base = { topicIds, difficulty, language: body.language, eligibleOnly: true, examId: exam.id, stage, ...(leafScope ?? {}) };
      picked = await bank.pick({ ...base, count: body.count, excludeIds: attempted });
      if (picked.length < body.count && body.allowRepeat) {
        const again = await bank.pick({ ...base, count: body.count - picked.length, excludeIds: picked.map((q) => q.bankId) });
        repeats = again.length;
        picked = [...picked, ...again];
      }
      if (picked.length === 0) {
        // Never promise new questions that do not exist: say so, offer revision.
        const total = await bank.availability({ topicIds, difficulty, language: body.language, examId: exam.id, stage }).then((a) => a.total);
        const code = total > 0 ? 'UNSEEN_EXHAUSTED' : 'BANK_EMPTY';
        const msg = total > 0
          ? 'You have attempted every stored question for this selection. Revise earlier questions or choose another topic.'
          : 'No approved questions for this selection yet.';
        throw Object.assign(httpError(409, msg, code), { details: { available: total, unseen: 0, requested: body.count } });
      }
    }

    const questions = picked.map((q) => {
      const info = topicInfo.get(q.topicId);
      return { ...q, topicName: info?.topic.name ?? q.topicId, subjectId: q.subjectId ?? info?.subject.id ?? null, subjectName: info?.subject.name ?? null };
    });
    const session = await practice.createSession({
      userId,
      exam,
      subjects: [...new Set(questions.map((q) => q.subjectName).filter(Boolean))],
      topics: [...new Set(questions.map((q) => q.topicName))],
      difficulty: body.difficulty,
      requestedCount: body.count,
      questions,
      isPreview: false,
      questionSource: 'bank',
      timeLimitSeconds: null, // learning mode: no timer
      learn: { mode: body.mode, stage, language: body.language, repeats, answers: {}, finishedAt: null },
    });
    const out = await publicLearn(session);
    // Fewer than asked: the client tells the student honestly (no padding).
    res.status(201).json({ ...out, shortBy: Math.max(0, body.count - questions.length) });
  });

  async function learnSession(req) {
    const s = await practice.findSession(req.user._id, req.params.sessionId);
    if (!s?.learn) throw httpError(404, 'Practice session not found');
    return s;
  }

  api.get('/learn/performance', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60) }).parse(req.query);
    const exam = examOr404(q.examId);
    const perf = await history.performance(req.user._id, exam.id, weak);
    const names = new Map(subjectsOf(exam.id).flatMap((s) => [[s.id, s.name], ...s.topics.map((t) => [t.id, t.name])]));
    const named = (rows, key) => rows.map((r) => ({ ...r, name: names.get(r[key]) ?? r[key] }));
    res.json({ ...perf, subjects: named(perf.subjects, 'subjectId'), topics: named(perf.topics, 'topicId'), weakTopics: perf.weakTopics.map((id) => ({ topicId: id, name: names.get(id) ?? id })) });
  });

  // Resume: answered questions come back with their feedback.
  api.get('/learn/:sessionId', requireAuth, async (req, res) => {
    res.json(await publicLearn(await learnSession(req)));
  });

  // One answer → instant feedback. Answering again returns the first answer (no double count).
  api.post('/learn/:sessionId/answer', requireAuth, async (req, res) => {
    const body = z.object({ questionId: z.string().max(80), selectedIndex: z.number().int().min(0).max(9) }).parse(req.body);
    const s = await learnSession(req);
    const q = s.questions.find((x) => x.id === body.questionId);
    if (!q) throw httpError(404, 'Question not found');
    if (body.selectedIndex >= q.options.length) throw httpError(400, 'Option out of range');
    const prev = s.learn.answers?.[q.id];
    if (prev) return res.json(feedback(q, prev.selectedIndex));
    const correct = body.selectedIndex === q.correctIndex;
    // Atomic first-answer-wins (parallel taps record once).
    const { modifiedCount } = await practice.sessions.updateOne(
      { _id: s._id, userId: s.userId, [`learn.answers.${q.id}`]: { $exists: false } },
      { $set: { [`learn.answers.${q.id}`]: { selectedIndex: body.selectedIndex, correct, at: new Date() } } },
    );
    if (modifiedCount === 1) await history.record(s.userId, s.examId, q, correct);
    else {
      const fresh = await practice.findSession(s.userId, s._id);
      return res.json(feedback(q, fresh.learn.answers[q.id].selectedIndex));
    }
    res.json(feedback(q, body.selectedIndex));
  });

  api.post('/learn/:sessionId/finish', requireAuth, async (req, res) => {
    const s = await learnSession(req);
    if (!s.learn.finishedAt) await practice.sessions.updateOne({ _id: s._id, userId: s.userId }, { $set: { 'learn.finishedAt': new Date() } });
    res.json(summaryOf(s));
  });

  api.post('/learn/:sessionId/bookmark', requireAuth, async (req, res) => {
    const body = z.object({ questionId: z.string().max(80), bookmarked: z.boolean() }).parse(req.body);
    const s = await learnSession(req);
    const q = s.questions.find((x) => x.id === body.questionId);
    if (!q?.bankId) throw httpError(404, 'Question not found');
    await history.setBookmark(s.userId, s.examId, q, body.bookmarked);
    res.json({ questionId: q.id, bookmarked: body.bookmarked });
  });
}

/** Session question in [language] (shared reader: new and legacy records). */
function fromDoc(d, language) {
  const { validation: _v, visual, ...q } = fromBankDoc(d, language);
  return { ...q, formula: q.formula ?? null, steps: q.steps ?? [], concept: q.concept ?? null, tip: q.tip ?? null, wrongReasons: q.wrongReasons ?? null, ...(visual ? { visual } : {}) };
}
