// Structured visual data for questions (Data Interpretation: charts and tables).
//
// A question MAY carry `visual` — the chart or table the student needs to
// answer it. It is stored as data (never an image, never flattened into the
// question text) and passed unchanged through bank → session → result → app.
// Questions without visuals simply have no `visual` (or null).
//
//   chart:  { type: bar | grouped_bar | stacked_bar | line | pie | doughnut,
//             title, xAxisLabel?, yAxisLabel?, unit?,
//             categories: [string], series: [{ name, data: [number] }] }
//   table:  { type: data_table, title, unit?, columns: [string], rows: [[string]] }
//
// Nothing here invents data: malformed or missing values are reported as
// issues, never filled in.
import crypto from 'node:crypto';

export const CHART_TYPES = ['bar', 'grouped_bar', 'stacked_bar', 'line', 'pie', 'doughnut'];
export const VISUAL_TYPES = [...CHART_TYPES, 'data_table'];

const LIMITS = { categories: 15, series: 6, columns: 8, rows: 15, label: 60, title: 140, cell: 60, unit: 24 };

const str = (v, max) => {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const s = String(v).trim();
  return s && s.length <= max ? s : null;
};
const optStr = (v, max) => (v == null || v === '' ? null : str(v, max));

/** Parses a number from a cell / data value ("1,250", "₹45.5", "12%") or null. */
export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const m = v.replace(/,/g, '').match(/^\s*[^\d+-.]*([+-]?\d+(?:\.\d+)?)\s*%?\s*$/);
  return m ? Number(m[1]) : null;
}

/**
 * Checks and canonicalises a visual. Returns { visual, issues }:
 * visual = null when absent; issues = codes (empty when valid). Only known
 * keys are kept, so nothing unexpected is stored or sent to the app.
 */
export function normalizeVisual(raw) {
  if (raw == null) return { visual: null, issues: [] };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { visual: null, issues: ['visual_malformed'] };
  const type = String(raw.type ?? '').trim().toLowerCase();
  if (!VISUAL_TYPES.includes(type)) return { visual: null, issues: ['visual_type_unsupported'] };
  const issues = [];
  const title = str(raw.title, LIMITS.title);
  if (!title) issues.push('visual_title_missing');
  const unit = optStr(raw.unit, LIMITS.unit);

  if (type === 'data_table') {
    const columns = Array.isArray(raw.columns) ? raw.columns.map((c) => str(c, LIMITS.label)) : [];
    if (columns.length < 2 || columns.length > LIMITS.columns || columns.some((c) => c == null)) issues.push('visual_columns_invalid');
    const rows = Array.isArray(raw.rows) ? raw.rows : [];
    if (rows.length < 1 || rows.length > LIMITS.rows) issues.push('visual_rows_invalid');
    // Rows arrive as [cell, …] or as { cells: [cell, …] } (the AI response schema).
    const cellsOf = (r) => (Array.isArray(r) ? r : Array.isArray(r?.cells) ? r.cells : null);
    const cleanRows = rows.map((r) => cellsOf(r)?.map((c) => str(c, LIMITS.cell)) ?? null);
    if (cleanRows.some((r) => !r || r.length !== columns.length || r.some((c) => c == null))) issues.push('visual_rows_invalid');
    // A data table must carry data: at least one numeric cell outside the first column.
    if (!issues.length && !cleanRows.some((r) => r.slice(1).some((c) => toNumber(c) != null))) issues.push('visual_no_numbers');
    if (issues.length) return { visual: null, issues };
    return { visual: { type, title, ...(unit ? { unit } : {}), columns, rows: cleanRows }, issues };
  }

  const categories = Array.isArray(raw.categories) ? raw.categories.map((c) => str(c, LIMITS.label)) : [];
  if (categories.length < 2 || categories.length > LIMITS.categories || categories.some((c) => c == null)) issues.push('visual_categories_invalid');
  else if (new Set(categories.map((c) => c.toLowerCase())).size !== categories.length) issues.push('visual_categories_duplicate');
  const series = Array.isArray(raw.series) ? raw.series : [];
  if (series.length < 1 || series.length > LIMITS.series) issues.push('visual_series_invalid');
  const cleanSeries = series.map((s, i) => {
    const data = Array.isArray(s?.data) ? s.data.map(toNumber) : [];
    return { name: str(s?.name, LIMITS.label) ?? (series.length === 1 ? title ?? `Series ${i + 1}` : null), data };
  });
  if (cleanSeries.some((s) => s.name == null)) issues.push('visual_series_name_missing');
  if (cleanSeries.some((s) => s.data.length !== categories.length || s.data.some((v) => v == null || Math.abs(v) > 1e12))) {
    issues.push('visual_values_invalid');
  }
  const multi = type === 'grouped_bar' || type === 'stacked_bar';
  if (multi && cleanSeries.length < 2) issues.push('visual_series_invalid');
  if (type === 'pie' || type === 'doughnut') {
    if (cleanSeries.length !== 1) issues.push('visual_series_invalid');
    const d = cleanSeries[0]?.data ?? [];
    if (d.some((v) => v != null && v < 0) || d.reduce((a, v) => a + (v ?? 0), 0) <= 0) issues.push('visual_values_invalid');
  }
  if (type === 'stacked_bar' && cleanSeries.some((s) => s.data.some((v) => v != null && v < 0))) issues.push('visual_values_invalid');
  if (issues.length) return { visual: null, issues: [...new Set(issues)] };
  return {
    visual: {
      type,
      title,
      ...(optStr(raw.xAxisLabel, LIMITS.label) ? { xAxisLabel: optStr(raw.xAxisLabel, LIMITS.label) } : {}),
      ...(optStr(raw.yAxisLabel, LIMITS.label) ? { yAxisLabel: optStr(raw.yAxisLabel, LIMITS.label) } : {}),
      ...(unit ? { unit } : {}),
      categories,
      series: cleanSeries,
    },
    issues,
  };
}

/** Every number shown in the visual (chart values and numeric table cells). */
export function visualValues(visual) {
  if (!visual) return [];
  if (visual.type === 'data_table') return visual.rows.flatMap((r) => r.map(toNumber)).filter((v) => v != null);
  return visual.series.flatMap((s) => s.data);
}

/**
 * A chart word used as a reference to ONE specific chart ("the bar graph",
 * "the following table", "study the pie chart"). Narrow on purpose:
 *   - generic mentions ("In a pie chart, a sector of 90°…") do not count;
 *   - "the periodic table", "graph representations", "graph theory" and
 *     "the graph of y = 2x" (a function) do not count.
 */
const KIND = String.raw`(?:(?:bar|line|pie|column)\s+)?(?:graph|chart|table|diagram|figure|histogram)(?!\s+(?:of\b|representations?|theory|traversal|algorithms?|data\s+structures?))`;
const REFERENCE = new RegExp(
  [
    String.raw`\b(?:the|this|following|given|above|below|accompanying)\s+(?:given\s+|following\s+|above\s+|below\s+)?${KIND}\b`,
    String.raw`\b(?:study|refer\s+to|observe|according\s+to|based\s+on)\s+(?:the\s+)?(?:given\s+|following\s+|above\s+)?${KIND}\b`,
    String.raw`\b(?:following|given|above|below)\s+data\b`,
    // Hindi: निम्नलिखित / दिए गए / दी गई / उपरोक्त / नीचे … ग्राफ / चार्ट / तालिका / आरेख / आलेख
    String.raw`(?:निम्नलिखित|दिए\s+गए|दी\s+गई|दिये\s+गये|उपरोक्त|ऊपर\s+दी\s+गई|नीचे\s+दी\s+गई|नीचे\s+दिए\s+गए)\s*(?:\S+\s+)?(?:ग्राफ|चार्ट|तालिका|आरेख|आलेख)`,
  ].join('|'),
  'i',
);

export function refersToVisual(text) {
  return REFERENCE.test(String(text ?? ''));
}

/**
 * The question text itself carries the data: a "|" table, or values written
 * out ("2018: 45; 2019: 60; 2020: 75" — at least 3 numbers). Old AI
 * questions did this; they are answerable and stay as they are.
 */
export function hasInlineData(text) {
  if (parseInlineTable(text)) return true;
  const numbers = String(text ?? '').replace(/(\d),(?=\d{2,3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? [];
  return numbers.length >= 3;
}

/** Plain-text table inside the question (legacy format): ≥2 rows of ≥2 "|"-separated cells. */
export function parseInlineTable(text) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter((l) => l.includes('|'));
  const rows = lines
    .filter((l) => !/^\|?\s*:?-{2,}/.test(l)) // markdown separator rows
    .map((l) => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
  if (rows.length < 2) return null;
  const width = rows[0].length;
  if (width < 2 || rows.some((r) => r.length !== width || r.some((c) => !c))) return null;
  return { columns: rows[0], rows: rows.slice(1) };
}

const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/**
 * Quality issues of a question's visual, for the bank / paper checks:
 *   - invalid visual data (normalizeVisual issues);
 *   - visual_missing: the question refers to a chart/table it does not have
 *     (no `visual` and no inline table) — unanswerable, never shown to students;
 *   - visual_not_used: the worked solution uses none of the chart's values,
 *     so the answer cannot be traced back to the data.
 */
export function visualIssues(q) {
  if (q.visual != null) {
    const { visual, issues } = normalizeVisual(q.visual);
    if (issues.length) return issues;
    const values = visualValues(visual);
    const working = [q.explanation, ...(Array.isArray(q.steps) ? q.steps : [])].join(' ');
    const used = (working.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (values.length && !values.some((v) => used.some((u) => near(u, v)))) return ['visual_not_used'];
    return [];
  }
  if (refersToVisual(q.question) && !hasInlineData(q.question)) return ['visual_missing'];
  return [];
}

/** Stable text of a visual (key order fixed) for duplicate detection. */
export function visualKey(visual) {
  if (!visual) return '';
  // normalizeVisual builds every object with a fixed key order.
  const { visual: v } = normalizeVisual(visual);
  return v ? JSON.stringify(v) : '';
}

/** Short hash of a visual, appended to text keys so "Study the bar graph…" twins with different data are not duplicates. */
export function visualHash(visual) {
  const k = visualKey(visual);
  return k ? crypto.createHash('sha1').update(k).digest('hex').slice(0, 12) : '';
}
