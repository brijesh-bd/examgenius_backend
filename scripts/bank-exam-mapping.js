// One-time backfill: exam mappings for shared-bank questions stored before
// exam-wise pools existed.
//   npm run bank-exam-mapping            (dry run: prints what would change)
//   npm run bank-exam-mapping -- --apply (backs up, then writes)
// Only rows WITHOUT `examIds` are touched. examIds = the generating exam plus
// every exam whose syllabus lists the same topic id (topic ids, not names).
// `stage` is set to null (all levels): old questions are never treated as
// stage-specific. Question content, status and ids are never changed.
import fs from 'node:fs';
import path from 'node:path';

import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { examsForTopic } from '../src/services/bankPools.js';

const apply = process.argv.includes('--apply');
const db = await connectDb(config.mongo);
try {
  const filter = { examIds: { $exists: false } };
  const rows = await db.questionBank.find(filter, { projection: { examId: 1, topicId: 1 } }).toArray();
  const perExamCount = {};
  const unmapped = [];
  const plan = rows.map((d) => {
    const examIds = [...new Set([d.examId, ...examsForTopic(d.topicId)])].filter(Boolean);
    if (examIds.length === 0) unmapped.push(d._id);
    for (const e of examIds) perExamCount[e] = (perExamCount[e] ?? 0) + 1;
    return { _id: d._id, examIds };
  });
  console.log(`${rows.length} question(s) without examIds; ${unmapped.length} could not be mapped.`);
  console.log('Questions per exam after mapping:', perExamCount);
  if (!apply) {
    console.log('Dry run. Re-run with --apply to write (a backup is taken first).');
  } else if (rows.length) {
    const dir = path.resolve('backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `questionBank-before-exam-mapping-${Date.now()}.json`);
    const full = await db.questionBank.find(filter).toArray();
    fs.writeFileSync(file, JSON.stringify(full));
    console.log(`Backup: ${file} (${full.length} rows)`);
    let n = 0;
    for (const p of plan) {
      const r = await db.questionBank.updateOne({ _id: p._id, examIds: { $exists: false } }, { $set: { examIds: p.examIds, stage: null } });
      n += r.modifiedCount;
    }
    console.log(`Updated ${n} row(s).`);
  }
} finally {
  await db.client?.close?.();
  process.exit(0);
}
