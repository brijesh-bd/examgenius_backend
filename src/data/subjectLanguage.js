/**
 * Language of each subject's questions (`languageMode`), as in the real
 * SSC / Banking / Railway papers:
 *
 *   bilingual     written in English, translated into Hindi (Maths, Reasoning,
 *                 GK / GS, Computer, …) — the default
 *   english_only  English Language section: question and options stay in
 *                 English in every test; a Hindi-medium student gets the
 *                 explanation in Hindi
 *   hindi_only    Hindi Language section (व्याकरण …): written in Hindi, no
 *                 English version
 *
 * Topic overrides win over the subject mode (none today).
 */
export const LANGUAGE_MODES = Object.freeze(['bilingual', 'english_only', 'hindi_only']);

export const SUBJECT_LANGUAGE_MODE = Object.freeze({
  english: 'english_only',
  hindi: 'hindi_only',
});

export const TOPIC_LANGUAGE_MODE = Object.freeze({});

/** Language the question and options are written in for a mode (null = bilingual). */
export const questionLangOfMode = (mode) => (mode === 'english_only' ? 'en' : mode === 'hindi_only' ? 'hi' : null);

/**
 * Subjects whose translations must keep every maths symbol and Latin letter
 * group (series, coding-decoding, "A is the father of B") exactly.
 */
export const SYMBOL_STRICT_SUBJECTS = Object.freeze(new Set([
  'quant', 'reasoning', 'sm_science_math', 'sm_logical', 'sm_mental', 'statistics',
]));

/** Section / subject names in Hindi papers (hand-written, reviewed). */
export const SUBJECT_NAMES_HI = Object.freeze({
  quant: 'गणित',
  reasoning: 'सामान्य बुद्धि एवं तर्कशक्ति',
  general_awareness: 'सामान्य जागरूकता',
  general_science: 'सामान्य विज्ञान',
  physics: 'भौतिक विज्ञान',
  chemistry: 'रसायन विज्ञान',
  biology: 'जीव विज्ञान',
  technical: 'मूल विज्ञान एवं अभियांत्रिकी',
  sm_science_math: 'मूल विज्ञान, गणितीय एवं विश्लेषणात्मक क्षमता',
  sm_logical: 'तार्किक क्षमता',
  sm_mental: 'मानसिक तर्कशक्ति',
  english: 'अंग्रेज़ी भाषा',
  computer: 'कंप्यूटर ज्ञान',
  statistics: 'सांख्यिकी (प्रश्नपत्र-II, JSO)',
  finance_economics: 'सामान्य अध्ययन — वित्त एवं अर्थशास्त्र (प्रश्नपत्र-III, AAO)',
  je_civil: 'सामान्य अभियांत्रिकी (सिविल एवं संरचनात्मक)',
  je_electrical: 'सामान्य अभियांत्रिकी (विद्युत)',
  je_mechanical: 'सामान्य अभियांत्रिकी (यांत्रिक)',
  banking_awareness: 'सामान्य / बैंकिंग जागरूकता',
  hindi: 'हिंदी भाषा',
  professional_it: 'व्यावसायिक ज्ञान (IT)',
  computer_networks: 'कंप्यूटर नेटवर्क',
  operating_systems: 'ऑपरेटिंग सिस्टम',
  dbms: 'DBMS',
  data_structures: 'डेटा संरचना',
  algorithms: 'एल्गोरिदम',
});

/** languageMode of a topic of a subject (topic override → subject → bilingual). */
export function languageModeOf(subjectId, topicId = null, { subjects = SUBJECT_LANGUAGE_MODE, topics = TOPIC_LANGUAGE_MODE } = {}) {
  return (topicId && topics[topicId]) || (subjectId && subjects[subjectId]) || 'bilingual';
}
