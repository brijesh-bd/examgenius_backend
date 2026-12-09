// Professional Knowledge (IT) → DBMS: 18 chapters,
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
  ['introduction', MD, 10], ['models', MD, 9], ['er_model', H, 13], ['keys', H, 13],
  ['relational_model', VH, 14], ['sql_ddl', MD, 11], ['sql', H, 14], ['sql_advanced', H, 14],
  ['functional_dependencies', VH, 12], ['normalisation', VH, 13], ['transactions', VH, 15], ['concurrency', VH, 15],
  ['recovery', MD, 12], ['indexing', H, 14], ['query_processing', MD, 12], ['distributed', MD, 12],
  ['nosql', MD, 13], ['security_advanced', MD, 16],
];

for (const examId of EXAMS) {
  test(`${examId}: DBMS has 18 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.dbms');
    assert.equal(ch.titleHi, 'डेटाबेस मैनेजमेंट सिस्टम (DBMS)');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.dbms').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.dbms')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.dbms');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.dbms'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.dbms', 'pk.operating_systems', 'pk.compiler_design', 'pk.theory_of_computation', 'pk.algorithms', 'pk.coa', 'pk.programming_ds', 'pk.digital_logic']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('DBMS: old ids resolve; the dedicated db subject is superseded, not removed', () => {
  for (const examId of EXAMS) {
    const pk = syllabusFor(examId, 'professional_it');
    assert.equal(pk.supersededBy(examId, 'pk.dbms'), null);
    assert.equal(subjectSuperseded(examId, 'dbms'), true);
    const db = syllabusFor(examId, 'dbms');
    assert.ok(db.isApplicable(examId, db.chapters(examId, { includeSuperseded: true })[0].nodeId), 'db ids still resolve');
  }
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.dbms.er_model.entities', 'pk.dbms.transactions.acid', 'pk.dbms.indexing.bplus_trees', 'pk.dbms.normalisation.decomposition']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.equal(pk.replacedBy('pk.dbms.normalisation.fd'), 'pk.dbms.functional_dependencies');
  assert.equal(pk.replacedBy('pk.dbms.transactions.locking'), 'pk.dbms.concurrency.two_pl');
});
