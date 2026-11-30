import { AiServiceError, GenerationError } from './questionGenerator.js';
import { GeminiJsonClient, isLiteModel, streamJson } from './geminiClient.js';
import { parsePartialJson } from './partialJson.js';

/**
 * AI Study Notes. A generator takes
 *   { exam: {id,name}, subject: {id,name}, topic: {id,name}, language, level, sections[] }
 * and resolves to { content: NoteContent, model }.
 *
 * NoteContent (contentVersion 1) — every list may be empty:
 *   overview: string
 *   explanation: [{ heading, body }]
 *   concepts: [{ term, definition }]
 *   examples: [{ title, problem, steps[], answer }]
 *   flowcharts: [{ title, steps[] }]
 *   graphs: [{ title, xLabel, yLabel, points: [{x,y}], caption }]
 *   charts: [{ type: bar|pie|line, title, unit, labels[], values[], caption }]
 *   diagrams: [{ title, kind, parts: [{label, description}], explanation }]
 *   formulas: [{ name, expression, meaning }]
 *   tables: [{ title, headers[], rows[][] }]
 *   codeExamples: [{ language, code, caption }]
 *   tips[], mistakes[], keyPoints[], quickRevision[]
 *   mcqs: [{ question, options[4], correctIndex, explanation }]
 *   nextTopics[]
 */
export const CONTENT_VERSION = 1;

/** Section switches the app can send (Create Notes screen). */
export const NOTE_SECTIONS = [
  'explanation',
  'definitions',
  'examples',
  'stepByStep',
  'diagrams',
  'graphs',
  'formulas',
  'tips',
  'mistakes',
  'keyPoints',
  'revision',
  'mcqs',
];
export const NOTE_LEVELS = ['basic', 'exam', 'advanced'];

/**
 * 'complete' = the redesigned AI Study Notes: no difficulty or section
 * choice; every section, the whole selected syllabus sub-tree, subject-aware
 * structure, bigger output budget and stricter completeness checks.
 * 'standard' = the old per-level/per-section request (kept for old builds).
 */
export const NOTE_COVERAGES = ['standard', 'complete'];

/** Size caps and completeness floor per coverage. */
export const COVERAGE_LIMITS = {
  standard: { explanation: 10, concepts: 20, examples: 6, formulas: 20, tables: 5, mcqs: 10, keyPoints: 20, minExplanation: 0, minMcqs: 0 },
  // Complete notes have no MCQs (prompt v3: practice is generated separately).
  complete: { explanation: 40, concepts: 30, examples: 12, formulas: 30, tables: 8, mcqs: 0, keyPoints: 30, minExplanation: 4, minMcqs: 0 },
};

const LEVEL_GUIDE = {
  basic: 'Beginner: simple words, build from zero, more examples, no assumed knowledge',
  exam: 'Exam standard: exactly what this exam asks, with shortcuts and typical question patterns',
  advanced: 'Advanced: deeper reasoning, tricky cases and higher-difficulty applications',
};

/**
 * Complete notes (prompt v3): the "Universal Notes Generation" spec, mapped
 * onto the app's JSON blocks (the app renders typed blocks, not Markdown).
 */
const COMPLETE_GUIDE = `ROLE: teach like an excellent, experienced classroom teacher. Do not merely list facts: explain so the student understands. The result must read like professionally written textbook notes.

STRICT SYLLABUS CONTROL (mandatory):
1. Follow the SYLLABUS SCOPE hierarchy exactly and in its order. Cover EVERY item in it; do not skip important concepts inside an item.
2. Do not introduce unrelated topics or expand into other chapters. Do not write generic subject notes that ignore the scope.
3. Go from basic to advanced. Where an item has types, classifications, properties or components, explain the relevant ones.

EXPLAINING: for every important concept say what it is, what it means, how it works, why it matters and where it is used (when applicable). Short paragraphs, meaningful explanations, correct real-life examples; analogies only when they create no misconception. Avoid one-line explanations that teach nothing, very long paragraphs, repetition, needless introductions and filler.

OUTPUT BLOCKS (JSON). Use only the blocks that genuinely help this subject and topic; leave the others as empty lists. Never fill a block for its own sake:
- overview: short introduction to the chapter/topic and why it matters in this exam.
- explanation: the main teaching, as ordered sections {level, heading, body}. level 1 = major topic, 2 = subtopic, 3 = smaller concept (only when needed). Follow the scope order: a level-1 section for each topic, level-2 sections for each of its subtopics/microtopics. Body: plain text; separate paragraphs with a blank line; a list line starts with "- " (bullets) or "1. " (steps). Highlight exam facts naturally in the text.
- concepts: important definitions {term, precise definition}.
- formulas: ONLY when the concept genuinely uses formulas. expression in plain text (e.g. "v = u + at"); meaning = what each symbol means, its SI unit, and when/how the formula is used.
- examples: solved examples. For numericals: problem = the question; steps start with "Given: …", then "Formula: …", then the numbered working; answer = the final answer with unit, followed by " — " and a one-line explanation. No artificial numericals for conceptual topics. Maths/quant: easy, intermediate and exam-level problems; show the basic method before any shortcut.
- tables: comparisons of commonly confused concepts (e.g. distance vs displacement, mitosis vs meiosis, RAM vs ROM), classifications, units/dimensions. Only when a table is clearer than text.
- flowcharts: processes, sequences and decision steps (each step short text).
- charts: numeric charts drawn by the app: {type: "bar" | "pie" | "line", title, unit, labels[], values[], caption}. labels and values have the same length; values are real numbers in the stated unit (pie values are the parts of one whole). Use realistic illustrative data and say so in the caption (e.g. "Illustrative data"). The caption explains how to read the chart. Use for data interpretation and for genuinely numeric comparisons only.
- graphs: line graphs of a relation (x/y points), e.g. velocity-time, with axis labels and units.
- diagrams: labelled diagrams the app cannot draw as a picture (cells, organs, instruments, circuits, ray diagrams, architectures, maps, geometric figures): give a VISUAL SPECIFICATION {title, kind, parts: [{label, description}], explanation}. kind = what it is (e.g. "labelled diagram", "circuit diagram", "ray diagram", "mind map", "timeline", "architecture"). parts = every labelled component in a sensible reading order with its function. explanation = how to read/draw it. Never write "see the diagram below" and never pretend an image exists.
- keyPoints: important exam facts, frequently tested concepts, commonly confused terms, typical question patterns (describe the pattern). Never present an invented question as a previous-year question; never quote a specific past paper, year or shift.
- mistakes: common mistakes and misconceptions. tips: shortcuts and exam tricks (after the concept is understood).
- quickRevision: concise final revision (10-20 lines): definitions, key facts, formulas, comparisons, classifications, common mistakes — only what is relevant.
- mcqs: ALWAYS an empty list. These are study notes only; practice questions and mock tests are generated separately.

ACCURACY AND QUALITY (check before answering): every scope item covered; nothing unrelated added; definitions, formulas, calculations, units and symbols correct; chemical equations balanced; charts, diagrams and tables consistent with the text; no repetition. Never invent dates, statistics, data or historical facts; for time-sensitive facts give the reference date or say to check the latest notification. If a fact is uncertain, do not present it as confirmed. Accuracy matters more than length.`;

/** How to teach each kind of subject (spec §6); the subject guide adds topic-specific detail. */
const SUBJECT_TEACHING = `SUBJECT-AWARE TEACHING (identify the subject and use the matching approach; for any other subject choose the most suitable one):
- Physics: concepts, laws and principles; formulas with every symbol and SI unit; dimensional formulas where relevant; short derivations where useful; step-by-step numericals; graphs with axes, units and interpretation; labelled diagram specs for instruments, circuits, motion and rays.
- Chemistry: terminology; balanced chemical equations with reactants, products and conditions; important properties; structure/diagram specs where useful; comparison tables; numericals for mole concept, concentration and stoichiometry where relevant.
- Biology: structures and their functions; labelled diagram specs of cells, tissues, organs and systems with the function of each part; processes step by step (flowcharts); classifications with examples; comparison tables; terminology.
- Mathematics / Quantitative Aptitude: concept from the fundamentals; formulas with variables explained; easy, intermediate and exam-level solved examples; shortcuts only after the basic method; number lines, geometric figures (diagram specs), coordinate graphs. Data Interpretation: real illustrative data as charts (bar/pie/line) or tables with labels and units, how to read them, then questions solved step by step from that data.
- General Awareness / GK / History / Polity / Geography: logical or chronological order; important dates, places, personalities and events; comparison tables; timelines as flowcharts or diagram specs; separate exam facts from background; reference dates for time-sensitive facts.
- Reasoning: the underlying logic; step-by-step solving methods; sequences, patterns, tables and arrangement diagrams; solved examples of varying difficulty; common mistakes and shortcuts.
- Computer Knowledge: technical concepts in simple language; architecture/data-flow diagram specs and flowcharts; comparison tables (e.g. compiler vs interpreter); components, functions, applications and exam facts.`;

const SECTION_GUIDE = {
  explanation: 'explanation: 3-6 sub-sections ({heading, body}) that explain the concept fully, step by step',
  definitions: 'concepts: key terms with precise definitions',
  examples: 'examples: 2-4 real-life or exam-style examples',
  stepByStep: 'examples: give every example numbered solution steps (steps[]) and a final answer',
  diagrams: 'flowcharts: ONLY if a process/decision/classification is genuinely clearer as a flow; each step is short text',
  graphs: 'graphs: ONLY if the topic is mathematical/data-based and a line graph truly helps; give 3-12 accurate numeric points',
  formulas: 'formulas (name, expression in plain text like "SI = P × R × T / 100", meaning) and tables (comparison or data tables) where relevant',
  tips: 'tips: exam tricks and shortcuts',
  mistakes: 'mistakes: common mistakes students make and how to avoid them',
  keyPoints: 'keyPoints: important facts that are frequently asked in this exam',
  revision: 'quickRevision: 6-12 one-line revision bullets',
  mcqs: 'mcqs: 5 exam-style MCQs, 4 options each, correctIndex 0-3, a short explanation',
};

/**
 * Part of the shared notes-cache key: bump when the complete-notes prompt,
 * schema or quality rules change, so older cached notes are not reused.
 *   v2 — static system prefix (rules + guide + subject guide), dynamic
 *        request part only in the user message; streamed generation.
 *   v3 — universal notes spec: teacher-style, strict scope order, levelled
 *        explanation headings, charts (bar/pie/line), diagram specs, no MCQs.
 */
export const NOTES_PROMPT_VERSION = 3;

/**
 * Complete notes: everything that is the same for every request of a
 * subject goes into the system instruction (a stable prefix Gemini can
 * reuse from its implicit cache); only the request goes in the user part.
 */
export function completeSystemPrompt(subjectGuide = '') {
  return `You are an expert teacher, subject specialist, educational writer and visual-learning instructor for Indian competitive exams (IBPS, SBI, RRB, SSC, NTPC and other government exams). Write accurate, syllabus-focused study notes as JSON matching the schema.
Format: plain text inside the JSON fields (no markdown symbols like ** or #; structure comes from the blocks, headings and levels). No emojis or decorative symbols. Leave a list empty when it would not help.

${COMPLETE_GUIDE}

${SUBJECT_TEACHING}

SUBJECT GUIDE (this subject):
${subjectGuide}`;
}

/** Complete notes: the per-request part (exam, topic, syllabus sub-tree, language). */
export function completeUserPrompt({ exam, subject, topic, concept = null, language, scope = '' }) {
  return `Exam: ${exam.name}
Subject: ${subject.name}
Topic: ${topic.name}${concept ? `
Syllabus path: ${concept.path}` : ''}

SYLLABUS SCOPE (the selected node and every item below it, in order; cover all of it and nothing outside it${scope.includes(' items: ') ? '; "(n items: …)" lists items below a node that must also be covered' : ''}):
${scope || topic.name}${concept?.patterns?.length ? `
Question patterns asked on this topic: ${concept.patterns.join('; ')}` : ''}
${scope && !scope.includes('\n') ? 'This is a single focused concept: teach this concept in depth and nothing broader.\n' : ''}
Also give nextTopics (3-5 related topics to study next).
${language === 'hi' ? 'Write all text in simple, natural Hindi (Devanagari script), avoiding needlessly difficult words. Keep numbers, formulas, units, code and proper nouns as usual; add the English technical term in brackets, e.g. कार्य (Work), and keep scientific terminology accurate.' : 'Write all text in clear, simple, professional English.'}`;
}

export const SYSTEM_PROMPT = `You are an expert teacher and author of study material for Indian government recruitment exams (RRB, SSC, IBPS, SBI).
Write accurate, syllabus-focused study notes as JSON matching the schema.
Rules:
- Facts, formulas and numbers must be correct. Never invent data.
- Do not add decorative or irrelevant diagrams or graphs: leave flowcharts/graphs empty when they would not help.
- Mathematics: show formulas and fully worked step-by-step examples.
- Technical topics (computers, science): use comparison tables and short code examples only when truly useful.
- Plain text only (no markdown symbols like ** or #).
- Leave any section that was not requested as an empty list.`;

const str = { type: 'STRING' };
const strList = { type: 'ARRAY', items: str };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'OBJECT', properties, required });

export const RESPONSE_SCHEMA = obj({
  overview: str,
  // level: 1 major topic, 2 subtopic, 3 smaller concept (older notes: none → 1).
  explanation: { type: 'ARRAY', items: obj({ level: { type: 'INTEGER' }, heading: str, body: str }) },
  concepts: { type: 'ARRAY', items: obj({ term: str, definition: str }) },
  examples: { type: 'ARRAY', items: obj({ title: str, problem: str, steps: strList, answer: str }) },
  flowcharts: { type: 'ARRAY', items: obj({ title: str, steps: strList }) },
  graphs: {
    type: 'ARRAY',
    items: obj({
      title: str,
      xLabel: str,
      yLabel: str,
      points: { type: 'ARRAY', items: obj({ x: { type: 'NUMBER' }, y: { type: 'NUMBER' } }) },
      caption: str,
    }),
  },
  // Numeric charts the app draws (bar / pie / line over categories).
  charts: {
    type: 'ARRAY',
    items: obj({
      type: { type: 'STRING', enum: ['bar', 'pie', 'line'] },
      title: str,
      unit: str,
      labels: strList,
      values: { type: 'ARRAY', items: { type: 'NUMBER' } },
      caption: str,
    }),
  },
  // Labelled diagrams the app cannot draw as a picture: a visual specification.
  diagrams: {
    type: 'ARRAY',
    items: obj({ title: str, kind: str, parts: { type: 'ARRAY', items: obj({ label: str, description: str }) }, explanation: str }),
  },
  formulas: { type: 'ARRAY', items: obj({ name: str, expression: str, meaning: str }) },
  tables: { type: 'ARRAY', items: obj({ title: str, headers: strList, rows: { type: 'ARRAY', items: strList } }) },
  codeExamples: { type: 'ARRAY', items: obj({ language: str, code: str, caption: str }) },
  tips: strList,
  mistakes: strList,
  keyPoints: strList,
  quickRevision: strList,
  mcqs: {
    type: 'ARRAY',
    items: obj({ question: str, options: strList, correctIndex: { type: 'INTEGER' }, explanation: str }),
  },
  nextTopics: strList,
});

export function buildNotesPrompt({
  exam,
  subject,
  topic,
  unitOf = null,
  concept = null,
  language,
  level,
  sections,
  coverage = 'standard',
  subjectGuide = '',
  scope = '',
}) {
  const wanted = sections.map((s) => `- ${SECTION_GUIDE[s]}`).join('\n');
  const lang =
    language === 'hi'
      ? 'Write all text in Hindi (Devanagari script). Keep numbers, formulas, code and proper nouns as usual; add the English technical term in brackets where students need it, e.g. कार्य (Work).'
      : 'Write all text in clear, simple English.';
  if (coverage === 'complete') {
    return `Exam: ${exam.name}
Subject: ${subject.name}
Topic: ${topic.name}${concept ? `
Syllabus path: ${concept.path}` : ''}

SYLLABUS SCOPE (from the exam's syllabus tree; cover all of it and nothing outside it):
${scope || topic.name}${concept?.patterns?.length ? `
Question patterns asked on this topic: ${concept.patterns.join('; ')}` : ''}

${subjectGuide}

${COMPLETE_GUIDE}

Also give nextTopics (3-5 related topics to study next).

${lang}`;
  }
  return `Exam: ${exam.name}
Subject: ${subject.name}
Topic: ${topic.name}${unitOf ? `
This is ONE learning unit of the broad topic "${unitOf.topicName}". Explain only this unit in full depth; the other units (${unitOf.otherUnits.join(', ')}) are studied separately.` : ''}${concept ? `
This is ONE syllabus concept (${concept.path}). Write notes ONLY for this syllabus node: its definitions and key facts, every formula with what each symbol means (if any), worked examples${concept.patterns?.length ? `, these question patterns: ${concept.patterns.join('; ')}` : ''}${concept.covers?.length ? `, covering: ${concept.covers.join('; ')}` : ''}, and the common mistakes students make. Do not cover other parts of the chapter.` : ''}
Level: ${LEVEL_GUIDE[level]}

Always include: overview (4-6 sentences) and nextTopics (3-5 related topics to study next).
Include these sections:
${wanted}

${lang}`;
}

export function createNotesGenerator(aiConfig, { fetchImpl = fetch, log = console } = {}) {
  // No key → no notes. We never serve placeholder notes as if they were real.
  if (!aiConfig.geminiApiKey) return new UnavailableNotesGenerator();
  return new GeminiNotesGenerator(aiConfig, fetchImpl, log);
}

export class UnavailableNotesGenerator {
  async generate() {
    throw new AiServiceError('AI Study Notes are not available: the server has no AI key configured.', false);
  }

  async generateStream() {
    return this.generate();
  }
}

export class GeminiNotesGenerator {
  constructor({ geminiApiKey, notesModels, timeoutMs }, fetchImpl = fetch, log = console) {
    // Study notes never use Flash-Lite models (config already filters them).
    this.models = (notesModels ?? []).filter((m) => !isLiteModel(m));
    // Notes are long; give each model more time than a question set.
    this.client = new GeminiJsonClient({
      apiKey: geminiApiKey,
      // Complete notes can take a few minutes on a busy model.
      timeoutMs: Math.max(timeoutMs, 180_000),
      fetchImpl,
      log,
    });
  }

  async generate(request) {
    const complete = request.coverage === 'complete';
    const { json, model } = await this.client.generate({
      models: this.models,
      label: complete ? 'notes-complete' : 'notes',
      systemPrompt: complete ? completeSystemPrompt(request.subjectGuide) : SYSTEM_PROMPT,
      prompt: complete ? completeUserPrompt(request) : buildNotesPrompt(request),
      schema: RESPONSE_SCHEMA,
      // Flash models allow 65,536 output tokens; complete notes need the room.
      // A cut-off response (MAX_TOKENS) is rejected, never saved as complete.
      maxOutputTokens: complete ? 65_536 : 32_768,
      validate: (raw) => validateNoteContent(raw, request.sections, { coverage: request.coverage }),
    });
    return { content: json, model };
  }

  /**
   * Complete notes, streamed: `onPartial(previewContent)` is called (at most
   * every `partialEveryMs`) with everything readable so far. Resolves only
   * with the full, validated content. Fallback to the next model happens
   * only before any output; never a second paid generation mid-stream.
   */
  async generateStream(request, { onPartial = () => {}, partialEveryMs = 400 } = {}) {
    let lastSent = 0;
    let lastLength = 0;
    const result = await streamJson(this.client, {
      models: this.models,
      label: 'notes-stream',
      systemPrompt: completeSystemPrompt(request.subjectGuide),
      prompt: completeUserPrompt(request),
      schema: RESPONSE_SCHEMA,
      maxOutputTokens: 65_536,
      validate: (raw) => validateNoteContent(raw, NOTE_SECTIONS, { coverage: 'complete' }),
      onText: (text) => {
        const now = Date.now();
        if (now - lastSent < partialEveryMs || text.length === lastLength) return;
        const preview = previewNoteContent(parsePartialJson(text));
        if (!preview) return;
        lastSent = now;
        lastLength = text.length;
        onPartial(preview);
      },
    });
    return { content: result.json, model: result.model, usage: result.usage, ttfbMs: result.ttfbMs, aiMs: result.aiMs };
  }
}

/**
 * What can be shown of a partial answer: well-formed items only (validation
 * without the completeness floor). null when nothing is readable yet.
 */
export function previewNoteContent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  try {
    return validateNoteContent(raw, NOTE_SECTIONS);
  } catch {
    const overview = typeof raw.overview === 'string' ? raw.overview.trim() : '';
    return overview ? { ...validateEmpty(), overview } : null;
  }
}

function validateEmpty() {
  return Object.fromEntries(Object.keys(RESPONSE_SCHEMA.properties).map((k) => [k, k === 'overview' ? '' : []]));
}

// ── Validation ──────────────────────────────────────────────────────────────

const clean = (v, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v, max = 40) => (Array.isArray(v) ? v.slice(0, max) : []);
const strings = (v, maxItems = 20, maxLen = 600) => list(v, maxItems).map((s) => clean(s, maxLen)).filter(Boolean);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Keeps only well-formed parts of the AI response (caps sizes, drops broken
 * items, removes sections that were not requested). Throws GenerationError
 * when nothing usable is left, so nothing broken is ever saved.
 */
export function validateNoteContent(raw, sections = NOTE_SECTIONS, { coverage = 'standard' } = {}) {
  const cap = COVERAGE_LIMITS[coverage] ?? COVERAGE_LIMITS.standard;
  const on = new Set(sections);
  const want = (key, value) => (on.has(key) ? value : []);
  const r = raw && typeof raw === 'object' ? raw : {};

  const examples = list(r.examples, cap.examples)
    .map((e) => ({
      title: clean(e?.title, 200),
      problem: clean(e?.problem, 1500),
      steps: on.has('stepByStep') || on.has('examples') ? strings(e?.steps, 15, 500) : [],
      answer: clean(e?.answer, 500),
    }))
    .filter((e) => e.problem || e.title);

  const graphs = list(r.graphs, 3)
    .map((g) => ({
      title: clean(g?.title, 200),
      xLabel: clean(g?.xLabel, 60),
      yLabel: clean(g?.yLabel, 60),
      points: list(g?.points, 24)
        .map((p) => ({ x: num(p?.x), y: num(p?.y) }))
        .filter((p) => p.x !== null && p.y !== null)
        .sort((a, b) => a.x - b.x),
      caption: clean(g?.caption, 400),
    }))
    .filter((g) => g.points.length >= 2);

  const charts = list(r.charts, 4)
    .map((c) => ({
      type: ['bar', 'pie', 'line'].includes(c?.type) ? c.type : 'bar',
      title: clean(c?.title, 200),
      unit: clean(c?.unit, 40),
      labels: strings(c?.labels, 12, 60),
      values: list(c?.values, 12).map(num),
      caption: clean(c?.caption, 600),
    }))
    // Same length, real numbers; a pie needs non-negative parts of one whole.
    .filter((c) => c.labels.length >= 2 && c.labels.length === c.values.length && c.values.every((v) => v !== null))
    .filter((c) => c.type !== 'pie' || (c.values.every((v) => v >= 0) && c.values.some((v) => v > 0)));

  const tables = list(r.tables, cap.tables)
    .map((t) => {
      const headers = strings(t?.headers, 6, 80);
      const rows = list(t?.rows, 20)
        .map((row) => list(row, headers.length).map((c) => clean(String(c ?? ''), 200)))
        .filter((row) => row.length === headers.length && row.some(Boolean));
      return { title: clean(t?.title, 200), headers, rows };
    })
    .filter((t) => t.headers.length >= 2 && t.rows.length >= 1);

  const mcqs = list(r.mcqs, cap.mcqs)
    .map((q) => ({
      question: clean(q?.question, 800),
      options: strings(q?.options, 4, 300),
      correctIndex: q?.correctIndex,
      explanation: clean(q?.explanation, 1200),
    }))
    .filter(
      (q) =>
        q.question &&
        q.options.length === 4 &&
        Number.isInteger(q.correctIndex) &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3,
    );

  const content = {
    overview: clean(r.overview, 3000),
    explanation: want(
      'explanation',
      list(r.explanation, cap.explanation)
        .map((s) => ({
          level: Number.isInteger(s?.level) ? Math.min(3, Math.max(1, s.level)) : 1,
          heading: clean(s?.heading, 200),
          body: clean(s?.body, coverage === 'complete' ? 8000 : 4000),
        }))
        .filter((s) => s.body),
    ),
    concepts: want(
      'definitions',
      list(r.concepts, cap.concepts)
        .map((c) => ({ term: clean(c?.term, 200), definition: clean(c?.definition, 1000) }))
        .filter((c) => c.term && c.definition),
    ),
    examples: on.has('examples') || on.has('stepByStep') ? examples : [],
    flowcharts: want(
      'diagrams',
      list(r.flowcharts, 3)
        .map((f) => ({ title: clean(f?.title, 200), steps: strings(f?.steps, 12, 200) }))
        .filter((f) => f.steps.length >= 2),
    ),
    graphs: want('graphs', graphs),
    charts: want('graphs', charts),
    diagrams: want(
      'diagrams',
      list(r.diagrams, 6)
        .map((d) => ({
          title: clean(d?.title, 200),
          kind: clean(d?.kind, 60),
          parts: list(d?.parts, 16)
            .map((p) => ({ label: clean(p?.label, 120), description: clean(p?.description, 400) }))
            .filter((p) => p.label),
          explanation: clean(d?.explanation, 1500),
        }))
        .filter((d) => d.title && d.parts.length >= 2),
    ),
    formulas: want(
      'formulas',
      list(r.formulas, cap.formulas)
        .map((f) => ({ name: clean(f?.name, 200), expression: clean(f?.expression, 400), meaning: clean(f?.meaning, 600) }))
        .filter((f) => f.expression),
    ),
    tables: want('formulas', tables),
    codeExamples: list(r.codeExamples, 4)
      .map((c) => ({ language: clean(c?.language, 30), code: clean(c?.code, 3000), caption: clean(c?.caption, 300) }))
      .filter((c) => c.code),
    tips: want('tips', strings(r.tips)),
    mistakes: want('mistakes', strings(r.mistakes)),
    keyPoints: want('keyPoints', strings(r.keyPoints, cap.keyPoints)),
    quickRevision: want('revision', strings(r.quickRevision, 20, 300)),
    mcqs: coverage === 'complete' ? [] : want('mcqs', mcqs),
    nextTopics: strings(r.nextTopics, 6, 120),
  };

  const hasBody = Object.entries(content).some(
    ([k, v]) => Array.isArray(v) && k !== 'nextTopics' && v.length > 0,
  );
  if (!content.overview || !hasBody) {
    throw new GenerationError('The AI notes were incomplete. Please try again.');
  }
  // Complete notes: never accept (or label as complete) a thin answer.
  if (content.explanation.length < cap.minExplanation || content.mcqs.length < cap.minMcqs) {
    throw new GenerationError('The AI notes did not cover the whole topic. Nothing was saved; please try again.');
  }
  return content;
}
