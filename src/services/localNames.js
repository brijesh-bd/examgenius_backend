import { SUBJECT_NAMES_HI } from '../data/subjectLanguage.js';

/**
 * Subject / topic names in the language of a test. Subject names are
 * hand-written (data/subjectLanguage.js); topic names come from the
 * `topic_names` collection (TopicNameStore keeps this cache current).
 * Anything without a Hindi name keeps its English name.
 */
const topicsHi = new Map();

export function setTopicNamesHi(entries) {
  topicsHi.clear();
  for (const [id, hi] of entries) if (hi) topicsHi.set(id, hi);
}

export function setTopicNameHi(id, hi) {
  if (hi) topicsHi.set(id, hi);
  else topicsHi.delete(id);
}

export const topicNameIn = (lang, topicId, fallback) => (lang === 'hi' ? topicsHi.get(topicId) ?? fallback : fallback);
export const subjectNameIn = (lang, subjectId, fallback) => (lang === 'hi' ? SUBJECT_NAMES_HI[subjectId] ?? fallback : fallback);
