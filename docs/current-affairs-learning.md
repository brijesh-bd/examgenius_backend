# Current Affairs learning — API and operations

Code: `src/services/currentAffairs.js` (records, selection), `src/services/caLearning.js`
(generation, shared cache, admin). Tests: `test/currentAffairs.test.js`, `test/caLearning.test.js`.
All routes are under `/api/v1` and need `Authorization: Bearer <jwt>`; `/admin/*` routes need an admin.

## Selection (shared by listing, counts and generation)

| Parameter | Meaning |
|---|---|
| `examId` | Exam; filters by its family (railway / ssc / banking) |
| `year` + `month` (+ `week`) | One month; `week` 1–5 = days 1–7, 8–14, 15–21, 22–28, 29–31 (unchanged since v1) |
| `months` | Several months, `YYYY-MM,YYYY-MM`, at most 12 |
| `from` + `to` | Date range `YYYY-MM-DD`, inclusive, `from ≤ to`, at most 366 days |
| *(none of the above)* | The latest six months (a moving view; older months stay in the archive) |
| `category` | One of the 15 category ids |
| `topic` | Exact topic |
| `q` | Text search (title EN/HI, topic, key facts) |

Only one period kind per request (400 `BAD_QUERY` otherwise). Only `verified` records are ever matched.

## Endpoints

### Records (existing, extended)
- `GET /current-affairs/categories` → `{ categories, windowMonths }`
- `GET /current-affairs/months?examId=` → `{ window: [{year, month, count, weeks}], archive: [...] }`
- `GET /current-affairs?<selection>&language=en|hi&page=1&pageSize=20` → `{ items, total, page, pageSize }`
- **New** `GET /current-affairs/selection?<selection>` →
  ```json
  { "selection": { "examId": "ssc_cgl", "family": "ssc", "period": { "kind": "month", "year": 2026, "month": 11 }, "category": null, "topic": null, "q": null },
    "total": 3,
    "topics": [{ "id": "Monetary Policy", "count": 1 }],
    "categories": [{ "id": "banking_financial", "count": 2 }] }
  ```

### Learning actions (new)
Body for all four:
```json
{ "examId": "ssc_cgl", "language": "en", "selection": { "year": 2026, "month": 11, "category": "banking_financial" },
  "count": 10, "requestKey": "ca-practice-1733222222-123" }
```
A period is required (`PERIOD_REQUIRED` for the six-month window). `count` applies to practice/mock (5–100, plan limits apply).

| Route | Response |
|---|---|
| `POST /current-affairs/learn/notes` | `201 { source: "ai"\|"cache"\|"saved", note: <Study Note>, sources: [...] }` — the student's own Study Note (Library, bookmark, personal note); "Source references" section appended by the server |
| `POST /current-affairs/learn/revision` | `200 { source, copy: <Quick Revision copy>, sources }` — opened in the existing reader |
| `POST /current-affairs/learn/practice` | `201 { source, session: <practice session, no answers>, sources }` — saved to the Library as a set |
| `POST /current-affairs/learn/mock` | `201 { source, session: <mock session>, sources }` — counts toward `mocksPerDay` |
| `GET /current-affairs/learn/status?type=notes&language=en&<selection>` | `{ state: "none"\|"generating"\|"ready"\|"failed"\|"invalidated"\|"unavailable", total }` |

`sources` items: `{ ref: "R1", recordId, publishedOn, category, topic, title, verifiedAt, sources: [{ url, publisher, primary }] }`.
Stored practice/mock questions keep `sourceRecordIds`.

Errors (JSON `{ error, code, details? }`):

| Status | Code | When |
|---|---|---|
| 400 | `BAD_QUERY`, `UNKNOWN_EXAM`, `PERIOD_REQUIRED` | Invalid selection |
| 404 | `CA_NO_RECORDS` | No verified records for the selection |
| 422 | `CA_INSUFFICIENT_RECORDS` | Fewer than notes 1 / revision 1 / practice 2 / mock 3 records |
| 422 | `CA_SELECTION_TOO_LARGE` | More than 40 records (narrow the selection) |
| 409 | `CA_NO_NEW_QUESTIONS` | The student already had every question of this pool |
| 202 | `CA_GENERATING` | Another request is still generating the same content (after a short wait) |
| 403 | `DAILY_SETS`, `SET_SIZE`, `DAILY_MOCKS` | Plan limits |
| 429 | `NOTES_HOURLY` | AI generation quota |
| 502/503 | `AI_INCOMPLETE`, `AI_TRUNCATED`, `AI_OVERLOADED`, `AI_TIMEOUT`, `AI_QUOTA_EXHAUSTED`, `AI_NOT_CONFIGURED` | AI failures (nothing saved) |
| 401 / 403 | — / `FORBIDDEN` | Not logged in / not an admin |

### Admin (existing + new)
- `POST /admin/current-affairs` (draft; https source + publisher required; duplicates → 409 `DUPLICATE`)
- `GET /admin/current-affairs?status=draft|verified|rejected`
- `POST /admin/current-affairs/:id/review` `{ action: "verify"|"reject", comment? }`
- **New** `GET /admin/current-affairs/content?status=&type=` — shared content entries (without content)
- **New** `POST /admin/current-affairs/content/:key/invalidate` `{ reason }` — marks the entry invalidated and writes an audit row; the next student request regenerates it.

## MongoDB

| Collection | Purpose | Indexes |
|---|---|---|
| `current_affairs` | Records (existing) | `{status, monthKey, week, category, publishedOn}`, `{urlKeys}`, `{titleKey}`, **new** `{status, publishedOn}` (date ranges) |
| `ca_content` (new) | Shared generated content. `_id` = cache key (unique). Fields: `type` (notes / revision / questions), `family`, `selection`, `language`, `fingerprint`, `recordIds`, `schemaVersion`, `promptVersion`, `status` (generating / ready / failed / invalidated), `owner`, `lockUntil`, `content`, `sources`, `model`, `label`, timestamps | `{status, type, updatedAt}`, `{status, lockUntil}` |
| `ca_content_audit` (new) | Admin invalidations: `{action, key, adminId, reason, found, at}` | `{key, at}` |

Student data stays where it was: notes in `study_notes` (own copy per student), sessions in `practice_sessions`, Library sets in `library_sets`.

## Cache and concurrency

1. Key = sha256 of schema version, prompt version, content type (practice and mock share one question pool), exam family, normalised period, category, topic, search text, language and the **source fingerprint** (sha256 of the matching records' ids + verification times).
2. `ready` entry → returned (`source: "cache"`; a student's own saved note → `"saved"`).
3. Otherwise claim atomically: `insertOne({_id: key, status: "generating", owner, lockUntil})`; on duplicate key, a conditional `findOneAndUpdate` takes over only `failed`, `invalidated` or expired-lock entries. No "findOne then insert".
4. A request that cannot claim polls for up to 20 s, then answers 202 `CA_GENERATING`.
5. The owner loads the verified records, calls the AI, validates, and saves with `status: "ready"` only while it still owns the lock. On any error the entry becomes `failed` (lock released) and the error is returned.
6. A newly verified or re-verified record changes the fingerprint → a new key → new content. Old entries are kept; notes and sessions already given to students are their own copies, so they never change under them.

## Grounding

Records are sent as `[R1]…[Rn]` with date, category, topic, title, summary (Hindi when available and requested), key facts and publishers. The prompt forbids time-sensitive facts not in the records and previous-year claims. Validation keeps only key points, revision facts, exam points and questions that cite a valid R-number; drops unknown references and "PYQ / asked in …" claims; requires Devanagari for Hindi; rejects output that is too thin (nothing saved).

## AI provider and fallback

Uses the existing `GeminiJsonClient` and configuration: `GEMINI_NOTES_MODELS` then `GEMINI_MODELS` as fallbacks, `AI_TIMEOUT_MS` (at least 180 s is used). Per model: one retry with jitter for transient errors (429 rate limit, 500/502/503, timeouts, network); a per-model daily quota moves to the next model; a project-wide quota or a bad request stops. If every model is overloaded, two more rounds after ~4 s and ~10 s (+ jitter; `caOverloadWaitsMs`). Invalid output is not retried beyond that. API keys and provider bodies never reach the app; errors are mapped to the codes above. Logs: `[ca-learn] <type> key=… source=ai model=… ms=… tokens in/out=…` and failures with their code.

## Staging deployment

1. Deploy the backend branch; no migration is needed (collections and indexes are created at start-up by `connectDb`).
2. Set `GEMINI_API_KEY` (and model lists if they differ). Optional: `FREE_MOCKS_PER_DAY`, `PRO_MOCKS_PER_DAY`.
3. Make an admin (`role: "admin"` on the user, or `ADMIN_USER_IDS`), add and verify a few dated records with real https sources.
4. Smoke test: `GET /current-affairs/selection?...` shows the count; generate notes twice from two accounts (second is `cache`); verify one more record and generate again (new content).
5. Build the app with `--dart-define=API_BASE_URL=<staging>/api/v1`.
