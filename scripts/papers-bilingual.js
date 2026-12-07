// Converts published single-language mock papers to bilingual papers (the
// same questions in English and Hindi).
//
//   npm run papers-bilingual             report only: which papers, what is missing
//   npm run papers-bilingual -- --apply  back up, translate missing versions, convert
//
// A paper is converted only when EVERY question has both versions (English
// Language questions: English); otherwise it stays as it is (still offered in
// its own language) and is listed with the questions that are missing.
// Attempts and results are never touched. Needs GEMINI_API_KEY for --apply.
import fs from 'node:fs';
import path from 'node:path';

import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { PaperBank, requiredLangs } from '../src/services/paperBank.js';
import { QuestionBank, langBlock } from '../src/services/questionBank.js';
import { createQuestionTranslator } from '../src/services/questionTranslator.js';
import { singleLanguagePapers } from '../src/services/languageAudit.js';

const apply = process.argv.includes('--apply');
const db = await connectDb(config.mongo);
try {
  console.log(`Database: ${config.mongo.db}`);
  const list = await singleLanguagePapers(db);
  console.log(`Published papers not yet bilingual: ${list.length}`);
  for (const p of list) {
    const full = await db.mockPapers.findOne({ _id: p._id });
    const docs = await db.questionBank.find({ _id: { $in: full.questions.map((q) => q.bankId) } }).toArray();
    const lacking = docs.filter((d) => requiredLangs(d).some((l) => !langBlock(d, l))).length;
    console.log(`  ${p.title} [${p.language}] — ${full.questions.length} questions, ${lacking} need a translation`);
  }
  if (!apply) {
    console.log('\nReport only. Use --apply to convert (a backup is taken first).');
  } else if (list.length) {
    const translator = createQuestionTranslator(config.ai, config.bank);
    if (!translator) throw new Error('GEMINI_API_KEY is not set: translation needs live AI.');
    const dir = path.resolve('backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `mock_papers-before-bilingual-${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify(await db.mockPapers.find({ _id: { $in: list.map((p) => p._id) } }).toArray()));
    console.log(`\nBackup: ${file}`);
    const papers = new PaperBank(db, { bank: new QuestionBank(db.questionBank, db.sessions, { translator }), translator });
    let converted = 0;
    for (const p of list) {
      const full = await db.mockPapers.findOne({ _id: p._id });
      const bi = await papers.ensureBilingual(full);
      if (bi.missing.length) {
        await db.mockPapers.updateOne({ _id: p._id }, { $set: { translationMissing: bi.missing } });
        console.log(`  NOT converted: ${p.title} — ${bi.missing.length} question(s) missing: ${bi.missing.slice(0, 5).map((m) => `Q${m.index + 1} (${m.missing.join('+')})`).join(', ')}`);
        continue;
      }
      await db.mockPapers.updateOne({ _id: p._id, status: 'published' }, { $set: { questions: bi.questions, languages: bi.languages, bilingual: true, translationMissing: [], updatedAt: new Date() } });
      converted++;
      console.log(`  converted: ${p.title}`);
    }
    console.log(`\nConverted ${converted} of ${list.length}.`);
  }
} catch (err) {
  console.error(`FAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.client?.close?.();
}
