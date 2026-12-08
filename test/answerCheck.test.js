import assert from 'node:assert/strict';
import test from 'node:test';

import { aiErrorInfo, classifyHttp } from '../src/services/aiErrors.js';
import { isDailyQuota } from '../src/services/aiLog.js';
import { computeExpected } from '../src/services/answerCheck.js';
import { quotaInfo } from '../src/services/geminiClient.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { checkAnswerConsistency, filterQuestions } from '../src/services/questionGenerator.js';

test('server arithmetic: percentage, BODMAS, average, simple and compound interest', () => {
  assert.equal(computeExpected('What is 25% of 480?'), 120);
  assert.equal(computeExpected('Simplify: 12 + 6 × 3 − 4 ÷ 2'), 28);
  assert.equal(computeExpected('18 ÷ 3 × (4 + 2) = ?'), 36);
  assert.equal(computeExpected('Find the average of 12, 15, 18 and 21.'), 16.5);
  assert.equal(computeExpected('Find the simple interest on ₹5,000 at 8% per annum for 3 years.'), 1200);
  assert.ok(Math.abs(computeExpected('Find the compound interest on ₹10,000 at 10% per annum for 2 years.') - 2100) < 1e-6);
  // Anything not fully stated is not checked (null), never guessed.
  assert.equal(computeExpected('Find the compound interest on ₹10,000 at 10% per annum for 2 years, compounded half-yearly.'), null);
  assert.equal(computeExpected('A can do a work in 12 days and B in 15 days. In how many days will they finish it together?'), null);
  assert.equal(computeExpected('What is 25% of 480 more than 20% of 300?'), null);
  assert.equal(computeExpected('Simplify: 12 + ? × 3 = 30'), null);
  assert.equal(computeExpected('Find the value of 45.'), null);
});

const base = {
  topicId: 't',
  question: 'A can complete a work in 12 days and B in 15 days. They work together for 3 days, then A leaves. In how many days will B finish the rest?',
  options: ['8.25 days', '7.5 days', '9 days', '6 days'],
  correctIndex: 0,
  explanation: 'Total work 60 units; together 3 × 9 = 27 units, left 33; B takes 33 / 4 = 8.25 days.',
  steps: ['Total = LCM(12, 15) = 60', '3 × (5 + 4) = 27', '60 − 27 = 33', '33 / 4 = 8.25'],
  finalAnswer: '8.25',
};

test('answer key: final answer must match the correct option and the last number of the working', () => {
  assert.deepEqual(checkAnswerConsistency(base, { requireFinal: true }), []);
  // The live failure: key on 7.5 while the working ends on 8.25.
  const wrongKey = { ...base, options: ['7.5 days', '8 days', '9 days', '6 days'], correctIndex: 0 };
  assert.ok(checkAnswerConsistency(wrongKey, { requireFinal: true }).includes('final answer does not match the correct option'));
  const endsElsewhere = { ...base, explanation: 'B takes 9 days.', steps: ['… = 9'] };
  assert.ok(checkAnswerConsistency(endsElsewhere, { requireFinal: true }).includes('explanation does not end on the final answer'));
  const missing = { ...base, finalAnswer: '' };
  assert.ok(checkAnswerConsistency(missing, { requireFinal: true }).includes('final answer missing'));
  // Stored questions from before the field existed are not rejected for it.
  assert.deepEqual(checkAnswerConsistency(missing), []);
});

test('answer key: our own calculation overrides an AI key that agrees with itself', () => {
  const q = {
    topicId: 't',
    question: 'What is 25% of 480?',
    options: ['110', '120', '125', '130'],
    correctIndex: 0,
    explanation: '25% of 480 = 110.',
    steps: ['480 / 4 = 110'],
    finalAnswer: '110',
  };
  assert.ok(checkAnswerConsistency(q, { requireFinal: true }).includes('server calculation disagrees with the answer key'));
  assert.deepEqual(checkAnswerConsistency({ ...q, correctIndex: 1, explanation: '25% of 480 = 120.', steps: ['480 / 4 = 120'], finalAnswer: '120' }, { requireFinal: true }), []);
});

test('answer key: a text final answer that is a wrong option is rejected', () => {
  const q = { topicId: 't', question: 'Direction?', options: ['North', 'South', 'East', 'West'], correctIndex: 0, explanation: 'He faces West.', steps: [], finalAnswer: 'West' };
  assert.deepEqual(checkAnswerConsistency(q), ['final answer is a wrong option']);
});

test('filterQuestions drops inconsistent AI questions (a replacement is then asked for)', () => {
  const bad = { ...base, question: base.question + ' (copy)', finalAnswer: '7.5' };
  const kept = filterQuestions([base, bad], [{ id: 't' }]);
  assert.equal(kept.length, 1);
});

/** Minimal in-memory stand-in for the parts of a Mongo collection the bank uses here. */
function fakeCollection() {
  const docs = [];
  return {
    docs,
    find: () => ({ toArray: async () => [] }),
    insertMany: async (d) => docs.push(...d),
    updateOne: async (filter, update) => {
      const d = docs.find((x) => x._id === filter._id);
      if (!d) return;
      const st = filter.status;
      if (st?.$nin && st.$nin.includes(d.status)) return;
      Object.assign(d, update.$set ?? {});
      for (const [k, v] of Object.entries(update.$addToSet ?? {})) d[k] = [...new Set([...(d[k] ?? []), v])];
    },
  };
}

test('fallback-model questions are stored as needs_review; a report hides a question at once', async () => {
  const col = fakeCollection();
  const bank = new QuestionBank(col, null);
  const q = { ...base, id: 'x', difficulty: 'medium', validation: { status: 'passed' }, concept: 'Work', tip: 'LCM', wrongReasons: ['', 'a', 'b', 'c'] };
  const stored = await bank.add([{ ...q, model: 'gemini-3.5-flash-lite', needsReview: true }], { examId: 'rrb_ntpc', language: 'en', model: 'gemini-3.5-flash-lite' });
  assert.equal(col.docs[0].status, 'needs_review');
  assert.ok(col.docs[0].qualityIssues.includes('lite_model'));
  assert.equal(col.docs[0].finalAnswer, '8.25');

  await bank.add([{ ...q, question: 'Another question?', model: 'gemini-3.8-flash', needsReview: false }], { examId: 'rrb_ntpc', language: 'en', model: 'gemini-3.8-flash' });
  const good = col.docs[1];
  assert.notEqual(good.status, 'needs_review');
  await bank.noteReport(good._id, 1);
  assert.equal(good.status, 'reported');
  assert.ok(good.qualityIssues.includes('reported'));
  assert.ok(stored[0].bankId);
});

test('429: a daily quota becomes AI_DAILY_LIMIT; a per-minute one stays the short "try again" message', () => {
  const body = (id, delay) => ({
    error: {
      code: 429,
      status: 'RESOURCE_EXHAUSTED',
      message: 'quota',
      details: [
        { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId: id, quotaValue: '20' }] },
        { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: delay },
      ],
    },
  });
  const quiet = { error() {} };
  const daily = classifyHttp(429, body('GenerateRequestsPerDayPerProjectPerModel-FreeTier', '7312s'), { quota: quotaInfo(body('GenerateRequestsPerDayPerProjectPerModel-FreeTier', '7312s'), 'm'), log: quiet });
  assert.equal(isDailyQuota(daily), true);
  const d = aiErrorInfo(daily);
  assert.equal(d.body.code, 'AI_DAILY_LIMIT');
  assert.equal(d.body.retryable, false);
  assert.match(d.body.error, /Today's AI limit/);

  const minute = classifyHttp(429, body('GenerateRequestsPerMinutePerProjectPerModel-FreeTier', '20s'), { quota: quotaInfo(body('GenerateRequestsPerMinutePerProjectPerModel-FreeTier', '20s'), 'm'), log: quiet });
  assert.equal(isDailyQuota(minute), false);
  assert.equal(aiErrorInfo(minute).body.code, 'AI_QUOTA_EXHAUSTED');
});
