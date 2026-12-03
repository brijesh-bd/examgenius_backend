// In-place deepening (extendTree + `added` nodes) and the Statistics expansion (2026-12-02).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TreeSyllabus, extendTree } from '../src/data/syllabusTrees/engine.js';
import { SYLLABI, coverageReport, syllabusFor, validateAll } from '../src/data/syllabusTrees/index.js';
import { SSC_STATISTICS } from '../src/data/syllabusTrees/sscLibraries.js';
import { STATISTICS_ADDITIONS } from '../src/data/syllabusTrees/statisticsAdditions.js';
import { getSyllabus } from '../src/services/examService.js';

const BASE = `
C ch1 | Chapter One | अध्याय एक | -
T t1 | Topic One | विषय एक
T t2 | Topic Two | विषय दो
C ch2 | Chapter Two | अध्याय दो | -
`;

test('extendTree: inserts under the right parent, after existing children; unknown keys reported', () => {
  const { text, unknown } = extendTree(BASE, {
    ch1: 'T t3 | Topic Three | विषय तीन',
    'ch1.t1': 'S s1 | Sub One | उप एक',
    ch2: 'T t4 | Topic Four | विषय चार\nS s4 | Sub Four | उप चार',
    nope: 'T x | X | एक्स',
  });
  assert.deepEqual(unknown, ['nope']);
  const t = new TreeSyllabus({ syllabusId: 'x', prefix: 'x', subjectId: 'x', text, mapping: {} });
  assert.deepEqual(t.problems, []);
  assert.deepEqual(t.children.get('x.ch1'), ['x.ch1.t1', 'x.ch1.t2', 'x.ch1.t3']);
  assert.deepEqual(t.children.get('x.ch1.t1'), ['x.ch1.t1.s1']);
  assert.deepEqual(t.children.get('x.ch2'), ['x.ch2.t4']);
  assert.deepEqual(t.children.get('x.ch2.t4'), ['x.ch2.t4.s4']);
});

test('added nodes: flagged; never official under verifiedAll; other statuses unchanged; unknown keys are problems', () => {
  const mapping = { exam_a: { ch1: { status: 'official', sources: ['ssc_x'], verifiedAll: true } }, exam_b: { ch1: { status: 'unverified', sources: ['c'], childStatus: 'draft' } } };
  const t = new TreeSyllabus({ syllabusId: 'x', prefix: 'x', subjectId: 'x', text: BASE, mapping, additions: { 'ch1.t1': 'S s1 | Sub One | उप एक', bad: 'T z | Z | ज़' } });
  assert.deepEqual(t.problems, ['addition for unknown node x.bad']);
  assert.equal(t.getNode('x.ch1.t1').added, undefined, 'existing node not flagged');
  assert.equal(t.getNode('x.ch1.t1.s1').added, true);
  assert.equal(t.status('exam_a', 'x.ch1.t1'), 'official', 'verified text stays official');
  assert.equal(t.status('exam_a', 'x.ch1.t1.s1'), 'supplementary', 'added detail never official');
  assert.equal(t.status('exam_b', 'x.ch1.t1.s1'), 'draft', 'non-verified mapping: usual child status');
  assert.equal(t.publicNode('exam_a', t.getNode('x.ch1.t1.s1')).added, true);
  // The former leaf is now a parent; its id is unchanged.
  assert.deepEqual(t.leafIds('exam_a', 'x.ch1.t1'), ['x.ch1.t1.s1']);
});

test('Statistics: 12 official chapter headings unchanged; 35 topics / 112 subtopics added, all supplementary', () => {
  assert.deepEqual(validateAll(), []);
  const st = syllabusFor('ssc_cgl', 'statistics');
  const base = new TreeSyllabus({ syllabusId: 'b', prefix: 'st', subjectId: 'statistics', text: SSC_STATISTICS, mapping: {} });
  // Old ids, titles and order unchanged.
  assert.deepEqual(st.children.get('st'), base.children.get('st'));
  for (const id of base.nodes.keys()) {
    assert.equal(st.getNode(id).titleEn, base.getNode(id).titleEn);
    assert.equal(st.getNode(id).titleHi, base.getNode(id).titleHi);
    assert.equal(st.getNode(id).added, undefined);
    assert.equal(st.status('ssc_cgl', id), 'official');
    assert.deepEqual(st.sources('ssc_cgl', id), ['ssc_cgl_2026']);
  }
  const nodes = [...st.nodes.values()];
  const of = (ty) => nodes.filter((n) => n.nodeType === ty);
  assert.deepEqual([of('chapter').length, of('topic').length, of('subtopic').length, of('concept').length], [12, 35, 112, 0]);
  const added = nodes.filter((n) => n.added);
  assert.equal(added.length, 147);
  for (const n of added) {
    assert.equal(st.status('ssc_cgl', n.nodeId), 'supplementary', n.nodeId);
    assert.ok(/[A-Za-z]/.test(n.titleEn) && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
  }
  for (const c of of('chapter')) assert.ok(st.childIds('ssc_cgl', c.nodeId).length > 0, c.nodeId);
  for (const t of of('topic')) assert.ok(st.childIds('ssc_cgl', t.nodeId).length > 0, t.nodeId);
  for (const s of of('subtopic')) assert.equal(st.childIds('ssc_cgl', s.nodeId).length, 0);
  assert.deepEqual(Object.keys(STATISTICS_ADDITIONS), base.children.get('st').map((id) => id.split('.')[1]));
  // Mapped only where relevant (SSC CGL Paper-II / JSO).
  assert.deepEqual(st.examIds(), ['ssc_cgl']);
  assert.equal(SYLLABI.filter((s) => s.subjectId === 'statistics').length, 1);
  for (const e of ['ssc_chsl', 'ibps_po', 'rrb_ntpc', 'ibps_so_it']) assert.equal(syllabusFor(e, 'statistics'), null, e);
  // Flat (practice / mock) topics unchanged: one per official chapter.
  const flat = getSyllabus('ssc_cgl').subjects.find((s) => s.id === 'statistics');
  assert.equal(flat.topics.length, 12);
  assert.ok(!flat.learningOnly);
});

test('no added node anywhere is official (all trees, all exams)', () => {
  for (const s of SYLLABI) {
    if (!(s.children instanceof Map)) continue;
    for (const n of s.nodes.values()) {
      if (!n.added) continue;
      for (const e of s.examIds()) assert.notEqual(s.status(e, n.nodeId), 'official', `${e}/${n.nodeId}`);
    }
  }
  const cgl = coverageReport().find((r) => r.examId === 'ssc_cgl').subjects.find((s) => s.subjectId === 'statistics');
  assert.deepEqual([cgl.chapters, cgl.topics, cgl.subtopics, cgl.status.official, cgl.status.supplementary], [12, 35, 112, 12, 147]);
});
