import { LANGS, inLanguage, langBlock, servableIn } from './questionBank.js';
import { translationIssues } from './questionTranslator.js';

const DEVANAGARI = /[ऀ-ॿ]/;

/**
 * Problems of one bilingual bank record (empty = consistent):
 *   - en and hi: exactly 4 options each, one shared correctIndex in range
 *   - bilingual subjects: options map 1:1 (same numbers), same symbols, script
 *   - English Language: hi keeps the English question and options verbatim
 */
export function recordLanguageIssues(d) {
  const en = langBlock(d, 'en');
  const hi = langBlock(d, 'hi');
  const issues = [];
  for (const [l, b] of [['en', en], ['hi', hi]]) {
    if (b && (!Array.isArray(b.options) || b.options.length !== 4)) issues.push(`${l}_options_not_4`);
  }
  if (!Number.isInteger(d.correctIndex) || d.correctIndex < 0 || d.correctIndex > 3) issues.push('bad_correct_index');
  if (!en || !hi || issues.length) return issues;
  if (d.fixedLang === 'en') {
    if (hi.question !== en.question || JSON.stringify(hi.options) !== JSON.stringify(en.options)) issues.push('english_section_text_changed');
    return issues;
  }
  const from = d.sourceLang ?? 'en';
  const [src, t] = from === 'en' ? [en, hi] : [hi, en];
  const to = from === 'en' ? 'hi' : 'en';
  issues.push(...translationIssues({ ...src, correctIndex: d.correctIndex, topicId: d.topicId, subjectId: d.subjectId ?? null }, t, { from, to }));
  return issues;
}

/** Whole bank: records with a problem (read-only). */
export async function auditBank(db, { limit = 0 } = {}) {
  const out = { checked: 0, bilingual: 0, englishOnlySubject: 0, hindiOnlySubject: 0, pending: 0, failed: 0, problems: [] };
  const cursor = db.questionBank.find({}).limit(limit);
  for await (const d of cursor) {
    out.checked++;
    if (d.fixedLang === 'en') out.englishOnlySubject++;
    else if (d.fixedLang === 'hi') out.hindiOnlySubject++;
    else if (langBlock(d, 'en') && langBlock(d, 'hi')) out.bilingual++;
    if (d.translation?.status === 'pending') out.pending++;
    if (d.translation?.status === 'failed') out.failed++;
    const issues = recordLanguageIssues(d);
    if (issues.length) out.problems.push({ id: d._id, topicId: d.topicId, issues });
  }
  return out;
}

/**
 * A test (session / paper questions) in [lang]: every question is in [lang]
 * except language-subject questions; in a Hindi test only the English
 * Language section may have non-Hindi question text.
 */
export function testLanguageIssues(questions, lang) {
  const issues = [];
  questions.forEach((raw, index) => {
    const q = inLanguage(raw, lang);
    if (!servableIn(q, lang)) issues.push({ index, issue: `not_in_${lang}` });
    if (lang === 'hi' && q.fixedLang !== 'en' && !DEVANAGARI.test(String(q.question ?? ''))) issues.push({ index, issue: 'english_text_in_hindi_test' });
    if (lang === 'en' && q.fixedLang !== 'hi' && DEVANAGARI.test(String(q.question ?? ''))) issues.push({ index, issue: 'hindi_text_in_english_test' });
    const blocks = Object.values(raw.i18n ?? {});
    if (blocks.some((b) => b.options?.length !== 4)) issues.push({ index, issue: 'options_not_4' });
  });
  return issues;
}

/** Published / approved papers: each language they are offered in is clean. */
export async function auditPapers(db) {
  const out = [];
  const papers = await db.mockPapers.find({ status: { $in: ['approved', 'published'] } }).toArray();
  for (const p of papers) {
    for (const lang of p.languages ?? [p.language]) {
      const issues = testLanguageIssues(p.questions ?? [], lang);
      if (issues.length) out.push({ paperId: p._id, title: p.title, status: p.status, lang, issues: issues.slice(0, 20), count: issues.length });
    }
  }
  return { papers: papers.length, problems: out };
}

/** Published single-language papers that are not bilingual yet (conversion report). */
export async function singleLanguagePapers(db) {
  return db.mockPapers
    .find({ status: 'published', bilingual: { $ne: true } }, { projection: { title: 1, scope: 1, language: 1, number: 1, totalQuestions: 1 } })
    .toArray();
}

export { LANGS };
