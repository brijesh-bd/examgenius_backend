import { isDailyQuota } from './aiLog.js';

/**
 * Admin content generator — prompts and markdown checks (notes / quick revision).
 *
 * Separate from the old structured-JSON notes (notesGenerator.js): old saved
 * notes keep their own format and code.
 *
 * Mermaid validation: the `mermaid` npm package cannot parse headless in Node
 * (mermaid 11: `mermaid.parse` throws "DOMPurify.addHook is not a function"
 * even for valid input, because it needs a browser DOM). So the prompt asks
 * for a strict SUBSET of Mermaid and `validateMermaid` checks exactly that
 * subset — anything outside it is rejected (never shipped half-valid):
 *
 *   flowchart TD|LR|TB|BT|RL   (or `graph` with the same directions), first line
 *   node:   Id | Id[Label] | Id(Label) | Id{Label} | Id((Label)) | Id[[Label]], label plain or "quoted"
 *   edge:   -->  ---  -.->  ==>  with an optional label  -->|text|  -->|"text"|
 *   chains: A[x] --> B[y] --> C[z]
 *   subgraph Title … end  or  subgraph Id["Title"] … end   (balanced), comments %% …
 *   Id = letter then letters / digits / _ (not a keyword such as `end`);
 *   unquoted labels must not contain [ ] ( ) { } | " ; quoted ones no " ` < > ; at most 40 lines.
 *
 * `normalizeMermaid` first rewrites what the model wrote into that subset
 * (every label quoted, style lines dropped), so a harmless "A[Mesh (full)]"
 * does not cost another AI call.
 */

export const MERMAID_RULES = `Mermaid diagram rules (strict — anything else is rejected):
- Always a flowchart: the first line is "flowchart TD" (trees, steps, cycles) or "flowchart LR" (short comparisons). Never sequenceDiagram, mindmap, pie, classDiagram etc.
- One statement per line. Node ids: short plain ASCII ids such as A, B1, hub. Never Hindi, spaces or the word "end" in an id.
- EVERY label is in double quotes inside the shape: A["Text"], A("Text"), A{"Text"}, A(("Text")). Example: A["Types of Computers"] --> B["Analog"]
- Inside a label use only letters (English or Hindi), digits, spaces and simple , . : - / % + = characters. No double quotes, backticks, < >, brackets, HTML, markdown, emoji or line breaks. Keep a label under 5 words.
- Edges only: A --> B, A --- B, A -.-> B, A ==> B, optionally with a label A -->|"text"| B. No "&" between nodes, no two-way arrows.
- Optional groups: subgraph S1["Name"] … end. No style, classDef, click, links or comments.
- 4 to 12 nodes; readable on a phone.`;

/** Which picture suits the topic (all drawn with the flowchart subset above). */
export const DIAGRAM_KINDS = `Pick the ONE kind that explains this subtopic best:
- classification tree (types / parts): flowchart TD from the main idea down to its types;
- process or steps (how it works, how to solve): flowchart TD, one node per step, decisions as A{"…"};
- cycle: flowchart TD whose last node links back to the first;
- comparison: flowchart TD with two or three branches, each with its own key points;
- timeline / order: flowchart LR.
It must teach something specific from this subtopic (real names, steps, values), never a generic "Topic --> Definition --> Example" picture.`;

const DIRECTIONS = new Set(['TD', 'TB', 'LR', 'RL', 'BT']);
const KEYWORDS = new Set(['end', 'subgraph', 'graph', 'flowchart', 'style', 'classdef', 'class', 'click', 'linkstyle', 'direction']);
const ID = String.raw`[A-Za-z][A-Za-z0-9_]*`;
const PLAIN = String.raw`[^\[\]\(\)\{\}|"\n]+`;
const QUOTED = String.raw`"[^"<>\x60\n]+"`;
const LABEL = String.raw`(?:${QUOTED}|${PLAIN})`;
const SHAPE = String.raw`(?:\[\[${LABEL}\]\]|\(\(${LABEL}\)\)|\[${LABEL}\]|\(${LABEL}\)|\{${LABEL}\})`;
const NODE_RE = new RegExp(String.raw`^\s*(${ID})(${SHAPE})?\s*`);
const EDGE_RE = new RegExp(String.raw`^\s*(-->|---|-\.->|==>)(\|(?:${QUOTED}|[^|"\n\[\]\{\}\(\)]+)\|)?\s*`);
const SUBGRAPH_RE = new RegExp(String.raw`^subgraph\s+${ID}\[${QUOTED}\]$`);

/** Problems with one diagram (empty = valid in the supported subset). */
export function validateMermaid(src) {
  const lines = String(src ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));
  if (!lines.length) return ['empty diagram'];
  if (lines.length > 40) return ['diagram too long'];
  const head = /^(flowchart|graph)\s+([A-Z]{2})\s*;?$/.exec(lines[0]);
  if (!head || !DIRECTIONS.has(head[2])) return ['must start with "flowchart TD" or "flowchart LR"'];
  const problems = [];
  let depth = 0;
  let statements = 0;
  for (const [i, raw] of lines.slice(1).entries()) {
    const line = raw.replace(/;$/, '').trim();
    const at = `line ${i + 2}`;
    if (/^subgraph\s+\S/.test(line)) {
      if (!SUBGRAPH_RE.test(line) && /[[\](){}|"]/.test(line.slice(9))) problems.push(`${at}: subgraph title has special characters`);
      depth++;
      continue;
    }
    if (line === 'end') {
      if (depth === 0) problems.push(`${at}: "end" without subgraph`);
      depth = Math.max(0, depth - 1);
      continue;
    }
    let rest = line;
    let nodes = 0;
    for (;;) {
      const m = NODE_RE.exec(rest);
      if (!m || KEYWORDS.has(m[1].toLowerCase())) {
        problems.push(`${at}: expected a node`);
        break;
      }
      nodes++;
      rest = rest.slice(m[0].length);
      if (!rest) break;
      const e = EDGE_RE.exec(rest);
      if (!e) {
        problems.push(`${at}: unexpected "${rest.slice(0, 20)}"`);
        break;
      }
      rest = rest.slice(e[0].length);
      if (!rest) {
        problems.push(`${at}: edge without target`);
        break;
      }
    }
    if (nodes) statements++;
  }
  if (depth !== 0) problems.push('unclosed subgraph');
  if (!statements) problems.push('no nodes');
  return problems;
}

/** Text between the matching brackets starting at s[at] → { inner, next } or null. */
function balanced(s, at) {
  const close = { '[': ']', '(': ')', '{': '}' };
  const stack = [];
  let quoted = false;
  for (let i = at; i < s.length; i++) {
    const c = s[i];
    if (c === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (close[c]) stack.push(close[c]);
    else if (c === stack.at(-1)) {
      stack.pop();
      if (!stack.length) return { inner: s.slice(at + 1, i), next: i + 1 };
    } else if (Object.values(close).includes(c)) return null;
  }
  return null;
}

const cleanLabel = (s) => s.replace(/<br\s*\/?>/gi, ' ').replace(/["`]/g, '').replace(/\s+/g, ' ').trim();

const EDGE_TEXT_RE = /^(?:--\s*([^-=|>][^|>]*?)\s*-->|-\.\s*([^-=|>][^|>]*?)\s*\.->|==\s*([^-=|>][^|>]*?)\s*==>)/;
const ARROW_RE = /^(-{2,}>|-{3,}|-\.+->|={2,}>)(?:\s*\|([^|]*)\|)?/;

/** One statement ("A[x] --> B(y)") in canonical form, or null when it is not understood. */
function canonicalStatement(line) {
  let rest = line.trim();
  let out = '';
  for (;;) {
    const id = new RegExp(`^${ID}`).exec(rest)?.[0];
    if (!id) return null;
    out += id;
    rest = rest.slice(id.length).trimStart();
    if (/^[[({]/.test(rest)) {
      let open = rest[0];
      const b = balanced(rest, 0);
      if (!b) return null;
      let inner = b.inner.trim();
      // A((x)), A[[x]], A([x]), A[(x)], A{{x}}: the inner pair belongs to the shape.
      if (/^[[({]/.test(inner)) {
        const w = balanced(inner, 0);
        if (w && w.next === inner.length) {
          if (open === inner[0] && open !== '{') open += open;
          inner = w.inner;
        }
      }
      const label = cleanLabel(inner);
      if (!label) return null;
      const end = { '[': ']', '(': ')', '{': '}', '((': '))', '[[': ']]' }[open];
      out += `${open}"${label}"${end}`;
      rest = rest.slice(b.next).trimStart();
    }
    rest = rest.replace(/^:::[\w-]+\s*/, '');
    if (!rest) return out;
    const text = EDGE_TEXT_RE.exec(rest);
    const arrow = text ? null : ARROW_RE.exec(rest);
    if (!text && !arrow) return null;
    const kind = text ? (text[1] ? '-->' : text[2] ? '-.->' : '==>') : arrow[1].startsWith('-.') ? '-.->' : arrow[1].startsWith('=') ? '==>' : arrow[1].endsWith('>') ? '-->' : '---';
    const label = cleanLabel(text ? (text[1] ?? text[2] ?? text[3]) : (arrow[2] ?? ''));
    out += ` ${kind}${label ? `|"${label}"|` : ''} `;
    rest = rest.slice((text ?? arrow)[0].length).trimStart();
    if (!rest) return null;
  }
}

/**
 * The model's diagram in the canonical subset: no fence, one statement per
 * line, every label quoted, styling dropped. Lines that cannot be read stay as
 * they are (validateMermaid then reports them).
 */
export function normalizeMermaid(src) {
  const lines = String(src ?? '')
    .replace(/^\s*```[ \t]*(?:mermaid)?[ \t]*/i, '')
    .replace(/```\s*$/, '')
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/;$/, '').trim())
    .filter((l) => l && !l.startsWith('%%') && l.toLowerCase() !== 'mermaid')
    .filter((l) => !/^(style|classDef|class|click|linkStyle|direction)\s/i.test(l));
  return lines
    .map((l, i) => {
      if (i === 0 && /^(flowchart|graph)\b/i.test(l)) return l.replace(/^(flowchart|graph)\s+([A-Za-z]{2})$/i, (_, __, d) => `flowchart ${d.toUpperCase()}`);
      if (l === 'end') return l;
      const sub = /^subgraph\s+(.+)$/.exec(l);
      if (sub) {
        const named = new RegExp(`^(${ID})\\s*\\[(.+)\\]$`).exec(sub[1]);
        const title = cleanLabel(named ? named[2] : sub[1]);
        if (!named && new RegExp(`^${ID}$`).test(title)) return `subgraph ${title}`;
        return title ? `subgraph ${named ? named[1] : `group${i}`}["${title}"]` : l;
      }
      return canonicalStatement(l) ?? l;
    })
    .join('\n');
}

/** validateMermaid plus "is it a useful picture": at least 3 nodes, joined by edges. */
export function diagramProblems(code) {
  const problems = validateMermaid(code);
  if (problems.length) return problems;
  const bare = String(code).replace(/"[^"]*"/g, '""');
  const body = bare.split('\n').slice(1).filter((l) => !/^\s*(subgraph\b|end\s*$|%%)/.test(l));
  const ids = new Set();
  let edges = 0;
  for (const l of body) {
    const parts = l.split(/-->|---|-\.->|==>/);
    edges += parts.length - 1;
    for (const part of parts) {
      const id = new RegExp(`^\\s*(?:\\|[^|]*\\|)?\\s*(${ID})`).exec(part)?.[1];
      if (id) ids.add(id);
    }
  }
  if (ids.size < 3) return ['too few nodes: show at least 4 connected ideas'];
  if (!edges) return ['no arrows between the nodes'];
  return [];
}

const FENCE_RE = /```[ \t]*mermaid\b[ \t]*\r?\n?([\s\S]*?)(?:```|$)/gi;

/** Mermaid blocks of a markdown text: [{ full, code }]. */
export function mermaidBlocks(markdown) {
  return [...String(markdown ?? '').matchAll(FENCE_RE)].map((m) => ({ full: m[0], code: m[1].trim() }));
}

/**
 * Diagram check of a stored note: 'ok' (every diagram valid), 'missing' (none)
 * or 'invalid' (at least one cannot be drawn), with the first problems.
 */
export function diagramState(markdown) {
  const blocks = mermaidBlocks(markdown);
  if (!blocks.length) return { state: 'missing', problems: ['no diagram'] };
  const problems = blocks.flatMap((b) => diagramProblems(b.code));
  return problems.length ? { state: 'invalid', problems: problems.slice(0, 3) } : { state: 'ok', problems: [] };
}

/** Removes headings that have no content before the next heading of the same or higher level (or the end). */
export function dropEmptyHeadings(markdown) {
  const lines = String(markdown ?? '').split(/\r?\n/);
  const level = (l) => /^(#{1,6})\s/.exec(l)?.[1].length ?? 0;
  const keep = lines.map(() => true);
  for (let i = 0; i < lines.length; i++) {
    const lv = level(lines[i]);
    if (!lv) continue;
    let j = i + 1;
    let content = false;
    for (; j < lines.length; j++) {
      const lj = level(lines[j]);
      if (lj && lj <= lv) break;
      if (!lj && lines[j].trim() && !/^(n\/a|none|-|—)\.?$/i.test(lines[j].trim())) {
        content = true;
        break;
      }
      if (lj > lv) {
        content = true; // a sub-heading; it is judged on its own
        break;
      }
    }
    if (!content) keep[i] = false;
  }
  return lines.filter((_, i) => keep[i]).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Puts a diagram after the first section (definition), else at the end. */
export function insertDiagram(markdown, code) {
  const block = `\`\`\`mermaid\n${code.trim()}\n\`\`\``;
  const lines = String(markdown).split('\n');
  const headings = lines.map((l, i) => (/^##\s/.test(l) ? i : -1)).filter((i) => i >= 0);
  if (headings.length >= 2) {
    lines.splice(headings[1], 0, block, '');
    return lines.join('\n');
  }
  return `${String(markdown).trim()}\n\n${block}\n`;
}

const langRule = (lang) =>
  lang === 'hi'
    ? 'Write EVERYTHING in Hindi (Devanagari). Keep technical terms, formulae, units, abbreviations and proper names in English (e.g. "Mesh topology में हर device …"). Headings in Hindi too.'
    : 'Write everything in simple English.';

const scopeLine = (unit) =>
  `Exam: ${unit.examNames.join(', ')}. Subject: ${unit.subjectName}. Topic path: ${unit.path.join(' › ')}. Subtopic to cover: "${unit.name}".`;

export const NOTES_SYSTEM = `You are an experienced Indian competitive-exam teacher explaining one subtopic at the board. You write concise, exam-focused markdown study notes. You never pad, never write history or long theory, and never cover other topics.`;

/** New notes prompt (markdown, length follows the topic size). */
export function buildNotesPrompt(unit, lang) {
  return `${scopeLine(unit)}

Write study notes for ONLY this subtopic, as a teacher giving a quick overview at the board.
Length follows the size of the subtopic: a small subtopic gets short notes, a big one longer notes. No fixed word count, no filler, no repetition.

Use these sections in this order, ONLY where they apply. Leave out any section that does not apply — never write an empty heading or "not applicable":
1. "## Definition" — one or two simple sentences.
2. One clear, useful diagram (a mermaid fenced block: \`\`\`mermaid … \`\`\`) that shows the idea at a glance. This one is MANDATORY for every subtopic: notes without a valid diagram are not published.
3. "## Types / Main parts" — short bullets.
4. "## Advantages and disadvantages" — only if natural for this subtopic.
5. "## Exam facts" — formulae, numbers and must-remember facts (e.g. "Mesh topology: n(n−1)/2 links for n devices").
6. "## Trick" — a short memory trick or shortcut, if one exists.
7. "## Practice MCQs" — 2 or 3 exam-style MCQs, each with options (a)–(d), then "**Answer:** (x)" and a one-line explanation.

Rules:
- ${langRule(lang)}
- Markdown only: "##" headings, bullets, **bold**, tables only if they really help. Use plain-text maths (×, ÷, ², √, n(n−1)/2); no LaTeX.
- No introduction about the exam, no history, no other topics, no closing remarks.

Choosing the diagram. ${DIAGRAM_KINDS}

${MERMAID_RULES}

Return JSON: { "title": short title of the subtopic${lang === 'hi' ? ' in Hindi' : ''}, "markdown": the notes }.`;
}

/**
 * Just the diagram (first one invalid / missing, or an admin fixes an old
 * note). The note text keeps the picture about what the note teaches.
 */
export function buildDiagramPrompt(unit, lang, problems = [], noteMarkdown = '') {
  const note = String(noteMarkdown).replace(/```[\s\S]*?(?:```|$)/g, '').trim().slice(0, 5000);
  return `${scopeLine(unit)}

Draw ONE small mermaid flowchart that explains this subtopic at a glance.${problems.length ? ` The previous diagram was rejected: ${problems.slice(0, 3).join('; ')}.` : ''}
${DIAGRAM_KINDS}
Labels ${lang === 'hi' ? 'in Hindi (Devanagari; technical terms in English)' : 'in English'}; node ids always plain ASCII.
${note ? `\nThe note it belongs to (use its facts, do not contradict it):\n"""\n${note}\n"""\n` : ''}
${MERMAID_RULES}

Return JSON: { "mermaid": the diagram code WITHOUT the \`\`\` fence }.`;
}

export const REVISION_SYSTEM = `You write very short last-minute revision sheets for Indian competitive exams. Bullet points only, facts and formulae, no padding.`;

/** Quick revision prompt (short bullet markdown). */
export function buildRevisionPrompt(unit, lang) {
  return `${scopeLine(unit)}

Write a quick revision sheet for ONLY this subtopic: short markdown bullets (one line each) with the key definition, formulae, numbers, exam facts and one trick if any. Group with at most 3 "##" headings only if it helps. No diagrams, no MCQs, no history, no other topics, no filler. Length follows the subtopic size.
- ${langRule(lang)}
- Plain-text maths (×, ÷, ², √); no LaTeX.

Return JSON: { "title": short title${lang === 'hi' ? ' in Hindi' : ''}, "markdown": the bullets }.`;
}

export const MARKDOWN_SCHEMA = {
  type: 'OBJECT',
  properties: { title: { type: 'STRING' }, markdown: { type: 'STRING' } },
  required: ['title', 'markdown'],
};
export const DIAGRAM_SCHEMA = { type: 'OBJECT', properties: { mermaid: { type: 'STRING' } }, required: ['mermaid'] };

/** Hindi notes must actually be Hindi (Devanagari makes up a fair share of the letters). */
export function looksHindi(text) {
  const s = String(text ?? '').replace(/```[\s\S]*?```/g, '');
  const deva = (s.match(/[ऀ-ॿ]/g) ?? []).length;
  const latin = (s.match(/[A-Za-z]/g) ?? []).length;
  return deva > 0 && deva >= 0.4 * (deva + latin);
}

/** Tries for a diagram before a note is flagged "diagram missing". */
export const DIAGRAM_TRIES = 3;

/**
 * Asks fixDiagram(problems) → code up to [tries] times, telling it what was
 * wrong each time. Returns { code, problems, error }: code null = no valid
 * diagram. A used-up daily quota ends the tries at once.
 */
export async function repairDiagram(problems, fixDiagram, { tries = DIAGRAM_TRIES } = {}) {
  let last = problems;
  let error = null;
  for (let i = 0; i < tries; i++) {
    try {
      const code = normalizeMermaid(await fixDiagram(last));
      last = diagramProblems(code);
      error = null;
      if (!last.length) return { code, problems: [], error: null };
    } catch (err) {
      error = err;
      if (isDailyQuota(err) || err?.permanent) break;
    }
  }
  return { code: null, problems: last, error };
}

const fenced = (code) => `\`\`\`mermaid\n${code}\n\`\`\``;

/**
 * The note with exactly its valid diagrams: each one rewritten in the
 * canonical subset, invalid ones removed. { markdown, good, problems, at }
 * (`at` = where the first invalid one stood, for its replacement).
 */
function checkedDiagrams(markdown) {
  let problems = [];
  let good = 0;
  let spot = false;
  let md = String(markdown ?? '').replace(FENCE_RE, (_, raw) => {
    const code = normalizeMermaid(raw);
    const bad = diagramProblems(code);
    if (!bad.length) {
      good++;
      return fenced(code);
    }
    if (problems.length) return '';
    problems = bad;
    spot = true;
    return SPOT;
  });
  if (!problems.length && !good) problems = ['no diagram'];
  if (good && spot) md = md.replace(SPOT, () => '');
  return { markdown: md, good, problems, spot: spot && !good };
}
const SPOT = '\u0000diagram\u0000';

/**
 * Notes after the model's answer: diagrams checked and, when there is no valid
 * one, only the diagram is asked for again (fixDiagram(problems, markdown) →
 * code; see repairDiagram); empty headings removed. The rest of the note is
 * never regenerated. Returns { markdown, diagramOk, problems, error }.
 */
export async function finishNotes(markdown, fixDiagram, opts = {}) {
  const c = checkedDiagrams(String(markdown ?? '').trim());
  if (c.good) return { markdown: dropEmptyHeadings(c.markdown), diagramOk: true, problems: [], error: null };
  const text = c.markdown.replace(SPOT, () => '');
  const r = await repairDiagram(c.problems, (problems) => fixDiagram(problems, text), opts);
  let md = text;
  if (r.code) md = c.spot ? c.markdown.replace(SPOT, () => fenced(r.code)) : insertDiagram(text, r.code);
  return { markdown: dropEmptyHeadings(md), diagramOk: Boolean(r.code), problems: r.problems, error: r.error };
}
