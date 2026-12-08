// Bilingual question records (one record, en + hi blocks) and the migration
// of one-language records: no data loss, idempotent, backup + restore, and
// readers serving only the languages a record really has.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { connectDb } from '../src/db.js';
import { LANG_FIELDS, QuestionBank, fromBankDoc, langBlock, langsOf, migrateDoc } from '../src/services/questionBank.js';
import { applyMigration, backup, listBackups, migrationPlan, restore } from '../src/services/bilingualMigration.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_bilingual';
let db;
let bank;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eg-bilingual-'));

const legacy = (id, language, extra = {}) => ({
  _id: id,
  fingerprint: `fp-${id}`,
  source: 'ai',
  examId: 'ssc_cgl',
  examIds: ['ssc_cgl'],
  language,
  topicId: 'quant.percentage',
  subjectId: 'quant',
  nodeId: null,
  difficulty: 'easy',
  question: language === 'hi' ? 'एक संख्या का 20% 40 है। संख्या ज्ञात कीजिए।' : 'If 20% of a number is 40, find the number.',
  options: ['100', '200', '300', '400'],
  correctIndex: 1,
  explanation: language === 'hi' ? '40 ÷ 0.2 = 200' : '40 / 0.2 = 200',
  steps: ['x × 0.2 = 40', 'x = 200'],
  concept: 'Percentage',
  tip: 'Divide by the rate.',
  wrongReasons: { 0: 'took 40% not 20%' },
  formula: 'x = part / rate',
  validation: { status: 'passed' },
  status: 'approved',
  textKey: `key-${id}`,
  reportCount: 2,
  createdAt: new Date('2026-01-01'),
  ...extra,
});

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
});

after(async () => {
  await db?.db.dropDatabase();
  await db?.client.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('migrateDoc moves every text field into its language block and drops nothing else', () => {
  const d = legacy('a', 'en');
  const u = migrateDoc(d);
  for (const f of LANG_FIELDS) assert.deepEqual(u.$set.en[f], d[f], f);
  assert.equal(u.$set.sourceLang, 'en');
  assert.deepEqual(u.$set.translation, { status: 'pending', to: 'hi' });
  assert.deepEqual(Object.keys(u.$unset).sort(), [...LANG_FIELDS, 'language'].sort());
  // Shared fields stay where they are (not in $set / $unset).
  for (const f of ['correctIndex', 'formula', 'examIds', 'status', 'difficulty', 'topicId', 'reportCount']) {
    assert.ok(!(f in u.$set) && !(f in u.$unset), f);
  }
  assert.equal(migrateDoc({ ...d, language: undefined }), null, 'already converted');
});

test('readers accept legacy and bilingual records', () => {
  const old = legacy('b', 'hi');
  assert.deepEqual(langsOf(old), ['hi']);
  assert.equal(langBlock(old, 'en'), null);
  const both = { _id: 'c', correctIndex: 2, en: { question: 'Q', options: ['a', 'b', 'c', 'd'] }, hi: { question: 'प्र', options: ['क', 'ख', 'ग', 'घ'] } };
  assert.deepEqual(langsOf(both), ['en', 'hi']);
  assert.equal(fromBankDoc(both, 'hi').question, 'प्र');
  assert.deepEqual(fromBankDoc(both, 'hi').options, ['क', 'ख', 'ग', 'घ']);
  assert.equal(fromBankDoc(both, 'en').correctIndex, 2);
});

test('plan → backup → apply converts every record without data loss; re-run is a no-op', async () => {
  await db.questionBank.insertMany([legacy('q1', 'en'), legacy('q2', 'en', { status: 'pending' }), legacy('q3', 'hi'), legacy('q4', 'xx')]);
  const before = await db.questionBank.find({}).sort({ _id: 1 }).toArray();

  const plan = await migrationPlan(db);
  assert.equal(plan.total, 4);
  assert.equal(plan.legacy, 4);
  assert.deepEqual(plan.legacyByLanguage.en, { total: 2, approved: 1, pending: 1 });
  assert.deepEqual(plan.blocked.unknownLanguage, ['xx']);
  assert.deepEqual(plan.toTranslate, { hi: 2, en: 1 });

  const b = await backup(db, { stamp: '20261206000000', dir: tmp });
  assert.equal(b.count, 4);
  assert.equal(JSON.parse(fs.readFileSync(b.file, 'utf8')).length, 4);
  assert.deepEqual(await listBackups(db), ['questionBank_backup_20261206000000']);

  const r = await applyMigration(db, { batchSize: 2 });
  assert.equal(r.converted, 3);
  assert.equal(r.skipped, 1);
  assert.equal(r.remainingLegacy, 1, 'unknown-language record left untouched for review');

  const after = new Map((await db.questionBank.find({}).toArray()).map((d) => [d._id, d]));
  assert.equal(after.size, 4);
  for (const old of before) {
    const now = after.get(old._id);
    if (old.language === 'xx') {
      assert.deepEqual(now, old);
      continue;
    }
    // Same text per language, same shared fields, same id.
    for (const f of LANG_FIELDS) assert.deepEqual(now[old.language][f], old[f], `${old._id}.${f}`);
    for (const f of ['correctIndex', 'formula', 'examIds', 'status', 'difficulty', 'topicId', 'subjectId', 'reportCount', 'fingerprint', 'textKey', 'createdAt']) {
      assert.deepEqual(now[f], old[f], `${old._id}.${f}`);
    }
    assert.equal(now.language, undefined);
    assert.equal(now.question, undefined);
    assert.equal(now.sourceLang, old.language);
    assert.equal(now.translation.status, 'pending');
  }

  const again = await applyMigration(db);
  assert.equal(again.converted, 0, 'idempotent');
  assert.equal((await migrationPlan(db)).staleIndexes.length, 0, 'language indexes dropped');
});

test('after migration a record is served only in the languages it has', async () => {
  const scope = { topicIds: ['quant.percentage'], difficulty: 'easy', count: 10, examId: 'ssc_cgl' };
  const en = await bank.pick({ ...scope, language: 'en' });
  const hi = await bank.pick({ ...scope, language: 'hi' });
  assert.deepEqual(en.map((q) => q.bankId).sort(), ['q1', 'q2']);
  assert.deepEqual(hi.map((q) => q.bankId), ['q3']);
  assert.match(hi[0].question, /[ऀ-ॿ]/);
  assert.equal((await bank.availability({ ...scope, language: 'en' })).total, 2);
  assert.equal((await bank.eligibleCounts({ topicIds: ['quant.percentage'], language: 'en', examId: 'ssc_cgl' })).get('quant.percentage').total, 1);
  // Admin queue keeps showing flat text (source language) plus both blocks.
  const queue = await bank.listForReview({ status: 'pending' });
  assert.equal(queue.items[0].question, legacy('q2', 'en').question);
  assert.deepEqual(queue.items[0].languages, ['en']);
});

test('new questions are stored bilingual-ready (source block, translation pending)', async () => {
  const [stored] = await bank.add(
    [{ topicId: 'quant.percentage', difficulty: 'medium', question: 'What is 10% of 250?', options: ['15', '20', '25', '30'], correctIndex: 2, explanation: '250 × 0.1 = 25', validation: { status: 'passed' } }],
    { examId: 'ssc_cgl', language: 'en', model: 'test' },
  );
  const d = await db.questionBank.findOne({ _id: stored.bankId });
  assert.equal(d.en.question, 'What is 10% of 250?');
  assert.equal(d.hi, undefined);
  assert.equal(d.language, undefined);
  assert.equal(d.sourceLang, 'en');
  assert.deepEqual(d.translation, { status: 'pending', to: 'hi' });
  assert.equal(d.correctIndex, 2);
});

test('restore puts the backup back exactly', async () => {
  await restore(db, 'questionBank_backup_20261206000000');
  const rows = await db.questionBank.find({}).toArray();
  assert.equal(rows.length, 4);
  assert.ok(rows.every((d) => d.language && d.question), 'legacy shape restored');
  await assert.rejects(() => restore(db, 'questionBank'), /Not a bank backup/);
});
