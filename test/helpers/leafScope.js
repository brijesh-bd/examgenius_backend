// Tests: the single-leaf equivalent of an old chapter-level practice request.
// Project-wide rule (2026-12-02): practice selects ONE final-level leaf; the
// chapter's untagged / ancestor questions come in as inherited questions.
import { syllabusFor } from '../../src/data/syllabusTrees/index.js';
import { getSyllabus } from '../../src/services/examService.js';

/** First leaf of the chapter whose practice topic is [flatTopicId], or null (subject without a tree). */
export function leafOf(examId, flatTopicId) {
  const subject = (getSyllabus(examId)?.subjects ?? []).find((s) => s.topics.some((t) => t.id === flatTopicId));
  if (!subject) throw new Error(`${flatTopicId} is not a topic of ${examId}`);
  const tree = syllabusFor(examId, subject.id);
  if (!tree) return null;
  const chapters = tree.chapters.length === 1 ? tree.chapters(examId) : tree.chapters(examId, { includeSuperseded: true });
  for (const c of chapters) {
    if (tree.practiceTopic(examId, c.nodeId).id === flatTopicId) return tree.leafIds(examId, c.nodeId)[0];
  }
  throw new Error(`no chapter of ${examId} practises ${flatTopicId}`);
}

/** Body fields for /questions/generate & availability: one leaf, or one flat topic (no tree). */
export function practiceScope(examId, flatTopicId) {
  const leaf = leafOf(examId, flatTopicId);
  return leaf ? { topicIds: [], selectedNodeIds: [leaf] } : { topicIds: [flatTopicId] };
}

/** Body fields for /learn/start chapter mode. */
export function learnScope(examId, flatTopicId) {
  const leaf = leafOf(examId, flatTopicId);
  return leaf ? { nodeId: leaf } : { topicIds: [flatTopicId] };
}
