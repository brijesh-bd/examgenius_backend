// Full-length mock tests: server-authoritative timing, sectional windows,
// frozen answers after a deadline, and the post-submit performance analysis.
//
// Only sessions that carry `endsAt` (created after this module shipped) are
// governed here. Older mock sessions and every practice session keep their
// previous behaviour unchanged.

import { GeminiJsonClient } from './geminiClient.js';

/** Network slack for the last autosave / submit after a deadline. */
export const GRACE_MS = 30_000;

const ms = (d) => (d instanceof Date ? d.getTime() : new Date(d).getTime());

/** Timing fields stored on a new mock session (start = confirmed start on the server). */
export function timingFor(now, timeLimitSeconds) {
  if (!timeLimitSeconds) return {};
  return { startedAt: now, endsAt: new Date(ms(now) + timeLimitSeconds * 1000) };
}

/**
 * Section windows for an officially sectional-timed pattern: sections run in
 * pattern order, each for its own minutes. [] for overall-timer tests.
 */
export function sectionWindows(session) {
  const m = session.mock;
  if (!m?.sectionalTiming || !session.startedAt) return [];
  let t = ms(session.startedAt);
  return (m.sections ?? []).map((s, index) => {
    const start = t;
    t += (s.minutes ?? 0) * 60_000;
    return { index, name: s.name, start, end: t };
  });
}

/** The section a question belongs to (questions are stored in pattern order). */
function sectionIndexOf(session, qIndex) {
  let upto = 0;
  const secs = session.mock?.sections ?? [];
  for (let i = 0; i < secs.length; i++) {
    upto += secs[i].questions;
    if (qIndex < upto) return i;
  }
  return secs.length - 1;
}

/** Clock state of a mock session at [now]. */
export function mockClock(session, now = new Date()) {
  if (!session.endsAt) return { governed: false };
  const t = ms(now);
  const windows = sectionWindows(session);
  const current = windows.findIndex((w) => t >= w.start && t < w.end);
  return {
    governed: true,
    startedAt: new Date(session.startedAt).toISOString(),
    endsAt: new Date(session.endsAt).toISOString(),
    expired: t >= ms(session.endsAt),
    closed: t >= ms(session.endsAt) + GRACE_MS,
    remainingSeconds: Math.max(0, Math.ceil((ms(session.endsAt) - t) / 1000)),
    sectionIndex: windows.length ? (current === -1 ? windows.length - 1 : current) : null,
    sectionEndsAt: windows.length && current !== -1 ? new Date(windows[current].end).toISOString() : null,
  };
}

/**
 * Which answers the client may still change at [now]:
 *   - after the deadline (+grace): none — the last saved answers are final;
 *   - sectional timing: only the open section (closed ones are frozen, later
 *     ones have not started);
 *   - otherwise: all.
 * Frozen questions keep the answer saved on the server.
 */
export function effectiveAnswers(session, clientAnswers = {}, now = new Date()) {
  if (!session.endsAt) return clientAnswers;
  const t = ms(now);
  const saved = session.progress?.answers ?? {};
  const closed = t >= ms(session.endsAt) + GRACE_MS;
  const windows = sectionWindows(session);
  const out = {};
  session.questions.forEach((q, i) => {
    let editable = !closed;
    if (editable && windows.length) {
      const w = windows[sectionIndexOf(session, i)];
      editable = t >= w.start - GRACE_MS && t < w.end + GRACE_MS;
    }
    const v = editable ? clientAnswers[q.id] : saved[q.id];
    if (Number.isInteger(v)) out[q.id] = v;
  });
  return out;
}

/** Time actually used, measured on the server (never more than the limit). */
export function serverTimeTaken(session, now = new Date()) {
  if (!session.startedAt) return null;
  const used = Math.round((ms(now) - ms(session.startedAt)) / 1000);
  return Math.max(0, Math.min(used, session.timeLimitSeconds ?? used));
}

// ── Analysis ─────────────────────────────────────────────────────────────────

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

/**
 * Rule-based analysis of ONE submitted attempt. Every statement is derived
 * from the result's own numbers; nothing is assumed about the student.
 */
export function ruleAnalysis(result, { timeLimitSeconds = null } = {}) {
  const attempted = result.correct + result.incorrect;
  const subjects = (result.subjectStats ?? []).map((s) => {
    const att = s.correct + s.incorrect;
    return {
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      total: s.total,
      attempted: att,
      correct: s.correct,
      incorrect: s.incorrect,
      accuracy: pct(s.correct, att),
      attemptRate: pct(att, s.total),
      score: s.score,
      maxScore: s.maxScore,
    };
  });
  // Topic accuracy from reviews (topicStats has no incorrect/attempted split).
  const topics = new Map();
  for (const r of result.reviews ?? []) {
    const t = topics.get(r.topicId) ?? { topicId: r.topicId, topicName: r.topicName, subjectId: r.subjectId, subjectName: r.subjectName, total: 0, attempted: 0, correct: 0, incorrect: 0 };
    t.total++;
    if (r.selectedIndex != null) {
      t.attempted++;
      r.selectedIndex === r.correctIndex ? t.correct++ : t.incorrect++;
    }
    topics.set(r.topicId, t);
  }
  const topicRows = [...topics.values()].map((t) => ({ ...t, accuracy: pct(t.correct, t.attempted) }));

  const weakSubjects = subjects.filter((s) => s.attempted > 0 && s.accuracy < 60).map((s) => s.subjectId);
  const strongSubjects = subjects.filter((s) => s.attempted >= 3 && s.accuracy >= 80).map((s) => s.subjectId);
  const weakTopics = topicRows
    .filter((t) => t.incorrect >= 1 && (t.accuracy < 60 || t.incorrect >= 2))
    .sort((a, b) => b.incorrect - a.incorrect || a.accuracy - b.accuracy)
    .slice(0, 8);
  const skippedTopics = topicRows.filter((t) => t.attempted === 0 && t.total >= 2).slice(0, 5);

  const insights = [];
  const overallAccuracy = pct(result.correct, attempted);
  const attemptRate = pct(attempted, result.total);
  if (attempted === 0) insights.push({ code: 'NO_ATTEMPTS' });
  else {
    if (overallAccuracy < 60) insights.push({ code: 'LOW_ACCURACY', value: overallAccuracy });
    if (overallAccuracy >= 80) insights.push({ code: 'HIGH_ACCURACY', value: overallAccuracy });
    if (attemptRate < 70) insights.push({ code: 'LOW_ATTEMPT_RATE', value: attemptRate });
    const lost = negativeMarksOf(result);
    if (lost > 0) insights.push({ code: 'NEGATIVE_MARKS', value: lost });
  }
  let timeUsedPct = null;
  if (timeLimitSeconds) {
    timeUsedPct = pct(result.timeTakenSeconds, timeLimitSeconds);
    if (result.autoSubmitted) insights.push({ code: 'TIME_RAN_OUT' });
    else if (timeUsedPct < 50 && attemptRate < 90) insights.push({ code: 'FINISHED_EARLY', value: timeUsedPct });
  }
  return {
    overall: { accuracy: overallAccuracy, attemptRate, timeUsedPct },
    subjects,
    weakSubjects,
    strongSubjects,
    weakTopics,
    skippedTopics,
    insights,
  };
}

/** Negative marks lost in a result (from per-question marking in the reviews). */
export function negativeMarksOf(result) {
  let lost = 0;
  for (const r of result.reviews ?? []) {
    if (r.selectedIndex != null && r.selectedIndex !== r.correctIndex) lost += r.negative ?? 0;
  }
  return Math.round(lost * 100) / 100;
}

// ── Optional AI summary ──────────────────────────────────────────────────────

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    tips: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'tips'],
};

/**
 * AI writer for the post-test summary. It only sees the computed numbers of
 * the attempt (no question text, no user data). null without an AI key —
 * the analysis endpoint then serves the rule-based analysis alone.
 */
export function createMockAnalyzer(aiConfig, { fetchImpl = fetch, log = console } = {}) {
  if (!aiConfig?.geminiApiKey) return null;
  const client = new GeminiJsonClient({ apiKey: aiConfig.geminiApiKey, timeoutMs: 45_000, fetchImpl, log });
  return {
    async analyze(facts) {
      const { json } = await client.generate({
        models: aiConfig.geminiModels ?? [],
        label: 'mock-analysis',
        systemPrompt: 'You are an exam coach for Indian government exams. Use ONLY the numbers given. Never invent scores, topics or habits that are not in the data.',
        prompt: `Write a short performance summary (max 80 words) and 3-5 concrete improvement tips for this full-length mock test attempt.\nDATA:\n${JSON.stringify(facts)}`,
        schema: ANALYSIS_SCHEMA,
        temperature: 0.2,
        maxOutputTokens: 1024,
        validate: (raw) => {
          if (typeof raw?.summary !== 'string' || !raw.summary.trim() || raw.summary.length > 900) throw new Error('bad summary');
          if (!Array.isArray(raw.tips) || raw.tips.length < 1) throw new Error('no tips');
          return { summary: raw.summary.trim(), tips: raw.tips.filter((t) => typeof t === 'string' && t.trim()).slice(0, 6) };
        },
      });
      return json;
    },
  };
}
