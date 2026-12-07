import { LANGS, langBlock, sourceLangOf } from './questionBank.js';

/**
 * Backfill for bilingual records whose other language is missing
 * (`translation.status: 'pending'`): migrated one-language records and new
 * questions whose translation failed at generation time.
 *
 *   English-only → Hindi added (exam-paper terminology, same option order).
 *   Hindi-only   → English added; the English version must pass the same
 *                  answer checks as a new English question, with the SAME
 *                  correctIndex (questionTranslator.translationIssues).
 *   English Language: question / options stay English; only the explanation
 *   is translated into Hindi (mode 'explanation').
 *   Hindi Language: Hindi only, marked `translation.status: 'not_applicable'`.
 *
 * Only the missing language block and `translation` are written; question
 * ids, answer keys, status and the existing language are never changed.
 * Safe to re-run; each run handles up to [limit] records.
 */
export async function translatePending(db, { translator, fixedLangOf, limit = 200, batchSize = 10, maxAttempts = 3, log = () => {} }) {
  const bank = db.questionBank;
  const summary = { notApplicable: 0, translated: { hi: 0, en: 0 }, failedNow: 0, givenUp: 0, stillPending: 0, aborted: null };

  // 1. Language subjects: Hindi Language = one language by design;
  //    English Language = English text, Hindi explanation still to translate.
  const subjects = await bank.distinct('subjectId', { 'translation.status': { $in: ['pending', 'not_applicable'] } });
  for (const subjectId of subjects) {
    const only = fixedLangOf(subjectId);
    if (only === 'hi') {
      const r = await bank.updateMany(
        { subjectId, 'translation.status': 'pending' },
        { $set: { fixedLang: 'hi', translation: { status: 'not_applicable', at: new Date() } } },
      );
      summary.notApplicable += r.modifiedCount;
    } else if (only === 'en') {
      await bank.updateMany(
        { subjectId, 'hi.question': { $exists: false }, 'translation.status': { $in: ['pending', 'not_applicable'] } },
        { $set: { fixedLang: 'en', translation: { status: 'pending', to: 'hi', mode: 'explanation' } } },
      );
    }
  }

  // 2. Translate the rest, oldest first, grouped by direction.
  const rows = await bank.find({ 'translation.status': 'pending' }).sort({ createdAt: 1 }).limit(limit).toArray();
  const byDirection = new Map();
  for (const d of rows) {
    const from = sourceLangOf(d);
    const to = LANGS.find((l) => l !== from);
    if (!langBlock(d, from) || langBlock(d, to)) continue;
    const mode = d.fixedLang === 'en' ? 'explanation' : 'full';
    const key = `${from}|${mode}`;
    byDirection.set(key, [...(byDirection.get(key) ?? []), d]);
  }

  outer: for (const [key, docs] of byDirection) {
    const [from, mode] = key.split('|');
    const to = LANGS.find((l) => l !== from);
    for (let i = 0; i < docs.length; i += batchSize) {
      const batch = docs.slice(i, i + batchSize);
      const flat = batch.map((d) => ({ ...langBlock(d, from), correctIndex: d.correctIndex, topicId: d.topicId, subjectId: d.subjectId ?? null, difficulty: d.difficulty }));
      let results;
      try {
        results = await translator.translate({ questions: flat, from, to, mode });
      } catch (err) {
        // AI unavailable: stop here; nothing is marked failed for an outage.
        summary.aborted = err.message;
        break outer;
      }
      for (const [k, d] of batch.entries()) {
        const r = results[k];
        const guard = { _id: d._id, 'translation.status': 'pending' };
        if (r?.block) {
          // English Language: the Hindi version keeps the English question and options.
          const block = mode === 'explanation' ? { ...r.block, question: flat[k].question, options: [...flat[k].options] } : r.block;
          await bank.updateOne(guard, { $set: { [to]: block, translation: { status: 'done', at: new Date(), model: translator.model ?? null, backfilled: true, ...(mode === 'explanation' ? { mode } : {}) } } });
          summary.translated[to]++;
        } else {
          const attempts = (d.translation?.attempts ?? 0) + 1;
          const giveUp = attempts >= maxAttempts;
          await bank.updateOne(guard, {
            $set: {
              'translation.attempts': attempts,
              'translation.lastError': String(r?.error ?? 'missing').slice(0, 300),
              ...(giveUp ? { 'translation.status': 'failed' } : {}),
            },
          });
          if (giveUp) summary.givenUp++;
          else summary.failedNow++;
        }
      }
      log(summary);
    }
  }
  summary.stillPending = await bank.countDocuments({ 'translation.status': 'pending' });
  return summary;
}

/** Counts for the report: translation status per source language. */
export async function translationReport(db) {
  const rows = await db.questionBank
    .aggregate([{ $group: { _id: { s: { $ifNull: ['$translation.status', 'none'] }, l: { $ifNull: ['$sourceLang', '$language'] } }, n: { $sum: 1 } } }])
    .toArray();
  const out = {};
  for (const { _id, n } of rows) (out[_id.s] ??= {})[_id.l ?? 'unknown'] = n;
  return out;
}
