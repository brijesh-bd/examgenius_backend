// Sends "hello" to every configured Gemini model and prints the real status.
// The API key is never printed (only whether it is set).
//   node --env-file=.env scripts/gemini-hello.js
import { config } from '../src/config.js';

const key = config.ai.geminiApiKey;
console.log(`GEMINI_API_KEY: ${key ? `set (${key.length} chars)` : 'MISSING'}`);
const models = [...new Set([...config.ai.notesModels, ...config.ai.geminiModels])];
for (const model of models) {
  const t0 = Date.now();
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with {"reply":"hello"}' }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { reply: { type: 'STRING' } }, required: ['reply'] } },
      }),
    });
    const body = await res.json().catch(() => ({}));
    const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
    const quota = (body?.error?.details ?? []).find((d) => String(d['@type']).endsWith('QuotaFailure'))?.violations?.[0];
    const retry = (body?.error?.details ?? []).find((d) => String(d['@type']).endsWith('RetryInfo'))?.retryDelay;
    console.log(JSON.stringify({ model, status: res.status, ms: Date.now() - t0, ok: res.ok, reply: res.ok ? text : undefined,
      error: res.ok ? undefined : `${body?.error?.status}: ${String(body?.error?.message ?? '').split('\n')[0].slice(0, 160)}`,
      quotaId: quota?.quotaId, limit: quota?.quotaValue, retryDelay: retry }));
  } catch (err) {
    console.log(JSON.stringify({ model, network: err.message }));
  }
}
