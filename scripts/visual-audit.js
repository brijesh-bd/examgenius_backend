// Legacy Data Interpretation questions in the shared bank (charts / tables).
//
//   npm run visual-audit                       report only (no writes)
//   npm run visual-audit -- --convert-tables   inline "|" tables → structured data_table
//   npm run visual-audit -- --flag-missing     approved questions that refer to a graph
//                                              they do not contain → back to review
//
// Never deletes a question, never invents a value, never touches published
// mock papers (their questions are frozen snapshots) or student attempts.
// --convert-tables only converts a table that parses unambiguously (same
// number of non-empty cells on every row, numeric data present) and keeps the
// original text in `legacyQuestion` so the change can be undone.
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { LANGS, langBlock, sourceLangOf } from '../src/services/questionBank.js';
import { hasInlineData, normalizeVisual, parseInlineTable, refersToVisual } from '../src/services/questionVisual.js';

const args = new Set(process.argv.slice(2));
const convert = args.has('--convert-tables');
const flag = args.has('--flag-missing');

/** $set for the table-free text of every language a record has (old text kept for undo). */
function textUpdate(d) {
  if (d.question != null) return { question: stripTable(d.question), legacyQuestion: d.question };
  const set = {};
  for (const l of LANGS) {
    const q = langBlock(d, l)?.question;
    if (q == null) continue;
    set[`${l}.question`] = stripTable(q);
    set[`legacyQuestion_${l}`] = q;
  }
  return set;
}

/** Question text without its table lines (and markdown separator rows). */
export function stripTable(text) {
  return String(text)
    .split('\n')
    .filter((l) => !l.includes('|'))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const db = await connectDb(config.mongo);
const report = { scanned: 0, withVisual: 0, inlineTables: 0, convertible: 0, converted: 0, missingVisual: 0, missingApproved: 0, flagged: 0 };
const examples = { convertible: [], missing: [] };
try {
  const cursor = db.questionBank.find({}, { projection: { question: 1, language: 1, sourceLang: 1, en: 1, hi: 1, status: 1, visual: 1, qualityIssues: 1, topicId: 1 } });
  for await (const d of cursor) {
    report.scanned++;
    if (d.visual) { report.withVisual++; continue; }
    // Bilingual records: the source language decides; every language block is converted.
    const text = langBlock(d, sourceLangOf(d))?.question ?? '';
    const table = parseInlineTable(text);
    if (table) {
      report.inlineTables++;
      const title = stripTable(text).split('\n')[0].slice(0, 140) || 'Data';
      const { visual } = normalizeVisual({ type: 'data_table', title, columns: table.columns, rows: table.rows });
      const rest = stripTable(text);
      if (visual && rest.length >= 10) {
        report.convertible++;
        if (examples.convertible.length < 5) examples.convertible.push(d._id);
        if (convert) {
          const r = await db.questionBank.updateOne(
            { _id: d._id, visual: { $exists: false } },
            { $set: { visual, ...textUpdate(d), visualConvertedAt: new Date() } },
          );
          report.converted += r.modifiedCount;
        }
      }
      continue;
    }
    if (refersToVisual(text) && !hasInlineData(text)) {
      report.missingVisual++;
      if (examples.missing.length < 5) examples.missing.push(d._id);
      if (d.status === 'approved') {
        report.missingApproved++;
        if (flag) {
          const r = await db.questionBank.updateOne(
            { _id: d._id, status: 'approved' },
            { $set: { status: 'pending', visualFlaggedAt: new Date() }, $addToSet: { qualityIssues: 'visual_missing' } },
          );
          report.flagged += r.modifiedCount;
        }
      }
    }
  }
  console.log(JSON.stringify({ mode: convert || flag ? { convertTables: convert, flagMissing: flag } : 'report-only', ...report, exampleIds: examples }, null, 2));
} finally {
  await db.client.close();
}
