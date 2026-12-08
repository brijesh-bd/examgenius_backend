// Questions written by a fallback (Flash-Lite) model are stored with status
// "needs_review": never picked for practice or mock tests. Once billing is on
// (or the primary model's daily quota is free again), this rewrites them with
// the PRIMARY models only and retires the fallback copies.
//   npm run regenerate-needs-review              (dry run: what would be regenerated)
//   npm run regenerate-needs-review -- --apply   (generates and writes)
// Same topic, language and difficulty; every new question goes through the
// normal checks (answer key, final answer, server calculation) and bank.add.
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { findExam, topicIndex } from '../src/services/examService.js';
import { isLiteModel } from '../src/services/geminiClient.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { GeminiQuestionGenerator } from '../src/services/questionGenerator.js';

const apply = process.argv.includes('--apply');
console.log(`GEMINI_API_KEY: ${config.ai.geminiApiKey ? 'set' : 'MISSING'}`);
const models = config.ai.geminiModels.filter((m) => !isLiteModel(m));
if (!models.length) {
  console.error('No non-Lite model configured (GEMINI_MODEL / GEMINI_FALLBACK_MODELS).');
  process.exit(1);
}

const db = await connectDb(config.mongo);
try {
  const groups = await db.questionBank
    .aggregate([
      { $match: { status: 'needs_review' } },
      { $group: { _id: { examId: '$examId', topicId: '$topicId', language: '$language', difficulty: '$difficulty' }, ids: { $push: '$_id' } } },
    ])
    .toArray();
  console.log(`${groups.reduce((n, g) => n + g.ids.length, 0)} fallback-model questions in ${groups.length} groups; models: ${models.join(' → ')}`);
  if (!apply) {
    for (const g of groups) console.log(`  ${g._id.examId} ${g._id.topicId} ${g._id.language} ${g._id.difficulty}: ${g.ids.length}`);
    console.log('Dry run. Run with -- --apply to regenerate.');
  } else {
    const bank = new QuestionBank(db.questionBank, db.sessions);
    const generator = new GeminiQuestionGenerator({ ...config.ai, geminiModels: models });
    let made = 0;
    for (const g of groups) {
      const { examId, topicId, language, difficulty } = g._id;
      const exam = findExam(examId);
      const entry = exam && topicIndex(examId).get(topicId);
      if (!entry) {
        console.warn(`  skip ${examId}/${topicId}: not in the syllabus any more`);
        continue;
      }
      try {
        const r = await generator.generate({
          exam,
          topics: [{ id: topicId, name: entry.topic.name, subjectName: entry.subject.name }],
          difficulty,
          count: g.ids.length,
          language,
        });
        const fresh = r.questions.filter((q) => !q.needsReview);
        await bank.add(fresh, { examId, language, model: r.model, subjectOf: () => entry.subject.id });
        // Retire as many fallback copies as were replaced.
        const retire = g.ids.slice(0, fresh.length);
        await db.questionBank.updateMany(
          { _id: { $in: retire }, status: 'needs_review' },
          { $set: { status: 'rejected', reviewedAt: new Date(), reviewedBy: 'regenerate-needs-review' }, $addToSet: { qualityIssues: 'replaced' } },
        );
        made += fresh.length;
        console.log(`  ${examId} ${topicId} ${language} ${difficulty}: ${fresh.length}/${g.ids.length} replaced (${r.model})`);
      } catch (err) {
        console.error(`  ${examId} ${topicId}: ${err.code ?? ''} ${err.message}`);
        if (err.quotaExhausted) {
          console.error('Primary model quota used up — stopping. Run again later.');
          break;
        }
      }
    }
    console.log(`Done: ${made} questions regenerated.`);
  }
} finally {
  await db.client.close();
}
