// Exam page + Home "Recent activity" — the learning flow end to end over the
// real routes (fake AI instead of Gemini), for RRB NTPC, SSC CGL and IBPS PO:
// read a sub-topic's notes → revise its chapter → start practice and leave it
// unfinished → the exam page status and Home recent activity show it all,
// with links back to the same place. Real local MongoDB, own database.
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
import { findExam, getSyllabus } from '../src/services/examService.js';
import { syllabusFor } from '../src/data/syllabusTrees/index.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_exam_home_flow';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: true },
    pro: {}, trialDays: 7, offers: [],
  },
};
const unused = { generate: async () => { throw new Error('unused'); } };

/** Stands in for Gemini: valid questions for the asked topics. */
class FakeAi {
  #seq = 0;
  async generate({ topics, difficulty, count }) {
    return {
      model: 'fake',
      isPreview: false,
      questions: Array.from({ length: count }, (_, i) => {
        const n = this.#seq++;
        const t = topics[i % topics.length];
        return {
          id: `fake_${n}`, topicId: t.id, nodeId: t.concepts?.[i % (t.concepts.length || 1)]?.nodeId, difficulty,
          question: `Flow question number ${n}?`, options: [`${n}a`, `${n}b`, `${n}c`, `${n}d`], correctIndex: n % 4, explanation: 'Because.', steps: [],
        };
      }),
    };
  }
}
const fakeNotes = {
  async generate({ topic }) {
    return { model: 'fake-notes', content: { overview: `About ${topic.name}.`, explanation: [{ heading: 'Idea', body: 'Body text.' }], mcqs: [], nextTopics: [] } };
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

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: new FakeAi(),
    bank: new QuestionBank(db.questionBank, db.sessions),
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 500 }),
    sectionGenerator: unused,
    notesGenerator: fakeNotes,
    questionReports: db.questionReports,
    revisionStore: new RevisionStore(db),
    revisionGenerator: unused,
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

/** First chapter of the exam's Maths subject that has sub-topics, and its first final sub-topic. */
function pickTopic(examId) {
  const subject = getSyllabus(examId).subjects.find((s) => s.id === 'quant');
  const tree = syllabusFor(examId, subject.id);
  const chapter = tree.chapters(examId).find((c) => tree.leafIds(examId, c.nodeId).length > 1);
  const leaf = tree.leafIds(examId, chapter.nodeId)[0];
  return { subjectId: subject.id, subjectName: subject.name, chapterNode: chapter.nodeId, chapterTopic: tree.practiceTopic(examId, chapter.nodeId).id, leaf };
}

let mobile = 9200000000;
for (const examId of ['rrb_ntpc', 'ssc_cgl', 'ibps_po']) {
  test(`${examId}: notes → revision → unfinished practice show on the exam page and on Home`, async () => {
    const exam = findExam(examId);
    const reg = await call('POST', '/auth/register', { name: 'Flow Student', mobile: String(++mobile), password: 'password123', targetExamId: examId });
    assert.equal(reg.status, 201);
    const { token } = reg.body;
    const { subjectId, subjectName, chapterNode, chapterTopic, leaf } = pickTopic(examId);

    // New student: Home section hidden (no items), exam page without any status.
    assert.deepEqual((await call('GET', '/me/recent-activity', undefined, token)).body.items, []);
    let st = (await call('GET', `/me/topic-status?examId=${examId}&subjectId=${subjectId}`, undefined, token)).body;
    assert.deepEqual(st.statuses, {});
    assert.equal(st.chapterOf[leaf], chapterTopic, 'the leaf maps to the chapter the revision / test tabs use');

    // 1) Notes tab → "Read notes" on the sub-topic: generated once, saved, opened.
    const note = await call('POST', '/notes/generate', { examId, nodeId: leaf, language: 'en', sections: ['explanation'] }, token);
    assert.equal(note.status, 201, JSON.stringify(note.body));
    assert.equal((await call('GET', `/notes/${note.body.id}`, undefined, token)).status, 200);

    // 2) "Now revise this" → the chapter's Quick Revision, opened and marked revised.
    const rev = await call('PUT', '/revision/progress', { examId, itemId: chapterTopic, language: 'en', revised: true }, token);
    assert.equal(rev.status, 200, JSON.stringify(rev.body));

    // 3) "Now practise this" → a set for the same sub-topic, 6 of 10 answered, left unfinished.
    const set = await call('POST', '/questions/generate', {
      examId, mode: 'topics', topicIds: [], selectedNodeIds: [leaf], subjectId, difficulty: 'medium', count: 10, source: 'ai', language: 'en', requestKey: `flow-${examId}-0001`,
    }, token);
    assert.equal(set.status, 201, JSON.stringify(set.body));
    const answers = Object.fromEntries(set.body.questions.slice(0, 6).map((q) => [q.id, 0]));
    assert.equal((await call('PUT', `/practice/sessions/${set.body.sessionId}/progress`, { answers, current: 6 }, token)).status, 204);

    // Back on the exam page: the same topic shows notes read and the chapter revised.
    st = (await call('GET', `/me/topic-status?examId=${examId}&subjectId=${subjectId}`, undefined, token)).body;
    assert.equal(st.statuses[leaf].notes.read, true);
    assert.equal(st.statuses[chapterTopic].revision.revised, true);
    assert.equal(st.statuses[leaf].practice, undefined, 'an unfinished set is not a practice attempt yet');

    // Home → Recent activity: unfinished practice (resume link), revision, notes — newest first.
    const items = (await call('GET', '/me/recent-activity', undefined, token)).body.items;
    assert.deepEqual(items.map((i) => i.type), ['practice', 'revision', 'notes']);
    const [p, r, n] = items;
    for (const i of items) {
      assert.equal(i.examName, exam.name);
      assert.equal(i.subjectName, subjectName);
    }
    assert.deepEqual(p.status, { state: 'in_progress', kind: 'stopped', answered: 6, total: 10 });
    assert.equal(p.link, `/practice/${examId}/${leaf}?scope=node&subject=${subjectId}&resume=${set.body.sessionId}`);
    assert.equal(r.link, `/revision/${examId}/${chapterTopic}`);
    assert.deepEqual(r.status, { state: 'done', kind: 'revised' });
    assert.equal(n.link, `/notes/view/${note.body.id}`);

    // The resume link restores the 6 answers.
    const resumed = (await call('GET', `/practice/sessions/${set.body.sessionId}`, undefined, token)).body;
    assert.equal(Object.keys(resumed.progress.answers).length, 6);

    // Finishing the set: the exam page shows "1× · best x/10" on the topic.
    await call('POST', `/practice/${set.body.sessionId}/submit`, { answers, timeTakenSeconds: 120 }, token);
    st = (await call('GET', `/me/topic-status?examId=${examId}&subjectId=${subjectId}`, undefined, token)).body;
    assert.equal(st.statuses[leaf].practice.attempts, 1);
    assert.equal(st.statuses[leaf].practice.bestTotal, 10);
    assert.ok(chapterNode);
  });
}
