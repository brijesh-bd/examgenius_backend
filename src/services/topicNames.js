import { examCatalog } from '../data/examCatalog.js';
import { topicIndex } from './examService.js';
import { setTopicNameHi, setTopicNamesHi } from './localNames.js';
import { callGeminiJson } from './questionGenerator.js';

/**
 * Hindi names of practice topics (collection `topic_names`):
 *   { _id: topicId, en, subjectId, hi, status: 'needs_review' | 'approved',
 *     source: 'ai' | 'admin', model, updatedAt, reviewedBy, reviewedAt }
 *
 * Missing names are translated ONCE by AI (standard SSC / Banking / Railway
 * Hindi paper terminology) and marked "needs_review"; an admin checks or edits
 * them (status → approved). An approved name is never overwritten by AI.
 */
export class TopicNameStore {
  constructor(col) {
    this.col = col;
  }

  /** Loads every Hindi name into the shared cache (localNames.js). */
  async refresh() {
    const rows = await this.col.find({}, { projection: { hi: 1 } }).toArray();
    setTopicNamesHi(rows.map((r) => [r._id, r.hi]));
    return rows.length;
  }

  async list({ status = null, subjectId = null, page = 1, pageSize = 50 } = {}) {
    const f = {};
    if (status) f.status = status;
    if (subjectId) f.subjectId = subjectId;
    const [total, items] = await Promise.all([
      this.col.countDocuments(f),
      this.col.find(f).sort({ subjectId: 1, _id: 1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    return { total, page, pageSize, items: items.map(({ _id, ...r }) => ({ topicId: _id, ...r })) };
  }

  /** Admin edit / approval. */
  async set(topicId, hi, actorId) {
    const now = new Date();
    // Any known topic can be named by hand, also before the AI draft exists.
    const topic = allTopics().find((t) => t.id === topicId);
    if (!topic && !(await this.col.findOne({ _id: topicId }))) return null;
    const r = await this.col.findOneAndUpdate(
      { _id: topicId },
      {
        $set: { hi: hi.trim(), status: 'approved', source: 'admin', reviewedBy: actorId, reviewedAt: now, updatedAt: now },
        ...(topic ? { $setOnInsert: { en: topic.en, subjectId: topic.subjectId } } : {}),
      },
      { upsert: true, returnDocument: 'after' },
    );
    if (r) setTopicNameHi(topicId, r.hi);
    return r;
  }

  /** Topics that have no Hindi name yet. */
  async missing(topics = allTopics()) {
    const have = new Set((await this.col.find({ hi: { $type: 'string' } }, { projection: { _id: 1 } }).toArray()).map((r) => r._id));
    return topics.filter((t) => !have.has(t.id));
  }

  /** AI names (needs review); never replaces an approved name. */
  async saveAi(entries, model) {
    const now = new Date();
    let n = 0;
    for (const e of entries) {
      const r = await this.col.updateOne(
        { _id: e.id, status: { $ne: 'approved' } },
        { $set: { en: e.en, subjectId: e.subjectId, hi: e.hi, status: 'needs_review', source: 'ai', model, updatedAt: now } },
        { upsert: true },
      ).catch((err) => (err?.code === 11000 ? { modifiedCount: 0 } : Promise.reject(err)));
      const changed = (r.upsertedCount ?? 0) + (r.modifiedCount ?? 0);
      n += changed;
      // Only when stored: an approved name stays what students see.
      if (changed) setTopicNameHi(e.id, e.hi);
    }
    return n;
  }
}

/** Every practice topic of every exam: { id, en, subjectId } (unique ids). */
export function allTopics() {
  const out = new Map();
  for (const c of examCatalog) {
    for (const e of c.exams) {
      for (const [id, { topic, subject }] of topicIndex(e.id)) if (!out.has(id)) out.set(id, { id, en: topic.name, subjectId: subject.id });
    }
  }
  return [...out.values()];
}

const SCHEMA = {
  type: 'OBJECT',
  properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, hi: { type: 'STRING' } }, required: ['id', 'hi'] } } },
  required: ['items'],
};

const SYSTEM = `You name syllabus topics in Hindi exactly as the official Hindi versions of SSC, IBPS / SBI and RRB papers and syllabus notices do.
- Standard exam terminology, not word-by-word translation: "Time and Work" → "समय और कार्य", "Profit and Loss" → "लाभ और हानि", "Simple Interest" → "साधारण ब्याज", "Coding-Decoding" → "कूट-भाषा", "Blood Relations" → "रक्त संबंध", "Syllogism" → "न्याय निगमन".
- Keep abbreviations and names that Hindi papers keep in English (DBMS, CPU, RBI, GDP, IT).
- English Language section topics keep a Hindi description of the English topic (e.g. "Reading Comprehension" → "अपठित गद्यांश (Reading Comprehension)").
- Return one item per input id, same id.`;

/** Translates [topics] ({ id, en, subjectId }) to Hindi names with Gemini. */
export async function translateTopicNames(topics, aiConfig, { fetchImpl = fetch, log = console, batchSize = 40 } = {}) {
  const out = [];
  let model = null;
  for (let i = 0; i < topics.length; i += batchSize) {
    const batch = topics.slice(i, i + batchSize);
    const prompt = `Hindi names for these topics:\n${JSON.stringify(batch.map((t) => ({ id: t.id, subject: t.subjectId, name: t.en })))}`;
    let raw = null;
    for (const m of aiConfig.geminiModels) {
      try {
        raw = await callGeminiJson({ apiKey: aiConfig.geminiApiKey, model: m, timeoutMs: aiConfig.timeoutMs, fetchImpl, log, system: SYSTEM, prompt, schema: SCHEMA, temperature: 0.2 });
        model = m;
        break;
      } catch (err) {
        if (err.quotaExhausted) throw err;
        log.warn?.(`[topic-names] ${m} failed (${err.message})`);
      }
    }
    if (!raw) throw new Error('AI unavailable for topic names');
    const byId = new Map((raw.items ?? []).map((x) => [x.id, String(x.hi ?? '').trim()]));
    for (const t of batch) {
      const hi = byId.get(t.id);
      // Must be Hindi (Devanagari) text.
      if (hi && /[ऀ-ॿ]/.test(hi)) out.push({ ...t, hi });
    }
  }
  return { names: out, model };
}
