import crypto from 'node:crypto';
import { z } from 'zod';

import { examCatalog } from '../data/examCatalog.js';
import { mockPatterns } from '../data/examPatterns.js';

/**
 * Roles and admin access.
 *
 *   user         – student app only (default; also any unknown value)
 *   admin        – only the permissions in `user.permissions`
 *   super_admin  – everything, including user / role management
 *
 * Roles are set ONLY by `npm run provision-super-admin` (first Super Admin)
 * or by a Super Admin through PATCH /admin/users/:id/role. Registration and
 * PATCH /auth/me never accept a role.
 *
 * Backward compatibility: users listed in ADMIN_USER_IDS, and `role: 'admin'`
 * users without a `permissions` field (created before roles existed), keep the
 * full content access they had before — every permission except `users`.
 */
export const ROLES = ['user', 'admin', 'super_admin'];
export const PERMISSIONS = ['questions', 'papers', 'patterns', 'content', 'analytics', 'users'];
const LEGACY_PERMISSIONS = PERMISSIONS.filter((p) => p !== 'users');

export function accessOf(user, adminIds = new Set()) {
  if (!user || user.status === 'suspended') return { role: 'user', permissions: [] };
  if (user.role === 'super_admin') return { role: 'super_admin', permissions: [...PERMISSIONS] };
  if (user.role === 'admin') {
    const perms = Array.isArray(user.permissions) ? user.permissions.filter((p) => PERMISSIONS.includes(p)) : LEGACY_PERMISSIONS;
    return { role: 'admin', permissions: perms };
  }
  if (adminIds.has(user._id)) return { role: 'admin', permissions: [...LEGACY_PERMISSIONS] };
  return { role: 'user', permissions: [] };
}

/** Fields the app reads (StudentUser.fromJson). Server-computed; the app never sends them. */
export function accessFields(user, adminIds) {
  const a = accessOf(user, adminIds);
  return { role: a.role, permissions: a.permissions, isAdmin: a.role !== 'user', isSuperAdmin: a.role === 'super_admin' };
}

export async function audit(col, entry) {
  await col.insertOne({ _id: crypto.randomUUID(), at: new Date(), ...entry });
}

/**
 * One-time / idempotent: make an EXISTING account (email or mobile) Super Admin.
 * Never creates an account and never touches the password.
 */
export async function provisionSuperAdmin({ users, adminAudit }, identifier, { actor = 'cli' } = {}) {
  const id = String(identifier ?? '').trim();
  if (!id) throw new Error('An email or mobile number is required');
  const query = id.includes('@') ? { email: id.toLowerCase() } : { mobile: id };
  const user = await users.findOne(query, { projection: { passwordHash: 0 } });
  if (!user) return { status: 'not_found' };
  if (user.role === 'super_admin' && user.status !== 'suspended') return { status: 'unchanged', user };
  await users.updateOne({ _id: user._id }, { $set: { role: 'super_admin', status: 'active', roleUpdatedAt: new Date() } });
  await audit(adminAudit, { actorId: actor, action: 'provision_super_admin', targetId: user._id, from: user.role ?? 'user', to: 'super_admin' });
  return { status: 'promoted', user: { ...user, role: 'super_admin' } };
}

const userRow = (u, adminIds) => ({
  id: u._id,
  name: u.name,
  mobile: u.mobile,
  email: u.email ?? null,
  targetExamId: u.targetExamId ?? null,
  status: u.status ?? 'active',
  plan: u.plan?.tier ?? u.plan?.id ?? null,
  createdAt: u.createdAt ?? null,
  lastLoginAt: u.lastLoginAt ?? null,
  ...accessFields({ ...u, status: 'active' }, adminIds),
});

const IST_MS = 5.5 * 3600_000;
/** Reported shared-bank questions waiting for an admin (status 'reported'). */
const openReportCount = (db) => db.questionBank.countDocuments({ status: 'reported' });

const allExams = () => examCatalog.flatMap((c) => c.exams ?? []);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Admin console API (/admin/overview, /admin/users, /admin/audit, /admin/patterns).
 * `db` = the collections map from connectDb.
 */
/** Route guards shared by every admin module: need('perm') / superOnly. */
export function adminGuards({ httpError, adminIds }) {
  const need = (perm) => (req, _res, next) => {
    const a = accessOf(req.user, adminIds);
    if (a.role === 'user') throw httpError(403, 'Admins only', 'ADMIN_ONLY');
    if (perm && !a.permissions.includes(perm)) throw httpError(403, 'You do not have this admin permission', 'NO_PERMISSION');
    req.access = a;
    next();
  };
  const superOnly = (req, _res, next) => {
    const a = accessOf(req.user, adminIds);
    if (a.role !== 'super_admin') throw httpError(403, 'Super Admin only', 'SUPER_ADMIN_ONLY');
    req.access = a;
    next();
  };
  return { need, superOnly };
}

export function registerAdminRoutes(api, { requireAuth, httpError, db, adminIds }) {
  const { need, superOnly } = adminGuards({ httpError, adminIds });
  const activeSupers = () => db.users.countDocuments({ role: 'super_admin', status: { $ne: 'suspended' } });

  // Business numbers only (live counts, nothing hardcoded).
  api.get('/admin/overview', requireAuth, need(), async (_req, res) => {
    const now = new Date();
    const startOfIstDay = new Date(Math.floor((now.getTime() + IST_MS) / 86_400_000) * 86_400_000 - IST_MS);
    const since = { today: startOfIstDay, last7: new Date(now.getTime() - 7 * 86_400_000), last30: new Date(now.getTime() - 30 * 86_400_000) };
    const windows = Object.entries(since);
    // Active = signed in, or started a practice set / test, in the window.
    const activeIn = async (from) => {
      const [fromSessions, fromLogins] = await Promise.all([
        db.sessions.distinct('userId', { createdAt: { $gte: from } }),
        db.users.distinct('_id', { lastLoginAt: { $gte: from } }),
      ]);
      return new Set([...fromSessions, ...fromLogins].map(String)).size;
    };
    const pro = { 'plan.tier': 'pro', 'plan.expiresAt': { $gt: now } };
    const [signups, active, total, suspended, activeSubs, trial, openReports] = await Promise.all([
      Promise.all(windows.map(([, from]) => db.users.countDocuments({ createdAt: { $gte: from } }))),
      Promise.all(windows.map(([, from]) => activeIn(from))),
      db.users.countDocuments({}),
      db.users.countDocuments({ status: 'suspended' }),
      db.users.countDocuments(pro),
      db.users.countDocuments({ ...pro, 'plan.source': 'trial' }),
      openReportCount(db),
    ]);
    const byWindow = (vals) => Object.fromEntries(windows.map(([k], i) => [k, vals[i]]));
    res.json({
      signups: byWindow(signups),
      activeUsers: byWindow(active),
      users: { total, suspended },
      subscriptions: { active: activeSubs, trial, pro: activeSubs - trial },
      openReports,
      generatedAt: now,
    });
  });

  // Red badge in the admin menu: questions reported by students and not yet reviewed.
  api.get('/admin/questions/open-count', requireAuth, need(), async (_req, res) => {
    res.json({ count: await openReportCount(db) });
  });

  // Every exam × stage with its verification status (read-only; edits go through examPatterns.research.json).
  api.get('/admin/patterns', requireAuth, need('patterns'), (_req, res) => {
    res.json({
      items: allExams().flatMap((e) => {
        const ps = mockPatterns(e);
        if (!ps.length) return [{ examId: e.id, examName: e.name, categoryId: e.categoryId, stage: null, verified: false, available: false, unavailableReason: 'NO_PATTERN', problems: ['NO_PATTERN'], unmappedSections: [], caveats: '' }];
        return ps.map((p) => ({
          examId: e.id, examName: e.name, categoryId: e.categoryId, patternId: p.id, stage: p.stage,
          totalQuestions: p.totalQuestions, totalMarks: p.totalMarks, durationMinutes: p.durationMinutes,
          sectionalTiming: p.sectionalTiming, sections: p.sections.length, version: p.version,
          // Read-only section structure for the admin Exam Patterns screen (additive).
          sectionDetails: p.sections.map((s) => ({ name: s.name, subjectName: s.subjectName, questions: s.questions, marksPerQuestion: s.marksPerQuestion, negativePerQuestion: s.negativePerQuestion, minutes: s.minutes })),
          verified: p.verified, available: p.available, unavailableReason: p.unavailableReason,
          // Admin "Not ready": every problem, the sections without a syllabus subject, and the research caveats.
          problems: p.problems, unmappedSections: p.sections.filter((s) => !s.subjectId).map((s) => s.name), caveats: p.source.caveats,
          verifiedOn: p.source.verifiedOn, examYear: p.source.examYear, sourceUrls: p.source.urls,
        }));
      }),
    });
  });

  api.get('/admin/users', requireAuth, need('users'), async (req, res) => {
    const q = z.object({
      q: z.string().trim().max(80).optional(),
      role: z.enum(['user', 'admin', 'super_admin']).optional(),
      status: z.enum(['active', 'suspended']).optional(),
      page: z.coerce.number().int().min(1).max(10_000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    }).parse(req.query);
    const filter = {};
    if (q.q) {
      const re = new RegExp(escapeRe(q.q), 'i');
      filter.$or = [{ name: re }, { email: re }, { mobile: re }];
    }
    if (q.role === 'user') filter.role = { $nin: ['admin', 'super_admin'] };
    else if (q.role) filter.role = q.role;
    if (q.status === 'suspended') filter.status = 'suspended';
    else if (q.status === 'active') filter.status = { $ne: 'suspended' };
    const [total, docs] = await Promise.all([
      db.users.countDocuments(filter),
      db.users.find(filter, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).toArray(),
    ]);
    res.json({ page: q.page, pageSize: q.pageSize, total, items: docs.map((u) => ({ ...userRow(u, adminIds), status: u.status ?? 'active' })) });
  });

  api.patch('/admin/users/:id/role', requireAuth, superOnly, async (req, res) => {
    const body = z.object({
      role: z.enum(ROLES),
      permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length).optional(),
    }).parse(req.body);
    if (req.params.id === req.user._id) throw httpError(400, 'You cannot change your own role', 'SELF_ROLE_CHANGE');
    const target = await db.users.findOne({ _id: req.params.id }, { projection: { passwordHash: 0 } });
    if (!target) throw httpError(404, 'User not found');
    if (target.role === 'super_admin' && body.role !== 'super_admin' && (await activeSupers()) <= 1) {
      throw httpError(409, 'The last active Super Admin cannot be demoted', 'LAST_SUPER_ADMIN');
    }
    const permissions = body.role === 'admin' ? [...new Set(body.permissions ?? [])] : [];
    await db.users.updateOne({ _id: target._id }, { $set: { role: body.role, permissions, roleUpdatedAt: new Date() } });
    await audit(db.adminAudit, { actorId: req.user._id, action: 'change_role', targetId: target._id, from: target.role ?? 'user', to: body.role, permissions });
    const updated = await db.users.findOne({ _id: target._id }, { projection: { passwordHash: 0 } });
    res.json({ user: userRow(updated, adminIds) });
  });

  api.patch('/admin/users/:id/status', requireAuth, superOnly, async (req, res) => {
    const body = z.object({ status: z.enum(['active', 'suspended']), reason: z.string().trim().max(200).optional() }).parse(req.body);
    if (req.params.id === req.user._id) throw httpError(400, 'You cannot suspend your own account', 'SELF_STATUS_CHANGE');
    const target = await db.users.findOne({ _id: req.params.id }, { projection: { passwordHash: 0 } });
    if (!target) throw httpError(404, 'User not found');
    if (body.status === 'suspended' && target.role === 'super_admin' && target.status !== 'suspended' && (await activeSupers()) <= 1) {
      throw httpError(409, 'The last active Super Admin cannot be suspended', 'LAST_SUPER_ADMIN');
    }
    await db.users.updateOne({ _id: target._id }, { $set: { status: body.status, statusUpdatedAt: new Date() } });
    await audit(db.adminAudit, { actorId: req.user._id, action: 'change_status', targetId: target._id, from: target.status ?? 'active', to: body.status, reason: body.reason ?? null });
    const updated = await db.users.findOne({ _id: target._id }, { projection: { passwordHash: 0 } });
    res.json({ user: { ...userRow(updated, adminIds), status: updated.status } });
  });

  api.get('/admin/audit', requireAuth, superOnly, async (req, res) => {
    const q = z.object({
      targetId: z.string().max(64).optional(),
      page: z.coerce.number().int().min(1).max(10_000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(30),
    }).parse(req.query);
    const filter = q.targetId ? { targetId: q.targetId } : {};
    const [total, items] = await Promise.all([
      db.adminAudit.countDocuments(filter),
      db.adminAudit.find(filter).sort({ at: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).toArray(),
    ]);
    const ids = [...new Set(items.flatMap((e) => [e.actorId, e.targetId]))];
    const names = new Map((await db.users.find({ _id: { $in: ids } }, { projection: { name: 1 } }).toArray()).map((u) => [u._id, u.name]));
    res.json({
      page: q.page, pageSize: q.pageSize, total,
      items: items.map(({ _id, ...e }) => ({ id: _id, ...e, actorName: names.get(e.actorId) ?? e.actorId, targetName: names.get(e.targetId) ?? null })),
    });
  });
}
