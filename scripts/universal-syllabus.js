/**
 * Merged universal syllabus: dry run.
 *   npm run universal-syllabus
 *
 * Reads the syllabus files only. Opens no database and changes nothing;
 * writes three review files to reports/universal-syllabus/:
 *   review.html  open in a browser (search, what was merged into what)
 *   tree.txt     plain printed list
 *   tree.json    the full result (subjects, exam links, old id → new place)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildUniversalSyllabus } from '../src/data/universalSyllabus/build.js';
import { reviewHtml, reviewText } from '../src/data/universalSyllabus/review.js';

const out = fileURLToPath(new URL('../reports/universal-syllabus/', import.meta.url));
const built = buildUniversalSyllabus();
mkdirSync(out, { recursive: true });
writeFileSync(`${out}tree.json`, JSON.stringify({ ...built, aliases: Object.fromEntries(built.aliases) }, null, 1));
writeFileSync(`${out}tree.txt`, reviewText(built));
writeFileSync(`${out}review.html`, reviewHtml(built));

const { noExam, ...stats } = built.stats;
console.log('Dry run: nothing was saved to the database.');
console.table(built.subjects.map((s) => ({
  subject: s.en,
  topics: s.topics.length,
  subtopics: s.topics.reduce((n, t) => n + t.subtopics.length, 0),
  miniTopics: s.topics.reduce((n, t) => n + t.subtopics.reduce((m, u) => m + u.minis.length, 0), 0),
})));
console.log(stats, `subtopics in no exam yet: ${noExam.length}`);
console.log(`Review files: ${out}`);
