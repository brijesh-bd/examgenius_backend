// Roles + admin console: provisioning, role fields on login / me, permissions,
// last-Super-Admin guard, suspension, audit. Real MongoDB in its own database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import { accessOf, provisionSuperAdmin } from '../src/services/adminAccess.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_admin';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  adminUserIds: ['legacy-admin-id'],
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

let db;
let server;
let base;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

let mobile = 9400000000;
async function register(extra = {}) {
  const m = String(mobile++);
  const r = await call('POST', '/auth/register', { name: `User ${m}`, mobile: m, password: 'password123', targetExamId: 'ssc_cgl', ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { token: r.body.token, id: r.body.user.id, mobile: m, user: r.body.user };
}
const login = (identifier) => call('POST', '/auth/login', { identifier, password: 'password123' });

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new SampleQuestionGenerator(),
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 20 }),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    questionReports: db.questionReports,
    adminDb: db,
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('accessOf: roles, legacy admins, suspended accounts', () => {
  const ids = new Set(['L']);
  assert.equal(accessOf({ _id: 'x' }, ids).role, 'user');
  assert.equal(accessOf({ _id: 'L' }, ids).role, 'admin');
  assert.ok(!accessOf({ _id: 'L' }, ids).permissions.includes('users'));
  assert.deepEqual(accessOf({ _id: 'a', role: 'admin', permissions: ['papers', 'bogus'] }).permissions, ['papers']);
  assert.ok(accessOf({ _id: 'a', role: 'admin' }).permissions.includes('questions'), 'legacy role admin keeps content access');
  assert.equal(accessOf({ _id: 's', role: 'super_admin' }).permissions.length, 6);
  assert.equal(accessOf({ _id: 's', role: 'super_admin', status: 'suspended' }).role, 'user');
});

test('registration cannot set a role; students get role user', async () => {
  const u = await register({ role: 'super_admin', isAdmin: true, permissions: ['users'] });
  assert.equal(u.user.role, 'user');
  assert.equal(u.user.isAdmin, false);
  const stored = await db.users.findOne({ _id: u.id });
  assert.equal(stored.role, undefined);
  const me = await call('GET', '/auth/me', undefined, u.token);
  assert.equal(me.body.user.role, 'user');
  assert.equal((await call('GET', '/admin/overview', undefined, u.token)).status, 403);
  // PATCH /auth/me ignores role fields.
  const p = await call('PATCH', '/auth/me', { role: 'super_admin' }, u.token);
  assert.equal(p.body.user.role, 'user');
});

test('provisioning: existing account only, idempotent, audited, password untouched', async () => {
  const u = await register();
  const before = await db.users.findOne({ _id: u.id });
  assert.equal((await provisionSuperAdmin(db, '9999999999')).status, 'not_found');
  assert.equal((await provisionSuperAdmin(db, u.mobile)).status, 'promoted');
  assert.equal((await provisionSuperAdmin(db, u.mobile)).status, 'unchanged');
  const after = await db.users.findOne({ _id: u.id });
  assert.equal(after.role, 'super_admin');
  assert.equal(after.passwordHash, before.passwordHash);
  assert.equal(await db.adminAudit.countDocuments({ targetId: u.id, action: 'provision_super_admin' }), 1);

  const l = await login(u.mobile);
  assert.equal(l.status, 200);
  assert.equal(l.body.user.role, 'super_admin');
  assert.equal(l.body.user.isSuperAdmin, true);
  assert.equal(l.body.user.isAdmin, true);
  assert.equal(l.body.user.passwordHash, undefined);
});

test('super admin manages roles; admins are limited to their permissions', async () => {
  const sup = await register();
  await provisionSuperAdmin(db, sup.mobile);
  const s = (await login(sup.mobile)).body.token;
  const other = await register();

  const ov = await call('GET', '/admin/overview', undefined, s);
  assert.equal(ov.status, 200);
  assert.ok(ov.body.users.total >= 2);
  // Business numbers only (no technical counts).
  assert.ok(ov.body.signups.today >= 2);
  assert.ok(ov.body.activeUsers.last30 >= 1);
  assert.equal(typeof ov.body.subscriptions.active, 'number');
  assert.equal(typeof ov.body.openReports, 'number');
  assert.equal(ov.body.patterns, undefined);
  assert.equal(ov.body.questionBank, undefined);
  const oc = await call('GET', '/admin/questions/open-count', undefined, s);
  assert.equal(oc.status, 200);
  assert.equal(typeof oc.body.count, 'number');

  const list = await call('GET', `/admin/users?q=${other.mobile}`, undefined, s);
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.items[0].passwordHash, undefined);

  // Promote to admin with only 'papers'.
  const pr = await call('PATCH', `/admin/users/${other.id}/role`, { role: 'admin', permissions: ['papers'] }, s);
  assert.equal(pr.status, 200, JSON.stringify(pr.body));
  assert.equal(pr.body.user.role, 'admin');
  const me = await call('GET', '/auth/me', undefined, other.token);
  assert.equal(me.body.user.role, 'admin');
  assert.deepEqual(me.body.user.permissions, ['papers']);
  assert.equal((await call('GET', '/admin/overview', undefined, other.token)).status, 200);
  assert.equal((await call('GET', '/admin/users', undefined, other.token)).body.code ?? 'x', 'NO_PERMISSION');
  assert.equal((await call('GET', '/admin/patterns', undefined, other.token)).status, 403);
  assert.equal((await call('PATCH', `/admin/users/${sup.id}/role`, { role: 'user' }, other.token)).status, 403);
  // Existing isAdmin gates still treat them as admin.
  assert.equal((await call('GET', '/admin/questions', undefined, other.token)).status, 200);

  // Revoke.
  assert.equal((await call('PATCH', `/admin/users/${other.id}/role`, { role: 'user' }, s)).status, 200);
  assert.equal((await call('GET', '/admin/overview', undefined, other.token)).status, 403);

  // Cannot change own role.
  assert.equal((await call('PATCH', `/admin/users/${sup.id}/role`, { role: 'user' }, s)).body.code, 'SELF_ROLE_CHANGE');

  const log = await call('GET', `/admin/audit?targetId=${other.id}`, undefined, s);
  assert.equal(log.status, 200);
  assert.equal(log.body.items.length, 2);
  assert.equal(log.body.items[0].to, 'user');
});

test('last active Super Admin cannot be demoted or suspended', async () => {
  await db.users.updateMany({ role: 'super_admin' }, { $set: { role: 'user' } });
  const a = await register();
  await provisionSuperAdmin(db, a.mobile);
  const b = await register();
  await provisionSuperAdmin(db, b.mobile);
  const ta = (await login(a.mobile)).body.token;
  const tb = (await login(b.mobile)).body.token;
  assert.equal((await call('PATCH', `/admin/users/${b.id}/role`, { role: 'admin', permissions: [] }, ta)).status, 200);
  // a is now the only one; b (admin) cannot act on a, and nobody can demote a.
  assert.equal((await call('PATCH', `/admin/users/${a.id}/status`, { status: 'suspended' }, tb)).status, 403);
  await provisionSuperAdmin(db, b.mobile);
  assert.equal((await call('PATCH', `/admin/users/${a.id}/status`, { status: 'suspended' }, tb)).status, 200);
  // a is suspended: b is the last active one.
  const r = await call('PATCH', `/admin/users/${b.id}/role`, { role: 'user' }, ta);
  assert.equal(r.status, 403, 'suspended token is rejected');
  await db.users.updateOne({ _id: a.id }, { $set: { status: 'active' } });
  const c = await register();
  await provisionSuperAdmin(db, c.mobile);
  const tc = (await login(c.mobile)).body.token;
  await call('PATCH', `/admin/users/${a.id}/role`, { role: 'user' }, tc);
  // b and c remain; demote b, then c cannot be demoted by anyone.
  assert.equal((await call('PATCH', `/admin/users/${b.id}/role`, { role: 'user' }, tc)).status, 200);
  const last = await call('PATCH', `/admin/users/${c.id}/status`, { status: 'suspended' }, tc);
  assert.equal(last.body.code, 'SELF_STATUS_CHANGE');
  assert.equal(await db.users.countDocuments({ role: 'super_admin', status: { $ne: 'suspended' } }), 1);
});

test('suspended accounts cannot log in or use an existing token; reactivation works', async () => {
  const sup = await register();
  await provisionSuperAdmin(db, sup.mobile);
  const s = (await login(sup.mobile)).body.token;
  const u = await register();
  assert.equal((await call('PATCH', `/admin/users/${u.id}/status`, { status: 'suspended', reason: 'test' }, s)).status, 200);
  const l = await login(u.mobile);
  assert.equal(l.status, 403);
  assert.equal(l.body.code, 'ACCOUNT_SUSPENDED');
  assert.equal((await call('GET', '/auth/me', undefined, u.token)).status, 403);
  assert.equal((await call('PATCH', `/admin/users/${u.id}/status`, { status: 'active' }, s)).status, 200);
  assert.equal((await login(u.mobile)).status, 200);
});

test('legacy ADMIN_USER_IDS keep admin access', async () => {
  await db.users.insertOne({ _id: 'legacy-admin-id', name: 'Legacy', mobile: '9411111111', email: null, passwordHash: 'x', createdAt: new Date() });
  const jwt = (await import('jsonwebtoken')).default;
  const t = jwt.sign({ sub: 'legacy-admin-id' }, config.jwtSecret);
  const me = await call('GET', '/auth/me', undefined, t);
  assert.equal(me.body.user.isAdmin, true);
  assert.equal(me.body.user.role, 'admin');
  const patterns = await call('GET', '/admin/patterns', undefined, t);
  assert.equal(patterns.status, 200);
  // Read-only section structure for the Exam Patterns screen.
  const withSections = patterns.body.items.find((p) => p.sections > 0);
  assert.equal(withSections.sectionDetails.length, withSections.sections);
  for (const k of ['name', 'questions', 'marksPerQuestion', 'negativePerQuestion']) assert.ok(k in withSections.sectionDetails[0], k);
  assert.equal((await call('GET', '/admin/users', undefined, t)).status, 403);
});
