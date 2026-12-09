// Project-wide single-leaf rule (services/leafSelection.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkLeaf, singleLeaf } from '../src/services/leafSelection.js';
import { syllabusFor } from '../src/data/syllabusTrees/index.js';
import { findExam, getSyllabus } from '../src/services/examService.js';

const code = (fn) => {
  try {
    fn();
    return 'ok';
  } catch (e) {
    return `${e.status}:${e.code}`;
  }
};

test('singleLeaf: one leaf accepted; parents, chapters, several nodes and other exams refused', () => {
  const cases = [
    ['rrb_group_d', 'physics'], ['ibps_so_it', 'computer_networks'], ['ibps_so_it', 'professional_it'], ['rrb_ntpc', 'quant'],
    ['rrb_je', 'reasoning'], ['ssc_cgl', 'english'], ['ssc_cgl', 'statistics'], ['rrb_ntpc', 'general_awareness'],
  ];
  for (const [examId, subjectId] of cases) {
    const exam = findExam(examId);
    const subjects = getSyllabus(examId).subjects;
    const tree = syllabusFor(examId, subjectId);
    const chapter = tree.chapters(examId)[0];
    const leaf = tree.leafIds(examId, chapter.nodeId)[0];
    const leaf2 = tree.leafIds(examId, chapter.nodeId).at(-1);
    assert.equal(code(() => singleLeaf(exam, subjects, { nodeIds: [leaf], subjectId })), 'ok', `${subjectId}: ${leaf}`);
    assert.equal(code(() => singleLeaf(exam, subjects, { nodeIds: [chapter.nodeId] })), '400:NOT_LEAF', `${subjectId}: chapter`);
    const topic = tree.childIds(examId, chapter.nodeId)[0];
    if (tree.childIds(examId, topic).length) assert.equal(code(() => singleLeaf(exam, subjects, { nodeIds: [topic] })), '400:NOT_LEAF', `${subjectId}: topic`);
    if (leaf2 !== leaf) assert.equal(code(() => singleLeaf(exam, subjects, { nodeIds: [leaf, leaf2] })), '400:MULTIPLE_NODES');
    assert.equal(code(() => singleLeaf(exam, subjects, { nodeIds: [leaf], subjectId: 'nope' })), '400:SELECTION_MISMATCH');
  }
  const ntpc = findExam('rrb_ntpc');
  assert.equal(code(() => singleLeaf(ntpc, getSyllabus('rrb_ntpc').subjects, { nodeIds: ['cn.introduction.fundamentals.definition'] })), '400:INVALID_NODES', 'other exam');
});

test('singleLeaf: a flat topic only for subjects WITHOUT a tree; chapter-level flat topics of tree subjects refused', () => {
  const alp = findExam('rrb_alp');
  const subjects = getSyllabus('rrb_alp').subjects;
  const technical = subjects.find((s) => s.id === 'technical');
  assert.equal(syllabusFor('rrb_alp', 'technical'), null);
  assert.deepEqual(singleLeaf(alp, subjects, { topicIds: [technical.topics[0].id] }), { topicId: technical.topics[0].id });
  const reasoning = subjects.find((s) => s.id === 'reasoning');
  assert.equal(code(() => singleLeaf(alp, subjects, { topicIds: [reasoning.topics[0].id] })), '400:NOT_LEAF');
  assert.equal(code(() => singleLeaf(alp, subjects, { topicIds: [technical.topics[0].id, technical.topics[1].id] })), '400:MULTIPLE_NODES');
  assert.equal(singleLeaf(alp, subjects, {}), null, 'nothing selected → caller keeps its own message');
});

test('checkLeaf: the hierarchy must match the leaf path', () => {
  const exam = findExam('ibps_so_it');
  const tree = syllabusFor('ibps_so_it', 'computer_networks');
  const leaf = 'cn.introduction.fundamentals.definition';
  const good = { subjectId: 'computer_networks', chapterId: 'cn.introduction', topicId: 'cn.introduction.fundamentals', subtopicId: leaf };
  assert.equal(code(() => checkLeaf(tree, exam, leaf, good)), 'ok');
  for (const [k, v] of [['chapterId', 'cn.models'], ['topicId', 'cn.introduction.types'], ['subtopicId', 'cn.introduction.fundamentals.objectives'], ['subjectId', 'dbms']]) {
    assert.equal(code(() => checkLeaf(tree, exam, leaf, { ...good, [k]: v })), '400:SELECTION_MISMATCH', k);
  }
});
