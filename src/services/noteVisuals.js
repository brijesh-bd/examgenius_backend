// Structured visuals for AI Study Notes (schema v2, 2026-12-04).
//
// A visual is DATA the app draws natively — never an image, never a
// Markdown description. Each kind has its own validated shape:
//
//   diagram    nodes + edges (+ groups), layout          → connected boxes and arrows
//   flowchart  nodes with roles (start/end/process/decision/io) + labelled edges
//   chart      bar | grouped_bar | stacked_bar | line | pie | doughnut over categories
//   graph      numeric x/y curves (e.g. velocity–time)
//   table      columns + rows of text (comparisons)
//   formula    expression + variables (symbol, meaning, unit)
//
// Every visual carries `v: VISUAL_SCHEMA_VERSION`; the app ignores versions it
// does not know (graceful fallback), so stored notes never break. Anything
// inconsistent (an edge to a missing node, a decision with one exit, a chart
// with a missing value…) drops THAT visual — never invents or repairs data —
// and the reason is reported for logs and tests.
import { normalizeVisual } from './questionVisual.js';

export const VISUAL_SCHEMA_VERSION = 2;
export const VISUAL_KINDS = ['diagram', 'flowchart', 'chart', 'graph', 'table', 'formula'];
export const NODE_SHAPES = ['rectangle', 'rounded_rectangle', 'circle', 'diamond', 'cylinder', 'stadium', 'parallelogram'];
export const FLOW_ROLES = ['start', 'end', 'process', 'decision', 'io'];
export const LAYOUTS = ['top_to_bottom', 'left_to_right'];
export const EDGE_DIRECTIONS = ['forward', 'both', 'none'];
export const CHART_TYPES = ['bar', 'grouped_bar', 'stacked_bar', 'line', 'pie', 'doughnut'];

const LIMIT = { nodes: 24, edges: 48, groups: 8, label: 60, description: 240, title: 160, caption: 500, explanation: 1500, rows: 20, columns: 6, cell: 240, curves: 4, points: 40, variables: 12 };

const s = (v, max) => {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const t = String(v).trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
};
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const idOf = (v) => s(v, 40).toLowerCase().replace(/[^a-z0-9_\-ऀ-ॿ]+/g, '_').replace(/^_+|_+$/g, '');

const common = (raw) => ({
  v: VISUAL_SCHEMA_VERSION,
  title: s(raw.title, LIMIT.title),
  caption: s(raw.caption, LIMIT.caption),
  explanation: s(raw.explanation, LIMIT.explanation),
});

/** Nodes + edges shared by diagrams and flowcharts; null + reason when broken. */
function graphParts(raw, { flow }) {
  const ids = new Set();
  const nodes = [];
  for (const n of arr(raw.nodes, LIMIT.nodes + 1)) {
    const id = idOf(n?.id);
    const label = s(n?.label, LIMIT.label);
    if (!id || !label) return { reason: 'node_incomplete' };
    if (ids.has(id)) return { reason: 'node_duplicate' };
    ids.add(id);
    const role = flow ? pick(n?.role, FLOW_ROLES, 'process') : null;
    const shape = flow
      ? ({ start: 'stadium', end: 'stadium', decision: 'diamond', io: 'parallelogram' })[role] ?? 'rectangle'
      : pick(n?.shape, NODE_SHAPES, 'rounded_rectangle');
    nodes.push({
      id, label, shape,
      ...(role ? { role } : {}),
      ...(s(n?.description, LIMIT.description) ? { description: s(n?.description, LIMIT.description) } : {}),
      ...(idOf(n?.group) ? { group: idOf(n?.group) } : {}),
    });
  }
  if (nodes.length > LIMIT.nodes) return { reason: 'too_many_nodes' };
  const seen = new Set();
  const edges = [];
  for (const e of arr(raw.edges, LIMIT.edges + 1)) {
    const from = idOf(e?.from);
    const to = idOf(e?.to);
    // Never guess: an edge must connect two declared nodes.
    if (!ids.has(from) || !ids.has(to)) return { reason: 'edge_unknown_node' };
    const key = `${from}>${to}>${s(e?.label, LIMIT.label)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      from, to,
      ...(s(e?.label, LIMIT.label) ? { label: s(e?.label, LIMIT.label) } : {}),
      direction: flow ? 'forward' : pick(e?.direction, EDGE_DIRECTIONS, 'forward'),
    });
  }
  if (edges.length > LIMIT.edges) return { reason: 'too_many_edges' };
  return { nodes, edges };
}

function validateDiagram(raw) {
  const g = graphParts(raw, { flow: false });
  if (g.reason) return g;
  if (g.nodes.length < 2) return { reason: 'too_few_nodes' };
  // A diagram shows RELATIONSHIPS: without one connection it is just a list.
  if (g.edges.length < 1) return { reason: 'no_edges' };
  const groups = [];
  const gids = new Set();
  for (const gr of arr(raw.groups, LIMIT.groups)) {
    const id = idOf(gr?.id);
    const label = s(gr?.label, LIMIT.label);
    if (id && label && !gids.has(id)) { gids.add(id); groups.push({ id, label }); }
  }
  // Group references must exist (unknown groups are dropped, not invented).
  const nodes = g.nodes.map((n) => (n.group && !gids.has(n.group) ? (({ group: _g, ...rest }) => rest)(n) : n));
  return {
    visual: {
      kind: 'diagram', ...common(raw),
      layout: pick(raw.layout, LAYOUTS, 'top_to_bottom'),
      nodes, edges: g.edges,
      ...(groups.length ? { groups } : {}),
    },
  };
}

function validateFlowchart(raw) {
  const g = graphParts(raw, { flow: true });
  if (g.reason) return g;
  if (g.nodes.length < 3) return { reason: 'too_few_nodes' };
  const roles = (r) => g.nodes.filter((n) => n.role === r);
  if (!roles('start').length || !roles('end').length) return { reason: 'flow_start_or_end_missing' };
  const out = new Map(g.nodes.map((n) => [n.id, g.edges.filter((e) => e.from === n.id)]));
  for (const d of roles('decision')) {
    const exits = out.get(d.id);
    // A decision branches: at least two labelled exits (Yes / No …).
    if (exits.length < 2 || exits.some((e) => !e.label)) return { reason: 'decision_needs_labelled_branches' };
  }
  for (const e of roles('end')) if (out.get(e.id).length) return { reason: 'end_has_exit' };
  // Every step must be reachable from a start (no orphan boxes).
  const reach = new Set(roles('start').map((n) => n.id));
  const queue = [...reach];
  while (queue.length) {
    for (const e of out.get(queue.shift())) if (!reach.has(e.to)) { reach.add(e.to); queue.push(e.to); }
  }
  if (reach.size !== g.nodes.length) return { reason: 'flow_unreachable_step' };
  return { visual: { kind: 'flowchart', ...common(raw), layout: 'top_to_bottom', nodes: g.nodes, edges: g.edges } };
}

function validateChart(raw) {
  // Same numeric rules as Data Interpretation questions (questionVisual.js).
  const { visual, issues } = normalizeVisual({
    type: raw.chartType, title: raw.title, unit: raw.unit, xAxisLabel: raw.xAxisLabel, yAxisLabel: raw.yAxisLabel,
    categories: raw.categories, series: raw.series,
  });
  if (!visual) return { reason: issues[0] ?? 'chart_invalid' };
  const { type: chartType, title: _t, ...rest } = visual;
  return {
    visual: {
      kind: 'chart', ...common(raw), chartType, ...rest,
      // Real (sourced) figures vs. a worked example's numbers: the app labels illustrative data.
      dataKind: raw.dataKind === 'actual' ? 'actual' : 'illustrative',
    },
  };
}

function validateGraph(raw) {
  const curves = [];
  for (const c of arr(raw.curves, LIMIT.curves)) {
    const points = arr(c?.points, LIMIT.points).map((p) => ({ x: num(p?.x), y: num(p?.y) }));
    if (points.length < 2 || points.some((p) => p.x === null || p.y === null)) return { reason: 'graph_points_invalid' };
    points.sort((a, b) => a.x - b.x);
    curves.push({ name: s(c?.name, LIMIT.label) || s(raw.title, LIMIT.label), points });
  }
  if (!curves.length) return { reason: 'graph_points_invalid' };
  return { visual: { kind: 'graph', ...common(raw), xLabel: s(raw.xLabel, LIMIT.label), yLabel: s(raw.yLabel, LIMIT.label), curves } };
}

function validateTable(raw) {
  const columns = arr(raw.columns, LIMIT.columns + 1).map((c) => s(c, LIMIT.label));
  if (columns.length < 2 || columns.length > LIMIT.columns || columns.some((c) => !c)) return { reason: 'table_columns_invalid' };
  const rows = [];
  for (const r of arr(raw.rows, LIMIT.rows)) {
    const cells = (Array.isArray(r) ? r : Array.isArray(r?.cells) ? r.cells : null)?.map((c) => s(c, LIMIT.cell));
    if (!cells || cells.length !== columns.length) return { reason: 'table_row_width' };
    if (cells.some(Boolean)) rows.push(cells);
  }
  if (!rows.length) return { reason: 'table_empty' };
  return { visual: { kind: 'table', ...common(raw), columns, rows } };
}

function validateFormula(raw) {
  const expression = s(raw.expression, 300);
  if (!expression) return { reason: 'formula_empty' };
  const variables = arr(raw.variables, LIMIT.variables)
    .map((v) => ({ symbol: s(v?.symbol, 30), meaning: s(v?.meaning, 200), ...(s(v?.unit, 40) ? { unit: s(v?.unit, 40) } : {}) }))
    .filter((v) => v.symbol && v.meaning);
  return { visual: { kind: 'formula', ...common(raw), expression, ...(variables.length ? { variables } : {}) } };
}

const VALIDATORS = { diagram: validateDiagram, flowchart: validateFlowchart, chart: validateChart, graph: validateGraph, table: validateTable, formula: validateFormula };

/**
 * One visual → { visual } (canonical, safe to store and send) or { reason }.
 * The title is required for every kind (it is the figure's label).
 */
export function validateNoteVisual(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { reason: 'not_an_object' };
  const kind = String(raw.kind ?? '').trim();
  if (!VISUAL_KINDS.includes(kind)) return { reason: 'kind_unknown' };
  if (!s(raw.title, LIMIT.title)) return { reason: 'title_missing' };
  return VALIDATORS[kind](raw);
}

/** Valid visuals of a list (max [max]); `dropped` lists why the others were removed. */
export function validateNoteVisuals(list, max = 3) {
  const visuals = [];
  const dropped = [];
  for (const raw of arr(list, max)) {
    const r = validateNoteVisual(raw);
    if (r.visual) visuals.push(r.visual);
    else dropped.push({ kind: raw?.kind ?? null, title: raw?.title ?? null, reason: r.reason });
  }
  return { visuals, dropped };
}

/** Gemini response schema of one visual (all kinds in one object; `kind` selects the fields). */
const STR = { type: 'STRING' };
const STRS = { type: 'ARRAY', items: STR };
export const VISUAL_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    kind: { type: 'STRING', enum: VISUAL_KINDS },
    title: STR,
    caption: STR,
    explanation: STR,
    layout: { type: 'STRING', enum: LAYOUTS },
    nodes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { id: STR, label: STR, description: STR, shape: { type: 'STRING', enum: NODE_SHAPES }, role: { type: 'STRING', enum: FLOW_ROLES }, group: STR },
        required: ['id', 'label'],
      },
    },
    edges: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { from: STR, to: STR, label: STR, direction: { type: 'STRING', enum: EDGE_DIRECTIONS } }, required: ['from', 'to'] },
    },
    groups: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: STR, label: STR }, required: ['id', 'label'] } },
    chartType: { type: 'STRING', enum: CHART_TYPES },
    dataKind: { type: 'STRING', enum: ['actual', 'illustrative'] },
    unit: STR,
    xAxisLabel: STR,
    yAxisLabel: STR,
    categories: STRS,
    series: { type: 'ARRAY', items: { type: 'OBJECT', properties: { name: STR, data: { type: 'ARRAY', items: { type: 'NUMBER' } } }, required: ['name', 'data'] } },
    xLabel: STR,
    yLabel: STR,
    curves: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { name: STR, points: { type: 'ARRAY', items: { type: 'OBJECT', properties: { x: { type: 'NUMBER' }, y: { type: 'NUMBER' } }, required: ['x', 'y'] } } },
        required: ['points'],
      },
    },
    columns: STRS,
    rows: { type: 'ARRAY', items: { type: 'OBJECT', properties: { cells: STRS }, required: ['cells'] } },
    expression: STR,
    variables: { type: 'ARRAY', items: { type: 'OBJECT', properties: { symbol: STR, meaning: STR, unit: STR }, required: ['symbol', 'meaning'] } },
  },
  required: ['kind', 'title'],
  propertyOrdering: ['kind', 'title', 'layout', 'nodes', 'edges', 'groups', 'chartType', 'dataKind', 'unit', 'xAxisLabel', 'yAxisLabel', 'categories', 'series', 'xLabel', 'yLabel', 'curves', 'columns', 'rows', 'expression', 'variables', 'caption', 'explanation'],
};
