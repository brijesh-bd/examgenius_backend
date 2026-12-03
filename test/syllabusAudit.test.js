// Admin Syllabus Audit: pure checks + admin-only API.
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
import { auditOverview, auditSubject, describeSource, titleIssues } from '../src/services/syllabusAudit.js';

test('title checks: missing / untranslated Hindi; formulas and abbreviations allowed', () => {
  assert.deepEqual(titleIssues({ titleEn: 'Tenses', titleHi: 'काल' }), []);
  assert.deepEqual(titleIssues({ titleEn: 'Tenses', titleHi: '' }), ['missing_hi']);
  assert.deepEqual(titleIssues({ titleEn: 'Tenses', titleHi: 'Tenses' }), ['hi_not_devanagari']);
  assert.deepEqual(titleIssues({ titleEn: 'SI = P × R × T / 100', titleHi: 'SI = P × R × T / 100' }), []);
  assert.deepEqual(titleIssues({ titleEn: '1NF, 2NF, BCNF', titleHi: '1NF, 2NF, BCNF' }), []);
});

test('sources: official notifications vs coaching references', () => {
  assert.equal(describeSource('ibps_spl_xv').known, true);
  assert.equal(describeSource('adda247_ntpc').official, false);
  assert.equal(describeSource('no_such_source').known, false);
});

test('overview covers every exam × tree subject; the current trees have no structural or title problems', () => {
  const rows = auditOverview();
  assert.ok(rows.length > 100);
  for (const r of rows) {
    assert.equal(r.issues.problems, 0, `${r.examId}/${r.subjectId}`);
    assert.equal(r.issues.titleProblems, 0, `${r.examId}/${r.subjectId}`);
  }
});

test('detail: counts, statuses, sources, scoped Static GK, retired nodes, superseded CN', () => {
  const ga = auditSubject('ibps_po', 'general_awareness');
  assert.ok(ga.counts.leaves > 100);
  assert.ok(ga.missingChapters.some((c) => c.nodeId === 'ga.history'), 'IBPS PO does not map History');
  assert.ok(ga.chapters.every((c) => c.sources.length > 0), 'every mapped chapter cites a source');
  const cgl = auditSubject('ssc_cgl', 'general_awareness');
  assert.ok(cgl.retired.some((r) => r.nodeId === 'ga.static_gk.sports' && r.replacedBy === 'ga.static_gk.sports_games'));
  assert.ok(cgl.status.official > 0 && cgl.status.supplementary > 0);
  const pk = auditSubject('ibps_so_it', 'professional_it');
  assert.ok(pk.superseded.some((c) => c.nodeId === 'pk.computer_networks' && c.supersededBy === 'cn'));
  assert.equal(auditSubject('ssc_cgl', 'no_such_subject'), null);
  // "B-Trees" and "B+ Trees" are different titles.
  assert.ok(!auditSubject('ibps_so_it', 'dbms').duplicates.some((d) => d.title === 'B+ Trees'));
});

// ── API ──
const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
let db;
let server;
let base;
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: { free: { setsPerDay: 10, aiSetsPerDay: 1, maxQuestionsPerSet: 10, maxSaved: 10, customCount: false }, pro: {}, trialDays: 7, offers: [] },
};

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: 'examgenius_test_audit' });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: 'examgenius_test_audit' });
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

async function call(method, path, token) {
  const r = await fetch(base + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: r.status, body: await r.json() };
}

test('API: admins only; /auth/me tells the app who is an admin', async () => {
  const reg = await fetch(`${base}/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Audit Admin', mobile: '9555500001', password: 'password123', targetExamId: 'ssc_cgl' }),
  }).then((r) => r.json());
  const token = reg.token;
  assert.equal((await call('GET', '/admin/syllabus/audit', token)).status, 403, 'students are refused');
  assert.equal((await call('GET', '/auth/me', token)).body.user.isAdmin, false);

  await db.users.updateOne({ _id: reg.user.id }, { $set: { role: 'admin' } });
  assert.equal((await call('GET', '/auth/me', token)).body.user.isAdmin, true);
  const overview = await call('GET', '/admin/syllabus/audit', token);
  assert.equal(overview.status, 200);
  assert.ok(overview.body.rows.some((r) => r.examId === 'ssc_cgl' && r.subjectId === 'general_awareness'));
  const detail = await call('GET', '/admin/syllabus/audit/ssc_cgl/general_awareness', token);
  assert.equal(detail.status, 200);
  assert.ok(detail.body.chapters.length > 0);
  assert.equal((await call('GET', '/admin/syllabus/audit/ssc_cgl/nope', token)).status, 404);
});
