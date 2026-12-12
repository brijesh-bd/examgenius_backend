// Home "Recent activity": the student's latest notes, practice sets, mock
// tests and Quick Revision chapters, newest first, one entry per topic / test.
//
// Read from where each activity is already stored:
//   practice + mock → `sessions` (+ `results` when submitted)
//   notes           → `study_notes` (createdAt, and lastOpenedAt on every open)
//                     + `notes_read` (published notes marked read: readAt)
//   revision        → `revision_progress` (viewedAt / revisedAt)
// Nothing here writes; the stores record the small extra fields
// (practice `progress`, note `lastOpenedAt`) on their own routes.

export const RECENT_LIMIT = 4;
/** Rows read per source: enough to survive de-duplication. */
const SCAN = 25;

const time = (...ds) => Math.max(0, ...ds.filter(Boolean).map((d) => new Date(d).getTime()));
const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''));
  const s = p.toString();
  return s ? `?${s}` : '';
};
const enc = encodeURIComponent;
const round2 = (n) => Math.round(n * 100) / 100;

/** Practice target (topic or syllabus node) of a session; older sessions: the first topic. */
function practiceTarget(s) {
  if (s.target?.id) return s.target;
  const id = s.topicIds?.[0];
  return id ? { scope: 'topic', id, subjectId: s.subjectIds?.[0] ?? null } : null;
}

function fromPractice(s, result) {
  const target = practiceTarget(s);
  if (!target) return null;
  const total = s.questions?.length ?? s.requestedCount ?? 0;
  const link = (extra = {}) =>
    `/practice/${enc(s.examId)}/${enc(target.id)}${qs({ scope: target.scope === 'node' ? 'node' : null, subject: target.subjectId, ...extra })}`;
  const base = {
    key: `practice:${s.examId}:${target.id}`,
    type: 'practice',
    examId: s.examId,
    examName: s.examName,
    subjectName: s.subjects?.[0] ?? null,
    title: target.name ?? s.topics?.[0] ?? null,
    titleHi: target.nameHi ?? null,
  };
  if (result) {
    return {
      ...base,
      status: { state: 'done', kind: 'scored', correct: result.correct ?? 0, total: result.total ?? total },
      at: new Date(result.completedAt),
      link: link(),
    };
  }
  const answered = Object.keys(s.progress?.answers ?? {}).length;
  return {
    ...base,
    status: { state: 'in_progress', kind: 'stopped', answered, total },
    at: new Date(time(s.createdAt, s.progress?.savedAt)),
    link: link({ resume: s._id }),
  };
}

function fromMock(s, result) {
  const kind = s.mock.kind;
  const base = {
    key: `mock:${s.mock.paperId ?? s._id}`,
    type: 'mock',
    examId: s.examId,
    examName: s.examName,
    subjectName: kind === 'full' ? null : (s.subjects?.[0] ?? null),
    // Full tests have no single topic: the app names them by kind.
    title: kind === 'chapter' ? (s.topics?.[0] ?? null) : kind === 'subject' ? (s.subjects?.[0] ?? null) : null,
    titleHi: null,
    mockKind: kind,
  };
  if (result) {
    return {
      ...base,
      status: { state: 'done', kind: 'scored', score: round2(result.score ?? 0), maxScore: round2(result.maxScore ?? s.mock.totalMarks ?? 0) },
      at: new Date(result.completedAt),
      link: `/mock-tests/result/${enc(result._id)}`,
    };
  }
  const answered = Object.values(s.progress?.answers ?? {}).filter((v) => v !== null && v !== undefined).length;
  return {
    ...base,
    status: { state: 'in_progress', kind: 'stopped', answered, total: s.questions?.length ?? 0 },
    at: new Date(time(s.createdAt, s.progress?.savedAt)),
    // The exam page restores the saved answers and the server clock.
    link: `/mock-tests/exam/${enc(s._id)}`,
  };
}

function fromNote(n) {
  return {
    key: `notes:${n.examId}:${n.topicId}`,
    type: 'notes',
    examId: n.examId,
    examName: n.examName,
    subjectName: n.subjectName ?? null,
    title: n.unitName ?? n.topicName ?? null,
    titleHi: null,
    status: { state: 'done', kind: 'read' },
    at: new Date(time(n.createdAt, n.lastOpenedAt)),
    link: `/notes/view/${enc(n._id)}`,
  };
}

function fromNotesRead(r) {
  // Concept-tree nodes open with ?scope=node (flat topics need none).
  const scope = r.scope === 'topic' ? null : 'node';
  return {
    key: `notesRead:${r.examId}:${r.nodeId}`,
    type: 'notes',
    examId: r.examId,
    examName: r.examName ?? r.examId,
    subjectName: r.subjectName ?? null,
    title: r.titleEn ?? r.nodeId,
    titleHi: r.titleHi ?? null,
    status: { state: 'done', kind: 'read' },
    at: new Date(r.readAt),
    link: `/notes/${enc(r.examId)}/${enc(r.nodeId)}${qs({ scope, subject: r.subjectId })}`,
  };
}

function fromRevision(r) {
  return {
    key: `revision:${r.examId}:${r.itemId}`,
    type: 'revision',
    examId: r.examId,
    examName: r.examName,
    subjectName: r.subjectName ?? null,
    title: r.chapter ?? null,
    titleHi: null,
    status: { state: 'done', kind: r.revised ? 'revised' : 'read' },
    at: new Date(time(r.viewedAt, r.revisedAt)),
    link: `/revision/${enc(r.examId)}/${enc(r.itemId)}`,
  };
}

/**
 * Latest [limit] activities of [userId], newest first; the newest one per
 * topic / test only. Each source is optional (a missing collection = none).
 */
export async function recentActivity({ sessions, results, studyNotes, revisionProgress, notesRead }, userId, limit = RECENT_LIMIT) {
  const [rows, notes, revisions, reads] = await Promise.all([
    sessions
      ? sessions
          // Learn-mode sessions have their own screens; previews are never saved work.
          .find({ userId, learn: { $exists: false }, isPreview: { $ne: true } }, { projection: { 'questions.question': 0, 'questions.options': 0, 'questions.i18n': 0, 'questions.explanation': 0, 'questions.steps': 0 } })
          .sort({ createdAt: -1 })
          .limit(SCAN)
          .toArray()
      : [],
    studyNotes
      ? Promise.all([
          studyNotes.find({ userId }, { projection: { generatedContent: 0, sections: 0 } }).sort({ createdAt: -1 }).limit(SCAN).toArray(),
          studyNotes.find({ userId, lastOpenedAt: { $type: 'date' } }, { projection: { generatedContent: 0, sections: 0 } }).sort({ lastOpenedAt: -1 }).limit(SCAN).toArray(),
        ]).then(([a, b]) => [...a, ...b])
      : [],
    revisionProgress ? revisionProgress.find({ userId }).sort({ viewedAt: -1 }).limit(SCAN).toArray() : [],
    notesRead ? notesRead.find({ userId }).sort({ readAt: -1 }).limit(SCAN).toArray() : [],
  ]);

  const done = rows.length && results
    ? new Map((await results.find({ userId, sessionId: { $in: rows.map((s) => s._id) } }, { projection: { topicStats: 0, subjectStats: 0, reviews: 0 } }).toArray()).map((r) => [r.sessionId, r]))
    : new Map();

  const items = [
    ...rows.filter((s) => s.questions?.length).map((s) => (s.mock ? fromMock(s, done.get(s._id)) : fromPractice(s, done.get(s._id)))),
    ...notes.map(fromNote),
    ...revisions.map(fromRevision),
    ...reads.map(fromNotesRead),
  ].filter(Boolean);

  items.sort((a, b) => b.at - a.at);
  const seen = new Set();
  const out = [];
  for (const it of items) {
    if (seen.has(it.key)) continue;
    seen.add(it.key);
    out.push({ ...it, at: it.at.toISOString() });
    if (out.length === limit) break;
  }
  return out;
}

/**
 * Exam page → per-topic status of ONE subject, for this student, in one call.
 * Same records as recentActivity (notes, revision progress, practice / mock
 * sessions + results). [ids]: every syllabus id of the subject (tree nodes and
 * flat chapter topics). Returns { [id]: { notes?, revision?, practice?, mock? } }:
 *   notes    { read: true, at }                    — a saved note exists, or the published notes were marked read
 *   revision { viewed: true, revised, at }         — Quick Revision opened (chapter ids)
 *   practice { attempts, bestCorrect, bestTotal, at } — submitted sets (target = id)
 *   mock     { attempts, lastScore, lastMax, bestScore, bestMax, at } — chapter tests (chapter ids)
 */
export async function topicStatus({ sessions, results, studyNotes, revisionProgress, notesRead }, userId, examId, ids) {
  const out = {};
  const put = (id, k, v) => { (out[id] ??= {})[k] = v; };
  if (!ids.length) return out;

  const [notes, revisions, sets, reads] = await Promise.all([
    studyNotes
      ? studyNotes.aggregate([
          { $match: { userId, examId, topicId: { $in: ids } } },
          { $group: { _id: '$topicId', created: { $max: '$createdAt' }, opened: { $max: '$lastOpenedAt' } } },
        ]).toArray()
      : [],
    revisionProgress ? revisionProgress.find({ userId, examId, itemId: { $in: ids } }, { projection: { itemId: 1, revised: 1, viewedAt: 1 } }).toArray() : [],
    sessions
      ? sessions
          .find(
            {
              userId, examId, learn: { $exists: false }, isPreview: { $ne: true },
              $or: [{ 'target.id': { $in: ids } }, { 'mock.kind': 'chapter', topicIds: { $in: ids } }, { mock: null, target: { $exists: false }, topicIds: { $size: 1, $in: ids } }],
            },
            { projection: { _id: 1, target: 1, topicIds: 1, mock: 1, createdAt: 1 } },
          )
          .toArray()
      : [],
    notesRead ? notesRead.find({ userId, examId, nodeId: { $in: ids } }, { projection: { nodeId: 1, readAt: 1 } }).toArray() : [],
  ]);

  for (const n of notes) put(n._id, 'notes', { read: true, at: new Date(time(n.created, n.opened)).toISOString() });
  // Published notes marked read (scrolled to the end, Next, or "Mark as read").
  for (const r of reads) {
    const prev = out[r.nodeId]?.notes;
    const at = new Date(r.readAt).toISOString();
    if (!prev || prev.at < at) put(r.nodeId, 'notes', { read: true, at });
  }
  for (const r of revisions) {
    const prev = out[r.itemId]?.revision;
    if (!prev || prev.at < r.viewedAt.toISOString()) put(r.itemId, 'revision', { viewed: true, revised: Boolean(r.revised) || Boolean(prev?.revised), at: new Date(r.viewedAt).toISOString() });
  }

  const done = sets.length && results
    ? await results.find({ userId, sessionId: { $in: sets.map((s) => s._id) } }, { projection: { sessionId: 1, correct: 1, total: 1, score: 1, maxScore: 1, completedAt: 1 } }).toArray()
    : [];
  const bySession = new Map(sets.map((s) => [s._id, s]));
  done.sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
  for (const r of done) {
    const s = bySession.get(r.sessionId);
    const at = new Date(r.completedAt).toISOString();
    if (s.mock) {
      // A multi-chapter test counts for each of its chapters.
      for (const id of s.topicIds ?? []) {
        if (!ids.includes(id)) continue;
        const m = out[id]?.mock;
        const lastScore = round2(r.score ?? 0);
        const lastMax = round2(r.maxScore ?? 0);
        // Tests may differ in size: the best is the highest share of the marks.
        const better = !m || lastScore / (lastMax || 1) > m.bestScore / (m.bestMax || 1);
        put(id, 'mock', {
          attempts: (m?.attempts ?? 0) + 1, lastScore, lastMax,
          bestScore: better ? lastScore : m.bestScore, bestMax: better ? lastMax : m.bestMax, at,
        });
      }
    } else {
      const id = s.target?.id ?? s.topicIds[0];
      const p = out[id]?.practice;
      const better = !p || r.correct / (r.total || 1) > p.bestCorrect / (p.bestTotal || 1);
      put(id, 'practice', {
        attempts: (p?.attempts ?? 0) + 1,
        bestCorrect: better ? r.correct : p.bestCorrect,
        bestTotal: better ? r.total : p.bestTotal,
        at,
      });
    }
  }
  return out;
}
