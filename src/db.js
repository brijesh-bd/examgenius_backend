import { MongoClient } from 'mongodb';

/**
 * MongoDB may still be starting (e.g. Windows service right after boot), so keep
 * trying for ~30s instead of exiting on the first refused connection.
 */
async function connectWithRetry(uri, { attempts = 6, delayMs = 5000 } = {}) {
  for (let i = 1; ; i++) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    try {
      await client.connect();
      return client;
    } catch (err) {
      await client.close().catch(() => {});
      if (i >= attempts) throw err;
      console.warn(`MongoDB not reachable (attempt ${i}/${attempts}): ${err.message}. Retrying in ${delayMs / 1000}s...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

/**
 * Connects to MongoDB and prepares the collections + indexes used by the API.
 *
 * Collections:
 *   users     – accounts (password stored as bcrypt hash only)
 *   sessions  – generated tests, INCLUDING the answer key (never sent to the app
 *               before submission)
 *   results   – scored attempts (one per session)
 *   saved     – practice sets a student saved (one per result per student)
 *   questionBank – validated AI questions reused across students (cost saver)
 *   usage     – per-student daily counters (_id = "<userId>:<YYYY-MM-DD IST>")
 */
export async function connectDb({ uri, db: dbName }) {
  const client = await connectWithRetry(uri);
  const db = client.db(dbName);

  const collections = {
    users: db.collection('users'),
    sessions: db.collection('sessions'),
    results: db.collection('results'),
    saved: db.collection('saved'),
    questionBank: db.collection('questionBank'),
    usage: db.collection('usage'),
    // My Learning Library (services/libraryStore.js)
    practiceSets: db.collection('practice_sets'),
    practiceAttempts: db.collection('practice_attempts'),
    bookmarks: db.collection('bookmarks'),
    userNotes: db.collection('user_notes'),
    mistakeQuestions: db.collection('mistake_questions'),
    studyNotes: db.collection('study_notes'),
    learningProgress: db.collection('learning_progress'),
    sectionCache: db.collection('section_cache'),
    // Generation lease + last outcome per shared section (services/sectionJobs.js).
    sectionJobs: db.collection('section_jobs'),
    aiGenerationLog: db.collection('ai_generation_log'),
    // AI-built chapter indexes awaiting / after admin review (services/aiOutlineStore.js).
    aiOutlines: db.collection('ai_outlines'),
    // Shared topic summaries (services/topicSummary.js), _id = exam:topic:language:version.
    topicSummaries: db.collection('topic_summaries'),
    // Shared complete notes (services/notesCache.js), _id = notes cache key.
    notesCache: db.collection('notes_cache'),
    // Student reports on shared bank questions (private; never copied to the bank).
    questionReports: db.collection('question_reports'),
    // Quick Revision: shared validated copies + per-student progress / Library entries.
    revisionContent: db.collection('revision_content'),
    revisionProgress: db.collection('revision_progress'),
    // Current Affairs: dated, source-attributed items; never deleted (archive = older months).
    currentAffairs: db.collection('current_affairs'),
    // Shared Current Affairs learning content (notes / revision / question pools) + admin audit log.
    caContent: db.collection('ca_content'),
    caContentAudit: db.collection('ca_content_audit'),
    // Question-pool capacity / difficulty distribution (services/bankPools.js), _id = scope.
    poolConfig: db.collection('pool_config'),
    // Per student × canonical question: attempts, last status, bookmark (services/learnPractice.js).
    userQuestionHistory: db.collection('user_question_history'),
    // Role / account-status changes by admins (services/adminAccess.js). Never deleted.
    adminAudit: db.collection('admin_audit'),
    // Mock Paper Bank (services/paperBank.js): published papers are frozen snapshots.
    mockPapers: db.collection('mock_papers'),
    mockPaperJobs: db.collection('mock_paper_jobs'),
    mockPaperConfig: db.collection('mock_paper_config'),
    // Admin content generator (services/contentGenerator.js): notes / revision per syllabus leaf,
    // generation jobs, daily AI usage (kept, no TTL) and students' saved library items.
    topicContent: db.collection('topic_content'),
    contentJobs: db.collection('content_jobs'),
    aiUsageDaily: db.collection('ai_usage_daily'),
    librarySaved: db.collection('library_saved'),
    // Published notes the student has read (exam page ✓, Home recent activity).
    notesRead: db.collection('notes_read'),
  };

  await Promise.all([
    collections.topicContent.createIndex({ type: 1, status: 1, examIds: 1, updatedAt: -1 }),
    collections.topicContent.createIndex({ nodeId: 1 }),
    collections.contentJobs.createIndex({ status: 1, createdAt: 1 }),
    collections.contentJobs.createIndex({ createdAt: -1 }),
    collections.librarySaved.createIndex({ userId: 1, kind: 1, refId: 1 }, { unique: true }),
    collections.librarySaved.createIndex({ userId: 1, savedAt: -1 }),
    collections.notesRead.createIndex({ userId: 1, examId: 1, nodeId: 1 }, { unique: true }),
    collections.notesRead.createIndex({ userId: 1, readAt: -1 }),
    collections.questionBank.createIndex({ origin: 1, status: 1, createdAt: -1 }, { partialFilterExpression: { origin: { $type: 'string' } } }),
    collections.users.createIndex({ mobile: 1 }, { unique: true }),
    collections.users.createIndex(
      { email: 1 },
      { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
    ),
    collections.sessions.createIndex({ userId: 1, createdAt: -1 }),
    collections.results.createIndex({ sessionId: 1 }, { unique: true }),
    collections.results.createIndex({ userId: 1, completedAt: -1 }),
    collections.saved.createIndex({ userId: 1, resultId: 1 }, { unique: true }),
    collections.saved.createIndex({ userId: 1, savedAt: -1 }),
    // Bilingual records: one record per question for both languages, so no
    // index carries `language` (a language is "present" = <lang>.question set).
    collections.questionBank.createIndex({ topicId: 1, difficulty: 1, status: 1 }),
    collections.questionBank.createIndex({ fingerprint: 1 }, { unique: true }),
    // Mock tests: approved pool per topic/language/level; moderation queue; near-duplicates.
    collections.questionBank.createIndex({ status: 1, topicId: 1, difficulty: 1 }),
    collections.questionBank.createIndex({ status: 1, reportCount: -1, createdAt: -1 }),
    collections.questionBank.createIndex({ textKey: 1 }),
    // Exam → subject → topic lookups, and the translation backlog.
    collections.questionBank.createIndex({ examIds: 1, subjectId: 1, topicId: 1 }),
    collections.questionBank.createIndex({ 'translation.status': 1, createdAt: 1 }),
    collections.userQuestionHistory.createIndex({ userId: 1, examId: 1, lastStatus: 1 }),
    collections.adminAudit.createIndex({ at: -1 }),
    collections.adminAudit.createIndex({ targetId: 1, at: -1 }),
    collections.users.createIndex({ role: 1 }),
    collections.mockPapers.createIndex({ scope: 1, status: 1, number: 1 }),
    collections.mockPapers.createIndex({ status: 1, createdAt: -1 }),
    // One active generation job per exam stage × language (duplicate jobs impossible).
    collections.mockPaperJobs.createIndex({ scope: 1 }, { unique: true, partialFilterExpression: { active: true } }),
    collections.mockPaperJobs.createIndex({ active: 1, status: 1, runAfter: 1 }),
    collections.mockPaperJobs.createIndex({ createdAt: -1 }),
    collections.sessions.createIndex({ 'mock.paperId': 1, userId: 1 }, { partialFilterExpression: { 'mock.paperId': { $type: 'string' } } }),
    collections.userQuestionHistory.createIndex({ userId: 1, examId: 1, bookmarked: 1 }),
    collections.userQuestionHistory.createIndex({ userId: 1, examId: 1, topicId: 1 }),
    collections.userQuestionHistory.createIndex({ userId: 1, bankId: 1 }),
    // Seen / attempted questions of one student in one topic (unseen-first practice).
    collections.userQuestionHistory.createIndex({ userId: 1, topicId: 1, lastAt: 1 }),
    // Exam-wise pools (strict examIds filter) and capacity counts.
    collections.questionBank.createIndex({ examIds: 1, status: 1, topicId: 1, difficulty: 1, stage: 1 }),
    collections.questionBank.createIndex({ status: 1, duplicateOf: 1, topicId: 1, difficulty: 1 }),
    collections.questionReports.createIndex({ bankId: 1, userId: 1 }, { unique: true }),
    collections.revisionContent.createIndex({ key: 1, version: -1 }, { unique: true }),
    collections.currentAffairs.createIndex({ status: 1, monthKey: -1, week: 1, category: 1, publishedOn: -1 }),
    collections.currentAffairs.createIndex({ urlKeys: 1 }),
    collections.currentAffairs.createIndex({ titleKey: 1 }),
    collections.currentAffairs.createIndex({ status: 1, publishedOn: 1 }),
    // _id is the cache key (unique by definition); these serve admin lists and lock take-over.
    collections.caContent.createIndex({ status: 1, type: 1, updatedAt: -1 }),
    collections.caContent.createIndex({ status: 1, lockUntil: 1 }),
    collections.caContentAudit.createIndex({ key: 1, at: -1 }),
    collections.revisionContent.createIndex({ key: 1, status: 1, version: -1 }),
    collections.revisionContent.createIndex({ status: 1, createdAt: -1 }),
    // Readable copy of any revision version (old copies stay served after a REVISION_VERSION bump).
    collections.revisionContent.createIndex({ itemId: 1, language: 1, syllabusVersion: 1, status: 1, createdAt: -1 }),
    collections.revisionProgress.createIndex({ userId: 1, examId: 1, itemId: 1, language: 1 }, { unique: true }),
    collections.revisionProgress.createIndex({ userId: 1, category: 1, viewedAt: -1 }),
    collections.revisionProgress.createIndex({ userId: 1, viewedAt: -1 }),
    collections.practiceSets.createIndex({ userId: 1, category: 1, kind: 1, examId: 1, createdAt: -1 }),
    collections.sessions.createIndex({ userId: 1, examId: 1, createdAt: -1 }, { partialFilterExpression: { mock: { $type: 'object' } } }),
    collections.questionBank.createIndex(
      { nodeId: 1, difficulty: 1 },
      { partialFilterExpression: { nodeId: { $type: 'string' } } },
    ),
    // Library. requestKey: a retried generate request never creates a 2nd set.
    collections.practiceSets.createIndex(
      { userId: 1, requestKey: 1 },
      { unique: true, partialFilterExpression: { requestKey: { $type: 'string' } } },
    ),
    collections.practiceSets.createIndex({ userId: 1, category: 1, createdAt: -1 }),
    collections.practiceSets.createIndex({ userId: 1, category: 1, examId: 1 }),
    collections.practiceSets.createIndex({ userId: 1, createdAt: -1 }),
    collections.practiceAttempts.createIndex({ userId: 1, setId: 1, completedAt: -1 }),
    collections.practiceAttempts.createIndex({ userId: 1, completedAt: -1 }),
    collections.bookmarks.createIndex({ userId: 1, setId: 1, questionId: 1 }, { unique: true }),
    collections.bookmarks.createIndex({ userId: 1, category: 1, createdAt: -1 }),
    collections.userNotes.createIndex({ userId: 1, setId: 1, questionId: 1 }, { unique: true }),
    collections.userNotes.createIndex({ userId: 1, category: 1, updatedAt: -1 }),
    collections.mistakeQuestions.createIndex({ userId: 1, setId: 1, questionId: 1 }, { unique: true }),
    collections.studyNotes.createIndex(
      { userId: 1, requestKey: 1 },
      { unique: true, partialFilterExpression: { requestKey: { $type: 'string' } } },
    ),
    collections.studyNotes.createIndex({ userId: 1, category: 1, createdAt: -1 }),
    collections.studyNotes.createIndex({ userId: 1, examId: 1, topicId: 1, createdAt: -1 }),
    collections.learningProgress.createIndex({ userId: 1, examId: 1, itemId: 1 }, { unique: true }),
    collections.aiOutlines.createIndex({ status: 1, createdAt: -1 }),
    collections.studyNotes.createIndex({ userId: 1, cacheKey: 1, createdAt: -1 }, { partialFilterExpression: { cacheKey: { $type: 'string' } } }),
    collections.learningProgress.createIndex({ userId: 1, examId: 1, subjectId: 1 }),
    collections.sectionCache.createIndex({ key: 1, rev: -1 }, { unique: true }),
    collections.sectionCache.createIndex({ unitId: 1, status: 1 }),
    collections.sectionCache.createIndex({ key: 1, status: 1, rev: -1 }),
    collections.sectionJobs.createIndex({ state: 1, leaseUntil: 1 }),
    collections.aiGenerationLog.createIndex({ userId: 1, kind: 1, at: -1 }),
    // Quota entries are only needed for the last hour; keep a day for audits.
    collections.aiGenerationLog.createIndex({ at: 1 }, { expireAfterSeconds: 86_400 }),
    collections.studyNotes.createIndex({ userId: 1, outlineUnitId: 1, chapterId: 1, sectionId: 1, language: 1, learningMode: 1, createdAt: -1 }),
    collections.studyNotes.createIndex({ userId: 1, category: 1, examId: 1, topicId: 1 }),
    collections.mistakeQuestions.createIndex({ userId: 1, category: 1, resolved: 1, lastWrongAt: -1 }),
  ]);

  return { client, db, ...collections };
}
