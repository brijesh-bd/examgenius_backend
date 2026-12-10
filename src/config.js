import crypto from 'node:crypto';
import 'dotenv/config';

const env = process.env;
const isProduction = env.NODE_ENV === 'production';

if (isProduction && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

/** Unset → fallback; "none"/"null" → null (no separate cap). */
const optionalNumber = (v, fallback) =>
  v == null || v === "" ? fallback : ["none", "null"].includes(v) ? null : Number(v);

const list = (v, fallback) =>
  (v ?? fallback)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * Study-notes model order: GEMINI_NOTES_MODELS (or the primary model), plus
 * the optional backup models when GEMINI_NOTES_FALLBACK_ENABLED=true.
 */
export function notesModelList(e = env) {
  const base = list(e.GEMINI_NOTES_MODELS, list(e.GEMINI_MODEL, 'gemini-3.8-flash')[0]);
  if (e.GEMINI_NOTES_FALLBACK_ENABLED !== 'true') return base;
  return [...base, ...list(e.GEMINI_NOTES_FALLBACK_MODELS, 'gemini-3.5-flash')];
}

export const config = {
  port: Number(env.PORT ?? 3000),
  isProduction,
  // Dev fallback: random per boot, so tokens stop working after a restart.
  // Set JWT_SECRET in .env to keep students logged in across restarts.
  jwtSecret: env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  jwtExpiresIn: env.JWT_EXPIRES_IN ?? '30d',
  web: {
    // Browser origins allowed to call the API (comma separated, exact match, no "*").
    // Dev default: the Angular dev server. Production: set CORS_ORIGINS explicitly.
    corsOrigins: list(env.CORS_ORIGINS, isProduction ? '' : 'http://localhost:4200,http://127.0.0.1:4200'),
    // Reverse proxies in front of Node (Nginx = 1). 0 = none.
    trustProxyHops: Number(env.TRUST_PROXY_HOPS ?? 0),
  },
  mongo: {
    uri: env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
    db: env.MONGODB_DB ?? 'examgenius',
  },
  ai: {
    // Google AI Studio (Gemini). Empty → preview mode (sample question bank).
    geminiApiKey: env.GEMINI_API_KEY ?? '',
    // First model is preferred; the rest are tried when it is overloaded.
    geminiModels: [
      ...list(env.GEMINI_MODEL, 'gemini-3.8-flash'),
      ...list(env.GEMINI_FALLBACK_MODELS, 'gemini-3.5-flash-lite,gemini-3.5-flash,gemini-flash-lite-latest'),
    ].filter((m, i, all) => all.indexOf(m) === i),
    // AI Study Notes: own model order. Primary first; Flash-Lite is never
    // used for notes (too shallow) and is removed with a warning.
    // Primary only by default: gemini-3.5-flash stays OFF as a fallback until
    // its availability and note quality are verified and approved. Enable it
    // explicitly with GEMINI_NOTES_MODELS=gemini-3.8-flash,gemini-3.5-flash.
    // Optional backup for notes: GEMINI_NOTES_FALLBACK_ENABLED=true appends
    // GEMINI_NOTES_FALLBACK_MODELS (default gemini-3.5-flash). OFF by default
    // until its note quality is approved.
    notesModels: notesModelList(env)
      .filter((m, i, all) => all.indexOf(m) === i)
      .filter((m) => {
        if (!/lite/i.test(m)) return true;
        console.warn(`GEMINI_NOTES_MODELS: ${m} ignored — Flash-Lite is not used for study notes`);
        return false;
      }),
    // Per-model request timeout.
    timeoutMs: Number(env.AI_TIMEOUT_MS ?? 40_000),
    // Streamed generation (notes): separate limits instead of one timer for
    // the whole stream. firstOutputMs = wait for the first text (per attempt);
    // idleMs = longest silence between chunks once text flows; deadlineMs =
    // overall cap for the whole generation, all attempts and models included.
    stream: {
      firstOutputMs: Number(env.AI_STREAM_FIRST_OUTPUT_MS ?? 120_000),
      idleMs: Number(env.AI_STREAM_IDLE_MS ?? 60_000),
      deadlineMs: Number(env.AI_STREAM_DEADLINE_MS ?? 480_000),
    },
    // Streamed study notes as parallel parts (concept, facts, tricks, examples):
    // ~as long as the longest part instead of all of them. Uses 4 requests per
    // notes instead of 1 (matters on a per-request quota). false = one request.
    // Only .env decides: NOTES_PARALLEL=true after billing is on, false on the free tier.
    notesParallel: /^(1|true|yes|on)$/i.test(String(env.NOTES_PARALLEL ?? 'true').trim()),
    // Question sets: one request per batch of this many questions, batches in
    // parallel (a 40-question set = 4 short requests instead of 1 long one).
    questionBatchSize: Math.max(1, Number(env.AI_QUESTION_BATCH ?? 10)),
    // Most AI requests in flight at once on this server (question batches of
    // all students; notes parts per generation). Low on purpose: Gemini's
    // per-minute limits answer 429 when too many requests start together.
    aiParallelCalls: Math.max(1, Number(env.AI_PARALLEL_CALLS ?? 3)),
    // Student mock tests: when the approved bank is short, write at most this
    // many missing questions with AI (0 = never; the test then needs the bank).
    mockAiTopUpMax: Math.max(0, Number(env.MOCK_AI_TOPUP_MAX ?? 30)),
    // When every model fails, serve labelled sample questions instead of an error.
    fallbackToSamples: (env.AI_FALLBACK_TO_SAMPLES ?? 'true') === 'true',
    // Hard cap per request (any plan); plan limits below are usually lower.
    maxQuestionsPerRequest: Number(env.AI_MAX_QUESTIONS ?? 40),
    generationsPerHour: Number(env.AI_GENERATIONS_PER_HOUR ?? 20),
    // AI Study Notes have their own hourly limit (separate from questions).
    notesPerHour: Number(env.AI_NOTES_PER_HOUR ?? 20),
  },
  // Comma-separated user ids with admin preview (draft outlines).
  adminUserIds: list(env.ADMIN_USER_IDS, ''),
  // Admin content generator (services/contentGenerator.js): notes, quick
  // revision and questions per syllabus leaf, run as background jobs.
  content: {
    worker: (env.CONTENT_WORKER ?? 'on') !== 'off',
    jobPollSeconds: Number(env.CONTENT_JOB_POLL_SECONDS ?? 20),
    // AI calls in flight per job (max 4).
    concurrency: Number(env.CONTENT_CONCURRENCY ?? 2),
    // USD per 1M tokens, for the estimated cost shown to admins (Gemini Flash list prices by default).
    priceInPerM: Number(env.CONTENT_PRICE_IN_PER_M ?? 0.3),
    priceOutPerM: Number(env.CONTENT_PRICE_OUT_PER_M ?? 2.5),
    // Average seconds per AI call, for the time estimate.
    secondsPerCall: Number(env.CONTENT_SECONDS_PER_CALL ?? 25),
    questionBatch: Math.max(1, Number(env.AI_QUESTION_BATCH ?? 10)),
  },
  // Mock Paper Bank background worker (generation jobs + replenishment).
  // Settings per exam stage live in the database (Admin → Paper automation).
  papers: {
    worker: (env.PAPER_WORKER ?? 'on') !== 'off',
    jobPollSeconds: Number(env.PAPER_JOB_POLL_SECONDS ?? 30),
    replenishMinutes: Number(env.PAPER_REPLENISH_MINUTES ?? 30),
  },
  notes: {
    // Show curated outlines that are still drafts (for review in dev only).
    // Admins only: show draft outlines without ?preview=1 (development).
    showDraftOutlines: env.NOTES_SHOW_DRAFT_OUTLINES === 'true',
  },
  // Shared question bank (bilingual records, fixed pool per topic).
  bank: {
    pool: {
      // Target of approved, unique questions per topic (both languages are the
      // same record). Order: admin override (pool_config: topic → subject →
      // default) → subjectCapacity below → defaultCapacity. Once a topic is
      // full the app serves it from the database only (no AI calls).
      defaultCapacity: Number(env.BANK_POOL_DEFAULT ?? 600),
      subjectCapacity: { quant: Number(env.BANK_POOL_QUANT ?? 2000) },
      // Split of each topic's pool by difficulty.
      distribution: { easy: 0.3, medium: 0.4, hard: 0.3 },
    },
    // languageMode per subject (see src/data/subjectLanguage.js): English
    // Language keeps English questions in every test (Hindi explanation for
    // Hindi students); Hindi Language is written in Hindi only. Others: bilingual.
    languageModes: { english: 'english_only', hindi: 'hindi_only' },
    // Same-topic questions at least this similar (word overlap, same numbers)
    // are near-duplicates and are not saved.
    nearDuplicateThreshold: Number(env.BANK_NEAR_DUPLICATE ?? 0.85),
    // Extra translation attempts for questions whose translation failed checks.
    translationRetries: Number(env.BANK_TRANSLATION_RETRIES ?? 2),
    // Serving fallback: a set short of questions in the student's language
    // translates pending ones on the spot, at most this many / this long.
    onDemand: {
      maxQuestions: Number(env.BANK_ON_DEMAND_MAX ?? 15),
      maxMs: Number(env.BANK_ON_DEMAND_MS ?? 20000),
    },
    // Background job: translates every "translation pending" question of the
    // pool (resumable; rate-limited for the AI quota). Live AI only.
    translationWorker: {
      enabled: (env.TRANSLATION_WORKER ?? 'on') !== 'off',
      // Questions per run; one AI request per 10 questions.
      perRun: Number(env.TRANSLATION_WORKER_BATCH ?? 20),
      // Pause between runs (rate limit), and after an AI outage / quota error.
      intervalSeconds: Number(env.TRANSLATION_WORKER_INTERVAL_SECONDS ?? 60),
      backoffSeconds: Number(env.TRANSLATION_WORKER_BACKOFF_SECONDS ?? 900),
    },
  },
  practice: {
    // Countdown given to the student per question.
    secondsPerQuestion: Number(env.SECONDS_PER_QUESTION ?? 60),
    correctMark: 1,
    negativeMark: 0.25,
  },
  // Free vs Pro. Limits are enforced on the server; the app only displays them.
  plans: {
    // Daily limits reset at the student's local midnight (see subscription.js).
    // aiSetsPerDay: AI-generated sets per day (0 = none, null = no separate
    // cap). Bank and AI sets both count toward setsPerDay.
    free: {
      setsPerDay: Number(env.FREE_SETS_PER_DAY ?? 2),
      aiSetsPerDay: optionalNumber(env.FREE_AI_SETS_PER_DAY, 1),
      maxQuestionsPerSet: Number(env.FREE_MAX_QUESTIONS_PER_SET ?? 10),
      // Every generated set is saved to the Library automatically, so saved
      // sets are unlimited by default. Set FREE_MAX_SAVED to cap them again.
      maxSaved: env.FREE_MAX_SAVED ? Number(env.FREE_MAX_SAVED) : null,
      customCount: false,
      // Mock tests have their own daily count (a full mock is far larger than a practice set).
      mocksPerDay: optionalNumber(env.FREE_MOCKS_PER_DAY, 2),
    },
    pro: {
      // Fair use: generous, but caps a runaway AI bill.
      questionsPerDay: Number(env.PRO_QUESTIONS_PER_DAY ?? 300),
      aiSetsPerDay: optionalNumber(env.PRO_AI_SETS_PER_DAY, null),
      maxQuestionsPerSet: Number(env.PRO_MAX_QUESTIONS_PER_SET ?? 40),
      customCount: true,
      mocksPerDay: optionalNumber(env.PRO_MOCKS_PER_DAY, null),
    },
    trialDays: Number(env.TRIAL_DAYS ?? 7),
    // Shown on the Plans screen (prices include GST). Payment is not wired yet.
    offers: [
      { id: "pro_monthly", months: 1, priceInr: 99 },
      { id: "pro_quarterly", months: 3, priceInr: 249 },
      { id: "pro_yearly", months: 12, priceInr: 499, popular: true },
    ],
  },
};

/** Gemini live mode is on when a key is configured. */
export const aiMode = (cfg = config) => (cfg.ai.geminiApiKey ? 'live' : 'preview');
