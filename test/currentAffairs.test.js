// Current Affairs: pure rules + API against a real local MongoDB (own database).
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
import { SampleQuestionGenerator } from '../src/services/questionGenerator.js';
import {
  CA_CATEGORIES, CurrentAffairsStore, normalizeUrl, toDocument, weekOfMonth, windowMonths, publicItem, isPrimarySource,
} from '../src/services/currentAffairs.js';

const TODAY = new Date(Date.UTC(2026, 11, 3)); // 2026-12-03

const item = (over = {}) => ({
  publishedOn: '2026-11-20',
  category: 'banking_financial',
  topic: 'Monetary Policy',
  title: { en: 'Test item: MPC keeps policy rate unchanged', hi: 'परीक्षण: MPC ने नीतिगत दर अपरिवर्तित रखी' },
  summary: { en: 'Test summary used only by the automated test suite.', hi: 'केवल स्वचालित परीक्षण के लिए सारांश।' },
  keyFacts: ['Test fact one'],
  examRelevance: ['banking', 'ssc'],
  sources: [{ url: 'https://example.gov.in/test/mpc-1', publisher: 'Test Ministry' }],
  ...over,
});

test('15 categories, unique ids, EN+HI names', () => {
  assert.equal(CA_CATEGORIES.length, 15);
  assert.equal(new Set(CA_CATEGORIES.map((c) => c.id)).size, 15);
  for (const c of CA_CATEGORIES) assert.ok(c.en && c.hi, c.id);
});

test('six-month window crosses year boundaries, newest first', () => {
  assert.deepEqual(windowMonths(new Date(Date.UTC(2027, 1, 10))), [
    { year: 2027, month: 2 }, { year: 2027, month: 1 }, { year: 2026, month: 12 },
    { year: 2026, month: 11 }, { year: 2026, month: 10 }, { year: 2026, month: 9 },
  ]);
});

test('week of month, URL normalisation, primary sources', () => {
  assert.deepEqual([1, 7, 8, 28, 29, 31].map(weekOfMonth), [1, 1, 2, 4, 5, 5]);
  assert.equal(normalizeUrl('https://www.PIB.gov.in/press/?utm_source=x&id=5#top'), 'pib.gov.in/press?id=5');
  assert.ok(isPrimarySource('https://rbi.org.in/x'));
  assert.ok(!isPrimarySource('https://www.adda247.com/x'));
});

test('validation: https source and date required, no future dates, no invalid dates', () => {
  assert.throws(() => toDocument(item({ sources: [] }), TODAY));
  assert.throws(() => toDocument(item({ sources: [{ url: 'http://x.gov.in/a', publisher: 'X' }] }), TODAY));
  assert.throws(() => toDocument(item({ publishedOn: '2026-12-25' }), TODAY), /future/);
  assert.throws(() => toDocument(item({ publishedOn: '2026-02-30' }), TODAY), /Invalid/);
  const d = toDocument(item(), TODAY);
  assert.deepEqual([d.year, d.month, d.week, d.monthKey], [2026, 11, 3, 202611]);
  assert.deepEqual(d.languages, ['en', 'hi']);
});

test('Hindi falls back to English and says so', () => {
  const d = { _id: 'x', ...toDocument(item({ title: { en: 'English only title' }, summary: { en: 'English only summary text.' } }), TODAY) };
  const p = publicItem(d, 'hi');
  assert.equal(p.language, 'en');
  assert.equal(p.translationMissing, true);
});

// ── API ──
const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
let db;
let server;
let base;
let mongoOk = true;
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: { free: { setsPerDay: 10, aiSetsPerDay: 1, maxQuestionsPerSet: 10, maxSaved: 10, customCount: false }, pro: {}, trialDays: 7, offers: [] },
};

before(async () => {
  try {
    db = await connectDb({ uri: MONGO_URI, db: 'examgenius_test_current_affairs' });
  } catch {
    mongoOk = false;
    return;
  }
  await db.db.dropDatabase();
  await db.client.close();
  db = await connectDb({ uri: MONGO_URI, db: 'examgenius_test_current_affairs' });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new SampleQuestionGenerator(),
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    currentAffairs: new CurrentAffairsStore(db),
    caNow: () => TODAY,
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  server?.close();
  if (mongoOk) {
    await db.db.dropDatabase();
    await db.client.close();
  }
});

async function call(method, path, body, token) {
  const r = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json() };
}

let n = 0;
async function user(admin = false) {
  const r = await call('POST', '/auth/register', { name: 'CA User', mobile: `98765${String(43200 + n++).padStart(5, '0')}`, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  if (admin) await db.users.updateOne({ _id: r.body.user.id }, { $set: { role: 'admin' } });
  return r.body.token;
}

test('API: ingest → draft hidden → verify → visible; duplicates rejected; archive kept', async (t) => {
  if (!mongoOk) return t.skip('MongoDB not running');
  const admin = await user(true);
  const student = await user();

  assert.equal((await call('POST', '/admin/current-affairs', item(), student)).status, 403, 'students cannot ingest');

  const a = await call('POST', '/admin/current-affairs', item(), admin);
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(a.body.item.status, 'draft');

  let list = await call('GET', '/current-affairs', undefined, student);
  assert.equal(list.body.total, 0, 'drafts are never shown to students');

  const dupUrl = await call('POST', '/admin/current-affairs', item({ title: { en: 'Another title entirely here' }, sources: [{ url: 'https://www.example.gov.in/test/mpc-1/?utm_source=x', publisher: 'Test Pub' }] }), admin);
  assert.equal(dupUrl.status, 409);
  assert.equal(dupUrl.body.code, 'DUPLICATE');
  const dupTitle = await call('POST', '/admin/current-affairs', item({ title: { en: 'TEST item — MPC keeps policy rate unchanged!' }, sources: [{ url: 'https://rbi.org.in/other', publisher: 'RBI' }] }), admin);
  assert.equal(dupTitle.status, 409);

  assert.equal((await call('POST', `/admin/current-affairs/${a.body.item.id}/review`, { action: 'verify' }, admin)).status, 200);

  // An archived (older than six months) item and a Railway-only item.
  const old = await call('POST', '/admin/current-affairs', item({ publishedOn: '2026-03-04', title: { en: 'Older archived test item' }, sources: [{ url: 'https://example.gov.in/old', publisher: 'Test Pub' }] }), admin);
  await call('POST', `/admin/current-affairs/${old.body.item.id}/review`, { action: 'verify' }, admin);
  const rail = await call('POST', '/admin/current-affairs', item({ category: 'railway_infra', publishedOn: '2026-12-01', examRelevance: ['railway'], title: { en: 'Railway test item for filters' }, sources: [{ url: 'https://example.gov.in/rail', publisher: 'Test Pub' }] }), admin);
  await call('POST', `/admin/current-affairs/${rail.body.item.id}/review`, { action: 'verify' }, admin);

  list = await call('GET', '/current-affairs', undefined, student);
  assert.equal(list.body.total, 2, 'default = six-month window only');
  assert.equal(list.body.items[0].publishedOn, '2026-12-01', 'newest first');

  const months = await call('GET', '/current-affairs/months', undefined, student);
  assert.equal(months.body.window.length, 6);
  assert.deepEqual(months.body.window.map((m) => m.count), [1, 1, 0, 0, 0, 0]);
  assert.deepEqual(months.body.archive.map((m) => [m.year, m.month, m.count]), [[2026, 3, 1]], 'archive keeps old months');

  const archived = await call('GET', '/current-affairs?year=2026&month=3', undefined, student);
  assert.equal(archived.body.total, 1, 'archived month still readable');

  const week = await call('GET', '/current-affairs?year=2026&month=11&week=3&category=banking_financial', undefined, student);
  assert.equal(week.body.total, 1);
  assert.equal((await call('GET', '/current-affairs?week=2', undefined, student)).status, 400);

  const ssc = await call('GET', '/current-affairs?examId=ssc_cgl', undefined, student);
  assert.equal(ssc.body.total, 1, 'railway-only item hidden for SSC');
  const search = await call('GET', '/current-affairs?q=MPC', undefined, student);
  assert.equal(search.body.total, 1);

  const hi = await call('GET', '/current-affairs?language=hi&category=banking_financial', undefined, student);
  assert.equal(hi.body.items[0].language, 'hi');
  const hiMissing = await call('GET', '/current-affairs?language=hi&category=railway_infra', undefined, student);
  assert.equal(hiMissing.body.items[0].translationMissing, true, 'English-only item is flagged in Hindi view');

  // Rejecting never deletes.
  await call('POST', `/admin/current-affairs/${rail.body.item.id}/review`, { action: 'reject' }, admin);
  assert.equal(await db.currentAffairs.countDocuments({}), 3);
});
