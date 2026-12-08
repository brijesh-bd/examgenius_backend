import { SUBJECT_LANGUAGE_MODE, languageModeOf, questionLangOfMode } from '../data/subjectLanguage.js';

/**
 * Bilingual generation: every new question is written ONCE, then completed in
 * the other language — whatever language the student picked:
 *
 *   bilingual     English first, then translated into Hindi (same option
 *                 order, same answer, same numbers / symbols)
 *   english_only  English Language: written in English; question and options
 *                 stay English in both versions, only the explanation (and
 *                 steps, concept, tip) is translated for Hindi students
 *   hindi_only    Hindi Language: written in Hindi; no English version
 *
 * Output questions are the generator's flat questions (source language) plus:
 *   sourceLang        'en' | 'hi'
 *   fixedLang         language of the question text for language subjects, else null
 *   subjectId         from the request topic
 *   translations      { hi: block } when the translation passed every check
 *   translationError  why it is missing (record stays "pending" for the backfill)
 */

/** subjectId → languageMode, from config (`bank.languageModes`) or the defaults. */
export function languageModes(bankConfig = {}) {
  const subjects = bankConfig.languageModes ?? SUBJECT_LANGUAGE_MODE;
  return (subjectId, topicId = null) => languageModeOf(subjectId, topicId, { subjects });
}

/** subjectId → its only question language ('en' / 'hi'), or null for bilingual subjects. */
export function languagePolicy(bankConfig = {}) {
  const modeOf = languageModes(bankConfig);
  return (subjectId, topicId = null) => questionLangOfMode(modeOf(subjectId, topicId));
}

/** [count] split over groups in proportion to their topic counts (sums to count). */
function splitByTopics(count, groups) {
  const total = groups.reduce((a, g) => a + g.topics.length, 0);
  let left = count;
  return groups.map((g, i) => {
    const n = i === groups.length - 1 ? left : Math.min(left, Math.max(1, Math.round((count * g.topics.length) / total)));
    left -= n;
    return { ...g, count: n };
  });
}

/**
 * @param fixedLangOf subjectId → 'en' | 'hi' | null (see languagePolicy)
 */
export function createBilingualGenerator({ generator, translator, fixedLangOf, log = console }) {
  return {
    bilingual: true,
    async generate(request) {
      const subjectOfTopic = new Map(request.topics.map((t) => [t.id, t.subjectId ?? null]));
      const fixedOfTopic = (topicId) => fixedLangOf(subjectOfTopic.get(topicId), topicId);
      const hiOnly = request.topics.filter((t) => fixedOfTopic(t.id) === 'hi');
      const others = request.topics.filter((t) => fixedOfTopic(t.id) !== 'hi');
      const groups = splitByTopics(request.count, [
        ...(others.length ? [{ lang: 'en', topics: others }] : []),
        ...(hiOnly.length ? [{ lang: 'hi', topics: hiOnly }] : []),
      ]).filter((g) => g.count > 0);

      const questions = [];
      let model = null;
      let isPreview = false;
      for (const g of groups) {
        const r = await generator.generate({ ...request, topics: g.topics, count: g.count, language: g.lang });
        model = r.model ?? model;
        if (r.isPreview) {
          // Sample questions (no live AI): shown as before, never stored.
          isPreview = true;
          questions.push(...r.questions);
          continue;
        }
        const qs = r.questions.map((q) => ({
          ...q,
          subjectId: q.subjectId ?? subjectOfTopic.get(q.topicId) ?? null,
          sourceLang: g.lang,
          fixedLang: fixedOfTopic(q.topicId),
        }));
        if (g.lang === 'en' && translator) {
          // Full translation (bilingual) and explanation-only (English Language).
          for (const [mode, list] of [['full', qs.filter((q) => !q.fixedLang)], ['explanation', qs.filter((q) => q.fixedLang === 'en')]]) {
            if (!list.length) continue;
            let results;
            try {
              results = await translator.translate({ questions: list, from: 'en', to: 'hi', mode });
            } catch (err) {
              // AI unavailable for translation: keep the English questions (Hindi pending).
              log.warn?.(`[translate] failed for ${list.length} question(s): ${err.message}`);
              results = list.map(() => ({ error: `ai_unavailable: ${err.message}` }));
            }
            list.forEach((q, i) => {
              if (results[i]?.block) q.translations = { hi: results[i].block };
              else q.translationError = results[i]?.error ?? 'missing';
            });
          }
          if (translator.model) model = `${model}+${translator.model}`;
        }
        questions.push(...qs);
      }
      return { questions, model, isPreview };
    },
  };
}
