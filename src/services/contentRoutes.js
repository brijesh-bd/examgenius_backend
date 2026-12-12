import crypto from 'node:crypto';
import { z } from 'zod';

import { adminGuards, audit } from './adminAccess.js';

import { CONTENT_LANGS, CONTENT_TYPES, contentUnits, jobSummary, publicJob, studentSubjects } from './contentGenerator.js';
import { findExam, getSyllabus } from './examService.js';
import { subjectOfNode } from './freeAccess.js';
import { syllabusFor } from '../data/syllabusTrees/index.js';

/**
 * Admin content generator API (/admin/content/*, permission 'content') and
 * the student side: published notes / revision, availability, saved library items.
 * `content` = ContentGenerator; `db` = collections map (connectDb).
 */
export function registerContentRoutes(api, { requireAuth, httpError, adminIds, content, db, subscription = null }) {
  const { need } = adminGuards({ httpError, adminIds });
  const guard = [requireAuth, need('content')];

  const Request = z.object({
    examId: z.string().max(60),
    subjectId: z.string().max(60).optional().nullable(),
    nodeIds: z.array(z.string().max(200)).max(500).default([]),
    types: z.array(z.enum(CONTENT_TYPES)).min(1).default(CONTENT_TYPES),
    count: z.union([z.literal(20), z.literal(50), z.literal(100)]).default(20),
    langs: z.array(z.enum(CONTENT_LANGS)).min(1).default(['hi', 'en']),
    skipExisting: z.boolean().default(true),
  });
  const Items = z.object({
    items: z.array(z.object({ kind: z.enum(CONTENT_TYPES), id: z.string().max(300) })).min(1).max(500),
  });

  const unitsOr400 = (fn) => {
    try {
      return fn();
    } catch (err) {
      if (err.code === 'UNKNOWN_NODE' || err.code === 'UNKNOWN_EXAM' || err.code === 'UNKNOWN_SUBJECT') {
        throw Object.assign(httpError(err.status ?? 400, err.message, err.code), err.unknown ? { details: { unknown: err.unknown } } : {});
      }
      throw err;
    }
  };
  const jobOr404 = (job) => {
    if (!job) throw httpError(404, 'Job not found');
    return job;
  };

  // ── Admin ─────────────────────────────────────────────────────────────────

  // The student-facing tree (subject → chapter → … → leaf, same nodes as the
  // exam page): status on leaves; chapters also carry revisionId (the practice
  // topic their revision is stored under) and its revision status.
  api.get('/admin/content/tree', ...guard, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), subjectId: z.string().max(60).optional() }).parse(req.query);
    const { exam, subjects } = unitsOr400(() => studentSubjects(q.examId, { subjectId: q.subjectId ?? null }));
    const { leaves, chapters } = contentUnits(q.examId, { subjectId: q.subjectId ?? null });
    const status = await content.statusOf([...new Map([...leaves, ...chapters].map((u) => [u.nodeId, u])).values()]);
    const none = { en: 'none', hi: 'none' };
    res.json({
      exam: { id: exam.id, name: exam.name },
      subjects: subjects.map((s) => ({
        id: s.id,
        name: s.name,
        hasTree: Boolean(s.tree),
        children: s.tree
          ? s.chapters.map((ch) => {
            const revision = status[ch.topicId]?.revision ?? none;
            const toNode = (n, isChapter) => {
              const leaf = !n.children.length;
              return {
                id: n.nodeId, type: n.nodeType, name: n.titleEn, leaf,
                ...(isChapter ? { revisionId: ch.topicId, revision } : {}),
                ...(leaf ? { status: { ...status[n.nodeId], revision } } : { children: n.children.map((c) => toNode(c, false)) }),
              };
            };
            return toNode(ch.node, true);
          })
          : s.topics.map((t) => ({ id: t.id, type: 'topic', name: t.name, leaf: true, revisionId: t.id, status: status[t.id] })),
      })),
    });
  });

  api.post('/admin/content/estimate', ...guard, async (req, res) => {
    const body = Request.parse(req.body);
    res.json(await unitsOr400Async(() => content.estimate(body)));
  });

  api.post('/admin/content/jobs', ...guard, async (req, res) => {
    const body = Request.parse(req.body);
    const job = await unitsOr400Async(() => content.createJob(body, { actorId: req.user._id }));
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_job_start', targetId: job._id, request: job.request, items: job.items.length });
    res.status(201).json({ job: publicJob(job) });
  });

  api.get('/admin/content/jobs', ...guard, async (_req, res) => {
    res.json({ jobs: (await content.listJobs()).map(jobSummary) });
  });

  api.get('/admin/content/jobs/:id', ...guard, async (req, res) => {
    res.json({ job: publicJob(jobOr404(await content.getJob(req.params.id))) });
  });

  api.post('/admin/content/jobs/:id/cancel', ...guard, async (req, res) => {
    const job = await content.cancel(req.params.id);
    if (!job) {
      const existing = jobOr404(await content.getJob(req.params.id));
      return res.json({ job: publicJob(existing) });
    }
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_job_cancel', targetId: job._id });
    res.json({ job: publicJob(job) });
  });

  api.post('/admin/content/jobs/:id/resume', ...guard, async (req, res) => {
    const job = jobOr404(await content.resume(req.params.id));
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_job_resume', targetId: job._id });
    res.json({ job: publicJob(job) });
  });

  api.post('/admin/content/jobs/:id/items/:itemId/retry', ...guard, async (req, res) => {
    const job = await content.retryItem(req.params.id, req.params.itemId);
    if (!job) throw httpError(404, 'Job item not found');
    res.json({ job: publicJob(job) });
  });

  api.get('/admin/content/usage', ...guard, async (_req, res) => {
    const s = await content.usage.summary();
    res.json({ ...s, concurrency: content.cfg.concurrency, pausedUntil: (await content.pausedUntil())?.toISOString?.() ?? null });
  });

  api.get('/admin/content/review', ...guard, async (req, res) => {
    const q = z.object({
      status: z.enum(['draft', 'published', 'diagram']).default('draft'),
      kind: z.enum(CONTENT_TYPES).optional(),
      examId: z.string().max(60).optional(),
      page: z.coerce.number().int().min(1).max(10_000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(req.query);
    res.json(await content.review({ ...q, kind: q.kind ?? null, examId: q.examId || null }));
  });

  api.get('/admin/content/review/:kind/:id', ...guard, async (req, res) => {
    const kind = z.enum(CONTENT_TYPES).parse(req.params.kind);
    const item = await content.reviewItem(kind, req.params.id);
    if (!item) throw httpError(404, 'Not found');
    res.json({ item });
  });

  api.post('/admin/content/publish', ...guard, async (req, res) => {
    const { items } = Items.parse(req.body);
    const { changed: published, blocked } = await content.setPublished(items, true, req.user._id);
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_publish', targetId: items.length === 1 ? items[0].id : null, items: items.slice(0, 100), changed: published });
    res.json({ published, blocked });
  });

  api.post('/admin/content/unpublish', ...guard, async (req, res) => {
    const { items } = Items.parse(req.body);
    const { changed: unpublished } = await content.setPublished(items, false, req.user._id);
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_unpublish', targetId: items.length === 1 ? items[0].id : null, items: items.slice(0, 100), changed: unpublished });
    res.json({ unpublished });
  });

  // Only the diagram of notes without a valid one: the picked ids, or all (of one exam).
  api.post('/admin/content/diagrams/fix', ...guard, async (req, res) => {
    const body = z.union([
      z.object({ ids: z.array(z.string().max(300)).min(1).max(500) }).strict(),
      z.object({ all: z.literal(true), examId: z.string().max(60).optional() }).strict(),
    ]).parse(req.body);
    const job = await content.fixDiagrams({ ids: body.ids ?? null, examId: body.examId ?? null }, { actorId: req.user._id });
    if (!job) return res.json({ job: null });
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_job_start', targetId: job._id, diagrams: true, items: job.items.length });
    res.status(201).json({ job: publicJob(job) });
  });

  api.post('/admin/content/regenerate', ...guard, async (req, res) => {
    const body = z.object({ kind: z.enum(CONTENT_TYPES), id: z.string().max(300) }).parse(req.body);
    const job = await content.regenerate(body.kind, body.id, { actorId: req.user._id });
    if (!job) throw httpError(404, 'Not found');
    await audit(db.adminAudit, { actorId: req.user._id, action: 'content_job_start', targetId: job._id, regenerate: body });
    res.status(201).json({ job: publicJob(job) });
  });

  async function unitsOr400Async(fn) {
    try {
      return await fn();
    } catch (err) {
      return unitsOr400(() => {
        throw err;
      });
    }
  }

  // ── Students ──────────────────────────────────────────────────────────────

  const Lang = z.enum(['en', 'hi']);

  api.get('/content/availability', requireAuth, async (req, res) => {
    const q = z.object({ examId: z.string().max(60), subjectId: z.string().max(60).optional(), lang: Lang.optional() }).parse(req.query);
    const r = await content.availability(q.examId, { subjectId: q.subjectId ?? null, lang: q.lang ?? null });
    if (!r) throw httpError(404, 'Unknown exam');
    res.json(r);
  });

  for (const type of ['notes', 'revision']) {
    api.get(`/content/${type}/:examId/:nodeId`, requireAuth, async (req, res) => {
      const { lang } = z.object({ lang: Lang.default('en') }).parse(req.query);
      // Free plan: notes / revision of the free chapter(s) only (PRO_REQUIRED).
      subscription?.assertOpen(req.user, req.params.examId, [req.params.nodeId]);
      const doc = await content.published(type, req.params.nodeId, lang);
      if (!doc) return res.status(404).json({ error: 'Coming soon', code: 'coming_soon' });
      res.json({ [type]: doc });
    });
  }

  const SavedBody = z.object({
    kind: z.enum(['notes', 'practice', 'test']),
    refId: z.string().trim().min(1).max(300),
    title: z.string().trim().min(1).max(200),
    examId: z.string().max(60),
    nodeId: z.string().max(200).optional().nullable(),
  });
  // Exam / subject names for the Library filters; scope = how the notes page opens the node.
  const place = (examId, nodeId) => {
    const exam = findExam(examId);
    const subjectId = exam && nodeId ? subjectOfNode(examId, nodeId) : null;
    const subject = subjectId ? getSyllabus(examId)?.subjects.find((s) => s.id === subjectId) : null;
    const node = subjectId ? syllabusFor(examId, subjectId)?.getNode?.(nodeId) : null;
    return {
      examName: exam?.name ?? null, subjectId, subjectName: subject?.name ?? null,
      ...(subjectId ? { scope: node ? 'node' : 'topic' } : {}),
      ...(node?.titleHi ? { titleHi: node.titleHi } : {}),
    };
  };
  const savedRow = (d) => ({
    id: d._id, kind: d.kind, refId: d.refId, title: d.title, examId: d.examId, nodeId: d.nodeId ?? null, savedAt: d.savedAt,
    ...place(d.examId, d.nodeId),
  });

  api.post('/library/saved', requireAuth, async (req, res) => {
    const b = SavedBody.parse(req.body);
    // Practice is saved from a result page that knows the session; the Library
    // opens practice sets by set id, so store the session's set id instead.
    if (b.kind === 'practice' && db.sessions) {
      const s = await db.sessions.findOne({ _id: b.refId, userId: req.user._id }, { projection: { setId: 1 } });
      if (s?.setId) b.refId = s.setId;
    }
    const key = { userId: req.user._id, kind: b.kind, refId: b.refId };
    try {
      await db.librarySaved.updateOne(
        key,
        { $setOnInsert: { _id: crypto.randomUUID(), ...key, title: b.title, examId: b.examId, nodeId: b.nodeId ?? null, savedAt: new Date() } },
        { upsert: true },
      );
    } catch (err) {
      if (err?.code !== 11000) throw err; // concurrent duplicate: the other request saved it
    }
    res.status(201).json({ item: savedRow(await db.librarySaved.findOne(key)) });
  });

  api.get('/library/saved', requireAuth, async (req, res) => {
    const { kind } = z.object({ kind: z.enum(['notes', 'practice', 'test']).optional() }).parse(req.query);
    const docs = await db.librarySaved.find({ userId: req.user._id, ...(kind ? { kind } : {}) }).sort({ savedAt: -1 }).limit(500).toArray();
    res.json({ items: docs.map(savedRow) });
  });

  api.delete('/library/saved/:id', requireAuth, async (req, res) => {
    const r = await db.librarySaved.deleteOne({ _id: req.params.id, userId: req.user._id });
    if (!r.deletedCount) throw httpError(404, 'Not found');
    res.status(204).end();
  });
}
