// Tests: POST /questions/generate is bank-only (no AI). Tests that need a
// practice session first put questions for the request's scope into the shared
// bank — as the admin content generator would — using the test's generator.
import { findExam, getSyllabus, topicIndex } from '../../src/services/examService.js';
import { QuestionBank } from '../../src/services/questionBank.js';
import { examsForTopic } from '../../src/services/bankPools.js';
import { syllabusFor, syllabusOfNode } from '../../src/data/syllabusTrees/index.js';
import { SampleQuestionGenerator } from '../../src/services/questionGenerator.js';

/** Topics (+ concept node ids) and level of a generate request body. */
function scopeOf(body) {
  const exam = findExam(body.examId);
  if (!exam) return null;
  const index = topicIndex(exam.id);
  const subjectName = (id) => getSyllabus(exam.id)?.subjects.find((s) => s.id === id)?.name ?? id;
  if (body.selectedNodeIds?.length && body.mode !== 'quick') {
    const subject = body.subjectId ?? syllabusOfNode(body.selectedNodeIds[0], exam.id)?.subjectId;
    const tree = subject ? syllabusFor(exam.id, subject) : null;
    if (!tree) return null;
    const r = tree.resolve(exam.id, body.selectedNodeIds);
    if (r.invalid.length) return null;
    const topics = [];
    for (const [chapterId, conceptIds] of r.byChapter) {
      const pt = tree.practiceTopic(exam.id, chapterId);
      topics.push({ id: pt.id, name: tree.getNode(chapterId).titleEn, subjectId: tree.subjectId, subjectName: subjectName(tree.subjectId), nodeIds: conceptIds });
    }
    return { exam, topics, difficulty: tree.difficulty(exam.id) };
  }
  const ids = body.mode === 'quick' ? [...index.keys()].slice(0, 6) : body.topicIds ?? [];
  const topics = ids.map((id) => index.get(id) && { id, name: index.get(id).topic.name, subjectId: index.get(id).subject.id, subjectName: index.get(id).subject.name, nodeIds: [] }).filter(Boolean);
  return { exam, topics, difficulty: body.difficulty ?? 'medium' };
}

/**
 * Stores [body.count] questions per level for the request's scope (status as
 * the bank decides: approved / pending — never content_generator drafts).
 * `generator` defaults to the bundled sample questions.
 */
export async function seedForRequest(db, body, generator = new SampleQuestionGenerator()) {
  const scope = scopeOf(body ?? {});
  if (!scope?.topics.length) return 0;
  const bank = new QuestionBank(db.questionBank, db.sessions);
  const language = body.lang ?? body.language ?? 'en';
  const levels = scope.difficulty === 'mixed' ? ['easy', 'medium', 'hard'] : [scope.difficulty];
  let n = 0;
  for (const difficulty of levels) {
    let r;
    try {
      r = await generator.generate({ exam: scope.exam, topics: scope.topics.map(({ nodeIds: _n, ...t }) => t), difficulty, count: body.count ?? 10, language });
    } catch {
      r = await new SampleQuestionGenerator().generate({ exam: scope.exam, topics: scope.topics.map(({ nodeIds: _n, ...t }) => t), difficulty, count: body.count ?? 10, language });
    }
    const qs = r.questions.map((q, i) => {
      const t = scope.topics.find((x) => x.id === q.topicId) ?? scope.topics[0];
      // Unique text per seeded copy (the bank skips near-duplicates of stored questions).
      return { ...q, question: `${q.question} (Q${Math.floor(Math.random() * 1e9)})`, topicId: t.id, difficulty, nodeId: t.nodeIds.length ? t.nodeIds[i % t.nodeIds.length] : q.nodeId ?? null, validation: { status: 'passed' } };
    });
    const stored = await bank.add(qs, {
      examId: scope.exam.id, language, model: r.model ?? 'seed', stage: body.stage ?? null,
      examsOf: examsForTopic, subjectOf: (id) => topicIndex(scope.exam.id).get(id)?.subject.id ?? null,
    });
    n += stored.length;
  }
  return n;
}
