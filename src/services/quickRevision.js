// Quick Revision: last-minute, subject-aware revision for any syllabus chapter
// (or learning unit) of any exam. One SHARED copy per chapter × language ×
// syllabus version (collection revision_content) — generated once, validated,
// then served to every student. Students' bookmarks / revised / recent /
// "My Library" entries live in revision_progress (per user).
import crypto from 'node:crypto';

import { AiServiceError, GenerationError } from './questionGenerator.js';
import { GeminiJsonClient } from './geminiClient.js';

/** Bump when the prompt or schema changes: old copies stay readable but are regenerated on request. */
export const REVISION_VERSION = 1;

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
  if (/computer|professional_it|\bit\b|information tech|digital/.test(s)) return 'computer';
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

/** What the AI must write for each kind (sections are only filled when relevant). */
export const KIND_GUIDE = {
  mathematics: `MATHEMATICS / QUANTITATIVE (also statistics) — formulas are the heart of this revision.
- formulas: EVERY important exam formula of the chapter (usually 6-20), grouped with "group" sub-headings when there are many.
  Each formula: name, formula (Unicode maths: ×, ÷, √, ², ³, ⁿ, π, ≤, ≥, ≠, fractions as (a/b)), meaning (what it tells you),
  symbols (EVERY symbol with its meaning), conditions (when it applies / exceptions, "" if none),
  example: a solved exam-style example with numbered calculation steps and the final answer (numbers must be correct),
  shortcut (a trick if one exists, else "").
- confusions: commonly confused formulas (e.g. SI vs CI).
- tricks, mistakes, examPoints, lastMinute, quiz.`,
  reasoning: `REASONING — rules, patterns and methods.
- concepts: important concepts and rules/patterns (e.g. series types, coding patterns, syllogism rules, direction conventions).
- examples: solved examples, one per common question pattern, with numbered steps.
- tricks (shortcuts), confusions, mistakes, examPoints, lastMinute, quiz.`,
  computer: `COMPUTER SCIENCE / IT — exact technical knowledge.
- definitions: important technical definitions.
- concepts: concepts, protocols, algorithms, architectures (describe layers/components in order).
- tables: comparison tables (e.g. TCP vs UDP, OSI layers with protocols, normal forms).
- facts: technical facts and exam one-liners (ports, full forms, complexities).
- confusions (commonly confused terms), mistakes, examPoints, lastMinute, quiz.
- diagram: ONLY a labelled structure you are certain of (e.g. OSI layers in order); otherwise leave it null.`,
  physics: `PHYSICS.
- definitions (with SI units), concepts (physical laws in words).
- formulas: important formulas with name, formula, meaning, symbols (each with its SI unit), conditions and a solved numerical example with steps.
- tables (differences, SI units), facts, mistakes, examPoints, lastMinute, quiz.
- diagram: only if a labelled diagram can be described exactly; else null.`,
  chemistry: `CHEMISTRY.
- definitions, concepts (periodic trends, properties).
- reactions: important reactions as balanced chemical equations with conditions (use Unicode subscripts: H₂O, CO₂, →).
- tables (comparisons), facts (frequently tested), mistakes, examPoints, lastMinute, quiz.`,
  biology: `BIOLOGY.
- definitions, concepts (biological processes step by step, classifications, functions).
- tables (comparisons), facts, mistakes, examPoints, lastMinute, quiz.
- diagram: a labelled structure only if you are certain of every label; else null.`,
  general_awareness: `GENERAL AWARENESS / GENERAL STUDIES — exam facts.
- facts: important facts (dates, events, personalities, places, constitutional articles, schemes) — one fact per item.
- timeline: chronological sequences where relevant.
- tables (comparisons), examPoints (frequently tested), lastMinute, quiz.
- Only well-established facts. NEVER present anything as "current", "latest" or "present" (ministers, rankings,
  records, budget figures change) — such facts must say "as of <year>" and are better left out.`,
  english: `ENGLISH / LANGUAGE.
- concepts: grammar rules, each with a correct and an incorrect example.
- definitions (parts of speech, voice, narration terms).
- vocabulary: words with meaning (synonyms / antonyms / idioms and phrases as relevant to the chapter).
- mistakes (common grammatical errors), tricks, examPoints, lastMinute, quiz.
- Examples, words and sentences stay in the language being tested (English or Hindi) whatever the explanation language is.`,
  general: `GENERAL.
- definitions, concepts, facts, tables, examples (where useful), mistakes, examPoints, lastMinute, quiz.`,
};

// ── Schema (Gemini structured output) ───────────────────────────────────────

const obj = (properties, required = Object.keys(properties)) => ({ type: 'OBJECT', properties, required });
const str = { type: 'STRING' };
const strList = { type: 'ARRAY', items: str };
const nullable = (s) => ({ ...s, nullable: true });

export const REVISION_SCHEMA = obj(
  {
    overview: str,
    definitions: { type: 'ARRAY', items: obj({ term: str, definition: str }) },
    concepts: { type: 'ARRAY', items: obj({ heading: str, body: str }) },
    formulas: {
      type: 'ARRAY',
      items: obj(
        {
          group: str,
          name: str,
          formula: str,
          meaning: str,
          symbols: { type: 'ARRAY', items: obj({ symbol: str, meaning: str }) },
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

const SYSTEM_PROMPT = `You write QUICK REVISION material for Indian government-exam students (Railway, SSC, Banking and others),
like the last-minute revision pages of a good textbook: complete for the chapter, exact, concise.
Rules:
- Stay inside the given chapter scope. Accuracy first: never invent facts, formulas, dates, exam statistics or "asked in" claims.
- Every item is self-contained and separate (one point per list item; no run-on paragraphs).
- Leave a field as an empty list (or null for diagram) when it does not apply — never pad with filler.
- No markdown headings, no LaTeX, no HTML. Plain text; "**bold**" is allowed for a key term.
- Quiz: 5-8 MCQs with 4 options, exactly one correct, short explanation.`;

export function buildRevisionPrompt({ exam, subject, chapter, scope, language, kind }) {
  const lang =
    language === 'hi'
      ? `LANGUAGE: Hindi (Devanagari) for ALL explanations, meanings, examples and points. Keep standard maths symbols,
chemical formulas, units and technical abbreviations (e.g. TCP, CPU, SI) as they are; you may add the English term in
brackets once. Do not write English paragraphs.`
      : 'LANGUAGE: English throughout, with correct technical terminology.';
  return `Exam: ${exam.name}
Subject: ${subject.name}
Chapter: ${chapter}
Syllabus scope:
${scope}

${KIND_GUIDE[kind] ?? KIND_GUIDE.general}

Always: overview (2-4 sentences on what the chapter covers), examPoints (5-12), lastMinute (8-15 one-line points to read
just before the exam).
${lang}`;
}

// ── Validation ──────────────────────────────────────────────────────────────

const clean = (v, max = 1200) => (typeof v === 'string' ? v.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '');
const list = (v) => (Array.isArray(v) ? v : []);
const uniq = (items, keyOf) => {
  const seen = new Set();
  return items.filter((x) => {
    const k = keyOf(x).toLowerCase().replace(/\s+/g, ' ');
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const strings = (v, n, max = 400) => uniq(list(v).map((x) => clean(x, max)).filter(Boolean), (x) => x).slice(0, n);

/** Share of letters that are Devanagari (0..1). */
export function devanagariShare(text) {
  const letters = String(text).match(/\p{L}/gu) ?? [];
  if (!letters.length) return 0;
  return letters.filter((c) => /[ऀ-ॿ]/.test(c)).length / letters.length;
}

/**
 * Cleans the AI answer and decides if it may be published. Throws
 * GenerationError (nothing saved) when required content is missing or wrong.
 * Returns { content, quality } — quality lists the checks that passed and
 * any parts that were dropped.
 */
export function checkRevision(raw, { kind, language }) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const dropped = [];
  const content = {
    overview: clean(r.overview, 1500),
    definitions: uniq(list(r.definitions).map((d) => ({ term: clean(d?.term, 160), definition: clean(d?.definition, 600) })).filter((d) => d.term && d.definition), (d) => d.term).slice(0, 25),
    concepts: uniq(list(r.concepts).map((c) => ({ heading: clean(c?.heading, 160), body: clean(c?.body, 2000) })).filter((c) => c.heading && c.body), (c) => c.heading).slice(0, 25),
    formulas: [],
    reactions: uniq(list(r.reactions).map((x) => ({ equation: clean(x?.equation, 300), note: clean(x?.note, 400) })).filter((x) => x.equation), (x) => x.equation).slice(0, 30),
    examples: list(r.examples)
      .map((e) => ({ title: clean(e?.title, 160), problem: clean(e?.problem, 1000), steps: strings(e?.steps, 12, 500), answer: clean(e?.answer, 300) }))
      .filter((e) => e.problem && e.steps.length && e.answer)
      .slice(0, 12),
    facts: strings(r.facts, 40),
    timeline: list(r.timeline).map((t) => ({ when: clean(t?.when, 80), event: clean(t?.event, 400) })).filter((t) => t.when && t.event).slice(0, 30),
    vocabulary: uniq(list(r.vocabulary).map((v) => ({ word: clean(v?.word, 120), meaning: clean(v?.meaning, 400) })).filter((v) => v.word && v.meaning), (v) => v.word).slice(0, 40),
    tables: list(r.tables)
      .map((t) => {
        const headers = strings(t?.headers, 6, 80);
        const rows = list(t?.rows).map((row) => list(row).map((c) => clean(c, 300)).slice(0, headers.length)).filter((row) => row.length === headers.length && row.some(Boolean));
        return { title: clean(t?.title, 160), headers, rows: rows.slice(0, 30) };
      })
      .filter((t) => t.headers.length >= 2 && t.rows.length >= 1)
      .slice(0, 8),
    tricks: strings(r.tricks, 15),
    confusions: strings(r.confusions, 12),
    mistakes: strings(r.mistakes, 12),
    examPoints: strings(r.examPoints, 15),
    lastMinute: strings(r.lastMinute, 20, 300),
    quiz: list(r.quiz)
      .map((q) => ({ question: clean(q?.question, 500), options: list(q?.options).map((o) => clean(o, 200)), correctIndex: q?.correctIndex, explanation: clean(q?.explanation, 500) }))
      .filter((q) => q.question && q.options.length === 4 && q.options.every(Boolean) && new Set(q.options).size === 4 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4)
      .slice(0, 10),
    diagram: null,
  };

  // Formulas: every one complete (meaning, each symbol, a solved example with steps).
  for (const f of list(r.formulas)) {
    const formula = {
      group: clean(f?.group, 120),
      name: clean(f?.name, 160),
      formula: clean(f?.formula, 400),
      meaning: clean(f?.meaning, 800),
      symbols: list(f?.symbols).map((s) => ({ symbol: clean(s?.symbol, 40), meaning: clean(s?.meaning, 300) })).filter((s) => s.symbol && s.meaning).slice(0, 12),
      conditions: clean(f?.conditions, 600),
      example: { problem: clean(f?.example?.problem, 800), steps: strings(f?.example?.steps, 12, 400), answer: clean(f?.example?.answer, 200) },
      shortcut: clean(f?.shortcut, 500),
    };
    const complete = formula.name && formula.formula && formula.meaning && formula.symbols.length && formula.example.problem && formula.example.steps.length && formula.example.answer;
    if (complete) content.formulas.push(formula);
    else dropped.push(`formula:${formula.name || formula.formula || '?'}`);
  }
  content.formulas = uniq(content.formulas, (f) => f.formula).slice(0, 30);

  // Diagram: only a real labelled structure (≥3 labelled parts).
  const parts = list(r.diagram?.parts).map((p) => ({ label: clean(p?.label, 80), description: clean(p?.description, 300) })).filter((p) => p.label && p.description);
  if (r.diagram && parts.length >= 3) content.diagram = { title: clean(r.diagram.title, 160), parts: parts.slice(0, 12) };
  else if (r.diagram) dropped.push('diagram');

  const problems = [];
  if (content.overview.length < 40) problems.push('overview');
  if (content.lastMinute.length < 5) problems.push('lastMinute');
  if (content.examPoints.length < 3) problems.push('examPoints');
  if (kind === 'mathematics' && content.formulas.length < 3) problems.push('formulas');
  if (kind === 'physics' && content.formulas.length + content.concepts.length < 3) problems.push('physics');
  if (kind === 'chemistry' && content.reactions.length + content.concepts.length + content.facts.length < 5) problems.push('chemistry');
  if (kind === 'reasoning' && content.concepts.length < 2 && content.examples.length < 2) problems.push('reasoning');
  if (kind === 'general_awareness' && content.facts.length + content.timeline.length < 8) problems.push('facts');
  if (kind === 'computer' && content.definitions.length + content.concepts.length < 4) problems.push('computer');
  if (kind === 'english' && content.concepts.length + content.vocabulary.length < 4) problems.push('english');
  if (['biology', 'general'].includes(kind) && content.definitions.length + content.concepts.length + content.facts.length < 5) problems.push('content');

  // Language: Hindi text must be mostly Devanagari; English must not be.
  const prose = [content.overview, ...content.lastMinute, ...content.examPoints].join(' ');
  const share = devanagariShare(prose);
  if (language === 'hi' && share < 0.5) problems.push('language');
  if (language === 'en' && share > 0.2) problems.push('language');

  // Fabricated currency / exam-history claims are not allowed in shared content.
  const claims = /\b(asked (in|every)|appeared in (the )?(last|previous)|current(ly)? (minister|governor|chief|ceo|chairman)|latest (budget|ranking))/i;
  for (const key of ['facts', 'examPoints', 'lastMinute']) {
    const before = content[key].length;
    content[key] = content[key].filter((x) => !claims.test(x));
    if (content[key].length < before) dropped.push(`${key}:unverifiable-claim`);
  }

  if (problems.length) {
    const err = new GenerationError('The revision content was incomplete. Please try again.');
    err.code = 'AI_INCOMPLETE';
    err.problems = problems;
    throw err;
  }
  return { content, quality: { passed: true, kind, language, dropped, checkedAt: new Date().toISOString() } };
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
  // Long, careful output: the notes models (no Flash-Lite), as for study notes.
  const models = aiConfig.notesModels?.length ? aiConfig.notesModels : aiConfig.geminiModels ?? [];
  const client = new GeminiJsonClient({ apiKey: aiConfig.geminiApiKey, timeoutMs: Math.max(aiConfig.timeoutMs ?? 0, 180_000), fetchImpl, log });
  return {
    async generate(request) {
      let checked;
      const { model } = await client.generate({
        models,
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

  /** Served copies for many item ids (tree badges), one language. */
  async availableFor(itemIds, language, syllabusVersion) {
    const keys = itemIds.map((itemId) => RevisionStore.key({ itemId, language, syllabusVersion }));
    const rows = await this.col.find({ key: { $in: keys }, status: { $in: RevisionStore.SERVED } }, { projection: { itemId: 1 } }).toArray();
    return new Set(rows.map((r) => r.itemId));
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
    const row = { _id: crypto.randomUUID(), ...doc, version: (prev[0]?.version ?? 0) + 1, status: 'published', createdAt: now, updatedAt: now };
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
    ...(c.concepts ?? []).map((x) => `${x.heading} ${x.body}`),
    ...(c.formulas ?? []).map((f) => `${f.name} ${f.formula} ${f.meaning}`),
    ...(c.reactions ?? []).map((x) => x.equation),
    ...(c.facts ?? []),
    ...(c.vocabulary ?? []).map((v) => `${v.word} ${v.meaning}`),
    ...(c.lastMinute ?? []),
    ...(c.examPoints ?? []),
  ].filter(Boolean).join('\n');
}
