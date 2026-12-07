import fs from 'node:fs';
import path from 'node:path';

import { LANGS, migrateDoc } from './questionBank.js';

/**
 * One-language bank records → bilingual records (see questionBank.js).
 *
 *   plan     read-only report: what would change, what blocks it
 *   backup   full copy: a collection `questionBank_backup_<stamp>` AND a JSON
 *            file (both verified by count) — taken before any write
 *   apply    converts legacy records in batches; idempotent and resumable
 *            (only records still holding the flat `language` field are touched)
 *   restore  puts a backup collection back in place of `questionBank`
 *
 * Ids, answer keys, status, examIds, history, sessions and mock papers are
 * never changed (sessions and papers keep their own text copies).
 */

/** Legacy = flat one-language record (still has `language`). */
export const LEGACY = { language: { $exists: true } };

const BACKUP_PREFIX = 'questionBank_backup_';

/** Read-only migration report. */
export async function migrationPlan(db) {
  const bank = db.questionBank;
  const [total, legacy, bilingual, byLang, noText, indexes, sessions, papers] = await Promise.all([
    bank.countDocuments({}),
    bank.countDocuments(LEGACY),
    bank.countDocuments({ sourceLang: { $exists: true } }),
    bank.aggregate([{ $match: LEGACY }, { $group: { _id: { l: '$language', s: '$status' }, n: { $sum: 1 } } }]).toArray(),
    bank.countDocuments({ ...LEGACY, question: { $not: { $type: 'string' } } }),
    bank.indexes(),
    db.sessions.countDocuments({}),
    db.mockPapers.countDocuments({}),
  ]);
  const legacyByLanguage = {};
  for (const { _id, n } of byLang) {
    const row = (legacyByLanguage[_id.l ?? 'unknown'] ??= { total: 0 });
    row.total += n;
    row[_id.s ?? 'no_status'] = (row[_id.s ?? 'no_status'] ?? 0) + n;
  }
  const unknownLang = Object.keys(legacyByLanguage).filter((l) => !LANGS.includes(l));
  return {
    total,
    legacy,
    alreadyBilingual: bilingual,
    legacyByLanguage,
    // Records the migration cannot convert (left untouched, listed for review).
    blocked: { noQuestionText: noText, unknownLanguage: unknownLang },
    // After apply, each converted record waits for its other language here.
    toTranslate: Object.fromEntries(LANGS.map((l) => [LANGS.find((x) => x !== l), legacyByLanguage[l]?.total ?? 0])),
    staleIndexes: indexes.filter((i) => 'language' in i.key).map((i) => i.name),
    untouched: { sessions, mockPapers: papers },
  };
}

export const backupName = (stamp) => `${BACKUP_PREFIX}${stamp}`;

/** Full copy of the bank, as a collection and a JSON file; verified by count. */
export async function backup(db, { stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14), dir = path.resolve('backups') } = {}) {
  const name = backupName(stamp);
  const total = await db.questionBank.countDocuments({});
  await db.questionBank.aggregate([{ $match: {} }, { $out: name }]).toArray();
  const copied = await db.db.collection(name).countDocuments({});
  if (copied !== total) throw new Error(`Backup incomplete: ${copied} of ${total} records copied to ${name}`);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `questionBank-before-bilingual-${stamp}.json`);
  const rows = await db.db.collection(name).find({}).toArray();
  fs.writeFileSync(file, JSON.stringify(rows));
  if (rows.length !== total) throw new Error(`Backup file incomplete: ${rows.length} of ${total} records`);
  return { collection: name, file, count: total };
}

/** Converts every legacy record (batches; safe to re-run or resume). */
export async function applyMigration(db, { batchSize = 500, log = () => {} } = {}) {
  const bank = db.questionBank;
  // Unconvertible records (unknown language / no text) are never selected, so
  // each batch only holds records that leave the selection once converted.
  const convertible = { language: { $in: [...LANGS] }, question: { $type: 'string' } };
  const skipped = await bank.countDocuments({ $and: [LEGACY, { $nor: [convertible] }] });
  let converted = 0;
  for (;;) {
    const batch = await bank.find(convertible).limit(batchSize).toArray();
    if (batch.length === 0) break;
    // Guard on `language`: a record converted meanwhile is never converted twice.
    const ops = batch.map((d) => ({ updateOne: { filter: { _id: d._id, language: d.language }, update: migrateDoc(d) } }));
    const n = (await bank.bulkWrite(ops, { ordered: false })).modifiedCount;
    converted += n;
    log(`converted ${converted}, skipped ${skipped}`);
    if (n === 0) break; // nothing changed (concurrent writer): never loop forever
  }
  const dropped = [];
  for (const i of await bank.indexes()) {
    if ('language' in i.key) {
      await bank.dropIndex(i.name);
      dropped.push(i.name);
    }
  }
  return { converted, skipped, droppedIndexes: dropped, remainingLegacy: await bank.countDocuments(LEGACY) };
}

/** Replaces `questionBank` with a backup collection (indexes are kept). */
export async function restore(db, name) {
  if (!name.startsWith(BACKUP_PREFIX)) throw new Error(`Not a bank backup: ${name}`);
  const src = db.db.collection(name);
  const n = await src.countDocuments({});
  if (n === 0 && (await db.questionBank.countDocuments({})) > 0) throw new Error(`Backup ${name} is empty; refusing to restore`);
  await src.aggregate([{ $match: {} }, { $out: 'questionBank' }]).toArray();
  return { restored: n };
}

/** Backup collections, newest first. */
export async function listBackups(db) {
  const cols = await db.db.listCollections({ name: { $regex: `^${BACKUP_PREFIX}` } }).toArray();
  return cols.map((c) => c.name).sort().reverse();
}
