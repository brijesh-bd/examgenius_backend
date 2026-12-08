// Language rules everywhere questions are shown: one language per test
// (language subjects excepted), on-demand translation with skip-on-failure,
// English Language section, Hindi names, the background translation job and
// the audit checks (same correctIndex, 4 options in both languages).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { BankPools, poolDefaults } from '../src/services/bankPools.js';
import { QuestionHistory } from '../src/services/learnPractice.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { getSyllabus } from '../src/services/examService.js';
import { languagePolicy } from '../src/services/bilingualGeneration.js';
import { translationIssues } from '../src/services/questionTranslator.js';
import { auditBank, recordLanguageIssues, testLanguageIssues } from '../src/services/languageAudit.js';
import { TopicNameStore } from '../src/services/topicNames.js';
import { startTranslationWorker } from '../src/services/translationWorker.js';
import { setTopicNamesHi } from '../src/services/localNames.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_language_rules';
const bankCfg = { languageModes: { english: 'english_only', hindi: 'hindi_only' }, pool: { defaultCapacity: 600, subjectCapacity: { quant: 2000 }, distribution: { easy: 0.3, medium: 0.4, hard: 0.3 } } };
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  bank: bankCfg,
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 40, maxSaved: 1000, customCount: true, mocksPerDay: null },
    pro: { questionsPerDay: 3000, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true, mocksPerDay: null },
    trialDays: 7,
    offers: [],
  },
};
const cgl = getSyllabus('ssc_cgl');
const quant = cgl.subjects.find((s) => s.id === 'quant');
const english = cgl.subjects.find((s) => s.id === 'english');

/** Translator double: fails questions containing "NOTR"; counts calls. */
const tr = {
  model: 'fake-tr',
  calls: [],
  async translate({ questions, from, to, mode = 'full' }) {
    this.calls.push({ n: questions.length, from, to, mode });
    return questions.map((q) => {
      if (String(q.question).includes('NOTR')) return { error: 'option_1_numbers_differ' };
      return {
        block: {
          // Real Hindi text with the same numbers (what the checks require).
          question: mode === 'explanation' ? q.question : `हिंदी प्रश्न: संख्या ${(String(q.question).match(/\d+/g) ?? []).join(' और ')} का मान ज्ञात कीजिए?`,
          options: [...q.options],
          explanation: `हिंदी व्याख्या: ${q.explanation}`,
          steps: q.steps ?? [], concept: null, tip: null, wrongReasons: null,
        },
      };
    });
  },
};

let db, server, base, bank, topicNames, adminToken;
let seq = 0;
const q = (topicId, extra = {}) => {
  const n = seq++;
  return {
    topicId, difficulty: 'easy', validation: { status: 'passed' },
    question: `Rule question ${n}: what is ${n} times 2?`,
    options: [2 * n, 2 * n + 1, 2 * n + 2, 2 * n + 3].map(String), correctIndex: 0,
    explanation: `${n} × 2 = ${2 * n}`, steps: [], ...extra,
  };
};
async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
let mobile = 9876700000;
async function register() {
  const r = await call('POST', '/auth/register', { name: 'Rules', mobile: String(mobile++), password: 'password123', targetExamId: 'ssc_cgl' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.token;
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions, { translator: tr, onDemand: { maxQuestions: 15, maxMs: 20000 } });
  topicNames = new TopicNameStore(db.db.collection('topic_names'));
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: { generate: async () => { throw new Error('no AI in these tests'); } },
    bank,
    pools: new BankPools({ poolConfig: db.poolConfig, bank: db.questionBank, defaults: poolDefaults(bankCfg.pool) }),
    questionHistory: new QuestionHistory(db.userQuestionHistory),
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
    topicNames,
    translationStatus: async () => ({ pool: {}, worker: null }),
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  adminToken = await register();
  await db.users.updateOne({}, { $set: { role: 'admin' } });
});

after(async () => {
  setTopicNamesHi([]);
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

// ── Translation checks (Maths / Reasoning) ───────────────────────────────────
test('Maths / Reasoning translation keeps numbers, symbols, letter series and the answer', () => {
  const series = { subjectId: 'reasoning', topicId: 'r', question: 'Find the missing term: ACE, BDF, CEG, ?', options: ['DFH', 'DGH', 'EFH', 'DFI'], correctIndex: 0, explanation: 'Each letter moves +1.', steps: [] };
  const ok = { question: 'लुप्त पद ज्ञात कीजिए: ACE, BDF, CEG, ?', options: ['DFH', 'DGH', 'EFH', 'DFI'], explanation: 'प्रत्येक अक्षर +1 आगे बढ़ता है।' };
  assert.deepEqual(translationIssues(series, ok, { from: 'en', to: 'hi' }), []);
  assert.ok(translationIssues(series, { ...ok, options: ['डीएफएच', 'DGH', 'EFH', 'DFI'] }, { from: 'en', to: 'hi' }).includes('letter_groups_differ'));
  const sum = { subjectId: 'quant', topicId: 'q', question: 'Find √144 + 3 × 2.', options: ['18', '30', '15', '20'], correctIndex: 0, explanation: '12 + 6 = 18', steps: [] };
  assert.deepEqual(translationIssues(sum, { question: '√144 + 3 × 2 का मान ज्ञात कीजिए।', options: sum.options, explanation: '12 + 6 = 18' }, { from: 'en', to: 'hi' }), []);
  assert.ok(translationIssues(sum, { question: '144 का वर्गमूल + 3 x 2 ज्ञात कीजिए।', options: sum.options, explanation: '12 + 6 = 18' }, { from: 'en', to: 'hi' }).includes('symbols_differ'));
  // English Language: only the explanation is checked (question / options are copied).
  assert.deepEqual(translationIssues({ question: 'Choose the synonym of BRAVE.', options: ['Bold', 'Weak', 'Slow', 'Shy'], steps: [] }, { explanation: 'BRAVE का अर्थ साहसी है।' }, { from: 'en', to: 'hi', mode: 'explanation' }), []);
});

test('audit: en and hi have the same correctIndex and 4 options each; English section text unchanged', () => {
  const good = { correctIndex: 1, sourceLang: 'en', subjectId: 'quant', topicId: 'q', en: { question: 'What is 2 + 2?', options: ['3', '4', '5', '6'], explanation: '2 + 2 = 4' }, hi: { question: '2 + 2 कितना है?', options: ['3', '4', '5', '6'], explanation: '2 + 2 = 4' } };
  assert.deepEqual(recordLanguageIssues(good), []);
  assert.ok(recordLanguageIssues({ ...good, hi: { ...good.hi, options: ['3', '4', '5'] } }).includes('hi_options_not_4'));
  assert.ok(recordLanguageIssues({ ...good, correctIndex: 4 }).includes('bad_correct_index'));
  const eng = { correctIndex: 0, fixedLang: 'en', en: { question: 'Pick the synonym of BRAVE.', options: ['Bold', 'Weak', 'Slow', 'Shy'] }, hi: { question: 'BRAVE का पर्यायवाची चुनिए।', options: ['Bold', 'Weak', 'Slow', 'Shy'] } };
  assert.ok(recordLanguageIssues(eng).includes('english_section_text_changed'));
});

// ── On-demand translation while serving ──────────────────────────────────────
test('Hindi practice: missing Hindi is translated, saved and served; failures are skipped and replaced', async () => {
  const topic = quant.topics[0].id;
  // English-only pool (translation pending); two of them cannot be translated.
  const qs = Array.from({ length: 8 }, (_, i) => q(topic, i < 2 ? { question: `Rule question NOTR ${i}: what is ${i} times 2?` } : {}));
  await bank.add(qs, { examId: 'ssc_cgl', language: 'en', subjectOf: () => 'quant' });
  const token = await register();
  tr.calls.length = 0;
  const r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic], difficulty: 'easy', count: 5, source: 'bank', lang: 'hi' }, token);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.questions.length, 5);
  assert.ok(r.body.questions.every((x) => x.lang === 'hi' && /हिंदी प्रश्न/.test(x.question)), 'never an English question in a Hindi test');
  assert.ok(tr.calls.length >= 1);
  // Saved to the bank: the next student needs no translation.
  assert.ok(await db.questionBank.countDocuments({ topicId: topic, 'hi.question': { $exists: true } }) >= 5);
  const failed = await db.questionBank.find({ topicId: topic, 'en.question': /NOTR/ }).toArray();
  assert.ok(failed.every((d) => !d.hi && d.translation.attempts >= 1), 'failed translations are not stored');
  assert.deepEqual(testLanguageIssues((await db.sessions.findOne({ _id: r.body.sessionId })).questions, 'hi'), []);
});

test('on-demand translation stops at the per-request budget (15 questions)', async () => {
  const topic = quant.topics[1].id;
  await bank.add(Array.from({ length: 40 }, () => q(topic)), { examId: 'ssc_cgl', language: 'en', subjectOf: () => 'quant' });
  tr.calls.length = 0;
  const b = bank.budget();
  const picked = await bank.pick({ topicIds: [topic], difficulty: 'easy', language: 'hi', count: 30, budget: b });
  const translated = tr.calls.reduce((a, c) => a + c.n, 0);
  assert.ok(translated <= 15, `translated ${translated}`);
  assert.ok(picked.length <= 15 && picked.every((x) => x.lang === 'hi'));
  assert.equal(b.left, 0);
});

// ── Mock tests ───────────────────────────────────────────────────────────────
test('Hindi mock: every question in Hindi except the English section (English text, Hindi explanation)', async () => {
  const qTopic = quant.topics[2].id;
  const eTopic = english.topics[0].id;
  const translateNow = async (subjectId, items) => {
    const stored = await bank.add(items, { examId: 'ssc_cgl', language: 'en', subjectOf: () => subjectId });
    const docs = await db.questionBank.find({ _id: { $in: stored.map((x) => x.bankId) } }).toArray();
    await bank.translateDocs(docs, 'hi');
  };
  await translateNow('quant', Array.from({ length: 6 }, () => q(qTopic)));
  await translateNow('english', Array.from({ length: 6 }, (_, i) => q(eTopic, { question: `Choose the word closest in meaning to WORD${i}.`, options: ['Alpha', 'Beta', 'Gamma', 'Delta'].map((o) => `${o}${i}`), explanation: `WORD${i} means Alpha${i}.` })));
  await db.questionBank.updateMany({}, { $set: { status: 'approved' } });
  const engDoc = await db.questionBank.findOne({ topicId: eTopic });
  assert.equal(engDoc.fixedLang, 'en', 'English Language follows its languageMode when stored');
  assert.equal(engDoc.hi.question, engDoc.en.question);

  const token = await register();
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'custom', topicIds: [qTopic, eTopic], count: 10, language: 'hi', difficulty: 'easy' }, token);
  assert.equal(st.status, 201, JSON.stringify(st.body));
  assert.equal(st.body.lang, 'hi');
  const qsHi = st.body.questions;
  assert.ok(qsHi.some((x) => x.subjectId === 'english') && qsHi.some((x) => x.subjectId === 'quant'));
  for (const x of qsHi) {
    if (x.subjectId === 'english') {
      assert.equal(x.fixedLang, 'en');
      assert.ok(!/[ऀ-ॿ]/.test(x.question), 'English section question in English');
    } else {
      assert.match(x.question, /[ऀ-ॿ]/, 'no English question outside the English section');
    }
  }
  // Section / subject names in Hindi.
  assert.ok(st.body.mock.sections.find((s) => s.subjectId === 'quant').name === 'गणित');
  assert.ok(st.body.mock.sections.find((s) => s.subjectId === 'english').name === 'अंग्रेज़ी भाषा');
  const session = await db.sessions.findOne({ _id: st.body.sessionId });
  assert.deepEqual(testLanguageIssues(session.questions, 'hi'), []);

  // Result in Hindi: the English section keeps English questions, explanation in Hindi.
  const answers = Object.fromEntries(session.questions.map((x) => [x.id, x.correctIndex]));
  const sub = await call('POST', `/practice/${st.body.sessionId}/submit`, { answers, timeTakenSeconds: 60 }, token);
  assert.equal(sub.status, 200, JSON.stringify(sub.body));
  const res = await call('GET', `/practice/results/${sub.body.resultId}`, undefined, token);
  assert.equal(res.body.lang, 'hi');
  const engReview = res.body.reviews.find((v) => v.subjectId === 'english');
  assert.ok(!/[ऀ-ॿ]/.test(engReview.question));
  assert.match(engReview.explanation, /हिंदी व्याख्या/);
  assert.equal(engReview.subjectName, 'अंग्रेज़ी भाषा');
});

test('a Hindi mock is never mixed: a question without Hindi is not used', async () => {
  const topic = quant.topics[3].id;
  // Approved English-only questions that can never be translated.
  await bank.add(Array.from({ length: 6 }, (_, i) => q(topic, { question: `Rule question NOTR mock ${i}: what is ${i} times 2?` })), { examId: 'ssc_cgl', language: 'en', subjectOf: () => 'quant' });
  await db.questionBank.updateMany({ topicId: topic }, { $set: { status: 'approved' } });
  const token = await register();
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: [topic], count: 5, language: 'hi', difficulty: 'easy' }, token);
  assert.equal(st.status, 409, JSON.stringify(st.body));
  assert.equal(st.body.code, 'MOCK_INSUFFICIENT', 'not enough Hindi questions → refused, never English ones');
  const en = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'chapter', topicIds: [topic], count: 5, language: 'en', difficulty: 'easy' }, token);
  assert.equal(en.status, 201, JSON.stringify(en.body));
  assert.deepEqual(testLanguageIssues((await db.sessions.findOne({ _id: en.body.sessionId })).questions, 'en'), []);
});

// ── Names, audit, background job ─────────────────────────────────────────────
test('Hindi topic names: AI drafts need review; admins edit them; Hindi tests show them', async () => {
  const topic = quant.topics[0];
  await topicNames.saveAi([{ id: topic.id, en: topic.name, subjectId: 'quant', hi: 'मसौदा नाम' }], 'fake');
  let list = await call('GET', '/admin/topic-names?status=needs_review', undefined, adminToken);
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.ok(list.body.items.some((x) => x.topicId === topic.id && x.hi === 'मसौदा नाम'));
  const bad = await call('PUT', `/admin/topic-names/${encodeURIComponent(topic.id)}`, { hi: 'Not Hindi' }, adminToken);
  assert.equal(bad.status, 400);
  const ok = await call('PUT', `/admin/topic-names/${encodeURIComponent(topic.id)}`, { hi: 'संख्या पद्धति' }, adminToken);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.status, 'approved');
  // AI never overwrites an approved name.
  await topicNames.saveAi([{ id: topic.id, en: topic.name, subjectId: 'quant', hi: 'दूसरा मसौदा' }], 'fake');
  list = await call('GET', '/admin/topic-names?status=approved', undefined, adminToken);
  assert.equal(list.body.items.find((x) => x.topicId === topic.id).hi, 'संख्या पद्धति');
  const student = await register();
  assert.equal((await call('GET', '/admin/topic-names', undefined, student)).status, 403);
  // A Hindi test shows the Hindi topic name.
  const r = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic.id], difficulty: 'easy', count: 3, source: 'bank', lang: 'hi' }, student);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.ok(r.body.questions.every((x) => x.topicName === 'संख्या पद्धति'), JSON.stringify(r.body.questions.map((x) => [x.topicId, x.topicName, x.lang])));
  assert.deepEqual(r.body.topics, ['संख्या पद्धति']);
});

test('background job: translates pending questions run by run; pauses after an AI outage', async () => {
  const topic = quant.topics[4].id;
  await bank.add(Array.from({ length: 12 }, () => q(topic)), { examId: 'ssc_cgl', language: 'en', subjectOf: () => 'quant' });
  const before = await db.questionBank.countDocuments({ topicId: topic, 'translation.status': 'pending' });
  assert.equal(before, 12);
  // Only this topic is pending (earlier tests left untranslatable ones behind).
  await db.questionBank.updateMany({ topicId: { $ne: topic }, 'translation.status': 'pending' }, { $set: { 'translation.status': 'failed' } });
  const log = { info() {}, error() {} };
  const w = startTranslationWorker({ db, translator: tr, fixedLangOf: languagePolicy(bankCfg), cfg: { perRun: 5, intervalSeconds: 3600, backoffSeconds: 600 }, log });
  try {
    await w.tick();
    assert.equal(await db.questionBank.countDocuments({ topicId: topic, 'translation.status': 'pending' }), 12 - 5, 'at most perRun per run (rate limit)');
    await w.tick();
    await w.tick();
    assert.equal(await db.questionBank.countDocuments({ topicId: topic, 'translation.status': 'pending' }), 0, 'resumes until done');
    assert.equal(w.state.totals.hi >= 12, true);
    const saved = await db.db.collection('translation_runs').findOne({ _id: 'worker' });
    assert.ok(saved.runs >= 3, 'progress recorded');
  } finally {
    w.stop();
  }
  // Outage: the job pauses and marks nothing as failed.
  await bank.add(Array.from({ length: 3 }, () => q(topic)), { examId: 'ssc_cgl', language: 'en', subjectOf: () => 'quant' });
  const down = { model: 'down', async translate() { throw new Error('AI quota exhausted'); } };
  const w2 = startTranslationWorker({ db, translator: down, fixedLangOf: languagePolicy(bankCfg), cfg: { perRun: 5, intervalSeconds: 3600, backoffSeconds: 600 }, log });
  try {
    await w2.tick();
    assert.ok(w2.state.pausedUntil > new Date());
    assert.match(w2.state.lastError, /quota/);
    assert.equal(await db.questionBank.countDocuments({ topicId: topic, 'translation.status': 'failed' }), 0);
  } finally {
    w2.stop();
  }
});

test('audit of the whole bank finds no inconsistent record', async () => {
  const r = await auditBank(db);
  assert.ok(r.checked > 0 && r.bilingual > 0);
  assert.deepEqual(r.problems, []);
});
