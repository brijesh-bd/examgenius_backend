import cors from 'cors';

/**
 * Browser access for the web app (CORS allowlist + proxy hops).
 *
 * - Requests WITHOUT an Origin header (the Flutter app, curl, server-to-server)
 *   are not browser cross-origin calls, so CORS does not apply: they pass as before.
 * - Browser requests get CORS headers only when their Origin is on the allowlist.
 *   Any other origin gets no Access-Control-Allow-Origin, so the browser blocks
 *   it. There is no "*" wildcard.
 */
export function corsMiddleware(origins = []) {
  const allowed = new Set(origins.map(normalizeOrigin).filter(Boolean));
  return cors({
    origin: (origin, cb) => cb(null, !origin || allowed.has(normalizeOrigin(origin))),
    // Lets browser code read the id that support needs to find a request in the logs.
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });
}

/** "https://App.Example.com/" → "https://app.example.com" */
export function normalizeOrigin(o) {
  return String(o ?? '').trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * Number of reverse proxies in front of the app (Nginx = 1). Always a hop count,
 * never `true`, so clients cannot spoof their IP through X-Forwarded-For.
 * 0 leaves Express's default (no proxy trusted).
 */
export function applyTrustProxy(app, hops) {
  const n = Number(hops);
  if (Number.isInteger(n) && n > 0) app.set('trust proxy', n);
}
