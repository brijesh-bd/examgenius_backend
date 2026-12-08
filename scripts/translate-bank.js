// Adds the missing language to bilingual question records.
//
//   npm run translate-bank                   report only (no writes, no AI)
//   npm run translate-bank -- --run          translate up to 200 pending records
//   npm run translate-bank -- --run --limit 1000
//
// English-only → Hindi, Hindi-only → English (validated with the same answer
// checks and the same correctIndex). English / Hindi Language questions are
// marked "not applicable" instead of being translated. Needs GEMINI_API_KEY.
// Safe to re-run; take a backup first (npm run db-backup).
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { languagePolicy } from '../src/services/bilingualGeneration.js';
import { createQuestionTranslator } from '../src/services/questionTranslator.js';
import { translatePending, translationReport } from '../src/services/translationBackfill.js';

const args = process.argv.slice(2);
const run = args.includes('--run');
const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : 200;
const db = await connectDb(config.mongo);
try {
  console.log(`Database: ${config.mongo.db}`);
  console.log('Translation status (by source language):', JSON.stringify(await translationReport(db), null, 2));
  if (!run) {
    console.log('\nReport only. Use --run to translate pending records.');
  } else {
    const translator = createQuestionTranslator(config.ai, config.bank);
    if (!translator) throw new Error('GEMINI_API_KEY is not set: translation needs live AI.');
    const summary = await translatePending(db, {
      translator,
      fixedLangOf: languagePolicy(config.bank),
      limit,
      log: (s) => process.stdout.write(`\rtranslated hi ${s.translated.hi}, en ${s.translated.en}, failed ${s.failedNow + s.givenUp}   `),
    });
    console.log('\n\nSummary:', JSON.stringify(summary, null, 2));
    console.log('After:', JSON.stringify(await translationReport(db), null, 2));
  }
} catch (err) {
  console.error(`FAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.client?.close?.();
}
