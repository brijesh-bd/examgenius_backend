// Professional Knowledge (IT) → Computer Organization and Architecture: 18 chapters,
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
  ['introduction', MD, 7], ['data_representation', H, 8], ['register_transfer', MD, 7], ['basic_computer', MD, 9],
  ['cpu', H, 9], ['machine_instructions', H, 9], ['addressing_modes', VH, 10], ['control_unit', MD, 7],
  ['alu_design', MD, 9], ['memory_hierarchy', VH, 12], ['memory_interfacing', MD, 9], ['io_interface', H, 9],
  ['interrupts', H, 9], ['pipelining', VH, 11], ['parallel_processing', MD, 9], ['bus_organization', MD, 8],
  ['performance', MD, 10], ['modern_architecture', MD, 7],
];

for (const examId of EXAMS) {
  test(`${examId}: COA has 18 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.coa');
    assert.equal(ch.titleHi, 'कंप्यूटर ऑर्गेनाइज़ेशन और आर्किटेक्चर');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.coa').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.coa')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.coa');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.coa'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.coa', 'pk.programming_ds']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('COA: old ids resolve and point to the new nodes', () => {
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.coa.io_interface.dma', 'pk.coa.pipelining.hazards', 'pk.coa.memory_hierarchy.cache_mapping', 'pk.coa.machine_instructions.isa']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.equal(pk.replacedBy('pk.coa.alu_datapath.control'), 'pk.coa.control_unit.hardwired');
  assert.equal(pk.replacedBy('pk.coa.io_interface.interrupts'), 'pk.coa.interrupts');
  assert.equal(pk.getNode('pk.coa.cpu.control_unit').titleEn, 'Control Unit (CU)');
});
