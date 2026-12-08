// Full-length mock test patterns, built from examPatterns.research.json
// (official notifications; every entry carries its sources and caveats).
//
// Rules:
//   - Only `verified: true` patterns can start a full-length mock.
//   - Every section must map to a syllabus subject of that exam, otherwise
//     the pattern is shown but disabled (e.g. SSC JE engineering part).
//   - Adding an exam = adding a JSON entry; the mock engine is unchanged.
import { createRequire } from 'node:module';

import { getSyllabus } from '../services/examService.js';

const require = createRequire(import.meta.url);
const RESEARCH = require('./examPatterns.research.json');

/**
 * How `negativeMarks` in the research file is expressed:
 *   'absolute' — marks deducted per wrong answer (SSC, RRB).
 *   'fraction' — share of that question's marks (IBPS / SBI: "one fourth").
 */
const NEGATIVE_MODE = { banking: 'fraction' };

/** Per-section penalty where one figure does not fit all sections. */
const SECTION_NEGATIVE = {
  // SSC MTS 2025 para 14.5: no negative marking in Session-I, 1 mark in Session-II.
  ssc_mts: { quant: 0, reasoning: 0 },
};

const round = (x) => Math.round(x * 10000) / 10000;

function build(entry, exam) {
  const subjects = new Map((getSyllabus(exam.id)?.subjects ?? []).map((s) => [s.id, s]));
  const mode = NEGATIVE_MODE[exam.categoryId] ?? 'absolute';
  const perQuestionMark = entry.totalMarks && entry.totalQuestions ? entry.totalMarks / entry.totalQuestions : 1;
  const problems = [];
  if (!entry.verified) problems.push('NOT_VERIFIED');
  // Structure verified but the marking scheme is not (e.g. IBPS/SBI penalty):
  // never run a full-length test on assumed marking.
  if (entry.verified && entry.negativeVerified === false) problems.push('MARKING_NOT_VERIFIED');
  if (!entry.sections?.length || !entry.durationMinutes) problems.push('NO_SECTIONS');
  const sections = (entry.sections ?? []).map((s) => {
    const subject = s.subjectId ? subjects.get(s.subjectId) : null;
    if (!subject) problems.push('UNMAPPED_SECTION');
    const marks = round((s.marks ?? s.questions * perQuestionMark) / s.questions);
    const neg = SECTION_NEGATIVE[exam.id]?.[s.subjectId] ?? entry.negativeMarks ?? 0;
    return {
      name: s.name,
      subjectId: subject?.id ?? null,
      subjectName: subject?.name ?? null,
      questions: s.questions,
      marksPerQuestion: marks,
      negativePerQuestion: round(mode === 'fraction' ? neg * marks : neg),
      minutes: s.minutes ?? null,
    };
  });
  const id = `${entry.examId}:${String(entry.stage).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  return {
    id,
    examId: exam.id,
    stage: entry.stage,
    name: `${exam.name} — ${entry.stage}`,
    durationMinutes: entry.durationMinutes ?? null,
    totalQuestions: entry.totalQuestions ?? null,
    totalMarks: entry.totalMarks ?? (sections.reduce((a, s) => a + s.marksPerQuestion * s.questions, 0) || null),
    sectionalTiming: Boolean(entry.sectionalTiming),
    sections,
    verified: Boolean(entry.verified),
    available: problems.length === 0,
    unavailableReason: [...new Set(problems)][0] ?? null,
    // Every reason it cannot start yet (admin: what to fix), in check order.
    problems: [...new Set(problems)],
    source: {
      urls: entry.sourceUrls ?? [],
      title: entry.sourceTitle ?? null,
      note: entry.sourceNote ?? '',
      caveats: entry.caveats ?? '',
      examYear: entry.examYear ?? null,
      verifiedOn: entry.verifiedOn ?? null,
    },
    // Bumped whenever an entry's figures change; stored on every attempt.
    version: entry.patternVersion ?? 1,
    languages: entry.languages ?? ['en', 'hi'],
  };
}

/** All full-length patterns of an exam (several stages possible), [] if none. */
export function mockPatterns(exam) {
  return RESEARCH.filter((e) => e.examId === exam.id).map((e) => build(e, exam));
}

export function findMockPattern(exam, patternId) {
  return mockPatterns(exam).find((p) => p.id === patternId) ?? null;
}

/**
 * Marking for subject / chapter / custom tests: the exam's first usable
 * pattern section for that subject, else the first section, else null
 * (caller falls back to the app-wide practice marking).
 */
export function subjectMarking(exam, subjectId) {
  // Only fully verified patterns (structure + marking) set the marks.
  const usable = mockPatterns(exam).filter((p) => p.available);
  for (const p of usable) {
    const s = p.sections.find((x) => x.subjectId === subjectId);
    if (s) return { marks: s.marksPerQuestion, negative: s.negativePerQuestion, patternId: p.id };
  }
  const s = usable[0]?.sections[0];
  return s ? { marks: s.marksPerQuestion, negative: s.negativePerQuestion, patternId: usable[0].id } : null;
}
