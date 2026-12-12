/**
 * "Read" marks of published notes (admin content, GET /content/notes/...):
 * one record per student + exam + node in `notes_read`
 * ({ userId, examId, nodeId, readAt, title fields }), unique on
 * userId + examId + nodeId so marking twice changes nothing (idempotent).
 * The exam page status (topicStatus) and Home "Recent activity" read them.
 */
import { examTreeSubjects, syllabusFor } from '../data/syllabusTrees/index.js';
import { findExam, topicIndex } from './examService.js';
import { subjectOfNode } from './freeAccess.js';

/** Title (+ subject) of a syllabus node or flat topic of this exam, or null when unknown. */
export function describeNode(examId, nodeId) {
  const subjectId = subjectOfNode(examId, nodeId);
  if (!subjectId) return null;
  const flat = topicIndex(examId).get(nodeId);
  if (flat) return { subjectId, subjectName: flat.subject.name, titleEn: flat.topic.name, titleHi: null, scope: 'topic' };
  const tree = examTreeSubjects(examId).includes(subjectId) ? syllabusFor(examId, subjectId) : null;
  const node = tree?.getNode?.(nodeId);
  return node ? { subjectId, subjectName: null, titleEn: node.titleEn, titleHi: node.titleHi ?? null, scope: 'node' } : null;
}

export class NotesReadStore {
  /** @param {import('mongodb').Collection} col  the `notes_read` collection */
  constructor(col, clock = () => new Date()) {
    this.col = col;
    this.now = clock;
  }

  /**
   * Marks [nodeId] read (first time wins: readAt is kept on repeats).
   * Returns { read: true, readAt, created }.
   */
  async markRead(userId, examId, nodeId) {
    const info = describeNode(examId, nodeId);
    const key = { userId, examId, nodeId };
    let created = false;
    try {
      const r = await this.col.updateOne(
        key,
        {
          $setOnInsert: {
            ...key,
            readAt: this.now(),
            examName: findExam(examId)?.name ?? examId,
            subjectId: info?.subjectId ?? null,
            subjectName: info?.subjectName ?? null,
            titleEn: info?.titleEn ?? null,
            titleHi: info?.titleHi ?? null,
            scope: info?.scope ?? 'node',
          },
        },
        { upsert: true },
      );
      created = r.upsertedCount === 1;
    } catch (err) {
      if (err?.code !== 11000) throw err; // two taps at once: the other one saved it
    }
    const doc = await this.col.findOne(key);
    return { read: true, readAt: new Date(doc.readAt).toISOString(), created };
  }

  /** Takes the mark back ("Mark as read" toggled off). */
  async unmark(userId, examId, nodeId) {
    await this.col.deleteOne({ userId, examId, nodeId });
    return { read: false };
  }
}
