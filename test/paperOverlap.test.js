// Paper overlap / versions (incident 2026-12-04: "Mock 1" and "Mock 1 (v2)"
// reported 100 shared questions). Small, controlled bank so question reuse is
// measurable. Real MongoDB in its own database, dropped before and after.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { connectDb } from '../src/db.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { fakeTranslator } from './helpers/fakeTranslator.js';
import { getSyllabus, findExam } from '../src/services/examService.js';
import { mockPatterns } from '../src/data/examPatterns.js';
import { MAX_SHARED, PaperBank, scopeOf, validatePaper } from '../src/services/paperBank.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_paper_overlap';
const exam = findExam('ssc_cgl');
const pattern = mockPatterns(exam).find((p) => p.available);
const subjects = getSyllabus('ssc_cgl').subjects;
const scope = scopeOf(pattern.id, 'en');

let db;
let bank;
let papers;

const word = (n) => n.toString(26).split('').map((c) => String.fromCharCode(97 + parseInt(c, 26))).join('');
let seq = 0;
const q = (topicId, difficulty) => {
  const w = word(seq++ + 7000);
  return {
    topicId, difficulty, validation: { status: 'passed' },
    question: `Overlap question ${w} on ${topicId}?`,
    options: [`red ${w}`, `blue ${w}`, `green ${w}`, `amber ${w}`],
    correctIndex: seq % 4,
    explanation: `Because ${w}.`,
  };
};
const levels = ['easy', 'medium', 'medium', 'hard', 'easy', 'medium', 'medium', 'medium', 'hard', 'easy'];

/** [perSection] approved questions in every section of the pattern. */
async function seed(perSection) {
  for (const sec of pattern.sections) {
    const s = subjects.find((x) => x.id === sec.subjectId);
    const qs = Array.from({ length: perSection }, (_, i) => q(s.topics[i % s.topics.length].id, levels[i % 10]));
    await bank.add(qs, { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => s.id });
  }
}

async function generate() {
  const { job } = await papers.enqueue({ patternId: pattern.id, language: 'en', count: 1 });
  await papers.runJobs();
  return papers.jobs.findOne({ _id: job._id });
}

const ids = (p) => new Set(p.questions.map((x) => x.bankId));
const sharedCount = (a, b) => [...ids(a)].filter((id) => ids(b).has(id)).length;

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  papers = new PaperBank(db, { translator: fakeTranslator, bank, log: { warn() {} } });
  // 2.8 papers' worth per section: two fully unique papers, a third that needs a little sharing.
  await seed(Math.round(pattern.sections[0].questions * 2.8));
});

after(async () => {
  await db?.db.dropDatabase();
  await db?.client.close();
});

let p1;
let p2;

test('generation uses only unused questions while the bank has them', async () => {
  const j1 = await generate();
  const j2 = await generate();
  assert.equal(j1.status, 'succeeded', JSON.stringify(j1.error));
  assert.equal(j2.status, 'succeeded', JSON.stringify(j2.error));
  p1 = await papers.get(j1.produced[0]);
  p2 = await papers.get(j2.produced[0]);
  assert.equal(sharedCount(p1, p2), 0, 'two papers from a big enough bank share nothing');
  assert.equal(p2.origin.sharedQuestions, 0);
  assert.ok(!p2.validation.warnings.some((w) => w.code === 'OVERLAP'));
  // Origin counts are consistent (the incident showed bankQuestions: -15).
  for (const p of [p1, p2]) {
    assert.equal(p.origin.aiQuestions, p.questions.filter((x) => x.aiGenerated).length);
    assert.equal(p.origin.bankQuestions, p.questions.length - p.origin.aiQuestions);
    assert.ok(p.origin.bankQuestions >= 0);
  }
});

test('when unused questions run short, sharing is capped and stays below the overlap warning', async () => {
  const j3 = await generate();
  assert.equal(j3.status, 'succeeded', JSON.stringify(j3.error));
  const p3 = await papers.get(j3.produced[0]);
  const cap = Math.floor(pattern.totalQuestions * MAX_SHARED);
  assert.ok(p3.origin.sharedQuestions > 0 && p3.origin.sharedQuestions <= cap, `shared ${p3.origin.sharedQuestions}, cap ${cap}`);
  assert.ok(sharedCount(p3, p1) + sharedCount(p3, p2) === p3.origin.sharedQuestions);
  assert.ok(!p3.validation.warnings.some((w) => w.code === 'OVERLAP'));
});

test('an exhausted bank fails generation with a clear reason instead of a duplicate paper', async () => {
  const before = await db.mockPapers.countDocuments({});
  const j4 = await generate();
  assert.equal(j4.status, 'failed');
  assert.equal(j4.error.code, 'INSUFFICIENT_QUESTIONS');
  assert.match(j4.error.message, /unique approved questions/);
  assert.match(j4.error.message, /30% may repeat other papers/);
  assert.match(j4.error.message, /needs \d+, 0 unused approved/);
  assert.equal(await db.mockPapers.countDocuments({}), before, 'no paper created');
});

test('the incident: an unchanged new version is flagged as such, not as an overlapping paper', async () => {
  await papers.approve(p1._id, 'admin');
  await papers.publish(p1._id, 'admin');
  const v2 = await papers.newVersion(p1._id, 'admin');
  assert.equal(v2.version, 2);
  assert.equal(v2.number, p1.number, 'same paper, new version (not a new paper)');
  const codes = v2.validation.warnings.map((w) => w.code);
  assert.ok(codes.includes('SAME_AS_PREVIOUS_VERSION'), codes.join());
  assert.ok(!codes.includes('OVERLAP'), 'versions of one paper are not "other papers"');
  // Re-running checks on the original no longer reports its own version as an overlap.
  const v1 = await papers.revalidate(p1._id);
  assert.ok(!v1.validation.warnings.some((w) => w.code === 'OVERLAP'));
  assert.equal(v1.status, 'published', 'revalidation never changes a published paper');
  assert.deepEqual([...ids(v1)], [...ids(p1)], 'published questions untouched');

  // Approving needs the reviewer to acknowledge the warning they saw.
  await assert.rejects(papers.approve(v2._id, 'admin'), (e) => e.code === 'WARNINGS_NOT_ACKNOWLEDGED' && e.details.warnings[0].code === 'SAME_AS_PREVIOUS_VERSION');
  const approved = await papers.approve(v2._id, 'admin', null, { acknowledgeWarnings: ['SAME_AS_PREVIOUS_VERSION'] });
  assert.equal(approved.status, 'approved');
  assert.deepEqual(approved.acknowledgedWarnings, ['SAME_AS_PREVIOUS_VERSION']);
  assert.match(approved.history.at(-1).note, /SAME_AS_PREVIOUS_VERSION/);

  // Two versions of one paper are never published together.
  await assert.rejects(papers.publish(v2._id, 'admin'), (e) => e.code === 'VERSION_ALREADY_PUBLISHED');
  await papers.unpublish(p1._id, 'admin');
  const pub = await papers.publish(v2._id, 'admin');
  assert.equal(pub.status, 'published');
  await assert.rejects(papers.publish(p1._id, 'admin'), (e) => e.code === 'VERSION_ALREADY_PUBLISHED');
});

test('a new version that replaces questions is no longer "the same"', async () => {
  const v = await papers.newVersion(p2._id, 'admin');
  assert.ok(v.validation.warnings.some((w) => w.code === 'SAME_AS_PREVIOUS_VERSION'));
  // The bank is exhausted, so register one more approved question for that section first.
  const sec = pattern.sections[0];
  await bank.add([q(subjects.find((x) => x.id === sec.subjectId).topics[0].id, 'medium')], { examId: 'ssc_cgl', language: 'en', model: 'seed', subjectOf: () => sec.subjectId });
  const r = await papers.replaceQuestion(v._id, 0, { actorId: 'admin' });
  assert.ok(!r.validation.warnings.some((w) => w.code === 'SAME_AS_PREVIOUS_VERSION'));
  assert.deepEqual([...ids(await papers.get(p2._id))], [...ids(p2)], 'the earlier version is untouched');
});

test('overlap detection compares question text, not only ids', () => {
  const subjMap = new Map(subjects.map((s) => [s.id, s]));
  const twin = { _id: 'twin', title: 'Twin paper', number: 999, questions: p2.questions.map((x, i) => ({ ...x, bankId: `other_${i}` })) };
  const v = validatePaper(p2, { pattern, subjects: subjMap, bankState: new Map(p2.questions.map((x) => [x.bankId, { status: 'approved' }])), otherPapers: [twin] });
  const o = v.warnings.find((w) => w.code === 'OVERLAP');
  assert.ok(o, 'same texts under different bank ids are still overlap');
  assert.match(o.message, /^100 questions are also in "Twin paper"/);
  // Its own other version (same number) is not reported.
  const v2 = validatePaper(p2, { pattern, subjects: subjMap, bankState: new Map(p2.questions.map((x) => [x.bankId, { status: 'approved' }])), otherPapers: [{ ...twin, number: p2.number }] });
  assert.ok(!v2.warnings.some((w) => w.code === 'OVERLAP'));
});

test('warnings that appear after approval must be acknowledged before publishing', async () => {
  const fresh = await papers.get(p2._id);
  assert.equal(fresh.status, 'pending_review');
  const approved = await papers.approve(p2._id, 'admin', null, { acknowledgeWarnings: fresh.validation.warnings.map((w) => w.code) });
  // A student reports one of its questions after approval → new warning.
  await db.questionBank.updateOne({ _id: approved.questions[5].bankId }, { $set: { reportCount: 1 } });
  await assert.rejects(papers.publish(p2._id, 'admin'), (e) => e.code === 'WARNINGS_NOT_ACKNOWLEDGED' && e.details.warnings.some((w) => w.code === 'QUESTION_REPORTED'));
  const pub = await papers.publish(p2._id, 'admin', { acknowledgeWarnings: ['QUESTION_REPORTED'] });
  assert.equal(pub.status, 'published');
  assert.ok(pub.acknowledgedWarnings.includes('QUESTION_REPORTED'));
  // Auto-publish was never enabled.
  assert.equal((await papers.scopeConfig(scope)).autoPublish, false);
});
