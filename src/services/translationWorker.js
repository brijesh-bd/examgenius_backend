import { translatePending, translationReport } from './translationBackfill.js';

/**
 * Background job: translates every "translation pending" question of the
 * pool, so on-demand translation is rarely needed.
 *
 *   - one run every `intervalSeconds`, at most `perRun` questions per run
 *     (≈ perRun / 10 AI requests) → a steady, predictable AI usage
 *   - resumable: state lives on the records (translation.status), so a
 *     restart simply continues with what is still pending
 *   - an AI outage / quota error pauses the job for `backoffSeconds`
 *   - progress: one log line per run + the `translation_runs` collection
 *     (Admin → GET /admin/translation/status)
 */
export function startTranslationWorker({ db, translator, fixedLangOf, cfg, log = console }) {
  const runs = db.db.collection('translation_runs');
  const state = {
    startedAt: new Date(),
    running: false,
    runs: 0,
    lastRunAt: null,
    pausedUntil: null,
    lastError: null,
    totals: { hi: 0, en: 0, failed: 0, notApplicable: 0 },
    pending: null,
  };

  async function tick() {
    if (state.running || (state.pausedUntil && Date.now() < state.pausedUntil.getTime())) return;
    state.running = true;
    try {
      const s = await translatePending(db, { translator, fixedLangOf, limit: cfg.perRun });
      state.runs++;
      state.lastRunAt = new Date();
      state.totals.hi += s.translated.hi;
      state.totals.en += s.translated.en;
      state.totals.failed += s.givenUp;
      state.totals.notApplicable += s.notApplicable;
      state.pending = s.stillPending;
      if (s.aborted) {
        state.lastError = s.aborted;
        state.pausedUntil = new Date(Date.now() + cfg.backoffSeconds * 1000);
      }
      const did = s.translated.hi + s.translated.en + s.givenUp + s.failedNow + s.notApplicable;
      if (did || s.aborted) {
        log.info?.(`[translate-worker] +hi ${s.translated.hi} +en ${s.translated.en} failed ${s.givenUp} retry-later ${s.failedNow} pending ${s.stillPending}${s.aborted ? ` — paused: ${s.aborted}` : ''}`);
      }
      await runs.updateOne({ _id: 'worker' }, { $set: { ...state, running: false, updatedAt: new Date() } }, { upsert: true });
    } catch (err) {
      state.lastError = err.message;
      state.pausedUntil = new Date(Date.now() + cfg.backoffSeconds * 1000);
      log.error?.(`[translate-worker] run failed: ${err.message}`);
    } finally {
      state.running = false;
    }
  }

  const timer = setInterval(tick, cfg.intervalSeconds * 1000);
  timer.unref?.();
  const first = setTimeout(tick, 5000);
  first.unref?.();
  return { state, tick, stop: () => { clearInterval(timer); clearTimeout(first); } };
}

/** Admin progress view: pool status by language + the job's state. */
export async function translationStatus(db, worker = null) {
  return {
    pool: await translationReport(db),
    worker: worker?.state ?? (await db.db.collection('translation_runs').findOne({ _id: 'worker' })) ?? null,
  };
}
