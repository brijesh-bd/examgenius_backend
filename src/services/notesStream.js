import crypto from 'node:crypto';
import { logAi, tokenUsage } from './aiLog.js';
import { isLiteModel } from './geminiClient.js';

import { NOTE_PARTS, NOTE_SECTIONS } from './notesGenerator.js';
import { NotesCache } from './notesCache.js';

/**
 * POST /notes/generate/stream — complete AI Study Notes as Server-Sent Events.
 *
 * Events (each `event: <name>\ndata: <json>\n\n`):
 *   status  {stage: checking | generating | saving, joined?, waiting?}
 *   done    {source: saved | cache | ai | joined, note, timing}
 *   error   {code, error}    nothing was saved or counted
 *
 * Protocol 2 (request body `protocol: 2`, current app):
 *   block   {seq, key, index, item}  one COMPLETED, validated piece (overview,
 *                                    an explanation section with its visuals,
 *                                    a table …). Never half-written JSON.
 *   draft   {key, index, item}       the section being written: heading + its
 *                                    finished paragraphs only (replaced by the block)
 *   reset   {}                       the AI restarted its answer: drop blocks so far
 * Protocol 1 (older app builds, default):
 *   partial {content}                readable content so far (throttled)
 *
 * Order: this request's saved note (requestKey) → the student's saved note
 * for the same cache key → the shared notes cache → join a generation of the
 * same topic already running here (blocks so far are replayed) → another
 * server already generating it (wait for its shared copy) → ONE new streamed
 * generation. The note is saved even if the app disconnects; reconnecting
 * with the same requestKey returns it (or rejoins, with every block so far).
 * `regenerate: true` skips the saved/cached copies.
 */
export function registerNotesStream(api, deps) {
  const {
    requireAuth, findExam, resolveNotesTarget, parseBody, notes, notesQuota, notesGenerator, notesCache, toPublicNote, aiErrorInfo,
    leases = null, log = console, waitPollMs = 3000, waitMaxMs = 7 * 60_000, heartbeatMs = 60_000,
  } = deps;
  /** cacheKey → job — one AI generation per topic at a time on this server. */
  const jobs = new Map();
  const owner = `notes:${process.pid}:${crypto.randomUUID().slice(0, 8)}`;

  function startJob(cacheKey, exam, target, language, variant = 'standard', lease = null) {
    // listeners: { proto, send(event, data) }; blocks: every completed block so far (replayed to joiners).
    // progress: latest state of every parallel part (replayed to joiners).
    const job = { listeners: new Set(), lastPartial: null, blocks: [], draft: null, progress: null };
    const each = (proto, event, data) => {
      for (const l of job.listeners) if ((l.proto >= 2) === (proto >= 2)) l.send(event, data);
    };
    const all = (event, data) => {
      for (const l of job.listeners) l.send(event, data);
    };
    job.promise = (async () => {
      // Start on the next tick, after the starting request attached its listener.
      await null;
      const beat = lease ? setInterval(() => leases.renew(lease, owner).catch(() => {}), heartbeatMs) : null;
      try {
        const r = await notesGenerator.generateStream(
          {
            exam,
            subject: target.subject,
            topic: target.topic,
            concept: target.concept,
            language,
            scope: target.scope,
            subjectGuide: target.subjectGuide,
            coverage: 'complete',
            sections: NOTE_SECTIONS,
            variant,
          },
          {
            onPartial: (content) => {
              job.lastPartial = content;
              each(1, 'partial', { content });
            },
            wantsPartial: () => [...job.listeners].some((l) => l.proto < 2),
            onBlock: ({ key, index, item }) => {
              const block = { seq: job.blocks.length, key, index, item };
              job.blocks.push(block);
              if (job.draft?.index === index && job.draft.key === key) job.draft = null;
              each(2, 'block', block);
            },
            onDraft: (draft) => {
              job.draft = draft;
              each(2, 'draft', draft);
            },
            onReset: (which) => {
              // One parallel part restarts: drop only its blocks, then resend
              // the rest (clients clear everything on `reset`).
              const keys = which?.keys ?? null;
              job.blocks = keys ? job.blocks.filter((b) => !keys.includes(b.key)).map((b, seq) => ({ ...b, seq })) : [];
              if (!keys || keys.includes('explanation')) job.draft = null;
              each(2, 'reset', {});
              for (const b of job.blocks) each(2, 'block', b);
              if (job.draft) each(2, 'draft', job.draft);
            },
            // Parallel parts: which one is writing / done / retrying.
            onProgress: (p) => {
              const parts = { ...(job.progress?.parts ?? Object.fromEntries(NOTE_PARTS.map((x) => [x.id, 'waiting']))), [p.part]: p.state };
              job.progress = { part: p.part, state: p.state, done: p.done, total: p.total, parts };
              all('progress', job.progress);
            },
          },
        );
        // "Study next" always comes from the syllabus (real ids), never the AI.
        const content = { ...r.content, nextTopics: target.nextTopics };
        const t = Date.now();
        // Personalised notes never touch the shared Standard Notes cache.
        // A failed cache write never throws the generated (paid) notes away:
        // the student's own copy is still saved below.
        let cached = false;
        // Fallback (Flash-Lite) notes are never kept in the shared cache: the
        // next student gets notes from the primary model instead.
        const lite = [r.model].flat().some((m) => m && isLiteModel(String(m)));
        if (lite) log.warn?.(`[notes-stream] ${cacheKey}: written by ${r.model} — not cached`);
        if (notesCache && variant === 'standard' && !lite) {
          cached = await notesCache.put(cacheKey, {
            examId: exam.id,
            targetId: target.targetId,
            language,
            coverage: 'complete',
            syllabusVersion: target.syllabusVersion,
            content,
            model: r.model,
            usage: r.usage ?? null,
            createdAt: new Date(),
          }).then(
            () => true,
            (err) => {
              log.error?.(`[notes-stream] shared cache write failed for ${cacheKey}: ${err?.message}`);
              return false;
            },
          );
        }
        if (lease) await leases.finish(lease, owner, { state: 'done' }).catch(() => {});
        return { ...r, content, cached, cacheWriteMs: Date.now() - t };
      } catch (err) {
        if (lease) await leases.finish(lease, owner, { state: 'failed', error: err?.message }).catch(() => {});
        throw err;
      } finally {
        if (beat) clearInterval(beat);
      }
    })();
    job.promise.catch(() => {}).finally(() => jobs.delete(cacheKey));
    jobs.set(cacheKey, job);
    return job;
  }

  /** Another server holds the lease: wait for its shared copy (polling, no AI call here). */
  async function waitForShared(cacheKey, isClosed) {
    const until = Date.now() + waitMaxMs;
    while (Date.now() < until && !isClosed()) {
      await new Promise((r) => setTimeout(r, waitPollMs));
      const hit = await notesCache.get(cacheKey);
      if (hit) return hit;
      const lease = await leases.get(`notes:${cacheKey}`);
      // The other server gave up (failed / lease expired): stop waiting.
      if (!lease || lease.state !== 'generating' || (lease.leaseUntil && new Date(lease.leaseUntil) < new Date())) {
        return (await notesCache.get(cacheKey)) ?? null;
      }
    }
    return null;
  }

  api.post('/notes/generate/stream', requireAuth, async (req, res) => {
    const body = parseBody(req.body ?? {});
    const regenerate = req.body?.regenerate === true;
    const proto = req.body?.protocol === 2 ? 2 : 1;
    const exam = findExam(body.examId);
    if (!exam) throw Object.assign(new Error('Unknown exam'), { status: 404 });
    // Invalid syllabus ids fail here as a normal JSON 400, before streaming.
    const target = resolveNotesTarget(exam, body);
    const userId = req.user._id;
    const language = body.language;

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.flushHeaders?.();
    let closed = false;
    res.on('close', () => (closed = true));
    const send = (event, data) => {
      if (!closed) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    // Keeps proxies and mobile networks from dropping a quiet connection.
    const ping = setInterval(() => !closed && res.write(': ping\n\n'), 15_000);

    const started = Date.now();
    const timing = { dbMs: 0, aiMs: null, ttfbMs: null };
    const db = async (fn) => {
      const t = Date.now();
      try {
        return await fn();
      } finally {
        timing.dbMs += Date.now() - t;
      }
    };
    const variant = body.variant ?? 'standard';
    const keyParts = { examId: exam.id, targetId: target.targetId, language, coverage: 'complete', syllabusVersion: target.syllabusVersion };
    // Shared per exam family where the content is identical (see NotesCache.scopedKey).
    const sharedKey = NotesCache.scopedKey({ ...keyParts, scopeText: target.scope ?? '' });
    // Copies cached before v2 (per exam) are still served to that same exam.
    const legacyKey = NotesCache.key(keyParts);
    // Personalised: this student's own key (and AI job), never the shared one.
    const cacheKey = variant === 'standard' ? sharedKey : `p:${userId}:${variant}:${sharedKey}`;
    const save = (content, model) =>
      notes.create({
        userId,
        requestKey: body.requestKey ?? null,
        exam,
        subject: target.subject,
        topic: target.topic,
        parentTopic: target.parentTopic,
        unitName: target.unitName,
        language,
        level: 'exam',
        sections: NOTE_SECTIONS,
        content,
        model,
        extra: { ...target.extra, coverage: 'complete', cacheKey, variant, personalized: variant !== 'standard' },
      });
    const finish = (note, source, usage = null) => {
      timing.totalMs = Date.now() - started;
      send('done', { source, note: toPublicNote(note), timing });
      // Structured outcome (the AI call itself is logged by the Gemini client).
      logAi(log, 'notes_stream', {
        outcome: 'ok', source, proto, examId: exam.id, targetId: target.targetId, language, variant,
        saved: true, clientConnected: !closed, totalMs: timing.totalMs, aiMs: timing.aiMs, firstOutputMs: timing.ttfbMs,
        dbMs: timing.dbMs, tokens: tokenUsage(usage), parts: timing.parts,
      });
      const u = usage ?? {};
      log.log?.(
        `[notes-stream] ${exam.id} ${target.targetId} ${language} source=${source} proto=${proto} total=${timing.totalMs}ms` +
          ` ai=${timing.aiMs ?? '-'}ms ttfb=${timing.ttfbMs ?? '-'}ms db=${timing.dbMs}ms` +
          ` tokens in=${u.promptTokenCount ?? '-'} out=${u.candidatesTokenCount ?? '-'} cached=${u.cachedContentTokenCount ?? 0} thoughts=${u.thoughtsTokenCount ?? 0}`,
      );
    };

    try {
      send('status', { stage: 'checking' });
      const previous = await db(() => notes.findByRequestKey(userId, body.requestKey));
      if (previous) return finish(previous, 'saved');
      if (!regenerate) {
        const own = await db(() => notes.findByCacheKey(userId, cacheKey, exam.id));
        if (own) return finish(own, 'saved');
        const shared =
          notesCache && variant === 'standard'
            ? ((await db(() => notesCache.get(cacheKey))) ?? (await db(() => notesCache.get(legacyKey))))
            : null;
        if (shared) {
          const { note } = await db(() => save(shared.content, shared.model));
          return finish(note, 'cache');
        }
      }
      await db(() => notesQuota.check(userId));

      let job = jobs.get(cacheKey);
      const joined = Boolean(job);
      if (!job) {
        // Several backend servers: only the lease holder calls the AI.
        let lease = null;
        if (leases && notesCache && variant === 'standard') {
          lease = `notes:${cacheKey}`;
          const mine = await db(() => leases.acquire(lease, owner, { kind: 'notes', examId: exam.id, targetId: target.targetId, language }));
          if (!mine) {
            send('status', { stage: 'generating', joined: true, waiting: true });
            const hit = await waitForShared(cacheKey, () => closed);
            if (!hit) throw Object.assign(new Error('These notes are still being prepared. Please try again in a minute.'), { status: 409, code: 'NOTES_IN_PROGRESS' });
            const { note } = await db(() => save(hit.content, hit.model));
            return finish(note, 'joined');
          }
        }
        // Standard notes are shared across the family: the AI sees the family, not one exam.
        job = startJob(cacheKey, variant === 'standard' ? NotesCache.familyExam(exam) : exam, target, language, variant, lease);
      }
      send('status', { stage: 'generating', joined });
      if (job.progress) send('progress', job.progress);
      // Joining late / reconnecting: everything written so far, in order.
      if (proto >= 2) {
        for (const b of job.blocks) send('block', b);
        if (job.draft) send('draft', job.draft);
      } else if (job.lastPartial) send('partial', { content: job.lastPartial });
      const listener = { proto, send };
      job.listeners.add(listener);
      let result;
      try {
        result = await job.promise;
      } finally {
        job.listeners.delete(listener);
      }
      timing.aiMs = result.aiMs;
      timing.ttfbMs = result.ttfbMs;
      // Parallel parts: time, first output and model of each (the slowest sets the total).
      if (result.parts) timing.parts = result.parts;
      timing.dbMs += result.cacheWriteMs ?? 0;

      send('status', { stage: 'saving' });
      let saved;
      try {
        saved = await db(() => save(result.content, result.model));
      } catch (dbErr) {
        // Generated, but not saved: say exactly that (never "saved" without
        // MongoDB's confirmation). A retry with the same request finds the
        // shared copy when it was cached, so no new AI call is needed then.
        log.error?.(`[notes-stream] saving the note failed: ${dbErr?.message}`);
        throw Object.assign(new Error('Your notes were generated, but saving them failed. Please try again.'), {
          status: 503,
          code: 'NOTES_SAVE_FAILED',
          saveFailed: true,
          cached: Boolean(result.cached),
        });
      }
      const { note, created } = saved;
      // Only the request that started the AI call is counted; joiners got it free.
      // The note is saved by now: a failed quota record must not turn that into an error.
      if (created && !joined) {
        await db(() =>
          notesQuota.record(userId, {
            topicId: target.targetId,
            stream: true,
            model: result.model,
            aiMs: result.aiMs,
            ttfbMs: result.ttfbMs,
            usage: result.usage ?? null,
          }),
        ).catch((qErr) => log.error?.(`[notes-stream] quota record failed (note saved): ${qErr?.message}`));
      }
      return finish(note, joined ? 'joined' : 'ai', result.usage);
    } catch (err) {
      const ai = aiErrorInfo(err);
      const out = ai
        ? ai.body
        : err.saveFailed
          ? { error: err.message, code: err.code, retryable: true, stage: 'saving', generated: true, saved: false, cached: err.cached }
          : { error: err.status ? err.message : 'Something went wrong', code: err.code ?? (err.status === 429 ? 'NOTES_HOURLY' : 'SERVER_ERROR') };
      if (!ai && !err.status) log.error?.(err);
      log.log?.(`[notes-stream] ${exam.id} ${target.targetId} ${language} failed after ${Date.now() - started}ms: ${out.code}`);
      logAi(log, 'notes_stream', {
        outcome: 'error', proto, examId: exam.id, targetId: target.targetId, language, variant, code: out.code,
        stage: out.stage ?? null, generated: Boolean(err.saveFailed), saved: false, cached: err.cached ?? null,
        clientConnected: !closed, totalMs: Date.now() - started,
      });
      send('error', out);
    } finally {
      clearInterval(ping);
      res.end();
    }
  });
}
