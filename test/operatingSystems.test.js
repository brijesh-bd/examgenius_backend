// Professional Knowledge (IT) → Operating Systems: 17 chapters,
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
  ['fundamentals', MD, 15], ['os_types', MD, 11], ['architecture', MD, 14], ['processes', H, 12],
  ['scheduling', VH, 15], ['threads', H, 13], ['synchronisation', VH, 14], ['deadlock', VH, 14],
  ['memory_management', H, 11], ['paging_segmentation', VH, 12], ['virtual_memory', VH, 15], ['file_systems', H, 17],
  ['io_systems', MD, 13], ['disk', H, 16], ['protection_security', MD, 12], ['distributed_os', MD, 11],
  ['linux_windows', MD, 12],
];

for (const examId of EXAMS) {
  test(`${examId}: OS has 17 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.operating_systems');
    assert.equal(ch.titleHi, 'ऑपरेटिंग सिस्टम');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.operating_systems').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.operating_system')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.operating_systems');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.operating_systems'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.operating_systems', 'pk.compiler_design', 'pk.theory_of_computation', 'pk.algorithms', 'pk.coa', 'pk.programming_ds', 'pk.digital_logic']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('OS: old ids resolve; the dedicated os subject is superseded, not removed', () => {
  for (const examId of EXAMS) {
    const pk = syllabusFor(examId, 'professional_it');
    assert.equal(pk.supersededBy(examId, 'pk.operating_systems'), null);
    assert.equal(subjectSuperseded(examId, 'operating_systems'), true);
    const os = syllabusFor(examId, 'operating_systems');
    assert.ok(os.isApplicable(examId, os.chapters(examId, { includeSuperseded: true })[0].nodeId), 'os ids still resolve');
  }
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.operating_systems.deadlock.bankers', 'pk.operating_systems.synchronisation.semaphores', 'pk.operating_systems.file_systems.allocation']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.equal(pk.replacedBy('pk.operating_systems.memory_management.tlb'), 'pk.operating_systems.paging_segmentation.tlb');
  assert.equal(pk.replacedBy('pk.operating_systems.processes.threads'), 'pk.operating_systems.threads');
});
