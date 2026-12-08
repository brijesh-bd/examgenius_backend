// Read-only language check of the question bank and the mock papers.
//
//   npm run bank-language-audit
//
// Bank: every record with both languages has 4 options in each, one shared
// correctIndex, options that map 1:1 (same numbers / symbols), and English
// Language questions keep the English text in the Hindi version.
// Papers: in every language a paper is offered in, no question is in the
// wrong language (a Hindi paper has English text only in the English section).
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { auditBank, auditPapers, singleLanguagePapers } from '../src/services/languageAudit.js';

const db = await connectDb(config.mongo);
try {
  console.log(`Database: ${config.mongo.db}`);
  const bank = await auditBank(db);
  console.log(`\nQuestion bank: ${bank.checked} records — bilingual ${bank.bilingual}, English Language ${bank.englishOnlySubject}, Hindi Language ${bank.hindiOnlySubject}, translation pending ${bank.pending}, failed ${bank.failed}`);
  console.log(`Records with problems: ${bank.problems.length}`);
  for (const p of bank.problems.slice(0, 50)) console.log(`  ${p.id} (${p.topicId}): ${p.issues.join('; ')}`);
  const papers = await auditPapers(db);
  console.log(`\nApproved / published papers: ${papers.papers}; with language problems: ${papers.problems.length}`);
  for (const p of papers.problems) console.log(`  ${p.title} [${p.lang}] ${p.status}: ${p.count} issue(s), e.g. ${p.issues.slice(0, 3).map((i) => `Q${i.index + 1} ${i.issue}`).join(', ')}`);
  const single = await singleLanguagePapers(db);
  console.log(`\nPublished papers not yet bilingual: ${single.length}${single.length ? ' (npm run papers-bilingual)' : ''}`);
  if (bank.problems.length || papers.problems.length) process.exitCode = 2;
} finally {
  await db.client?.close?.();
}
