// Quick Revision: last-minute, subject-aware revision for any syllabus chapter
// (or learning unit) of any exam. One SHARED copy per chapter × language ×
// syllabus version (collection revision_content) — generated once, validated,
// then served to every student. Students' bookmarks / revised / recent /
// "My Library" entries live in revision_progress (per user).
//
// Validation here is STRUCTURAL (types, completeness, duplicates, symbol
// coverage, equation atom balance, language, unverifiable claims). It cannot
// prove that a fact is true — admin review (status 'approved') is the only
// human accuracy check.
import crypto from 'node:crypto';

import { AiServiceError, GenerationError } from './questionGenerator.js';
import { GeminiJsonClient } from './geminiClient.js';

/**
 * Bump when the prompt, schema or validation rules change. The version is
 * part of the cache key: copies of an older version stay stored and readable
 * (served with `outdated: true`) and are only regenerated when a student asks.
 *   v1 — first release.
 *   v2 — subject-specific guides, symbol units, rule examples, asOf date,
 *        stricter formula / equation / language / claim checks.
 */
export const REVISION_VERSION = 2;

// ── Subject kinds ───────────────────────────────────────────────────────────

export const SUBJECT_KINDS = ['mathematics', 'reasoning', 'computer', 'physics', 'chemistry', 'biology', 'general_awareness', 'english', 'general'];

/**
 * Picks the revision format from the subject (and chapter) id/name, so new
 * exams work without code changes. Science subjects are split by chapter.
 */
export function subjectKind(subject, chapterName = '') {
  const s = `${subject.id} ${subject.name}`.toLowerCase();
  const c = String(chapterName).toLowerCase();
  if (/quant|math|numerical|arith|statistic|data analysis|data interpretation|sm_science_math/.test(s) && !/science/.test(c.replace(/math/g, ''))) {
    if (/sm_science_math/.test(s) && /physic|chemi|biolog|science/.test(c)) return scienceKind(c);
    return 'mathematics';
  }
  if (/reason|intelligence|logical|mental ability|sm_logical|sm_mental/.test(s)) return 'reasoning';
  if (/computer|professional_it|\bit\b|information tech|digital|operating_system|dbms|data_structure|algorithm/.test(s)) return 'computer';
  if (/english|hindi language|grammar|^hindi/.test(s)) return 'english';
  if (/physic/.test(s)) return 'physics';
  if (/chemi/.test(s)) return 'chemistry';
  if (/biolog|life science/.test(s)) return 'biology';
  // Engineering / technical papers: laws, formulas with units, solved numericals.
  if (/technical|engineering|je_/.test(s)) return scienceKind(c) === 'general' ? 'physics' : scienceKind(c);
  if (/science/.test(s)) return scienceKind(c);
  if (/awareness|general studies|\bgk\b|banking|economy|current|polity|history|geograph/.test(s)) return 'general_awareness';
  return 'general';
}

function scienceKind(chapter) {
  if (/physic|motion|force|energy|electric|magnet|light|sound|heat|wave|gravit|optic|work|power|pressure/.test(chapter)) return 'physics';
  if (/chemi|acid|base|salt|metal|carbon|periodic|reaction|element|compound|atom|bond/.test(chapter)) return 'chemistry';
  if (/biolog|cell|plant|animal|human|disease|nutrition|genetic|evolution|organ|tissue|ecolog/.test(chapter)) return 'biology';
  return 'general';
}

/** What the AI must write for each kind (fields are only filled when relevant to the chapter). */
export const KIND_GUIDE = {
  mathematics: `MATHEMATICS / QUANTITATIVE (also statistics) — formulas are the heart of this revision.
- formulas: EVERY important exam formula of the chapter (as many as the chapter really has — a small chapter may have 2),
  grouped with "group" sub-headings when there are many. Each formula:
  name; formula (Unicode maths: ×, ÷, √, ², ³, ⁿ, π, ≤, ≥, ≠, fractions as (a/b); it must contain "=" or a relation);
  meaning (what it tells you); symbols: EVERY letter/variable that appears in the formula, including the left-hand side,
  each with its meaning; conditions (when it applies / exceptions, "" if none);
  example: a SHORT solved exam-style example — numbered calculation steps whose last step reaches the final answer, and the
  answer (numbers must be correct and must appear in the steps); shortcut (a trick if one exists, else "").
- confusions: commonly confused formulas (e.g. SI vs CI). tricks: useful shortcuts. mistakes: common calculation mistakes.
- examPoints, lastMinute, quiz.`,
  reasoning: `REASONING — rules, patterns and methods.
- concepts: rules and patterns of the chapter (e.g. series types, coding patterns, syllogism rules, direction conventions);
  body = the rule + how to apply it (solving method).
- examples: short solved examples, one per common question pattern, numbered steps + answer.
- tricks (shortcuts), mistakes (common traps), confusions, examPoints, lastMinute, quiz.`,
  computer: `COMPUTER SCIENCE / IT — exact technical knowledge.
- definitions: important technical definitions.
- concepts: architectures and components (describe layers/components in order), protocols, algorithms (steps, complexity).
- tables: comparison tables (e.g. TCP vs UDP, OSI layers with protocols, normal forms).
- facts: technical facts and exam one-liners (ports, full forms, complexities, shortcut keys).
- mistakes / confusions: exam traps and commonly confused terms. examPoints, lastMinute, quiz.
- diagram: ONLY a labelled structure you are certain of (e.g. OSI layers in order); otherwise null.`,
  physics: `PHYSICS.
- concepts: laws and principles in words (one law per item).
- definitions: important definitions, each with its SI unit where it has one.
- formulas: important formulas — name, formula, meaning, symbols (EVERY symbol incl. the left-hand side, each with "unit" =
  its SI unit, "" if dimensionless), conditions, and a SHORT numerical example with steps and an answer WITH its unit.
- tables (differences, quantities with SI units), facts, mistakes (common conceptual mistakes), examPoints, lastMinute, quiz.
- diagram: only if a labelled diagram can be described exactly; else null.`,
  chemistry: `CHEMISTRY.
- definitions: important definitions.
- concepts: periodic trends (direction across a period / down a group, with the reason), properties.
- reactions: important reactions as BALANCED chemical equations (same number of each atom on both sides; Unicode
  subscripts H₂O, CO₂; arrow →, ⇌ for reversible); conditions (heat, catalyst, temperature) go in "note", not in the equation.
- tables (properties / comparisons), facts (frequently tested), mistakes, examPoints, lastMinute, quiz.`,
  biology: `BIOLOGY.
- definitions.
- concepts: processes as an ordered sequence of steps, structures with their functions, classifications.
- tables (comparisons / classifications), facts, mistakes, examPoints, lastMinute, quiz.
- diagram: a labelled structure only if you are certain of every label; else null.`,
  general_awareness: `GENERAL AWARENESS / HISTORY / POLITY / GEOGRAPHY / ECONOMY — exam facts.
- facts: important facts (events, personalities, places, constitutional articles, schemes) — one fact per item.
- timeline: dates and events in chronological order, where the chapter has a sequence.
- definitions: constitutional / economic terms; tables: comparisons; examPoints (recall points), lastMinute, quiz.
- Only well-established facts. TIME-SENSITIVE information (office holders, rankings, records, budgets, rates, latest
  schemes) changes: include it only if important, always write "as of <month year>" in that item, and set "asOf" to the
  reference date of the newest such fact. If there is none, asOf = "".`,
  english: `ENGLISH / LANGUAGE.
- concepts: grammar rules — heading = rule name, body = the rule, correct = a correct example sentence,
  incorrect = an incorrect sentence showing the common error ("" if not applicable).
- definitions (parts of speech, voice, narration terms).
- vocabulary: words with meaning (synonyms / antonyms / idioms and phrases as relevant to the chapter).
- mistakes (common errors), tricks, examPoints (exam-relevant patterns), lastMinute, quiz.
- Examples, words and sentences stay in the language being tested (English or Hindi) whatever the explanation language is.`,
  general: `GENERAL — use the most suitable concise revision format for this chapter.
- definitions, concepts, facts, tables, examples (only where useful), mistakes, examPoints, lastMinute, quiz.`,
};

// ── Schema (Gemini structured output) ───────────────────────────────────────

const obj = (properties, required = Object.keys(properties)) => ({ type: 'OBJECT', properties, required });
const str = { type: 'STRING' };
const strList = { type: 'ARRAY', items: str };
const nullable = (s) => ({ ...s, nullable: true });

export const REVISION_SCHEMA = obj(
  {
    overview: str,
    asOf: str,
    definitions: { type: 'ARRAY', items: obj({ term: str, definition: str }) },
    concepts: { type: 'ARRAY', items: obj({ heading: str, body: str, correct: str, incorrect: str }, ['heading', 'body']) },
    formulas: {
      type: 'ARRAY',
      items: obj(
        {
          group: str,
          name: str,
          formula: str,
          meaning: str,
          symbols: { type: 'ARRAY', items: obj({ symbol: str, meaning: str, unit: str }, ['symbol', 'meaning']) },
          conditions: str,
          example: obj({ problem: str, steps: strList, answer: str }),
          shortcut: str,
        },
        ['name', 'formula', 'meaning', 'symbols', 'example'],
      ),
    },
    reactions: { type: 'ARRAY', items: obj({ equation: str, note: str }) },
    examples: { type: 'ARRAY', items: obj({ title: str, problem: str, steps: strList, answer: str }) },
    facts: strList,
    timeline: { type: 'ARRAY', items: obj({ when: str, event: str }) },
    vocabulary: { type: 'ARRAY', items: obj({ word: str, meaning: str }) },
    tables: { type: 'ARRAY', items: obj({ title: str, headers: strList, rows: { type: 'ARRAY', items: strList } }) },
    tricks: strList,
    confusions: strList,
    mistakes: strList,
    examPoints: strList,
    lastMinute: strList,
    quiz: { type: 'ARRAY', items: obj({ question: str, options: strList, correctIndex: { type: 'INTEGER' }, explanation: str }) },
    diagram: nullable(obj({ title: str, parts: { type: 'ARRAY', items: obj({ label: str, description: str }) } })),
  },
  ['overview', 'lastMinute', 'examPoints'],
);

const SYSTEM_PROMPT = `You write QUICK REVISION material for Indian government-exam students (Railway, SSC, Banking and others):
the last-minute revision pages of a good textbook — exact, concise, scannable. It is NOT full study notes: no long
explanations, no introductions, no history of the topic unless the topic is history.
Rules:
- Stay inside the given chapter scope. Accuracy first: never invent facts, formulas, dates, statistics, or
  "asked in <exam/year>" / previous-year-question claims (they cannot be verified — never write them).
- Every item is self-contained and separate (one point per list item; no run-on paragraphs; no item repeated in another
  section).
- Size follows the chapter: a small chapter gets a short revision. Leave a field as an empty list ("" or null for
  diagram) when it does not apply — never pad with filler such as "N/A" or generic advice.
- No markdown headings, no LaTeX, no HTML. Plain text with Unicode symbols; "**bold**" is allowed for a key term.
- Quiz: 5-8 MCQs (fewer for a very small chapter) with 4 distinct options, exactly one correct (correctIndex 0-3),
  short explanation.`;

export function buildRevisionPrompt({ exam, subject, chapter, scope, language, kind }) {
  const lang =
    language === 'hi'
      ? `LANGUAGE: Hindi (Devanagari) for ALL explanations, meanings, examples, points and quiz text. Keep standard maths
symbols, chemical formulas, units and technical abbreviations (e.g. TCP, CPU, SI) as they are; you may add the English
term in brackets once. Do not write English sentences.`
      : 'LANGUAGE: English throughout, with correct technical terminology. Do not write Hindi sentences.';
  return `Exam: ${exam.name}
Subject: ${subject.name}
Chapter: ${chapter}
Syllabus scope:
${scope}

${KIND_GUIDE[kind] ?? KIND_GUIDE.general}

Always: overview (2-3 sentences on what the chapter covers), examPoints (the frequently tested points — usually 4-10),
lastMinute (one-line points to read just before the exam — usually 5-12). asOf = "" unless a time-sensitive fact is included.
${lang}`;
}

// ── Validation helpers ──────────────────────────────────────────────────────

const clean = (v, max = 1200) => (typeof v === 'string' ? v.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : typeof v === 'number' ? String(v) : '');
const list = (v) => (Array.isArray(v) ? v : []);
/** Comparison key: case, spacing and punctuation do not make an item "different". */
const norm = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
const uniq = (items, keyOf) => {
  const seen = new Set();
  return items.filter((x) => {
    const k = norm(keyOf(x));
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/** "N/A", "-", "none", "…", "लागू नहीं" — an entry with no content. */
const PLACEHOLDER = /^(n\s*\/?\s*a|na|nil|none|null|undefined|tbd|todo|not applicable|not available|no data|no .{0,20} (available|applicable)|लागू नहीं|कोई नहीं|उपलब्ध नहीं)\.?$/i;
export function meaningful(s) {
  const t = clean(s);
  if (!t || PLACEHOLDER.test(t)) return false;
  return /[\p{L}\p{N}]/u.test(t); // "5" or "B" is a real answer; "-" / "…" is not
}
const text = (v, max) => (meaningful(v) ? clean(v, max) : '');
const strings = (v, n, max = 400) => uniq(list(v).map((x) => text(x, max)).filter(Boolean), (x) => x).slice(0, n);

/** Share of letters that are Devanagari (0..1). */
export function devanagariShare(s) {
  const letters = String(s).match(/\p{L}/gu) ?? [];
  if (!letters.length) return 0;
  return letters.filter((c) => /[ऀ-ॿ]/.test(c)).length / letters.length;
}

// Unverifiable exam-history claims ("asked in SSC CGL 2023", PYQ) — never shared.
const PYQ_CLAIM = /\b(asked (in|every|repeatedly|many times)|was asked|has been asked|appeared in (the )?(exam|paper|last|previous|\w+ \d{4})|previous[- ]years?('s)? (question|paper|exam)|\bpyqs?\b|repeated in (the )?(last|previous)|came in (the )?(ssc|rrb|ibps|sbi|upsc|exam))|(ssc|rrb|ibps|sbi|upsc|ntpc|cgl|chsl)\s+[\w ]{0,12}(19|20)\d{2}\s*(exam|paper|shift|में)|में पूछा|पूछा गया|पिछले (वर्ष|साल|वर्षों)/i;
// Office holders / records that change. Role-based phrasing is checked for every kind.
const ROLE_NOW = /\b(current|present|incumbent|new|newly appointed|sitting)\s+(?:[A-Za-z.]+\s+){0,2}(prime minister|president|vice[- ]president|chief (minister|justice|election commissioner)|minister|governor|ceo|chairman|chairperson|director|secretary|head|captain|speaker)\b|वर्तमान\s+(प्रधानमंत्री|राष्ट्रपति|मुख्यमंत्री|मंत्री|राज्यपाल|गवर्नर|अध्यक्ष)/i;
// Generic time words: only for GA / general (physics "current", biology "present in" are not time words).
const TIME_WORD = /\b(currently|latest|at present|presently|recently|as of now|till date|so far|this year|last year|newly launched)\b|वर्तमान में|हाल ही|अब तक|इस वर्ष|नवीनतम/i;
const YEAR = /\b(19|20)\d{2}\b|(19|20)\d{2}/;

/** Light LaTeX → Unicode repair (the prompt forbids LaTeX, but models slip). */
function unlatex(s) {
  return s
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\\(times)\b/g, '×').replace(/\\(cdot)\b/g, '·').replace(/\\div\b/g, '÷')
    .replace(/\\pi\b/g, 'π').replace(/\\theta\b/g, 'θ').replace(/\\alpha\b/g, 'α').replace(/\\beta\b/g, 'β')
    .replace(/\\leq?\b/g, '≤').replace(/\\geq?\b/g, '≥').replace(/\\neq?\b/g, '≠').replace(/\\approx\b/g, '≈')
    .replace(/\\left|\\right/g, '').replace(/\$/g, '');
}

const RELATION = /[=≈∝<>≤≥≠≡]/;
function bracketsBalanced(s) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of s) {
    if ('([{'.includes(ch)) stack.push(ch);
    else if (pairs[ch]) { if (stack.pop() !== pairs[ch]) return false; }
  }
  return stack.length === 0;
}

// Words that may appear in a formula without being a variable.
const NOT_VARS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'cosec', 'csc', 'log', 'ln', 'lim', 'max', 'min', 'lcm', 'hcf', 'gcd', 'mod', 'exp', 'and', 'or', 'if', 'of', 'to', 'for', 'the', 'rs', 'π']);
/**
 * Short letter tokens of a formula = its variables ("SI", "P", "v₁", "ⁿ").
 * Longer words ("Speed", "Amount") are names, not symbols.
 */
export function formulaVariables(formula) {
  const s = String(formula).normalize('NFKC');
  const tokens = s.match(/[A-Za-zͰ-Ͽ]+\d*/g) ?? [];
  return [...new Set(tokens.filter((t) => t.replace(/\d+$/, '').length <= 3 && !NOT_VARS.has(t.toLowerCase())))];
}
/** Variables of [formula] that no symbol row explains. */
export function unexplainedSymbols(formula, symbols) {
  const explained = new Set();
  for (const s of symbols) for (const part of String(s.symbol).normalize('NFKC').split(/[\s,/;]+|\band\b|या|और/)) if (part) explained.add(part.replace(/[()]/g, ''));
  const known = (v) => explained.has(v) || explained.has(v.replace(/\d+$/, ''));
  // "at" in "v = u + at" is a × t: fine when every letter is explained.
  return formulaVariables(formula).filter((v) => !known(v) && ![...v.replace(/\d+$/, '')].every(known));
}

/** First number in [s] ("Rs 1,200.50" → "1200.5"), or null. */
function firstNumber(s) {
  const m = String(s).normalize('NFKC').replace(/(\d),(?=\d{2,3}\b)/g, '$1').match(/\d+(?:\.\d+)?/);
  return m ? String(Number(m[0])) : null;
}
/** The final numeric answer must actually be reached in the steps. */
function answerInSteps(answer, steps) {
  const n = firstNumber(answer);
  if (n == null) return true;
  const body = steps.join(' ').normalize('NFKC').replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  return (body.match(/\d+(?:\.\d+)?/g) ?? []).some((x) => String(Number(x)) === n);
}

// ── Chemical equations ──────────────────────────────────────────────────────

const ELEMENTS = new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '));
const ARROW = /\s*(?:→|⟶|⇌|⇄|⇆|-+>|=)\s*/;

function parseSpecies(raw) {
  let s = raw.replace(/\((s|l|g|aq)\)/g, '').replace(/[↑↓]/g, '').replace(/[⁺⁻]+$|[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]$/u, '').trim();
  if (/^(heat|energy|light|electricity|δ|Δ|catalyst|ऊष्मा|ऊर्जा|प्रकाश)$/i.test(s)) return new Map(); // energy term
  const coef = s.match(/^(\d+)\s*/);
  const k = coef ? Number(coef[1]) : 1;
  if (coef) s = s.slice(coef[0].length);
  s = s.normalize('NFKC'); // H₂O → H2O
  if (!/^[A-Za-z0-9()[\]]+$/.test(s)) return null;
  let i = 0;
  function group() {
    const counts = new Map();
    while (i < s.length) {
      const ch = s[i];
      if (ch === '(' || ch === '[') {
        i++;
        const inner = group();
        if (inner == null || (s[i] !== ')' && s[i] !== ']')) return null;
        i++;
        const n = s.slice(i).match(/^\d+/);
        if (n) i += n[0].length;
        for (const [el, c] of inner) counts.set(el, (counts.get(el) ?? 0) + c * (n ? Number(n[0]) : 1));
      } else if (ch === ')' || ch === ']') {
        return counts;
      } else {
        const m = s.slice(i).match(/^([A-Z][a-z]?)(\d*)/);
        if (!m || !ELEMENTS.has(m[1])) return null;
        i += m[0].length;
        counts.set(m[1], (counts.get(m[1]) ?? 0) + (m[2] ? Number(m[2]) : 1));
      }
    }
    return counts;
  }
  const counts = group();
  if (counts == null || i !== s.length || counts.size === 0) return null;
  for (const [el, c] of counts) counts.set(el, c * k);
  return counts;
}
function sideAtoms(side) {
  const total = new Map();
  for (const part of side.split(/\s+\+\s+|\s*\+\s*(?=\d*\s*[A-Z(])/)) {
    if (!part.trim()) continue;
    const c = parseSpecies(part.trim());
    if (c == null) return null;
    for (const [el, n] of c) total.set(el, (total.get(el) ?? 0) + n);
  }
  return total;
}
/**
 * Atom balance of a chemical equation:
 *   'balanced' | 'unbalanced' | 'unchecked' (could not parse — kept) | 'invalid' (no arrow / no sides).
 */
export function equationBalance(equation) {
  const eq = String(equation).replace(/\s*\[[^\]]*\]\s*$/, '');
  const sides = eq.split(ARROW);
  if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) return 'invalid';
  // Conditions written over the arrow ("→(heat)") are not species.
  const right = sides[1].replace(/^\([^)]*[a-z]{3,}[^)]*\)\s*/i, '');
  const l = sideAtoms(sides[0]);
  const r = sideAtoms(right);
  if (!l || !r || !l.size || !r.size) return 'unchecked';
  if (l.size !== r.size) return 'unbalanced';
  for (const [el, n] of l) if (r.get(el) !== n) return 'unbalanced';
  return 'balanced';
}

// ── Validation ──────────────────────────────────────────────────────────────

/**
 * Cleans the AI answer and decides if it may be published. Throws
 * GenerationError (code AI_INCOMPLETE, nothing saved) when required content is
 * missing or wrong. Returns { content, quality } — quality lists the checks
 * that passed and any parts that were dropped (with the reason).
 *
 * Minimums scale with the chapter: a field that does not apply may be empty;
 * only the subject's core (e.g. formulas OR solved examples for maths) is
 * required, never a fixed count that would force filler.
 */
export function checkRevision(raw, { kind, language }) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const dropped = [];
  const drop = (what) => dropped.push(what);

  const asOfRaw = clean(r.asOf, 60);
  const content = {
    overview: text(r.overview, 1500),
    asOf: YEAR.test(asOfRaw) ? asOfRaw : '',
    definitions: uniq(list(r.definitions).map((d) => ({ term: text(d?.term, 160), definition: text(d?.definition, 600) })).filter((d) => d.term && d.definition), (d) => d.term).slice(0, 25),
    concepts: uniq(
      list(r.concepts)
        .map((c) => ({ heading: text(c?.heading, 160), body: text(c?.body, 2000), correct: text(c?.correct, 400), incorrect: text(c?.incorrect, 400) }))
        .filter((c) => c.heading && c.body),
      (c) => c.heading,
    ).slice(0, 25),
    formulas: [],
    reactions: [],
    examples: [],
    facts: strings(r.facts, 40),
    timeline: uniq(list(r.timeline).map((t) => ({ when: text(t?.when, 80), event: text(t?.event, 400) })).filter((t) => t.when && t.event), (t) => `${t.when} ${t.event}`).slice(0, 30),
    vocabulary: uniq(list(r.vocabulary).map((v) => ({ word: text(v?.word, 120), meaning: text(v?.meaning, 400) })).filter((v) => v.word && v.meaning), (v) => v.word).slice(0, 40),
    tables: list(r.tables)
      .map((t) => {
        const headers = list(t?.headers).map((h) => clean(h, 80)).filter(Boolean).slice(0, 6);
        const rows = uniq(
          list(t?.rows).map((row) => list(row).map((c) => clean(c, 300)).slice(0, headers.length)).filter((row) => row.length === headers.length && row.filter(meaningful).length >= 2),
          (row) => row.join('|'),
        );
        return { title: clean(t?.title, 160), headers, rows: rows.slice(0, 30) };
      })
      .filter((t) => t.headers.length >= 2 && new Set(t.headers.map(norm)).size === t.headers.length && t.rows.length >= 1)
      .slice(0, 8),
    tricks: strings(r.tricks, 15),
    confusions: strings(r.confusions, 12),
    mistakes: strings(r.mistakes, 12),
    examPoints: strings(r.examPoints, 15),
    lastMinute: strings(r.lastMinute, 20, 300),
    quiz: [],
    diagram: null,
  };

  // Solved examples: problem, steps and an answer that the steps actually reach.
  for (const e of list(r.examples)) {
    const ex = { title: text(e?.title, 160), problem: text(e?.problem, 1000), steps: strings(e?.steps, 12, 500), answer: text(e?.answer, 300) };
    if (!ex.problem || !ex.steps.length || !ex.answer) drop(`example:${ex.title || '?'}:incomplete`);
    else if (!answerInSteps(ex.answer, ex.steps)) drop(`example:${ex.title || '?'}:answer-not-in-steps`);
    else content.examples.push(ex);
  }
  content.examples = uniq(content.examples, (e) => e.problem).slice(0, 12);

  // Formulas: a relation, balanced brackets, every variable explained, a solved example.
  const formulasIn = list(r.formulas);
  for (const f of formulasIn) {
    const formula = {
      group: clean(f?.group, 120),
      name: text(f?.name, 160),
      formula: unlatex(clean(f?.formula, 400)),
      meaning: text(f?.meaning, 800),
      symbols: uniq(
        list(f?.symbols).map((s) => ({ symbol: unlatex(clean(s?.symbol, 40)), meaning: text(s?.meaning, 300), unit: clean(s?.unit, 40) })).filter((s) => s.symbol && s.meaning),
        (s) => s.symbol,
      ).slice(0, 14),
      conditions: text(f?.conditions, 600),
      example: { problem: text(f?.example?.problem, 800), steps: strings(f?.example?.steps, 12, 400), answer: text(f?.example?.answer, 200) },
      shortcut: text(f?.shortcut, 500),
    };
    const id = formula.name || formula.formula || '?';
    if (!formula.name || !formula.formula || !formula.meaning || !formula.symbols.length || !formula.example.problem || !formula.example.steps.length || !formula.example.answer) drop(`formula:${id}:incomplete`);
    else if (!RELATION.test(formula.formula)) drop(`formula:${id}:no-relation`);
    else if (!bracketsBalanced(formula.formula)) drop(`formula:${id}:brackets`);
    else if (unexplainedSymbols(formula.formula, formula.symbols).length) drop(`formula:${id}:symbols(${unexplainedSymbols(formula.formula, formula.symbols).join(',')})`);
    else if (!answerInSteps(formula.example.answer, formula.example.steps)) drop(`formula:${id}:answer-not-in-steps`);
    else content.formulas.push(formula);
  }
  content.formulas = uniq(content.formulas, (f) => f.formula).slice(0, 30);

  // Reactions: an arrow between two sides; atoms balanced when the equation can be parsed.
  const reactionsIn = list(r.reactions);
  for (const x of reactionsIn) {
    const reaction = { equation: clean(x?.equation, 300), note: text(x?.note, 400) };
    const state = reaction.equation ? equationBalance(reaction.equation) : 'invalid';
    if (state === 'invalid' || state === 'unbalanced') drop(`reaction:${reaction.equation || '?'}:${state}`);
    else content.reactions.push(reaction);
  }
  content.reactions = uniq(content.reactions, (x) => x.equation).slice(0, 30);

  // Quiz: 4 distinct options, one valid answer index, no repeated question.
  for (const q of list(r.quiz)) {
    const options = list(q?.options).map((o) => clean(o, 200).replace(/^\(?[A-Da-d][).:]\s+/, ''));
    const idx = typeof q?.correctIndex === 'string' && /^\d$/.test(q.correctIndex.trim()) ? Number(q.correctIndex) : q?.correctIndex;
    const item = { question: text(q?.question, 500), options, correctIndex: idx, explanation: text(q?.explanation, 500) };
    const ok = item.question && options.length === 4 && options.every(Boolean) && new Set(options.map(norm)).size === 4 && Number.isInteger(idx) && idx >= 0 && idx < 4;
    if (ok) content.quiz.push(item);
    else drop(`quiz:${item.question.slice(0, 40) || '?'}`);
  }
  content.quiz = uniq(content.quiz, (q) => q.question).slice(0, 10);

  // Diagram: only a real labelled structure (≥3 labelled parts).
  const parts = uniq(list(r.diagram?.parts).map((p) => ({ label: text(p?.label, 80), description: text(p?.description, 300) })).filter((p) => p.label && p.description), (p) => p.label);
  if (r.diagram && parts.length >= 3) content.diagram = { title: clean(r.diagram.title, 160), parts: parts.slice(0, 12) };
  else if (r.diagram) drop('diagram');

  // Same point repeated across sections (lastMinute is a deliberate recap and keeps its own list).
  const seen = new Set();
  for (const key of ['facts', 'examPoints', 'tricks', 'confusions', 'mistakes']) {
    const before = content[key].length;
    content[key] = content[key].filter((x) => {
      const k = norm(x);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (content[key].length < before) drop(`${key}:duplicate(${before - content[key].length})`);
  }

  // Unverifiable previous-year claims and undated time-sensitive claims are removed.
  const timeSensitiveKinds = kind === 'general_awareness' || kind === 'general';
  const undated = (x) => !YEAR.test(x) && !content.asOf && (ROLE_NOW.test(x) || (timeSensitiveKinds && TIME_WORD.test(x)));
  for (const key of ['facts', 'examPoints', 'lastMinute', 'tricks', 'confusions', 'mistakes']) {
    const before = content[key].length;
    content[key] = content[key].filter((x) => !PYQ_CLAIM.test(x));
    if (content[key].length < before) drop(`${key}:unverifiable-claim`);
    const mid = content[key].length;
    content[key] = content[key].filter((x) => !undated(x));
    if (content[key].length < mid) drop(`${key}:undated-time-sensitive`);
  }
  for (const key of ['concepts', 'examples']) {
    const before = content[key].length;
    content[key] = content[key].filter((x) => !PYQ_CLAIM.test(`${x.title ?? x.heading ?? ''} ${x.body ?? x.problem ?? ''}`));
    if (content[key].length < before) drop(`${key}:unverifiable-claim`);
  }
  {
    const before = content.timeline.length;
    content.timeline = content.timeline.filter((t) => !PYQ_CLAIM.test(t.event) && !(ROLE_NOW.test(t.event) && !YEAR.test(`${t.when} ${t.event}`)));
    if (content.timeline.length < before) drop('timeline:claim');
  }
  content.quiz = content.quiz.filter((q) => !PYQ_CLAIM.test(`${q.question} ${q.explanation}`));

  // ── Publish decision ────────────────────────────────────────────────────
  const problems = [];
  const n = (...keys) => keys.reduce((a, k) => a + (k === 'tableRows' ? content.tables.reduce((s, t) => s + t.rows.length, 0) : content[k].length), 0);
  if (content.overview.length < 40) problems.push('overview');
  if (content.lastMinute.length < 3) problems.push('lastMinute');
  if (content.examPoints.length < 2) problems.push('examPoints');
  // Mostly-broken output is not trusted even if a few items survived.
  const brokenShare = (input, kept) => (input >= 2 ? (input - kept) / input : 0);
  switch (kind) {
    case 'mathematics':
      if (content.formulas.length < 1 && content.examples.length < 2) problems.push('formulas');
      if (brokenShare(formulasIn.length, content.formulas.length) > 0.5) problems.push('formulas');
      break;
    case 'physics':
      if (n('formulas', 'concepts', 'definitions') < 2) problems.push('physics');
      if (brokenShare(formulasIn.length, content.formulas.length) > 0.5) problems.push('formulas');
      break;
    case 'chemistry':
      if (n('reactions', 'concepts', 'facts', 'definitions') < 3) problems.push('chemistry');
      if (brokenShare(reactionsIn.length, content.reactions.length) > 0.5) problems.push('reactions');
      break;
    case 'reasoning':
      if (content.concepts.length < 1 || content.examples.length < 1) problems.push('reasoning');
      break;
    case 'general_awareness':
      if (n('facts', 'timeline', 'tableRows', 'definitions') < 5) problems.push('facts');
      break;
    case 'computer':
      if (n('definitions', 'concepts', 'tableRows', 'facts') < 3) problems.push('computer');
      break;
    case 'english':
      if (n('concepts', 'vocabulary') < 3) problems.push('english');
      break;
    default:
      if (n('definitions', 'concepts', 'facts', 'tableRows') < 3) problems.push('content');
  }

  // Language across the complete response (not only the overview).
  // Example sentences, vocabulary, formulas and equations are excluded: they
  // stay in the tested language / notation.
  const prose = [
    content.overview,
    ...content.definitions.map((d) => d.definition),
    ...content.concepts.map((c) => c.body),
    ...content.formulas.map((f) => f.meaning),
    ...content.examples.map((e) => e.problem),
    ...content.facts, ...content.examPoints, ...content.lastMinute, ...content.tricks, ...content.mistakes, ...content.confusions,
    ...content.timeline.map((t) => t.event),
    ...content.quiz.map((q) => `${q.question} ${q.explanation}`),
  ].filter((x) => (x.match(/\p{L}/gu) ?? []).length >= 12);
  const share = devanagariShare(prose.join(' '));
  if (language === 'hi') {
    const english = prose.filter((x) => devanagariShare(x) < 0.15).length;
    if (share < 0.5 || (prose.length >= 6 && english / prose.length > 0.3)) problems.push('language');
  } else {
    const limit = kind === 'english' ? 0.5 : 0.2; // a Hindi-language subject explained in English quotes Hindi
    const hindi = prose.filter((x) => devanagariShare(x) > 0.5).length;
    if (share > limit || (kind !== 'english' && prose.length >= 6 && hindi / prose.length > 0.2)) problems.push('language');
  }

  if (problems.length) {
    const err = new GenerationError('The revision content was incomplete. Please try again.');
    err.code = 'AI_INCOMPLETE';
    err.problems = [...new Set(problems)];
    err.dropped = dropped;
    throw err;
  }
  return {
    content,
    quality: { passed: true, kind, language, revisionVersion: REVISION_VERSION, dropped, checkedAt: new Date().toISOString(), factCheck: 'structural-only' },
  };
}

// ── Generator ───────────────────────────────────────────────────────────────

export function createRevisionGenerator(aiConfig, { fetchImpl = fetch, log = console } = {}) {
  if (!aiConfig.geminiApiKey) {
    return {
      async generate() {
        throw new AiServiceError('Quick Revision is not available: the server has no AI key configured.', false);
      },
    };
  }
  // The notes models first (best quality); then the other CONFIGURED models
  // (GEMINI_MODELS) as a last resort when those are overloaded — revision is
  // short and strictly validated (checkRevision), so a lighter model is safe.
  const models = [...new Set([...(aiConfig.notesModels ?? []), ...(aiConfig.geminiModels ?? [])])];
  const client = new GeminiJsonClient({ apiKey: aiConfig.geminiApiKey, timeoutMs: Math.max(aiConfig.timeoutMs ?? 0, 180_000), fetchImpl, log });
  // Every model overloaded (503): wait and try the whole list again, twice.
  const overloadWaitsMs = aiConfig.revisionOverloadWaitsMs ?? [5000, 12000];
  return {
    async generate(request) {
      let checked;
      const { model } = await client.generate({
        models,
        overloadWaitsMs,
        label: 'quick-revision',
        systemPrompt: SYSTEM_PROMPT,
        prompt: buildRevisionPrompt(request),
        schema: REVISION_SCHEMA,
        temperature: 0.2,
        maxOutputTokens: 32_768,
        validate: (json) => {
          checked = checkRevision(json, request);
          return checked.content;
        },
      });
      return { ...checked, model };
    },
  };
}

// ── Storage ─────────────────────────────────────────────────────────────────

/**
 * Shared revision copies. _id = random; one CURRENT copy per key
 * (chapter × language × syllabus version × revision version) with status
 * 'published' (auto-validated) or 'approved' (admin). 'rejected' and
 * 'superseded' copies are kept for history but never served.
 */
export class RevisionStore {
  constructor({ revisionContent, revisionProgress }) {
    this.col = revisionContent;
    this.progress = revisionProgress;
  }

  static key({ itemId, language, syllabusVersion }) {
    return `${itemId}:${language}:s${syllabusVersion}:v${REVISION_VERSION}`;
  }

  static SERVED = ['published', 'approved'];

  current(key) {
    return this.col.findOne({ key, status: { $in: RevisionStore.SERVED } }, { sort: { version: -1 } });
  }

  /**
   * Newest served copy of a chapter in ANY revision version (same language and
   * syllabus version). Copies written by an older prompt stay readable after
   * REVISION_VERSION is bumped; nothing is deleted or overwritten.
   */
  latestServed({ itemId, language, syllabusVersion }) {
    return this.col.findOne({ itemId, language, syllabusVersion, status: { $in: RevisionStore.SERVED } }, { sort: { createdAt: -1 } });
  }

  /** Current copy, else the newest older-version copy (flagged outdated). */
  async readable(params) {
    const key = RevisionStore.key(params);
    const doc = (await this.current(key)) ?? (await this.latestServed(params));
    return doc ? { doc, outdated: doc.key !== key } : null;
  }

  /** Served copies (any revision version) of many item ids, one language: newest per item. */
  async servedFor(itemIds, language, syllabusVersion, projection = {}) {
    const rows = await this.col
      .find({ itemId: { $in: itemIds }, language, syllabusVersion, status: { $in: RevisionStore.SERVED } }, { projection: { ...projection, itemId: 1, key: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .toArray();
    const newest = new Map();
    for (const r of rows) if (!newest.has(r.itemId)) newest.set(r.itemId, r);
    return [...newest.values()];
  }

  /** Item ids with a readable copy (tree badges). */
  async availableFor(itemIds, language, syllabusVersion) {
    return new Set((await this.servedFor(itemIds, language, syllabusVersion)).map((r) => r.itemId));
  }

  /**
   * Saves a validated copy. If another request already published this key
   * (two students at once), that copy is returned and nothing is added.
   */
  async publish(doc) {
    const existing = await this.current(doc.key);
    if (existing) return { doc: existing, created: false };
    const prev = await this.col.find({ key: doc.key }).sort({ version: -1 }).limit(1).toArray();
    const now = new Date();
    const row = { _id: crypto.randomUUID(), revisionVersion: REVISION_VERSION, ...doc, version: (prev[0]?.version ?? 0) + 1, status: 'published', createdAt: now, updatedAt: now };
    try {
      await this.col.insertOne(row);
    } catch (err) {
      if (err?.code === 11000) return { doc: await this.current(doc.key), created: false };
      throw err;
    }
    return { doc: row, created: true };
  }

  find(id) {
    return this.col.findOne({ _id: id });
  }

  /** Admin: approve keeps it served; reject stops serving (next request regenerates). */
  async review(id, { action, reviewer, comment = null }) {
    const status = action === 'approve' ? 'approved' : 'rejected';
    const r = await this.col.findOneAndUpdate(
      { _id: id },
      { $set: { status, reviewedBy: reviewer, reviewComment: comment, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
    return r ?? null;
  }

  listForReview({ status, page, pageSize }) {
    return Promise.all([
      this.col.countDocuments({ status }),
      this.col.find({ status }, { projection: { content: 0 } }).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]).then(([total, items]) => ({ total, items, page, pageSize }));
  }

  // ── Per-student progress (bookmarks, revised, recent, Library) ───────────

  async touch(userId, entry) {
    const now = new Date();
    await this.progress.updateOne(
      { userId, examId: entry.examId, itemId: entry.itemId, language: entry.language },
      {
        $set: { ...entry, viewedAt: now },
        $setOnInsert: { _id: crypto.randomUUID(), userId, bookmarked: false, revised: false, savedAt: now },
      },
      { upsert: true },
    );
  }

  async setFlags(userId, { examId, itemId, language, bookmarked, revised }) {
    const set = { updatedAt: new Date() };
    if (bookmarked !== undefined) set.bookmarked = bookmarked;
    if (revised !== undefined) {
      set.revised = revised;
      set.revisedAt = revised ? new Date() : null;
    }
    const r = await this.progress.findOneAndUpdate({ userId, examId, itemId, language }, { $set: set }, { returnDocument: 'after' });
    return r ?? null;
  }

  progressFor(userId, examId, language) {
    return this.progress.find({ userId, examId, language }).toArray();
  }

  /** My Library → Quick Revision: saved chapters of a category, newest viewed first. */
  async library(userId, { category, examId, bookmarked, page = 1, pageSize = 20 }) {
    const q = { userId, category };
    if (examId) q.examId = examId;
    if (bookmarked) q.bookmarked = true;
    const [total, items] = await Promise.all([
      this.progress.countDocuments(q),
      this.progress.find(q).sort({ viewedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    return { total, items, page, pageSize };
  }

  async countsByCategory(userId) {
    return this.progress.aggregate([{ $match: { userId } }, { $group: { _id: '$category', n: { $sum: 1 } } }]).toArray();
  }

  recent(userId, limit = 8) {
    return this.progress.find({ userId }).sort({ viewedAt: -1 }).limit(limit).toArray();
  }
}

/** Plain text of a copy for search. */
export function revisionText(content) {
  const c = content ?? {};
  return [
    c.overview,
    ...(c.definitions ?? []).map((d) => `${d.term} ${d.definition}`),
    ...(c.concepts ?? []).map((x) => [x.heading, x.body, x.correct, x.incorrect].filter(Boolean).join(' ')),
    ...(c.formulas ?? []).map((f) => `${f.name} ${f.formula} ${f.meaning}`),
    ...(c.reactions ?? []).map((x) => x.equation),
    ...(c.timeline ?? []).map((t) => `${t.when} ${t.event}`),
    ...(c.tricks ?? []),
    ...(c.mistakes ?? []),
    ...(c.facts ?? []),
    ...(c.vocabulary ?? []).map((v) => `${v.word} ${v.meaning}`),
    ...(c.lastMinute ?? []),
    ...(c.examPoints ?? []),
  ].filter(Boolean).join('\n');
}
