// Structured visual data (charts / tables) for Data Interpretation questions:
// validation, legacy safety, and survival through AI generation → MongoDB →
// practice session → result review → Library, and bank → mock paper →
// student attempt → review. Real MongoDB in its own database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank, fingerprint, qualityIssues } from '../src/services/questionBank.js';
import { fakeTranslator } from './helpers/fakeTranslator.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { filterQuestions } from '../src/services/questionGenerator.js';
import { getSyllabus, findExam } from '../src/services/examService.js';
import { mockPatterns } from '../src/data/examPatterns.js';
import { PaperBank } from '../src/services/paperBank.js';
import { normalizeVisual, parseInlineTable, refersToVisual, visualIssues, VISUAL_TYPES } from '../src/services/questionVisual.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_visuals';

// ── Fixtures: one valid visual per type ─────────────────────────────────────
const VISUALS = {
  bar: { type: 'bar', title: 'Annual Sales', xAxisLabel: 'Year', yAxisLabel: 'Sales (lakh)', unit: 'lakh', categories: ['2022', '2023', '2024', '2025'], series: [{ name: 'Sales', data: [120, 150, 135, 180] }] },
  grouped_bar: { type: 'grouped_bar', title: 'Production', categories: ['A', 'B', 'C'], series: [{ name: '2024', data: [40, 55, 30] }, { name: '2025', data: [45, 60, 35] }] },
  stacked_bar: { type: 'stacked_bar', title: 'Students', categories: ['X', 'Y'], series: [{ name: 'Boys', data: [300, 250] }, { name: 'Girls', data: [200, 275] }] },
  line: { type: 'line', title: 'Profit', categories: ['Q1', 'Q2', 'Q3'], series: [{ name: 'Profit', data: [12.5, 18, 15] }] },
  pie: { type: 'pie', title: 'Budget share', unit: '%', categories: ['Food', 'Rent', 'Travel', 'Other'], series: [{ name: 'Share', data: [40, 30, 20, 10] }] },
  doughnut: { type: 'doughnut', title: 'Votes', categories: ['P', 'Q'], series: [{ name: 'Votes', data: [620, 380] }] },
  data_table: { type: 'data_table', title: 'Exports (₹ crore)', columns: ['Year', 'Rice', 'Wheat'], rows: [['2023', '450', '300'], ['2024', '520', '310']] },
};

/** A DI question whose explanation uses the chart's values. */
const diQuestion = (topicId, visual = VISUALS.bar, extra = {}) => ({
  topicId,
  difficulty: 'medium',
  validation: { status: 'passed' },
  question: 'Study the bar graph. By what percent did sales rise from 2022 to 2025?',
  options: ['50%', '40%', '45%', '60%'],
  correctIndex: 0,
  explanation: 'Sales went from 120 to 180, a rise of 60, which is 50% of 120.',
  steps: ['Rise = 180 - 120 = 60', '60 / 120 × 100 = 50%'],
  finalAnswer: '50',
  concept: 'Percentage change',
  tip: 'Divide by the base year.',
  wrongReasons: ['', 'Divided by 150', 'Guess', 'Divided by 100'],
  visual,
  ...extra,
});

test('every visual type validates and keeps only known fields', () => {
  for (const [type, v] of Object.entries(VISUALS)) {
    const { visual, issues } = normalizeVisual({ ...v, secret: 'drop me' });
    assert.deepEqual(issues, [], type);
    assert.equal(visual.type, type);
    assert.equal(visual.secret, undefined);
  }
  assert.equal(VISUAL_TYPES.length, 7);
  // Numbers written as text are read, never guessed: "1,250" → 1250.
  const n = normalizeVisual({ ...VISUALS.bar, series: [{ name: 'S', data: ['1,250', '₹90', '12%', 7] }] });
  assert.deepEqual(n.visual.series[0].data, [1250, 90, 12, 7]);
});

test('malformed or incomplete chart data is rejected, never filled in', () => {
  const bad = [
    [{ ...VISUALS.bar, series: [{ name: 'S', data: [1, 2, 3] }] }, 'visual_values_invalid'], // one value missing
    [{ ...VISUALS.bar, series: [{ name: 'S', data: [1, 'abc', 3, 4] }] }, 'visual_values_invalid'],
    [{ ...VISUALS.bar, categories: ['2022'] , series: [{ name: 'S', data: [1] }] }, 'visual_categories_invalid'],
    [{ ...VISUALS.bar, categories: ['A', 'a', 'B', 'C'] }, 'visual_categories_duplicate'],
    [{ ...VISUALS.pie, series: [{ name: 'S', data: [50, -10, 30, 30] }] }, 'visual_values_invalid'],
    [{ ...VISUALS.pie, series: [{ name: 'S', data: [0, 0, 0, 0] }] }, 'visual_values_invalid'],
    [{ ...VISUALS.stacked_bar, series: [VISUALS.stacked_bar.series[0]] }, 'visual_series_invalid'],
    [{ ...VISUALS.data_table, rows: [['2023', '450']] }, 'visual_rows_invalid'],
    [{ ...VISUALS.data_table, rows: [['a', 'b', 'c']] }, 'visual_no_numbers'],
    [{ type: 'radar', title: 'x' }, 'visual_type_unsupported'],
    ['a picture', 'visual_malformed'],
    [{ ...VISUALS.bar, title: '' }, 'visual_title_missing'],
  ];
  for (const [v, code] of bad) {
    const r = normalizeVisual(v);
    assert.equal(r.visual, null, code);
    assert.ok(r.issues.includes(code), `${code}: ${r.issues}`);
  }
  // Table rows from the AI schema ({ cells: [...] }) are accepted.
  assert.deepEqual(normalizeVisual({ ...VISUALS.data_table, rows: [{ cells: ['2023', '450', '300'] }] }).visual.rows, [['2023', '450', '300']]);
});

test('references to a missing graph are caught; ordinary words are not', () => {
  for (const t of [
    'Study the following bar graph and answer.',
    'According to the given pie chart, what is the share of Rent?',
    'Refer to the table and find the average.',
    'The line graph shows sales.',
    'निम्नलिखित ग्राफ का अध्ययन करें।',
    'दी गई तालिका के अनुसार उत्तर दें।',
  ]) assert.ok(refersToVisual(t), t);
  for (const t of [
    'Who arranged the periodic table?',
    'Learn the multiplication table of 17.',
    'Which state has the highest literacy rate?',
    // Real dev-bank cases that must NOT count as references to a chart:
    'Which of the following graph representations has the most efficient space complexity for a very sparse graph?',
    'In a pie chart, a sector representing passenger earnings has a central angle of 90 degrees. What percentage is it?',
    'What is the slope of the graph of y = 2x + 3?',
  ]) assert.ok(!refersToVisual(t), t);
  // A chart reference whose data is written in the text is answerable (old AI format).
  for (const t of [
    'The bar graph below gives students enrolled: 2018: Science = 200, Arts = 150; 2019: Science = 240, Arts = 160.',
    'The line graph shows passengers (in thousands): Jan (30), Feb (45), Mar (50), Apr (60). Find the average.',
    'नीचे दी गई तालिका मोबाइलों की संख्या दर्शाती है: जनवरी (150), फरवरी (200), मार्च (250)।',
  ]) assert.deepEqual(visualIssues({ question: t, explanation: 'x' }), [], t);

  const base = diQuestion('t', undefined);
  delete base.visual;
  assert.deepEqual(visualIssues(base), ['visual_missing'], 'graph referenced, no data');
  // Legacy plain-text table in the question: answerable, accepted as it is.
  const inline = { ...base, question: 'Refer to the table.\n| Year | Sales |\n|---|---|\n| 2022 | 120 |\n| 2025 | 180 |' };
  assert.deepEqual(visualIssues(inline), []);
  assert.deepEqual(parseInlineTable(inline.question), { columns: ['Year', 'Sales'], rows: [['2022', '120'], ['2025', '180']] });
  // A solution that uses none of the chart's values cannot be traced to the data.
  assert.deepEqual(visualIssues(diQuestion('t', VISUALS.bar, { explanation: 'It is 50%.', steps: ['Think about 999'] })), ['visual_not_used']);
  assert.deepEqual(visualIssues(diQuestion('t')), []);
  // Questions without visuals are unaffected.
  assert.deepEqual(visualIssues({ question: 'What is 2 + 2?', explanation: '4' }), []);
});

test('AI output: valid DI kept with canonical data, missing-data and broken charts dropped, normal questions untouched', () => {
  const topics = [{ id: 't1', name: 'DI', subjectName: 'Quant' }];
  const normal = { ...diQuestion('t1'), question: 'What is 15% of 200?', options: ['30', '25', '35', '20'], explanation: '15% of 200 = 30.', steps: ['200 × 0.15 = 30'], finalAnswer: '30' };
  delete normal.visual;
  const noData = { ...diQuestion('t1'), question: 'According to the given pie chart, what is the share of food?' };
  delete noData.visual;
  const broken = diQuestion('t1', { ...VISUALS.bar, series: [{ name: 'S', data: [1, 2] }] }, { question: 'Study the bar graph again?' });
  const kept = filterQuestions([diQuestion('t1'), normal, noData, broken], topics);
  assert.equal(kept.length, 2);
  assert.equal(kept[0].visual.type, 'bar');
  assert.deepEqual(kept[0].visual.series[0].data, [120, 150, 135, 180]);
  assert.equal('visual' in kept[1] && kept[1].visual !== undefined, false, 'no visual on a normal question');
  // Same text, different data = two different questions (not duplicates).
  const twin = diQuestion('t1', { ...VISUALS.bar, series: [{ name: 'Sales', data: [120, 140, 160, 180] }] });
  assert.equal(filterQuestions([diQuestion('t1'), twin], topics).length, 2);
  assert.equal(filterQuestions([diQuestion('t1'), diQuestion('t1')], topics).length, 1);
});

test('bank keys: unchanged for normal questions, data-aware for DI questions', () => {
  const normal = { question: 'What is 2 + 2?', options: ['4', '3', '5', '6'] };
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const legacy = crypto.createHash('sha256').update(['en', norm(normal.question), ...normal.options.map(norm).sort()].join('|')).digest('hex');
  assert.equal(fingerprint('en', normal), legacy, 'existing fingerprints unchanged');
  const a = diQuestion('t');
  const b = diQuestion('t', { ...VISUALS.bar, series: [{ name: 'Sales', data: [100, 150, 135, 150] }] });
  assert.notEqual(fingerprint('en', a), fingerprint('en', b));
  // Quality checks route doubtful DI questions to review.
  assert.ok(qualityIssues({ ...a, explanation: 'It is 50%.', steps: [] }, 'en').includes('visual_not_used'));
  const missing = { ...a };
  delete missing.visual;
  assert.ok(qualityIssues(missing, 'en').includes('visual_missing'));
  assert.deepEqual(qualityIssues(a, 'en'), []);
});

// ── End to end through MongoDB and the API ──────────────────────────────────

const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  notes: {},
  ai: { geminiApiKey: 'x', geminiModels: ['fake'], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: true, mocksPerDay: 1000 },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};
let db;
let server;
let base;
let bank;
let papers;
const generated = [];

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

/** Fake "AI": returns what a model would, run through the real filter. */
const fakeAi = {
  async generate({ topics, count }) {
    const t = topics[0];
    const raw = [
      diQuestion(t.id, VISUALS.bar),
      diQuestion(t.id, VISUALS.data_table, { question: 'Refer to the table. What were total exports in 2024?', options: ['830', '820', '760', '810'], explanation: 'Rice 520 + Wheat 310 = 830.', steps: ['520 + 310 = 830'], finalAnswer: '830' }),
    ].slice(0, count);
    const kept = filterQuestions(raw, topics);
    generated.push(...kept);
    return { questions: kept.map((q) => ({ ...q, id: crypto.randomUUID() })), isPreview: false, model: 'fake' };
  },
};

let mobile = 9810000000;
async function register() {
  const m = String(mobile++);
  const r = await call('POST', '/auth/register', { name: `V ${m}`, mobile: m, password: 'password123', targetExamId: 'ssc_cgl' });
  return r.body.token;
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  papers = new PaperBank(db, { translator: fakeTranslator, bank, log: { warn() {} } });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: fakeAi,
    bank,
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
    paperBank: papers,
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

test('practice: chart data survives AI → MongoDB → test → review → Library retake', async () => {
  const token = await register();
  const topic = getSyllabus('ssc_cgl').subjects.find((s) => s.topics.length).topics[0];
  const g = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic.id], difficulty: 'medium', count: 2, language: 'en', source: 'ai' }, token);
  assert.equal(g.status, 201, JSON.stringify(g.body));
  const shown = g.body.questions;
  assert.equal(shown.length, 2);
  assert.deepEqual(shown[0].visual, normalizeVisual(VISUALS.bar).visual, 'chart in the test, unchanged');
  assert.deepEqual(shown[1].visual, normalizeVisual(VISUALS.data_table).visual, 'table in the test, unchanged');
  assert.equal(shown[0].correctIndex, undefined, 'still no answer key during the test');
  assert.ok(!shown[0].question.includes('120'), 'data not flattened into the text');

  // Stored in the shared bank with its data, approved (solution uses the data).
  const stored = await db.questionBank.find({ topicId: topic.id }).toArray();
  assert.equal(stored.length, 2);
  for (const d of stored) {
    assert.ok(d.visual, 'visual stored in MongoDB');
    assert.equal(d.status, 'approved', JSON.stringify(d.qualityIssues));
  }

  // Review shows the same visual next to the answer key.
  const answers = { [shown[0].id]: 0, [shown[1].id]: 1 };
  const sub = await call('POST', `/practice/${g.body.sessionId}/submit`, { answers, timeTakenSeconds: 30 }, token);
  assert.equal(sub.status, 200);
  assert.deepEqual(sub.body.reviews[0].visual, shown[0].visual);
  assert.deepEqual(sub.body.reviews[1].visual, shown[1].visual);
  // The answer key agrees with the chart: (180 − 120) / 120 = 50 % → option 0.
  const v = sub.body.reviews[0].visual.series[0].data;
  assert.equal(sub.body.reviews[0].options[sub.body.reviews[0].correctIndex], `${((v[3] - v[0]) / v[0]) * 100}%`);
  const t = sub.body.reviews[1];
  assert.equal(Number(t.options[t.correctIndex]), t.visual.rows.find((r) => r[0] === '2024').slice(1).reduce((a, c) => a + Number(c), 0));
  const again = await call('GET', `/practice/results/${sub.body.resultId}`, undefined, token);
  assert.deepEqual(again.body.reviews[0].visual, shown[0].visual);

  // Library retake and bank-sourced practice keep it too.
  const set = (await db.sessions.findOne({ _id: g.body.sessionId })).setId;
  const retake = await call('POST', `/library/sets/${set}/start`, {}, token);
  assert.deepEqual(retake.body.questions[0].visual, shown[0].visual);
  const fromBank = await call('POST', '/questions/generate', { examId: 'ssc_cgl', topicIds: [topic.id], difficulty: 'medium', count: 2, language: 'en', source: 'bank' }, token);
  assert.equal(fromBank.status, 201, JSON.stringify(fromBank.body));
  assert.ok(fromBank.body.questions.every((q) => q.visual), 'bank-sourced practice keeps the data');
});

test('mock papers: chart data survives bank → paper → attempt → review; normal questions have no visual', async () => {
  const exam = findExam('ssc_cgl');
  const pattern = mockPatterns(exam).find((p) => p.available);
  const subjects = getSyllabus('ssc_cgl').subjects;
  const w = (n) => n.toString(26).split('').map((c) => String.fromCharCode(97 + parseInt(c, 26))).join('');
  let n = 0;
  for (const sec of pattern.sections) {
    const s = subjects.find((x) => x.id === sec.subjectId);
    const qs = [];
    for (let i = 0; i < sec.questions; i++) {
      const k = w(n++ + 500);
      const topicId = s.topics[i % s.topics.length].id;
      const level = ['easy', 'medium', 'medium', 'hard', 'easy', 'medium', 'medium', 'medium', 'hard', 'easy'][i % 10];
      // Every 5th question is DI with its own data.
      if (i % 5 === 0) {
        const data = [100 + i, 120 + i, 140 + i, 160 + i];
        qs.push(diQuestion(topicId, { ...VISUALS.bar, title: `Sales ${k}`, series: [{ name: 'Sales', data }] }, {
          difficulty: level,
          question: `Study the bar graph ${k}. What is the rise from 2022 to 2025?`,
          options: [`${data[3] - data[0]}`, `${data[3] - data[0] + 7}`, `${data[3] - data[0] - 7}`, `${data[3] - data[0] + 13}`],
          explanation: `${data[3]} - ${data[0]} = ${data[3] - data[0]}.`,
          steps: [`${data[3]} - ${data[0]} = ${data[3] - data[0]}`],
          finalAnswer: `${data[3] - data[0]}`,
        }));
      } else {
        qs.push({ topicId, difficulty: level, validation: { status: 'passed' }, question: `Plain question ${k}?`, options: [`one ${k}`, `two ${k}`, `three ${k}`, `four ${k}`], correctIndex: i % 4, explanation: `Because ${k}.` });
      }
    }
    await bank.add(qs, { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => s.id });
  }
  const { job } = await papers.enqueue({ patternId: pattern.id, language: 'en', count: 1 });
  await papers.runJobs();
  const pid = (await db.mockPaperJobs.findOne({ _id: job._id })).produced[0];
  assert.ok(pid, JSON.stringify((await db.mockPaperJobs.findOne({ _id: job._id })).error));
  const paper = await papers.get(pid);
  const di = paper.questions.filter((q) => q.visual);
  assert.ok(di.length >= 4, 'paper snapshot keeps chart data');
  assert.ok(paper.questions.filter((q) => !q.visual).every((q) => q.visual == null));
  await papers.approve(pid, 'admin', null, { acknowledgeWarnings: paper.validation.warnings.map((x) => x.code) });
  await papers.publish(pid, 'admin', { acknowledgeWarnings: paper.validation.warnings.map((x) => x.code) });

  const token = await register();
  const st = await call('POST', '/mock/start', { examId: 'ssc_cgl', kind: 'full', paperId: pid }, token);
  assert.equal(st.status, 201, JSON.stringify(st.body));
  const withVisual = st.body.questions.filter((q) => q.visual);
  assert.equal(withVisual.length, di.length, 'the student sees every chart');
  assert.ok(st.body.questions.filter((q) => !q.visual).every((q) => !('visual' in q)), 'no visual field on normal questions');
  const sub = await call('POST', `/practice/${st.body.sessionId}/submit`, { answers: {}, timeTakenSeconds: 5 }, token);
  const reviewed = sub.body.reviews.filter((r) => r.visual);
  assert.equal(reviewed.length, di.length);
  assert.deepEqual(reviewed[0].visual, withVisual[0].visual, 'review shows the same chart');
});

test('legacy questions: text-only and inline-table questions keep working; missing graphs never reach a paper', async () => {
  const s = getSyllabus('ssc_cgl').subjects[0];
  const topic = s.topics[0].id;
  const legacy = [
    { topicId: topic, difficulty: 'easy', validation: { status: 'passed' }, question: 'Legacy: what is 10% of 50?', options: ['5', '10', '15', '20'], correctIndex: 0, explanation: '50 × 0.1 = 5.' },
    { topicId: topic, difficulty: 'easy', validation: { status: 'passed' }, question: 'Refer to the table.\n| Year | Units |\n| 2023 | 40 |\n| 2024 | 60 |\nWhat is the rise?', options: ['20', '10', '30', '40'], correctIndex: 0, explanation: '60 - 40 = 20.' },
    { topicId: topic, difficulty: 'easy', validation: { status: 'passed' }, question: 'Study the following pie chart. What is the share of food?', options: ['40%', '30%', '20%', '10%'], correctIndex: 0, explanation: 'Food is 40%.' },
  ];
  const stored = await bank.add(legacy, { examId: 'ssc_cgl', language: 'en', model: 'legacy', subjectOf: () => s.id });
  const docs = await db.questionBank.find({ _id: { $in: stored.map((x) => x.bankId) } }).toArray();
  const byText = (t) => docs.find((d) => d.en.question.startsWith(t));
  assert.equal(byText('Legacy').status, 'approved');
  assert.equal(byText('Legacy').visual, undefined, 'no visual field added');
  assert.equal(byText('Refer to the table').status, 'approved', 'inline tables are answerable');
  const pie = byText('Study the following pie chart');
  assert.equal(pie.status, 'pending', 'a missing graph is never auto-approved');
  assert.ok(pie.qualityIssues.includes('visual_missing'));
  assert.equal(pie.en.question, legacy[2].question, 'nothing invented or rewritten');
});
