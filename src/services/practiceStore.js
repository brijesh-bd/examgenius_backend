import crypto from 'node:crypto';

import { timingFor, effectiveAnswers, mockClock } from './mockSession.js';

/**
 * Practice sessions, results and saved sets in MongoDB.
 *
 * A session document holds the full questions INCLUDING correctIndex and
 * explanations. `toPublicSession` strips those before anything is sent to the
 * app, so answers are only revealed in the scored result.
 */
export class PracticeStore {
  constructor({ sessions, results, saved }, practiceConfig) {
    this.sessions = sessions;
    this.results = results;
    this.saved = saved;
    this.cfg = practiceConfig;
  }

  // ── Sessions ──────────────────────────────────────────────────────────────

  async createSession({ userId, exam, subjects, topics, difficulty, requestedCount, questions, isPreview, retryOf = null, setId = null, questionSource = null, timeLimitSeconds = undefined, mock = null, learn = null }) {
    const session = {
      _id: crypto.randomUUID(),
      userId,
      examId: exam.id,
      examName: exam.name,
      subjects,
      topics,
      difficulty,
      requestedCount,
      isPreview,
      retryOf,
      setId, // Library set this test belongs to (null for partial retries)
      questionSource, // "bank" | "ai" (null for retries / older sets)
      timeLimitSeconds:
        timeLimitSeconds !== undefined
          ? timeLimitSeconds
          : questions.length ? questions.length * this.cfg.secondsPerQuestion : null,
      // Mock tests: { kind, sections, marking, patternSource }; null for practice.
      mock,
      // Learning practice: { mode, stage, language, answers, finishedAt }; null otherwise.
      ...(learn ? { learn } : {}),
      questions,
      createdAt: new Date(),
    };
    // Mock tests: the server owns the clock (startedAt / endsAt), set when the
    // student's confirmed start creates the session. Practice is unchanged.
    if (mock) Object.assign(session, timingFor(session.createdAt, session.timeLimitSeconds));
    await this.sessions.insertOne(session);
    return session;
  }

  findSession(userId, sessionId) {
    return this.sessions.findOne({ _id: sessionId, userId });
  }

  /**
   * Autosave of a running mock test (answers, review marks, visited, time
   * left). Ignored once the test is submitted. Returns false if not found.
   */
  async saveProgress(userId, sessionId, progress, now = new Date()) {
    if (await this.findResultBySession(userId, sessionId)) return false;
    const session = await this.sessions.findOne({ _id: sessionId, userId, mock: { $ne: null } });
    if (!session) return false;
    let saved = progress;
    if (session.endsAt) {
      // Past the deadline (+grace): nothing changes any more; submit uses the last save.
      if (mockClock(session, now).closed) return 'expired';
      // Closed / not-yet-open sections keep their server-side answers.
      saved = { ...progress, answers: effectiveAnswers(session, progress.answers, now) };
    }
    const { matchedCount } = await this.sessions.updateOne(
      { _id: sessionId, userId, mock: { $ne: null } },
      { $set: { progress: { ...saved, savedAt: now } } },
    );
    return matchedCount > 0;
  }

  /** Latest unsubmitted mock test of this exam with time left (resume). */
  async findActiveMock(userId, examId, maxAgeHours = 48) {
    const since = new Date(Date.now() - maxAgeHours * 3600_000);
    const rows = await this.sessions
      .find({ userId, examId, mock: { $ne: null }, createdAt: { $gte: since } })
      .sort({ createdAt: -1 })
      .limit(5)
      .toArray();
    for (const s of rows) {
      if (await this.findResultBySession(userId, s._id)) continue;
      // Server-timed test: returned even when expired so the app can finish (auto-submit) it.
      if (s.endsAt) return s;
      const left = s.progress?.remainingSeconds ?? s.timeLimitSeconds;
      if (left == null || left > 0) return s;
    }
    return null;
  }

  // ── Results ───────────────────────────────────────────────────────────────

  findResultBySession(userId, sessionId) {
    return this.results.findOne({ sessionId, userId });
  }

  findResult(userId, resultId) {
    return this.results.findOne({ _id: resultId, userId });
  }

  /** Scores and stores once per session; a repeat submit returns the first result. */
  async submit(session, { answers, timeTakenSeconds, autoSubmitted }) {
    const existing = await this.findResultBySession(session.userId, session._id);
    if (existing) return existing;

    const result = {
      _id: `res_${session._id}`,
      userId: session.userId,
      ...scoreSession(session, answers, this.cfg),
      timeTakenSeconds: Math.max(0, Math.round(timeTakenSeconds)),
      autoSubmitted: Boolean(autoSubmitted),
      completedAt: new Date(),
    };
    try {
      await this.results.insertOne(result);
    } catch (err) {
      // Two submits raced: the unique index on sessionId kept the first one.
      if (err?.code === 11000) return this.findResultBySession(session.userId, session._id);
      throw err;
    }
    return result;
  }

  /** Per-topic totals across all of a student's results (weak-topic practice). */
  topicStats(userId) {
    return this.results
      .aggregate([
        { $match: { userId } },
        { $unwind: "$topicStats" },
        {
          $group: {
            _id: "$topicStats.topicId",
            topicName: { $last: "$topicStats.topicName" },
            total: { $sum: "$topicStats.total" },
            correct: { $sum: "$topicStats.correct" },
          },
        },
        { $project: { _id: 0, topicId: "$_id", topicName: 1, total: 1, correct: 1 } },
      ])
      .toArray();
  }

  recentResults(userId, limit = 50) {
    return this.results.find({ userId }).sort({ completedAt: -1 }).limit(limit).toArray();
  }

  // ── Saved practice ────────────────────────────────────────────────────────

  /** Idempotent per (student, result). */
  async save(userId, result) {
    const doc = { _id: `saved_${result._id}`, userId, resultId: result._id, savedAt: new Date() };
    try {
      await this.saved.insertOne(doc);
      return doc;
    } catch (err) {
      if (err?.code === 11000) return this.saved.findOne({ userId, resultId: result._id });
      throw err;
    }
  }

  async listSaved(userId) {
    const saved = await this.saved.find({ userId }).sort({ savedAt: -1 }).toArray();
    const results = await this.results
      .find({ _id: { $in: saved.map((s) => s.resultId) }, userId })
      .toArray();
    const byId = new Map(results.map((r) => [r._id, r]));
    return saved.filter((s) => byId.has(s.resultId)).map((s) => ({ saved: s, result: byId.get(s.resultId) }));
  }

  async isSaved(userId, resultId) {
    return (await this.saved.countDocuments({ userId, resultId }, { limit: 1 })) > 0;
  }

  countSaved(userId) {
    return this.saved.countDocuments({ userId });
  }

  async deleteSaved(userId, id) {
    const { deletedCount } = await this.saved.deleteOne({ _id: id, userId });
    return deletedCount > 0;
  }
}

// ── Scoring ─────────────────────────────────────────────────────────────────

/**
 * Marking: +correctMark per correct, −negativeMark per incorrect, 0 skipped.
 * Accuracy = correct ÷ attempted. Unknown ids / out-of-range options are ignored.
 */
export function scoreSession(session, answers, { correctMark = 1, negativeMark = 0.25 } = {}) {
  let correct = 0;
  let incorrect = 0;
  const topicTotals = new Map();
  const subjectTotals = new Map();
  const reviews = [];
  let score = 0;
  let maxScore = 0;

  for (const q of session.questions) {
    let picked = answers?.[q.id];
    if (!Number.isInteger(picked) || picked < 0 || picked >= q.options.length) picked = null;
    const ok = picked === q.correctIndex;
    if (picked !== null) ok ? correct++ : incorrect++;
    // Per-question marks (mock tests, from the exam pattern) or the default scheme.
    const plus = q.marks ?? correctMark;
    const minus = q.negative ?? negativeMark;
    maxScore += plus;
    if (picked !== null) score += ok ? plus : -minus;
    if (q.subjectId) {
      const sj = subjectTotals.get(q.subjectId) ??
        { subjectId: q.subjectId, subjectName: q.subjectName ?? q.subjectId, total: 0, correct: 0, incorrect: 0, score: 0, maxScore: 0 };
      sj.total++;
      sj.maxScore += plus;
      if (picked !== null) {
        if (ok) { sj.correct++; sj.score += plus; } else { sj.incorrect++; sj.score -= minus; }
      }
      subjectTotals.set(q.subjectId, sj);
    }

    const t = topicTotals.get(q.topicId) ?? { topicId: q.topicId, topicName: q.topicName, total: 0, correct: 0 };
    t.total++;
    if (ok) t.correct++;
    topicTotals.set(q.topicId, t);

    reviews.push({
      questionId: q.id,
      topicId: q.topicId,
      topicName: q.topicName,
      nodeId: q.nodeId ?? null,
      question: q.question,
      // The same chart / table the student saw (review shows it again).
      ...(q.visual ? { visual: q.visual } : {}),
      options: q.options,
      correctIndex: q.correctIndex,
      selectedIndex: picked,
      explanation: q.explanation,
      formula: q.formula ?? null,
      steps: q.steps ?? [],
      concept: q.concept ?? null,
      tip: q.tip ?? null,
      wrongReason: picked !== null && !ok ? (q.wrongReasons?.[picked] ?? null) : null,
      subjectId: q.subjectId ?? null,
      subjectName: q.subjectName ?? null,
      section: q.section ?? null,
      marks: q.marks ?? null,
      negative: q.negative ?? null,
    });
  }
  const round2 = (x) => Math.round(x * 100) / 100;

  const total = session.questions.length;
  const attempted = correct + incorrect;
  return {
    sessionId: session._id,
    examName: session.examName,
    subjects: session.subjects,
    topics: session.topics,
    difficulty: session.difficulty,
    total,
    correct,
    incorrect,
    unattempted: total - attempted,
    score: round2(score),
    maxScore: round2(maxScore),
    accuracy: attempted === 0 ? 0 : correct / attempted,
    reviews,
    topicStats: [...topicTotals.values()],
    subjectStats: [...subjectTotals.values()].map((x) => ({ ...x, score: round2(x.score), maxScore: round2(x.maxScore) })),
    mockKind: session.mock?.kind ?? null,
  };
}

// ── Public JSON shapes (match the app's fromJson) ──────────────────────────

/** Session for the app: NO correctIndex / explanation. */
export function toPublicSession(s) {
  return {
    sessionId: s._id,
    setId: s.setId ?? null,
    examId: s.examId,
    examName: s.examName,
    subjects: s.subjects,
    topics: s.topics,
    difficulty: s.difficulty,
    requestedCount: s.requestedCount,
    timeLimitSeconds: s.timeLimitSeconds,
    isPreview: s.isPreview,
    questionSource: s.questionSource ?? null,
    // Mock tests only: kind, sections and marking (never answers).
    mock: s.mock ?? null,
    // Saved state of an interrupted mock test (resume).
    progress: s.progress ?? null,
    // Server clock of a timed mock test (absent for practice / older tests).
    ...(s.endsAt ? { clock: { ...mockClock(s), serverNow: new Date().toISOString() } } : {}),
    questions: s.questions.map((q) => ({
      id: q.id,
      topicId: q.topicId,
      topicName: q.topicName,
      nodeId: q.nodeId ?? null,
      ...(q.subjectId ? { subjectId: q.subjectId, subjectName: q.subjectName ?? null } : {}),
      ...(q.section ? { section: q.section } : {}),
      ...(q.marks != null ? { marks: q.marks, negative: q.negative ?? 0 } : {}),
      question: q.question,
      // Chart / table data the question needs (Data Interpretation); absent otherwise.
      ...(q.visual ? { visual: q.visual } : {}),
      options: q.options,
    })),
  };
}

export function toPublicResult(r) {
  return {
    resultId: r._id,
    sessionId: r.sessionId,
    examName: r.examName,
    subjects: r.subjects,
    topics: r.topics,
    difficulty: r.difficulty,
    total: r.total,
    correct: r.correct,
    incorrect: r.incorrect,
    unattempted: r.unattempted,
    score: r.score,
    maxScore: r.maxScore,
    accuracy: r.accuracy,
    timeTakenSeconds: r.timeTakenSeconds,
    completedAt: new Date(r.completedAt).toISOString(),
    autoSubmitted: r.autoSubmitted,
    reviews: r.reviews,
    topicStats: r.topicStats,
    subjectStats: r.subjectStats ?? [],
    mockKind: r.mockKind ?? null,
  };
}

export function toPublicSaved({ saved, result }) {
  return {
    id: saved._id,
    savedAt: new Date(saved.savedAt).toISOString(),
    result: toPublicResult(result),
  };
}
