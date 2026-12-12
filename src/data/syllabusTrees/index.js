import * as math from '../railwayMath/index.js';
import { TreeSyllabus } from './engine.js';
import { EXAM_SYLLABUS, SUBJECT_NAMES, TREE_SOURCES } from './exams.js';
import { REASONING } from './reasoning.js';
import { GENERAL_AWARENESS } from './generalAwareness.js';
import { ENGLISH_ADDITIONS, PROFESSIONAL_IT_ADDITIONS, SSC_QUANT_ADDITIONS, SSC_REASONING_ADDITIONS } from './coreAdditions.js';
import { GA_ADDITIONS, GA_RETIRED, GA_STATUS_CAP, staticGkScope } from './generalAwarenessAdditions.js';
import { GENERAL_SCIENCE } from './generalScience.js';
import { SM_LOGICAL, SM_MENTAL, SM_SCIENCE_MATH } from './stationMaster.js';
import { ENGLISH } from './english.js';
import { SSC_COMPUTER, SSC_FINANCE_ECONOMICS, SSC_QUANT, SSC_REASONING, SSC_STATISTICS } from './sscLibraries.js';
import { JE_CIVIL, JE_ELECTRICAL, JE_MECHANICAL } from './sscJe.js';
import { JE_CIVIL_ADDITIONS, JE_ELECTRICAL_ADDITIONS, JE_MECHANICAL_ADDITIONS } from './sscJeAdditions.js';
import { SSC_EXAM_SYLLABUS, SSC_SCHEMES, SSC_SOURCES } from './sscExams.js';
import { BANK_AWARENESS, BANK_COMPUTER, BANK_ENGLISH_CHAPTERS, BANK_HINDI, BANK_QUANT, BANK_REASONING } from './bankLibraries.js';
import { PROFESSIONAL_IT, PROFESSIONAL_IT_PRIORITY, PROFESSIONAL_IT_RETIRED, PROFESSIONAL_IT_TEST_DEFAULTS } from './professionalIt.js';
import { COMPUTER_NETWORKS, CN_CROSS_LINKS, CN_LEGACY } from './computerNetworks.js';
import { BIOLOGY, CHEMISTRY, GS_CROSS_LINKS, GS_MAP, GS_RETAINED, PHYSICS } from './scienceSubjects.js';
import { DS_LEGACY, IT_LEGACY, IT_SUBJECTS } from './itSubjects.js';
import { STATISTICS_ADDITIONS } from './statisticsAdditions.js';
import { BANK_EXAM_SYLLABUS, BANK_PATTERNS, BANK_SCHEMES, BANK_SOURCES, examPattern } from './bankExams.js';

/**
 * Registry of hierarchical syllabi: (examId, subjectId) → tree.
 * Every subject exposes the same interface (TreeSyllabus), so the API,
 * question generation, notes and the app treat all subjects alike.
 * Railway Mathematics keeps its own data module (built earlier) behind an
 * adapter; its per-exam mapping is deferred.
 */

/** Railway and SSC mappings are kept apart; a library is mapped only from the sets given. */
const RAILWAY = EXAM_SYLLABUS;
const SSC = SSC_EXAM_SYLLABUS;
const BANK = BANK_EXAM_SYLLABUS;
const ALL_EXAMS = { ...RAILWAY, ...SSC, ...BANK };
const mappingFor = (subjectId, sets) =>
  Object.fromEntries(
    sets.flatMap((set) =>
      Object.entries(set)
        .filter(([, e]) => e.subjects[subjectId] && typeof e.subjects[subjectId] === 'object')
        .map(([examId, e]) => [examId, e.subjects[subjectId]]),
    ),
  );
const difficulty = Object.fromEntries(Object.entries(ALL_EXAMS).map(([id, e]) => [id, e.difficulty]));

// `additions`: detail inserted below the verified source text (in-place deepening; ids unchanged).
const make = (syllabusId, prefix, subjectId, text, sets = [RAILWAY], additions = null) =>
  new TreeSyllabus({ syllabusId, prefix, subjectId, text, mapping: mappingFor(subjectId, sets), difficulty, additions });

/** Railway Mathematics behind the same interface. */
class MathAdapter {
  syllabusId = math.RAILWAY_MATH_SYLLABUS_ID;
  prefix = math.ROOT_ID;
  subjectId = math.MATH_SUBJECT_ID;
  get nodes() {
    return math.NODES;
  }
  examIds() {
    return Object.keys(RAILWAY).filter((e) => RAILWAY[e].subjects.quant === 'railway_math' && math.isRailwayExam(e));
  }
  hasExam(examId) {
    return this.examIds().includes(examId);
  }
  getNode(id) {
    return math.getNode(id);
  }
  isApplicable(examId, id) {
    return this.hasExam(examId) && math.isApplicable(examId, id);
  }
  childIds(examId, id) {
    return math.childIds(id).filter((c) => this.isApplicable(examId, c));
  }
  leafIds(examId, id) {
    return this.isApplicable(examId, id) ? math.leafIds(id) : [];
  }
  pathOf(id) {
    return math.pathOf(id);
  }
  chapters(examId) {
    return this.hasExam(examId) ? math.examChapters(examId) : [];
  }
  status(examId, id) {
    const n = math.getNode(id);
    if (!n || !this.isApplicable(examId, id)) return null;
    return n.nodeType === 'chapter' ? math.chapterApplicability(examId, id).status : 'draft';
  }
  sources(examId, id) {
    const n = math.getNode(id);
    const ev = n && math.chapterApplicability(examId, n.chapterId);
    return ev ? [...ev.official, ...ev.supplementary].map((s) => s.id) : [];
  }
  difficulty(examId) {
    return difficulty[examId] ?? 'medium';
  }
  practiceTopic(_examId, chapterId) {
    const c = math.getNode(chapterId);
    return { id: c.practiceTopicId, name: c.titleEn };
  }
  publicNode(examId, n, opts) {
    return { ...math.publicNode(n, opts), status: this.status(examId, n.nodeId) };
  }
  tree(examId, fromId = null) {
    if (!this.hasExam(examId)) return null;
    const t = math.examTree(examId, fromId);
    if (!t) return null;
    const tag = (x) => ({ ...x, status: this.status(examId, x.nodeId), children: x.children.map(tag) });
    return (Array.isArray(t) ? t : [t]).map(tag);
  }
  search(examId, q, opts) {
    return this.hasExam(examId) ? math.searchNodes(examId, q, opts).map((h) => ({ ...h, status: this.status(examId, h.nodeId) })) : null;
  }
  resolve(examId, ids) {
    if (!this.hasExam(examId)) return { conceptIds: [], selectedIds: [], invalid: [...new Set(ids)], byChapter: new Map() };
    return math.resolveSelection(examId, ids);
  }
  validate() {
    return math.validateHierarchy();
  }
  counts(examId) {
    const c = { chapters: 0, topics: 0, subtopics: 0, concepts: 0, status: { official: 0, supplementary: 0, unverified: 0, draft: 0 } };
    for (const n of math.NODES.values()) {
      if (!this.isApplicable(examId, n.nodeId)) continue;
      c[{ chapter: 'chapters', topic: 'topics', subtopic: 'subtopics', concept: 'concepts' }[n.nodeType]]++;
      c.status[this.status(examId, n.nodeId)]++;
    }
    return c;
  }
}

export const SYLLABI = [
  new MathAdapter(),
  make('railway_reasoning', 'rr', 'reasoning', REASONING),
  // Shared library; Railway and SSC exams each keep their own mapping.
  // (syllabusId kept from v1 so database ids stay stable.)
  // v2 (2026-12-03): GA deepened in place — 18 Static GK chapters, History/Geography/Polity/Economics
  // branches; old shallow leaves retired (ids resolve, replacedBy), Static GK scoped per exam.
  Object.assign(
    new TreeSyllabus({
      syllabusId: 'railway_general_awareness', prefix: 'ga', subjectId: 'general_awareness', text: GENERAL_AWARENESS,
      mapping: mappingFor('general_awareness', [RAILWAY, SSC, BANK]), difficulty, additions: GA_ADDITIONS,
      retired: GA_RETIRED, statusCap: GA_STATUS_CAP, topicScope: staticGkScope,
    }),
    { version: 2 },
  ),
  // v3 (2026-11-30): subtopics + microtopics added (old ids kept).
  Object.assign(make('railway_general_science', 'gs', 'general_science', GENERAL_SCIENCE), { version: 3 }),
  // Station Master (CEN 08/2026): the CEN's own sections, verbatim.
  make('station_master_science_math', 'smb', 'sm_science_math', SM_SCIENCE_MATH),
  make('station_master_logical', 'sml', 'sm_logical', SM_LOGICAL),
  make('station_master_mental', 'smr', 'sm_mental', SM_MENTAL),
  // SSC (official SSC notices; see sscExams.js).
  // Stage 7 (2026-12-03): added (supplementary) units below the verbatim notice headings.
  make('ssc_quant', 'sq', 'quant', SSC_QUANT, [SSC], SSC_QUANT_ADDITIONS),
  make('ssc_reasoning', 'sr', 'reasoning', SSC_REASONING, [SSC], SSC_REASONING_ADDITIONS),
  // Banking formats + descriptive appended; mapped only for banking exams.
  make('english', 'en', 'english', ENGLISH + BANK_ENGLISH_CHAPTERS, [SSC, BANK], ENGLISH_ADDITIONS),
  make('ssc_computer', 'ck', 'computer', SSC_COMPUTER, [SSC]),
  // Official chapter headings + added (supplementary) topics/subtopics, 2026-12-02.
  make('ssc_statistics', 'st', 'statistics', SSC_STATISTICS, [SSC], STATISTICS_ADDITIONS),
  make('ssc_finance_economics', 'fe', 'finance_economics', SSC_FINANCE_ECONOMICS, [SSC]),
  // Stage 4 (2026-12-03): supplementary subtopics under the 124 official SSC JE topics (SSC JE only).
  make('ssc_je_civil', 'jc', 'je_civil', JE_CIVIL, [SSC], JE_CIVIL_ADDITIONS),
  make('ssc_je_electrical', 'jl', 'je_electrical', JE_ELECTRICAL, [SSC], JE_ELECTRICAL_ADDITIONS),
  make('ssc_je_mechanical', 'jm', 'je_mechanical', JE_MECHANICAL, [SSC], JE_MECHANICAL_ADDITIONS),
  // Banking (IBPS / SBI; see bankExams.js). One library per subject, mapped per exam and stage.
  make('bank_quant', 'bq', 'quant', BANK_QUANT, [BANK]),
  make('bank_reasoning', 'br', 'reasoning', BANK_REASONING, [BANK]),
  make('bank_hindi', 'hl', 'hindi', BANK_HINDI, [BANK]),
  make('bank_awareness', 'ba', 'banking_awareness', BANK_AWARENESS, [BANK]),
  make('bank_computer', 'bc', 'computer', BANK_COMPUTER, [BANK]),
  // Stage 7: thin chapters (cloud, web, SE, cyber) deepened in place; CN chapter untouched.
  // 2026-12-09: Digital Logic rebuilt as 14 chapters with priority + test defaults (old ids retired, not removed).
  new TreeSyllabus({
    syllabusId: 'professional_it', prefix: 'pk', subjectId: 'professional_it', text: PROFESSIONAL_IT,
    mapping: mappingFor('professional_it', [BANK]), difficulty, additions: PROFESSIONAL_IT_ADDITIONS,
    retired: PROFESSIONAL_IT_RETIRED, priority: PROFESSIONAL_IT_PRIORITY, testDefaults: PROFESSIONAL_IT_TEST_DEFAULTS,
  }),
  // Dedicated subject (2026-12-02) with its own syllabus version; replaces
  // pk.computer_networks in IBPS SO IT navigation (old ids still resolve).
  Object.assign(make('computer_networks', 'cn', 'computer_networks', COMPUTER_NETWORKS, [BANK]), { version: 1 }),
  // Dedicated science subjects (2026-12-02) with their own syllabus versions;
  // replace the gs chapters in Group D / ALP / JE navigation (old ids still resolve).
  Object.assign(make('physics', 'ph', 'physics', PHYSICS), { version: 1 }),
  Object.assign(make('chemistry', 'ch', 'chemistry', CHEMISTRY), { version: 1 }),
  Object.assign(make('biology', 'bi', 'biology', BIOLOGY), { version: 1 }),
  // Dedicated IT subjects (Stage 3a) for the IT officer exams; replace the
  // matching professional_it chapters in IBPS SO IT navigation (old ids still resolve).
  ...IT_SUBJECTS.map((s) => Object.assign(make(s.id, s.prefix, s.id, s.text, [BANK]), { version: 1 })),
];

/**
 * gs.* → ph/ch/bi, resolved once from GS_MAP: listed nodes map as given;
 * other nodes take the unique same-slug node inside their parent's target
 * (exact), else inherit the parent's target (partial). GS_RETAINED stays in gs.
 */
function resolveGsLegacy() {
  const gs = SYLLABI.find((s) => s.syllabusId === 'railway_general_science');
  const byPrefix = Object.fromEntries(SYLLABI.filter((s) => ['ph', 'ch', 'bi'].includes(s.prefix)).map((s) => [s.prefix, s]));
  const treeOf = (id) => byPrefix[String(id).split('.')[0]];
  const nodeOf = (id) => (byPrefix[id] ? { slug: id, titleEn: '' } : treeOf(id)?.getNode(id));
  const below = (id) => {
    const t = treeOf(id);
    const out = [];
    const walk = (x) => (t.children.get(x) ?? []).forEach((k) => out.push(k) && walk(k));
    walk(id);
    return out;
  };
  const out = new Map();
  const nodes = [...gs.nodes.values()].sort((a, b) => a.nodeId.split('.').length - b.nodeId.split('.').length);
  for (const n of nodes) {
    const rel = n.nodeId.slice(3);
    if (GS_RETAINED.some((r) => rel === r || rel.startsWith(`${r}.`))) continue;
    if (GS_MAP[rel]) {
      const t = nodeOf(GS_MAP[rel]);
      const same = t && (t.slug === n.slug || t.titleEn.toLowerCase() === n.titleEn.toLowerCase());
      out.set(n.nodeId, { to: [GS_MAP[rel]], match: same ? 'exact' : 'partial' });
      continue;
    }
    const base = out.get(n.parentId)?.to[0];
    if (!base) continue;
    const hit = below(base).filter((id) => id.split('.').pop() === n.slug);
    out.set(n.nodeId, hit.length === 1 ? { to: hit, match: 'exact' } : { to: [base], match: 'partial' });
  }
  return out;
}
const GS_LEGACY = resolveGsLegacy();
const LEGACY = new Map([...Object.entries(CN_LEGACY), ...GS_LEGACY, ...Object.entries(IT_LEGACY), ...Object.entries(DS_LEGACY)]);
const CROSS = { ...CN_CROSS_LINKS, ...GS_CROSS_LINKS };

/**
 * Old node → its place in a dedicated subject, or null.
 * { nodeId, targets: [ids], match: 'exact'|'partial' }. Read-only: nothing is
 * moved, copied or re-tagged; callers use it to link old notes / questions.
 */
export function legacyTargets(nodeId) {
  const m = LEGACY.get(nodeId);
  return m ? { nodeId, targets: [...m.to], match: m.match } : null;
}

/** New node → the old nodes that map onto it (exact first). */
export function legacySources(nodeId) {
  return [...LEGACY]
    .filter(([, m]) => m.to.includes(nodeId))
    .map(([from, m]) => ({ nodeId: from, match: m.match }))
    .sort((a, b) => (a.match === 'exact' ? -1 : 0) - (b.match === 'exact' ? -1 : 0));
}

/** "See also" links that do not move content (e.g. Information Security → Network Security). */
export function crossLinks(nodeId) {
  return [...(CROSS[nodeId] ?? [])];
}

/**
 * True when every chapter of this exam's tree for the subject is superseded
 * by a dedicated subject (e.g. General Science → Physics/Chemistry/Biology).
 * The subject stays in the exam data (mock tests, practice pools); learning
 * screens hide it so it is not listed twice.
 */
export function subjectSuperseded(examId, subjectId) {
  const tree = syllabusFor(examId, subjectId);
  if (!tree?.childIds) return false;
  const all = tree.childIds(examId, tree.prefix);
  return all.length > 0 && tree.chapters(examId).length === 0;
}

export { SUBJECT_NAMES, TREE_SOURCES, EXAM_SYLLABUS, SSC_EXAM_SYLLABUS, SSC_SOURCES, SSC_SCHEMES };
export { BANK_EXAM_SYLLABUS, BANK_PATTERNS, BANK_SCHEMES, BANK_SOURCES };

/** Paper-wise hierarchy (stage → section → subject → chapters) of a banking exam. */
export function bankExamPattern(examId) {
  return examPattern(examId, (e, subjectId, slugs) => {
    const tree = syllabusFor(e, subjectId);
    if (!tree) return [];
    return slugs
      .map((slug) => tree.getNode(`${tree.prefix}.${slug}`))
      .filter(Boolean)
      .map((n) => ({ ...tree.publicNode(e, n), stages: tree.entry(e, n.slug)?.stages ?? [] }));
  });
}

/** The tree of one exam's subject, or null when it has none. */
export function syllabusFor(examId, subjectId) {
  return SYLLABI.find((s) => s.subjectId === subjectId && s.hasExam(examId)) ?? null;
}

/**
 * Tree for a node id (by prefix). Two trees can share a library (e.g. the
 * Mathematics outline for Railway and SSC), so pass the exam when known.
 */
export function syllabusOfNode(nodeId, examId = null) {
  const prefix = String(nodeId).split('.')[0];
  const all = SYLLABI.filter((s) => s.prefix === prefix);
  return (examId && all.find((s) => s.hasExam(examId))) || all[0] || null;
}

/**
 * Chapter-test defaults ({ count, levels, marking }) of the tree chapter whose
 * practice topic is [topicId] in this exam, or null (usual defaults).
 */
export function chapterTestDefaults(examId, topicId) {
  const subjectId = String(topicId).split('.')[0];
  const tree = syllabusFor(examId, subjectId);
  for (const slug of Object.keys(tree?.testDefaults ?? {})) {
    const id = `${tree.prefix}.${slug}`;
    if (tree.isApplicable(examId, id) && tree.practiceTopic(examId, id).id === topicId) return tree.testDefaults[slug];
  }
  return null;
}

export const hasTrees = (examId) => SYLLABI.some((s) => s.hasExam(examId));

export function examTreeSubjects(examId) {
  return SYLLABI.filter((s) => s.hasExam(examId)).map((s) => s.subjectId);
}

export function validateAll() {
  return SYLLABI.flatMap((s) => s.validate().map((p) => `${s.syllabusId}: ${p}`));
}

/** Per exam × subject counts (coverage report). */
export function coverageReport() {
  return Object.keys(ALL_EXAMS).map((examId) => ({
    examId,
    difficulty: difficulty[examId],
    subjects: SYLLABI.filter((s) => s.hasExam(examId)).map((s) => ({ subjectId: s.subjectId, ...s.counts(examId) })),
  }));
}
