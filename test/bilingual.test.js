// Step 2 of bilingual questions: English-first generation + Hindi translation,
// validation of translations, language subjects, `lang` in the API, fixed
// pool per topic (no AI once full), seen-when-served, "practice again"
// (wrong first, then oldest), near-duplicates, and the translation backfill.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank, isNearDuplicate } from '../src/services/questionBank.js';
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
import { createBilingualGenerator, languagePolicy } from '../src/services/bilingualGeneration.js';
import { GeminiQuestionTranslator, translationIssues } from '../src/services/questionTranslator.js';
import { translatePending } from '../src/services/translationBackfill.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_bilingual_api';
const bankCfg = { languageOnlySubjects: { english: 'en', hindi: 'hi' }, pool: { defaultCapacity: 600, subjectCapacity: { quant: 2000 }, distribution: { easy: 0.3, medium: 0.4, hard: 0.3 } } };
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  bank: bankCfg,
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 3000, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

const cgl = getSyllabus('ssc_cgl');
const quant = cgl.subjects.find((s) => s.id === 'quant');
const english = cgl.subjects.find((s) => s.id === 'english');
const rrbHindi = getSyllabus('ibps_rrb_po').subjects.find((s) => s.id === 'hindi');

// ── Fakes ────────────────────────────────────────────────────────────────────
let seq = 100;
const gen = {
  calls: [],
  async generate(req) {
    this.calls.push({ language: req.language, count: req.count, topics: req.topics.map((t) => t.id) });
    return {
      isPreview: false,
      model: 'fake-gen',
      questions: Array.from({ length: req.count }, (_, i) => {
        const n = seq++;
        const topicId = req.topics[i % req.topics.length].id;
        const hi = req.language === 'hi';
        return {
          id: `g${n}`, topicId, difficulty: req.difficulty, validation: { status: 'passed' },
          question: hi ? `प्रश्न ${n}: शब्द का सही रूप चुनिए?` : `Question ${n}: what is ${n} plus 1?${n % 7 === 0 ? ' FAILTR' : ''}`,
          options: [n + 1, n + 2, n + 3, n + 4].map(String), correctIndex: 0,
          explanation: hi ? `उत्तर ${n + 1} है।` : `${n} + 1 = ${n + 1}`,
          steps: [], wrongReasons: null,
        };
      }),
    };
  },
};
const tr = {
  calls: [],
  model: 'fake-tr',
  async translate({ questions, from, to }) {
    this.calls.push({ from, to, n: questions.length, mode: arguments[0].mode ?? 'full' });
    return questions.map((q) => (q.question.includes('FAILTR')
      ? { error: 'option_1_numbers_differ' }
      : { block: { question: `हिंदी अनुवाद: ${q.question.replace('what is', 'क्या है')}`, options: q.options.map((o) => `${o}`), explanation: `व्याख्या: ${q.explanation}`, steps: [], concept: null, tip: null, wrongReasons: null } }));
  },
};

let db, server, base, bank, pools, history;
async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
let mobileSeq = 9876600000;
async function register(targetExamId = 'ssc_cgl') {
  const r = await call('POST', '/auth/register', { name: 'Bilingual', mobile: String(mobileSeq++), password: 'password123', targetExamId });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.token;
}
const generate = (token, body) => call('POST', '/questions/generate', { examId: 'ssc_cgl', difficulty: 'easy', count: 5, source: 'ai', ...body }, token);

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  pools = new BankPools({ poolConfig: db.poolConfig, bank: db.questionBank, defaults: poolDefaults(bankCfg.pool) });
  history = new QuestionHistory(db.userQuestionHistory);
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: createBilingualGenerator({ generator: gen, translator: tr, fixedLangOf: languagePolicy(bankCfg), log: { warn() {} } }),
    bank,
    pools,
    questionHistory: history,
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

// ── Translation checks ───────────────────────────────────────────────────────
const src = { topicId: 'quant.x', question: 'A train covers 120 km in 2 hours. Find its speed.', options: ['50 km/h', '60 km/h', '70 km/h', '80 km/h'], correctIndex: 1, explanation: '120 / 2 = 60 km/h', steps: [], wrongReasons: null };
const hiOk = { question: 'एक रेलगाड़ी 2 घंटे में 120 km की दूरी तय करती है। इसकी चाल ज्ञात कीजिए।', options: ['50 km/h', '60 km/h', '70 km/h', '80 km/h'], explanation: '120 / 2 = 60 km/h' };

test('translation checks: 4 options, options map 1:1 by their numbers, script, Hindi→English answer check', () => {
  assert.deepEqual(translationIssues(src, hiOk, { from: 'en', to: 'hi' }), []);
  assert.ok(translationIssues(src, { ...hiOk, options: hiOk.options.slice(0, 3) }, { from: 'en', to: 'hi' }).includes('options_not_4'));
  // Options swapped: the answer would silently change → rejected.
  const swapped = { ...hiOk, options: ['60 km/h', '50 km/h', '70 km/h', '80 km/h'] };
  assert.ok(translationIssues(src, swapped, { from: 'en', to: 'hi' }).includes('option_1_numbers_differ'));
  assert.ok(translationIssues(src, { ...hiOk, question: 'A train covers 120 km in 2 hours.' }, { from: 'en', to: 'hi' }).includes('not_hindi'));
  assert.ok(translationIssues(src, { ...hiOk, question: 'एक रेलगाड़ी 3 घंटे में 120 km' }, { from: 'en', to: 'hi' }).includes('question_numbers_differ'));
  // Hindi-only record → English: same correctIndex must still be the right answer.
  const hiSrc = { ...hiOk, topicId: 'quant.x', correctIndex: 1, steps: [], wrongReasons: null };
  assert.deepEqual(translationIssues(hiSrc, { question: src.question, options: src.options, explanation: src.explanation }, { from: 'hi', to: 'en' }), []);
  const wrongKey = translationIssues({ ...hiSrc, correctIndex: 2, options: hiOk.options }, { question: src.question, options: src.options, explanation: src.explanation }, { from: 'hi', to: 'en' });
  assert.ok(wrongKey.some((i) => i.startsWith('answer_check')), JSON.stringify(wrongKey));
});

test('Gemini translator: valid JSON per item; only failed items are sent again', async () => {
  const sent = [];
  let n = 0;
  const reply = (items) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ items }) }] } }] }) });
  const fetchImpl = async (_url, init) => {
    const prompt = JSON.parse(init.body).contents[0].parts[0].text;
    sent.push(prompt);
    n++;
    // 1st call: item 1 comes back with 3 options; 2nd call: fixed.
    if (n === 1) return reply([{ ref: 0, ...hiOk }, { ref: 1, ...hiOk, options: hiOk.options.slice(0, 3) }]);
    return reply([{ ref: 0, ...hiOk }]);
  };
  const t = new GeminiQuestionTranslator({ geminiApiKey: 'k', geminiModels: ['m1'], timeoutMs: 1000 }, { fetchImpl, log: { warn() {} }, retries: 2 });
  const out = await t.translate({ questions: [src, src], from: 'en', to: 'hi' });
  assert.equal(n, 2);
  assert.ok(sent[0].includes('SSC / IBPS / SBI / RRB'), 'exam-paper terminology prompt');
  assert.ok(out.every((r) => r.block?.options.length === 4));
  assert.match(sent[1], /Translate these 1 question/);
});

// ── Generation and the API ───────────────────────────────────────────────────
test('near-duplicates in the same topic are not saved', async () => {
  const topic = quant.topics[3].id;
  const a = { topicId: topic, difficulty: 'easy', validation: { status: 'passed' }, question: 'If 20% of a number is 40, find the number.', options: ['100', '200', '300', '400'], correctIndex: 1, explanation: '40 / 0.2 = 200' };
  const stored = await bank.add([a, { ...a, question: 'If 20 % of a number is 40 , find the number ?', options: ['200', '100', '400', '300'] }, { ...a, question: 'If 30% of a number is 60, find the number.' }], { examId: 'ssc_cgl', language: 'en' });
  assert.equal(stored.length, 2, 'the rephrased copy is skipped; different numbers = different question');
  assert.equal(await db.questionBank.countDocuments({ topicId: topic }), 2);
  assert.equal(isNearDuplicate('Find the speed of the train.', 'Find the speed of the bus.'), false);
});

// ── Backfill of existing one-language records ────────────────────────────────
test('backfill: English-only gets Hindi, Hindi-only gets English (same key), English Language gets a Hindi explanation', async () => {
  const topic = quant.topics[4].id;
  const base = { source: 'ai', examIds: ['ssc_cgl'], topicId: topic, subjectId: 'quant', difficulty: 'easy', status: 'approved', duplicateOf: null, createdAt: new Date(), correctIndex: 1 };
  await db.questionBank.insertMany([
    { ...base, _id: 'bf-en', fingerprint: 'bf-en', sourceLang: 'en', translation: { status: 'pending', to: 'hi' }, en: { question: src.question, options: src.options, explanation: src.explanation, steps: [] } },
    { ...base, _id: 'bf-hi', fingerprint: 'bf-hi', sourceLang: 'hi', translation: { status: 'pending', to: 'en' }, hi: { ...hiOk, steps: [] } },
    { ...base, _id: 'bf-hi-bad', fingerprint: 'bf-hi-bad', sourceLang: 'hi', correctIndex: 3, translation: { status: 'pending', to: 'en' }, hi: { ...hiOk, steps: [] } },
    { ...base, _id: 'bf-eng', fingerprint: 'bf-eng', subjectId: 'english', topicId: english.topics[0].id, sourceLang: 'en', translation: { status: 'pending', to: 'hi' }, en: { question: 'Choose the synonym of BRAVE.', options: ['Bold', 'Weak', 'Slow', 'Shy'], explanation: 'Bold means brave.', steps: [] } },
  ]);
  const fakeTr = {
    model: 'fake-backfill',
    async translate({ questions, from, to, mode }) {
      return questions.map((q) => {
        const t = mode === 'explanation'
          ? { question: q.question, options: q.options, explanation: 'व्याख्या: BOLD का अर्थ साहसी है।', steps: [] }
          : to === 'hi' ? { ...hiOk, steps: [] } : { question: src.question, options: src.options, explanation: src.explanation, steps: [] };
        const issues = translationIssues(q, t, { from, to, mode });
        return issues.length ? { error: issues.join('; ') } : { block: t };
      });
    },
  };
  // Earlier tests left other pending records in this database: only the bf-* ones are checked.
  await db.questionBank.updateMany({ _id: { $not: /^bf-/ }, 'translation.status': 'pending' }, { $set: { 'translation.status': 'done' } });
  const s = await translatePending(db, { translator: fakeTr, fixedLangOf: languagePolicy(bankCfg), maxAttempts: 1 });
  assert.equal(s.notApplicable, 0, 'English Language gets a Hindi explanation, not "not applicable"');
  assert.deepEqual(s.translated, { hi: 2, en: 1 });
  assert.equal(s.givenUp, 1, 'Hindi-only record whose key fails the English answer check');
  const docs = new Map((await db.questionBank.find({ _id: { $regex: '^bf-' } }).toArray()).map((d) => [d._id, d]));
  assert.equal(docs.get('bf-en').hi.question, hiOk.question);
  assert.equal(docs.get('bf-hi').en.question, src.question);
  assert.equal(docs.get('bf-hi').correctIndex, 1, 'answer key unchanged');
  assert.equal(docs.get('bf-hi-bad').translation.status, 'failed');
  assert.equal(docs.get('bf-hi-bad').en, undefined);
  assert.deepEqual([docs.get('bf-eng').fixedLang, docs.get('bf-eng').translation.status, docs.get('bf-eng').translation.mode], ['en', 'done', 'explanation']);
  assert.equal(docs.get('bf-eng').hi.question, 'Choose the synonym of BRAVE.', 'English question kept in the Hindi version');
  // Re-run: nothing left to do.
  const again = await translatePending(db, { translator: fakeTr, fixedLangOf: languagePolicy(bankCfg) });
  assert.deepEqual([again.translated.hi, again.translated.en, again.stillPending], [0, 0, 0]);
});
