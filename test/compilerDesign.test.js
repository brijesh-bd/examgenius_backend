// Professional Knowledge (IT) → Compiler Design: 15 chapters,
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
  ['introduction', MD, 11], ['lexical', H, 11], ['regex_automata', MD, 12], ['parsing', H, 10],
  ['top_down', VH, 11], ['bottom_up', VH, 12], ['sdt', H, 10], ['semantic', MD, 11],
  ['intermediate_code', VH, 12], ['symbol_table', MD, 9], ['runtime', MD, 10], ['optimisation', H, 16],
  ['data_flow', H, 9], ['code_generation', MD, 10], ['error_handling', MD, 10],
];

for (const examId of EXAMS) {
  test(`${examId}: Compiler Design has 15 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.compiler_design');
    assert.equal(ch.titleHi, 'कंपाइलर डिज़ाइन');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.compiler_design').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.compiler_design')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.compiler_design');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.compiler_design'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.compiler_design', 'pk.theory_of_computation', 'pk.algorithms', 'pk.coa', 'pk.programming_ds', 'pk.digital_logic']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('Compiler Design: old ids resolve and point to the new nodes', () => {
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.compiler_design.lexical.tokens', 'pk.compiler_design.sdt.sdd', 'pk.compiler_design.optimisation.cse', 'pk.compiler_design.intermediate_code.three_address']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.ok(pk.isApplicable('ibps_so_it', 'pk.compiler_design.optimisation.liveness'));
  assert.equal(pk.replacedBy('pk.compiler_design.optimisation.liveness'), 'pk.compiler_design.data_flow.live_variables');
  assert.equal(pk.replacedBy('pk.compiler_design.parsing.ll1'), 'pk.compiler_design.top_down.ll1');
});
