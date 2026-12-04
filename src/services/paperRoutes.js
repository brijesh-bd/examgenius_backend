// Admin API for the Mock Paper Bank (services/paperBank.js).
// Permission 'papers' for generation / review / publication / replenishment
// settings; Super Admin only for auto-publish and the global switches.
import { z } from 'zod';

import { adminGuards } from './adminAccess.js';
import { PAPER_STATUSES, PaperError, scopeOf } from './paperBank.js';

const STATUS_OF = {
  NOT_FOUND: 404,
  BAD_STATUS: 409,
  PAPER_IMMUTABLE: 409,
  CONFLICT: 409,
  VALIDATION_FAILED: 409,
  INSUFFICIENT_QUESTIONS: 409,
  PATTERN_UNAVAILABLE: 409,
  NO_REPLACEMENT: 409,
  WARNINGS_NOT_ACKNOWLEDGED: 409,
  VERSION_ALREADY_PUBLISHED: 409,
};

const Mix = z.object({ easy: z.number().min(0).max(1), medium: z.number().min(0).max(1), hard: z.number().min(0).max(1) });
const Lang = z.enum(['en', 'hi']);

export function registerPaperRoutes(api, { requireAuth, httpError, adminIds, papers, sessions, results }) {
  const { need, superOnly } = adminGuards({ httpError, adminIds });
  const can = need('papers');

  // PaperError → HTTP error with its code (and details such as validation errors).
  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (!(err instanceof PaperError)) throw err;
      throw Object.assign(httpError(STATUS_OF[err.code] ?? 400, err.message, err.code), err.details ? { details: err.details } : {});
    }
  };
  const full = ({ _id, ...p }) => ({ id: _id, ...p });

  api.get('/admin/papers', requireAuth, can, wrap(async (req, res) => {
    const q = z.object({
      scope: z.string().max(120).optional(),
      examId: z.string().max(60).optional(),
      status: z.enum(PAPER_STATUSES).optional(),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(req.query);
    res.json(await papers.list(q));
  }));

  api.get('/admin/papers/stats', requireAuth, can, wrap(async (_req, res) => {
    res.json(await papers.stats(sessions, results));
  }));

  // Full paper with answer keys and the validation report (admins only).
  api.get('/admin/papers/:id', requireAuth, can, wrap(async (req, res) => {
    const p = await papers.get(req.params.id);
    if (!p) throw new PaperError('NOT_FOUND', 'Paper not found.');
    res.json(full(p));
  }));

  api.post('/admin/papers/generate', requireAuth, can, wrap(async (req, res) => {
    const body = z.object({ patternId: z.string().max(80), language: Lang, count: z.number().int().min(1).max(5).default(1) }).parse(req.body);
    const { job, created } = await papers.enqueue({ ...body, trigger: 'manual', actorId: req.user._id });
    res.status(created ? 202 : 200).json({ created, job: full(job) });
  }));

  api.post('/admin/papers/:id/review', requireAuth, can, wrap(async (req, res) => {
    const body = z.object({
      action: z.enum(['approve', 'reject']),
      comment: z.string().trim().max(500).optional(),
      // Warning codes the reviewer saw and accepts (required when the paper has warnings).
      acknowledgeWarnings: z.array(z.string().max(60)).max(30).optional(),
    }).parse(req.body);
    if (body.action === 'reject' && !body.comment) throw httpError(400, 'Give a reason for rejecting the paper', 'COMMENT_REQUIRED');
    const p = body.action === 'approve'
      ? await papers.approve(req.params.id, req.user._id, body.comment ?? null, { acknowledgeWarnings: body.acknowledgeWarnings ?? [] })
      : await papers.reject(req.params.id, req.user._id, body.comment);
    res.json(full(p));
  }));

  api.post('/admin/papers/:id/publish', requireAuth, can, wrap(async (req, res) => {
    const body = z.object({ acknowledgeWarnings: z.array(z.string().max(60)).max(30).optional() }).parse(req.body ?? {});
    res.json(full(await papers.publish(req.params.id, req.user._id, { acknowledgeWarnings: body.acknowledgeWarnings ?? [] })));
  }));

  api.post('/admin/papers/:id/unpublish', requireAuth, can, wrap(async (req, res) => {
    const body = z.object({ comment: z.string().trim().max(500).optional() }).parse(req.body ?? {});
    res.json(full(await papers.unpublish(req.params.id, req.user._id, body.comment ?? null)));
  }));

  api.post('/admin/papers/:id/revalidate', requireAuth, can, wrap(async (req, res) => {
    res.json(full(await papers.revalidate(req.params.id)));
  }));

  api.post('/admin/papers/:id/questions/:index/replace', requireAuth, can, wrap(async (req, res) => {
    const index = z.coerce.number().int().min(0).max(500).parse(req.params.index);
    const body = z.object({ bankId: z.string().max(80).optional() }).parse(req.body ?? {});
    res.json(full(await papers.replaceQuestion(req.params.id, index, { bankId: body.bankId ?? null, actorId: req.user._id })));
  }));

  api.post('/admin/papers/:id/new-version', requireAuth, can, wrap(async (req, res) => {
    res.status(201).json(full(await papers.newVersion(req.params.id, req.user._id)));
  }));

  // ── Jobs ──────────────────────────────────────────────────────────────────
  api.get('/admin/paper-jobs', requireAuth, can, wrap(async (req, res) => {
    const q = z.object({
      status: z.enum(['queued', 'running', 'succeeded', 'failed']).optional(),
      page: z.coerce.number().int().min(1).max(1000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(req.query);
    res.json(await papers.listJobs(q));
  }));

  api.post('/admin/paper-jobs/:id/retry', requireAuth, can, wrap(async (req, res) => {
    const { job, created } = await papers.retryJob(req.params.id, req.user._id);
    res.status(created ? 202 : 200).json({ created, job: full(job) });
  }));

  // ── Automation / replenishment settings ──────────────────────────────────
  api.get('/admin/paper-config', requireAuth, can, wrap(async (_req, res) => {
    const [scopes, global, used] = await Promise.all([papers.scopes(), papers.globalConfig(), papers.aiUsedThisMonth()]);
    delete global._id;
    res.json({ global, aiQuestionsThisMonth: used, scopes });
  }));

  api.put('/admin/paper-config/:patternId/:language', requireAuth, can, wrap(async (req, res) => {
    const language = Lang.parse(req.params.language);
    const body = z.object({
      replenishEnabled: z.boolean().optional(),
      targetInventory: z.number().int().min(1).max(100).optional(),
      minInventory: z.number().int().min(0).max(100).optional(),
      batchSize: z.number().int().min(1).max(10).optional(),
      allowAiTopUp: z.boolean().optional(),
      difficultyMix: Mix.optional(),
      autoPublish: z.boolean().optional(),
    }).strict().parse(req.body);
    // Auto-publish is a Super Admin decision, separately per exam stage and language.
    if (body.autoPublish !== undefined && req.access.role !== 'super_admin') {
      throw httpError(403, 'Only a Super Admin can change auto-publishing', 'SUPER_ADMIN_ONLY');
    }
    const scopes = await papers.scopes();
    const scope = scopeOf(req.params.patternId, language);
    const row = scopes.find((s) => s.scope === scope);
    if (!row) throw httpError(404, 'Unknown exam pattern or language', 'NOT_FOUND');
    if (body.autoPublish && !row.patternAvailable) throw httpError(409, 'Auto-publish needs a verified pattern', 'PATTERN_UNAVAILABLE');
    res.json({ scope, config: await papers.setScopeConfig(scope, body, req.user._id) });
  }));

  api.put('/admin/paper-config-global', requireAuth, superOnly, wrap(async (req, res) => {
    const body = z.object({
      autoPublishDisabled: z.boolean().optional(),
      monthlyAiQuestionBudget: z.number().int().min(0).max(100_000).optional(),
      maxJobAttempts: z.number().int().min(1).max(5).optional(),
    }).strict().parse(req.body);
    res.json({ global: await papers.setGlobalConfig(body, req.user._id) });
  }));
}
