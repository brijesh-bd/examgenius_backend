// Times the AI generation flows against live Gemini. Nothing is saved.
//   npm run ai-benchmark                       (all flows, RRB NTPC defaults)
//   npm run ai-benchmark -- notes practice     (only these flows)
// Env: BENCH_EXAM, BENCH_TOPIC (notes/revision), BENCH_Q_TOPIC, BENCH_COUNT,
//      BENCH_LANG. Prints one JSON line per flow, then a summary table.
//
// Measures what the student feels:
//   notes:    firstEventMs (first progress on screen), firstBlockMs (first
//             readable piece), totalMs (every part done and validated)
//   practice: totalMs for a set of BENCH_COUNT questions (the route's
//             generation step; the database part is measured by the route logs)
//   revision: totalMs for one Quick Revision chapter
import { config } from '../src/config.js';
import { templateFor } from '../src/data/contentTemplates.js';
import { findExam, findLearningItem } from '../src/services/examService.js';
import { createNotesGenerator, NOTE_SECTIONS } from '../src/services/notesGenerator.js';
import { GeminiQuestionGenerator } from '../src/services/questionGenerator.js';
import { createRevisionGenerator, subjectKind } from '../src/services/quickRevision.js';

const examId = process.env.BENCH_EXAM ?? 'rrb_ntpc';
const notesTopic = process.env.BENCH_TOPIC ?? 'quant.percentage';
const qTopic = process.env.BENCH_Q_TOPIC ?? 'quant.time_work';
const count = Number(process.env.BENCH_COUNT ?? 20);
const language = process.env.BENCH_LANG ?? 'en';
const wanted = process.argv.slice(2);
// BENCH_MODEL: one model for every flow (e.g. when the usual models' daily
// quota is used up). Flash-Lite is allowed here ONLY to compare timings.
const benchModel = process.env.BENCH_MODEL ?? null;
if (benchModel) Object.assign(config.ai, { geminiModels: [benchModel], notesModels: [benchModel] });
const run = (flow) => wanted.length === 0 || wanted.includes(flow);

if (!config.ai.geminiApiKey) {
  console.error('GEMINI_API_KEY is not set: nothing to measure.');
  process.exit(1);
}
const exam = findExam(examId);
const quiet = { log() {}, info() {}, warn() {}, error: console.error };
const results = [];
const report = (row) => {
  results.push(row);
  console.log(JSON.stringify(row));
};

async function notes() {
  const { item, subject } = findLearningItem(examId, notesTopic);
  const gen = createNotesGenerator(config.ai, { log: quiet });
  if (benchModel) gen.models = [benchModel]; // bypasses the no-Lite filter: timing comparison only
  const t0 = Date.now();
  let firstEventMs = null;
  let firstBlockMs = null;
  let blocks = 0;
  const mark = () => (firstEventMs ??= Date.now() - t0);
  const r = await gen.generateStream(
    {
      exam, subject, topic: { id: item.id, name: item.name }, concept: null, language,
      scope: item.name, subjectGuide: templateFor(subject.id, item.id).guide, coverage: 'complete', sections: NOTE_SECTIONS, variant: 'standard',
    },
    {
      onBlock: () => {
        mark();
        firstBlockMs ??= Date.now() - t0;
        blocks++;
      },
      onDraft: mark,
      onProgress: mark,
      wantsPartial: () => false,
    },
  );
  const c = r.content;
  report({
    flow: 'notes', topic: notesTopic, model: r.model, parts: r.parts ?? 1, firstEventMs, firstBlockMs, totalMs: Date.now() - t0, blocks,
    sections: c.explanation.length, concepts: c.concepts.length, examples: c.examples.length, tips: c.tips.length, keyPoints: c.keyPoints.length,
    outputTokens: r.usage?.candidatesTokenCount ?? null,
  });
}

async function practice() {
  const entry = findLearningItem(examId, qTopic);
  const gen = new GeminiQuestionGenerator(config.ai, fetch, quiet);
  const t0 = Date.now();
  const r = await gen.generate({
    exam,
    topics: [{ id: qTopic, name: entry.item.name, subjectName: entry.subject.name }],
    difficulty: 'medium',
    count,
    language,
  });
  report({ flow: 'practice', topic: qTopic, model: r.model, requested: count, delivered: r.questions.length, batches: r.batches ?? 1, totalMs: Date.now() - t0 });
}

async function revision() {
  const { item, subject } = findLearningItem(examId, notesTopic);
  const t0 = Date.now();
  const out = await createRevisionGenerator(config.ai, { log: quiet }).generate({
    exam, subject, chapter: item.name, scope: `- ${item.name}`, language, kind: subjectKind(subject, item.name),
  });
  report({ flow: 'revision', topic: notesTopic, model: out.model, totalMs: Date.now() - t0 });
}

for (const [name, fn] of [['notes', notes], ['practice', practice], ['revision', revision]]) {
  if (!run(name)) continue;
  try {
    await fn();
  } catch (err) {
    report({ flow: name, failed: err.message, code: err.code ?? null });
  }
}
console.table(results.map(({ flow, firstEventMs, firstBlockMs, totalMs, failed }) => ({ flow, firstEventMs, firstBlockMs, totalMs, failed })));
