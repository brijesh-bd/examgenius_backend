// Syllabus audit of the MongoDB mirror (read-only).
//   npm run syllabus-audit                 → table + reports/syllabus-audit-<ts>.json
//   npm run syllabus-audit -- --out x.json
// Per exam × subject: chapters / topics / subtopics / concepts (active), plus
// orphans, wrong-subject mappings, duplicate titles under one parent, inactive
// nodes and thin areas (chapter with < 8 leaves, topic with a single leaf).
import fs from 'node:fs';
import path from 'node:path';

import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { examCatalog as CATALOG } from '../src/data/examCatalog.js';

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const KEY = { chapter: 'chapters', topic: 'topics', subtopic: 'subtopics', concept: 'concepts' };

const db = await connectDb(config.mongo);
try {
  const nodes = await db.db.collection('syllabus_nodes').find({}).toArray();
  const maps = await db.db.collection('syllabus_exam_nodes').find({ isActive: true }).toArray();
  const byId = new Map(nodes.map((n) => [n._id, n]));
  const active = nodes.filter((n) => n.isActive);

  // Library-level checks.
  const issues = { orphans: [], duplicates: [], wrongSubject: [], mappingWithoutNode: [] };
  const activeIds = new Set(active.map((n) => `${n.syllabusId}:${n.nodeId}`));
  const seen = new Map();
  for (const n of active) {
    const root = n.parentId === n.nodeId.split('.')[0];
    if (!root && !activeIds.has(`${n.syllabusId}:${n.parentId}`)) issues.orphans.push(n._id);
    const k = `${n.syllabusId}|${n.parentId}|${norm(n.titleEn)}`;
    if (seen.has(k)) issues.duplicates.push([seen.get(k), n._id]);
    seen.set(k, n._id);
  }
  for (const m of maps) {
    const n = byId.get(`${m.syllabusId}:${m.nodeId}`);
    if (!n || !n.isActive) issues.mappingWithoutNode.push(m._id);
    else if (n.subjectId !== m.subjectId) issues.wrongSubject.push(m._id);
  }

  // Exam × subject counts.
  const examName = new Map(CATALOG.flatMap((c) => c.exams.map((e) => [e.id, { name: e.name, category: c.id }])));
  const rows = new Map();
  const children = new Map();
  for (const m of maps) {
    const n = byId.get(`${m.syllabusId}:${m.nodeId}`);
    if (!n?.isActive) continue;
    const key = `${m.examId}|${m.subjectId}|${m.syllabusId}`;
    const r = rows.get(key) ?? { examId: m.examId, subjectId: m.subjectId, syllabusId: m.syllabusId, chapters: 0, topics: 0, subtopics: 0, concepts: 0, leaves: 0 };
    r[KEY[n.nodeType]]++;
    rows.set(key, r);
    const pk = `${m.examId}|${m.syllabusId}|${m.parentId}`;
    (children.get(pk) ?? children.set(pk, []).get(pk)).push(n);
  }
  const leafCount = (examId, syllabusId, nodeId) => {
    const kids = children.get(`${examId}|${syllabusId}|${nodeId}`) ?? [];
    return kids.length ? kids.reduce((s, k) => s + leafCount(examId, syllabusId, k.nodeId), 0) : 1;
  };
  const thin = [];
  for (const r of rows.values()) {
    const root = [...byId.values()].find((n) => n.syllabusId === r.syllabusId)?.nodeId.split('.')[0];
    for (const c of children.get(`${r.examId}|${r.syllabusId}|${root}`) ?? []) {
      const leaves = leafCount(r.examId, r.syllabusId, c.nodeId);
      r.leaves += leaves;
      if (leaves < 8) thin.push({ examId: r.examId, subjectId: r.subjectId, nodeId: c.nodeId, reason: `chapter with ${leaves} leaves` });
      for (const t of children.get(`${r.examId}|${r.syllabusId}|${c.nodeId}`) ?? []) {
        if (leafCount(r.examId, r.syllabusId, t.nodeId) === 1 && t.nodeType === 'topic') thin.push({ examId: r.examId, subjectId: r.subjectId, nodeId: t.nodeId, reason: 'topic with no breakdown' });
      }
    }
  }

  const table = [...rows.values()]
    .map((r) => ({ category: examName.get(r.examId)?.category ?? '?', exam: r.examId, ...r }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.exam.localeCompare(b.exam) || a.subjectId.localeCompare(b.subjectId));
  const totals = {
    libraryNodes: active.length,
    inactiveNodes: nodes.length - active.length,
    byType: Object.fromEntries(Object.values(KEY).map((k) => [k, active.filter((n) => KEY[n.nodeType] === k).length])),
    examMappings: maps.length,
  };
  const report = { generatedAt: new Date().toISOString(), totals, issues, thin, table };

  console.table(table.map(({ category, exam, subjectId, chapters, topics, subtopics, concepts, leaves }) => ({ category, exam, subjectId, chapters, topics, subtopics, concepts, leaves })));
  console.log('Totals:', JSON.stringify(totals));
  console.log('Issues:', Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, v.length])), `thin areas: ${thin.length}`);
  const i = process.argv.indexOf('--out');
  const out = path.resolve(i > -1 ? process.argv[i + 1] : `reports/syllabus-audit-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`Report: ${out}`);
} finally {
  await db.client.close();
}
