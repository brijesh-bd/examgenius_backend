// One-time backfill: moderation status for shared-bank questions stored
// before mock tests existed.
//   npm run bank-moderation            (dry run: prints what would change)
//   npm run bank-moderation -- --apply (writes)
// Only rows WITHOUT a status are touched. A row is approved when it passed
// the generator's validation and the structural quality checks; anything
// else becomes pending for an admin. Question content is never changed and
// nothing is regenerated or deleted.
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { examSubjects } from '../src/data/syllabus.js';
import { langBlock, qualityIssues, sourceLangOf, textKey } from '../src/services/questionBank.js';

const apply = process.argv.includes('--apply');
const subjectOfTopic = new Map();
for (const subjects of Object.values(examSubjects)) {
  for (const s of subjects) for (const t of s.topics) if (!subjectOfTopic.has(t.id)) subjectOfTopic.set(t.id, s.id);
}

const db = await connectDb(config.mongo);
const tally = { approved: 0, pending: 0 };
const reasons = {};
try {
  const seen = new Set();
  const cursor = db.questionBank.find({ status: { $exists: false } }).sort({ createdAt: 1 });
  for await (const d of cursor) {
    // Source-language text (bilingual records keep it in a language block).
    const lang = sourceLangOf(d);
    const flat = { ...d, ...langBlock(d, lang) };
    const issues = qualityIssues(flat, lang);
    if (d.validation?.status !== 'passed') issues.push('not_validated');
    const key = textKey(flat.question);
    const dupKey = `${lang}|${key}`;
    if (seen.has(dupKey)) issues.push('near_duplicate');
    seen.add(dupKey);
    const status = issues.length ? 'pending' : 'approved';
    tally[status]++;
    for (const i of issues) reasons[i] = (reasons[i] ?? 0) + 1;
    if (apply) {
      await db.questionBank.updateOne(
        { _id: d._id, status: { $exists: false } },
        { $set: { status, qualityIssues: issues, textKey: key, subjectId: d.subjectId ?? subjectOfTopic.get(d.topicId) ?? null, reportCount: d.reportCount ?? 0 } },
      );
    }
  }
  console.log(`${apply ? 'Updated' : 'Dry run —'} approved: ${tally.approved}, pending: ${tally.pending}`);
  console.log('Pending reasons:', reasons);
  if (!apply) console.log('Run with -- --apply to write.');
} finally {
  await db.client.close();
}
