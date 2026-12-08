import { AiServiceError, GenerationError } from './questionGenerator.js';
import { GeminiJsonClient, isLiteModel, streamJson } from './geminiClient.js';
import { createLimiter } from './questionGenerator.js';
import { parsePartialJson } from './partialJson.js';
import { validateNoteVisuals, VISUAL_RESPONSE_SCHEMA } from './noteVisuals.js';
import { createBlockExtractor, finishedParagraphs } from './noteBlockStream.js';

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
 * How text INSIDE the JSON fields is written (prompt v4). The app renders
 * exactly this Markdown subset natively (note_markdown.dart); anything else
 * would show as raw symbols, so nothing else is allowed.
 */
export const NOTES_TEXT_FORMAT = `TEXT FORMAT inside every text field (the app renders exactly this; nothing else):
- Sub-headings inside a section body, three levels: "### Heading", then "#### Heading" below it, then "##### Heading" below that. A heading is ALWAYS on its own line with "#" marks, never a bold line or a plain paragraph.
- Short paragraphs (2-4 sentences), separated by a blank line.
- "- item" for bullet points (features, functions, characteristics); "  - item" (2 spaces) for a nested point.
- "1. item" for steps and sequences — every numbered point on its OWN line, never "1. a 2. b" in one line.
- "**term**" to highlight a key term or a label such as "**Definition:**", "**Functions:**", "**Example:**", "**Exam point:**"; "*text*" for light emphasis.
- "> text" for one important note or exam fact.
- A table as lines "| A | B |", then "|---|---|", then one line per row (only inside a body when it belongs there; comparison tables go in "tables").
- "\`code\`" for short code or commands inline.
- No emojis, no HTML, no LaTeX, no decorative symbols. Formulas use plain Unicode: × ÷ ² ³ √ π θ Δ ≤ ≥ ≈ ∝ subscripts like v₀.`;

/**
 * Complete notes (prompt v3): the "Universal Notes Generation" spec, mapped
 * onto the app's JSON blocks (the app renders typed blocks, not Markdown).
 */
/** Beginner-first teaching rules shared by complete notes and outline sections. */
export const BEGINNER_TEACHING = `BEGINNER-FIRST TEACHING (mandatory, every topic and subject, English and Hindi):
1. Assume the student is meeting this topic for the FIRST time. Start each major topic in simple everyday language before any technical term.
2. Explain every difficult technical word immediately, in simple words, the first time it appears.
3. After every formal / technical definition, add "**In simple words:**" with the same idea in easy language.
4. Explain WHY and HOW, not only WHAT. Use relatable real-life examples, small scenarios and comparisons (at least 2 real-life examples per major concept where they genuinely fit). Use analogies only when they are technically correct and create no misconception.
5. Progress gradually: beginner (familiar examples, very simple language) → intermediate (technical concepts with practical explanation) → advanced (full exam-level depth). Never put advanced terminology before the basics it depends on.
6. Short sentences, natural conversational tone, no needlessly formal or complicated vocabulary — but never drop or weaken an exam-relevant concept, fact or definition for the sake of simplicity.
7. Do not repeat the same explanation; each part adds something new.

TEACHING ORDER FOR EACH MAJOR TOPIC (map onto the JSON blocks; skip a part only when it truly does not apply to the topic, e.g. no advantages for a grammar rule):
1. What is it? — a simple introduction (first level-1/2 section for the topic; "overview" introduces the whole chapter).
2. Why do we need it? — the problem it solves / where it matters.
3. Easy explanation — beginner-friendly teaching, step by step.
4. Real-life examples — at least 2 where applicable ("**Real-life example:**").
5. Technical definition — the standard exam-oriented definition ("**Definition:**", then "**In simple words:**"); also list it in "concepts".
6. Working process — "**How it works:**" as numbered steps (a flowchart / diagram visual when it genuinely helps).
7. Types and classification — one heading per type, with comparisons.
8. Advantages and disadvantages — where relevant.
9. Important differences — comparison tables ("tables" block or a table visual).
10. Exam-oriented concepts — basic to advanced, "**Exam point:**".
11. Common confusions — concepts students often mix up and how to tell them apart (in the section text and in "mistakes").
12. Important points for THIS exam — in "keyPoints" (e.g. for IBPS SO IT: the technical facts that exam tests).
13. Practice examples with solutions — "examples": every numerical has a full step-by-step solution.
14. Quick revision — short, memorable one-line points in "quickRevision".

FINAL SELF-CHECK before answering: Could a beginner understand each explanation without outside help? Are definitions technically accurate? Are examples relevant and correct? Is every exam concept in the scope covered? Are advanced ideas introduced gradually? If any explanation is hard for a beginner, simplify it (without losing accuracy) before returning.`;

const COMPLETE_GUIDE = `ROLE: teach like an excellent, experienced classroom teacher. Do not merely list facts: explain so the student understands. The result must read like well-organised notes from a great teacher: easy for a beginner, accurate to exam level.

${BEGINNER_TEACHING}

STRICT SYLLABUS CONTROL (mandatory):
1. Follow the SYLLABUS SCOPE hierarchy exactly and in its order. Cover EVERY item in it; do not skip important concepts inside an item.
2. Do not introduce unrelated topics or expand into other chapters. Do not write generic subject notes that ignore the scope.
3. Go from basic to advanced. Where an item has types, classifications, properties or components, explain the relevant ones.

MANDATORY WRITING RULES (the notes must read like a well-formatted textbook chapter, never like one chat paragraph):
1. Every major topic gets its own level-1 section; every subtopic its own level-2 section (level 3 for a smaller concept).
2. Every independent point is on its own line: bullets for features / functions / characteristics, numbered lines for steps and sequences.
3. Never put several independent concepts into one long sentence, and never several numbered points on one line.
4. Short paragraphs. Explain a technical term in simple words before using it. Mark definitions with "**Definition:**".
5. Inside a section use labelled parts where they fit, e.g. "**Definition:**", "**Main functions:**" (bullets), "**Types:**", "**How it works:**" (numbered), "**Example:**", "**Exam point:**".
6. Layered or multi-part concepts (e.g. the 7 OSI layers, the stages of a process, the types of a classification): one sub-heading per part, each with its own definition, functions, example and exam point — never all parts in one paragraph.
7. HEADING HIERARCHY (all subjects and languages): every named topic, type, sub-type, rule or part that has its own definition or examples is a HEADING at the right depth — a section (level 1-4) or a "###"/"####"/"#####" sub-heading — never a bold line or an ordinary paragraph. Use as many levels as the content really has; do not turn ordinary sentences into headings. Example (Hindi grammar, संधि): level 1 "संधि के मुख्य भेद" → level 2 "1. स्वर संधि" → level 3 "स्वर संधि के प्रकार" → level 4 "दीर्घ स्वर संधि", "गुण स्वर संधि", "वृद्धि स्वर संधि", "यण स्वर संधि", "अयादि स्वर संधि", each with its own definition, rule and examples.

EXAMPLES (high priority; correctness and variety matter more than quantity):
1. Every important concept gets 2-4 examples that differ in pattern: start simple, then intermediate, then exam-level (advanced only where it fits the exam).
2. Each example says WHY it follows the rule or concept; numericals and multi-step examples are solved step by step.
3. Never repeat an example, or the same example with different numbers or wording. Never pad with artificial examples.
4. Mathematics: different applications of each important formula, alternative methods and short tricks after the basic method. Physics: practical examples and solved numericals with SI units. Chemistry: correct, balanced equations with conditions. Hindi / English grammar: several valid examples per rule with the rule applied (e.g. हिम + आलय = हिमालय (अ + आ = आ, दीर्घ संधि)), plus exceptions. Reasoning: different question patterns with the solving method.

NO REPETITION: define a term once (later sections refer back to it instead of re-defining); never repeat an explanation or an example in another section; keyPoints, tips and quickRevision SUMMARISE in one short line each — they never copy sentences from the explanation.

LANGUAGE: write the whole note in the selected language; do not switch randomly between Hindi and English. In Hindi, technical terms may carry the English term in brackets.

DEPTH BY EXAM (stay inside the syllabus scope): Group D / MTS / GD / Technician — clear fundamentals with exam facts; NTPC / ALP / CHSL / JE / Clerk — standard competitive depth; CGL / CPO / PO — detailed conceptual coverage; SO (IT) and professional papers — detailed professional and technical depth (architecture, protocols, algorithms, SQL / code where relevant).

EXPLAINING: for every important concept say what it is, what it means, how it works, why it matters and where it is used (when applicable). Short paragraphs, meaningful explanations, correct real-life examples; analogies only when they create no misconception. Avoid one-line explanations that teach nothing, very long paragraphs, repetition, needless introductions and filler.

OUTPUT BLOCKS (JSON). Use only the blocks that genuinely help this subject and topic; leave the others as empty lists. Never fill a block for its own sake:
- overview: short introduction to the chapter/topic and why it matters in this exam.
- explanation: the main teaching, as ordered sections {level, heading, body, visuals}. level 1 = major topic, 2 = subtopic, 3 = smaller concept, 4 = a named type / rule inside it (only when the content has that depth). Follow the scope order: a level-1 section for each topic, level-2 sections for each of its subtopics/microtopics. Body: in the TEXT FORMAT (short paragraphs, "- " bullets, "1. " numbered lines, "**Label:**" parts, "### " sub-headings, "> " exam notes). Cover basic → advanced within the scope: meaning and definition, fundamentals, how it works, types and classifications, advantages and limitations where relevant, applications.
- concepts: important definitions {term, precise definition}.
- formulas: ONLY when the concept genuinely uses formulas. expression on its own in plain Unicode (e.g. "v = u + at", "KE = ½ m v²", "SI = (P × R × T) ÷ 100"); meaning in the TEXT FORMAT: "**Where:**" then one "- symbol = meaning (unit)" line per symbol, then when/how the formula is used and any condition.
- examples: solved examples, title "Example n: <concept>". problem = the problem or situation; steps = the explanation step by step (numericals: "Given: …", then "Formula: …", then the working, one step per item); answer = the result (with unit), followed by " — " and the exam relevance in one line. Computer science: technical examples; SQL or code goes in codeExamples. General studies: real, factual examples. No artificial numericals for conceptual topics. Maths/quant: easy, intermediate and exam-level problems; show the basic method before any shortcut.
- tables: comparisons of commonly confused concepts (e.g. distance vs displacement, mitosis vs meiosis, RAM vs ROM), classifications, units/dimensions. Only when a table is clearer than text.
- VISUALS (drawn natively by the app from your data): put each visual in the "visuals" list (0-3) of the explanation section it illustrates, right where the student needs it. Decide per topic whether a visual materially improves understanding; never add a decorative or generic one, never omit one that a good textbook would show. Every visual has kind, title (the figure label, e.g. "Figure: Process State Transition Diagram"), caption (one line: what it shows) and explanation (how to read it, consistent with the section text). Kinds:
  * "diagram" — components and their RELATIONSHIPS as nodes + edges: process state transitions, PCB, memory hierarchy, paging / address translation, OSI / TCP-IP layers (one node per layer, edges for data flow), network topologies, ER diagrams (entities, relationships), DBMS architecture, transaction states, B-tree, compiler phases, parse / syntax trees, finite automata (states as circles, transitions labelled with the input symbol), DNS resolution, client-server flows. nodes: [{id (short snake_case), label (short), description (one line), shape: rounded_rectangle | rectangle | circle | diamond | cylinder (data store) | stadium | parallelogram, group?}]; edges: [{from, to, label (the event / relation, e.g. "Admitted", "I/O wait", "1:N"), direction: forward | both | none}]; groups (optional): [{id, label}] for layers or subsystems; layout: top_to_bottom (hierarchies, layers, trees) or left_to_right (pipelines, sequences). Every edge connects two declared node ids; every node and edge must match the explanation — never invent a relationship.
  * "flowchart" — a procedure with decisions: nodes with role start | end | process | decision | io; edges with labels on every branch of a decision ("Yes" / "No", "Hit" / "Miss"); one start, at least one end; every step reachable from the start. Use for algorithms, scheduling decisions, transaction / authentication workflows.
  * "chart" — chartType bar | grouped_bar | stacked_bar | line | pie | doughnut with categories[] and series[{name, data[]}] (one number per category), unit, axis labels. ONLY with real numbers: actual published / standard figures (dataKind "actual") or the numbers of a worked example in this section (dataKind "illustrative", and say so in the caption). NEVER invent statistics to make a chart; if no reliable numbers exist, do not draw a chart.
  * "graph" — a mathematical / physical relation as numeric x-y curves (e.g. velocity–time, y = 2x + 3, demand curve) with xLabel, yLabel (with units) and accurate points.
  * "table" — columns[] and rows[{cells[]}] for comparisons inside a section (TCP vs UDP, paging vs segmentation, process vs thread, compiler vs interpreter, scheduling algorithms).
  * "formula" — expression in plain Unicode with variables [{symbol, meaning, unit}] for a key formula that the section explains.
  If something cannot be drawn accurately with these kinds (e.g. a cell, an organ, a ray diagram, a map), explain it in the section text or a table instead — never a misleading figure, never "see the diagram below".
- Older blocks: leave "flowcharts", "diagrams", "charts" and "graphs" as EMPTY lists — all visuals now go inside explanation sections.
- Hindi notes: same coverage, examples, formulas and visuals (same nodes, edges, numbers) as the English notes would have; only the words are Hindi, with the English technical term in brackets where helpful.
- keyPoints: important exam facts, frequently tested concepts, commonly confused terms, typical question patterns (describe the pattern). Never present an invented question as a previous-year question; never quote a specific past paper, year or shift.
- mistakes: common mistakes and misconceptions. tips: shortcuts and exam tricks (after the concept is understood).
- quickRevision: concise final revision (10-20 short lines, one point each): the important formulas, definitions, rules and exceptions, key facts, shortcuts, important differences, common mistakes and exam-focused points — only what is relevant. A summary, not a copy of the notes.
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
- Computer Science / IT (networks, DBMS, OS, data structures, architecture, software engineering): technical definitions; layer-wise or component-wise explanation (one sub-heading per layer / component with definition, functions, protocols or examples, exam point); algorithms as numbered steps; SQL / code examples in codeExamples; architecture as a diagram spec; comparison tables.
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
 *   v4 — textbook formatting: Markdown subset inside text fields (bullets,
 *        numbered lines, **labels**, sub-headings, notes), mandatory writing
 *        rules, depth by exam, CS/IT guidance; server tidies text before saving.
 *   v6 — structured visuals (schema v2, noteVisuals.js) inside explanation
 *        sections: real node/edge diagrams, flowcharts with decisions, charts
 *        from real numbers, graphs, tables, formulas; explicit property order
 *        (overview → explanation first) for streaming.
 *   v7 — beginner-first teaching: simple intro, "In simple words" after
 *        definitions, real-life examples, 14-part teaching order, self-check.
 */
export const NOTES_PROMPT_VERSION = 7;

/**
 * Personalised notes: one student's own copy in a different style. Never
 * read from or written to the shared Standard Notes cache.
 */
export const NOTE_VARIANTS = ['standard', 'short', 'detailed', 'exam_focused', 'important_questions', 'quick_revision'];
const VARIANT_GUIDE = {
  short: 'STYLE: SHORT NOTES. Same scope, but concise: key definitions, rules, formulas and one or two of the best examples per concept. No long explanations.',
  detailed: 'STYLE: DETAILED NOTES. Go deeper than usual: fuller explanations of why and how, more varied solved examples, edge cases and exceptions.',
  exam_focused: 'STYLE: EXAM-FOCUSED NOTES. Emphasise what this exam tests: frequently tested facts, question patterns, shortcuts, traps and exam-level solved examples.',
  important_questions: 'STYLE: IMPORTANT-QUESTION NOTES. Organise around the typical question patterns of this topic: for each pattern, the concept behind it, the method, and worked examples. Never claim a question is from a specific past paper.',
  quick_revision: 'STYLE: QUICK REVISION NOTES. Very compact: formulas, definitions, rules and exceptions, key facts, differences and common mistakes as short lines.',
};

/**
 * Complete notes: everything that is the same for every request of a
 * subject goes into the system instruction (a stable prefix Gemini can
 * reuse from its implicit cache); only the request goes in the user part.
 */
export function completeSystemPrompt(subjectGuide = '') {
  return `You are an expert teacher, subject specialist, educational writer and visual-learning instructor for Indian competitive exams (IBPS, SBI, RRB, SSC, NTPC and other government exams). Write accurate, syllabus-focused study notes as JSON matching the schema.
Structure comes from the JSON blocks, the section levels and the TEXT FORMAT below. Leave a list empty when it would not help.

${NOTES_TEXT_FORMAT}

${COMPLETE_GUIDE}

${SUBJECT_TEACHING}

SUBJECT GUIDE (this subject):
${subjectGuide}`;
}

/** Complete notes: the per-request part (exam, topic, syllabus sub-tree, language). */
export function completeUserPrompt({ exam, subject, topic, concept = null, language, scope = '', variant = 'standard' }) {
  return `${VARIANT_GUIDE[variant] ? `${VARIANT_GUIDE[variant]}

` : ''}Exam: ${exam.name}
Subject: ${subject.name}
Topic: ${topic.name}${concept ? `
Syllabus path: ${concept.path}` : ''}

SYLLABUS SCOPE (the selected node and every item below it, in order; cover all of it and nothing outside it${scope.includes(' items: ') ? '; "(n items: …)" lists items below a node that must also be covered' : ''}):
${scope || topic.name}${concept?.patterns?.length ? `
Question patterns asked on this topic: ${concept.patterns.join('; ')}` : ''}
${scope && !scope.includes('\n') ? 'This is a single focused concept: teach this concept in depth and nothing broader.\n' : ''}
Also give nextTopics (3-5 related topics to study next).
${language === 'hi' ? 'Write all text in simple, natural Hindi (Devanagari script), avoiding needlessly difficult words. Keep numbers, formulas, units, code and proper nouns as usual; add the English technical term in brackets, e.g. कार्य (Work), and keep scientific terminology accurate.' : 'Write all text in clear, simple, natural English that a beginner can follow.'}`;
}

export const SYSTEM_PROMPT = `You are an expert teacher and author of study material for Indian government recruitment exams (RRB, SSC, IBPS, SBI).
Write accurate, syllabus-focused study notes as JSON matching the schema.
Rules:
- Facts, formulas and numbers must be correct. Never invent data.
- Do not add decorative or irrelevant diagrams or graphs: leave flowcharts/graphs empty when they would not help.
- Mathematics: show formulas and fully worked step-by-step examples.
- Technical topics (computers, science): use comparison tables and short code examples only when truly useful.
- Text fields use this format:
${NOTES_TEXT_FORMAT}
- Leave any section that was not requested as an empty list.`;

const str = { type: 'STRING' };
const strList = { type: 'ARRAY', items: str };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'OBJECT', properties, required });

export const RESPONSE_SCHEMA = obj({
  overview: str,
  // level: 1 major topic, 2 subtopic, 3 smaller concept (older notes: none → 1).
  // visuals (schema v2, noteVisuals.js): diagrams / flowcharts / charts / graphs /
  // tables / formulas drawn by the app, placed in the section they illustrate.
  explanation: {
    type: 'ARRAY',
    items: {
      ...obj({ level: { type: 'INTEGER' }, heading: str, body: str, visuals: { type: 'ARRAY', items: VISUAL_RESPONSE_SCHEMA } }, ['level', 'heading', 'body']),
      propertyOrdering: ['level', 'heading', 'body', 'visuals'],
    },
  },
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
// Gemini 2.x returns properties alphabetically unless told otherwise; the
// reading order (overview first, then the explanation) is what makes
// streamed notes readable from the first seconds.
RESPONSE_SCHEMA.propertyOrdering = [
  'overview', 'explanation', 'concepts', 'examples', 'formulas', 'tables', 'codeExamples',
  'flowcharts', 'graphs', 'charts', 'diagrams', 'tips', 'mistakes', 'keyPoints', 'quickRevision', 'mcqs', 'nextTopics',
];

/**
 * Complete notes written as PARALLEL PARTS (config.ai.notesParallel, on by
 * default): one streamed request per part, all at the same time, so the
 * notes take as long as the longest part instead of the sum of all. Every
 * part gets the same system prompt (same teaching rules and quality bar) and
 * the same syllabus scope; each fills only its own fields. The parts' fields
 * never overlap, so their streamed blocks (key + index) never collide.
 * maxOutputTokens: what each part needs with room to spare (Gemini counts
 * thinking tokens too); a cut-off part is rejected, never saved.
 */
export const NOTE_PARTS = [
  {
    id: 'concept',
    fields: ['overview', 'explanation'],
    maxOutputTokens: 65_536,
    task: 'the overview and the complete teaching explanation: every section of the syllabus scope in order, beginner-first, with its visuals',
  },
  {
    id: 'facts',
    fields: ['concepts', 'formulas', 'tables', 'codeExamples', 'flowcharts', 'graphs', 'charts', 'diagrams', 'keyPoints', 'nextTopics'],
    maxOutputTokens: 24_576,
    task: 'the important facts: key definitions (concepts), every formula with the meaning of each symbol, comparison tables, code examples only where the subject needs them, and the key points this exam tests',
  },
  {
    id: 'tricks',
    fields: ['tips', 'mistakes', 'quickRevision'],
    maxOutputTokens: 12_288,
    task: 'the short tricks: shortcuts and exam tips, common mistakes and confusions with how to avoid them, and one-line quick-revision points',
  },
  {
    id: 'examples',
    fields: ['examples'],
    maxOutputTokens: 32_768,
    task: 'the solved example questions: exam-level problems that cover the scope from easy to hard, each with a full step-by-step solution and the final answer',
  },
];

/** RESPONSE_SCHEMA limited to one part's fields (same item shapes, same order). */
export function partSchema(fields) {
  const schema = obj(Object.fromEntries(fields.map((f) => [f, RESPONSE_SCHEMA.properties[f]])));
  schema.propertyOrdering = RESPONSE_SCHEMA.propertyOrdering.filter((k) => fields.includes(k));
  return schema;
}

/** The per-request prompt of one part: the usual request + which fields this part writes. */
export function partUserPrompt(request, part, parts = NOTE_PARTS) {
  const others = parts.filter((p) => p.id !== part.id);
  return `${completeUserPrompt(request)}

PARALLEL PART "${part.id}": these notes are written in ${parts.length} parts at the same time, each by a separate request with this same scope.
THIS request writes ONLY ${part.task}.
Fill ONLY these fields: ${part.fields.join(', ')}.
The other parts write: ${others.map((p) => p.fields.join(', ')).join(' | ')}. Do not write their content here and do not repeat it in other words.`;
}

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
  constructor({ geminiApiKey, notesModels, timeoutMs, stream = null, notesParallel = true, aiParallelCalls = 3 }, fetchImpl = fetch, log = console) {
    // Study notes never use Flash-Lite models (config already filters them).
    this.models = (notesModels ?? []).filter((m) => !isLiteModel(m));
    // Streamed complete notes as parallel parts (NOTE_PARTS); false = one request.
    this.parallel = notesParallel !== false;
    // Parts in flight at once per generation (the rest wait; shown as 'waiting').
    this.partsAtOnce = Math.max(1, aiParallelCalls);
    this.log = log;
    // Notes are long; give each model more time than a question set.
    this.client = new GeminiJsonClient({
      apiKey: geminiApiKey,
      // Non-streamed complete notes can take a few minutes on a busy model.
      timeoutMs: Math.max(timeoutMs, 180_000),
      // Streamed notes: first output / gap between chunks / overall deadline
      // (config.ai.stream). Unset → first output and gap = timeoutMs above.
      stream,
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
  async generateStream(request, handlers = {}) {
    return this.parallel ? this.#streamParts(request, handlers) : this.#streamSingle(request, handlers);
  }

  /**
   * Every NOTE_PARTS request at once. Blocks of each part are sent as soon as
   * they close; `onProgress({part, state, done, total})` says which part is
   * writing / done / retrying. A part that fails is retried ONCE (only that
   * part: the others keep their output); if it fails again, the other parts
   * are cancelled and the error is final. Resolves with the merged notes,
   * validated exactly like single-request notes.
   */
  async #streamParts(request, { onPartial = () => {}, partialEveryMs = 400, onBlock = null, onDraft = null, onReset = null, onProgress = null, wantsPartial = () => true, draftEveryMs = 700 } = {}) {
    const started = Date.now();
    const stop = new AbortController();
    const systemPrompt = completeSystemPrompt(request.subjectGuide);
    const total = NOTE_PARTS.length;
    let done = 0;
    // Legacy whole-content previews (protocol 1): latest readable fields per part.
    const previews = new Map();
    let lastSent = 0;
    const sendPartial = (force = false) => {
      const now = Date.now();
      if (!wantsPartial() || (!force && now - lastSent < partialEveryMs)) return;
      const concept = previews.get('concept');
      if (!concept?.overview) return;
      lastSent = now;
      onPartial(Object.assign(validateEmpty(), ...previews.values()));
    };
    const pick = (obj, fields) => Object.fromEntries(fields.map((f) => [f, obj?.[f] ?? (f === 'overview' ? '' : [])]));

    const limit = createLimiter(this.partsAtOnce);
    for (const part of NOTE_PARTS) onProgress?.({ part: part.id, state: 'waiting', done: 0, total });
    const runPart = async (part) => {
      for (let attempt = 0; ; attempt++) {
        let emitted = false;
        let lastDraft = 0;
        let lastDraftKey = '';
        let lastLength = 0;
        const extractor = createBlockExtractor({
          onBlock: ({ key, index, value }) => {
            const item = previewBlock(key, value);
            if (item == null) return;
            emitted = true;
            onBlock?.({ key, index, item });
          },
          wantsDraft: (key) => key === 'explanation' && Date.now() - lastDraft >= draftEveryMs,
          onDraft: onDraft
            ? ({ key, index, value }) => {
                const now = Date.now();
                if (key !== 'explanation' || now - lastDraft < draftEveryMs) return;
                lastDraft = now;
                const draft = previewDraft(value);
                const sig = draft ? `${index}:${draft.body.length}` : '';
                if (!draft || sig === lastDraftKey) return;
                lastDraftKey = sig;
                emitted = true;
                onDraft({ key, index, item: draft });
              }
            : null,
        });
        const t0 = Date.now();
        try {
          const r = await limit(() => {
            onProgress?.({ part: part.id, state: attempt ? 'retrying' : 'writing', done, total });
            return streamJson(this.client, {
            models: this.models,
            label: `notes-${part.id}`,
            systemPrompt,
            prompt: partUserPrompt(request, part),
            schema: partSchema(part.fields),
            maxOutputTokens: part.maxOutputTokens,
            signal: stop.signal,
            // The teaching part carries the completeness floor (overview + enough sections).
            validate: part.id === 'concept'
              ? (raw) => {
                  validateNoteContent(pick(raw, part.fields), NOTE_SECTIONS, { coverage: 'complete' });
                  return raw;
                }
              : (raw) => raw,
            onText: (text) => {
              if (onBlock) extractor.push(text);
              if (part.id !== 'concept' || !wantsPartial() || text.length === lastLength) return;
              const preview = previewNoteContent(parsePartialJson(text));
              if (!preview) return;
              lastLength = text.length;
              previews.set(part.id, pick(preview, part.fields));
              sendPartial();
            },
            });
          });
          done++;
          if (part.id !== 'concept') {
            try {
              previews.set(part.id, pick(validateNoteContent({ overview: '-', ...r.json }, NOTE_SECTIONS), part.fields));
            } catch {
              // Nothing showable in this part: the merged validation decides.
            }
          }
          sendPartial(true);
          onProgress?.({ part: part.id, state: 'done', done, total, ms: Date.now() - t0 });
          return { ...r, part: part.id, ms: Date.now() - t0 };
        } catch (err) {
          if (stop.signal.aborted || err.cancelled || attempt >= 1 || !retryablePart(err)) throw Object.assign(err, { part: part.id });
          this.log?.warn?.(`[notes-${part.id}] failed (${err.code ?? err.message}) — retrying this part once`);
          // Drop what this part showed; the retry writes it again.
          if (emitted) onReset?.({ keys: part.fields });
          previews.delete(part.id);
        }
      }
    };

    const results = await Promise.all(
      NOTE_PARTS.map((part) =>
        runPart(part).catch((err) => {
          // One part failed for good: stop paying for the others.
          stop.abort();
          throw err;
        }),
      ),
    );
    const merged = Object.assign({}, ...results.map((r) => r.json));
    const content = validateNoteContent(merged, NOTE_SECTIONS, { coverage: 'complete' });
    const concept = results.find((r) => r.part === 'concept');
    return {
      content,
      model: concept.model,
      usage: sumUsage(results.map((r) => r.usage)),
      ttfbMs: Math.min(...results.map((r) => r.ttfbMs ?? Infinity)),
      aiMs: Date.now() - started,
      parts: results.map((r) => ({ id: r.part, model: r.model, ms: r.ms, firstOutputMs: r.ttfbMs ?? null, outputTokens: r.usage?.candidatesTokenCount ?? null })),
    };
  }

  async #streamSingle(request, { onPartial = () => {}, partialEveryMs = 400, onBlock = null, onDraft = null, onReset = null, wantsPartial = () => true, draftEveryMs = 700 } = {}) {
    let lastSent = 0;
    let lastLength = 0;
    let lastDraft = 0;
    let lastDraftKey = '';
    // Protocol v2: completed blocks as soon as they close (see noteBlockStream.js).
    const makeExtractor = () =>
      createBlockExtractor({
        onBlock: ({ key, index, value }) => {
          const item = previewBlock(key, value);
          if (item != null) onBlock?.({ key, index, item });
        },
        // Throttle BEFORE the open section is parsed (see createBlockExtractor).
        wantsDraft: (key) => key === 'explanation' && Date.now() - lastDraft >= draftEveryMs,
        onDraft: onDraft
          ? ({ key, index, value }) => {
              const now = Date.now();
              if (key !== 'explanation' || now - lastDraft < draftEveryMs) return;
              // Counted as an attempt even when nothing new is sent, so the
              // open section is parsed at most once per draftEveryMs.
              lastDraft = now;
              const draft = previewDraft(value);
              const sig = draft ? `${index}:${draft.body.length}` : '';
              if (!draft || sig === lastDraftKey) return;
              lastDraftKey = sig;
              onDraft({ key, index, item: draft });
            }
          : null,
      });
    let extractor = makeExtractor();
    let seen = 0;
    const result = await streamJson(this.client, {
      models: this.models,
      label: 'notes-stream',
      systemPrompt: completeSystemPrompt(request.subjectGuide),
      prompt: completeUserPrompt(request),
      schema: RESPONSE_SCHEMA,
      maxOutputTokens: 65_536,
      validate: (raw) => validateNoteContent(raw, NOTE_SECTIONS, { coverage: 'complete' }),
      onText: (text) => {
        // The answer restarted (another model took over before finishing): start clean.
        if (text.length < seen) {
          extractor = makeExtractor();
          onReset?.();
        }
        seen = text.length;
        if (onBlock) extractor.push(text);
        // Legacy whole-content previews (older app builds) only when someone needs them.
        const now = Date.now();
        if (!wantsPartial() || now - lastSent < partialEveryMs || text.length === lastLength) return;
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
 * A failed notes part worth ONE more try: a broken or cut-short stream, an
 * unreadable / incomplete answer, a busy model. Never: used-up quota, a bad
 * key or request, a blocked or truncated answer (the same request would end
 * the same way), the overall deadline, or a cancelled part.
 */
export function retryablePart(err) {
  if (!err || err.cancelled || err.quotaExhausted || err.permanent || err.deadline) return false;
  if (err.code === 'AI_DECLINED' || err.code === 'AI_TRUNCATED') return false;
  return err instanceof GenerationError || Boolean(err.transient || err.interrupted || err.timedOut);
}

/** Token usage of several requests added up (Gemini usageMetadata shape). */
export function sumUsage(list) {
  const keys = ['promptTokenCount', 'candidatesTokenCount', 'cachedContentTokenCount', 'thoughtsTokenCount', 'totalTokenCount'];
  const present = list.filter(Boolean);
  if (!present.length) return null;
  return Object.fromEntries(keys.map((k) => [k, present.reduce((a, u) => a + (u[k] ?? 0), 0)]));
}

/**
 * One completed streamed block, checked with the same rules as the saved
 * note (null = not valid → never shown). Overview = the text itself.
 */
export function previewBlock(key, value) {
  if (key === 'overview') return tidyText(clean(value, 3000)) || null;
  if (!Object.hasOwn(RESPONSE_SCHEMA.properties, key) || key === 'nextTopics') return null;
  try {
    return validateNoteContent({ overview: '-', [key]: [value] }, NOTE_SECTIONS)[key]?.[0] ?? null;
  } catch {
    return null;
  }
}

/** Section still being written: heading + finished paragraphs only (null if none yet). */
export function previewDraft(value) {
  if (!value || typeof value !== 'object' || typeof value.body !== 'string') return null;
  const heading = clean(value.heading, 200);
  const body = finishedParagraphs(tidyText(value.body));
  if (!heading || !body) return null;
  return { level: Number.isInteger(value.level) ? Math.min(4, Math.max(1, value.level)) : 1, heading, body };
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

/**
 * Puts run-together points on their own lines ("1. a 2. b 3. c", " • a • b"),
 * normalises line endings and collapses runs of blank lines. Pure; the same
 * rules as the app's tidyNoteText, so old notes and new notes read alike.
 */
export function tidyText(raw) {
  if (typeof raw !== 'string') return raw;
  const out = [];
  const src = raw.replace(/\r\n/g, '\n').split('\n');
  for (const [i, original] of src.entries()) {
    const line = boldHeading(original, src[i + 1]) ?? original;
    const bullets = line.split('•').map((p) => p.trim()).filter(Boolean);
    if (bullets.length >= 2 && (line.match(/\s•\s/g)?.length >= 2 || line.trimStart().startsWith('• '))) {
      if (!line.trimStart().startsWith('•')) out.push(bullets.shift());
      out.push(...bullets.map((p) => `- ${p}`));
      continue;
    }
    const re = /(?:^|(?<=[\s.:;]))(\d{1,2})[.)]\s+(?=\S)/g;
    const ms = line.trimStart().startsWith('|') ? [] : [...line.matchAll(re)];
    const seq = [];
    let expect = ms.length ? Number(ms[0][1]) : 0;
    for (const m of ms) if (Number(m[1]) === expect) (seq.push(m), expect++);
    if (seq.length >= 2 && Number(seq[0][1]) <= 1) {
      const head = line.slice(0, seq[0].index).trim();
      if (head) out.push(head);
      seq.forEach((m, i) => out.push(line.slice(m.index, i + 1 < seq.length ? seq[i + 1].index : line.length).trim()));
      continue;
    }
    out.push(line.replace(/\s+$/, ''));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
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
      problem: tidyText(clean(e?.problem, 1500)),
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

  // Same heading twice (a repeated section): keep the first, longer copy.
  const seenHeadings = new Map();
  const explanation = [];
  for (const sec of list(r.explanation, cap.explanation)) {
    const key = `${sec?.level ?? 1}|${norm(sec?.heading)}`;
    const at = seenHeadings.get(key);
    if (norm(sec?.heading) && at !== undefined) {
      if (String(sec?.body ?? '').length > String(explanation[at]?.body ?? '').length) explanation[at] = sec;
      continue;
    }
    if (norm(sec?.heading)) seenHeadings.set(key, explanation.length);
    explanation.push(sec);
  }

  const content = {
    overview: tidyText(clean(r.overview, 3000)),
    explanation: want(
      'explanation',
      explanation
        .map((s) => ({
          level: Number.isInteger(s?.level) ? Math.min(4, Math.max(1, s.level)) : 1,
          heading: clean(s?.heading, 200),
          body: tidyText(clean(s?.body, coverage === 'complete' ? 8000 : 4000)),
          // Visual schema v2: only valid visuals are kept (a broken one never sinks the section).
          ...((v) => (v.length ? { visuals: v } : {}))(validateNoteVisuals(s?.visuals, 3).visuals),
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
        .map((f) => ({ name: clean(f?.name, 200), expression: clean(f?.expression, 400), meaning: tidyText(clean(f?.meaning, 1200)) }))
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
  removeRepetition(content);
  // Complete notes: never accept (or label as complete) a thin answer.
  if (content.explanation.length < cap.minExplanation || content.mcqs.length < cap.minMcqs) {
    throw new GenerationError('The AI notes did not cover the whole topic. Nothing was saved; please try again.');
  }
  return content;
}

/**
 * A whole line that is only bold text ("**दीर्घ स्वर संधि**": short, not a
 * "**Label:**"), followed by more text, is a sub-heading the AI wrote as
 * bold: it becomes "#### …". Same rule as the app's tidyNoteText.
 */
export function boldHeading(line, next) {
  const m = /^\s*\*\*([^*]{2,80})\*\*\s*$/.exec(line ?? '');
  if (!m || /[:：]\s*$/.test(m[1])) return null;
  if (next === undefined || !String(next).trim()) return null;
  return '#### ' + m[1].trim();
}

/**
 * Repetition check: drops repeated examples (same problem), definitions
 * (same term), formulas, explanation paragraphs repeated in a later section,
 * and summary lines that copy a long explanation passage word for word.
 * Related ideas in different words are kept (only near-exact repeats go).
 */
export function removeRepetition(c) {
  const key = (s) => norm(s).replace(/\s+/g, ' ');
  const dedupe = (arr, f) => {
    const seen = new Set();
    return arr.filter((x) => {
      const k = key(f(x));
      if (!k) return true;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  c.examples = dedupe(c.examples ?? [], (e) => e.problem || e.title);
  c.concepts = dedupe(c.concepts ?? [], (d) => d.term);
  c.formulas = dedupe(c.formulas ?? [], (f) => f.expression);
  for (const k of ['keyPoints', 'quickRevision', 'tips', 'mistakes']) c[k] = dedupe(c[k] ?? [], (x) => x);
  const paras = new Set();
  for (const sec of c.explanation ?? []) {
    const kept = sec.body
      .split(/\n{2,}/)
      .filter((p) => {
        const k = key(p);
        if (k.length < 80) return true;
        if (paras.has(k)) return false;
        paras.add(k);
        return true;
      })
      .join('\n\n');
    // Never empty a section: a heading with only repeated text keeps its text.
    if (kept.trim()) sec.body = kept;
  }
  const copied = (x) => key(x).length >= 120 && paras.has(key(x));
  c.quickRevision = c.quickRevision.filter((x) => !copied(x));
  c.keyPoints = c.keyPoints.filter((x) => !copied(x));
  return c;
}
