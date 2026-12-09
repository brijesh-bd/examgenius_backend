// Professional Knowledge (IT) → Theory of Computation: 16 chapters,
// bilingual titles, priority, supplementary status, stable ids, test defaults. No database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { chapterTestDefaults, syllabusFor } from '../src/data/syllabusTrees/index.js';
import { auditSubject } from '../src/services/syllabusAudit.js';

const EXAMS = ['ibps_so_it', 'ibps_rrb_so_it'];
const VH = 'very_high';
const H = 'high';
const MD = 'medium';
const CHAPTERS = [
  ['introduction', MD, 9], ['finite_automata', VH, 9], ['nfa_to_dfa', VH, 9], ['dfa_minimization', VH, 8],
  ['regular', VH, 9], ['regular_properties', H, 9], ['cfg', H, 10], ['cfg_simplification', MD, 8],
  ['normal_forms', MD, 6], ['pda', H, 10], ['context_free', H, 8], ['turing', H, 11],
  ['tm_design', MD, 9], ['recursive_languages', MD, 8], ['undecidability', H, 10], ['complexity', MD, 10],
];

for (const examId of EXAMS) {
  test(`${examId}: TOC has 16 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.theory_of_computation');
    assert.equal(ch.titleHi, 'थ्योरी ऑफ़ कम्प्यूटेशन');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.theory_of_computation').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.theory_of_computation')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.theory_of_computation');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.theory_of_computation'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.theory_of_computation', 'pk.algorithms', 'pk.coa', 'pk.programming_ds', 'pk.digital_logic']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('TOC: old ids resolve and point to the new nodes', () => {
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.theory_of_computation.regular.regex', 'pk.theory_of_computation.context_free.pumping_cfl', 'pk.theory_of_computation.turing.tm']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.ok(pk.isApplicable('ibps_so_it', 'pk.theory_of_computation.turing.undecidable'));
  assert.equal(pk.replacedBy('pk.theory_of_computation.turing.undecidable'), 'pk.theory_of_computation.undecidability');
  assert.equal(pk.replacedBy('pk.theory_of_computation.context_free.pda'), 'pk.theory_of_computation.pda');
});
