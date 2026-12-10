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
 *   node:   Id | Id[Label] | Id(Label) | Id{Label} | Id((Label)) | Id[[Label]] | Id["quoted label"]
 *   edge:   -->  ---  -.->  ==>  with an optional label  -->|text|
 *   chains: A[x] --> B[y] --> C[z]
 *   subgraph Title … end   (balanced), comments %% …
 *   Id = letter then letters / digits / _ (not a keyword such as `end`);
 *   unquoted labels must not contain [ ] ( ) { } | " ; at most 40 lines.
 */

export const MERMAID_RULES = `Mermaid diagram rules (strict — anything else is rejected):
- Start with "flowchart TD" or "flowchart LR" on its own line.
- Node ids: plain ASCII letters/digits/underscore starting with a letter (A, B1, mesh_net). Never use "end" as an id.
- Node shapes only: A[Text], A(Text), A{Text}, A((Text)). Text must not contain brackets, braces, parentheses, quotes or "|". Hindi text is fine.
- Edges only: A --> B, A --- B, A -.-> B, A ==> B, with an optional label A -->|text| B. Chains like A --> B --> C are fine.
- Optional "subgraph Name" … "end" groups. No styles, classDef, click, links, HTML or markdown inside labels.
- At most 15 nodes; keep it small and readable.`;

const DIRECTIONS = new Set(['TD', 'TB', 'LR', 'RL', 'BT']);
const KEYWORDS = new Set(['end', 'subgraph', 'graph', 'flowchart', 'style', 'classdef', 'class', 'click', 'linkstyle', 'direction']);
const ID = String.raw`[A-Za-z][A-Za-z0-9_]*`;
const PLAIN = String.raw`[^\[\]\(\)\{\}|"\n]+`;
const SHAPE = String.raw`(?:\[\[${PLAIN}\]\]|\(\(${PLAIN}\)\)|\["[^"\n]+"\]|\[${PLAIN}\]|\(${PLAIN}\)|\{${PLAIN}\})`;
const NODE_RE = new RegExp(String.raw`^\s*(${ID})(${SHAPE})?\s*`);
const EDGE_RE = new RegExp(String.raw`^\s*(-->|---|-\.->|==>)(\|[^|"\n\[\]\{\}\(\)]+\|)?\s*`);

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
      if (/[[\](){}|"]/.test(line.slice(9))) problems.push(`${at}: subgraph title has special characters`);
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

const FENCE_RE = /```mermaid[ \t]*\r?\n([\s\S]*?)```/g;

/** Mermaid blocks of a markdown text: [{ full, code }]. */
export function mermaidBlocks(markdown) {
  return [...String(markdown ?? '').matchAll(FENCE_RE)].map((m) => ({ full: m[0], code: m[1].trim() }));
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
2. One small diagram (a mermaid fenced block: \`\`\`mermaid … \`\`\`) that shows the idea at a glance. Include at least one diagram.
3. "## Types / Main parts" — short bullets.
4. "## Advantages and disadvantages" — only if natural for this subtopic.
5. "## Exam facts" — formulae, numbers and must-remember facts (e.g. "Mesh topology: n(n−1)/2 links for n devices").
6. "## Trick" — a short memory trick or shortcut, if one exists.
7. "## Practice MCQs" — 2 or 3 exam-style MCQs, each with options (a)–(d), then "**Answer:** (x)" and a one-line explanation.

Rules:
- ${langRule(lang)}
- Markdown only: "##" headings, bullets, **bold**, tables only if they really help. Use plain-text maths (×, ÷, ², √, n(n−1)/2); no LaTeX.
- No introduction about the exam, no history, no other topics, no closing remarks.

${MERMAID_RULES}

Return JSON: { "title": short title of the subtopic${lang === 'hi' ? ' in Hindi' : ''}, "markdown": the notes }.`;
}

/** One more try for just the diagram (when the first one was invalid / missing). */
export function buildDiagramPrompt(unit, lang, problems = []) {
  return `${scopeLine(unit)}

Draw ONE small mermaid flowchart that explains this subtopic at a glance.${problems.length ? ` The previous diagram was rejected: ${problems.slice(0, 3).join('; ')}.` : ''}
Labels ${lang === 'hi' ? 'in Hindi (technical terms in English)' : 'in English'}.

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

/**
 * Notes after the model's answer: diagrams checked (one repair try through
 * `fixDiagram(problems)` → code | null), empty headings removed.
 * Returns { markdown, diagramOk }.
 */
export async function finishNotes(markdown, fixDiagram) {
  let md = String(markdown ?? '').trim();
  const blocks = mermaidBlocks(md);
  const bad = blocks.filter((b) => validateMermaid(b.code).length);
  const good = blocks.length - bad.length;
  if (bad.length || !blocks.length) {
    const problems = bad.length ? validateMermaid(bad[0].code) : ['no diagram'];
    let fixed = null;
    try {
      fixed = await fixDiagram(problems);
    } catch {
      fixed = null;
    }
    fixed = fixed ? String(fixed).replace(/^```(?:mermaid)?\s*|```\s*$/g, '').trim() : null;
    const fixedOk = fixed && !validateMermaid(fixed).length;
    // The first invalid block is replaced by the repaired one; the others are stripped.
    bad.forEach((b, i) => {
      md = md.replace(b.full, i === 0 && fixedOk ? `\`\`\`mermaid\n${fixed}\n\`\`\`` : '');
    });
    if (!blocks.length && fixedOk) md = insertDiagram(md, fixed);
    md = dropEmptyHeadings(md);
    return { markdown: md, diagramOk: Boolean(fixedOk || good) };
  }
  return { markdown: dropEmptyHeadings(md), diagramOk: true };
}
