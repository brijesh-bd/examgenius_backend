// Current Affairs: dated, source-attributed items in their own collection
// (never in the syllabus tree). Year → Month → Week → Category → Topic → item.
//
// Integrity rules:
// - Nothing is invented: items come only from admin ingestion with a primary
//   source URL (https) and a publication date. The AI is never asked to write
//   current affairs.
// - Students see only `verified` items. Drafts wait for an admin review.
// - The six-month window is a VIEW: older months move to the archive and are
//   never deleted (there is no delete route; rejection is a status).
// - Duplicates: same normalised source URL, or same normalised title on the
//   same date → 409 DUPLICATE.
import crypto from 'node:crypto';
import { z } from 'zod';

export const CA_CATEGORIES = [
  { id: 'national', en: 'National Affairs', hi: 'राष्ट्रीय मामले' },
  { id: 'international', en: 'International Affairs', hi: 'अंतर्राष्ट्रीय मामले' },
  { id: 'govt_schemes', en: 'Government Schemes', hi: 'सरकारी योजनाएँ' },
  { id: 'banking_financial', en: 'Banking and Financial Awareness', hi: 'बैंकिंग और वित्तीय जागरूकता' },
  { id: 'economy_business', en: 'Economy and Business', hi: 'अर्थव्यवस्था और व्यापार' },
  { id: 'appointments', en: 'Appointments and Resignations', hi: 'नियुक्तियाँ और त्यागपत्र' },
  { id: 'awards', en: 'Awards and Honours', hi: 'पुरस्कार और सम्मान' },
  { id: 'sports', en: 'Sports', hi: 'खेल' },
  { id: 'science_tech', en: 'Science and Technology', hi: 'विज्ञान और प्रौद्योगिकी' },
  { id: 'defence', en: 'Defence', hi: 'रक्षा' },
  { id: 'reports_indexes', en: 'Reports and Indexes', hi: 'रिपोर्ट और सूचकांक' },
  { id: 'summits', en: 'Summits and Conferences', hi: 'शिखर सम्मेलन और सम्मेलन' },
  { id: 'days_themes', en: 'Important Days and Themes', hi: 'महत्वपूर्ण दिवस और विषय' },
  { id: 'environment', en: 'Environment', hi: 'पर्यावरण' },
  { id: 'railway_infra', en: 'Railway and Infrastructure Developments', hi: 'रेलवे और अवसंरचना विकास' },
];
const CATEGORY_IDS = CA_CATEGORIES.map((c) => c.id);
/** Preferred publishers (shown as "primary source"); others are allowed but flagged secondary. */
const PRIMARY_HOSTS = /(^|\.)(gov\.in|nic\.in|rbi\.org\.in|pib\.gov\.in|un\.org|imf\.org|worldbank\.org|who\.int|wto\.org|sebi\.gov\.in|indianrailways\.gov\.in|isro\.gov\.in)$/;
export const WINDOW_MONTHS = 6;
export const CA_STATUSES = ['draft', 'verified', 'rejected'];

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = (max) => z.string().trim().min(3).max(max);
export const CaItemBody = z.object({
  publishedOn: ymd,
  category: z.enum(CATEGORY_IDS),
  topic: text(120),
  title: z.object({ en: text(300), hi: text(300).optional() }),
  summary: z.object({ en: text(4000), hi: text(4000).optional() }),
  keyFacts: z.array(text(400)).max(12).default([]),
  examRelevance: z.array(z.enum(['railway', 'ssc', 'banking'])).min(1),
  sources: z.array(z.object({ url: z.string().url().startsWith('https://'), publisher: text(120) })).min(1).max(5),
});

/** "https://www.PIB.gov.in/x/?utm=1#a" → "pib.gov.in/x" */
export function normalizeUrl(url) {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const keep = [...u.searchParams].filter(([k]) => !/^utm_|^fbclid$|^gclid$/i.test(k)).sort();
  const q = keep.length ? `?${new URLSearchParams(keep)}` : '';
  return `${host}${u.pathname.replace(/\/+$/, '')}${q}`;
}

export const normalizeTitle = (t) => t.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Week of month 1–5 (days 1–7 = week 1). */
export const weekOfMonth = (day) => Math.min(5, Math.ceil(day / 7));

/** The latest `n` months ending at `today` (UTC), newest first: [{year, month}]. */
export function windowMonths(today = new Date(), n = WINDOW_MONTHS) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    out.push({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  }
  return out;
}

const monthKey = ({ year, month }) => year * 100 + month;

export function isPrimarySource(url) {
  try {
    return PRIMARY_HOSTS.test(new URL(url).hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** Validated body → stored document fields (pure). Throws {status, code} on bad dates. */
export function toDocument(body, today = new Date()) {
  const b = CaItemBody.parse(body);
  const [year, month, day] = b.publishedOn.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) throw Object.assign(new Error('Invalid publication date'), { status: 400, code: 'BAD_DATE' });
  if (date > today) throw Object.assign(new Error('Publication date is in the future'), { status: 400, code: 'FUTURE_DATE' });
  const urlKeys = b.sources.map((s) => normalizeUrl(s.url));
  return {
    ...b,
    year,
    month,
    week: weekOfMonth(day),
    monthKey: monthKey({ year, month }),
    sources: b.sources.map((s) => ({ ...s, primary: isPrimarySource(s.url) })),
    urlKeys,
    titleKey: `${b.publishedOn}:${normalizeTitle(b.title.en)}`,
    languages: b.title.hi && b.summary.hi ? ['en', 'hi'] : ['en'],
  };
}

/** Student view of an item in one language (Hindi missing → English, flagged). */
export function publicItem(d, language = 'en') {
  const hi = language === 'hi' && d.languages.includes('hi');
  return {
    id: d._id,
    publishedOn: d.publishedOn,
    year: d.year,
    month: d.month,
    week: d.week,
    category: d.category,
    topic: d.topic,
    title: hi ? d.title.hi : d.title.en,
    summary: hi ? d.summary.hi : d.summary.en,
    keyFacts: d.keyFacts,
    language: hi ? 'hi' : 'en',
    translationMissing: language === 'hi' && !hi,
    examRelevance: d.examRelevance,
    sources: d.sources,
    verifiedAt: d.verifiedAt ?? null,
  };
}

export class CurrentAffairsStore {
  constructor({ currentAffairs }) {
    this.col = currentAffairs;
  }

  async findDuplicate(doc) {
    return this.col.findOne(
      { $or: [{ urlKeys: { $in: doc.urlKeys } }, { titleKey: doc.titleKey }], status: { $ne: 'rejected' } },
      { projection: { _id: 1, status: 1 } },
    );
  }

  async insert(doc, userId) {
    const dup = await this.findDuplicate(doc);
    if (dup) return { duplicateOf: dup._id };
    const now = new Date();
    const full = { _id: crypto.randomUUID(), ...doc, status: 'draft', createdBy: userId, createdAt: now, updatedAt: now };
    await this.col.insertOne(full);
    return { item: full };
  }

  async review(id, action, userId, comment = null) {
    const status = action === 'verify' ? 'verified' : 'rejected';
    const set = { status, reviewedBy: userId, reviewComment: comment, updatedAt: new Date() };
    if (status === 'verified') set.verifiedAt = new Date();
    return this.col.findOneAndUpdate({ _id: id, status: { $ne: status } }, { $set: set }, { returnDocument: 'after' });
  }

  /** Verified-item counts per month (all time), newest first: [{year, month, count, weeks}]. */
  async months(filter = {}) {
    const rows = await this.col
      .aggregate([
        { $match: { status: 'verified', ...filter } },
        { $group: { _id: { year: '$year', month: '$month', week: '$week' }, count: { $sum: 1 } } },
      ])
      .toArray();
    const byMonth = new Map();
    for (const { _id, count } of rows) {
      const k = monthKey(_id);
      const m = byMonth.get(k) ?? byMonth.set(k, { year: _id.year, month: _id.month, count: 0, weeks: {} }).get(k);
      m.count += count;
      m.weeks[_id.week] = count;
    }
    return [...byMonth.entries()].sort((a, b) => b[0] - a[0]).map(([, v]) => v);
  }

  list(query, { skip = 0, limit = 30 } = {}) {
    return this.col.find(query).sort({ publishedOn: -1, createdAt: -1 }).skip(skip).limit(limit).toArray();
  }

  count(query) {
    return this.col.countDocuments(query);
  }

  /** [{id, count}] of a field among matching records, most common first. */
  async facet(query, field) {
    const rows = await this.col
      .aggregate([{ $match: query }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }, { $limit: 100 }])
      .toArray();
    return rows.map((r) => ({ id: r._id, count: r.count }));
  }

  /** All matching verified records (generation input), oldest first, capped. */
  records(query, limit) {
    return this.col.find(query).sort({ publishedOn: 1, _id: 1 }).limit(limit).toArray();
  }
}

export const examFamily = (examId) => (/^rrb_/.test(examId) ? 'railway' : /^ssc_/.test(examId) ? 'ssc' : /^(ibps|sbi)_/.test(examId) ? 'banking' : null);

// ───────────────────────── Selection (shared by listing and generation) ─────────────────────────
// Period kinds (exactly one):
//   window — default: the latest WINDOW_MONTHS months (a moving VIEW; nothing is deleted)
//   month  — year + month, optionally week 1–5
//   months — up to MAX_MONTHS distinct months ("2026-11,2026-10")
//   range  — from/to (YYYY-MM-DD, inclusive), at most MAX_RANGE_DAYS days
// Week definition (unchanged since v1): week = ceil(day / 7), capped at 5 —
// days 1–7 = week 1, 8–14 = 2, 15–21 = 3, 22–28 = 4, 29–31 = 5.
export const MAX_MONTHS = 12;
export const MAX_RANGE_DAYS = 366;
const YM = /^(\d{4})-(\d{2})$/;
const badQuery = (message) => Object.assign(new Error(message), { code: 'BAD_QUERY' });

const SelectionInput = z.object({
  examId: z.string().max(60).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  week: z.coerce.number().int().min(1).max(5).optional(),
  months: z.union([z.string().max(200), z.array(z.string().max(7)).max(MAX_MONTHS + 1)]).optional(),
  from: ymd.optional(),
  to: ymd.optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  topic: z.string().trim().max(120).optional(),
  q: z.string().trim().max(100).optional(),
});

const realDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) throw badQuery(`Invalid date ${s}`);
  return t;
};

/** Raw query/body → normalised selection. Throws {code: BAD_QUERY | UNKNOWN_EXAM}. */
export function parseSelection(input = {}) {
  const p = SelectionInput.parse(Object.fromEntries(Object.entries(input).filter(([, v]) => v !== '' && v != null)));
  let family = null;
  if (p.examId) {
    family = examFamily(p.examId);
    if (!family) throw Object.assign(new Error('Unknown exam'), { code: 'UNKNOWN_EXAM' });
  }
  const months = p.months == null ? [] : (Array.isArray(p.months) ? p.months : p.months.split(',')).map((m) => m.trim()).filter(Boolean);
  const kinds = [p.year != null || p.month != null, months.length > 0, p.from != null || p.to != null].filter(Boolean).length;
  if (kinds > 1) throw badQuery('Choose one period: a month, several months or a date range');
  let period = { kind: 'window' };
  if (p.year != null || p.month != null) {
    if (p.year == null || p.month == null) throw badQuery('A month needs both year and month');
    period = { kind: 'month', year: p.year, month: p.month, ...(p.week ? { week: p.week } : {}) };
  } else if (months.length) {
    const uniq = [...new Set(months)];
    if (uniq.length > MAX_MONTHS) throw badQuery(`At most ${MAX_MONTHS} months`);
    for (const m of uniq) {
      const hit = YM.exec(m);
      if (!hit || +hit[2] < 1 || +hit[2] > 12) throw badQuery(`Invalid month ${m} (use YYYY-MM)`);
    }
    period = { kind: 'months', months: uniq.sort().reverse() };
  } else if (p.from != null || p.to != null) {
    if (!p.from || !p.to) throw badQuery('A date range needs from and to');
    const a = realDate(p.from);
    const b = realDate(p.to);
    if (a > b) throw badQuery('from must not be after to');
    if ((b - a) / 86_400_000 + 1 > MAX_RANGE_DAYS) throw badQuery(`A date range can cover at most ${MAX_RANGE_DAYS} days`);
    period = { kind: 'range', from: p.from, to: p.to };
  }
  if (p.week && period.kind !== 'month') throw badQuery('week needs year and month');
  return { examId: p.examId ?? null, family, period, category: p.category ?? null, topic: p.topic || null, q: p.q || null };
}

/** MongoDB filter for a selection: verified records only, never drafts or rejected. */
export function selectionQuery(sel, now = new Date()) {
  const q = { status: 'verified' };
  if (sel.family) q.examRelevance = sel.family;
  const per = sel.period;
  if (per.kind === 'window') q.monthKey = { $gte: monthKey(windowMonths(now).at(-1)) };
  if (per.kind === 'month') {
    q.monthKey = monthKey(per);
    if (per.week) q.week = per.week;
  }
  if (per.kind === 'months') q.monthKey = { $in: per.months.map((m) => Number(m.replace('-', ''))) };
  if (per.kind === 'range') q.publishedOn = { $gte: per.from, $lte: per.to };
  if (sel.category) q.category = sel.category;
  if (sel.topic) q.topic = sel.topic;
  if (sel.q) {
    const rx = new RegExp(sel.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    q.$or = [{ 'title.en': rx }, { 'title.hi': rx }, { topic: rx }, { keyFacts: rx }];
  }
  return q;
}

/** The selection as shown back to the app (the window resolves to its concrete months). */
export function publicSelection(sel, now = new Date()) {
  const period = sel.period.kind === 'window'
    ? { kind: 'window', months: windowMonths(now).map((m) => `${m.year}-${String(m.month).padStart(2, '0')}`) }
    : sel.period;
  return { examId: sel.examId, family: sel.family, period, category: sel.category, topic: sel.topic, q: sel.q };
}

export function registerCurrentAffairsRoutes(api, { requireAuth, httpError, isAdmin, store, now = () => new Date() }) {
  const adminOnly = (req) => {
    if (!isAdmin(req.user)) throw httpError(403, 'Admins only', 'FORBIDDEN');
  };
  const relevance = (examId) => {
    if (!examId) return {};
    const f = examFamily(examId);
    if (!f) throw httpError(400, 'Unknown exam', 'UNKNOWN_EXAM');
    return { examRelevance: f };
  };

  api.get('/current-affairs/categories', requireAuth, (_req, res) => res.json({ categories: CA_CATEGORIES, windowMonths: WINDOW_MONTHS }));

  // Months with verified items: the latest six (window) and everything older (archive).
  api.get('/current-affairs/months', requireAuth, async (req, res) => {
    const win = windowMonths(now());
    const oldest = monthKey(win[win.length - 1]);
    const have = new Map((await store.months(relevance(req.query.examId))).map((m) => [monthKey(m), m]));
    const window = win.map((m) => have.get(monthKey(m)) ?? { ...m, count: 0, weeks: {} });
    const archive = [...have.values()].filter((m) => monthKey(m) < oldest);
    res.json({ window, archive });
  });

  const ListQuery = z.object({
    language: z.enum(['en', 'hi']).default('en'),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  });

  /** Selection from query/body → normalised selection, or 400 BAD_QUERY with the reason. */
  const selectionOf = (input) => {
    try {
      return parseSelection(input);
    } catch (err) {
      if (err.code === 'BAD_QUERY') throw httpError(400, err.message, 'BAD_QUERY');
      if (err.code === 'UNKNOWN_EXAM') throw httpError(400, 'Unknown exam', 'UNKNOWN_EXAM');
      throw err;
    }
  };

  // Default: the six-month window. Also: year+month (+week 1–5), months=YYYY-MM,…, from/to (YYYY-MM-DD).
  api.get('/current-affairs', requireAuth, async (req, res) => {
    const p = ListQuery.parse({ language: req.query.language, page: req.query.page, pageSize: req.query.pageSize });
    const query = selectionQuery(selectionOf(req.query), now());
    const [items, total] = await Promise.all([
      store.list(query, { skip: (p.page - 1) * p.pageSize, limit: p.pageSize }),
      store.count(query),
    ]);
    res.json({ items: items.map((d) => publicItem(d, p.language)), total, page: p.page, pageSize: p.pageSize });
  });

  // What a selection contains: verified-record count, topics and categories with counts.
  // (Ignores `topic` for the topic list so the student can switch topics.)
  api.get('/current-affairs/selection', requireAuth, async (req, res) => {
    const sel = selectionOf(req.query);
    const t = now();
    const [total, topics, categories] = await Promise.all([
      store.count(selectionQuery(sel, t)),
      store.facet(selectionQuery({ ...sel, topic: null }, t), 'topic'),
      store.facet(selectionQuery({ ...sel, category: null, topic: null }, t), 'category'),
    ]);
    res.json({ selection: publicSelection(sel, t), total, topics, categories });
  });

  // ── Admin ingestion and fact verification ──
  api.post('/admin/current-affairs', requireAuth, async (req, res) => {
    adminOnly(req);
    let doc;
    try {
      doc = toDocument(req.body, now());
    } catch (err) {
      if (err.status) throw httpError(err.status, err.message, err.code);
      throw err;
    }
    const r = await store.insert(doc, req.user._id);
    if (r.duplicateOf) throw Object.assign(httpError(409, 'This current affair already exists', 'DUPLICATE'), { details: { duplicateOf: r.duplicateOf } });
    res.status(201).json({ item: { ...publicItem(r.item), status: r.item.status } });
  });

  api.get('/admin/current-affairs', requireAuth, async (req, res) => {
    adminOnly(req);
    const status = z.enum(CA_STATUSES).default('draft').parse(req.query.status);
    const items = await store.list({ status }, { limit: 100 });
    res.json({ items: items.map((d) => ({ ...publicItem(d), status: d.status, titleHi: d.title.hi ?? null })) });
  });

  api.post('/admin/current-affairs/:id/review', requireAuth, async (req, res) => {
    adminOnly(req);
    const b = z.object({ action: z.enum(['verify', 'reject']), comment: z.string().max(500).optional() }).parse(req.body);
    const d = await store.review(req.params.id, b.action, req.user._id, b.comment ?? null);
    if (!d) throw httpError(404, 'Item not found or already in that state', 'NOT_FOUND');
    res.json({ item: { ...publicItem(d), status: d.status } });
  });
}
