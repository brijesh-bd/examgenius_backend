import crypto from 'node:crypto';

import { listCategories } from './examService.js';
import { CONTENT_VERSION, NOTES_PROMPT_VERSION } from './notesGenerator.js';

/**
 * Shared cache of COMPLETE study notes (collection notes_cache). AI notes for
 * a syllabus node are the same for every student, so the first generation
 * is reused by everyone; each student still gets their own Library note
 * (personal note, bookmark, progress stay per student).
 *
 * Key = exam × syllabus node/topic × language × coverage × prompt version ×
 * content version × syllabus version. A new prompt or syllabus version means
 * a new key, so stale notes are never served (old entries are kept).
 */
export class NotesCache {
  constructor({ notesCache }) {
    this.col = notesCache;
  }

  static key({ examId, targetId, language, coverage = 'complete', syllabusVersion }) {
    const parts = { examId, targetId, language, coverage, syllabusVersion, prompt: NOTES_PROMPT_VERSION, content: CONTENT_VERSION };
    return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 40);
  }

  /**
   * v2 shared key (2026-12-03): exam FAMILY (railway / ssc / banking) × node ×
   * hash of the exact scope text sent to the AI × language × versions. Exams
   * whose syllabus content for the node is identical share one copy; any
   * difference (other sub-tree, other mapping) gives another key.
   */
  static scopedKey({ examId, targetId, scopeText = '', language, coverage = 'complete', syllabusVersion }) {
    const family = NotesCache.familyOf(examId);
    const scope = crypto.createHash('sha256').update(String(scopeText)).digest('hex').slice(0, 16);
    const parts = { v: 2, family, targetId, scope, language, coverage, syllabusVersion, prompt: NOTES_PROMPT_VERSION, content: CONTENT_VERSION };
    return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 40);
  }

  /** 'railway' | 'ssc' | 'banking' (the exam itself when it is in no category). */
  static familyOf(examId) {
    return listCategories().find((c) => c.exams.some((e) => e.id === examId))?.id ?? examId;
  }

  /** Exam shown to the AI for family-shared notes (no single-exam wording). */
  static familyExam(exam) {
    const c = listCategories().find((x) => x.exams.some((e) => e.id === exam.id));
    if (!c) return exam;
    const names = c.exams.slice(0, 6).map((e) => e.name).join(', ');
    return { ...exam, name: `${c.name} examinations (${names})` };
  }

  get(key) {
    return this.col.findOne({ _id: key });
  }

  /** Latest generation wins (a regenerate replaces the shared copy). */
  async put(key, doc) {
    const now = new Date();
    await this.col.replaceOne({ _id: key }, { ...doc, _id: key, promptVersion: NOTES_PROMPT_VERSION, updatedAt: now }, { upsert: true });
  }
}
