// Admin content generator: units, estimate, mermaid subset, number check,
// jobs (fake AI), publish, availability, student notes, bank-only practice.
// Real MongoDB in its own database (dropped before and after).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';
import { UserStore } from '../src/services/userStore.js';
import { PracticeStore } from '../src/services/practiceStore.js';
import { QuestionBank } from '../src/services/questionBank.js';
import { SubscriptionService } from '../src/services/subscription.js';
import { LibraryStore } from '../src/services/libraryStore.js';
import { NotesStore } from '../src/services/notesStore.js';
import { LearningProgressStore } from '../src/services/learningProgressStore.js';
import { SectionCache } from '../src/services/sectionCache.js';
import { SectionJobs } from '../src/services/sectionJobs.js';
import { NotesQuota } from '../src/services/notesQuota.js';
import { provisionSuperAdmin } from '../src/services/adminAccess.js';
import { ContentGenerator, contentUnits, istDay, nextIstMidnight, numberCheck, resolveUnits } from '../src/services/contentGenerator.js';
import { syllabusFor } from '../src/data/syllabusTrees/index.js';

// RRB NTPC Maths: two leaves of the LCM & HCF chapter (rm.lcm_hcf → practice topic quant.lcm_hcf).
const L1 = 'rm.lcm_hcf.methods.methods.prime_factor_method';
const L2 = 'rm.lcm_hcf.methods.methods.division_method';
import { buildDiagramPrompt, buildNotesPrompt, diagramProblems, diagramState, dropEmptyHeadings, finishNotes, normalizeMermaid, validateMermaid } from '../src/services/contentMarkdown.js';
import { computeExpected } from '../src/services/answerCheck.js';
import { parseArgs } from '../scripts/generate.js';

const MONGO_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const DB = 'examgenius_test_content';
const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  adminUserIds: [],
  notes: {},
  ai: { geminiApiKey: '', geminiModels: [], maxQuestionsPerRequest: 40, generationsPerHour: 500, notesPerHour: 500 },
  practice: { secondsPerQuestion: 60, correctMark: 1, negativeMark: 0.25 },
  plans: {
    free: { setsPerDay: 1000, aiSetsPerDay: null, maxQuestionsPerSet: 30, maxSaved: 1000, customCount: false },
    pro: { questionsPerDay: 300, aiSetsPerDay: null, maxQuestionsPerSet: 40, customCount: true },
    trialDays: 7,
    offers: [],
  },
};

const GOOD_DIAGRAM = 'flowchart TD\n  A[Number] --> B[Even]\n  A --> C[Odd]';

/** Fake AI: notes with an invalid diagram (repaired on request), revision, maths questions. */
function fakeAi({ quotaAfter = Infinity } = {}) {
  let calls = 0;
  const tick = () => {
    calls++;
    if (calls > quotaAfter) {
      throw Object.assign(new Error('quota'), { quotaExhausted: true, quota: { violations: [{ id: 'GenerateRequestsPerDayPerProjectPerModel' }] } });
    }
  };
  const q = (n, i) => ({
    id: crypto.randomUUID(), topicId: 'quant.lcm_hcf', nodeId: null, difficulty: 'easy',
    question: `Find the LCM of ${4 + i} and ${6 + 2 * i}.`,
    options: null, correctIndex: 0, explanation: '', steps: [], finalAnswer: null, validation: { status: 'passed' }, n,
  });
  const lcm = (a, b) => { const g = (x, y) => (y ? g(y, x % y) : x); return (a * b) / g(a, b); };
  return {
    get calls() { return calls; },
    async notes(unit, lang) {
      tick();
      const md = lang === 'hi'
        ? `## परिभाषा\nसंख्या पद्धति में सभी संख्याएँ आती हैं।\n\n\`\`\`mermaid\nflowchart TD\n A[Start --> B\n\`\`\`\n\n## Types\n- सम और विषम संख्याएँ\n\n## Trick\n\n## Practice MCQs\n1. प्रश्न (a) 1 (b) 2 (c) 3 (d) 4\n**Answer:** (b) क्योंकि दो सम है।`
        : `## Definition\nNumbers.\n\n\`\`\`mermaid\nflowchart TD\n A[Start --> B\n\`\`\`\n\n## Types\n- Even, odd\n\n## Trick\n\n## Practice MCQs\n1. Q (a) 1 (b) 2 (c) 3 (d) 4\n**Answer:** (b) because.`;
      return { title: unit.name, markdown: md, model: 'gemini-test-flash' };
    },
    async diagram() {
      tick();
      return GOOD_DIAGRAM;
    },
    async revision(unit, lang) {
      tick();
      return { title: unit.name, markdown: lang === 'hi' ? '- LCM × HCF = दो संख्याओं का गुणनफल' : '- LCM × HCF = product of two numbers', model: 'gemini-3.5-flash-lite' };
    },
    async questions({ count }) {
      tick();
      const off = calls * 20;
      const out = Array.from({ length: count }, (_, i) => {
        const a = 4 + off + i;
        const b = 6 + off + 2 * i;
        const x = { ...q(count, i), question: `Find the LCM of ${a} and ${b}.` };
        const v = lcm(a, b);
        x.options = [String(v), String(v + 1), String(v + 2), String(v + 3)];
        x.explanation = `LCM of ${a} and ${b} = ${v}`;
        x.finalAnswer = String(v);
        return x;
      });
      // One question whose key contradicts its working: must be dropped.
      out[0] = { ...out[0], explanation: `${out[0].explanation} so the answer is 999` };
      return { questions: out, model: 'gemini-test-flash', isPreview: false };
    },
  };
}

let db;
let server;
let base;
let content;
let bank;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

let mobile = 9500000000;
async function register() {
  const m = String(mobile++);
  const r = await call('POST', '/auth/register', { name: `User ${m}`, mobile: m, password: 'password123', targetExamId: 'rrb_ntpc' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { token: r.body.token, id: r.body.user.id, mobile: m };
}

before(async () => {
  const fresh = await connectDb({ uri: MONGO_URI, db: DB });
  await fresh.db.dropDatabase();
  await fresh.client.close();
  db = await connectDb({ uri: MONGO_URI, db: DB });
  bank = new QuestionBank(db.questionBank, db.sessions);
  content = new ContentGenerator({ db, bank, ai: fakeAi(), config: { concurrency: 2, rateLimitWaitMs: 1 }, log: { warn() {}, error() {} } });
  const app = createApp({
    config,
    users: new UserStore(db.users),
    practice: new PracticeStore(db, config.practice),
    questionGenerator: { generate: async () => { throw new Error('AI must not be called'); } },
    bank,
    subscription: new SubscriptionService(db, config.plans),
    library: new LibraryStore(db),
    notes: new NotesStore(db),
    progress: new LearningProgressStore(db),
    sectionCache: new SectionCache(db),
    sectionJobs: new SectionJobs(db),
    notesQuota: new NotesQuota(db, { perHour: 20 }),
    sectionGenerator: { generate: async () => { throw new Error('unused'); } },
    notesGenerator: { generate: async () => { throw new Error('unused'); } },
    questionReports: db.questionReports,
    adminDb: db,
    content,
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  server?.close();
  await db?.db.dropDatabase();
  await db?.client.close();
});

test('unit resolution: student exam-page rows — tree leaves (notes/questions), chapter practice topics (revision), flat topics', () => {
  const lcm = contentUnits('rrb_ntpc', { subjectId: 'quant', nodeIds: ['rm.lcm_hcf'] });
  assert.ok(lcm.leaves.length > 1);
  assert.ok(lcm.leaves.every((u) => u.nodeId.startsWith('rm.lcm_hcf.') && u.scope === 'node' && u.topicId === 'quant.lcm_hcf'));
  assert.deepEqual(lcm.chapters.map((u) => u.nodeId), ['quant.lcm_hcf'], 'revision stored under the chapter practice topic (chapterOf)');
  assert.equal(lcm.chapters[0].chapterId, 'rm.lcm_hcf');
  assert.ok(lcm.leaves[0].examIds.includes('rrb_ntpc'));
  // The practice topic id and a single leaf select the same chapter.
  assert.equal(contentUnits('rrb_ntpc', { nodeIds: ['quant.lcm_hcf'] }).leaves.length, lcm.leaves.length);
  const one = contentUnits('rrb_ntpc', { nodeIds: [L1] });
  assert.deepEqual(one.leaves.map((u) => u.nodeId), [L1]);
  assert.deepEqual(one.chapters.map((u) => u.nodeId), ['quant.lcm_hcf']);
  const all = resolveUnits('rrb_ntpc', { subjectId: 'quant' });
  assert.ok(all.length > 100 && all.every((u) => u.subjectId === 'quant'));
  // Same as the web: leaves of every visible chapter.
  const tree = syllabusFor('rrb_ntpc', 'quant');
  assert.equal(all.length, tree.chapters('rrb_ntpc').reduce((n, c) => n + tree.leafIds('rrb_ntpc', c.nodeId).length, 0));
  assert.throws(() => resolveUnits('rrb_ntpc', { nodeIds: ['nope.nothing'] }), (e) => e.code === 'UNKNOWN_NODE');
  assert.throws(() => resolveUnits('no_exam'), (e) => e.code === 'UNKNOWN_EXAM');
});

test('estimate: items per unit × type × lang, questions one item per unit, skip existing', async () => {
  const req = { examId: 'rrb_ntpc', nodeIds: [L1, L2], types: ['notes', 'revision', 'questions'], count: 20, langs: ['hi', 'en'], skipExisting: true };
  const e = await content.estimate(req);
  assert.equal(e.units, 3, 'two leaves + one chapter');
  assert.equal(e.items, 2 * (2 + 1) + 2);
  assert.equal(e.skipped, 0);
  // notes 2×2 + revision 1 chapter × 2 + questions 2 leaves × (2 batches + 2 translation calls)
  assert.equal(e.aiCalls, 4 + 2 + 2 * 4);
  assert.ok(e.estCostUsd > 0 && e.estSeconds > 0);
  await db.topicContent.insertOne({ _id: `notes:${L1}:hi`, type: 'notes', nodeId: L1, lang: 'hi', status: 'draft', markdown: 'x' });
  const e2 = await content.estimate(req);
  assert.equal(e2.skipped, 1);
  assert.equal(e2.aiCalls, e.aiCalls - 1);
  assert.equal((await content.estimate({ ...req, skipExisting: false })).skipped, 0);
  await db.topicContent.deleteOne({ _id: `notes:${L1}:hi` });
});

test('mermaid validator: strict flowchart subset', () => {
  assert.deepEqual(validateMermaid(GOOD_DIAGRAM), []);
  assert.deepEqual(validateMermaid('flowchart LR\n  A((Hub)) -->|link| B[PC 1] --> C{OK}\n  subgraph Net\n  D(Node)\n  end\n  %% note'), []);
  assert.deepEqual(validateMermaid('graph TD\nA["Mesh: n(n-1)/2 links"] --- B'), []);
  assert.deepEqual(validateMermaid('flowchart TD\n  A[मेश] --> B[स्टार]'), []);
  for (const bad of [
    '', 'sequenceDiagram\nA->>B: hi', 'flowchart XY\nA-->B', 'flowchart TD\nA[Start --> B', 'flowchart TD\nA[x (y)] --> B',
    'flowchart TD\nA --> ', 'flowchart TD\nsubgraph S\nA', 'flowchart TD\nend --> A', 'flowchart TD\nstyle A fill:#f00', 'flowchart TD\nA ->> B',
  ]) {
    assert.ok(validateMermaid(bad).length > 0, `should reject: ${JSON.stringify(bad)}`);
  }
});

test('notes finishing: invalid diagram repaired on its own, else stripped; empty headings removed', async () => {
  const md = '## Definition\nX.\n\n```mermaid\nflowchart TD\nA[bad --> B\n```\n\n## Trick\n\n## Exam facts\n- n(n−1)/2';
  const fixed = await finishNotes(md, async () => GOOD_DIAGRAM);
  assert.equal(fixed.diagramOk, true);
  assert.ok(fixed.markdown.includes('A["Number"] --> B["Even"]'));
  assert.ok(!fixed.markdown.includes('## Trick'));
  const stripped = await finishNotes(md, async () => 'not a diagram');
  assert.equal(stripped.diagramOk, false);
  assert.ok(!stripped.markdown.includes('```mermaid'));
  assert.ok(stripped.markdown.includes('## Exam facts'));
  // No diagram at all: one is asked for and inserted after the definition.
  const added = await finishNotes('## Definition\nX.\n\n## Types\n- a', async () => GOOD_DIAGRAM);
  assert.equal(added.diagramOk, true);
  assert.ok(added.markdown.indexOf('```mermaid') < added.markdown.indexOf('## Types'));
  assert.equal(dropEmptyHeadings('## A\n### B\ntext\n## C'), '## A\n### B\ntext');
});

test('mermaid normaliser: labels quoted, styling dropped, shapes and edge texts rewritten', () => {
  const src = [
    '```mermaid', 'graph td;', 'A[Mesh (full)] --> B((Hub));', 'B -- link --> C{"क्या यह सही है?"}', 'C -->|हाँ| D[[Sub]]', 'D -.-> E([End point])',
    'subgraph Data Types', 'E:::big --> F[a<br/>b]', 'end', 'style A fill:#f00', 'classDef big fill:#fff', '```',
  ].join('\n');
  assert.equal(normalizeMermaid(src), [
    'flowchart TD', 'A["Mesh (full)"] --> B(("Hub"))', 'B -->|"link"| C{"क्या यह सही है?"}', 'C -->|"हाँ"| D[["Sub"]]', 'D -.-> E("End point")',
    'subgraph group5["Data Types"]', 'E --> F["a b"]', 'end',
  ].join('\n'));
  assert.deepEqual(diagramProblems(normalizeMermaid(src)), []);
  // Canonical text does not change again.
  assert.equal(normalizeMermaid(normalizeMermaid(src)), normalizeMermaid(src));
  // Really broken lines stay broken.
  assert.ok(diagramProblems(normalizeMermaid('flowchart TD\nA[Start --> B\nB --> C')).length);
  assert.ok(diagramProblems(normalizeMermaid('flowchart TD\nA & B --> C')).length);
  assert.ok(diagramProblems('flowchart TD\nA["x < y"] --> B --> C').length, 'angle brackets in a label');
  assert.ok(diagramProblems('flowchart TD\nA["Topic"] --> B["Definition"]').length, 'two boxes are not a useful diagram');
  assert.equal(diagramState('text').state, 'missing');
  assert.equal(diagramState('```mermaid\nflowchart TD\nA[ --> B\n```').state, 'invalid');
  assert.equal(diagramState(`\`\`\`mermaid\n${GOOD_DIAGRAM}\n\`\`\``).state, 'ok');
});

test('diagram retries: only the diagram, up to 3 times, told what was wrong; quota stops them', async () => {
  const md = '## Definition\nCosts $& 5.\n\n## Types\n- a';
  const seen = [];
  const answers = ['nope', 'flowchart TD\nA[ --> B', GOOD_DIAGRAM];
  const r = await finishNotes(md, async (problems, text) => {
    seen.push(problems[0]);
    assert.equal(text, md);
    return answers[seen.length - 1];
  });
  assert.equal(r.diagramOk, true);
  assert.equal(seen.length, 3);
  assert.equal(seen[0], 'no diagram');
  assert.ok(seen[1].includes('flowchart'));
  assert.ok(r.markdown.includes('Costs $& 5.'), 'note text untouched');
  let calls = 0;
  const none = await finishNotes(md, async () => { calls++; return 'nope'; });
  assert.deepEqual([none.diagramOk, calls, none.markdown], [false, 3, md]);
  calls = 0;
  const quota = Object.assign(new Error('q'), { quotaExhausted: true, quota: { violations: [{ id: 'PerDay' }] } });
  const q = await finishNotes(md, async () => { calls++; throw quota; });
  assert.deepEqual([q.diagramOk, calls, q.error], [false, 1, quota]);
  const unit = { examNames: ['X'], subjectName: 'S', path: ['S', 'T'], name: 'T' };
  for (const lang of ['en', 'hi']) assert.match(buildNotesPrompt(unit, lang), /MANDATORY[\s\S]*double quotes/);
  assert.match(buildDiagramPrompt(unit, 'hi', ['no diagram'], '## नोट\nMesh topology'), /Mesh topology/);
});

test('number check: explanation final number must be the correct option; server arithmetic', () => {
  const ok = { question: 'Find the LCM of 12, 18 and 24.', options: ['72', '36', '144', '48'], correctIndex: 0, explanation: 'LCM = 72', steps: [] };
  assert.deepEqual(numberCheck(ok), []);
  assert.ok(numberCheck({ ...ok, explanation: 'LCM = 36' }).length > 0);
  assert.ok(numberCheck({ ...ok, correctIndex: 1, explanation: 'LCM = 36' }).includes('server calculation disagrees'));
  assert.equal(computeExpected('What is the HCF of 36 and 48?'), 12);
  assert.equal(computeExpected('Find the LCM of 4 and 6'), 12);
  assert.ok(numberCheck({ question: 'What is 25% of 480?', options: ['120', '100', '140', '160'], correctIndex: 0, explanation: '480 × 25/100 = 120', steps: [] }).length === 0);
  // Text options: only the server calculation (if any) applies.
  assert.deepEqual(numberCheck({ question: 'Which is prime?', options: ['Seven', 'Nine', 'Ten', 'Four'], correctIndex: 0, explanation: 'Seven has two factors.', steps: [] }), []);
});

test('IST helpers and CLI flags', () => {
  assert.equal(istDay(new Date('2026-12-09T19:00:00Z')), '2026-12-10');
  assert.equal(nextIstMidnight(new Date('2026-12-09T19:00:00Z')).toISOString(), '2026-12-10T18:30:00.000Z');
  const a = parseArgs(['--exam', 'rrb_ntpc', '--subject', 'quant', '--topic', 'quant.number_system,quant.lcm_hcf', '--type', 'notes,questions', '--count', '20', '--lang', 'hi,en', '--skip-existing', '--dry-run']);
  assert.deepEqual(a.nodeIds, ['quant.number_system', 'quant.lcm_hcf']);
  assert.deepEqual(a.types, ['notes', 'questions']);
  assert.equal(a.skipExisting && a.dryRun, true);
  assert.throws(() => parseArgs(['--exam', 'x', '--count', '30']));
  assert.throws(() => parseArgs(['--type', 'notes']));
});

test('job: admin creates, worker runs, drafts stay hidden until published; availability; student notes', async () => {
  const sup = await register();
  await provisionSuperAdmin(db, sup.mobile);
  const student = await register();
  const body = { examId: 'rrb_ntpc', nodeIds: [L1], types: ['notes', 'revision', 'questions'], count: 20, langs: ['hi', 'en'], skipExisting: true };
  const practiceBody = { examId: 'rrb_ntpc', mode: 'topics', topicIds: [], selectedNodeIds: [L1], subjectId: 'quant', count: 10, language: 'en' };

  assert.equal((await call('POST', '/admin/content/jobs', body, student.token)).status, 403);
  const est = await call('POST', '/admin/content/estimate', body, sup.token);
  assert.equal(est.status, 200, JSON.stringify(est.body));
  assert.equal(est.body.items, 5);
  const bad = await call('POST', '/admin/content/estimate', { ...body, nodeIds: ['nope'] }, sup.token);
  assert.equal(bad.status, 400);

  const created = await call('POST', '/admin/content/jobs', body, sup.token);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const jobId = created.body.job.id;
  assert.equal(await db.adminAudit.countDocuments({ action: 'content_job_start', targetId: jobId }), 1);

  await content.runJobs();
  const job = (await call('GET', `/admin/content/jobs/${jobId}`, undefined, sup.token)).body.job;
  assert.equal(job.status, 'done', JSON.stringify(job.items));
  assert.equal(job.counts.done, 5);

  const notes = await db.topicContent.findOne({ _id: `notes:${L1}:hi` });
  assert.equal(notes.status, 'draft');
  assert.equal(notes.diagramOk, true);
  assert.ok(!notes.markdown.includes('## Trick'), 'empty heading removed');
  const rev = await db.topicContent.findOne({ _id: 'revision:quant.lcm_hcf:en' });
  assert.equal(rev.lite, true, 'lite model flagged');
  const qs = await db.questionBank.find({ origin: 'content_generator' }).toArray();
  assert.ok(qs.length >= 15 && qs.length < 20, `number check dropped the bad ones (${qs.length})`);
  assert.ok(qs.every((d) => d.status === 'pending' && d.jobId === jobId && d.topicId === 'quant.lcm_hcf' && d.nodeId === L1 && d.nodeIds.includes('rm.lcm_hcf') && d.difficulty === 'medium'), JSON.stringify(qs[0], ['status', 'topicId', 'nodeId', 'nodeIds', 'difficulty', 'examIds']));

  // Unpublished: nothing for students.
  assert.equal((await call('GET', `/content/notes/rrb_ntpc/${L1}?lang=hi`, undefined, student.token)).status, 404);
  const gen0 = await call('POST', '/questions/generate', practiceBody, student.token);
  assert.equal(gen0.status, 404);
  assert.equal(gen0.body.code, 'coming_soon');

  const review = await call('GET', '/admin/content/review?status=draft&kind=notes&examId=rrb_ntpc', undefined, sup.token);
  assert.equal(review.body.total, 2);
  const allDrafts = await call('GET', '/admin/content/review?status=draft&pageSize=100', undefined, sup.token);
  assert.equal(allDrafts.body.total, 4 + qs.length);
  const item = await call('GET', `/admin/content/review/notes/notes:${L1}:hi`, undefined, sup.token);
  assert.ok(item.body.item.markdown.includes('```mermaid'));

  const pub = await call('POST', '/admin/content/publish', { items: [{ kind: 'notes', id: `notes:${L1}:hi` }, ...qs.slice(0, 5).map((d) => ({ kind: 'questions', id: d._id }))] }, sup.token);
  assert.deepEqual(pub.body, { published: 6, blocked: [] });
  assert.equal(await db.adminAudit.countDocuments({ action: 'content_publish' }), 1);

  // English asked, only Hindi published: Hindi served with fallbackLang.
  const n = await call('GET', `/content/notes/rrb_ntpc/${L1}?lang=en`, undefined, student.token);
  assert.equal(n.status, 200);
  assert.equal(n.body.notes.lang, 'hi');
  assert.equal(n.body.notes.fallbackLang, 'hi');
  assert.equal((await call('GET', '/content/revision/rrb_ntpc/quant.lcm_hcf', undefined, student.token)).body.code, 'coming_soon');

  const av = await call('GET', '/content/availability?examId=rrb_ntpc&subjectId=quant', undefined, student.token);
  assert.equal(av.status, 200);
  assert.deepEqual(av.body.nodes[L1], { notes: true, revision: false, questions: 5 });
  assert.equal(av.body.nodes[L2].notes, false);
  assert.equal(av.body.nodes['rm.lcm_hcf'].notes, true, 'chapter aggregates');
  assert.equal(av.body.nodes['rm.lcm_hcf'].questions, 5);
  assert.equal(av.body.nodes['quant.lcm_hcf'].notes, true, 'practice topic row (revision tab) aggregates');
  assert.equal(av.body.nodes.quant.questions, 5);
  assert.equal(av.body.nodes['rm.number_system'].notes, false);

  // Bank-only practice: the 5 published questions are served (fewer than asked), no AI call.
  const gen = await call('POST', '/questions/generate', practiceBody, student.token);
  assert.equal(gen.status, 201, JSON.stringify(gen.body));
  assert.equal(gen.body.questions.length, 5);

  const tree = await call('GET', '/admin/content/tree?examId=rrb_ntpc&subjectId=quant', undefined, sup.token);
  const chapterNode = tree.body.subjects[0].children.find((c) => c.id === 'rm.lcm_hcf');
  assert.equal(chapterNode.revisionId, 'quant.lcm_hcf');
  assert.equal(chapterNode.revision.en, 'draft');
  const findNode = (n) => (n.id === L1 ? n : (n.children ?? []).map(findNode).find(Boolean));
  const leaf = findNode(chapterNode);
  assert.equal(leaf.leaf, true);
  assert.equal(leaf.status.notes.hi, 'published');
  assert.equal(leaf.status.revision.en, 'draft');
  assert.equal(leaf.status.questions.approved, 5);

  const un = await call('POST', '/admin/content/unpublish', { items: [{ kind: 'notes', id: `notes:${L1}:hi` }] }, sup.token);
  assert.deepEqual(un.body, { unpublished: 1 });

  const usage = await call('GET', '/admin/content/usage', undefined, sup.token);
  assert.equal(usage.status, 200);
  assert.equal(usage.body.last7.length, 7);
  assert.equal(usage.body.concurrency, 2);

  const regen = await call('POST', '/admin/content/regenerate', { kind: 'revision', id: 'revision:quant.lcm_hcf:en' }, sup.token);
  assert.equal(regen.status, 201);
  assert.equal(regen.body.job.counts.total, 1);
  await content.runJobs();
});

test('diagram rule: no publish without one; admin list, diagram-only fix, published copy waits for approval', async () => {
  const sup = await register();
  await provisionSuperAdmin(db, sup.mobile);
  const student = await register();
  const ID = { en: `notes:${L2}:en`, hi: `notes:${L2}:hi` };
  const base = { type: 'notes', nodeId: L2, topicId: 'quant.lcm_hcf', subjectId: 'quant', examIds: ['rrb_ntpc'], updatedAt: new Date(), createdAt: new Date() };
  await db.topicContent.deleteMany({ _id: { $in: Object.values(ID) } });
  await db.topicContent.insertMany([
    { ...base, _id: ID.en, lang: 'en', title: 'Division', status: 'draft', markdown: '## Definition\nDraft text.\n\n## Types\n- a', diagramOk: true },
    { ...base, _id: ID.hi, lang: 'hi', title: 'भाग विधि', status: 'published', markdown: '## परिभाषा\nपुराना पाठ।\n\n```mermaid\nflowchart TD\nA[Start --> B\n```' },
  ]);
  const list = async (status) => (await call('GET', `/admin/content/review?status=${status}&examId=rrb_ntpc&pageSize=100`, undefined, sup.token)).body;
  const bad = await list('diagram');
  assert.deepEqual(bad.items.map((i) => [i.id, i.diagram, i.status]).sort(), [[ID.en, 'missing', 'draft'], [ID.hi, 'invalid', 'published']]);

  // Publishing is refused, whatever the stored flag says.
  const no = await call('POST', '/admin/content/publish', { items: [{ kind: 'notes', id: ID.en }] }, sup.token);
  assert.deepEqual(no.body, { published: 0, blocked: [{ kind: 'notes', id: ID.en, title: 'Division', diagram: 'missing' }] });

  assert.equal((await call('POST', '/admin/content/diagrams/fix', { all: true }, student.token)).status, 403);
  const real = content.ai;
  let notesCalls = 0;
  content.ai = { ...real, notes: async () => { notesCalls++; throw new Error('the whole note must not be regenerated'); }, diagram: async () => 'still bad' };
  const failed = await call('POST', '/admin/content/diagrams/fix', { ids: [ID.en] }, sup.token);
  assert.equal(failed.status, 201);
  await content.runJobs();
  assert.equal((await content.getJob(failed.body.job.id)).items[0].status, 'failed');
  assert.equal((await list('diagram')).total, 2, 'still flagged');

  content.ai.diagram = async () => GOOD_DIAGRAM;
  const job = await call('POST', '/admin/content/diagrams/fix', { all: true, examId: 'rrb_ntpc' }, sup.token);
  assert.equal(job.body.job.counts.total, 2);
  assert.ok(job.body.job.items.every((i) => i.mode === 'diagram'));
  assert.equal((await call('POST', '/admin/content/diagrams/fix', { all: true }, sup.token)).body.job, null, 'already queued');
  await content.runJobs();
  content.ai = real;
  assert.equal(notesCalls, 0);
  assert.equal((await list('diagram')).total, 0);

  // Draft: fixed in place. Published: students keep the old text until it is approved.
  const en = await db.topicContent.findOne({ _id: ID.en });
  assert.ok(en.status === 'draft' && en.markdown.includes('Draft text.') && en.markdown.includes('```mermaid'));
  const before = await call('GET', `/content/notes/rrb_ntpc/${L2}?lang=hi`, undefined, student.token);
  assert.ok(before.body.notes.markdown.includes('A[Start --> B'));
  const draft = (await list('draft')).items.find((i) => i.id === ID.hi);
  assert.deepEqual([draft.update, draft.diagram, draft.status], [true, 'ok', 'published']);
  const detail = await call('GET', `/admin/content/review/notes/${ID.hi}`, undefined, sup.token);
  assert.ok(detail.body.item.markdown.includes('A["Number"]'));
  const yes = await call('POST', '/admin/content/publish', { items: [{ kind: 'notes', id: ID.hi }] }, sup.token);
  assert.deepEqual(yes.body, { published: 1, blocked: [] });
  const after = (await call('GET', `/content/notes/rrb_ntpc/${L2}?lang=hi`, undefined, student.token)).body.notes.markdown;
  assert.ok(after.includes('पुराना पाठ।') && after.includes('A["Number"]') && !after.includes('A[Start'));
  assert.equal((await db.topicContent.findOne({ _id: ID.hi })).proposal, undefined);
  await db.topicContent.deleteMany({ _id: { $in: Object.values(ID) } });
});

test('job: daily quota pauses the job until the next IST day; resume continues', async () => {
  const c = new ContentGenerator({ db, bank, ai: fakeAi({ quotaAfter: 1 }), config: { concurrency: 1 }, log: { warn() {}, error() {} } });
  const job = await c.createJob({ examId: 'rrb_ntpc', nodeIds: ['rm.number_system'], types: ['revision'], langs: ['en', 'hi'], skipExisting: false });
  const status = await c.runJob(job._id);
  assert.equal(status, 'paused_quota');
  const j = await c.getJob(job._id);
  assert.ok(j.pausedUntil > new Date());
  assert.equal(j.items.filter((i) => i.status === 'done').length, 1);
  assert.equal(j.items.filter((i) => i.status === 'queued').length, 1);
  c.ai = fakeAi();
  await c.resume(job._id);
  assert.equal(await c.runJob(job._id), 'done');
  // Cancel of a finished job changes nothing.
  assert.equal(await c.cancel(job._id), null);
});

test('library saved: idempotent save, list by kind, delete own only', async () => {
  const a = await register();
  const b = await register();
  const item = { kind: 'notes', refId: 'notes:quant.lcm_hcf:hi', title: 'LCM', examId: 'rrb_ntpc', nodeId: 'quant.lcm_hcf' };
  const s1 = await call('POST', '/library/saved', item, a.token);
  const s2 = await call('POST', '/library/saved', item, a.token);
  assert.equal(s1.status, 201);
  assert.equal(s1.body.item.id, s2.body.item.id);
  const [row] = (await call('GET', '/library/saved?kind=notes', undefined, a.token)).body.items;
  assert.deepEqual([row.examName, row.subjectId, row.scope], ['RRB NTPC', 'quant', 'topic'], 'names for the Library filters');
  const node = await call('POST', '/library/saved', { ...item, refId: 'n1', nodeId: L1 }, a.token);
  assert.deepEqual([node.body.item.subjectId, node.body.item.scope], ['quant', 'node']);
  await call('DELETE', `/library/saved/${node.body.item.id}`, undefined, a.token);
  assert.equal((await call('GET', '/library/saved?kind=test', undefined, a.token)).body.items.length, 0);
  assert.equal((await call('DELETE', `/library/saved/${s1.body.item.id}`, undefined, b.token)).status, 404);
  assert.equal((await call('DELETE', `/library/saved/${s1.body.item.id}`, undefined, a.token)).status, 204);
});

test('removed student AI routes are gone', async () => {
  const u = await register();
  for (const p of ['/notes/generate', '/notes/generate/stream', '/notes/sections/generate', '/notes/topic-summary', '/revision/generate']) {
    assert.equal((await call('POST', p, {}, u.token)).status, 404, p);
  }
});
