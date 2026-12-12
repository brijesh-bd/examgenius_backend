// Universal mock tests (every exam in the catalog, no exam-specific code).
//
// Questions come ONLY from the shared bank's approved pool — mock tests never
// call the AI. Tests run on the existing practice engine: a mock is a
// practice session + a Library set with `mock` metadata (kind, sections,
// marking). Submit / results / retake use the existing endpoints.
import crypto from 'node:crypto';
import { z } from 'zod';

import { findExam, getSyllabus } from './examService.js';
import { findMockPattern, mockPatterns, subjectMarking } from '../data/examPatterns.js';
import { toPublicSession } from './practiceStore.js';
import { mockClock, negativeMarksOf, ruleAnalysis } from './mockSession.js';
import { toPublicSet } from './libraryStore.js';
import { resolvePattern } from './paperBank.js';
import { inLanguage, languageViolations } from './questionBank.js';
import { subjectNameIn, topicNameIn } from './localNames.js';
import { languageModeOf } from '../data/subjectLanguage.js';
import { chapterTestDefaults, examTreeSubjects, syllabusFor } from '../data/syllabusTrees/index.js';
import { logAi, stepTimer } from './aiLog.js';

export const MOCK_KINDS = ['full', 'subject', 'chapter', 'custom'];
/** Default level mix for "mixed" tests (configurable per call site). */
export const MIXED_DISTRIBUTION = { easy: 0.3, medium: 0.5, hard: 0.2 };
export const MOCK_LIMITS = { minCount: 5, maxCount: 200, minMinutes: 5, maxMinutes: 240 };
export const REPORT_REASONS = ['wrong_answer', 'unclear', 'wrong_language', 'wrong_topic', 'duplicate', 'other'];

const StartBody = z.object({
  examId: z.string().max(60),
  kind: z.enum(MOCK_KINDS),
  patternId: z.string().max(80).optional(),
  // Published paper from the Mock Paper Bank (full-length only).
  paperId: z.string().max(80).optional(),
  subjectIds: z.array(z.string().max(60)).max(20).default([]),
  topicIds: z.array(z.string().max(120)).max(100).default([]),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('mixed'),
  language: z.enum(['en', 'hi']).default('en'),
  count: z.number().int().min(MOCK_LIMITS.minCount).max(MOCK_LIMITS.maxCount).optional(),
  durationMinutes: z.number().int().min(MOCK_LIMITS.minMinutes).max(MOCK_LIMITS.maxMinutes).optional(),
  // Explicitly accept fewer questions than asked (never for full-length).
  acceptAvailable: z.boolean().default(false),
  requestKey: z.string().min(8).max(80).optional(),
});

const ProgressBody = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(9)).default({}),
  marked: z.array(z.string()).max(500).default([]),
  visited: z.array(z.string()).max(500).default([]),
  current: z.number().int().min(0).max(500).default(0),
  remainingSeconds: z.number().int().min(0).max(24 * 3600).nullable().default(null),
});

/** Level split of [count] for a difficulty choice. */
export function levelPlan(difficulty, count, mix = MIXED_DISTRIBUTION) {
  if (difficulty !== 'mixed') return [[difficulty, count]];
  const easy = Math.round(count * mix.easy);
  const hard = Math.round(count * mix.hard);
  return [['easy', easy], ['medium', count - easy - hard], ['hard', hard]].filter(([, n]) => n > 0);
}

/** The tree chapter whose practice topic is [topicId], as { topic, subject }, or null. */
function treeChapterTopic(exam, topicId) {
  for (const subject of getSyllabus(exam.id)?.subjects ?? []) {
    if (!examTreeSubjects(exam.id).includes(subject.id)) continue;
    const tree = syllabusFor(exam.id, subject.id);
    for (const c of tree.chapters(exam.id)) {
      const topic = tree.practiceTopic(exam.id, c.nodeId);
      if (topic?.id === topicId) return { topic, subject };
    }
  }
  return null;
}

export function registerMockRoutes(api, { requireAuth, httpError, isAdmin, bank, practice, library, reports, config, subscription = null, history = null, now = () => new Date(), analyzer = null, papers = null, aiTopUp = null, timingLog = null }) {
  // Learning-only subjects (Computer Networks, Physics, …) are not mock-test sections.
  const subjectsOf = (exam) => (getSyllabus(exam.id)?.subjects ?? []).filter((s) => !s.learningOnly);
  // Most questions the AI may write for ONE mock start (0 = bank only).
  const topUpMax = aiTopUp ? Math.max(0, config.ai?.mockAiTopUpMax ?? 0) : 0;

  /**
   * Stored questions first: when fewer than [count] approved questions of
   * this selection are NEW to the student, the AI writes the shortfall
   * (capped by MOCK_AI_TOPUP_MAX) into the shared bank before the test is
   * picked — every subject at once, in parallel batches. Best effort: if the
   * AI fails, the test is still built from stored questions (repeats allowed)
   * exactly as before. Returns how many questions were added.
   */
  async function topUpIfShort({ exam, groups, difficulty, language, seenIds, timer }) {
    if (!topUpMax) return 0;
    const short = await timer.step('unseenCount', () =>
      Promise.all(groups.map(async (g) => Math.max(0, g.count - (await bank.eligibleUnseenCount({ topicIds: g.topics.map((t) => t.id), difficulty, language, seenIds, examId: exam.id }))))),
    );
    let budget = topUpMax;
    const work = groups
      .map((g, i) => {
        const n = Math.min(short[i], budget);
        budget -= n;
        return { ...g, missing: n };
      })
      .filter((g) => g.missing > 0);
    if (!work.length) return 0;
    try {
      const added = await timer.step('aiTopUp', () =>
        Promise.all(work.map((g) => aiTopUp({ exam, subject: g.subject, topics: g.topics, difficulty, language, count: g.missing }))),
      );
      return added.reduce((a, n) => a + n, 0);
    } catch (err) {
      logAi(timingLog, 'mock_ai_topup', { outcome: 'error', examId: exam.id, missing: work.reduce((a, g) => a + g.missing, 0), code: err?.code ?? null, message: String(err?.message ?? '').slice(0, 200) });
      return 0;
    }
  }
  const practiceMarking = { marks: config.practice?.correctMark ?? 1, negative: config.practice?.negativeMark ?? 0.25 };

  function examOr404(examId) {
    const exam = findExam(examId);
    if (!exam) throw httpError(404, 'Unknown exam');
    return exam;
  }

  /** Approved questions for these topics: { total, easy, medium, hard }. */
  async function countFor(topicIds, language, counts = null, examId = null) {
    const map = counts ?? (await bank.eligibleCounts({ topicIds, language, examId }));
    const sum = { total: 0, easy: 0, medium: 0, hard: 0 };
    for (const id of topicIds) {
      const c = map.get(id);
      if (c) for (const k of Object.keys(sum)) sum[k] += c[k];
    }
    return sum;
  }
  const usable = (sum, difficulty) => (difficulty === 'mixed' ? sum.total : sum[difficulty]);

  /**
   * Picks [count] distinct questions for [topicIds]: questions the student has
   * not seen first (the level plan, then any level for a mixed test), and only
   * when those run out, seen ones: [repeatOrder] first (wrong answers, then
   * the ones seen longest ago), then any.
   */
  async function pickFor({ topicIds, difficulty, language, count, excludeIds, seenIds, examId = null, budget = undefined, mix = MIXED_DISTRIBUTION, repeatOrder = null }) {
    const picked = [];
    const exclude = () => [...excludeIds, ...picked.map((q) => q.bankId)];
    const take = async (level, n, extra) => {
      if (n > 0) picked.push(...(await bank.pickEligible({ topicIds, difficulty: level, language, count: n, excludeIds: exclude(), seenIds, examId, budget, ...extra })));
    };
    const anyLevel = difficulty === 'mixed' ? null : difficulty;
    for (const [level, n] of levelPlan(difficulty, count, mix)) await take(level, n, { unseenOnly: true });
    await take(anyLevel, count - picked.length, { unseenOnly: true });
    await take(anyLevel, count - picked.length, { repeatOrder });
    return picked;
  }

  function insufficient(details) {
    const err = httpError(409, `Only ${details.available} approved questions match (needed ${details.requested}).`, 'MOCK_INSUFFICIENT');
    return Object.assign(err, { details });
  }

  // ── Dashboard: patterns + subjects/chapters with approved counts ──────────
  api.get('/mock/dashboard', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), language: z.enum(['en', 'hi']).default('en') }).parse(req.query);
    const exam = examOr404(q.examId);
    const subjects = subjectsOf(exam);
    const allTopicIds = subjects.flatMap((s) => s.topics.map((t) => t.id));
    const counts = await bank.eligibleCounts({ topicIds: allTopicIds, language: q.language, examId: exam.id });
    const subjectRows = await Promise.all(
      subjects.map(async (s) => ({
        id: s.id,
        name: subjectNameIn(q.language, s.id, s.name),
        // Language subject: its questions stay in this language in every test.
        languageMode: languageModeOf(s.id),
        available: await countFor(s.topics.map((t) => t.id), q.language, counts),
        chapters: await Promise.all(
          s.topics.map(async (t) => ({ id: t.id, name: topicNameIn(q.language, t.id, t.name), available: await countFor([t.id], q.language, counts) })),
        ),
      })),
    );
    const paperRows = await publishedPapers(exam, q.language, req.user._id);
    const patterns = mockPatterns(exam).map((p) => ({
      ...p,
      sections: p.sections.map((sec) => {
        const subject = subjectRows.find((s) => s.id === sec.subjectId);
        return { ...sec, name: subjectNameIn(q.language, sec.subjectId, sec.name), languageMode: languageModeOf(sec.subjectId), available: subject?.available.total ?? 0 };
      }),
      // Published papers (Mock Paper Bank) with this student's attempt status.
      // A pattern that became unverified hides its papers.
      papers: p.available ? paperRows.filter((x) => x.patternId === p.id && x.patternVersion === p.version) : [],
    }));
    const active = await practice.findActiveMock(req.user._id, exam.id);
    const history = await library.listSets(req.user._id, {
      category: exam.categoryId, examId: exam.id, kind: 'mock', sort: 'latest', page: 1, pageSize: 5,
    });
    res.json({
      examId: exam.id,
      examName: exam.name,
      categoryId: exam.categoryId,
      language: q.language,
      patterns,
      subjects: subjectRows,
      totalAvailable: subjectRows.reduce((a, s) => a + s.available.total, 0),
      limits: MOCK_LIMITS,
      defaultMarking: subjectMarking(exam, subjects[0]?.id) ?? practiceMarking,
      activeSessionId: active?._id ?? null,
      recent: history.items.map(toPublicSet),
      recentTotal: history.total,
    });
  });

  /**
   * Published papers of an exam + language, each with the student's latest
   * attempt: not_attempted | in_progress | expired (time over, not yet
   * submitted — the app auto-submits it) | completed.
   */
  async function publishedPapers(exam, language, userId) {
    if (!papers) return [];
    const rows = [];
    for (const p of mockPatterns(exam)) rows.push(...(await papers.published(p.id, language)));
    if (!rows.length) return [];
    const sessions = await practice.sessions
      .find({ userId, 'mock.paperId': { $in: rows.map((r) => r._id) } }, { projection: { questions: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    const at = now();
    const out = [];
    for (const r of rows) {
      const mine = sessions.filter((s) => s.mock.paperId === r._id);
      let attempt = { status: 'not_attempted', attempts: 0, completed: 0, sessionId: null, resultId: null };
      if (mine.length) {
        const latest = mine[0];
        const result = await practice.findResultBySession(userId, latest._id);
        const done = await practice.results.countDocuments({ userId, sessionId: { $in: mine.map((s) => s._id) } });
        const status = result ? 'completed' : mockClock(latest, at).expired ? 'expired' : 'in_progress';
        attempt = { status, attempts: mine.length, completed: done, sessionId: latest._id, resultId: result?._id ?? null };
      }
      out.push({
        id: r._id, patternId: r.patternId, patternVersion: r.patternVersion, title: r.title, number: r.number, version: r.version,
        stage: r.stage, language: r.language, totalQuestions: r.totalQuestions, totalMarks: r.totalMarks,
        durationMinutes: r.durationMinutes, sectionalTiming: r.sectionalTiming, publishedAt: r.publishedAt, attempt,
      });
    }
    return out;
  }

  // ── Start ─────────────────────────────────────────────────────────────────
  const inflight = new Map();

  api.post('/mock/start', requireAuth, async (req, res) => {
    const body = StartBody.parse(req.body);
    const exam = examOr404(body.examId);
    const userId = req.user._id;

    // Idempotent per requestKey (double tap / network retry → same test).
    if (body.requestKey) {
      const flightKey = `${userId}:${body.requestKey}`;
      if (inflight.has(flightKey)) await inflight.get(flightKey).catch(() => {});
      const prev = await library.findByRequestKey(userId, body.requestKey);
      if (prev) {
        const s = await practice.findSession(userId, prev.sessionId);
        if (s) return res.status(201).json(toPublicSession(s));
      }
      const work = limited(req.user, body, exam, () => start(body, exam, userId));
      inflight.set(flightKey, work);
      try {
        return res.status(201).json(toPublicSession(await work));
      } finally {
        inflight.delete(flightKey);
      }
    }
    res.status(201).json(toPublicSession(await limited(req.user, body, exam, () => start(body, exam, userId))));
  });

  /**
   * Plan rules: Free = chapter / custom tests of free chapters only, no
   * subject tests, and plans.free.fullMocksTotal full-length tests per
   * account (PRO_REQUIRED; given back if the test fails). Tests of an open
   * chapter are unlimited.
   */
  async function limited(user, body, exam, fn) {
    if (subscription && body.kind !== 'full') {
      const ids = body.kind === 'subject' || !body.topicIds.length ? body.subjectIds : body.topicIds;
      // A whole subject (or no chapter named) is never a free chapter: '*' is locked on Free, open on Pro.
      subscription.assertOpen(user, exam.id, body.kind === 'subject' || !ids.length ? ['*'] : ids);
    }
    const full = subscription && body.kind === 'full' ? await subscription.reserveFullMock(user) : null;
    try {
      return await fn();
    } catch (err) {
      await subscription?.releaseFullMock(full);
      throw err;
    }
  }

  async function start(body, exam, userId) {
    // Where the time goes (one `mock_start` log line per test).
    const timer = stepTimer();
    let aiAdded = 0;
    try {
      const session = await startTimed(body, exam, userId, timer, (n) => (aiAdded += n));
      timer.done(timingLog, 'mock_start', { outcome: 'ok', examId: exam.id, kind: body.kind, questions: session.questions?.length ?? null, aiAdded });
      return session;
    } catch (err) {
      timer.done(timingLog, 'mock_start', { outcome: 'error', examId: exam.id, kind: body.kind, code: err.code ?? null, aiAdded });
      throw err;
    }
  }

  async function startTimed(body, exam, userId, timer, noteAdded) {
    const subjects = subjectsOf(exam);
    const subjectById = new Map(subjects.map((s) => [s.id, s]));
    const topicInfo = new Map(subjects.flatMap((s) => s.topics.map((t) => [t.id, { topic: t, subject: s }])));
    if (body.kind === 'chapter') {
      // Chapters that exist only in the concept tree (no flat topic), and chapters
      // of learning-only subjects, have a test of their own too.
      for (const id of body.topicIds) {
        const found = topicInfo.has(id) ? null : treeChapterTopic(exam, id);
        if (!found) continue;
        topicInfo.set(id, found);
        subjectById.set(found.subject.id, found.subject);
      }
    }
    const seenIds = await timer.step('seen', () => bank.seenBy(userId));
    // One on-demand translation budget for the whole test (15 questions / 20 s).
    const budget = bank.budget ? bank.budget() : undefined;
    const topicsFor = (subject, ids = subject.topics.map((t) => t.id)) =>
      ids.map((id) => ({ id, name: topicInfo.get(id).topic.name, subjectName: subject.name, subjectId: subject.id }));
    let questions = [];
    let timeLimitSeconds;
    let sections;
    let patternId = null;
    let fullMeta = {};

    const tag = (q, subject, marking, section = null) => ({
      ...q,
      topicName: topicInfo.get(q.topicId)?.topic.name ?? q.topicId,
      subjectId: subject.id,
      subjectName: subject.name,
      section,
      marks: marking.marks,
      negative: marking.negative,
    });

    if (body.paperId) {
      // Published paper: every student gets the same frozen questions, in
      // their own session (own answers, clock and result).
      if (body.kind !== 'full') throw httpError(400, 'A paper is a full-length test', 'BAD_KIND');
      const paper = papers ? await papers.get(body.paperId) : null;
      if (!paper || paper.status !== 'published' || paper.examId !== exam.id) {
        throw httpError(404, 'This mock test is not available any more.', 'PAPER_UNAVAILABLE');
      }
      const { pattern } = resolvePattern(paper.patternId);
      if (!pattern?.available || pattern.version !== paper.patternVersion) {
        throw Object.assign(
          httpError(409, 'A verified full-length pattern is not available for this exam yet.', 'PATTERN_UNAVAILABLE'),
          { details: { reason: pattern?.unavailableReason ?? 'PATTERN_CHANGED' } },
        );
      }
      patternId = paper.patternId;
      // Bilingual paper: the SAME questions in the student's language (scores
      // comparable). An older single-language paper keeps its own language.
      const langs = paper.languages ?? [paper.language];
      if (!langs.includes(body.language)) body.language = paper.language;
      questions = paper.questions.map(({ aiGenerated: _a, ...q }) => inLanguage(q, body.language));
      timeLimitSeconds = paper.durationMinutes * 60;
      sections = paper.sections.map((s) => ({ name: s.name, subjectId: s.subjectId, questions: s.questions, minutes: s.minutes, marksPerQuestion: s.marksPerQuestion, negativePerQuestion: s.negativePerQuestion }));
      fullMeta = {
        stage: paper.stage,
        sectionalTiming: paper.sectionalTiming && paper.sections.every((s) => s.minutes > 0)
          && paper.sections.reduce((a, s) => a + s.minutes, 0) === paper.durationMinutes,
        patternVersion: paper.patternVersion,
        totalQuestions: paper.totalQuestions,
        source: paper.source,
        paperId: paper._id,
        paperVersion: paper.version,
        paperTitle: paper.title,
      };
    } else if (body.kind === 'full') {
      const pattern = body.patternId ? findMockPattern(exam, body.patternId) : mockPatterns(exam).find((p) => p.available);
      if (!pattern || !pattern.available) {
        throw Object.assign(
          httpError(409, 'A verified full-length pattern is not available for this exam yet.', 'PATTERN_UNAVAILABLE'),
          { details: { reason: pattern?.unavailableReason ?? 'NO_PATTERN' } },
        );
      }
      patternId = pattern.id;
      // Too few NEW questions in a section: the AI writes the shortfall first (capped).
      noteAdded(
        await topUpIfShort({
          exam,
          groups: pattern.sections.map((sec) => ({ subject: subjectById.get(sec.subjectId), topics: topicsFor(subjectById.get(sec.subjectId)), count: sec.questions })),
          difficulty: body.difficulty,
          language: body.language,
          seenIds,
          timer,
        }),
      );
      // Check every section first: never a silently incomplete full-length test.
      const perSection = await timer.step('count', () =>
        Promise.all(
          pattern.sections.map(async (sec) => {
            const subject = subjectById.get(sec.subjectId);
            const sum = await countFor(subject.topics.map((t) => t.id), body.language, null, exam.id);
            return { name: sec.name, subjectId: sec.subjectId, requested: sec.questions, available: sum.total };
          }),
        ),
      );
      if (perSection.some((s) => s.available < s.requested)) {
        throw insufficient({
          kind: 'full',
          requested: pattern.totalQuestions,
          available: perSection.reduce((a, s) => a + Math.min(s.available, s.requested), 0),
          sections: perSection,
        });
      }
      // Sections of different subjects never share a question: pick them all at
      // once. (Two sections of one subject: one after another, so no repeats.)
      const distinct = new Set(pattern.sections.map((s) => s.subjectId)).size === pattern.sections.length;
      const pickSection = (sec, excludeIds) =>
        pickFor({
          topicIds: subjectById.get(sec.subjectId).topics.map((t) => t.id),
          difficulty: body.difficulty,
          language: body.language,
          count: sec.questions,
          excludeIds,
          seenIds,
          examId: exam.id,
          budget,
        });
      const pickedPerSection = await timer.step('pick', async () => {
        if (distinct) return Promise.all(pattern.sections.map((sec) => pickSection(sec, [])));
        const out = [];
        for (const sec of pattern.sections) out.push(await pickSection(sec, out.flat().map((q) => q.bankId)));
        return out;
      });
      pattern.sections.forEach((sec, i) => {
        const picked = pickedPerSection[i];
        if (picked.length < sec.questions) throw insufficient({ kind: 'full', requested: pattern.totalQuestions, available: questions.length + picked.length, sections: perSection });
        questions.push(...picked.map((q) => tag(q, subjectById.get(sec.subjectId), { marks: sec.marksPerQuestion, negative: sec.negativePerQuestion }, sec.name)));
      });
      timeLimitSeconds = pattern.durationMinutes * 60;
      sections = pattern.sections.map((s) => ({ name: s.name, subjectId: s.subjectId, questions: s.questions, minutes: s.minutes, marksPerQuestion: s.marksPerQuestion, negativePerQuestion: s.negativePerQuestion }));
      fullMeta = {
        stage: pattern.stage,
        // Section timers only where the official pattern has them for every section.
        sectionalTiming: pattern.sectionalTiming && pattern.sections.every((s) => s.minutes > 0)
          && pattern.sections.reduce((a, s) => a + s.minutes, 0) === pattern.durationMinutes,
        patternVersion: pattern.version,
        totalQuestions: pattern.totalQuestions,
        source: pattern.source,
      };
    } else {
      // subject: one subject (all chapters); chapter: chapters of one subject;
      // custom: any subjects and/or chapters.
      let topicIds;
      if (body.kind === 'subject') {
        if (body.subjectIds.length !== 1) throw httpError(400, 'Select one subject');
        const s = subjectById.get(body.subjectIds[0]);
        if (!s) throw httpError(400, 'Unknown subject');
        topicIds = s.topics.map((t) => t.id);
      } else if (body.kind === 'chapter') {
        if (body.topicIds.length < 1) throw httpError(400, 'Select a chapter');
        topicIds = body.topicIds;
        if (new Set(topicIds.map((id) => topicInfo.get(id)?.subject.id)).size !== 1) throw httpError(400, 'Chapters must belong to one subject');
      } else {
        // A subject with some chapters picked = only those chapters; otherwise the whole subject.
        const picked = new Set(body.topicIds);
        const fromSubjects = body.subjectIds.flatMap((id) => {
          const ids = subjectById.get(id)?.topics.map((t) => t.id) ?? [];
          return ids.some((t) => picked.has(t)) ? [] : ids;
        });
        topicIds = [...new Set([...fromSubjects, ...body.topicIds])];
        if (topicIds.length === 0) throw httpError(400, 'Select at least one subject or chapter');
      }
      if (topicIds.some((id) => !topicInfo.has(id))) throw httpError(400, 'Unknown chapter for this exam');
      // A chapter with its own test defaults (e.g. Digital Logic: 40 = 10/15/15, +1/−0.25).
      const defaults = body.kind === 'chapter' && topicIds.length === 1 ? chapterTestDefaults(exam.id, topicIds[0]) : null;
      const mix = defaults?.levels
        ? Object.fromEntries(Object.entries(defaults.levels).map(([k, n]) => [k, n / defaults.count]))
        : MIXED_DISTRIBUTION;
      const markingOf = (sid) => defaults?.marking ?? subjectMarking(exam, sid) ?? practiceMarking;
      const count = body.count ?? defaults?.count ?? 25;
      // Another attempt repeats seen questions, mistakes first.
      const repeatOrder = history ? await history.repeatOrder(userId, topicIds) : null;
      // Too few stored questions: the AI writes the shortfall first (per subject, in
      // parallel). Already seen ones count as stored: attempts are unlimited, and a
      // repeated test must not ask the AI every time.
      const bySubjectIds = new Map();
      for (const id of topicIds) {
        const sid = topicInfo.get(id).subject.id;
        bySubjectIds.set(sid, [...(bySubjectIds.get(sid) ?? []), id]);
      }
      noteAdded(
        await topUpIfShort({
          exam,
          groups: [...bySubjectIds].map(([sid, ids]) => ({
            subject: subjectById.get(sid),
            topics: topicsFor(subjectById.get(sid), ids),
            count: Math.ceil((count * ids.length) / topicIds.length),
          })),
          difficulty: body.difficulty,
          language: body.language,
          seenIds: [],
          timer,
        }),
      );
      const sum = await timer.step('count', () => countFor(topicIds, body.language, null, exam.id));
      const have = usable(sum, body.difficulty);
      if (have < count && !(body.acceptAvailable && have >= MOCK_LIMITS.minCount)) {
        throw insufficient({ kind: body.kind, requested: count, available: have, byLevel: sum });
      }
      const target = Math.min(count, have);
      // Spread across subjects in proportion to how many chapters each has.
      const bySubject = new Map();
      for (const id of topicIds) {
        const sid = topicInfo.get(id).subject.id;
        bySubject.set(sid, [...(bySubject.get(sid) ?? []), id]);
      }
      const groups = [...bySubject];
      let remaining = target;
      for (const [i, [sid, ids]] of groups.entries()) {
        const share = i === groups.length - 1 ? remaining : Math.round((target * ids.length) / topicIds.length);
        const picked = await pickFor({ topicIds: ids, difficulty: body.difficulty, language: body.language, count: share, excludeIds: questions.map((q) => q.bankId), seenIds, examId: exam.id, budget, mix, repeatOrder });
        const subject = subjectById.get(sid);
        questions.push(...picked.map((q) => tag(q, subject, markingOf(sid))));
        remaining -= picked.length;
      }
      // A subject came up short: top up from the whole selection.
      if (questions.length < target) {
        const more = await pickFor({ topicIds, difficulty: body.difficulty, language: body.language, count: target - questions.length, excludeIds: questions.map((q) => q.bankId), seenIds, examId: exam.id, budget, repeatOrder });
        for (const q of more) {
          const subject = topicInfo.get(q.topicId).subject;
          questions.push(tag(q, subject, markingOf(subject.id)));
        }
      }
      if (questions.length < Math.min(target, MOCK_LIMITS.minCount) || questions.length === 0) {
        throw insufficient({ kind: body.kind, requested: count, available: questions.length, byLevel: sum });
      }
      timeLimitSeconds = (body.durationMinutes ?? Math.max(MOCK_LIMITS.minMinutes, Math.ceil((questions.length * (config.practice?.secondsPerQuestion ?? 60)) / 60))) * 60;
      sections = groups.map(([sid]) => ({ name: subjectById.get(sid).name, subjectId: sid, questions: questions.filter((q) => q.subjectId === sid).length, minutes: null }));
    }

    // Language rule: every question in the test language, except language-subject
    // questions (English section in a Hindi test). Never a mixed test.
    const wrongLang = languageViolations(questions.filter((q) => q.lang), body.language);
    if (wrongLang.length) {
      throw Object.assign(httpError(409, 'Some questions of this test are not available in your language yet. Please try again shortly.', 'MOCK_LANGUAGE'), {
        details: { language: body.language, missing: wrongLang.map((q) => q.bankId) },
      });
    }

    // Full-length tests keep pattern order (section by section); others are shuffled by the bank already.
    const usedSubjects = [...new Map(questions.map((q) => [q.subjectId, q.subjectName]))];
    const usedTopics = [...new Set(questions.map((q) => q.topicId))].map((id) => topicInfo.get(id));
    const mock = {
      kind: body.kind,
      patternId,
      // Full-length only: stage, sectional timing, pattern version and sources used (history reproducibility).
      ...fullMeta,
      language: body.language,
      difficulty: body.difficulty,
      sections,
      totalMarks: Math.round(questions.reduce((a, q) => a + q.marks, 0) * 100) / 100,
      marking: [...new Set(questions.map((q) => `${q.marks}/${q.negative}`))].map((m) => {
        const [marks, negative] = m.split('/').map(Number);
        return { marks, negative };
      }),
    };
    // Chapter / subject tests: how many questions the student has met before.
    const seen = new Set(seenIds);
    const repeats = body.kind === 'full' ? 0 : questions.filter((q) => seen.has(q.bankId)).length;
    const setId = crypto.randomUUID();
    const difficulty = body.difficulty === 'mixed' ? 'mixed' : body.difficulty;
    const session = await practice.createSession({
      setId,
      userId,
      exam,
      subjects: usedSubjects.map(([, name]) => name),
      topics: usedTopics.map((t) => t.topic.name),
      difficulty,
      requestedCount: questions.length,
      isPreview: false,
      questionSource: 'bank',
      questions: questions.map((q) => ({ ...q, id: crypto.randomUUID() })),
      timeLimitSeconds,
      mock,
      practiceAgain: repeats > 0 ? { repeats, unseen: questions.length - repeats } : null,
      lang: body.language,
      topicIds: usedTopics.map((t) => t.topic.id),
      subjectIds: usedSubjects.map(([id]) => id),
    });
    const { set, created } = await library.createSet({
      id: setId,
      userId,
      requestKey: body.requestKey ?? null,
      exam,
      subjects: usedSubjects.map(([id, name]) => ({ id, name })),
      topics: usedTopics.map((t) => ({ id: t.topic.id, name: t.topic.name, subjectId: t.subject.id })),
      difficulty,
      language: body.language,
      questions: session.questions,
      sessionId: session._id,
      source: { bank: questions.length, ai: 0 },
      mock,
      timeLimitSeconds,
    });
    if (!created) return practice.findSession(userId, set.sessionId);
    return session;
  }

  // ── Autosave / resume ─────────────────────────────────────────────────────
  api.put('/mock/sessions/:sessionId/progress', requireAuth, async (req, res) => {
    const body = ProgressBody.parse(req.body);
    const ok = await practice.saveProgress(req.user._id, req.params.sessionId, body, now());
    if (ok === 'expired') throw httpError(409, 'Time is over for this test. Your last saved answers will be submitted.', 'MOCK_EXPIRED');
    if (!ok) throw httpError(409, 'This test is closed or was not found', 'MOCK_CLOSED');
    res.status(204).end();
  });

  // ── Post-submit analysis + Quick Revision recommendations ────────────────
  // Built only from the student's own submitted result. Rule-based always;
  // an AI summary is added when the server has an analyzer (never required).
  api.get('/mock/results/:resultId/analysis', requireAuth, async (req, res) => {
    const result = await practice.findResult(req.user._id, req.params.resultId);
    if (!result || !result.mockKind) throw httpError(404, 'Mock test result not found');
    const session = await practice.findSession(req.user._id, result.sessionId);
    const rules = ruleAnalysis(result, { timeLimitSeconds: session?.timeLimitSeconds ?? null });
    const recommendations = rules.weakTopics.map((t) => ({
      topicId: t.topicId,
      topicName: t.topicName,
      subjectId: t.subjectId,
      subjectName: t.subjectName,
      incorrect: t.incorrect,
      attempted: t.attempted,
      accuracy: t.accuracy,
      reason: t.accuracy === 0 ? 'ALL_WRONG' : 'LOW_ACCURACY',
    }));
    let ai = result.mockAnalysis ?? null;
    if (!ai && analyzer) {
      try {
        ai = await analyzer.analyze({ examName: result.examName, overall: rules.overall, subjects: rules.subjects, weakTopics: rules.weakTopics, insights: rules.insights });
        // Cached on the result (additive field) so the AI is asked once per attempt.
        await practice.results.updateOne({ _id: result._id, userId: req.user._id }, { $set: { mockAnalysis: ai } });
      } catch (err) {
        console.warn(`[mock-analysis] AI unavailable, rule-based only: ${err?.message ?? err}`);
        ai = null;
      }
    }
    res.json({
      resultId: result._id,
      examId: session?.examId ?? null,
      negativeMarks: negativeMarksOf(result),
      ...rules,
      recommendations,
      ai,
      source: ai ? 'ai' : 'rules',
    });
  });

  api.get('/mock/sessions/:sessionId', requireAuth, async (req, res) => {
    const s = await practice.findSession(req.user._id, req.params.sessionId);
    if (!s || !s.mock) throw httpError(404, 'Mock test not found');
    if (await practice.findResultBySession(req.user._id, s._id)) throw httpError(409, 'This test was already submitted', 'MOCK_CLOSED');
    res.json(toPublicSession(s));
  });

  api.get('/mock/history', requireAuth, async (req, res) => {
    const q = z.object({
      examId: z.string().max(60),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(50).default(20),
    }).parse(req.query);
    const exam = examOr404(q.examId);
    const page = await library.listSets(req.user._id, { category: exam.categoryId, examId: exam.id, kind: 'mock', sort: 'latest', page: q.page, pageSize: q.pageSize });
    res.json({ ...page, items: page.items.map(toPublicSet) });
  });

  // ── Reporting (student) and moderation (admin) ───────────────────────────
  api.post('/mock/questions/report', requireAuth, async (req, res) => {
    const body = z.object({
      sessionId: z.string().max(80),
      questionId: z.string().max(80),
      reason: z.enum(REPORT_REASONS),
      comment: z.string().trim().max(500).optional(),
    }).parse(req.body);
    const s = await practice.findSession(req.user._id, body.sessionId);
    const q = s?.questions.find((x) => x.id === body.questionId);
    if (!q?.bankId) throw httpError(404, 'Question not found');
    // Reports are private (who reported is never copied to the shared bank).
    await reports.updateOne(
      { bankId: q.bankId, userId: req.user._id },
      { $set: { reason: body.reason, comment: body.comment ?? null, updatedAt: new Date() }, $setOnInsert: { _id: crypto.randomUUID(), createdAt: new Date() } },
      { upsert: true },
    );
    await bank.noteReport(q.bankId, await reports.countDocuments({ bankId: q.bankId }));
    res.status(204).end();
  });

  api.get('/admin/questions', requireAuth, async (req, res) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'ADMIN_ONLY');
    const q = z.object({
      status: z.enum(['pending', 'reported', 'needs_review', 'approved', 'rejected']).default('pending'),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(req.query);
    const page = await bank.listForReview(q);
    const ids = page.items.map((d) => d._id);
    const rows = await reports.aggregate([{ $match: { bankId: { $in: ids } } }, { $group: { _id: '$bankId', reasons: { $push: '$reason' } } }]).toArray();
    const reasons = new Map(rows.map((r) => [r._id, r.reasons]));
    res.json({
      ...page,
      items: page.items.map(({ fingerprint: _f, textKey: _t, ...d }) => ({ id: d._id, ...d, _id: undefined, reportReasons: reasons.get(d._id) ?? [] })),
    });
  });

  api.post('/admin/questions/:id/review', requireAuth, async (req, res) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'ADMIN_ONLY');
    const body = z.object({ action: z.enum(['approve', 'reject']), correctIndex: z.number().int().min(0).max(9).optional() }).parse(req.body);
    let doc;
    try {
      doc = await bank.review(req.params.id, { action: body.action, correctIndex: body.correctIndex ?? null, reviewer: req.user._id });
    } catch (err) {
      throw httpError(400, err.message, 'BAD_REVIEW');
    }
    if (!doc) throw httpError(404, 'Question not found');
    res.json({ id: doc._id, status: doc.status, correctIndex: doc.correctIndex });
  });
}
