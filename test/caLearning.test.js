// Current Affairs learning: selection, verified-only grounding, shared cache
// (hit/miss, concurrency, failure, versioning, invalidation), notes / revision /
// practice / mock integration, limits and auth — against a real local MongoDB.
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
import { NotesQuota } from '../src/services/notesQuota.js';
import { SampleQuestionGenerator, GenerationError } from '../src/services/questionGenerator.js';
import { CurrentAffairsStore, parseSelection, selectionQuery, windowMonths } from '../src/services/currentAffairs.js';
import {
  CaContentStore, cacheKey, checkCaNotes, checkCaQuestions, checkCaRevision, fingerprint, refsIn, sourceBlock,
} from '../src/services/caLearning.js';

const TODAY = new Date(Date.UTC(2026, 11, 3)); // 2026-12-03

// ── Pure: selection ──
test('selection: periods, week rule, limits and validation', () => {
  assert.equal(parseSelection({}).period.kind, 'window');
  assert.deepEqual(parseSelection({ year: '2026', month: '11', week: '3' }).period, { kind: 'month', year: 2026, month: 11, week: 3 });
  assert.deepEqual(parseSelection({ months: '2026-10,2026-12,2026-10' }).period, { kind: 'months', months: ['2026-12', '2026-10'] });
  assert.deepEqual(parseSelection({ from: '2026-11-01', to: '2026-11-15' }).period, { kind: 'range', from: '2026-11-01', to: '2026-11-15' });
  const bad = (input, re) => assert.throws(() => parseSelection(input), (e) => e.code === 'BAD_QUERY' && re.test(e.message));
  bad({ from: '2026-11-20', to: '2026-11-01' }, /after/);
  bad({ from: '2025-01-01', to: '2026-06-01' }, /at most 366/);
  bad({ from: '2026-02-30', to: '2026-03-01' }, /Invalid date/);
  bad({ months: Array.from({ length: 13 }, (_, i) => `2025-${String((i % 12) + 1).padStart(2, '0')}`).concat('2024-01').join(',') }, /At most 12/);
  bad({ months: '2026-13' }, /Invalid month/);
  bad({ week: '2' }, /week needs/);
  bad({ year: '2026', month: '11', from: '2026-11-01', to: '2026-11-02' }, /one period/);
  assert.throws(() => parseSelection({ examId: 'nope' }), (e) => e.code === 'UNKNOWN_EXAM');
  // Drafts and rejected records are never matched.
  assert.equal(selectionQuery(parseSelection({}), TODAY).status, 'verified');
  assert.equal(parseSelection({ examId: 'ibps_po' }).family, 'banking');
});

test('six-month window moves across a year boundary; months keep their order', () => {
  assert.deepEqual(windowMonths(new Date(Date.UTC(2027, 0, 5))).map((m) => `${m.year}-${m.month}`), ['2027-1', '2026-12', '2026-11', '2026-10', '2026-9', '2026-8']);
  const q = selectionQuery(parseSelection({ months: '2026-12,2027-01' }), TODAY);
  assert.deepEqual(q.monthKey.$in.sort(), [202612, 202701]);
});

// ── Pure: grounding checks ──
const rec = (i, extra = {}) => ({
  _id: `r${i}`,
  publishedOn: `2026-11-${String(i).padStart(2, '0')}`,
  category: 'banking_financial',
  topic: 'Monetary Policy',
  title: { en: `Record ${i} title`, hi: `रिकॉर्ड ${i} शीर्षक` },
  summary: { en: `Summary of record ${i}.`, hi: `रिकॉर्ड ${i} का सारांश।` },
  keyFacts: [`Fact ${i}`],
  sources: [{ url: `https://example.gov.in/r${i}`, publisher: 'Test Ministry', primary: true }],
  verifiedAt: new Date(Date.UTC(2026, 10, 25)),
  ...extra,
});

test('grounding: record refs, uncited / unknown / PYQ items dropped, Hindi enforced', () => {
  const records = [rec(1), rec(2), rec(3)];
  assert.deepEqual(refsIn('as per (R1, R3) and R9', 3), [0, 2]);
  assert.match(sourceBlock(records, 'hi'), /रिकॉर्ड 1 का सारांश/);
  const notes = checkCaNotes({
    overview: 'Overview.',
    explanation: [{ heading: 'Important developments', body: '- Repo rate kept (R1)' }, { heading: 'Bad', body: 'From R7' }],
    keyPoints: ['Fact A (R1)', 'Fact B (R2)', 'Fact C (R3)', 'Uncited fact', 'Asked in SSC 2024 (R1)'],
    revision: ['Point (R2)', 'no ref'],
    definitions: [{ term: 'MPC', definition: 'Monetary Policy Committee' }],
  }, { records, language: 'en' });
  assert.deepEqual(notes.keyPoints, ['Fact A (R1)', 'Fact B (R2)', 'Fact C (R3)']);
  assert.deepEqual(notes.quickRevision, ['Point (R2)']);
  assert.deepEqual(notes.explanation.map((s) => s.heading), ['Important developments'], 'unknown R7 dropped');
  assert.throws(() => checkCaNotes({ overview: 'x', explanation: [{ heading: 'h', body: 'b' }], keyPoints: ['no refs'] }, { records, language: 'en' }), GenerationError);
  assert.throws(() => checkCaNotes({ overview: 'English', explanation: [{ heading: 'h', body: 'b (R1)' }], keyPoints: ['A (R1)', 'B (R2)', 'C (R3)'] }, { records, language: 'hi' }), /Hindi/);

  const rev = checkCaRevision({
    overview: 'An overview of the month in policy and banking news.',
    facts: ['f1 (R1)', 'f2 (R2)', 'f3 (R3)', 'nope'],
    timeline: [{ when: '2026-11-01', event: 'e (R1)' }],
    examPoints: ['x (R2)', 'y (R3)', 'PYQ: asked in RRB (R1)'],
    lastMinute: ['a (R1)', 'b (R2)', 'c (R3)', 'uncited'],
  }, { records, language: 'en' });
  assert.equal(rev.facts.length, 3);
  assert.deepEqual(rev.examPoints, ['x (R2)', 'y (R3)']);
  assert.equal(rev.lastMinute.length, 3);

  const qs = checkCaQuestions({
    questions: [
      { question: 'Q1?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'Because (R1)', sourceRefs: ['R1'] },
      { question: 'Q1?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'dup (R1)', sourceRefs: ['R1'] },
      { question: 'Q2?', options: ['a', 'a', 'c', 'd'], correctIndex: 0, explanation: 'x (R1)', sourceRefs: ['R1'] },
      { question: 'Q3?', options: ['a', 'b', 'c', 'd'], correctIndex: 4, explanation: 'x (R1)', sourceRefs: ['R1'] },
      { question: 'Q4?', options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: 'no ref', sourceRefs: [] },
      { question: 'Q5?', options: ['a', 'b', 'c', 'd'], correctIndex: 2, explanation: 'ok', sourceRefs: ['R3'] },
    ],
  }, { records, language: 'en', minCount: 2 });
  assert.deepEqual(qs.map((q) => q.question), ['Q1?', 'Q5?']);
  assert.deepEqual(qs[1].sourceRecordIds, ['r3'], 'source traceability');
});

test('cache key: changes with type pool, language and fingerprint; practice and mock share a pool', () => {
  const sel = parseSelection({ examId: 'ssc_cgl', year: '2026', month: '11' });
  const fp = fingerprint([rec(1), rec(2)]);
  const k = (o = {}) => cacheKey({ type: 'notes', sel, language: 'en', fp, ...o });
  assert.notEqual(k(), k({ language: 'hi' }));
  assert.notEqual(k(), k({ fp: fingerprint([rec(1), rec(2), rec(3)]) }));
  assert.notEqual(k(), k({ type: 'revision' }));
  assert.equal(k({ type: 'practice' }), k({ type: 'mock' }));
  assert.equal(fingerprint([rec(2), rec(1)]), fp, 'order-independent');
  assert.notEqual(fingerprint([rec(1), rec(2, { verifiedAt: new Date() })]), fp, 're-verification changes it');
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
  plans: { free: { setsPerDay: 100, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: null, customCount: true, mocksPerDay: 3 }, pro: {}, trialDays: 7, offers: [] },
};

/** Controllable stand-in for the AI: builds grounded output from the records it receives. */
const fake = {
  calls: 0,
  gate: null,
  failNext: null,
  last: null,
  async generate(type, ctx) {
    this.calls++;
    this.last = { type, ctx };
    if (this.gate) await this.gate;
    if (this.failNext) {
      const e = this.failNext;
      this.failNext = null;
      throw e;
    }
    const hi = ctx.language === 'hi';
    const n = ctx.records.length;
    const refs = ctx.records.map((_, i) => `R${i + 1}`);
    if (type === 'notes') {
      return {
        model: 'fake',
        content: checkCaNotes({
          overview: hi ? 'हिंदी अवलोकन (R1)' : 'Overview (R1)',
          explanation: [{ heading: hi ? 'महत्वपूर्ण घटनाएँ' : 'Important developments', body: refs.map((r) => `- ${hi ? 'घटना' : 'Event'} (${r})`).join('\n') }],
          keyPoints: refs.map((r) => `${hi ? 'तथ्य' : 'Fact'} (${r})`),
          revision: refs.map((r) => `${hi ? 'बिंदु' : 'Point'} (${r})`),
        }, ctx),
      };
    }
    if (type === 'revision') {
      return {
        model: 'fake',
        content: checkCaRevision({
          overview: hi ? 'इस अवधि की प्रमुख घटनाओं का संक्षिप्त सार, सत्यापित अभिलेखों से (R1)' : 'A short summary of the main developments in this period (R1).',
          facts: refs.flatMap((r) => [1, 2, 3].map((k) => `${hi ? 'तथ्य' : 'Fact'} ${k} ${r} (${r})`)),
          examPoints: [`${hi ? 'मुख्य बिंदु एक' : 'Key point one'} (R1)`, `${hi ? 'मुख्य बिंदु दो' : 'Key point two'} (R1)`],
          lastMinute: [1, 2, 3].map((i) => `${hi ? 'अंतिम बिंदु' : 'Last point'} ${i} (R1)`),
        }, ctx),
      };
    }
    const questions = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        questions.push({ question: `${hi ? 'प्रश्न' : 'Question'} ${i + 1}.${j + 1}?`, options: ['A', 'B', 'C', 'D'].map((o) => `${o}${i}${j}`), correctIndex: j % 4, explanation: `See R${i + 1}`, sourceRefs: [`R${i + 1}`] });
      }
    }
    return { model: 'fake', content: checkCaQuestions({ questions }, ctx) };
  },
};

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: 'examgenius_test_ca_learning' });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: 'examgenius_test_ca_learning' });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new SampleQuestionGenerator(),
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    notesQuota: new NotesQuota(db, { perHour: 100 }),
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    currentAffairs: new CurrentAffairsStore(db),
    caContent: new CaContentStore(db, { lockMs: 60_000 }),
    caGenerator: fake,
    caNow: () => TODAY,
    caLearnOptions: { waitMs: 3000, pollMs: 50, log: {} },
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
  const r = await call('POST', '/auth/register', { name: 'CA Learner', mobile: `97770${String(10000 + n++).padStart(5, '0')}`, password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  if (admin) await db.users.updateOne({ _id: r.body.user.id }, { $set: { role: 'admin' } });
  return r.body.token;
}

let admin;
let alice;
let bob;
async function addVerified(over) {
  const a = await call('POST', '/admin/current-affairs', {
    publishedOn: '2026-11-10', category: 'banking_financial', topic: 'Monetary Policy',
    title: { en: `Item ${over.publishedOn ?? ''} ${Math.random()}`, hi: 'हिंदी शीर्षक' },
    summary: { en: 'English summary of the verified test item.', hi: 'सत्यापित परीक्षण का हिंदी सारांश।' },
    keyFacts: ['Fact'], examRelevance: ['ssc', 'banking'],
    sources: [{ url: `https://example.gov.in/${Math.random()}`, publisher: 'Test Ministry' }],
    ...over,
  }, admin);
  assert.equal(a.status, 201, JSON.stringify(a.body));
  if (over.verify !== false) assert.equal((await call('POST', `/admin/current-affairs/${a.body.item.id}/review`, { action: 'verify' }, admin)).status, 200);
  return a.body.item.id;
}
const NOV = { year: 2026, month: 11 };
const body = (extra = {}) => ({ examId: 'ssc_cgl', language: 'en', selection: NOV, ...extra });

test('API setup: verified, draft and railway-only records', async () => {
  admin = await user(true);
  alice = await user();
  bob = await user();
  await addVerified({ publishedOn: '2026-11-02' });
  await addVerified({ publishedOn: '2026-11-09', topic: 'Digital Payments' });
  await addVerified({ publishedOn: '2026-11-20', category: 'sports', topic: 'Chess' });
  await addVerified({ publishedOn: '2026-11-21', examRelevance: ['railway'], category: 'railway_infra', topic: 'Vande Bharat' });
  await addVerified({ publishedOn: '2026-11-22', verify: false, title: { en: 'Draft only item never shown' } });
  await addVerified({ publishedOn: '2026-03-05', topic: 'Archived topic' });
});

test('selection endpoint: counts, topics, categories, exam relevance; drafts invisible', async () => {
  const s = await call('GET', '/current-affairs/selection?examId=ssc_cgl&year=2026&month=11', undefined, alice);
  assert.equal(s.status, 200);
  assert.equal(s.body.total, 3, 'ssc sees 3 verified Nov items (railway-only and draft hidden)');
  assert.deepEqual(s.body.topics.map((t) => t.id).sort(), ['Chess', 'Digital Payments', 'Monetary Policy']);
  assert.ok(s.body.categories.some((c) => c.id === 'sports' && c.count === 1));
  const rail = await call('GET', '/current-affairs/selection?examId=rrb_ntpc&year=2026&month=11', undefined, alice);
  assert.equal(rail.body.total, 1);
  const week = await call('GET', '/current-affairs?examId=ssc_cgl&year=2026&month=11&week=2', undefined, alice);
  assert.equal(week.body.total, 1, 'days 8–14 = week 2');
  const range = await call('GET', '/current-affairs?examId=ssc_cgl&from=2026-11-01&to=2026-11-10', undefined, alice);
  assert.equal(range.body.total, 2);
  const months = await call('GET', '/current-affairs?examId=ssc_cgl&months=2026-11,2026-03', undefined, alice);
  assert.equal(months.body.total, 4, 'archive month still reachable');
  const cat = await call('GET', '/current-affairs?examId=ssc_cgl&year=2026&month=11&category=sports&topic=Chess', undefined, alice);
  assert.equal(cat.body.total, 1);
  assert.equal((await call('GET', '/current-affairs?from=2026-11-10&to=2026-11-01', undefined, alice)).status, 400);
  assert.equal((await call('GET', '/current-affairs/selection')).status, 401, 'login required');
});

test('notes: AI once, cached for the next student, saved copy for the same student; source references appended', async () => {
  const calls = fake.calls;
  const a = await call('POST', '/current-affairs/learn/notes', body({ requestKey: 'ca-notes-a-1' }), alice);
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(a.body.source, 'ai');
  assert.equal(fake.calls, calls + 1);
  assert.equal(fake.last.ctx.records.length, 3, 'only verified, relevant records reach the AI');
  assert.ok(fake.last.ctx.records.every((r) => r.status === 'verified'));
  const note = a.body.note;
  assert.equal(note.subjectId ?? note.subject?.id ?? 'current_affairs', 'current_affairs');
  const sections = JSON.stringify(note);
  assert.match(sections, /Source references/);
  assert.match(sections, /https:\/\/example\.gov\.in/);
  assert.equal(a.body.sources.length, 3);
  assert.ok(a.body.sources.every((s) => s.recordId && s.verifiedAt && s.sources[0].publisher));

  const b = await call('POST', '/current-affairs/learn/notes', body(), bob);
  assert.equal(b.body.source, 'cache');
  assert.equal(fake.calls, calls + 1, 'no second AI call');
  assert.notEqual(b.body.note.id, note.id, 'each student has a private copy');
  const again = await call('POST', '/current-affairs/learn/notes', body(), alice);
  assert.equal(again.body.source, 'saved');
  assert.equal(again.body.note.id, note.id);

  const hi = await call('POST', '/current-affairs/learn/notes', body({ language: 'hi' }), alice);
  assert.equal(hi.body.source, 'ai', 'Hindi is a separate cache entry');
  assert.match(JSON.stringify(hi.body.note), /स्रोत संदर्भ/);
});

test('concurrent identical requests: one AI call; the other waits and gets the cache', async () => {
  let open;
  fake.gate = new Promise((r) => (open = r));
  const calls = fake.calls;
  const sel = { examId: 'ssc_cgl', language: 'en', selection: { ...NOV, category: 'banking_financial' } };
  const p1 = call('POST', '/current-affairs/learn/revision', sel, alice);
  await new Promise((r) => setTimeout(r, 150));
  const p2 = call('POST', '/current-affairs/learn/revision', sel, bob);
  await new Promise((r) => setTimeout(r, 150));
  fake.gate = null;
  open();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.deepEqual([r1.body.source, r2.body.source].sort(), ['ai', 'cache']);
  assert.equal(fake.calls, calls + 1);
  assert.equal(r1.body.copy.kind, 'general_awareness');
  assert.ok(r1.body.copy.content.facts.every((f) => /\(R\d/.test(f)), 'facts cite records');
});

test('failed generation releases the lock; a retry generates; nothing invalid is saved', async () => {
  fake.failNext = new GenerationError('The generated notes did not cite the verified records well enough. Please try again.');
  const sel = body({ selection: { ...NOV, category: 'sports' } });
  const r = await call('POST', '/current-affairs/learn/revision', sel, alice);
  assert.equal(r.status, 502);
  assert.equal(r.body.code, 'AI_INCOMPLETE');
  assert.equal(await db.caContent.countDocuments({ status: 'ready', 'selection.category': 'sports' }), 0);
  const retry = await call('POST', '/current-affairs/learn/revision', sel, alice);
  assert.equal(retry.status, 200);
  assert.equal(retry.body.source, 'ai');
});

test('a newly verified record changes the source set: new content version, old kept', async () => {
  const sel = body({ selection: { ...NOV, category: 'sports' } });
  const before = await call('POST', '/current-affairs/learn/revision', sel, bob);
  assert.equal(before.body.source, 'cache');
  await addVerified({ publishedOn: '2026-11-25', category: 'sports', topic: 'Cricket' });
  const after = await call('POST', '/current-affairs/learn/revision', sel, bob);
  assert.equal(after.body.source, 'ai', 'not the outdated copy');
  assert.notEqual(after.body.copy.id, before.body.copy.id);
  assert.equal(await db.caContent.countDocuments({ _id: before.body.copy.id, status: 'ready' }), 1, 'old version kept');
});

test('admin invalidation: audited, students cannot, next request regenerates', async () => {
  const sel = body({ selection: { ...NOV, category: 'sports' } });
  const cur = await call('POST', '/current-affairs/learn/revision', sel, bob);
  assert.equal((await call('POST', `/admin/current-affairs/content/${cur.body.copy.id}/invalidate`, { reason: 'wrong fact' }, alice)).status, 403);
  const inv = await call('POST', `/admin/current-affairs/content/${cur.body.copy.id}/invalidate`, { reason: 'wrong fact' }, admin);
  assert.equal(inv.status, 200);
  assert.equal(await db.caContentAudit.countDocuments({ key: cur.body.copy.id, action: 'invalidate' }), 1);
  const regen = await call('POST', '/current-affairs/learn/revision', sel, bob);
  assert.equal(regen.body.source, 'ai');
  assert.equal(regen.body.copy.id, cur.body.copy.id, 'same key, regenerated');
  const list = await call('GET', '/admin/current-affairs/content?type=revision', undefined, admin);
  assert.ok(list.body.items.length >= 1 && !('content' in list.body.items[0]));
});

test('no records / insufficient / period required', async () => {
  const none = await call('POST', '/current-affairs/learn/notes', body({ selection: { year: 2026, month: 6 } }), alice);
  assert.equal(none.status, 404);
  assert.equal(none.body.code, 'CA_NO_RECORDS');
  const few = await call('POST', '/current-affairs/learn/mock', body({ selection: { ...NOV, topic: 'Chess' } }), alice);
  assert.equal(few.status, 422);
  assert.equal(few.body.code, 'CA_INSUFFICIENT_RECORDS');
  const win = await call('POST', '/current-affairs/learn/notes', body({ selection: {} }), alice);
  assert.equal(win.body.code, 'PERIOD_REQUIRED');
  assert.equal((await call('POST', '/current-affairs/learn/notes', body())).status, 401);
});

test('practice and mock: sessions from the shared pool, source ids kept, no repeated questions, limits', async () => {
  const p1 = await call('POST', '/current-affairs/learn/practice', body({ count: 5, requestKey: 'ca-practice-1' }), alice);
  assert.equal(p1.status, 201, JSON.stringify(p1.body));
  assert.equal(p1.body.session.questions.length, 5);
  assert.ok(!('correctIndex' in p1.body.session.questions[0]), 'answers stay on the server');
  const stored = await db.sessions.findOne({ _id: p1.body.session.sessionId });
  assert.ok(stored.questions.every((q) => q.sourceRecordIds.length > 0 && q.bankId));
  const again = await call('POST', '/current-affairs/learn/practice', body({ count: 5, requestKey: 'ca-practice-1' }), alice);
  assert.equal(again.body.session.sessionId, p1.body.session.sessionId, 'same requestKey = same set');

  const p2 = await call('POST', '/current-affairs/learn/practice', body({ count: 5 }), alice);
  const s2 = await db.sessions.findOne({ _id: p2.body.session.sessionId });
  const ids1 = new Set(stored.questions.map((q) => q.bankId));
  assert.ok(s2.questions.every((q) => !ids1.has(q.bankId)), 'a second set has new questions');

  const m = await call('POST', '/current-affairs/learn/mock', body({ count: 5 }), alice);
  assert.equal(m.status, 201, JSON.stringify(m.body));
  assert.equal(m.body.session.mock.kind, 'custom');
  // Pool of 12 (3 records × 4) is used up after 15 asked → no duplicates offered.
  const out = await call('POST', '/current-affairs/learn/practice', body({ count: 5 }), alice);
  assert.equal(out.status, 409);
  assert.equal(out.body.code, 'CA_NO_NEW_QUESTIONS');

  // Daily mock limit (3 in this config): bob uses 3, the 4th is refused.
  // (November now has 4 records → a 16-question pool: three 5-question mocks fit.)
  for (let i = 0; i < 3; i++) {
    const r = await call('POST', '/current-affairs/learn/mock', body({ count: 5 }), bob);
    assert.equal(r.status, 201, JSON.stringify(r.body));
  }
  const limited = await call('POST', '/current-affairs/learn/mock', body({ count: 5 }), bob);
  assert.equal(limited.status, 403);
  assert.equal(limited.body.code, 'DAILY_MOCKS');
});

test('status endpoint reflects cache state (and outdated content is not ready)', async () => {
  const ready = await call('GET', '/current-affairs/learn/status?type=revision&language=en&examId=ssc_cgl&year=2026&month=11&category=sports', undefined, alice);
  assert.equal(ready.body.state, 'ready');
  const none = await call('GET', '/current-affairs/learn/status?type=notes&language=en&examId=ssc_cgl&year=2026&month=11&category=sports', undefined, alice);
  assert.equal(none.body.state, 'none');
  // November notes were made before the extra sports record was verified: not ready for the new source set.
  const outdated = await call('GET', '/current-affairs/learn/status?type=notes&language=en&examId=ssc_cgl&year=2026&month=11', undefined, alice);
  assert.equal(outdated.body.state, 'none');
});
