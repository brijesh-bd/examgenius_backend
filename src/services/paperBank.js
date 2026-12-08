// Central Mock Paper Bank: reusable, versioned full-length papers.
//
// A paper is a FROZEN snapshot of approved shared-bank questions (with the
// answer key) laid out exactly as a verified official pattern says. Students
// never see a paper until an admin approved AND published it (auto-publish is
// a separate, Super-Admin-only switch, off by default, and only for papers
// with zero errors, zero warnings and no AI-written questions).
//
// Starting a published paper copies its snapshot into the student's own
// practice session (services/mockTests.js), so every attempt, timer and
// result is independent and historical results never change.
//
// Collections:
//   mock_papers        papers (questions frozen once approved; edits = new version)
//   mock_paper_jobs    generation jobs (Mongo-backed queue; one active job per scope)
//   mock_paper_config  per pattern × language automation settings + 'global'
//
// Never calls the AI per student. AI is only used by a generation job to top
// up the shared bank when a section is short, within a monthly budget.
import crypto from 'node:crypto';

import { findExam, getSyllabus } from './examService.js';
import { findMockPattern, mockPatterns } from '../data/examPatterns.js';
import { examCatalog } from '../data/examCatalog.js';
import { LANGS, fromBankDoc, hasLang, langBlock, langsOf, qualityIssues, questionKey } from './questionBank.js';
import { checkAnswerConsistency } from './questionGenerator.js';

export const PAPER_STATUSES = ['failed', 'pending_review', 'approved', 'published', 'unpublished', 'rejected'];
/** Papers whose questions may still be edited (never after approval). */
export const EDITABLE = ['failed', 'pending_review', 'rejected'];
/** Papers that count as "in the pipeline" (not yet published, not dead). */
const IN_REVIEW = ['pending_review', 'approved'];
const LIVE = ['pending_review', 'approved', 'published'];

export const DEFAULT_MIX = { easy: 0.3, medium: 0.5, hard: 0.2 };
export const DEFAULT_SCOPE_CONFIG = {
  replenishEnabled: false,
  targetInventory: 10,
  minInventory: 5,
  batchSize: 2,
  allowAiTopUp: true,
  autoPublish: false,
  difficultyMix: DEFAULT_MIX,
};
export const DEFAULT_GLOBAL_CONFIG = {
  // Emergency switch: true = no paper is ever auto-published, whatever the scope says.
  autoPublishDisabled: false,
  monthlyAiQuestionBudget: 500,
  maxJobAttempts: 3,
};
const LOCK_MS = 15 * 60_000;
const RETRY_DELAY_MS = 5 * 60_000;
/**
 * Largest share of a paper that may come from other live papers of the same
 * exam stage + language. Generation never goes above it (it fails instead),
 * and validation warns (OVERLAP) above it — one figure for both.
 */
export const MAX_SHARED = 0.3;

export class PaperError extends Error {
  constructor(code, message, details = null) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export const scopeOf = (patternId, language) => `${patternId}:${language}`;
/** Pattern id of a scope ("<patternId>:<language>"). */
export const patternOfScope = (scope) => scope.slice(0, scope.lastIndexOf(':'));
/** Every language scope of a pattern: papers are bilingual, so they share questions and numbers. */
export const scopesOfPattern = (patternId) => LANGS.map((l) => scopeOf(patternId, l));

/**
 * Languages a paper question must have before publishing: both, except
 * language subjects (English Language: English; Hindi Language: Hindi).
 */
export const requiredLangs = (d) => (d.fixedLang ? [d.fixedLang] : [...LANGS]);

/** Exam + verified pattern for a pattern id ("ssc_cgl:tier_1"). */
export function resolvePattern(patternId) {
  const exam = findExam(String(patternId).split(':')[0]);
  const pattern = exam ? findMockPattern(exam, patternId) : null;
  return { exam, pattern };
}

const mockSubjects = (exam) => new Map((getSyllabus(exam.id)?.subjects ?? []).filter((s) => !s.learningOnly).map((s) => [s.id, s]));

/** Level split of [count] by a difficulty mix. */
export function splitByMix(count, mix = DEFAULT_MIX) {
  const easy = Math.round(count * (mix.easy ?? 0));
  const hard = Math.round(count * (mix.hard ?? 0));
  return [['easy', easy], ['medium', Math.max(0, count - easy - hard)], ['hard', hard]].filter(([, n]) => n > 0);
}

const issue = (code, message, extra = {}) => ({ code, message, ...extra });

/**
 * Validates a paper against its pattern and the live bank. Pure apart from
 * the inputs: errors block approval / publication; warnings need a human
 * look and always block auto-publish.
 */
export function validatePaper(paper, { pattern, subjects, bankState = new Map(), otherPapers = [], previous = null, mix = DEFAULT_MIX }) {
  const errors = [];
  const warnings = [];
  const qs = paper.questions ?? [];

  if (!pattern) {
    errors.push(issue('PATTERN_MISSING', 'The exam pattern for this paper no longer exists.'));
    return { passed: false, errors, warnings, checkedAt: new Date(), stats: {} };
  }
  if (!pattern.available) errors.push(issue('PATTERN_UNAVAILABLE', `The pattern is not verified for full-length tests (${pattern.unavailableReason}).`));
  if (paper.patternVersion !== pattern.version) errors.push(issue('PATTERN_VERSION_CHANGED', `Paper uses pattern v${paper.patternVersion}; current is v${pattern.version}. Create a new version.`));
  if (qs.length !== pattern.totalQuestions) errors.push(issue('COUNT_MISMATCH', `${qs.length} questions; the pattern needs ${pattern.totalQuestions}.`));
  if (paper.durationMinutes !== pattern.durationMinutes) errors.push(issue('DURATION_MISMATCH', `Duration ${paper.durationMinutes} min; the pattern says ${pattern.durationMinutes}.`));

  // Sections: right count, in pattern order, right subject and marking.
  let i = 0;
  for (const sec of pattern.sections) {
    const subject = subjects.get(sec.subjectId);
    const topicIds = new Set(subject?.topics.map((t) => t.id) ?? []);
    const slice = qs.slice(i, i + sec.questions);
    const inSection = slice.filter((q) => q.section === sec.name).length;
    if (inSection !== sec.questions) errors.push(issue('SECTION_MISMATCH', `Section "${sec.name}": ${inSection} of ${sec.questions} questions in place.`, { section: sec.name }));
    slice.forEach((q, k) => {
      const index = i + k;
      if (q.subjectId !== sec.subjectId) errors.push(issue('SUBJECT_MISMATCH', `Q${index + 1} is not from ${sec.subjectName ?? sec.subjectId}.`, { index }));
      if (!topicIds.has(q.topicId)) errors.push(issue('TOPIC_OUT_OF_SYLLABUS', `Q${index + 1} topic "${q.topicId}" is not in the syllabus of this section.`, { index }));
      if (q.marks !== sec.marksPerQuestion || q.negative !== sec.negativePerQuestion) errors.push(issue('MARKING_MISMATCH', `Q${index + 1} marking ${q.marks}/-${q.negative}; pattern says ${sec.marksPerQuestion}/-${sec.negativePerQuestion}.`, { index }));
    });
    const covered = new Set(slice.map((q) => q.topicId)).size;
    const possible = Math.min(topicIds.size, sec.questions);
    if (possible > 1 && covered / possible < 0.5) warnings.push(issue('LOW_TOPIC_COVERAGE', `Section "${sec.name}" covers ${covered} of ${topicIds.size} topics.`, { section: sec.name }));
    i += sec.questions;
  }

  // Questions: structure, answer key, language, duplicates, bank status.
  const seenIds = new Map();
  const seenText = new Map();
  qs.forEach((q, index) => {
    // Language subjects are checked in their own language (English section of a Hindi paper).
    for (const code of qualityIssues(q, q.fixedLang ?? paper.language)) {
      errors.push(issue(`Q_${code.toUpperCase()}`, `Q${index + 1}: ${code.replaceAll('_', ' ')}.`, { index }));
    }
    if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correctIndex)) {
      for (const p of checkAnswerConsistency(q)) errors.push(issue('ANSWER_INCONSISTENT', `Q${index + 1}: ${p}.`, { index }));
    }
    if (seenIds.has(q.bankId)) errors.push(issue('DUPLICATE_QUESTION', `Q${index + 1} repeats Q${seenIds.get(q.bankId) + 1}.`, { index }));
    else seenIds.set(q.bankId, index);
    const key = questionKey(q);
    if (seenText.has(key) && seenText.get(key) !== index) errors.push(issue('DUPLICATE_TEXT', `Q${index + 1} has the same text as Q${seenText.get(key) + 1}.`, { index }));
    else seenText.set(key, index);
    const b = bankState.get(q.bankId);
    if (!b) errors.push(issue('QUESTION_MISSING', `Q${index + 1} is no longer in the question bank.`, { index }));
    else if (b.status !== 'approved') errors.push(issue('QUESTION_NOT_APPROVED', `Q${index + 1} is ${b.status} in the question bank.`, { index }));
    else if ((b.reportCount ?? 0) > 0) warnings.push(issue('QUESTION_REPORTED', `Q${index + 1} was reported by ${b.reportCount} student(s).`, { index }));
  });

  // Difficulty mix (whole paper).
  const levels = { easy: 0, medium: 0, hard: 0 };
  for (const q of qs) if (q.difficulty in levels) levels[q.difficulty]++;
  if (qs.length) {
    for (const [level, want] of Object.entries(mix)) {
      const got = levels[level] / qs.length;
      if (Math.abs(got - want) > 0.15) warnings.push(issue('DIFFICULTY_MIX', `${Math.round(got * 100)}% ${level} (target ${Math.round(want * 100)}%).`));
    }
  }
  const ai = qs.filter((q) => q.aiGenerated).length;
  if (ai) warnings.push(issue('AI_GENERATED', `${ai} question(s) were written by AI for this paper. Check their answer keys and explanations.`));

  // Overlap with other live papers of the same exam stage and language, by
  // bank id OR normalised text (the same question stored twice still counts).
  // Versions of THIS paper (same number) share questions by design: they are
  // compared separately below, never reported as a different paper.
  const ids = new Set(qs.map((q) => q.bankId));
  const texts = new Set(qs.map((q) => questionKey(q)));
  const same = (q) => ids.has(q.bankId) || texts.has(questionKey(q));
  for (const other of otherPapers) {
    if (paper.number != null && other.number === paper.number) continue;
    const shared = (other.questions ?? []).filter(same).length;
    if (qs.length && shared / qs.length > MAX_SHARED) warnings.push(issue('OVERLAP', `${shared} questions are also in "${other.title}".`, { paperId: other._id }));
  }
  // A new version that changes nothing is a duplicate of its predecessor.
  if (previous?.questions?.length === qs.length && previous.questions.every((q, i) => q.bankId === qs[i].bankId)) {
    warnings.push(issue('SAME_AS_PREVIOUS_VERSION', `This version has exactly the same questions as "${previous.title}". Replace questions before approving, or keep the earlier version.`, { paperId: previous._id }));
  }

  return {
    passed: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date(),
    stats: { difficulty: levels, aiQuestions: ai, topics: new Set(qs.map((q) => q.topicId)).size },
  };
}

/** Summary without questions (lists, student dashboard). */
export function paperSummary(p) {
  return {
    id: p._id,
    scope: p.scope,
    examId: p.examId,
    examName: p.examName,
    patternId: p.patternId,
    stage: p.stage,
    language: p.language,
    // Languages students can take it in (bilingual papers: both) and what blocks publishing.
    languages: p.languages ?? [p.language],
    translationMissing: p.translationMissing ?? [],
    title: p.title,
    number: p.number,
    version: p.version,
    supersedes: p.supersedes ?? null,
    patternVersion: p.patternVersion,
    status: p.status,
    totalQuestions: p.totalQuestions,
    totalMarks: p.totalMarks,
    durationMinutes: p.durationMinutes,
    sectionalTiming: p.sectionalTiming,
    sections: p.sections,
    validation: p.validation ? { passed: p.validation.passed, errors: p.validation.errors.length, warnings: p.validation.warnings.length } : null,
    origin: p.origin ?? null,
    autoPublished: Boolean(p.autoPublished),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    reviewedAt: p.reviewedAt ?? null,
    publishedAt: p.publishedAt ?? null,
    reviewComment: p.reviewComment ?? null,
  };
}

export class PaperBank {
  /**
   * @param db collections map (connectDb)
   * @param bank QuestionBank
   * @param topUp optional async ({ exam, subject, language, count }) => bankIds[]
   *   (AI top-up of the shared bank; omitted = never call the AI)
   */
  /** @param translator completes paper questions in both languages before publishing (live AI). */
  constructor(db, { bank, topUp = null, translator = null, now = () => new Date(), log = console } = {}) {
    this.translator = translator;
    this.papers = db.mockPapers;
    this.jobs = db.mockPaperJobs;
    this.config = db.mockPaperConfig;
    this.audit = db.adminAudit;
    this.bankCol = db.questionBank;
    this.bank = bank;
    this.topUp = topUp;
    this.now = now;
    this.log = log;
  }

  // ── Config ────────────────────────────────────────────────────────────────

  async globalConfig() {
    const doc = await this.config.findOne({ _id: 'global' });
    return { ...DEFAULT_GLOBAL_CONFIG, ...(doc ?? {}), _id: undefined };
  }

  async scopeConfig(scope) {
    const doc = await this.config.findOne({ _id: scope });
    const { _id, ...rest } = doc ?? {};
    return { ...DEFAULT_SCOPE_CONFIG, ...rest };
  }

  async setScopeConfig(scope, patch, actorId) {
    const before = await this.scopeConfig(scope);
    const next = { ...before, ...patch };
    if (next.minInventory > next.targetInventory) throw new PaperError('BAD_CONFIG', 'The minimum inventory cannot be above the target.');
    const mix = next.difficultyMix;
    if (Math.abs((mix.easy ?? 0) + (mix.medium ?? 0) + (mix.hard ?? 0) - 1) > 0.001) throw new PaperError('BAD_CONFIG', 'Difficulty shares must add up to 100%.');
    await this.config.updateOne({ _id: scope }, { $set: { ...next, updatedAt: this.now(), updatedBy: actorId } }, { upsert: true });
    await this.#audit(actorId, 'paper_config', scope, { from: before, to: next });
    return next;
  }

  async setGlobalConfig(patch, actorId) {
    const before = await this.globalConfig();
    const next = { ...before, ...patch };
    delete next._id;
    await this.config.updateOne({ _id: 'global' }, { $set: { ...next, updatedAt: this.now(), updatedBy: actorId } }, { upsert: true });
    await this.#audit(actorId, 'paper_config_global', 'global', { from: before, to: next });
    return next;
  }

  /** Budget counter document of the current calendar month (UTC). */
  #budgetKey() {
    const n = this.now();
    return `ai:${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  /** AI questions written by paper jobs this calendar month (the budget counter). */
  async aiUsedThisMonth() {
    return (await this.config.findOne({ _id: this.#budgetKey() }))?.used ?? 0;
  }

  /**
   * Atomically reserves up to [want] AI questions from this month's budget
   * (one pipeline update on one document, so parallel jobs on any number of
   * servers can never exceed it). Returns { key, granted }; unused questions
   * are given back with #releaseAi.
   */
  async #reserveAi(want) {
    const key = this.#budgetKey();
    if (want <= 0) return { key, granted: 0 };
    const budget = (await this.globalConfig()).monthlyAiQuestionBudget;
    try {
      await this.config.updateOne({ _id: key }, { $setOnInsert: { used: 0 } }, { upsert: true });
    } catch (err) {
      if (err?.code !== 11000) throw err; // created by a parallel job
    }
    const doc = await this.config.findOneAndUpdate(
      { _id: key },
      [
        { $set: { granted: { $max: [0, { $min: [want, { $subtract: [budget, '$used'] }] }] } } },
        { $set: { used: { $add: ['$used', '$granted'] }, updatedAt: this.now() } },
      ],
      { returnDocument: 'after' },
    );
    return { key, granted: doc?.granted ?? 0 };
  }

  async #releaseAi(key, n) {
    if (n > 0) await this.config.updateOne({ _id: key }, { $inc: { used: -n } });
  }

  /** Every verified pattern × language with its settings and inventory. */
  async scopes() {
    const out = [];
    const counts = new Map(
      (await this.papers.aggregate([{ $group: { _id: { s: '$scope', st: '$status' }, n: { $sum: 1 } } }]).toArray())
        .map((r) => [`${r._id.s}|${r._id.st}`, r.n]),
    );
    const active = new Map((await this.jobs.find({ active: true }).toArray()).map((j) => [j.scope, j]));
    const configs = new Map((await this.config.find({ _id: { $ne: 'global' } }).toArray()).map((c) => [c._id, c]));
    for (const exam of examCatalog.flatMap((c) => c.exams ?? [])) {
      for (const p of mockPatterns(exam)) {
        for (const language of p.languages) {
          const scope = scopeOf(p.id, language);
          const { _id, ...cfg } = configs.get(scope) ?? {};
          const inv = Object.fromEntries(PAPER_STATUSES.map((s) => [s, counts.get(`${scope}|${s}`) ?? 0]));
          out.push({
            scope, examId: exam.id, examName: exam.name, categoryId: exam.categoryId, patternId: p.id, stage: p.stage, language,
            patternAvailable: p.available, unavailableReason: p.unavailableReason,
            config: { ...DEFAULT_SCOPE_CONFIG, ...cfg },
            inventory: inv,
            activeJob: active.has(scope) ? { id: active.get(scope)._id, status: active.get(scope).status } : null,
          });
        }
      }
    }
    return out;
  }

  // ── Generation ────────────────────────────────────────────────────────────

  async #liveIn(scope, exceptId = null) {
    // Bilingual papers: a Hindi student can get an English-scope paper and vice
    // versa, so overlap is checked across both language scopes of the pattern.
    return this.papers.find(
      { scope: { $in: scopesOfPattern(patternOfScope(scope)) }, status: { $in: LIVE }, ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
      { projection: { title: 1, number: 1, version: 1, 'questions.bankId': 1, 'questions.question': 1 } },
    ).toArray();
  }

  async #bankState(bankIds) {
    const rows = await this.bankCol.find({ _id: { $in: bankIds } }, { projection: { status: 1, reportCount: 1 } }).toArray();
    return new Map(rows.map((r) => [r._id, r]));
  }

  async validate(paper) {
    const { exam, pattern } = resolvePattern(paper.patternId);
    const cfg = await this.scopeConfig(paper.scope);
    return validatePaper(paper, {
      pattern,
      subjects: exam ? mockSubjects(exam) : new Map(),
      bankState: await this.#bankState((paper.questions ?? []).map((q) => q.bankId)),
      otherPapers: await this.#liveIn(paper.scope, paper._id),
      previous: paper.supersedes ? await this.papers.findOne({ _id: paper.supersedes }, { projection: { title: 1, 'questions.bankId': 1 } }) : null,
      mix: cfg.difficultyMix,
    });
  }

  /**
   * Picks approved questions section by section:
   *   1. questions in NO other live paper of this exam stage + language;
   *   2. if a section is short and [allowAi]: AI writes new questions into the
   *      shared bank (monthly budget reserved atomically) and 1. runs again;
   *   3. only then questions already in other papers, at most MAX_SHARED of
   *      the whole paper (so no two papers can be near-duplicates).
   * Still short → INSUFFICIENT_QUESTIONS explaining unused vs shared counts.
   */
  async assemble({ exam, pattern, language, mix, allowAi = false, aiCounter = { n: 0 } }) {
    const subjects = mockSubjects(exam);
    const live = await this.#liveIn(scopeOf(pattern.id, language));
    const usedElsewhere = [...new Set(live.flatMap((p) => p.questions.map((q) => q.bankId)))];
    const questions = [];
    const aiIds = new Set();
    const aiStart = aiCounter.n;
    const short = [];
    const shareCap = Math.floor(pattern.totalQuestions * MAX_SHARED);
    let shared = 0;

    for (const sec of pattern.sections) {
      const subject = subjects.get(sec.subjectId);
      const topicIds = subject.topics.map((t) => t.id);
      const topicName = new Map(subject.topics.map((t) => [t.id, t.name]));
      // Unused questions only (other live papers are excluded outright).
      const pickSection = async () => {
        const picked = [];
        const exclude = () => [...usedElsewhere, ...questions.map((q) => q.bankId), ...picked.map((q) => q.bankId)];
        for (const [level, n] of splitByMix(sec.questions, mix)) {
          picked.push(...(await this.bank.pickEligible({ topicIds, difficulty: level, language, count: n, excludeIds: exclude(), examId: exam.id })));
        }
        if (picked.length < sec.questions) {
          picked.push(...(await this.bank.pickEligible({ topicIds, language, count: sec.questions - picked.length, excludeIds: exclude(), examId: exam.id })));
        }
        return picked;
      };
      let picked = await pickSection();
      if (picked.length < sec.questions && allowAi && this.topUp) {
        const missing = sec.questions - picked.length;
        // A little extra: some AI questions fail the quality checks and stay pending.
        const { key, granted } = await this.#reserveAi(missing + Math.ceil(missing * 0.25));
        if (granted > 0) {
          let added = [];
          try {
            added = await this.topUp({ exam, subject, language, count: granted });
          } catch (err) {
            // Questions already stored before the failure stay counted.
            const stored = err?.addedIds?.length ?? 0;
            aiCounter.n += stored;
            await this.#releaseAi(key, granted - stored);
            throw err;
          }
          await this.#releaseAi(key, granted - added.length);
          aiCounter.n += added.length; // counted even if the paper later fails
          for (const id of added) aiIds.add(id);
          picked = await pickSection();
        }
      }
      const unused = picked.length;
      // Last resort: questions already in other papers, within the paper-wide cap.
      if (picked.length < sec.questions && shared < shareCap) {
        const take = Math.min(sec.questions - picked.length, shareCap - shared);
        const reuse = await this.bank.pickEligible({
          topicIds, language, count: take, examId: exam.id,
          excludeIds: [...questions.map((q) => q.bankId), ...picked.map((q) => q.bankId)],
        });
        shared += reuse.length;
        picked.push(...reuse);
      }
      if (picked.length < sec.questions) {
        short.push({ section: sec.name, subjectId: sec.subjectId, needed: sec.questions, unused, sharedAllowed: picked.length - unused });
      }
      questions.push(
        ...picked.slice(0, sec.questions).map(({ id: _id, validation: _v, ...q }) => ({
          ...q,
          topicName: topicName.get(q.topicId) ?? q.topicId,
          subjectId: subject.id,
          subjectName: subject.name,
          section: sec.name,
          marks: sec.marksPerQuestion,
          negative: sec.negativePerQuestion,
          aiGenerated: aiIds.has(q.bankId),
        })),
      );
    }
    const aiUsed = aiCounter.n - aiStart;
    if (short.length) {
      const detail = short
        .map((s) => `${s.section}: needs ${s.needed}, ${s.unused} unused approved${s.sharedAllowed ? ` + ${s.sharedAllowed} shared with other papers` : ''}`)
        .join('; ');
      throw new PaperError(
        'INSUFFICIENT_QUESTIONS',
        `Not enough unique approved questions for a new paper (at most ${Math.round(MAX_SHARED * 100)}% may repeat other papers). ${detail}. Add or approve more questions${allowAi ? '' : ', or allow AI top-up'}.`,
        { sections: short, aiQuestions: aiUsed, maxSharedPercent: Math.round(MAX_SHARED * 100) },
      );
    }
    return {
      questions,
      // Questions the AI wrote during this run (budget) vs. AI questions IN the paper.
      aiQuestions: aiUsed,
      aiInPaper: questions.filter((q) => q.aiGenerated).length,
      sharedQuestions: shared,
    };
  }

  /** Paper numbers run per pattern (both languages): "Mock 3" is one paper in either language. */
  async #nextNumber(scope) {
    const patternId = patternOfScope(scope);
    const key = `seq:pattern:${patternId}`;
    if (!(await this.config.findOne({ _id: key }))) {
      // Continue after the numbers the per-language sequences already used.
      const old = await this.config.find({ _id: { $in: scopesOfPattern(patternId).map((sc) => `seq:${sc}`) } }).toArray();
      await this.config.updateOne({ _id: key }, { $setOnInsert: { n: Math.max(0, ...old.map((o) => o.n ?? 0)) } }, { upsert: true });
    }
    const r = await this.config.findOneAndUpdate({ _id: key }, { $inc: { n: 1 } }, { returnDocument: 'after' });
    return r.n;
  }

  /**
   * Gives every question of [paper] its required languages: missing versions
   * are translated into the shared bank (same checks as any translation),
   * then the paper copy gets both languages (`i18n`). Returns the updated
   * questions and what is still missing ({ index, bankId, section, question, missing[] }).
   */
  async ensureBilingual(paper) {
    const ids = paper.questions.map((q) => q.bankId);
    const load = async () => new Map((await this.bankCol.find({ _id: { $in: ids } }).toArray()).map((d) => [d._id, d]));
    let docs = await load();
    const lacking = (d) => requiredLangs(d).filter((l) => !langBlock(d, l));
    for (const to of LANGS) {
      const want = [...docs.values()].filter((d) => lacking(d).includes(to));
      if (want.length) await this.bank.translateDocs(want, to, null, this.translator ?? this.bank.translator);
    }
    // English Language: a Hindi explanation is welcome but never blocks publishing.
    const enOnly = [...docs.values()].filter((d) => d.fixedLang === 'en' && !langBlock(d, 'hi'));
    if (enOnly.length) await this.bank.translateDocs(enOnly, 'hi', null, this.translator ?? this.bank.translator).catch(() => []);
    docs = await load();
    const missing = [];
    const questions = paper.questions.map((q, index) => {
      const d = docs.get(q.bankId);
      const lack = d ? lacking(d) : [...LANGS];
      if (lack.length) missing.push({ index, bankId: q.bankId, section: q.section ?? null, question: String(q.question ?? '').slice(0, 120), missing: lack });
      if (!d) return q;
      return { ...q, i18n: Object.fromEntries(langsOf(d).map((l) => [l, langBlock(d, l)])), fixedLang: d.fixedLang ?? null };
    });
    return { questions, missing, languages: missing.length ? [paper.language] : [...LANGS] };
  }

  /**
   * Builds, validates and stores ONE paper. Status: failed (errors) or
   * pending_review; auto-published only under every condition in the header.
   */
  async generatePaper({ patternId, language, jobId = null, trigger = 'manual', allowAi = false, aiCounter = { n: 0 }, actorId = 'system' }) {
    const { exam, pattern } = resolvePattern(patternId);
    if (!exam || !pattern) throw new PaperError('NO_PATTERN', 'Unknown exam pattern.');
    if (!pattern.available) throw new PaperError('PATTERN_UNAVAILABLE', `Pattern is not verified for full-length tests (${pattern.unavailableReason}).`);
    if (!pattern.languages.includes(language)) throw new PaperError('LANGUAGE_UNSUPPORTED', `This exam pattern has no ${language} paper.`);
    const scope = scopeOf(pattern.id, language);
    const cfg = await this.scopeConfig(scope);
    const { questions, aiQuestions, aiInPaper, sharedQuestions } = await this.assemble({ exam, pattern, language, mix: cfg.difficultyMix, allowAi, aiCounter });
    const number = await this.#nextNumber(scope);
    const now = this.now();
    const paper = {
      _id: `pap_${crypto.randomUUID()}`,
      scope,
      examId: exam.id,
      examName: exam.name,
      categoryId: exam.categoryId,
      patternId: pattern.id,
      stage: pattern.stage,
      language,
      title: `${exam.name} ${pattern.stage} — Mock ${number}`,
      number,
      version: 1,
      supersedes: null,
      patternVersion: pattern.version,
      durationMinutes: pattern.durationMinutes,
      totalQuestions: pattern.totalQuestions,
      totalMarks: pattern.totalMarks,
      sectionalTiming: pattern.sectionalTiming,
      sections: pattern.sections.map((s) => ({ name: s.name, subjectId: s.subjectId, subjectName: s.subjectName, questions: s.questions, minutes: s.minutes, marksPerQuestion: s.marksPerQuestion, negativePerQuestion: s.negativePerQuestion })),
      source: pattern.source,
      questions,
      // aiQuestions = AI-written questions IN this paper; aiWritten = what the AI wrote during the run (budget).
      origin: { jobId, trigger, aiQuestions: aiInPaper, aiWritten: aiQuestions, bankQuestions: questions.length - aiInPaper, sharedQuestions },
      createdAt: now,
      updatedAt: now,
      history: [{ at: now, by: actorId, action: 'generated' }],
    };
    // Both languages from the start when possible (publishing requires them).
    const bi = await this.ensureBilingual(paper);
    paper.questions = bi.questions;
    paper.languages = bi.languages;
    paper.translationMissing = bi.missing;
    paper.validation = await this.validate(paper);
    paper.status = paper.validation.passed ? 'pending_review' : 'failed';
    await this.papers.insertOne(paper);
    if (paper.status === 'pending_review') await this.#maybeAutoPublish(paper, cfg);
    return this.papers.findOne({ _id: paper._id });
  }

  async #maybeAutoPublish(paper, cfg) {
    const g = await this.globalConfig();
    const clean = paper.validation.passed && paper.validation.warnings.length === 0 && (paper.origin?.aiQuestions ?? 0) === 0;
    // Never auto-published while a question lacks a language.
    if (!cfg.autoPublish || g.autoPublishDisabled || !clean || paper.translationMissing?.length) return;
    const now = this.now();
    const r = await this.papers.updateOne(
      { _id: paper._id, status: 'pending_review' },
      { $set: { status: 'published', bilingual: true, autoPublished: true, reviewedAt: now, reviewedBy: 'auto', publishedAt: now, publishedBy: 'auto', updatedAt: now }, $push: { history: { at: now, by: 'auto', action: 'auto_publish' } } },
    );
    if (r.modifiedCount) await this.#audit('system:auto-publish', 'paper_auto_publish', paper._id, { scope: paper.scope });
  }

  // ── Review / publication ─────────────────────────────────────────────────

  async get(id) {
    return this.papers.findOne({ _id: id });
  }

  async list({ scope = null, examId = null, status = null, page = 1, pageSize = 20 }) {
    const f = {};
    if (scope) f.scope = scope;
    if (examId) f.examId = examId;
    if (status) f.status = status;
    const [total, items] = await Promise.all([
      this.papers.countDocuments(f),
      this.papers.find(f, { projection: { questions: 0, history: 0 } }).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    return { total, page, pageSize, items: items.map(paperSummary) };
  }

  async #transition(id, from, set, action, actorId, note = null) {
    const now = this.now();
    const r = await this.papers.findOneAndUpdate(
      { _id: id, status: { $in: from } },
      { $set: { ...set, updatedAt: now }, $push: { history: { at: now, by: actorId, action, note } } },
      { returnDocument: 'after' },
    );
    if (!r) {
      const p = await this.get(id);
      if (!p) throw new PaperError('NOT_FOUND', 'Paper not found.');
      throw new PaperError('BAD_STATUS', `A ${p.status.replace('_', ' ')} paper cannot be ${action}.`);
    }
    await this.#audit(actorId, `paper_${action}`, id, { note });
    return r;
  }

  /** Re-checks against the live bank; stores the fresh report. */
  async revalidate(id) {
    const p = await this.get(id);
    if (!p) throw new PaperError('NOT_FOUND', 'Paper not found.');
    const validation = await this.validate(p);
    const set = { validation };
    // An editable paper follows its report; approved / published papers keep their status.
    if (EDITABLE.includes(p.status) && p.status !== 'rejected') set.status = validation.passed ? 'pending_review' : 'failed';
    await this.papers.updateOne({ _id: id }, { $set: set });
    return { ...p, ...set };
  }

  /**
   * Warnings never block silently and never pass silently: the reviewer must
   * acknowledge the current warnings (the list they saw) to go ahead.
   */
  #needsAck(p, acknowledged, already = []) {
    const open = p.validation.warnings.filter((w) => !already.includes(w.code));
    if (!open.length) return [];
    const ack = new Set(acknowledged ?? []);
    const missing = open.filter((w) => !ack.has(w.code));
    if (missing.length) {
      throw new PaperError(
        'WARNINGS_NOT_ACKNOWLEDGED',
        `Review these warnings first: ${missing.map((w) => w.message).join(' ')}`,
        { warnings: missing },
      );
    }
    return open.map((w) => w.code);
  }

  async approve(id, actorId, comment = null, { acknowledgeWarnings = [] } = {}) {
    const p = await this.revalidate(id);
    if (!p.validation.passed) throw new PaperError('VALIDATION_FAILED', 'Fix the validation errors before approving.', { errors: p.validation.errors });
    if (p.status !== 'pending_review') throw new PaperError('BAD_STATUS', `A ${p.status.replace('_', ' ')} paper cannot be approved.`);
    const acked = this.#needsAck(p, acknowledgeWarnings);
    return this.#transition(
      id,
      ['pending_review'],
      { status: 'approved', reviewedAt: this.now(), reviewedBy: actorId, reviewComment: comment, acknowledgedWarnings: acked },
      'approved',
      actorId,
      acked.length ? `warnings acknowledged: ${acked.join(', ')}${comment ? ` — ${comment}` : ''}` : comment,
    );
  }

  async reject(id, actorId, comment) {
    return this.#transition(id, ['pending_review', 'approved', 'failed'], { status: 'rejected', reviewedAt: this.now(), reviewedBy: actorId, reviewComment: comment }, 'rejected', actorId, comment);
  }

  async publish(id, actorId, { acknowledgeWarnings = [] } = {}) {
    const p = await this.revalidate(id);
    if (!['approved', 'unpublished'].includes(p.status)) throw new PaperError('BAD_STATUS', 'Only an approved paper can be published.');
    if (!p.validation.passed) throw new PaperError('VALIDATION_FAILED', 'This paper no longer passes validation (e.g. a question was rejected). Create a new version.', { errors: p.validation.errors });
    // Students must never get two versions of the same paper at once (numbers
    // are per pattern; older per-language papers are matched by scope).
    const sibling = await this.papers.findOne(
      { $or: [{ scope: p.scope }, { patternId: p.patternId, bilingual: true }], number: p.number, status: 'published', _id: { $ne: p._id } },
      { projection: { title: 1, version: 1 } },
    );
    if (sibling) {
      throw new PaperError('VERSION_ALREADY_PUBLISHED', `"${sibling.title}" (v${sibling.version}) is already published. Unpublish it first, then publish this version.`, { paperId: sibling._id });
    }
    // Warnings that appeared AFTER approval (e.g. a new overlapping paper) need a fresh look.
    const acked = this.#needsAck(p, acknowledgeWarnings, p.acknowledgedWarnings ?? []);
    // Both languages, same questions: translate what is missing, else block.
    const bi = await this.ensureBilingual(p);
    if (bi.missing.length) {
      await this.papers.updateOne({ _id: p._id }, { $set: { questions: bi.questions, translationMissing: bi.missing, updatedAt: this.now() } });
      throw new PaperError(
        'TRANSLATION_MISSING',
        `${bi.missing.length} question(s) are not available in both languages yet. Translate or replace them, then publish.`,
        { questions: bi.missing },
      );
    }
    return this.#transition(
      id,
      ['approved', 'unpublished'],
      { status: 'published', publishedAt: this.now(), publishedBy: actorId, questions: bi.questions, languages: bi.languages, bilingual: true, translationMissing: [], ...(acked.length ? { acknowledgedWarnings: [...new Set([...(p.acknowledgedWarnings ?? []), ...acked])] } : {}) },
      'published',
      actorId,
      acked.length ? `new warnings acknowledged: ${acked.join(', ')}` : null,
    );
  }

  /** Students can no longer START it; attempts in progress keep their own copy. */
  async unpublish(id, actorId, comment = null) {
    return this.#transition(id, ['published'], { status: 'unpublished', unpublishedAt: this.now() }, 'unpublished', actorId, comment);
  }

  /**
   * Swaps question [index] of an editable paper for another approved question
   * of the same section ([bankId], or one picked automatically). Never on an
   * approved / published paper — those need a new version.
   */
  async replaceQuestion(id, index, { bankId = null, actorId }) {
    const p = await this.get(id);
    if (!p) throw new PaperError('NOT_FOUND', 'Paper not found.');
    if (!EDITABLE.includes(p.status)) throw new PaperError('PAPER_IMMUTABLE', 'Approved and published papers cannot change. Create a new version.');
    const old = p.questions[index];
    if (!old) throw new PaperError('BAD_INDEX', 'No such question.');
    const { exam } = resolvePattern(p.patternId);
    const subject = mockSubjects(exam).get(old.subjectId);
    const topicIds = subject.topics.map((t) => t.id);
    const inPaper = p.questions.map((q) => q.bankId);
    let next;
    if (bankId) {
      const d = await this.bankCol.findOne({ _id: bankId, status: 'approved', $and: [hasLang(p.language)], topicId: { $in: topicIds }, examIds: p.examId });
      if (!d) throw new PaperError('BAD_REPLACEMENT', 'That question is not an approved question of this section and language.');
      if (inPaper.includes(bankId)) throw new PaperError('BAD_REPLACEMENT', 'That question is already in the paper.');
      const { id: _i, validation: _v, ...q } = fromBankDoc(d, p.language);
      next = q;
    } else {
      const live = await this.#liveIn(p.scope, p._id);
      const usedElsewhere = live.flatMap((x) => x.questions.map((q) => q.bankId));
      [next] = await this.bank.pickEligible({ topicIds, difficulty: old.difficulty, language: p.language, count: 1, excludeIds: inPaper, seenIds: usedElsewhere, examId: p.examId });
      if (!next) [next] = await this.bank.pickEligible({ topicIds, language: p.language, count: 1, excludeIds: inPaper, seenIds: usedElsewhere, examId: p.examId });
      if (!next) throw new PaperError('NO_REPLACEMENT', 'No other approved question is available for this section.');
      const { id: _i, validation: _v, ...rest } = next;
      next = rest;
    }
    const replacement = {
      ...next,
      topicName: subject.topics.find((t) => t.id === next.topicId)?.name ?? next.topicId,
      subjectId: old.subjectId,
      subjectName: old.subjectName,
      section: old.section,
      marks: old.marks,
      negative: old.negative,
      aiGenerated: false,
    };
    const now = this.now();
    const r = await this.papers.findOneAndUpdate(
      { _id: id, status: { $in: EDITABLE }, [`questions.${index}.bankId`]: old.bankId },
      { $set: { [`questions.${index}`]: replacement, updatedAt: now }, $push: { history: { at: now, by: actorId, action: 'replace_question', note: `Q${index + 1}: ${old.bankId} → ${replacement.bankId}` } } },
      { returnDocument: 'after' },
    );
    if (!r) throw new PaperError('CONFLICT', 'The paper changed meanwhile. Reload and try again.');
    await this.#audit(actorId, 'paper_replace_question', id, { index, from: old.bankId, to: replacement.bankId });
    return this.revalidate(id);
  }

  /** Editable copy of any paper (version + 1). The original never changes. */
  async newVersion(id, actorId) {
    const p = await this.get(id);
    if (!p) throw new PaperError('NOT_FOUND', 'Paper not found.');
    const { pattern } = resolvePattern(p.patternId);
    const now = this.now();
    const latest = await this.papers.find({ scope: p.scope, number: p.number }).sort({ version: -1 }).limit(1).next();
    const copy = {
      ...p,
      _id: `pap_${crypto.randomUUID()}`,
      version: (latest?.version ?? p.version) + 1,
      supersedes: p._id,
      // Marking / timing follow the CURRENT pattern; questions keep their snapshot.
      patternVersion: pattern?.version ?? p.patternVersion,
      durationMinutes: pattern?.durationMinutes ?? p.durationMinutes,
      totalMarks: pattern?.totalMarks ?? p.totalMarks,
      title: p.title.replace(/ \(v\d+\)$/, '') + ` (v${(latest?.version ?? p.version) + 1})`,
      createdAt: now,
      updatedAt: now,
      reviewedAt: null, reviewedBy: null, reviewComment: null, publishedAt: null, publishedBy: null, autoPublished: false, acknowledgedWarnings: [], unpublishedAt: null,
      history: [{ at: now, by: actorId, action: 'new_version', note: `from ${p._id}` }],
      origin: { ...p.origin, trigger: 'new_version' },
    };
    copy.validation = await this.validate(copy);
    copy.status = copy.validation.passed ? 'pending_review' : 'failed';
    await this.papers.insertOne(copy);
    await this.#audit(actorId, 'paper_new_version', copy._id, { from: p._id });
    return copy;
  }

  // ── Jobs (durable queue in MongoDB) ──────────────────────────────────────

  /** One active job per scope (unique partial index); a second request returns the first. */
  async enqueue({ patternId, language, count, trigger = 'manual', actorId = 'system', retryOf = null }) {
    const { pattern } = resolvePattern(patternId);
    if (!pattern) throw new PaperError('NO_PATTERN', 'Unknown exam pattern.');
    if (!pattern.available) throw new PaperError('PATTERN_UNAVAILABLE', `Pattern is not verified for full-length tests (${pattern.unavailableReason}).`);
    const scope = scopeOf(pattern.id, language);
    const job = {
      _id: `job_${crypto.randomUUID()}`,
      scope, patternId: pattern.id, language, requested: count, trigger, requestedBy: actorId, retryOf,
      status: 'queued', active: true, attempts: 0, runAfter: this.now(),
      produced: [], failedPapers: 0, aiQuestions: 0, error: null, log: [],
      createdAt: this.now(),
    };
    try {
      await this.jobs.insertOne(job);
      return { job, created: true };
    } catch (err) {
      if (err?.code !== 11000) throw err;
      return { job: await this.jobs.findOne({ scope, active: true }), created: false };
    }
  }

  async #claim() {
    const now = this.now();
    return this.jobs.findOneAndUpdate(
      { active: true, $or: [{ status: 'queued', runAfter: { $lte: now } }, { status: 'running', lockedUntil: { $lt: now } }] },
      { $set: { status: 'running', startedAt: now, lockedUntil: new Date(now.getTime() + LOCK_MS) }, $inc: { attempts: 1 } },
      { sort: { createdAt: 1 }, returnDocument: 'after' },
    );
  }

  /** Runs queued jobs until none is left (or [max]). Safe on several servers. */
  async runJobs({ max = 5 } = {}) {
    let ran = 0;
    while (ran < max) {
      const job = await this.#claim();
      if (!job) break;
      ran++;
      await this.#run(job);
    }
    return ran;
  }

  async #run(job) {
    const g = await this.globalConfig();
    const cfg = await this.scopeConfig(job.scope);
    const note = (msg) => ({ at: this.now(), msg });
    const done = job.produced.length;
    // AI questions of the paper being built (recorded even when it fails).
    let counter = { n: 0 };
    try {
      for (let i = done; i < job.requested; i++) {
        counter = { n: 0 };
        const paper = await this.generatePaper({ patternId: job.patternId, language: job.language, jobId: job._id, trigger: job.trigger, allowAi: cfg.allowAiTopUp, aiCounter: counter, actorId: job.requestedBy });
        await this.jobs.updateOne(
          { _id: job._id },
          {
            $push: { produced: paper._id, log: note(`${paper.title}: ${paper.status}`) },
            $inc: { aiQuestions: counter.n, failedPapers: paper.status === 'failed' ? 1 : 0 },
            $set: { lockedUntil: new Date(this.now().getTime() + LOCK_MS) },
          },
        );
        counter = { n: 0 };
      }
      await this.jobs.updateOne({ _id: job._id }, { $set: { status: 'succeeded', active: false, finishedAt: this.now(), lockedUntil: null } });
    } catch (err) {
      const permanent = err instanceof PaperError || err?.retryable === false;
      const retry = !permanent && job.attempts < g.maxJobAttempts;
      const error = { code: err?.code ?? 'GENERATION_ERROR', message: String(err?.message ?? err).slice(0, 500), details: err?.details ?? null };
      this.log.warn?.(`[paper-job] ${job._id} ${job.scope}: ${error.code} ${error.message}${retry ? ' (will retry)' : ''}`);
      await this.jobs.updateOne(
        { _id: job._id },
        {
          $set: retry
            ? { status: 'queued', runAfter: new Date(this.now().getTime() + RETRY_DELAY_MS), error, lockedUntil: null }
            : { status: 'failed', active: false, error, finishedAt: this.now(), lockedUntil: null },
          $inc: { aiQuestions: counter.n },
          $push: { log: note(`${error.code}: ${error.message}`) },
        },
      );
    }
    return this.jobs.findOne({ _id: job._id });
  }

  async listJobs({ status = null, page = 1, pageSize = 20 }) {
    const f = status ? { status } : {};
    const [total, items] = await Promise.all([
      this.jobs.countDocuments(f),
      this.jobs.find(f).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    ]);
    return { total, page, pageSize, items: items.map(({ _id, ...j }) => ({ id: _id, ...j })) };
  }

  /** New job for a failed one's scope (same count). */
  async retryJob(id, actorId) {
    const j = await this.jobs.findOne({ _id: id });
    if (!j) throw new PaperError('NOT_FOUND', 'Job not found.');
    if (j.status !== 'failed') throw new PaperError('BAD_STATUS', 'Only a failed job can be retried.');
    const left = Math.max(1, j.requested - (j.produced?.length ?? 0));
    const r = await this.enqueue({ patternId: j.patternId, language: j.language, count: left, trigger: 'retry', actorId, retryOf: j._id });
    await this.#audit(actorId, 'paper_job_retry', id, { newJob: r.job._id });
    return r;
  }

  // ── Replenishment ─────────────────────────────────────────────────────────

  /**
   * For every enabled scope below its minimum published inventory, queues ONE
   * job for (target − published − papers already awaiting review), capped at
   * the batch size. Drafts and failed papers never count as inventory.
   */
  async replenish() {
    const queued = [];
    const cfgs = await this.config.find({ _id: { $not: /^(global|seq:|ai:)/ }, replenishEnabled: true }).toArray();
    for (const c of cfgs) {
      const scope = c._id;
      const cfg = { ...DEFAULT_SCOPE_CONFIG, ...c };
      const [patternId, language] = [scope.slice(0, scope.lastIndexOf(':')), scope.slice(scope.lastIndexOf(':') + 1)];
      const { pattern } = resolvePattern(patternId);
      if (!pattern?.available) continue;
      const [published, inReview, active] = await Promise.all([
        this.papers.countDocuments({ scope, status: 'published' }),
        this.papers.countDocuments({ scope, status: { $in: IN_REVIEW } }),
        this.jobs.countDocuments({ scope, active: true }),
      ]);
      if (published >= cfg.minInventory || active) continue;
      const need = Math.min(cfg.batchSize, cfg.targetInventory - published - inReview);
      if (need <= 0) continue;
      const { job, created } = await this.enqueue({ patternId, language, count: need, trigger: 'replenish' });
      if (created) queued.push(job._id);
    }
    return queued;
  }

  // ── Statistics ────────────────────────────────────────────────────────────

  async stats(sessions, results) {
    const byStatus = Object.fromEntries((await this.papers.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]).toArray()).map((r) => [r._id, r.n]));
    const jobs = Object.fromEntries((await this.jobs.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]).toArray()).map((r) => [r._id, r.n]));
    const attempts = await sessions.aggregate([
      { $match: { 'mock.paperId': { $type: 'string' } } },
      { $lookup: { from: results.collectionName, localField: '_id', foreignField: 'sessionId', as: 'r', pipeline: [{ $project: { score: 1, maxScore: 1 } }] } },
      { $group: {
        _id: '$mock.paperId',
        attempts: { $sum: 1 },
        completed: { $sum: { $cond: [{ $gt: [{ $size: '$r' }, 0] }, 1, 0] } },
        avgPct: { $avg: { $let: { vars: { x: { $first: '$r' } }, in: { $cond: [{ $gt: ['$$x.maxScore', 0] }, { $divide: ['$$x.score', '$$x.maxScore'] }, null] } } } },
      } },
      { $sort: { attempts: -1 } },
      { $limit: 50 },
    ]).toArray();
    const titles = new Map((await this.papers.find({ _id: { $in: attempts.map((a) => a._id) } }, { projection: { title: 1, status: 1 } }).toArray()).map((p) => [p._id, p]));
    return {
      papers: Object.fromEntries(PAPER_STATUSES.map((s) => [s, byStatus[s] ?? 0])),
      jobs: { queued: jobs.queued ?? 0, running: jobs.running ?? 0, succeeded: jobs.succeeded ?? 0, failed: jobs.failed ?? 0 },
      aiQuestionsThisMonth: await this.aiUsedThisMonth(),
      aiBudget: (await this.globalConfig()).monthlyAiQuestionBudget,
      topPapers: attempts.map((a) => ({
        paperId: a._id, title: titles.get(a._id)?.title ?? a._id, status: titles.get(a._id)?.status ?? null,
        attempts: a.attempts, completed: a.completed, averagePercent: a.avgPct == null ? null : Math.round(a.avgPct * 1000) / 10,
      })),
    };
  }

  // ── Students ──────────────────────────────────────────────────────────────

  /** Published papers of a pattern + language (no questions). */
  async published(patternId, language) {
    return this.papers
      // Bilingual papers serve both languages; older single-language papers only their own.
      .find({ patternId, status: 'published', $or: [{ scope: scopeOf(patternId, language) }, { languages: language }] }, { projection: { questions: 0, history: 0, validation: 0 } })
      .sort({ number: 1, version: -1 })
      .toArray();
  }

  async #audit(actorId, action, targetId, extra = {}) {
    await this.audit?.insertOne({ _id: crypto.randomUUID(), at: this.now(), actorId, action, targetId, ...extra });
  }
}

/**
 * AI top-up for paper generation: writes questions for one subject into the
 * SHARED bank through the normal path (bank.add → quality checks; only
 * validated questions are approved, the rest wait for moderation). Returns
 * the stored bank ids. Preview / sample generators never feed papers.
 */
export function createPaperTopUp({ questionGenerator, bank, pools = null, examsOf, schemeOf = () => null, maxPerCall = 40, mix = DEFAULT_MIX }) {
  return async ({ exam, subject, language, count }) => {
    const ids = [];
    const topics = subject.topics;
    const scheme = schemeOf(exam.id);
    // Every difficulty at once (the generator splits each into parallel
    // batches); each level's questions are stored as soon as they arrive.
    const level = async ([difficulty, n]) => {
      for (let left = n; left > 0; left -= maxPerCall) {
        const generated = await questionGenerator.generate({
          exam: scheme ? { ...exam, scheme } : exam,
          stage: null,
          topics,
          difficulty,
          count: Math.min(left, maxPerCall),
          language,
        });
        if (generated.isPreview || !generated.questions?.length) return;
        const stored = await bank.add(generated.questions, {
          examId: exam.id, language, model: generated.model ?? null, pools, examsOf, subjectOf: () => subject.id,
        });
        ids.push(...stored.map((q) => q.bankId));
      }
    };
    try {
      const results = await Promise.allSettled(splitByMix(count, mix).filter(([, n]) => n > 0).map(level));
      const failed = results.find((r) => r.status === 'rejected');
      if (failed) throw failed.reason;
    } catch (err) {
      // Questions stored before the failure still count against the budget.
      throw Object.assign(err instanceof Error ? err : new Error(String(err)), { addedIds: ids });
    }
    return ids;
  };
}
