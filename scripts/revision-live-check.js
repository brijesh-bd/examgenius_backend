// Live check of the Quick Revision prompt against Gemini. Nothing is saved.
//   node scripts/revision-live-check.js <examId> <itemId> <en|hi>
import { config } from '../src/config.js';
import { findExam, findLearningItem, getSyllabus } from '../src/services/examService.js';
import { createRevisionGenerator, subjectKind } from '../src/services/quickRevision.js';

const [examId = 'ssc_cgl', itemId = 'quant.percentage', language = 'en'] = process.argv.slice(2);
const exam = findExam(examId);
let found = findLearningItem(examId, itemId);
if (!found) {
  for (const s of getSyllabus(examId).subjects) {
    const t = s.topics.find((x) => x.id === itemId);
    if (t) found = { subject: s, item: { id: t.id, topicName: t.name, unitName: null } };
  }
}
const chapter = found.item.unitName ? `${found.item.topicName} › ${found.item.unitName}` : found.item.topicName;
const kind = subjectKind(found.subject, chapter);
const started = Date.now();
try {
  const out = await createRevisionGenerator(config.ai).generate({ exam, subject: found.subject, chapter, scope: `- ${chapter}`, language, kind });
  const c = out.content;
  const counts = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Array.isArray(v) ? v.length : v ? 1 : 0]));
  console.log(JSON.stringify({ examId, itemId, language, kind, model: out.model, seconds: Math.round((Date.now() - started) / 1000), counts, dropped: out.quality.dropped }));
  console.log('OVERVIEW:', c.overview);
  if (c.formulas[0]) console.log('FORMULA[0]:', JSON.stringify(c.formulas[0]));
  console.log('LASTMINUTE[0..2]:', c.lastMinute.slice(0, 3));
} catch (err) {
  console.log(JSON.stringify({ examId, itemId, language, kind, failed: err.message, problems: err.problems ?? null }));
  process.exitCode = 1;
}
