/**
 * Free plan: the first chapter(s) of every subject of every exam are free,
 * the rest is Pro. One place for the rule (server gates + `locked` / `free`
 * flags in syllabus responses).
 *
 * "First chapter" = the first chapter the exam page shows for that subject:
 * the first visible chapter of the subject's concept tree (retired and
 * superseded chapters skipped), or the first flat topic for a subject
 * without a tree. Everything under a free chapter (topics, sub-topics) is free,
 * and so is the chapter's practice topic (the flat topic id that Quick
 * Revision and chapter tests use for it).
 */
import { examTreeSubjects, subjectSuperseded, syllabusFor } from '../data/syllabusTrees/index.js';
import { getSyllabus, topicIndex } from './examService.js';

const cache = new Map();

function treeOfSubject(examId, subjectId) {
  return examTreeSubjects(examId).includes(subjectId) ? syllabusFor(examId, subjectId) : null;
}

/** Ids of the free chapters of one exam subject, in exam-page order. */
export function freeChapterIds(examId, subjectId, perSubject = 1) {
  const n = Math.max(0, Number(perSubject) || 0);
  const key = `${examId}|${subjectId}|${n}`;
  if (cache.has(key)) return cache.get(key);
  let ids = [];
  const subject = (getSyllabus(examId)?.subjects ?? []).find((s) => s.id === subjectId);
  if (subject && !subjectSuperseded(examId, subjectId)) {
    const tree = treeOfSubject(examId, subjectId);
    ids = tree ? tree.chapters(examId).slice(0, n).map((c) => c.nodeId) : subject.topics.slice(0, n).map((t) => t.id);
  }
  cache.set(key, ids);
  return ids;
}

/** Free chapter ids plus the flat practice topic of each free tree chapter. */
function freeIds(examId, subjectId, perSubject) {
  const key = `ids|${examId}|${subjectId}|${perSubject}`;
  if (cache.has(key)) return cache.get(key);
  const chapters = freeChapterIds(examId, subjectId, perSubject);
  const tree = treeOfSubject(examId, subjectId);
  const ids = [...chapters];
  if (tree?.practiceTopic) {
    for (const c of chapters) {
      const topic = tree.practiceTopic(examId, c)?.id;
      if (topic && !ids.includes(topic)) ids.push(topic);
    }
  }
  cache.set(key, ids);
  return ids;
}

/** Subject of a node (tree node or flat topic) in this exam, or null. */
export function subjectOfNode(examId, nodeId) {
  const flat = topicIndex(examId).get(nodeId);
  if (flat) return flat.subject.id;
  for (const s of examTreeSubjects(examId)) {
    const tree = syllabusFor(examId, s);
    if (tree?.getNode?.(nodeId)) return s;
  }
  return null;
}

const under = (id, chapter) => id === chapter || id.startsWith(`${chapter}.`);

/**
 * True when [nodeId] (chapter, topic, sub-topic, or flat / practice topic)
 * lies in a free chapter of its subject. perSubject null = no chapter limit
 * (every node free). subjectId may be null: it is found from the node.
 * An id unknown to this exam is not free.
 */
export function isNodeFree(examId, subjectId, nodeId, perSubject = 1) {
  if (perSubject == null) return true;
  if (!examId || !nodeId) return false;
  const id = String(nodeId);
  const subjects = [subjectId, subjectOfNode(examId, id)].filter((s, i, a) => s && a.indexOf(s) === i);
  return subjects.some((s) => freeIds(examId, s, perSubject).some((c) => under(id, c)));
}
