import { BANK_PATTERNS } from '../data/syllabusTrees/index.js';
import { examCatalog } from '../data/examCatalog.js';
import { topicIndex } from './examService.js';

/**
 * Question-pool capacity for the shared bank (collection `pool_config`).
 *
 * A pool = exam × topic × language × difficulty (× stage when the request has
 * one). Only APPROVED, non-duplicate questions count. Capacity is a target for
 * routine AI generation, never a delete limit: when a pool is full the app
 * serves stored questions, and extra AI questions go to the admin queue.
 *
 * Config lookup (first match wins): `topic:<topicId>` → `subject:<subjectId>`
 * → `default`. Seeded default: Maths (`quant`) = 2,000 per topic, split
 * 30 / 40 / 30 (easy / medium / hard). Other subjects have no target until an
 * admin sets one (generation is then unlimited, as before).
 */
export const DEFAULT_POOL_CONFIG = Object.freeze({
  'subject:quant': { capacity: 2000, distribution: { easy: 0.3, medium: 0.4, hard: 0.3 } },
  default: { capacity: null, distribution: { easy: 0.3, medium: 0.4, hard: 0.3 } },
});

/** Approved, canonical (not a duplicate of another record). */
export const COUNTABLE = { status: 'approved', duplicateOf: null };

/** Difficulty labels the student sees ↔ stored values (stored values unchanged). */
export const DIFFICULTY_LABELS = { easy: 'Easy', medium: 'Intermediate', hard: 'Advanced' };

/** Exam ids whose syllabus contains this topic id (one canonical record, many exams). */
export function examsForTopic(topicId) {
  const out = [];
  for (const c of examCatalog) for (const e of c.exams) if (topicIndex(e.id).has(topicId)) out.push(e.id);
  return out;
}

/**
 * Stages of an exam, from its official pattern only (none invented). Exams
 * without a recorded pattern have no stages → the app shows no stage picker.
 */
export function examStages(examId) {
  const p = BANK_PATTERNS[examId];
  if (!p) return [];
  return p.stages
    .filter((s) => s.id !== 'interview')
    .map((s) => ({ id: s.id, name: s.name, verified: Boolean(p.verified) }));
}

export class BankPools {
  /** @param {{poolConfig: import('mongodb').Collection, bank: import('mongodb').Collection}} cols */
  constructor({ poolConfig, bank }) {
    this.cfg = poolConfig;
    this.bank = bank;
    // Per-pool lock: count + insert are serialised so parallel generations
    // cannot approve past capacity (single API process; see report).
    this.locks = new Map();
  }

  async configFor({ topicId, subjectId }) {
    const ids = [`topic:${topicId}`, subjectId ? `subject:${subjectId}` : null, 'default'].filter(Boolean);
    const rows = await this.cfg.find({ _id: { $in: ids } }).toArray();
    const byId = new Map(rows.map((r) => [r._id, r]));
    for (const id of ids) {
      const c = byId.get(id) ?? DEFAULT_POOL_CONFIG[id];
      if (c) return { scope: id, capacity: c.capacity ?? null, distribution: c.distribution ?? DEFAULT_POOL_CONFIG.default.distribution };
    }
    return { scope: 'default', ...DEFAULT_POOL_CONFIG.default };
  }

  /** Target for one difficulty (capacity × share); null = no target. */
  static targetFor(config, difficulty) {
    if (config.capacity == null) return null;
    if (!difficulty || difficulty === 'mixed') return config.capacity;
    return Math.round(config.capacity * (config.distribution[difficulty] ?? 0));
  }

  static poolFilter({ examId, topicId, language, difficulty, stage }) {
    const f = { ...COUNTABLE, source: 'ai', topicId, language };
    if (examId) f.examIds = examId;
    if (difficulty && difficulty !== 'mixed') f.difficulty = difficulty;
    // A stage pool holds that stage's questions plus all-level ones.
    if (stage) f.stage = { $in: [stage, null] };
    return f;
  }

  /** Approved unique questions in one exact pool (counted in the database). */
  count(pool) {
    return this.bank.countDocuments(BankPools.poolFilter(pool));
  }

  /** Free room in a pool: target − approved; Infinity when there is no target. */
  async room(pool, subjectId) {
    const config = await this.configFor({ topicId: pool.topicId, subjectId });
    const target = BankPools.targetFor(config, pool.difficulty);
    if (target == null) return { target: null, approved: null, room: Infinity, config };
    // Capacity is per topic (all exams share the canonical record), so count without exam.
    const approved = await this.count({ ...pool, examId: null, stage: null });
    return { target, approved, room: Math.max(0, target - approved), config };
  }

  /** Runs fn while holding the lock of every listed pool key. */
  async withLock(keys, fn) {
    const sorted = [...new Set(keys)].sort();
    const waits = sorted.map((k) => this.locks.get(k)).filter(Boolean);
    let release;
    const mine = new Promise((r) => (release = r));
    for (const k of sorted) this.locks.set(k, mine);
    try {
      await Promise.all(waits);
      return await fn();
    } finally {
      for (const k of sorted) if (this.locks.get(k) === mine) this.locks.delete(k);
      release();
    }
  }

  static lockKey({ topicId, language, difficulty }) {
    return `${topicId}|${language}|${difficulty ?? '*'}`;
  }

  /**
   * Inventory for admins: approved unique questions grouped by topic ×
   * language × difficulty × stage (aggregation in MongoDB, no full loads).
   */
  async inventory({ examId = null, subjectId = null, language = null }) {
    const match = { ...COUNTABLE, source: 'ai' };
    if (examId) match.examIds = examId;
    if (subjectId) match.subjectId = subjectId;
    if (language) match.language = language;
    const [rows, pending, rejected, duplicates] = await Promise.all([
      this.bank
        .aggregate([
          { $match: match },
          { $group: { _id: { t: '$topicId', s: '$subjectId', l: '$language', d: '$difficulty', st: { $ifNull: ['$stage', 'all'] } }, n: { $sum: 1 } } },
          { $sort: { '_id.t': 1 } },
        ])
        .toArray(),
      this.bank.countDocuments({ ...stripStatus(match), status: 'pending' }),
      this.bank.countDocuments({ ...stripStatus(match), status: 'rejected' }),
      this.bank.countDocuments({ ...stripStatus(match), duplicateOf: { $ne: null } }),
    ]);
    const topics = new Map();
    for (const { _id, n } of rows) {
      const t = topics.get(_id.t) ?? { topicId: _id.t, subjectId: _id.s ?? null, approved: 0, byLanguage: {}, byDifficulty: {}, byStage: {} };
      t.approved += n;
      t.byLanguage[_id.l] = (t.byLanguage[_id.l] ?? 0) + n;
      t.byDifficulty[_id.d] = (t.byDifficulty[_id.d] ?? 0) + n;
      t.byStage[_id.st] = (t.byStage[_id.st] ?? 0) + n;
      topics.set(_id.t, t);
    }
    const out = [];
    for (const t of topics.values()) {
      const config = await this.configFor({ topicId: t.topicId, subjectId: t.subjectId });
      out.push({ ...t, capacity: config.capacity, distribution: config.distribution, configScope: config.scope });
    }
    return { topics: out, pending, rejected, duplicates };
  }

  async listConfig() {
    const rows = await this.cfg.find({}).toArray();
    const stored = new Map(rows.map((r) => [r._id, r]));
    const ids = new Set([...Object.keys(DEFAULT_POOL_CONFIG), ...stored.keys()]);
    return [...ids].sort().map((id) => ({ scope: id, ...(stored.get(id) ?? DEFAULT_POOL_CONFIG[id]), stored: stored.has(id) }));
  }

  async setConfig(scope, { capacity, distribution }, adminId) {
    if (!/^(default|subject:[\w.-]+|topic:[\w.-]+)$/.test(scope)) throw new Error('Bad scope');
    const set = { updatedAt: new Date(), updatedBy: adminId };
    if (capacity !== undefined) set.capacity = capacity;
    if (distribution !== undefined) {
      const sum = Object.values(distribution).reduce((a, b) => a + b, 0);
      if (Math.abs(sum - 1) > 0.001) throw new Error('Distribution must add up to 1');
      set.distribution = distribution;
    }
    const base = DEFAULT_POOL_CONFIG[scope] ?? DEFAULT_POOL_CONFIG.default;
    await this.cfg.updateOne(
      { _id: scope },
      { $set: set, $setOnInsert: { ...(capacity === undefined ? { capacity: base.capacity } : {}), ...(distribution === undefined ? { distribution: base.distribution } : {}) } },
      { upsert: true },
    );
    return this.cfg.findOne({ _id: scope });
  }
}

function stripStatus(m) {
  const { status: _s, duplicateOf: _d, ...rest } = m;
  return rest;
}
