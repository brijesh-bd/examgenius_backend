// Admin content generator from the command line (same service as the admin API).
//
//   npm run generate -- --exam rrb_ntpc --subject quant [--chapter <nodeId>] [--topic <nodeId>,<nodeId>]
//       --type notes,revision,questions --count 20|50|100 --lang hi,en [--skip-existing] [--dry-run]
//
// --dry-run: prints units / items / skipped / AI calls / estimate. Read-only:
// it connects without creating indexes and makes no AI call and no write.
// Without --dry-run the job is stored in content_jobs and run here with
// progress output; everything is saved as draft / pending (publish in the admin).
import { MongoClient } from 'mongodb';

import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { createQuestionTranslator } from '../src/services/questionTranslator.js';
import { CONTENT_LANGS, CONTENT_TYPES, ContentGenerator, UsageMeter, contentConfig, createContentAi } from '../src/services/contentGenerator.js';

export function parseArgs(argv) {
  const out = { skipExisting: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v == null || v.startsWith('--')) throw new Error(`${a} needs a value`);
      return v;
    };
    const list = () => val().split(',').map((s) => s.trim()).filter(Boolean);
    if (a === '--exam') out.examId = val();
    else if (a === '--subject') out.subjectId = val();
    else if (a === '--chapter') out.nodeIds = [...(out.nodeIds ?? []), ...list()];
    else if (a === '--topic') out.nodeIds = [...(out.nodeIds ?? []), ...list()];
    else if (a === '--type') out.types = list();
    else if (a === '--count') out.count = Number(val());
    else if (a === '--lang') out.langs = list();
    else if (a === '--skip-existing') out.skipExisting = true;
    else if (a === '--dry-run') out.dryRun = true;
    else throw new Error(`Unknown option ${a}`);
  }
  if (!out.examId) throw new Error('--exam is required');
  out.types ??= [...CONTENT_TYPES];
  out.langs ??= ['hi', 'en'];
  out.count ??= 20;
  out.nodeIds ??= [];
  const badType = out.types.find((t) => !CONTENT_TYPES.includes(t));
  if (badType) throw new Error(`Unknown --type ${badType} (${CONTENT_TYPES.join(', ')})`);
  const badLang = out.langs.find((l) => !CONTENT_LANGS.includes(l));
  if (badLang) throw new Error(`Unknown --lang ${badLang} (en, hi)`);
  if (![20, 50, 100].includes(out.count)) throw new Error('--count must be 20, 50 or 100');
  return out;
}

const safeUri = (uri) => String(uri).replace(/\/\/[^@/]*@/, '//***@');

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    console.error('Usage: npm run generate -- --exam <id> [--subject <id>] [--chapter <nodeId>] [--topic <id,id>] --type notes,revision,questions --count 20|50|100 --lang hi,en [--skip-existing] [--dry-run]');
    process.exitCode = 1;
    return;
  }
  const request = {
    examId: args.examId, subjectId: args.subjectId ?? null, nodeIds: args.nodeIds,
    types: args.types, count: args.count, langs: args.langs, skipExisting: args.skipExisting,
  };

  if (args.dryRun) {
    // Read-only connection: no index creation, no writes.
    const client = new MongoClient(config.mongo.uri, { serverSelectionTimeoutMS: 10_000 });
    await client.connect();
    try {
      const raw = client.db(config.mongo.db);
      const db = { topicContent: raw.collection('topic_content'), questionBank: raw.collection('questionBank'), contentJobs: raw.collection('content_jobs'), aiUsageDaily: null };
      const content = new ContentGenerator({ db, bank: null, ai: null, config: config.content });
      const { units, leaves, chapters, items } = await content.plan(request);
      const est = content.estimateItems(items, request);
      console.log(`DRY RUN (no AI calls, nothing written) — ${safeUri(config.mongo.uri)}/${config.mongo.db}`);
      console.log(`Request: ${JSON.stringify(request)}`);
      console.log(`Units: ${units.length}`);
      if (leaves.length) console.log(`Notes / questions units (${leaves.length}, student exam-page rows):`);
      for (const u of leaves) console.log(`  ${u.nodeId}  ${u.name}`);
      if (chapters.length) console.log(`Revision units (${chapters.length}, one per chapter, stored under its practice topic):`);
      for (const u of chapters) console.log(`  ${u.nodeId}  ${u.name}${u.chapterId !== u.nodeId ? `  (chapter ${u.chapterId})` : ''}`);
      console.log(`Items: ${items.length}`);
      for (const it of items) console.log(`  ${it.status === 'skipped' ? 'skip ' : 'todo '} ${it.type.padEnd(9)} ${String(it.lang).padEnd(5)} ${it.nodeId}${it.count ? `  (${it.count} questions)` : ''}`);
      console.log(`Skipped: ${items.filter((i) => i.status === 'skipped').length}`);
      console.log(`AI calls: ~${est.aiCalls}   Time: ~${Math.ceil(est.estSeconds / 60)} min (concurrency ${content.cfg.concurrency})   Est. cost: ~$${est.estCostUsd.toFixed(4)}`);
    } finally {
      await client.close();
    }
    return;
  }

  const db = await connectDb(config.mongo);
  try {
    const translator = createQuestionTranslator(config.ai, config.bank);
    const bank = new QuestionBank(db.questionBank, db.sessions, { nearDuplicateThreshold: config.bank.nearDuplicateThreshold, translator, onDemand: config.bank.onDemand });
    const usage = new UsageMeter(db.aiUsageDaily, contentConfig(config.content));
    const ai = createContentAi(config.ai, config.bank, { usage });
    if (!ai) throw new Error('GEMINI_API_KEY is not set: nothing can be generated (use --dry-run to plan).');
    const content = new ContentGenerator({ db, bank, ai, config: config.content });
    const job = await content.createJob(request, { actorId: 'cli' });
    const todo = job.items.filter((i) => i.status === 'queued').length;
    console.log(`Job ${job._id}: ${job.items.length} items, ${todo} to generate, ${job.items.length - todo} skipped`);
    let n = 0;
    const status = await content.runJob(job._id, {
      onProgress: (item) => {
        n++;
        const extra = item.result ? ` ${JSON.stringify(item.result)}` : item.error ? ` — ${item.error}` : '';
        console.log(`[${n}/${todo}] ${item.status.padEnd(6)} ${item.type} ${item.lang} ${item.nodeId}${extra}`);
      },
    });
    const final = await content.getJob(job._id);
    console.log(`Job ${job._id}: ${status}${final.pausedUntil ? ` (resumes after ${final.pausedUntil.toISOString()}; or POST /admin/content/jobs/${job._id}/resume)` : ''}`);
    const u = await usage.summary();
    console.log(`AI usage today: ${u.today.calls} calls, ${u.today.inputTokens} in / ${u.today.outputTokens} out tokens, ~$${u.today.estCostUsd}`);
    console.log('Everything is saved as draft / pending — review and publish in Admin → Content.');
  } finally {
    await db.client.close();
  }
}

// Run only as a script (tests import parseArgs).
if (/generate.js$/.test(process.argv[1] ?? '')) {
  await main();
}
