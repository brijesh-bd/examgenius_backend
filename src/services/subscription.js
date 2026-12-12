/**
 * Free vs Pro: entitlements.
 *
 * A user's plan lives on the user document:
 *   plan: { tier: 'pro', source: 'manual' | 'purchase', expiresAt: Date }
 *   fullMocksUsed: number   (full-length tests started on the Free plan, lifetime)
 * No plan (or an expired one) = Free, immediately.
 *
 * Free = the first chapter(s) of every subject (services/freeAccess.js) and
 * plans.free.fullMocksTotal full-length tests per account; the rest needs Pro
 * (LimitError 'PRO_REQUIRED').
 *
 * A chapter is locked only because it is not a free chapter and the student is
 * not Pro. Practice sets and chapter tests of an open chapter are unlimited:
 * the number of attempts never locks anything.
 *
 * `usage` (_id "<userId>:<YYYY-MM-DD>", the student's LOCAL date) only counts
 * today's practice for display: { sets, questions }.
 */
import { isNodeFree, subjectOfNode } from './freeAccess.js';

export class LimitError extends Error {
  /** @param {'AI_NOT_IN_PLAN'|'SET_SIZE'|'SAVED_LIMIT'|'PRO_REQUIRED'} code */
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
    this.status = 403;
  }
}

/** India Standard Time, the default when the app has not sent a timezone. */
export const DEFAULT_TZ_OFFSET_MIN = 330;
/** A timezone change is accepted at most once per this period (anti-abuse). */
export const TZ_CHANGE_COOLDOWN_MS = 24 * 3600_000;

/** YYYY-MM-DD at UTC offset [offsetMin] (minutes east of UTC). */
export function localDate(now = new Date(), offsetMin = DEFAULT_TZ_OFFSET_MIN) {
  return new Date(now.getTime() + offsetMin * 60_000).toISOString().slice(0, 10);
}

/** Next local midnight at [offsetMin], as a Date. */
export function nextLocalMidnight(now = new Date(), offsetMin = DEFAULT_TZ_OFFSET_MIN) {
  const local = new Date(now.getTime() + offsetMin * 60_000);
  local.setUTCHours(24, 0, 0, 0);
  return new Date(local.getTime() - offsetMin * 60_000);
}

/** Kept for existing callers/tests: the India-time versions. */
export const istDate = (now = new Date()) => localDate(now, DEFAULT_TZ_OFFSET_MIN);
export const nextIstMidnight = (now = new Date()) => nextLocalMidnight(now, DEFAULT_TZ_OFFSET_MIN);

/** Valid UTC offsets: −12:00 … +14:00. */
export const isValidTzOffset = (m) => Number.isInteger(m) && m >= -720 && m <= 840;

export class SubscriptionService {
  /**
   * @param {{ users: import('mongodb').Collection, usage: import('mongodb').Collection }} cols
   * @param {object} plansConfig  config.plans
   */
  constructor({ users, usage }, plansConfig, clock = () => new Date()) {
    this.users = users;
    this.usage = usage;
    this.cfg = plansConfig;
    this.now = clock;
  }

  isPro(user) {
    const exp = user?.plan?.expiresAt;
    return user?.plan?.tier === 'pro' && exp != null && new Date(exp) > this.now();
  }

  limitsFor(user) {
    return this.isPro(user) ? this.cfg.pro : this.cfg.free;
  }

  /** Free chapters per subject for this user; null = every chapter open (Pro, or no limit set). */
  chapterLimit(user) {
    return this.isPro(user) ? null : (this.cfg.free?.freeChaptersPerSubject ?? null);
  }

  /** True when this user may open [nodeId] (Pro: always). */
  canOpen(user, examId, nodeId, subjectId = null) {
    return isNodeFree(examId, subjectId, nodeId, this.chapterLimit(user));
  }

  /**
   * Throws PRO_REQUIRED unless every id is open to this user. knownOnly: ids
   * that are not part of this exam's syllabus (e.g. current affairs) stay open.
   */
  assertOpen(user, examId, ids, subjectId = null, { knownOnly = false } = {}) {
    const locked = ids
      .filter((id) => !knownOnly || subjectOfNode(examId, id))
      .filter((id) => !this.canOpen(user, examId, id, subjectId));
    if (locked.length) {
      throw new LimitError('PRO_REQUIRED', 'This chapter is part of Pro. Upgrade to open every chapter.', { examId, locked });
    }
  }

  /**
   * Full-length tests on the Free plan: plans.free.fullMocksTotal per account
   * (atomic). Pro / no limit -> null. Give it back with [releaseFullMock].
   */
  async reserveFullMock(user) {
    if (this.isPro(user)) return null;
    const max = this.cfg.free?.fullMocksTotal;
    if (max == null) return null;
    const updated = max > 0
      ? await this.users.findOneAndUpdate(
        { _id: user._id, fullMocksUsed: { $not: { $gte: max } } },
        { $inc: { fullMocksUsed: 1 } },
        { returnDocument: 'after' },
      )
      : null;
    if (updated) return { userId: user._id };
    throw new LimitError('PRO_REQUIRED', `The Free plan includes ${max} full-length test. Upgrade for unlimited tests.`, {
      reason: 'FULL_MOCKS',
      max,
    });
  }

  async releaseFullMock(reservation) {
    if (reservation) await this.users.updateOne({ _id: reservation.userId }, { $inc: { fullMocksUsed: -1 } });
  }

  tzOffset(user) {
    return isValidTzOffset(user?.tzOffsetMinutes) ? user.tzOffsetMinutes : DEFAULT_TZ_OFFSET_MIN;
  }

  #today(user) {
    return localDate(this.now(), this.tzOffset(user));
  }

  #usageId(user) {
    return `${user._id}:${this.#today(user)}`;
  }

  resetsAt(user) {
    return nextLocalMidnight(this.now(), this.tzOffset(user)).toISOString();
  }

  async usageToday(user) {
    const doc = await this.usage.findOne({ _id: this.#usageId(user) });
    return { sets: doc?.sets ?? 0, aiSets: doc?.aiSets ?? 0, questions: doc?.questions ?? 0 };
  }

  /**
   * Stores the device's UTC offset. A change is accepted at most once per
   * 24 h.
   * Returns the (possibly unchanged) user.
   */
  async setTimezone(user, offsetMin) {
    if (!isValidTzOffset(offsetMin)) {
      throw Object.assign(new Error('Invalid timezone offset'), { status: 400 });
    }
    if (user.tzOffsetMinutes === offsetMin) return user;
    const last = user.tzUpdatedAt ? new Date(user.tzUpdatedAt).getTime() : 0;
    if (user.tzOffsetMinutes != null && this.now().getTime() - last < TZ_CHANGE_COOLDOWN_MS) return user;
    return (
      (await this.users.findOneAndUpdate(
        { _id: user._id },
        { $set: { tzOffsetMinutes: offsetMin, tzUpdatedAt: this.now() } },
        { returnDocument: 'after' },
      )) ?? user
    );
  }

  /** Plan rules of one set: its size and AI questions. Never how many sets were made before. */
  assertAllowed(user, { count, source }) {
    const limits = this.limitsFor(user);
    if (source === 'ai' && limits.aiSetsPerDay === 0) {
      throw new LimitError('AI_NOT_IN_PLAN', 'AI-generated questions are not included in your plan');
    }
    if (count > limits.maxQuestionsPerSet) {
      throw new LimitError('SET_SIZE', `Your plan allows up to ${limits.maxQuestionsPerSet} questions per set`, {
        max: limits.maxQuestionsPerSet,
      });
    }
  }

  /** Counts a set that was made (shown on My Plan; never a limit). */
  async recordSet(user, { count }) {
    await this.usage.updateOne(
      { _id: this.#usageId(user) },
      { $inc: { sets: 1, questions: count }, $setOnInsert: { userId: user._id, date: this.#today(user) } },
      { upsert: true },
    );
  }

  /** Free users may keep only [maxSaved] saved sets. */
  async assertCanSave(user, savedCount) {
    const limits = this.limitsFor(user);
    if (limits.maxSaved != null && savedCount >= limits.maxSaved) {
      throw new LimitError('SAVED_LIMIT', `Free plan can keep ${limits.maxSaved} saved practice sets`, {
        max: limits.maxSaved,
      });
    }
  }

  /** Admin/payment hook: extend Pro by [days] from max(now, current expiry). */
  async grantPro(userId, days, source = 'manual') {
    const user = await this.users.findOne({ _id: userId });
    if (!user) return null;
    const from = this.isPro(user) ? new Date(user.plan.expiresAt) : this.now();
    const expiresAt = new Date(from.getTime() + days * 86_400_000);
    return this.users.findOneAndUpdate(
      { _id: userId },
      { $set: { plan: { tier: 'pro', source, expiresAt } } },
      { returnDocument: 'after' },
    );
  }

  #fullMocks(user, pro) {
    const total = pro ? null : (this.cfg.free?.fullMocksTotal ?? null);
    const used = user.fullMocksUsed ?? 0;
    return { total, used, left: total == null ? null : Math.max(0, total - used) };
  }

  /** What the app shows on "My Plan", Plans and Create Practice. */
  async status(user) {
    const pro = this.isPro(user);
    const usage = await this.usageToday(user);
    const limits = this.limitsFor(user);
    return {
      tier: pro ? 'pro' : 'free',
      source: pro ? (user.plan.source ?? 'manual') : null,
      expiresAt: pro ? new Date(user.plan.expiresAt).toISOString() : null,
      limits: {
        // null = not limited (kept for the app builds that read them).
        setsPerDay: null,
        questionsPerDay: null,
        aiSetsPerDay: limits.aiSetsPerDay ?? null,
        maxQuestionsPerSet: limits.maxQuestionsPerSet,
        maxSaved: limits.maxSaved ?? null,
        customCount: Boolean(limits.customCount),
        // Older app builds read this as "may use AI questions".
        freshAi: limits.aiSetsPerDay !== 0,
        // Free: first N chapters of every subject; null = all chapters.
        freeChaptersPerSubject: pro ? null : (this.cfg.free?.freeChaptersPerSubject ?? null),
      },
      // Full-length tests: Free = a few per account; Pro = no limit (null).
      fullMocks: this.#fullMocks(user, pro),
      usageToday: usage,
      remainingToday: { sets: null, aiSets: limits.aiSetsPerDay === 0 ? 0 : null, questions: null },
      tzOffsetMinutes: this.tzOffset(user),
      resetsAt: this.resetsAt(user),
      offers: this.cfg.offers,
    };
  }
}
