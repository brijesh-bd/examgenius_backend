import crypto from 'node:crypto';

import { subjectNameIn, topicNameIn } from './localNames.js';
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

  async createSession({ userId, exam, subjects, topics, difficulty, requestedCount, questions, isPreview, retryOf = null, setId = null, questionSource = null, timeLimitSeconds = undefined, mock = null, learn = null, lang = null, practiceAgain = null, topicIds = null, subjectIds = null, target = null }) {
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
      // Language the test was started in ('en' / 'hi'; null for older sets).
      // Questions keep both languages in `i18n` when the bank has them.
      ...(lang ? { lang } : {}),
      // Practice again: { repeats, unseen } when the set repeats seen questions.
      ...(practiceAgain ? { practiceAgain } : {}),
      // Ids behind `topics` / `subjects` (names shown in the test language).
      ...(topicIds ? { topicIds } : {}),
      ...(subjectIds ? { subjectIds } : {}),
      // Practice: what was chosen ({ scope: 'topic' | 'node', id, subjectId, name, nameHi }), for links back to it.
      ...(target ? { target } : {}),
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

  /**
   * Answers so far of an unsubmitted practice set (resume + "stopped at 6/10"
   * on Home). Mock tests use saveProgress. Returns false if not found / submitted.
   */
  async savePracticeProgress(userId, sessionId, { answers, current = 0 }, now = new Date()) {
    if (await this.findResultBySession(userId, sessionId)) return false;
    const { matchedCount } = await this.sessions.updateOne(
      { _id: sessionId, userId, mock: null, learn: { $exists: false } },
      { $set: { progress: { answers, current, savedAt: now } } },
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
      // Same review in every language the question has (result ?lang=).
      ...(q.i18n && Object.keys(q.i18n).length ? {
        i18n: Object.fromEntries(Object.entries(q.i18n).map(([l, t]) => [l, {
          question: t.question, options: t.options, explanation: t.explanation, steps: t.steps ?? [],
          concept: t.concept ?? null, tip: t.tip ?? null,
          wrongReason: picked !== null && !ok ? (t.wrongReasons?.[picked] ?? null) : null,
        }])),
      } : {}),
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
    lang: session.lang ?? null,
    ...(session.topicIds ? { topicIds: session.topicIds } : {}),
    ...(session.subjectIds ? { subjectIds: session.subjectIds } : {}),
    topicStats: [...topicTotals.values()],
    subjectStats: [...subjectTotals.values()].map((x) => ({ ...x, score: round2(x.score), maxScore: round2(x.maxScore) })),
    mockKind: session.mock?.kind ?? null,
  };
}

// ── Public JSON shapes (match the app's fromJson) ──────────────────────────

/** Session for the app: NO correctIndex / explanation. */
/** Text of question [q] in [lang] when it has that language, else as stored. */
function inLang(q, lang) {
  const t = lang ? q.i18n?.[lang] : null;
  return t ? { ...t, lang } : { question: q.question, options: q.options, lang: q.lang ?? null };
}

/**
 * Session for the app, in [lang] (default: the language it was started in).
 * Question ids never change with the language.
 */
export function toPublicSession(s, lang = null) {
  const L = lang ?? s.lang ?? null;
  return {
    sessionId: s._id,
    setId: s.setId ?? null,
    examId: s.examId,
    examName: s.examName,
    subjects: namesIn(L, s.subjects, s.subjectIds, subjectNameIn),
    topics: namesIn(L, s.topics, s.topicIds, topicNameIn),
    difficulty: s.difficulty,
    requestedCount: s.requestedCount,
    timeLimitSeconds: s.timeLimitSeconds,
    isPreview: s.isPreview,
    questionSource: s.questionSource ?? null,
    // Mock tests only: kind, sections and marking (never answers).
    mock: s.mock ? { ...s.mock, sections: s.mock.sections?.map((sec) => ({ ...sec, name: subjectNameIn(L, sec.subjectId, sec.name) })) } : null,
    // Saved state of an interrupted mock test (resume).
    progress: s.progress ?? null,
    lang: L,
    // Set repeats questions the student has seen (whole pool done): wrong ones first.
    practiceAgain: s.practiceAgain ?? null,
    // Server clock of a timed mock test (absent for practice / older tests).
    ...(s.endsAt ? { clock: { ...mockClock(s), serverNow: new Date().toISOString() } } : {}),
    questions: s.questions.map((q) => ({
      ...publicText(q, L),
      id: q.id,
      topicId: q.topicId,
      topicName: topicNameIn(L, q.topicId, q.topicName),
      nodeId: q.nodeId ?? null,
      ...(q.subjectId ? { subjectId: q.subjectId, subjectName: subjectNameIn(L, q.subjectId, q.subjectName ?? null) } : {}),
      ...(q.section ? { section: subjectNameIn(L, q.subjectId, q.section) } : {}),
      // Language subject (English / Hindi Language): its text stays in this language.
      ...(q.fixedLang ? { fixedLang: q.fixedLang } : {}),
      ...(q.marks != null ? { marks: q.marks, negative: q.negative ?? 0 } : {}),
      // Chart / table data the question needs (Data Interpretation); absent otherwise.
      ...(q.visual ? { visual: q.visual } : {}),
    })),
  };
}

function publicText(q, lang) {
  const t = inLang(q, lang);
  return {
    question: t.question,
    options: t.options,
    // Language of this question's text, and every language it can be shown in.
    lang: t.lang,
    languages: q.i18n ? Object.keys(q.i18n) : (q.lang ? [q.lang] : []),
  };
}

/** Names in [lang] when the ids are known (older records keep their names). */
function namesIn(lang, names, ids, nameIn) {
  if (!lang || !Array.isArray(ids) || !Array.isArray(names) || ids.length !== names.length) return names;
  return names.map((n, i) => nameIn(lang, ids[i], n));
}

export function toPublicResult(r, lang = null) {
  const L = lang ?? r.lang ?? null;
  return {
    resultId: r._id,
    sessionId: r.sessionId,
    examName: r.examName,
    subjects: namesIn(L, r.subjects, r.subjectIds, subjectNameIn),
    topics: namesIn(L, r.topics, r.topicIds, topicNameIn),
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
    lang: L,
    reviews: r.reviews.map((v) => {
      const t = L ? v.i18n?.[L] : null;
      return {
        ...v,
        ...(t ? { ...t, lang: L } : {}),
        topicName: topicNameIn(L, v.topicId, v.topicName),
        ...(v.subjectId ? { subjectName: subjectNameIn(L, v.subjectId, v.subjectName), section: v.section ? subjectNameIn(L, v.subjectId, v.section) : v.section } : {}),
      };
    }),
    topicStats: (r.topicStats ?? []).map((t) => ({ ...t, topicName: topicNameIn(L, t.topicId, t.topicName) })),
    subjectStats: (r.subjectStats ?? []).map((x) => ({ ...x, subjectName: subjectNameIn(L, x.subjectId, x.subjectName) })),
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
