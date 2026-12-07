import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { applyTrustProxy, corsMiddleware } from '../src/services/webAccess.js';

async function serve(app, fn) {
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

function corsApp(origins) {
  const app = express();
  app.use(corsMiddleware(origins));
  app.get('/x', (_req, res) => res.json({ ok: true }));
  return app;
}

const ORIGINS = ['http://localhost:4200', 'https://app.example.com/'];

test('requests without Origin (Flutter app, curl) pass unchanged', () =>
  serve(corsApp(ORIGINS), async (base) => {
    const r = await fetch(`${base}/x`);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  }));

test('allowed origin gets its own origin back, never "*"', () =>
  serve(corsApp(ORIGINS), async (base) => {
    const r = await fetch(`${base}/x`, { headers: { origin: 'https://App.Example.com' } });
    assert.equal(r.headers.get('access-control-allow-origin'), 'https://App.Example.com');
    assert.match(r.headers.get('access-control-expose-headers'), /X-Request-Id/i);
  }));

test('unknown origin gets no CORS header', () =>
  serve(corsApp(ORIGINS), async (base) => {
    const r = await fetch(`${base}/x`, { headers: { origin: 'https://evil.example' } });
    assert.equal(r.headers.get('access-control-allow-origin'), null);
  }));

test('preflight for an allowed origin allows Authorization', () =>
  serve(corsApp(ORIGINS), async (base) => {
    const r = await fetch(`${base}/x`, {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:4200',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization,content-type',
      },
    });
    assert.equal(r.status, 204);
    assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:4200');
  }));

test('empty allowlist blocks every browser origin', () =>
  serve(corsApp([]), async (base) => {
    const r = await fetch(`${base}/x`, { headers: { origin: 'http://localhost:4200' } });
    assert.equal(r.headers.get('access-control-allow-origin'), null);
  }));

test('trust proxy is a hop count, unset for 0/invalid', () => {
  const a = express();
  applyTrustProxy(a, 1);
  assert.equal(a.get('trust proxy'), 1);
  for (const v of [0, undefined, 'abc', -1, 1.5]) {
    const b = express();
    applyTrustProxy(b, v);
    assert.equal(b.get('trust proxy'), false);
  }
});
