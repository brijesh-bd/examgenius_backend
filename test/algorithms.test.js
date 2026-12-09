// Professional Knowledge (IT) → Algorithms: 18 chapters,
// bilingual titles, priority, supplementary status, stable ids, test defaults. No database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { chapterTestDefaults, subjectSuperseded, syllabusFor } from '../src/data/syllabusTrees/index.js';
import { auditSubject } from '../src/services/syllabusAudit.js';

const EXAMS = ['ibps_so_it', 'ibps_rrb_so_it'];
const VH = 'very_high';
const H = 'high';
const MD = 'medium';
const CHAPTERS = [
  ['introduction', MD, 8], ['analysis', VH, 11], ['math_foundations', MD, 9], ['recursion', H, 10],
  ['searching', H, 9], ['basic_sorting', VH, 10], ['advanced_sorting', VH, 9], ['divide_conquer', MD, 10],
  ['greedy', H, 12], ['dynamic_programming', VH, 12], ['backtracking', MD, 10], ['graph_algorithms', H, 10],
  ['shortest_paths', VH, 9], ['mst', H, 9], ['string_matching', MD, 8], ['hashing', MD, 10],
  ['advanced_design', MD, 10], ['np_complexity', H, 12],
];

for (const examId of EXAMS) {
  test(`${examId}: Algorithms has 18 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.algorithms');
    assert.equal(ch.titleHi, 'एल्गोरिदम');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.algorithms').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.algorithms')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.algorithms');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.algorithms'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.algorithms', 'pk.programming_ds']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('Algorithms: old ids resolve; the dedicated al subject is superseded, not removed', () => {
  for (const examId of EXAMS) {
    const pk = syllabusFor(examId, 'professional_it');
    assert.equal(pk.supersededBy(examId, 'pk.algorithms'), null);
    assert.equal(subjectSuperseded(examId, 'algorithms'), true);
    const al = syllabusFor(examId, 'algorithms');
    assert.ok(al.isApplicable(examId, al.chapters(examId, { includeSuperseded: true })[0].nodeId), 'al ids still resolve');
    for (const id of ['pk.algorithms.analysis.asymptotic', 'pk.algorithms.graph_algorithms.topological']) assert.ok(pk.isApplicable(examId, id) && !pk.isRetired(id), id);
    assert.equal(pk.replacedBy('pk.algorithms.design_techniques.greedy'), 'pk.algorithms.greedy');
    assert.equal(pk.replacedBy('pk.algorithms.searching_sorting.linear_sorts'), 'pk.algorithms.basic_sorting.counting');
  }
});
