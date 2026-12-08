// Hindi names of practice topics, translated ONCE by AI and marked
// "needs_review" for admins (Admin → topic names). Approved names are kept.
//
//   npm run translate-topic-names          report only (how many are missing)
//   npm run translate-topic-names -- --run translate the missing ones (needs GEMINI_API_KEY)
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { TopicNameStore, allTopics, translateTopicNames } from '../src/services/topicNames.js';

const run = process.argv.includes('--run');
const db = await connectDb(config.mongo);
try {
  const store = new TopicNameStore(db.db.collection('topic_names'));
  const all = allTopics();
  const missing = await store.missing(all);
  const review = await db.db.collection('topic_names').countDocuments({ status: 'needs_review' });
  console.log(`Database: ${config.mongo.db}`);
  console.log(`Topics: ${all.length}; without a Hindi name: ${missing.length}; waiting for review: ${review}`);
  if (!run) {
    console.log('Report only. Use --run to translate the missing names.');
  } else if (missing.length) {
    if (!config.ai.geminiApiKey) throw new Error('GEMINI_API_KEY is not set: translation needs live AI.');
    const { names, model } = await translateTopicNames(missing, config.ai);
    const saved = await store.saveAi(names, model);
    console.log(`Translated ${names.length}, saved ${saved} (status needs_review). Not translated: ${missing.length - names.length}.`);
  }
} catch (err) {
  console.error(`FAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.client?.close?.();
}
