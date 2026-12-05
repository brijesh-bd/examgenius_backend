# Deploying AI streaming (Nginx + PM2)

How to run the ExamGenius API behind Nginx and PM2 so that AI Study Notes
stream to the app section by section instead of arriving all at once.

> Nothing here has been applied to the live VPS. Review it, test it on staging,
> then apply it yourself.

## 1. What has to stream

| Route | Type | Longest normal duration |
|---|---|---|
| `POST /api/v1/notes/generate/stream` | Server-Sent Events (SSE) | up to `AI_STREAM_DEADLINE_MS` (8 min) + saving |
| `POST /api/v1/notes/generate` | JSON (older app builds) | up to 6 min |
| `POST /api/v1/notes/sections/generate`, `/revision/generate` | JSON | 2–4 min |
| `POST /api/v1/questions/generate` | JSON | up to 3 min |

The SSE route already sends:

- `Content-Type: text/event-stream`
- `Cache-Control: no-cache, no-transform`
- `X-Accel-Buffering: no`, which asks Nginx not to buffer this response
- a `: ping` comment every 15 s, which keeps the connection alive

Nginx still needs the settings below: some setups ignore `X-Accel-Buffering`,
and gzip or a short `proxy_read_timeout` can still hold or cut the stream.

## 2. Nginx

Put this inside the existing `server { … }` block for the API domain, **before**
the general `location /api/` block. Nginx uses the longest matching prefix, so
the order does not matter for correctness, but keeping it first is clearer.

```nginx
# Streamed AI Study Notes (SSE): no buffering, no compression, long reads.
location /api/v1/notes/generate/stream {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-Id $request_id;   # joins Nginx and app logs

    proxy_buffering off;          # send every event as soon as Node writes it
    proxy_cache off;
    gzip off;                     # compression buffers small SSE events
    chunked_transfer_encoding on;

    # Longer than the server's own generation deadline (8 min) + saving.
    proxy_read_timeout 600s;
    proxy_send_timeout 600s;
    send_timeout 600s;
}

# Long non-streamed AI calls (older app builds, sections, revision, questions).
location ~ ^/api/v1/(notes/generate|notes/sections/generate|revision/generate|questions/generate)$ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-Id $request_id;
    proxy_read_timeout 420s;
    proxy_send_timeout 420s;
}
```

If the API sits behind Cloudflare or another proxy as well, check that proxy's
idle and read timeouts for the stream route too. Cloudflare, for example,
returns an error (524) when the origin sends nothing for about 100 s. The 15 s
ping prevents that, so keep it.

### Check it

```bash
sudo nginx -t && sudo systemctl reload nginx

# Events should print one by one while the notes are written, not all at the end.
curl -N -X POST https://<api-domain>/api/v1/notes/generate/stream \
  -H "Authorization: Bearer <test-user-token>" \
  -H "Content-Type: application/json" \
  -d '{"examId":"rrb_group_d","nodeId":"<leaf node id>","language":"en","protocol":2,"requestKey":"curl-test-0001"}'
```

`-N` turns off curl's own buffering. If every `event:` appears together at the
very end, something is still buffering. Usually that is `proxy_buffering`, gzip,
or a CDN in front.

## 3. PM2

Example `ecosystem.config.cjs`. Change the paths and the instance count to
match the VPS.

```js
module.exports = {
  apps: [
    {
      name: 'examgenius-api',
      script: 'src/server.js',
      cwd: '/var/www/examgenius_backend',
      instances: 1,              // see "More than one instance" below
      exec_mode: 'fork',
      max_memory_restart: '600M',
      // Time PM2 waits after SIGTERM before killing the process. The server
      // currently exits at once on SIGTERM, so this only matters once a
      // graceful shutdown is added (see Restarts).
      kill_timeout: 30000,
      listen_timeout: 15000,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        // Stream limits (defaults shown; see section 4).
        AI_STREAM_FIRST_OUTPUT_MS: 120000,
        AI_STREAM_IDLE_MS: 60000,
        AI_STREAM_DEADLINE_MS: 480000,
        // Notes backup model: OFF until its quality is approved.
        GEMINI_NOTES_FALLBACK_ENABLED: 'false',
      },
    },
  ],
};
```

Keep secrets (`GEMINI_API_KEY`, `JWT_SECRET`, `MONGODB_URI`) in the server's
`.env`, not in this file.

```bash
pm2 start ecosystem.config.cjs   # or: pm2 reload examgenius-api
pm2 save
pm2 logs examgenius-api --lines 200
```

**More than one instance.** The API supports several processes. A MongoDB
lease makes sure only one process calls the AI for a given topic, and the
others wait for its shared copy. However, a student who joins while another
process is generating sees the notes only when they are finished, not section
by section. With one process (or sticky sessions) everyone sees the live
sections.

**Restarts.** `pm2 reload` or `restart` stops the process, and any notes still
being generated are lost. The app shows "connection interrupted" and Retry
starts again. Restart outside busy hours. See Remaining limitations in the
implementation report.

## 4. AI settings (environment)

| Variable | Default | Meaning |
|---|---|---|
| `GEMINI_MODEL` | `gemini-3.8-flash` | Primary model |
| `GEMINI_NOTES_MODELS` | primary model | Model order for study notes |
| `GEMINI_NOTES_FALLBACK_ENABLED` | `false` | `true` adds the notes backup model(s) after the list above |
| `GEMINI_NOTES_FALLBACK_MODELS` | `gemini-3.5-flash` | Backup model(s) for notes, used only when enabled |
| `AI_STREAM_FIRST_OUTPUT_MS` | `120000` | Longest wait for the first text from the AI, per attempt. Nothing was produced yet, so the next attempt or model may answer |
| `AI_STREAM_IDLE_MS` | `60000` | Longest gap between chunks once text is flowing. Exceeding it ends the generation; it is not retried, to avoid a second paid call |
| `AI_STREAM_DEADLINE_MS` | `480000` | Overall cap for one streamed generation, all attempts and models included |
| `AI_TIMEOUT_MS` | `40000` | Timeout for non-streamed calls (raised to at least 180 s for notes) |

The app stops waiting after 10 minutes (`kNotesStreamMaxDuration`). If you
raise `AI_STREAM_DEADLINE_MS` above about 9 minutes, raise that value too, as
well as `proxy_read_timeout`.

## 5. Logs

Every AI generation writes one JSON line (`event: "ai_generation"`) with:

- `requestId`, `op`, `mode` (stream / json)
- `model`, `primaryModel`, `attempts`, `retries`, `fallbackUsed`, `modelsTried`
- `firstOutputMs`, `durationMs`, `tokens` (input / output / cached / thoughts)
- on failure: `code`, `httpStatus`, `stage`

Every streamed notes request also writes `event: "notes_stream"` with:

- `outcome` and `source` (ai / cache / saved / joined)
- `saved`, `generated`, `cached`, `clientConnected`
- timings

Prompts, API keys, tokens and student details are never logged.

```bash
# All failed AI calls today, with their codes:
pm2 logs examgenius-api --raw --nostream --lines 5000 | grep '"event":"ai_generation"' | grep '"outcome":"error"'
# One request end to end (the id is in the X-Request-Id response header):
pm2 logs examgenius-api --raw --nostream --lines 5000 | grep '<request id>'
```
