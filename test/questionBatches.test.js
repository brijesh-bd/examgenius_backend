// Question sets in parallel batches of 10 (AI_QUESTION_BATCH), with a cap on
// requests in flight (AI_PARALLEL_CALLS) and per-request output budgets. The
// REAL Gemini question generator runs against a fake, slow network.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { GeminiQuestionGenerator, createLimiter, dedupeQuestions, questionTokenBudget, splitBatches } from '../src/services/questionGenerator.js';

const quiet = { warn() {}, error() {}, info() {}, log() {} };
const request = (count) => ({ exam: { name: 'SSC CGL' }, topics: [{ id: 't1', name: 'Percentage', subjectName: 'Maths' }, { id: 't2', name: 'Ratio', subjectName: 'Maths' }], difficulty: 'medium', count, language: 'en' });

let uid = 0;
const mcq = (topicId, text = `Question ${uid++}: what is ${uid} percent of 200?`) => ({
  topicId, question: text, options: ['10', '20', '30', '40'], correctIndex: 1, explanation: 'It is 20.', formula: '', steps: [], concept: 'c', tip: 't', wrongReasons: ['a', '', 'c', 'd'],
});

/** Fake Gemini (generateContent): `ask` questions per request, after `delayMs`; records each request. */
function fakeGemini({ delayMs = 60, dup = false, failFirst = 0 } = {}) {
  const calls = [];
  let inFlight = 0;
  let maxInFlight = 0;
  let failures = failFirst;
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    const prompt = body.contents[0].parts[0].text;
    const ask = Number(/Number of questions: (\d+)/.exec(prompt)[1]);
    calls.push({ ask, maxOutputTokens: body.generationConfig.maxOutputTokens, batch: /This is batch (\d+) of (\d+)/.exec(prompt)?.slice(1).map(Number) ?? null });
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, delayMs));
    inFlight--;
    if (failures > 0) {
      failures--;
      return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 });
    }
    const questions = Array.from({ length: ask }, (_, i) => mcq(i % 2 ? 't2' : 't1', dup && i === 0 ? 'The same first question in every batch?' : undefined));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ questions }) }] }, finishReason: 'STOP' }] }), { status: 200 });
  };
  return { fetchImpl, calls, stats: () => ({ maxInFlight }) };
}
const gen = (fake, extra = {}) => new GeminiQuestionGenerator({ geminiApiKey: 'k', geminiModels: ['m1', 'm2'], timeoutMs: 5000, ...extra }, fake.fetchImpl, quiet);

test('splitBatches: near-equal batches of at most the size', () => {
  assert.deepEqual(splitBatches(10, 10), [10]);
  assert.deepEqual(splitBatches(20, 10), [10, 10]);
  assert.deepEqual(splitBatches(25, 10), [9, 8, 8]);
  assert.deepEqual(splitBatches(40, 10), [10, 10, 10, 10]);
  assert.deepEqual(splitBatches(3, 10), [3]);
});

test('a 40-question set = 4 batches, at most 3 in flight (AI_PARALLEL_CALLS), each with its own output budget', async () => {
  const fake = fakeGemini({ delayMs: 80 });
  const t0 = Date.now();
  const r = await gen(fake).generate(request(40));
  const ms = Date.now() - t0;
  assert.equal(r.questions.length, 40);
  assert.equal(r.batches, 4);
  assert.equal(fake.calls.length, 4);
  assert.equal(fake.stats().maxInFlight, 3, 'capped at 3 requests at once');
  assert.ok(ms < 80 * 3.8, `parallel: ${ms}ms for 4 × 80ms`);
  // One spare question per batch, so a rejected one rarely needs a second request.
  assert.deepEqual(fake.calls.map((c) => c.ask), [11, 11, 11, 11]);
  assert.deepEqual(fake.calls.map((c) => c.maxOutputTokens), Array(4).fill(questionTokenBudget(11)));
  assert.deepEqual(fake.calls.map((c) => c.batch).sort(), [[1, 4], [2, 4], [3, 4], [4, 4]]);
});

test('a small set stays ONE request (no batch wording), still with an output budget', async () => {
  const fake = fakeGemini();
  const r = await gen(fake).generate(request(5));
  assert.equal(r.questions.length, 5);
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0].batch, null);
  assert.equal(fake.calls[0].maxOutputTokens, questionTokenBudget(6));
});

test('AI_PARALLEL_CALLS caps requests in flight across students', async () => {
  const fake = fakeGemini({ delayMs: 40 });
  const g = gen(fake, { aiParallelCalls: 2 });
  const [a, b] = await Promise.all([g.generate(request(30)), g.generate(request(20))]);
  assert.equal(a.questions.length + b.questions.length, 50);
  assert.equal(fake.stats().maxInFlight, 2);
});

test('the same question from two batches is kept once; the spare question fills the gap', async () => {
  const fake = fakeGemini({ dup: true });
  const r = await gen(fake).generate(request(20));
  const texts = r.questions.map((x) => x.question);
  assert.equal(new Set(texts).size, texts.length, 'no duplicates');
  assert.equal(r.questions.length, 20, 'spares replaced the duplicate');
  assert.equal(dedupeQuestions([mcq('t1', 'A?'), mcq('t1', ' a? ')]).length, 1, 'case and spacing ignored');
});

test('one failed batch is tried again; the set is complete', async () => {
  // The first request (batch 1, model m1) gets a 503; m2 and the others answer.
  const fake = fakeGemini({ failFirst: 1 });
  const r = await gen(fake).generate(request(20));
  assert.equal(r.questions.length, 20);
});

test('createLimiter runs at most N at once, in order', async () => {
  const limit = createLimiter(2);
  let active = 0;
  let peak = 0;
  const order = [];
  await Promise.all([1, 2, 3, 4, 5].map((n) => limit(async () => {
    active++;
    peak = Math.max(peak, active);
    order.push(n);
    await new Promise((r) => setTimeout(r, 10));
    active--;
  })));
  assert.equal(peak, 2);
  assert.deepEqual(order, [1, 2, 3, 4, 5]);
});
