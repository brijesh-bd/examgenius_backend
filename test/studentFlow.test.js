// Student side after the move to admin-published content (no student AI):
// published notes / revision routes, availability, saved Library items, and the
// learning flow that still exists — bank-only practice → My Library (sets /
// attempts), Home recent activity, exam-page topic status, revision progress,
// learning-path progress and old saved notes. Real local MongoDB, own database.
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
import { RevisionStore } from '../src/services/quickRevision.js';
import { ContentGenerator, contentId } from '../src/services/contentGenerator.js';
import { findExam, getSyllabus } from '../src/services/examService.js';
import { syllabusFor } from '../src/data/syllabusTrees/index.js';
import { seedForRequest } from './helpers/bankSeed.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_student_flow';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  adminUserIds: [],
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: true },
    pro: {}, trialDays: 7, offers: [],
  },
};
const noAi = { generate: async () => { throw new Error('AI must not be called'); } };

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

let mobile = 9300000000;
async function register(targetExamId = 'rrb_ntpc') {
  const m = String(++mobile);
  const r = await call('POST', '/auth/register', { name: 'Flow Student', mobile: m, password: 'password123', targetExamId });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { token: r.body.token, id: r.body.user.id };
}

/** Bank-only practice: seed the bank for the request (as the admin generator would), then start the set. */
async function startPractice(body, token) {
  await seedForRequest(db, body);
  const r = await call('POST', '/questions/generate', body, token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}
const allAnswers = (session, pick = 0) => Object.fromEntries(session.questions.map((q) => [q.id, pick]));

async function publishText(type, nodeId, lang, { status = 'published', title = `${type} ${nodeId} ${lang}` } = {}) {
  const now = new Date();
  await db.topicContent.insertOne({
    _id: contentId(type, nodeId, lang), type, nodeId, lang, status, title,
    markdown: `## ${title}\nBody.`, createdAt: now, updatedAt: now, publishedAt: status === 'published' ? now : null,
  });
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  const bank = new QuestionBank(db.questionBank, db.sessions);
  const content = new ContentGenerator({ db, bank, ai: {}, config: { concurrency: 1 }, log: { warn() {}, error() {} } });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: noAi,
    bank,
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 500 }),
    sectionGenerator: noAi,
    notesGenerator: noAi,
    questionReports: db.questionReports,
    revisionStore: new RevisionStore(db),
    revisionGenerator: noAi,
    adminDb: db,
    content,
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

/** First Maths chapter of the exam that has several sub-topics, and its first sub-topic. */
function pickTopic(examId) {
  const subject = getSyllabus(examId).subjects.find((s) => s.id === 'quant');
  const tree = syllabusFor(examId, subject.id);
  const chapter = tree.chapters(examId).find((c) => tree.leafIds(examId, c.nodeId).length > 1);
  const leaf = tree.leafIds(examId, chapter.nodeId)[0];
  return { subjectId: subject.id, subjectName: subject.name, chapterTopic: tree.practiceTopic(examId, chapter.nodeId).id, leaf };
}

// ── Published notes / revision (student) ─────────────────────────────────────

test('content: drafts are never served; coming_soon until published; sign-in required', async () => {
  const s = await register();
  await publishText('notes', 'quant.percentage', 'en', { status: 'draft' });
  const r = await call('GET', '/content/notes/rrb_ntpc/quant.percentage?lang=en', undefined, s.token);
  assert.equal(r.status, 404);
  assert.equal(r.body.code, 'coming_soon');
  assert.equal((await call('GET', '/content/revision/rrb_ntpc/quant.percentage', undefined, s.token)).body.code, 'coming_soon');
  assert.equal((await call('GET', '/content/notes/rrb_ntpc/quant.percentage')).status, 401);
  assert.equal((await call('GET', '/content/notes/rrb_ntpc/quant.percentage?lang=fr', undefined, s.token)).status, 400);

  await db.topicContent.updateOne({ _id: contentId('notes', 'quant.percentage', 'en') }, { $set: { status: 'published', publishedAt: new Date() } });
  const ok = await call('GET', '/content/notes/rrb_ntpc/quant.percentage?lang=en', undefined, s.token);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.notes.nodeId, 'quant.percentage');
  assert.equal(ok.body.notes.lang, 'en');
  assert.equal(ok.body.notes.fallbackLang, undefined);
  assert.match(ok.body.notes.markdown, /Body/);
});

test('content: language fallback — asked language first, else the other with fallbackLang', async () => {
  const s = await register();
  await publishText('revision', 'quant.profit_loss', 'hi');
  const en = await call('GET', '/content/revision/rrb_ntpc/quant.profit_loss?lang=en', undefined, s.token);
  assert.equal(en.status, 200);
  assert.equal(en.body.revision.lang, 'hi');
  assert.equal(en.body.revision.fallbackLang, 'hi');
  // Default language is English.
  assert.equal((await call('GET', '/content/revision/rrb_ntpc/quant.profit_loss', undefined, s.token)).body.revision.fallbackLang, 'hi');
  await publishText('revision', 'quant.profit_loss', 'en');
  const both = await call('GET', '/content/revision/rrb_ntpc/quant.profit_loss?lang=en', undefined, s.token);
  assert.equal(both.body.revision.lang, 'en');
  assert.equal(both.body.revision.fallbackLang, undefined);
  const hi = await call('GET', '/content/revision/rrb_ntpc/quant.profit_loss?lang=hi', undefined, s.token);
  assert.equal(hi.body.revision.lang, 'hi');
  // Notes and revision are separate: revision published ≠ notes published.
  assert.equal((await call('GET', '/content/notes/rrb_ntpc/quant.profit_loss', undefined, s.token)).body.code, 'coming_soon');
});

test('availability: leaves flagged from published content only; parents aggregate; lang filter; approved questions counted', async () => {
  const s = await register();
  const examId = 'ssc_cgl';
  // Availability uses the student exam-page ids: syllabus-tree leaves, chapters,
  // and the chapter's practice topic (revision / chapter test rows).
  const { subjectId, chapterTopic, leaf } = pickTopic(examId);
  const tree = syllabusFor(examId, subjectId);
  const chapter = tree.pathOf(leaf)[0].nodeId;
  const sibling = tree.leafIds(examId, chapter)[1];
  const otherChapter = tree.chapters(examId).find((c) => c.nodeId !== chapter).nodeId;
  await publishText('notes', leaf, 'hi');
  await publishText('revision', chapterTopic, 'en', { status: 'draft' });

  const av = await call('GET', `/content/availability?examId=${examId}&subjectId=${subjectId}`, undefined, s.token);
  assert.equal(av.status, 200, JSON.stringify(av.body));
  const nodes = av.body.nodes;
  assert.ok(nodes[leaf], 'leaf listed');
  assert.equal(nodes[leaf].notes, true);
  assert.equal(nodes[leaf].revision, false, 'drafts do not count');
  assert.equal(nodes[chapter].notes, true, 'chapter aggregates its leaves');
  assert.equal(nodes[chapterTopic].notes, true, 'practice topic row aggregates too');
  assert.equal(nodes[subjectId].notes, true, 'subject aggregates its chapters');
  assert.equal(nodes[chapterTopic].revision, false, 'draft revision does not count');
  assert.equal(nodes[sibling].notes, false, 'sibling leaf unaffected');
  assert.equal(nodes[otherChapter].notes, false);

  // Published chapter revision shows on the practice topic, the chapter and its leaves.
  await db.topicContent.updateOne({ _id: contentId('revision', chapterTopic, 'en') }, { $set: { status: 'published', publishedAt: new Date() } });
  const rv = (await call('GET', `/content/availability?examId=${examId}&subjectId=${subjectId}`, undefined, s.token)).body.nodes;
  assert.equal(rv[chapterTopic].revision, true);
  assert.equal(rv[chapter].revision, true);
  assert.equal(rv[otherChapter].revision, false);

  // Language filter: only Hindi notes exist.
  const en = await call('GET', `/content/availability?examId=${examId}&subjectId=${subjectId}&lang=en`, undefined, s.token);
  assert.equal(en.body.nodes[leaf].notes, false);
  assert.equal(en.body.nodes[chapter].notes, false);
  const hi = await call('GET', `/content/availability?examId=${examId}&subjectId=${subjectId}&lang=hi`, undefined, s.token);
  assert.equal(hi.body.nodes[leaf].notes, true);

  // Approved bank questions are counted (tagged like student node practice); pending ones are not.
  const before = av.body.nodes[subjectId].questions;
  const body = { examId, mode: 'topics', topicIds: [], selectedNodeIds: [leaf], subjectId, difficulty: 'medium', count: 6, language: 'en' };
  const n = await seedForRequest(db, body);
  assert.ok(n > 0);
  await db.questionBank.updateMany({ nodeId: leaf }, { $set: { status: 'pending' } });
  assert.equal((await call('GET', `/content/availability?examId=${examId}&subjectId=${subjectId}`, undefined, s.token)).body.nodes[subjectId].questions, before);
  await db.questionBank.updateMany({ nodeId: leaf }, { $set: { status: 'approved' } });
  const after = (await call('GET', `/content/availability?examId=${examId}&subjectId=${subjectId}`, undefined, s.token)).body.nodes;
  assert.equal(after[leaf].questions, n);
  assert.equal(after[sibling].questions, 0);
  assert.equal(after[chapter].questions, n, 'chapter sums its leaves');
  assert.equal(after[subjectId].questions, before + n, 'subject sums its chapters');

  assert.equal((await call('GET', '/content/availability?examId=nope', undefined, s.token)).status, 404);
  assert.equal((await call('GET', `/content/availability?examId=${examId}`)).status, 401);
});

// ── Bank-only practice ───────────────────────────────────────────────────────

test('practice: empty bank → 404 coming_soon; generator drafts are served only once approved', async () => {
  const s = await register('ibps_po');
  const { leaf, subjectId } = pickTopic('ibps_po');
  const body = { examId: 'ibps_po', mode: 'topics', topicIds: [], selectedNodeIds: [leaf], subjectId, difficulty: 'medium', count: 5, language: 'en' };
  const none = await call('POST', '/questions/generate', body, s.token);
  assert.equal(none.status, 404);
  assert.equal(none.body.code, 'coming_soon');

  await seedForRequest(db, body);
  await db.questionBank.updateMany({ nodeId: leaf }, { $set: { origin: 'content_generator', status: 'pending' } });
  assert.equal((await call('POST', '/questions/generate', body, s.token)).body.code, 'coming_soon');
  await db.questionBank.updateMany({ nodeId: leaf, origin: 'content_generator' }, { $set: { status: 'approved' } });
  const ok = await call('POST', '/questions/generate', body, s.token);
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.ok(ok.body.questions.length > 0);
});

// ── My Library: practice sets and attempts ───────────────────────────────────

test('library: each attempt of a bank set is listed in its history, owner only, without answers', async () => {
  const a = await register();
  const b = await register();
  const s = await startPractice({ examId: 'rrb_ntpc', topicIds: ['quant.percentage'], difficulty: 'easy', count: 3, language: 'en' }, a.token);
  assert.ok(s.setId);
  for (let i = 0; i < 2; i++) {
    const session = i === 0 ? s : (await call('POST', `/library/sets/${s.setId}/start`, {}, a.token)).body;
    const sub = await call('POST', `/practice/${session.sessionId}/submit`, { answers: allAnswers(session), timeTakenSeconds: 30 }, a.token);
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
  }
  const h = await call('GET', `/library/sets/${s.setId}/attempts`, undefined, a.token);
  assert.equal(h.status, 200);
  assert.equal(h.body.items.length, 2);
  assert.ok(h.body.items[0].resultId);
  assert.equal(h.body.items[0].answers, undefined, 'history carries no answers');
  assert.equal((await call('GET', `/library/sets/${s.setId}/attempts`, undefined, b.token)).status, 404);

  const set = await call('GET', `/library/sets/${s.setId}`, undefined, a.token);
  assert.equal(set.status, 200);
  const sum = (await call('GET', '/library/summary', undefined, a.token)).body;
  assert.ok(JSON.stringify(sum).includes('railway'), JSON.stringify(sum));
  assert.equal((await call('GET', `/library/sets/${s.setId}`, undefined, b.token)).status, 404);
});

// ── Saved Library items ──────────────────────────────────────────────────────

test('library saved: idempotent, practice refId resolves session → set id, kind filter, delete own only', async () => {
  const a = await register();
  const b = await register();
  const s = await startPractice({ examId: 'rrb_ntpc', topicIds: ['quant.percentage'], difficulty: 'easy', count: 3, language: 'en' }, a.token);

  const practice = { kind: 'practice', refId: s.sessionId, title: 'Percentage set', examId: 'rrb_ntpc' };
  const p1 = await call('POST', '/library/saved', practice, a.token);
  assert.equal(p1.status, 201);
  assert.equal(p1.body.item.refId, s.setId, 'stored by set id');
  // Saving again by session id or by set id: the same item.
  assert.equal((await call('POST', '/library/saved', practice, a.token)).body.item.id, p1.body.item.id);
  assert.equal((await call('POST', '/library/saved', { ...practice, refId: s.setId }, a.token)).body.item.id, p1.body.item.id);
  // Another student's session id is not resolved (stored as given).
  const bp = await call('POST', '/library/saved', practice, b.token);
  assert.equal(bp.body.item.refId, s.sessionId);

  const notes = await call('POST', '/library/saved', { kind: 'notes', refId: contentId('notes', 'quant.percentage', 'en'), title: 'Percentage', examId: 'rrb_ntpc', nodeId: 'quant.percentage' }, a.token);
  assert.equal(notes.body.item.nodeId, 'quant.percentage');
  assert.equal((await call('POST', '/library/saved', { kind: 'video', refId: 'x', title: 't', examId: 'rrb_ntpc' }, a.token)).status, 400);
  assert.equal((await call('POST', '/library/saved', practice)).status, 401);

  const all = (await call('GET', '/library/saved', undefined, a.token)).body.items;
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((i) => i.kind), ['notes', 'practice'], 'newest first');
  assert.deepEqual((await call('GET', '/library/saved?kind=practice', undefined, a.token)).body.items.map((i) => i.id), [p1.body.item.id]);
  assert.equal((await call('GET', '/library/saved?kind=test', undefined, a.token)).body.items.length, 0);
  assert.equal((await call('GET', '/library/saved', undefined, b.token)).body.items.length, 1);

  assert.equal((await call('DELETE', `/library/saved/${p1.body.item.id}`, undefined, b.token)).status, 404);
  assert.equal((await call('DELETE', `/library/saved/${p1.body.item.id}`, undefined, a.token)).status, 204);
  assert.equal((await call('DELETE', `/library/saved/${p1.body.item.id}`, undefined, a.token)).status, 404);
  assert.deepEqual((await call('GET', '/library/saved', undefined, a.token)).body.items.map((i) => i.kind), ['notes']);
});

// ── Revision progress (no generation needed) ─────────────────────────────────

test('revision progress: bookmark / revised per student; Library, summary and recent activity', async () => {
  const a = await register('ssc_cgl');
  const b = await register('ssc_cgl');
  const { chapterTopic } = pickTopic('ssc_cgl');
  const flags = await call('PUT', '/revision/progress', { examId: 'ssc_cgl', itemId: chapterTopic, language: 'en', bookmarked: true, revised: true }, a.token);
  assert.equal(flags.status, 200, JSON.stringify(flags.body));
  assert.equal(flags.body.revised, true);
  assert.equal(flags.body.bookmarked, true);

  const lib = await call('GET', '/revision/library?category=ssc', undefined, a.token);
  assert.equal(lib.body.total, 1);
  assert.equal((await call('GET', '/revision/library?category=railway', undefined, a.token)).body.total, 0);
  assert.equal((await call('GET', '/revision/library?category=ssc&bookmarked=true', undefined, a.token)).body.total, 1);
  assert.deepEqual((await call('GET', '/revision/library/summary', undefined, a.token)).body.categories, [{ category: 'ssc', count: 1 }]);
  assert.equal((await call('GET', '/revision/library?category=ssc', undefined, b.token)).body.total, 0);

  const un = await call('PUT', '/revision/progress', { examId: 'ssc_cgl', itemId: chapterTopic, language: 'en', bookmarked: false }, a.token);
  assert.equal(un.body.bookmarked, false);
  assert.equal(un.body.revised, true, 'unchanged flags kept');
  assert.equal((await call('GET', '/revision/library?category=ssc&bookmarked=true', undefined, a.token)).body.total, 0);

  const items = (await call('GET', '/me/recent-activity', undefined, a.token)).body.items;
  assert.equal(items[0].type, 'revision');
  assert.equal(items[0].link, `/revision/ssc_cgl/${chapterTopic}`);
  assert.deepEqual(items[0].status, { state: 'done', kind: 'revised' });

  assert.equal((await call('PUT', '/revision/progress', { examId: 'ssc_cgl', itemId: 'nope.nothing', revised: true }, a.token)).status >= 400, true);
  assert.equal((await call('PUT', '/revision/progress', { examId: 'ssc_cgl', itemId: chapterTopic, revised: true })).status, 401);
});

// ── Learning path progress ───────────────────────────────────────────────────

test('learning path: completion progress per student, restored on return', async () => {
  const a = await register('ibps_po');
  const b = await register('ibps_po');
  const path = '/learning-path/ibps_po';
  const first = (await call('GET', `${path}/reasoning`, undefined, a.token)).body.items;
  const [x, y] = [first[0].id, first[1].id];

  const r1 = await call('PUT', `${path}/items/${x}`, { completed: true }, a.token);
  assert.equal(r1.status, 200);
  assert.equal(r1.body.completed, 1);
  assert.equal(r1.body.items[0].status, 'completed');
  assert.equal(r1.body.currentId, y);
  assert.equal((await call('PUT', `${path}/items/${x}`, { completed: true }, a.token)).body.completed, 1, 'idempotent');

  const again = await call('GET', `${path}/reasoning`, undefined, a.token);
  assert.equal(again.body.completed, 1);
  assert.ok(again.body.items[0].completedAt);
  assert.equal((await call('GET', `${path}/reasoning`, undefined, b.token)).body.completed, 0);

  assert.equal((await call('PUT', `${path}/items/${x}`, { completed: false }, a.token)).body.completed, 0);
  assert.equal((await call('PUT', `${path}/items/quant.nope`, { completed: true }, a.token)).status, 404);
  assert.equal((await call('PUT', `${path}/items/${x}`, { completed: 'yes' }, a.token)).status, 400);
  assert.equal((await call('PUT', `${path}/items/${x}`, { completed: true })).status, 401);
  assert.equal((await call('GET', '/learning-path/ibps_po/nope', undefined, a.token)).status, 404);
});

// ── Old saved notes (generated before the change) stay readable ─────────────

test('saved notes: list per category, search, bookmark, personal note, summary/facets, delete, ownership', async () => {
  const a = await register();
  const b = await register();
  const store = new NotesStore(db);
  const exam = findExam('rrb_ntpc');
  const { note } = await store.create({
    userId: a.id, exam, subject: { id: 'quant', name: 'Mathematics' }, topic: { id: 'quant.percentage', name: 'Percentage' },
    language: 'en', level: 'standard', sections: [], content: { overview: 'About percentage.' }, model: 'old',
  });
  const id = note._id ?? note.id;

  const list = await call('GET', '/notes?category=railway', undefined, a.token);
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.items.map((n) => n.id), [id]);
  assert.equal(list.body.items[0].content, undefined, 'list omits content');
  assert.equal((await call('GET', '/notes?category=banking', undefined, a.token)).body.total, 0);
  assert.equal((await call('GET', '/notes', undefined, a.token)).status, 400, 'category required');
  assert.equal((await call('GET', `/notes/${id}`, undefined, a.token)).status, 200);

  const p = await call('PATCH', `/notes/${id}`, { bookmarked: true, personalNote: 'remember the shortcut' }, a.token);
  assert.equal(p.status, 200);
  assert.equal(p.body.bookmarked, true);
  assert.deepEqual((await call('GET', '/notes?category=railway&bookmarked=true', undefined, a.token)).body.items.map((n) => n.id), [id]);
  assert.deepEqual((await call('GET', '/notes?category=railway&q=shortcut', undefined, a.token)).body.items.map((n) => n.id), [id]);
  assert.deepEqual((await call('GET', '/notes?category=railway&hasPersonalNote=true', undefined, a.token)).body.items.map((n) => n.id), [id]);

  const sum = (await call('GET', '/notes/summary', undefined, a.token)).body;
  assert.equal(sum.categories.find((c) => c.category === 'railway').notes, 1);
  assert.deepEqual((await call('GET', '/notes/facets?category=railway', undefined, a.token)).body.exams.map((e) => e.id), ['rrb_ntpc']);
  assert.equal((await call('GET', '/notes/summary', undefined, b.token)).body.total, 0);

  assert.equal((await call('GET', `/notes/${id}`, undefined, b.token)).status, 404);
  assert.equal((await call('PATCH', `/notes/${id}`, { bookmarked: false }, b.token)).status, 404);
  assert.equal((await call('DELETE', `/notes/${id}`, undefined, b.token)).status, 404);
  assert.equal((await call('DELETE', `/notes/${id}`, undefined, a.token)).status, 204);
  assert.equal((await call('GET', `/notes/${id}`, undefined, a.token)).status, 404);
});

// ── Exam page + Home end to end ──────────────────────────────────────────────

let flowKey = 0;
for (const examId of ['rrb_ntpc', 'ssc_cgl', 'ibps_po']) {
  test(`${examId}: published notes → bank practice (unfinished, then submitted) show on the exam page and Home`, async () => {
    const exam = findExam(examId);
    const { token } = await register(examId);
    const { subjectId, subjectName, chapterTopic, leaf } = pickTopic(examId);

    // New student: no recent activity, no topic status.
    assert.deepEqual((await call('GET', '/me/recent-activity', undefined, token)).body.items, []);
    let st = (await call('GET', `/me/topic-status?examId=${examId}&subjectId=${subjectId}`, undefined, token)).body;
    assert.deepEqual(st.statuses, {});
    assert.equal(st.chapterOf[leaf], chapterTopic);

    // 1) Notes tab: the admin published this sub-topic's notes; the student opens them.
    if (!(await db.topicContent.findOne({ _id: contentId('notes', leaf, 'en') }))) await publishText('notes', leaf, 'en');
    const n = await call('GET', `/content/notes/${examId}/${leaf}?lang=en`, undefined, token);
    assert.equal(n.status, 200);

    // 2) Revise the chapter.
    assert.equal((await call('PUT', '/revision/progress', { examId, itemId: chapterTopic, language: 'en', revised: true }, token)).status, 200);

    // 3) Practice the same sub-topic from the bank; 3 of 5 answered, left unfinished.
    const set = await startPractice({
      examId, mode: 'topics', topicIds: [], selectedNodeIds: [leaf], subjectId, difficulty: 'medium', count: 5, language: 'en', requestKey: `flow-${examId}-${++flowKey}`.padEnd(16, '0'),
    }, token);
    const total = set.questions.length;
    const answers = Object.fromEntries(set.questions.slice(0, 3).map((q) => [q.id, 0]));
    assert.equal((await call('PUT', `/practice/sessions/${set.sessionId}/progress`, { answers, current: 3 }, token)).status, 204);

    st = (await call('GET', `/me/topic-status?examId=${examId}&subjectId=${subjectId}`, undefined, token)).body;
    assert.equal(st.statuses[chapterTopic].revision.revised, true);
    assert.equal(st.statuses[leaf]?.practice, undefined, 'an unfinished set is not an attempt yet');

    let items = (await call('GET', '/me/recent-activity', undefined, token)).body.items;
    assert.deepEqual(items.map((i) => i.type), ['practice', 'revision']);
    const [p, r] = items;
    for (const i of items) {
      assert.equal(i.examName, exam.name);
      assert.equal(i.subjectName, subjectName);
    }
    assert.deepEqual(p.status, { state: 'in_progress', kind: 'stopped', answered: 3, total });
    assert.equal(p.link, `/practice/${examId}/${leaf}?scope=node&subject=${subjectId}&resume=${set.sessionId}`);
    assert.equal(r.link, `/revision/${examId}/${chapterTopic}`);
    const resumed = (await call('GET', `/practice/sessions/${set.sessionId}`, undefined, token)).body;
    assert.equal(Object.keys(resumed.progress.answers).length, 3);

    // Submit: the topic shows one attempt; Home shows the finished set first.
    const sub = await call('POST', `/practice/${set.sessionId}/submit`, { answers: allAnswers(set), timeTakenSeconds: 60 }, token);
    assert.equal(sub.status, 200, JSON.stringify(sub.body));
    st = (await call('GET', `/me/topic-status?examId=${examId}&subjectId=${subjectId}`, undefined, token)).body;
    assert.equal(st.statuses[leaf].practice.attempts, 1);
    assert.equal(st.statuses[leaf].practice.bestTotal, total);
    items = (await call('GET', '/me/recent-activity', undefined, token)).body.items;
    assert.equal(items[0].type, 'practice');
    assert.equal(items[0].status.state, 'done');
  });
}
