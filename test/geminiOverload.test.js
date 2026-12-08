// Gemini 503 "model overloaded": whole-list retry rounds (opt-in) and Quick
// Revision's extended fallback list (notes models, then the other configured models).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { GeminiJsonClient } from '../src/services/geminiClient.js';

const ok = (json) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] }, finishReason: 'STOP' }] }), { status: 200 });
const busy = () => new Response(JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE', message: 'The model is overloaded. Please try again later.' } }), { status: 503 });
const quota = () => new Response(JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded for project' } }), { status: 429 });

function client(responder) {
  const calls = [];
  const sleeps = [];
  const c = new GeminiJsonClient({
    apiKey: 'k',
    timeoutMs: 1000,
    log: { warn() {}, error() {} },
    sleep: async (ms) => sleeps.push(ms),
    fetchImpl: async (url) => {
      const model = url.split('/models/')[1].split(':')[0];
      calls.push(model);
      return responder(model, calls.length);
    },
  });
  return { c, calls, sleeps };
}
const args = { label: 't', systemPrompt: 's', prompt: 'p', schema: { type: 'OBJECT' } };

test('every model overloaded → waits, tries the whole list again, succeeds', async () => {
  // Round 1: both models 503 (each retried once); round 2: second model answers.
  const { c, calls, sleeps } = client((model, n) => (n <= 4 ? busy() : model === 'm2' ? ok({ a: 1 }) : busy()));
  const r = await c.generate({ ...args, models: ['m1', 'm2'], overloadWaitsMs: [5000, 12000] });
  assert.deepEqual(r.json, { a: 1 });
  assert.equal(r.model, 'm2');
  assert.deepEqual(calls, ['m1', 'm1', 'm2', 'm2', 'm1', 'm1', 'm2']);
  assert.ok(sleeps.includes(5000), 'waited before the second round');
});

test('still overloaded after the last round → the overload error (no endless retry)', async () => {
  const { c, calls } = client(() => busy());
  await assert.rejects(c.generate({ ...args, models: ['m1'], overloadWaitsMs: [1, 1] }), (e) => e.transient === true);
  assert.equal(calls.length, 6, '3 rounds × (1 try + 1 retry)');
});

test('without overloadWaitsMs (other features) behaviour is unchanged: one pass only', async () => {
  const { c, calls } = client(() => busy());
  await assert.rejects(c.generate({ ...args, models: ['m1', 'm2'] }));
  assert.equal(calls.length, 4);
});

test('quota exhaustion is never retried by overload rounds (no known short wait → no backoff)', async () => {
  const { c, calls } = client(() => quota());
  await assert.rejects(c.generate({ ...args, models: ['m1'], overloadWaitsMs: [1, 1] }), (e) => e.quotaExhausted === true);
  assert.equal(calls.length, 1);
});

test('a used-up DAILY quota is never waited for: the next model is tried at once', async () => {
  const daily = () => new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', message: 'quota', details: [
    { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '20', quotaDimensions: { model: 'x' } }] },
    { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '8000s' },
  ] } }), { status: 429 });
  let n = 0;
  const { c, calls } = client(() => (n++ === 0 ? daily() : ok({ a: 1 })));
  const r = await c.generate({ ...args, models: ['daily-a', 'daily-b'] });
  assert.equal(calls.length, 2, 'no wait on the used-up model');
  assert.equal(r.model, 'daily-b');
});

test('Quick Revision tries the notes models first, then the other configured models', async () => {
  const { createRevisionGenerator } = await import('../src/services/quickRevision.js');
  const seen = [];
  const gen = createRevisionGenerator(
    { geminiApiKey: 'k', notesModels: ['notes-a', 'notes-b'], geminiModels: ['notes-a', 'lite-c'], revisionOverloadWaitsMs: [] },
    {
      log: { warn() {}, error() {} },
      fetchImpl: async (url) => {
        seen.push(url.split('/models/')[1].split(':')[0]);
        return busy();
      },
    },
  );
  await assert.rejects(gen.generate({ exam: { name: 'E' }, subject: { name: 'S' }, chapter: 'C', scope: '- C', language: 'en', kind: 'general' }));
  assert.deepEqual([...new Set(seen)], ['notes-a', 'notes-b', 'lite-c'], 'no duplicates; configured models only');
});
