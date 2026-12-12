// Professional Knowledge (IT) → Programming and Data Structures: 19 chapters,
// bilingual titles, priority, supplementary status, stable ids, test defaults. No database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { chapterTestDefaults, legacyTargets, syllabusFor } from '../src/data/syllabusTrees/index.js';
import { auditSubject } from '../src/services/syllabusAudit.js';

const EXAMS = ['ibps_so_it', 'ibps_rrb_so_it'];
const VH = 'very_high';
const H = 'high';
const MD = 'medium';
const CHAPTERS = [
  ['fundamentals', MD, 8], ['data_types_operators', MD, 9], ['control_functions', MD, 10], ['arrays_strings', MD, 10],
  ['pointers_memory', H, 11], ['structures_files', MD, 11], ['oop', H, 12], ['ds_fundamentals', MD, 8],
  ['linked_lists', H, 9], ['stacks', VH, 10], ['queues', VH, 9], ['trees', VH, 10], ['advanced_trees', H, 10],
  ['graphs_ds', H, 13], ['searching', VH, 7], ['sorting', VH, 12], ['design_techniques', MD, 9], ['complexity', VH, 14],
  ['hashing_techniques', H, 8], // 2026-12-11: from Data Structures (ds.hashing)
];

for (const examId of EXAMS) {
  test(`${examId}: Programming and Data Structures has 19 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.programming_ds');
    assert.equal(ch.titleHi, 'प्रोग्रामिंग और डेटा स्ट्रक्चर');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.programming_ds').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.data_structures')?.count, 40);
  });

  test(`${examId}: audit clean; Digital Logic listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.programming_ds');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.programming_ds'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    assert.equal(ids.filter((id) => id === 'pk.programming_ds').length, 1);
  });
}

test('Programming and DS: old ids resolve and point to the new nodes; legacy links intact', () => {
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.programming_ds.trees.binary_trees', 'pk.programming_ds.trees.bst', 'pk.programming_ds.graphs_ds']) assert.ok(!pk.isRetired(id), id);
  assert.equal(pk.replacedBy('pk.programming_ds.linear_ds.stacks'), 'pk.programming_ds.stacks');
  assert.equal(pk.replacedBy('pk.programming_ds.c_programming.recursion'), 'pk.programming_ds.control_functions.recursion');
  assert.equal(pk.replacedBy('pk.programming_ds.hashing.collisions'), 'pk.programming_ds.complexity.collision_resolution');
  assert.ok(pk.isApplicable('ibps_so_it', 'pk.programming_ds.c_programming.pointers'));
  assert.ok(legacyTargets('pk.programming_ds.linear_ds.stacks'));
});
