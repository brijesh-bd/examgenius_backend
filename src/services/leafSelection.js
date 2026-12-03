// Project-wide syllabus selection rule (2026-12-02): a student selects exactly
// ONE final-level leaf; parents (subject, chapter, topic, any node with
// children) are navigation only. Enforced by the server for Study Notes,
// Practice / AI Question Generator, Learn Practice and Quick Revision.
// Mock tests (test assembly) are exempt. Saved content on parent nodes stays
// readable; only new selections are restricted.
import { z } from 'zod';

import { syllabusFor, syllabusOfNode } from '../data/syllabusTrees/index.js';

/** Hierarchy of the one selected leaf (subtopicId = the leaf). */
export const LeafSelection = z.object({
  subjectId: z.string().max(40),
  chapterId: z.string().max(120),
  topicId: z.string().max(160).nullable().optional(),
  subtopicId: z.string().max(160),
}).strict();

const fail = (status, message, code, details) => Object.assign(new Error(message), { status, code, ...(details ? { details } : {}) });

/**
 * 400 NOT_LEAF for a node with children in this exam's syllabus;
 * 400 SELECTION_MISMATCH when [selection] / [subjectId] do not match the
 * node's real path (subject, chapter, topic-level ancestor, leaf).
 */
export function checkLeaf(tree, exam, id, selection = null, subjectId = null) {
  if (tree.childIds(exam.id, id).length > 0) throw fail(400, 'Select one final-level subtopic.', 'NOT_LEAF');
  const wrong = [];
  if (subjectId && subjectId !== tree.subjectId) wrong.push('subjectId');
  if (selection) {
    const path = tree.pathOf(id).map((p) => p.nodeId);
    const expected = { subjectId: tree.subjectId, chapterId: path[0], topicId: path[1] ?? null, subtopicId: id };
    const got = { subjectId: selection.subjectId, chapterId: selection.chapterId, topicId: selection.topicId ?? null, subtopicId: selection.subtopicId };
    for (const k of Object.keys(expected)) if (expected[k] !== got[k] && !wrong.includes(k)) wrong.push(k);
  }
  if (wrong.length) throw fail(400, 'The selected subtopic does not match the syllabus hierarchy.', 'SELECTION_MISMATCH', { fields: wrong });
}

/** The tree of a node for this exam, or 400 INVALID_NODES. */
export function leafTree(exam, id) {
  const tree = syllabusOfNode(id, exam.id);
  if (!tree || !tree.hasExam(exam.id) || !tree.isApplicable(exam.id, id)) {
    throw fail(400, `${id} is not in the ${exam.name} syllabus`, 'INVALID_NODES');
  }
  return tree;
}

/**
 * Exactly ONE selection: a leaf node of the exam's tree, or — only for a
 * subject WITHOUT a tree for this exam — one flat topic. Several items →
 * 400 MULTIPLE_NODES; a chapter-level flat topic of a tree subject → 400
 * NOT_LEAF. Returns { tree, nodeId } for a node, { topicId } for a flat topic,
 * or null when nothing was selected (callers keep their own "select one" error).
 */
export function singleLeaf(exam, subjects, { topicIds = [], nodeIds = [], subjectId = null, selection = null }) {
  if (topicIds.length + nodeIds.length > 1) throw fail(400, 'Select only one final-level subtopic.', 'MULTIPLE_NODES');
  if (nodeIds.length === 1) {
    const tree = leafTree(exam, nodeIds[0]);
    checkLeaf(tree, exam, nodeIds[0], selection, subjectId);
    return { tree, nodeId: nodeIds[0] };
  }
  if (topicIds.length === 1) {
    const subject = subjects.find((s) => s.topics.some((t) => t.id === topicIds[0]));
    if (subject && syllabusFor(exam.id, subject.id)) {
      throw fail(400, 'This subject has a detailed syllabus: select one final-level subtopic.', 'NOT_LEAF');
    }
    return { topicId: topicIds[0] };
  }
  return null;
}
