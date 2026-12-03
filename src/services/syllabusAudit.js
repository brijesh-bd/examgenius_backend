// Admin Syllabus Audit (read-only, pure): what the student tree of one exam ×
// subject contains, what is missing or incomplete, title quality, status and
// sources. Admin-only routes; nothing here is ever shown as student syllabus.
import { z } from 'zod';

import { BANK_SOURCES, SSC_SOURCES, SUBJECT_NAMES, SYLLABI, TREE_SOURCES, subjectSuperseded } from '../data/syllabusTrees/index.js';
import { SOURCES as RAILWAY_MATH_SOURCES } from '../data/railwayMath/sources.js';
import { listCategories } from './examService.js';

const SOURCES = {
  ...TREE_SOURCES,
  ...SSC_SOURCES,
  ...BANK_SOURCES,
  ...Object.fromEntries(RAILWAY_MATH_SOURCES.map((s) => [s.id, s])),
};
// An English title with a real word (3+ lowercase letters) should have a Devanagari
// Hindi title; formulas and abbreviations ("SI = P × R × T / 100", "1NF, BCNF") stay as they are.
const HAS_WORD = /[a-z]{3,}/;
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const DEVANAGARI = /[ऀ-ॿ]/;
const TYPE_KEY = { chapter: 'chapters', topic: 'topics', subtopic: 'subtopics', concept: 'concepts' };

/** Source id → public description (unknown ids are reported as such). */
export function describeSource(id) {
  const s = SOURCES[id];
  if (!s) return { id, known: false };
  const official = s.type === 'official' || /^(cen|ssc|ibps|sbi)_/.test(id);
  return { id, known: true, official, name: s.name ?? null, title: s.title ?? null, url: s.url ?? null, ref: s.ref ?? null, checkedOn: s.checkedOn ?? null };
}

/** Title problems of one node: [] when fine. */
export function titleIssues(n) {
  const out = [];
  if (!n.titleEn?.trim()) out.push('missing_en');
  if (!n.titleHi?.trim()) out.push('missing_hi');
  else if (!DEVANAGARI.test(n.titleHi)) {
    if (HAS_WORD.test(n.titleEn ?? '')) out.push('hi_not_devanagari');
  } else if (norm(n.titleHi) === norm(n.titleEn)) out.push('hi_same_as_en');
  return out;
}

const libsFor = (examId, subjectId = null) =>
  SYLLABI.filter((s) => s.hasExam(examId) && (!subjectId || s.subjectId === subjectId));

const brief = (s, n) => ({ nodeId: n.nodeId, nodeType: n.nodeType, titleEn: n.titleEn, titleHi: n.titleHi });

/** Full audit of one exam × subject (all libraries of that subject for the exam). */
export function auditSubject(examId, subjectId) {
  const libs = libsFor(examId, subjectId);
  if (!libs.length) return null;
  const counts = { chapters: 0, topics: 0, subtopics: 0, concepts: 0, leaves: 0 };
  const status = { official: 0, supplementary: 0, unverified: 0, draft: 0 };
  const chapters = [];
  const missingChapters = [];
  const chaptersWithoutTopics = [];
  const topicsWithoutSubtopics = [];
  const titleProblems = [];
  const duplicates = [];
  const repeatsParentTitle = [];
  const retired = [];
  const superseded = [];
  const problems = [];

  for (const s of libs) {
    problems.push(...s.validate().map((p) => `${s.syllabusId}: ${p}`));
    const generic = s.children instanceof Map; // TreeSyllabus (Railway Maths has its own adapter)
    if (generic) {
      // Library chapters this exam does not map (by design or missing).
      for (const id of s.children.get(s.prefix) ?? []) {
        const c = s.getNode(id);
        if (!c.hidden && !s.isApplicable(examId, id)) missingChapters.push({ ...brief(s, c), syllabusId: s.syllabusId });
      }
      for (const id of s.retired?.keys() ?? []) {
        const n = s.getNode(id);
        if (n && s.isApplicable(examId, id)) retired.push({ ...brief(s, n), replacedBy: s.replacedBy(id) });
      }
    }
    // Student-visible tree (retired/hidden nodes already left out), superseded chapters included.
    const roots = s.tree(examId, null, { includeSuperseded: true }) ?? [];
    // Repeated titles are checked per chapter (the same title in two chapters is
    // normal) and compared with symbols kept ("B-Trees" ≠ "B+ Trees"). A child
    // that repeats its parent's title is listed separately (echo, not duplicate).
    let seen = new Map();
    const dupKey = (t) => String(t ?? '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();
    const walk = (n, depth, parent = null) => {
      if (parent && dupKey(parent.titleEn) === dupKey(n.titleEn)) repeatsParentTitle.push(brief(s, n));
      counts[TYPE_KEY[n.nodeType]]++;
      const kids = n.children ?? [];
      if (!kids.length) counts.leaves++;
      if (status[n.status] !== undefined) status[n.status]++;
      const ti = titleIssues(n);
      if (ti.length) titleProblems.push({ ...brief(s, n), issues: ti });
      if (depth === 0 && !kids.length) chaptersWithoutTopics.push(brief(s, n));
      if (depth === 1 && !kids.length) topicsWithoutSubtopics.push(brief(s, n));
      const key = dupKey(n.titleEn);
      const first = seen.get(key);
      if (first && !(parent && first === parent.nodeId)) duplicates.push({ title: n.titleEn, nodeIds: [first, n.nodeId] });
      else if (!first) seen.set(key, n.nodeId);
      kids.forEach((k) => walk(k, depth + 1, n));
    };
    const leavesOf = (n) => (n.children?.length ? n.children.reduce((a, k) => a + leavesOf(k), 0) : 1);
    for (const c of roots) {
      seen = new Map();
      walk(c, 0);
      const e = generic ? s.entry(examId, s.getNode(c.nodeId).slug) : null;
      const by = c.supersededBy ?? null;
      if (by) superseded.push({ ...brief(s, c), supersededBy: by });
      chapters.push({
        ...brief(s, c),
        syllabusId: s.syllabusId,
        status: c.status,
        leaves: leavesOf(c),
        topics: c.children?.length ?? 0,
        sources: (e?.sources ?? s.sources?.(examId, c.nodeId) ?? []).map(describeSource),
        note: e?.note ?? null,
        supersededBy: by,
      });
    }
  }
  const sourceIds = [...new Set(chapters.flatMap((c) => c.sources.map((x) => x.id)))];
  return {
    examId,
    subjectId,
    subjectName: SUBJECT_NAMES[subjectId] ?? { en: subjectId, hi: subjectId },
    subjectSupersededBy: subjectSuperseded(examId, subjectId),
    counts,
    status,
    chapters,
    missingChapters,
    chaptersWithoutTopics,
    topicsWithoutSubtopics,
    titleProblems,
    duplicates,
    repeatsParentTitle,
    retired,
    superseded,
    problems,
    sources: sourceIds.map(describeSource),
    // Unknown source ids are an audit problem (a mapping cites nothing we can show).
    unknownSources: sourceIds.filter((id) => !SOURCES[id]),
  };
}

/** One row per exam × subject: counts + issue totals (for the audit overview). */
export function auditOverview() {
  const rows = [];
  for (const cat of listCategories()) {
    for (const exam of cat.exams) {
      for (const subjectId of [...new Set(libsFor(exam.id).map((s) => s.subjectId))]) {
        const a = auditSubject(exam.id, subjectId);
        rows.push({
          categoryId: cat.id,
          examId: exam.id,
          examName: exam.name,
          subjectId,
          subjectName: a.subjectName,
          counts: a.counts,
          status: a.status,
          issues: {
            missingChapters: a.missingChapters.length,
            chaptersWithoutTopics: a.chaptersWithoutTopics.length,
            topicsWithoutSubtopics: a.topicsWithoutSubtopics.length,
            titleProblems: a.titleProblems.length,
            duplicates: a.duplicates.length,
            repeatsParentTitle: a.repeatsParentTitle.length,
            problems: a.problems.length + a.unknownSources.length,
          },
        });
      }
    }
  }
  return rows;
}

export function registerSyllabusAuditRoutes(api, { requireAuth, httpError, isAdmin }) {
  const adminOnly = (req) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'FORBIDDEN');
  };
  let overview = null; // static data: computed once per process
  api.get('/admin/syllabus/audit', requireAuth, (req, res) => {
    adminOnly(req);
    overview ??= auditOverview();
    res.json({ rows: overview });
  });
  api.get('/admin/syllabus/audit/:examId/:subjectId', requireAuth, (req, res) => {
    adminOnly(req);
    const p = z.object({ examId: z.string().max(60), subjectId: z.string().max(60) }).parse(req.params);
    const a = auditSubject(p.examId, p.subjectId);
    if (!a) throw httpError(404, 'No syllabus tree for this exam and subject', 'NOT_FOUND');
    res.json(a);
  });
}
