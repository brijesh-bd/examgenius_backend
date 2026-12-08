// Quick Revision API (works for every exam in the catalog; nothing exam-specific).
//   GET  /revision/tree?examId&language          subjects → chapters → units, with availability + my progress
//   GET  /revision/content?examId&itemId&language  shared copy (404 REVISION_NOT_GENERATED when none;
//        a copy of an older revision version is served with outdated: true)
//   POST /revision/generate {examId,itemId,language}  current-version cache → else AI → validate → publish
//   PUT  /revision/progress {examId,itemId,language,bookmarked?,revised?}
//   GET  /revision/search?examId&language&q
//   GET  /revision/library?category[&examId&bookmarked]   (My Library → Quick Revision)
//   GET  /revision/library/summary
//   GET  /admin/revision?status   POST /admin/revision/:id/review
import crypto from 'node:crypto';

import { z } from 'zod';

import { findExam, findLearningItem, getSyllabus, learningItems } from './examService.js';
import { SYLLABUS_VERSION } from '../data/syllabus.js';
import { subjectSuperseded } from '../data/syllabusTrees/index.js';
import { RevisionStore, revisionText, subjectKind } from './quickRevision.js';
import { stepTimer } from './aiLog.js';

const Lang = z.enum(['en', 'hi']);

export function registerRevisionRoutes(api, { requireAuth, httpError, isAdmin, store, generator, notesQuota, categoryIds, jobs = null, leasePollMs = 2000, leaseWaitMs = 5 * 60_000, timingLog = null }) {
  function resolve(examId, itemId) {
    const exam = findExam(examId);
    if (!exam) throw httpError(404, 'Unknown exam');
    const found = findLearningItem(exam.id, itemId) ?? findTopic(exam.id, itemId);
    if (!found) throw httpError(400, `${itemId} is not in the ${exam.name} syllabus`, 'INVALID_ITEM');
    return { exam, ...found };
  }

  // A whole chapter (topic) — also when it is split into learning units.
  function findTopic(examId, topicId) {
    for (const subject of getSyllabus(examId)?.subjects ?? []) {
      const topic = subject.topics.find((t) => t.id === topicId);
      if (topic) return { subject, item: { id: topic.id, name: topic.name, topicId: topic.id, topicName: topic.name, unitName: null } };
    }
    return null;
  }

  const describe = ({ exam, subject, item }) => {
    const unitsOfTopic = (learningItems(exam.id, subject.id)?.items ?? []).filter((u) => u.topicId === item.topicId && u.unitName);
    const isWholeChapter = !item.unitName;
    const chapter = item.unitName ? `${item.topicName} › ${item.unitName}` : item.topicName;
    const scope = isWholeChapter && unitsOfTopic.length
      ? unitsOfTopic.map((u) => `- ${u.unitName}`).join('\n')
      : `- ${chapter}`;
    return { chapter, scope, kind: subjectKind(subject, chapter) };
  };

  const publicCopy = (doc, meta) => ({
    id: doc._id,
    examId: meta.exam.id,
    itemId: doc.itemId,
    subjectId: doc.subjectId,
    subjectName: meta.subject.name,
    chapter: doc.chapter,
    kind: doc.kind,
    language: doc.language,
    version: doc.version,
    status: doc.status,
    updatedAt: new Date(doc.updatedAt).toISOString(),
    content: doc.content,
  });

  async function remember(userId, meta, language) {
    await store.touch(userId, {
      examId: meta.exam.id,
      examName: meta.exam.name,
      category: meta.exam.categoryId,
      itemId: meta.item.id,
      subjectId: meta.subject.id,
      subjectName: meta.subject.name,
      chapter: describe(meta).chapter,
      language,
    });
  }

  // ── Tree ─────────────────────────────────────────────────────────────────
  api.get('/revision/tree', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), language: Lang.default('en') }).parse(req.query);
    const exam = findExam(q.examId);
    if (!exam) throw httpError(404, 'Unknown exam');
    // A subject replaced by dedicated subjects (General Science → Physics/Chemistry/Biology) is not listed twice;
    // its existing revision copies still open by chapter id (content, search, Library).
    const subjects = (getSyllabus(exam.id)?.subjects ?? []).filter((s) => !subjectSuperseded(exam.id, s.id));
    const allIds = [];
    const tree = subjects.map((s) => {
      const units = learningItems(exam.id, s.id)?.items ?? [];
      return {
        id: s.id,
        name: s.name,
        kind: subjectKind(s),
        chapters: s.topics.map((t) => {
          allIds.push(t.id);
          const topicUnits = units.filter((u) => u.topicId === t.id && u.unitName).map((u) => {
            allIds.push(u.id);
            return { id: u.id, name: u.unitName };
          });
          return { id: t.id, name: t.name, units: topicUnits };
        }),
      };
    });
    const [available, progress] = await Promise.all([
      store.availableFor(allIds, q.language, SYLLABUS_VERSION),
      store.progressFor(req.user._id, exam.id, q.language),
    ]);
    const mine = new Map(progress.map((p) => [p.itemId, p]));
    const decorate = (n) => ({
      ...n,
      available: available.has(n.id),
      bookmarked: Boolean(mine.get(n.id)?.bookmarked),
      revised: Boolean(mine.get(n.id)?.revised),
    });
    res.json({
      examId: exam.id,
      examName: exam.name,
      categoryId: exam.categoryId,
      language: q.language,
      subjects: tree.map((s) => ({ ...s, chapters: s.chapters.map((c) => ({ ...decorate(c), units: c.units.map(decorate) })) })),
      recent: (await store.recent(req.user._id)).filter((r) => r.examId === exam.id).map(toPublicProgress),
    });
  });

  // ── Read / generate ──────────────────────────────────────────────────────
  api.get('/revision/content', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), itemId: z.string().max(160), language: Lang.default('en') }).parse(req.query);
    const meta = resolve(q.examId, q.itemId);
    // A copy from an older revision version is still served (outdated: true);
    // the student may ask for the new format via POST /revision/generate.
    const found = await store.readable({ itemId: meta.item.id, language: q.language, syllabusVersion: SYLLABUS_VERSION });
    if (!found) throw httpError(404, 'No revision for this chapter yet', 'REVISION_NOT_GENERATED');
    await remember(req.user._id, meta, q.language);
    const p = (await store.progressFor(req.user._id, meta.exam.id, q.language)).find((x) => x.itemId === meta.item.id);
    res.json({ ...publicCopy(found.doc, meta), source: 'cache', outdated: found.outdated, bookmarked: Boolean(p?.bookmarked), revised: Boolean(p?.revised) });
  });

  // One generation per key at a time. In this process: the inflight map (two
  // students opening the same chapter wait for one AI call). Across backend
  // instances: a lease in section_jobs (_id "revision:<key>"); the other
  // instance polls until the copy is published, or takes over an expired /
  // failed lease. Without `jobs` only the map is used.
  const inflight = new Map();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /** { doc } when a copy was published meanwhile, else { owner } — this caller may generate. */
  async function claim(key) {
    if (!jobs) return { owner: null };
    const owner = crypto.randomUUID();
    const jobId = `revision:${key}`;
    const deadline = Date.now() + leaseWaitMs;
    for (;;) {
      const doc = await store.current(key);
      if (doc) return { doc };
      if (await jobs.acquire(jobId, owner, { feature: 'revision' })) {
        const late = await store.current(key); // published between the check and the lease
        if (!late) return { owner };
        await jobs.finish(jobId, owner, { state: 'done' });
        return { doc: late };
      }
      if (Date.now() > deadline) throw httpError(503, 'This revision is being prepared. Please try again in a minute.', 'REVISION_BUSY');
      await sleep(leasePollMs);
    }
  }

  api.post('/revision/generate', requireAuth, async (req, res) => {
    const body = z.object({ examId: z.string().max(60), itemId: z.string().max(160), language: Lang.default('en') }).parse(req.body);
    const meta = resolve(body.examId, body.itemId);
    // Project-wide rule: ONE final-level item. A chapter split into learning
    // units is a parent (its units are the leaves) → no new chapter-level copy.
    // Existing chapter copies stay readable via GET /revision/content.
    if (!meta.item.unitName && (learningItems(meta.exam.id, meta.subject.id)?.items ?? []).some((u) => u.topicId === meta.item.topicId && u.unitName)) {
      throw httpError(400, 'Select one final-level unit of this chapter.', 'NOT_LEAF');
    }
    const key = RevisionStore.key({ itemId: meta.item.id, language: body.language, syllabusVersion: SYLLABUS_VERSION });

    // Where the time goes (one `revision_generate` log line per request).
    const timer = stepTimer();
    let doc = await timer.step('lookup', () => store.current(key));
    let source = 'cache';
    if (!doc) {
      if (!inflight.has(key)) {
        const d = describe(meta);
        // Registered synchronously (no await since the has() check), so a
        // concurrent request for the same chapter always waits for this one.
        const work = (async () => {
          const claimed = await claim(key);
          if (claimed.doc) return { saved: claimed.doc, created: false };
          const jobId = `revision:${key}`;
          try {
            // Only a NEW AI generation uses the student's notes quota.
            await notesQuota?.check(req.user._id);
            const out = await generator.generate({ exam: meta.exam, subject: meta.subject, chapter: d.chapter, scope: d.scope, language: body.language, kind: d.kind });
            const { doc: saved, created } = await store.publish({
              key,
              itemId: meta.item.id,
              topicId: meta.item.topicId,
              subjectId: meta.subject.id,
              chapter: d.chapter,
              kind: d.kind,
              language: body.language,
              syllabusVersion: SYLLABUS_VERSION,
              examIds: [meta.exam.id],
              content: out.content,
              quality: out.quality,
              model: out.model ?? null,
            });
            if (claimed.owner) await jobs.finish(jobId, claimed.owner, { state: 'done' });
            return { saved, created };
          } catch (err) {
            // Release the lease now so a retry (here or on another instance) need not wait for it to expire.
            if (claimed.owner) await jobs.finish(jobId, claimed.owner, { state: err?.code === 'AI_INCOMPLETE' ? 'validation_failed' : 'failed', error: err?.message }).catch(() => {});
            throw err;
          }
        })();
        inflight.set(key, work);
        work.finally(() => inflight.delete(key)).catch(() => {});
        const { saved, created } = await timer.step('generate', () => work);
        if (created) await notesQuota?.record(req.user._id, { topicId: meta.item.id, feature: 'revision' });
        doc = saved;
        source = created ? 'ai' : 'cache';
      } else {
        // Another request is writing this chapter: wait for it (no second AI call).
        doc = (await timer.step('joined', () => inflight.get(key))).saved;
      }
    }
    // Opening it adds it to My Library → Quick Revision (per student).
    await remember(req.user._id, meta, body.language);
    const p = (await store.progressFor(req.user._id, meta.exam.id, body.language)).find((x) => x.itemId === meta.item.id);
    timer.done(timingLog, 'revision_generate', { outcome: 'ok', examId: meta.exam.id, itemId: meta.item.id, language: body.language, source });
    res.status(source === 'ai' ? 201 : 200).json({ ...publicCopy(doc, meta), source, outdated: false, bookmarked: Boolean(p?.bookmarked), revised: Boolean(p?.revised) });
  });

  // ── Progress ─────────────────────────────────────────────────────────────
  api.put('/revision/progress', requireAuth, async (req, res) => {
    const body = z.object({
      examId: z.string().max(60),
      itemId: z.string().max(160),
      language: Lang.default('en'),
      bookmarked: z.boolean().optional(),
      revised: z.boolean().optional(),
    }).parse(req.body);
    const meta = resolve(body.examId, body.itemId);
    await remember(req.user._id, meta, body.language);
    const row = await store.setFlags(req.user._id, { examId: meta.exam.id, itemId: meta.item.id, language: body.language, bookmarked: body.bookmarked, revised: body.revised });
    res.json(toPublicProgress(row));
  });

  // ── Search (titles + text of this exam's published chapters) ─────────────
  api.get('/revision/search', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), language: Lang.default('en'), q: z.string().trim().min(2).max(80) }).parse(req.query);
    const exam = findExam(q.examId);
    if (!exam) throw httpError(404, 'Unknown exam');
    const ids = [];
    const names = new Map();
    for (const s of getSyllabus(exam.id)?.subjects ?? []) {
      for (const t of s.topics) {
        ids.push(t.id);
        names.set(t.id, { subjectName: s.name, name: t.name });
      }
      for (const u of learningItems(exam.id, s.id)?.items ?? []) {
        if (!u.unitName) continue;
        ids.push(u.id);
        names.set(u.id, { subjectName: s.name, name: `${u.topicName} › ${u.unitName}` });
      }
    }
    const needle = q.q.toLowerCase();
    const results = [];
    // Chapter names first (works before anything is generated).
    for (const [id, n] of names) if (n.name.toLowerCase().includes(needle)) results.push({ itemId: id, ...n, available: false, snippet: null });
    // Newest readable copy per chapter (older revision versions included).
    const docs = await store.servedFor(ids, q.language, SYLLABUS_VERSION, { content: 1 });
    for (const d of docs) {
      const text = revisionText(d.content);
      const at = text.toLowerCase().indexOf(needle);
      const hit = results.find((r) => r.itemId === d.itemId);
      if (hit) hit.available = true;
      if (at < 0) continue;
      const snippet = text.slice(Math.max(0, at - 60), at + needle.length + 80).replace(/\s+/g, ' ').trim();
      if (hit) hit.snippet = snippet;
      else results.push({ itemId: d.itemId, ...(names.get(d.itemId) ?? { name: d.itemId, subjectName: '' }), available: true, snippet });
    }
    res.json({ results: results.slice(0, 30) });
  });

  // ── My Library → Quick Revision ──────────────────────────────────────────
  api.get('/revision/library/summary', requireAuth, async (req, res) => {
    const rows = await store.countsByCategory(req.user._id);
    res.json({ categories: rows.map((r) => ({ category: r._id, count: r.n })) });
  });

  api.get('/revision/library', requireAuth, async (req, res) => {
    const q = z.object({
      category: z.string().refine((c) => categoryIds().has(c), 'Unknown category'),
      examId: z.string().max(60).optional(),
      bookmarked: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(50).default(20),
    }).parse(req.query);
    const page = await store.library(req.user._id, q);
    res.json({ ...page, items: page.items.map(toPublicProgress) });
  });

  // ── Admin review ─────────────────────────────────────────────────────────
  api.get('/admin/revision', requireAuth, async (req, res) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'ADMIN_ONLY');
    const q = z.object({
      status: z.enum(['published', 'approved', 'rejected']).default('published'),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(req.query);
    res.json(await store.listForReview(q));
  });

  api.post('/admin/revision/:id/review', requireAuth, async (req, res) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'ADMIN_ONLY');
    const body = z.object({ action: z.enum(['approve', 'reject']), comment: z.string().max(1000).optional() }).parse(req.body);
    const doc = await store.review(req.params.id, { ...body, reviewer: req.user._id });
    if (!doc) throw httpError(404, 'Revision not found');
    res.json({ id: doc._id, status: doc.status, version: doc.version });
  });
}

function toPublicProgress(p) {
  return {
    examId: p.examId,
    examName: p.examName ?? p.examId,
    category: p.category ?? null,
    itemId: p.itemId,
    subjectId: p.subjectId ?? null,
    subjectName: p.subjectName ?? null,
    chapter: p.chapter ?? p.itemId,
    language: p.language,
    bookmarked: Boolean(p.bookmarked),
    revised: Boolean(p.revised),
    viewedAt: p.viewedAt ? new Date(p.viewedAt).toISOString() : null,
  };
}
