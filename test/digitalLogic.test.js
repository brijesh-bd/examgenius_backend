// Professional Knowledge (IT) → Digital Logic: 14 chapters, bilingual titles,
// priority, supplementary status, stable ids, chapter-test defaults. No database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { chapterTestDefaults, syllabusFor } from '../src/data/syllabusTrees/index.js';
import { auditSubject } from '../src/services/syllabusAudit.js';
import { levelPlan } from '../src/services/mockTests.js';
import { getSyllabus } from '../src/services/examService.js';

const EXAMS = ['ibps_so_it', 'ibps_rrb_so_it'];
const CHAPTERS = [
  ['introduction', 'normal', 4], ['number_representation', 'very_high', 5], ['arithmetic_codes', 'normal', 7],
  ['logic_gates', 'very_high', 6], ['boolean_algebra', 'very_high', 6], ['boolean_minimisation', 'very_high', 5],
  ['combinational', 'high', 7], ['sequential', 'high', 7], ['registers', 'high', 5], ['counters', 'high', 7],
  ['logic_families', 'medium', 7], ['logic_design', 'normal', 5], ['memory_pld', 'medium', 6], ['adc_dac', 'medium', 6],
];

for (const examId of EXAMS) {
  test(`${examId}: Digital Logic has 14 chapters in order, each with priority and sub-topics`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [dl] = pk.tree(examId, 'pk.digital_logic');
    assert.equal(dl.status, 'supplementary');
    assert.ok(pk.sources(examId, 'pk.digital_logic').includes('pyq_ibps_it'));
    assert.deepEqual(dl.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of dl.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      assert.equal(c.status, 'supplementary');
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(dl.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
  });

  test(`${examId}: Digital Logic audit has no issues`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.digital_logic');
    assert.deepEqual(a.problems, []);
    assert.deepEqual(a.titleProblems.filter(mine), []);
    assert.deepEqual(a.chaptersWithoutTopics.filter(mine), []);
    assert.deepEqual(a.topicsWithoutSubtopics.filter(mine), []);
    assert.deepEqual(a.duplicates.filter?.(mine) ?? [], []);
  });

  test(`${examId}: Digital Logic chapter test = existing topic test with 40 (10/15/15), +1/−0.25`, () => {
    assert.ok(getSyllabus(examId).subjects.find((s) => s.id === 'professional_it').topics.some((t) => t.id === 'professional_it.digital_logic'));
    const pk = syllabusFor(examId, 'professional_it');
    assert.equal(pk.practiceTopic(examId, 'pk.digital_logic').id, 'professional_it.digital_logic');
    const d = chapterTestDefaults(examId, 'professional_it.digital_logic');
    const mix = Object.fromEntries(Object.entries(d.levels).map(([k, n]) => [k, n / d.count]));
    assert.deepEqual(levelPlan('mixed', d.count, mix), [['easy', 10], ['medium', 15], ['hard', 15]]);
    assert.equal(chapterTestDefaults(examId, 'professional_it.networking'), null);
  });
}

test('Digital Logic: old ids still resolve (progress kept); moved ones point to their new node', () => {
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.digital_logic.boolean_algebra.laws', 'pk.digital_logic.boolean_algebra.sop_pos', 'pk.digital_logic.number_representation.complements', 'pk.digital_logic.combinational.adders', 'pk.digital_logic.sequential.flip_flops']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.equal(pk.replacedBy('pk.digital_logic.sequential.counters'), 'pk.digital_logic.counters');
  assert.equal(pk.replacedBy('pk.digital_logic.boolean_algebra.minimisation'), 'pk.digital_logic.boolean_minimisation.karnaugh_maps');
  assert.ok(pk.isApplicable('ibps_so_it', 'pk.digital_logic.sequential.fsm'));
});
