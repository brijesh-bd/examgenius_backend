// Stage 3a-1: Operating Systems, DBMS, Data Structures, Algorithms as dedicated subjects.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { SYLLABI, legacySources, legacyTargets, syllabusFor, syllabusOfNode, validateAll } from '../src/data/syllabusTrees/index.js';
import { IT_DEFERRED, IT_LEGACY, IT_SUBJECTS, IT_SUPERSEDES } from '../src/data/syllabusTrees/itSubjects.js';
import { getSyllabus } from '../src/services/examService.js';
import { templateFor } from '../src/data/contentTemplates.js';
import { subjectKind } from '../src/services/quickRevision.js';

const SO = 'ibps_so_it';
const RRB = 'ibps_rrb_so_it';
const pk = SYLLABI.find((s) => s.syllabusId === 'professional_it');
const COUNTS = { os: [17, 52, 177], db: [14, 43, 130], ds: [11, 30, 84], al: [11, 24, 74] };
const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

test('structure: chapter → topic → subtopic; English + Hindi; unique ids and titles; own version', () => {
  assert.deepEqual(validateAll(), []);
  assert.deepEqual(IT_SUBJECTS.map((s) => s.prefix), ['os', 'db', 'ds', 'al']);
  for (const s of IT_SUBJECTS) {
    const t = SYLLABI.find((x) => x.prefix === s.prefix);
    assert.equal(t.subjectId, s.id);
    assert.equal(t.version, 1);
    assert.deepEqual(t.problems, []);
    const nodes = [...t.nodes.values()];
    const of = (ty) => nodes.filter((n) => n.nodeType === ty);
    assert.deepEqual([of('chapter').length, of('topic').length, of('subtopic').length, of('concept').length], [...COUNTS[s.prefix], 0], s.id);
    const kids = (id) => t.children.get(id) ?? [];
    for (const c of of('chapter')) assert.ok(kids(c.nodeId).length, c.nodeId);
    for (const x of of('topic')) assert.ok(kids(x.nodeId).length, x.nodeId);
    for (const x of of('subtopic')) assert.equal(kids(x.nodeId).length, 0);
    for (const n of nodes) {
      assert.ok(/[A-Za-z]/.test(n.titleEn) && /[ऀ-ॿ]/.test(n.titleHi), `${n.nodeId} titles`);
      assert.match(n.nodeId, new RegExp(`^${s.prefix}(\\.[a-z0-9_]+){1,3}$`));
    }
    assert.equal(new Set(nodes.map((n) => n.nodeId)).size, nodes.length);
    for (const [, list] of t.children) {
      for (const lang of ['titleEn', 'titleHi']) {
        const v = list.map((id) => norm(t.getNode(id)[lang]));
        assert.equal(new Set(v).size, v.length, `${s.id}: duplicate ${lang}`);
      }
    }
    assert.equal(SYLLABI.filter((x) => x.prefix === s.prefix).length, 1);
  }
  const os = SYLLABI.find((x) => x.prefix === 'os');
  assert.deepEqual(os.chapters(SO).map((c) => c.titleEn), ['Introduction to Operating Systems', 'OS Functions and Services', 'OS Structures', 'System Calls', 'Processes', 'Threads', 'CPU Scheduling', 'Process Synchronization', 'Deadlocks', 'Memory Management', 'Virtual Memory', 'Paging and Segmentation', 'File Systems', 'Disk Scheduling', 'I/O Management', 'Protection and Security', 'Distributed Operating Systems']);
});

test('coverage of key exam terms', () => {
  const terms = {
    os: ['PCB', 'fork', 'Round Robin', "Banker's Algorithm", 'Belady', 'LRU', 'TLB', 'Thrashing', 'Inode', 'C-SCAN', 'RAID', 'DMA', 'Access Matrix'],
    db: ['Candidate Key', 'Relational Algebra', 'GROUP BY', 'Correlated', 'Armstrong', 'BCNF', 'Lossless', 'B+ Trees', 'ACID', 'Conflict Serializability', 'Two-phase Locking', "Thomas' Write Rule", 'Checkpoints', 'NoSQL', 'SQL Injection'],
    ds: ['Row-major', 'Postfix', 'Circular Queue', 'Deque', 'Catalan', 'AVL', 'Heapify', 'Linear Probing', 'Union-Find'],
    al: ['Master Theorem', 'Quick Sort', 'Radix', 'Huffman', '0/1 Knapsack', 'Longest Common Subsequence', 'Matrix Chain', 'Kruskal', 'Floyd-Warshall', 'N-Queens', 'KMP', 'NP-complete'],
  };
  for (const [p, list] of Object.entries(terms)) {
    const all = [...SYLLABI.find((x) => x.prefix === p).nodes.values()].map((n) => n.titleEn).join(' | ').toLowerCase();
    for (const k of list) assert.ok(all.includes(k.toLowerCase()), `${p}: ${k}`);
  }
});

test('exam mapping: IBPS SO IT supplementary (ibps_spl_xv), RRB SO IT draft, nothing official, no other exam', () => {
  for (const s of IT_SUBJECTS) {
    const so = syllabusFor(SO, s.id);
    for (const c of so.chapters(SO)) {
      assert.equal(so.status(SO, c.nodeId), 'supplementary');
      assert.deepEqual(so.sources(SO, c.nodeId), ['ibps_spl_xv']);
    }
    for (const n of so.nodes.values()) {
      assert.notEqual(so.status(SO, n.nodeId), 'official');
      assert.equal(so.status(RRB, n.nodeId), 'draft');
    }
    assert.deepEqual(so.examIds().sort(), [RRB, SO].sort());
    for (const e of ['ibps_po', 'sbi_po', 'ssc_cgl', 'rrb_ntpc']) assert.equal(syllabusFor(e, s.id), null, `${e}/${s.id}`);
  }
});

test('old professional_it chapters: superseded in IBPS SO IT navigation only; ids resolve; programming_ds waits for 3a-2', () => {
  assert.deepEqual(IT_SUPERSEDES, { operating_systems: 'os', dbms: 'db', algorithms: 'al' });
  const nav = pk.chapters(SO).map((c) => c.slug);
  for (const slug of ['operating_systems', 'dbms', 'algorithms', 'computer_networks']) assert.ok(!nav.includes(slug), slug);
  assert.ok(nav.includes('programming_ds'), 'C programming still lives there until Programming Languages ships');
  for (const [slug, prefix] of Object.entries(IT_SUPERSEDES)) {
    assert.equal(pk.supersededBy(SO, `pk.${slug}`), prefix);
    assert.equal(pk.status(SO, `pk.${slug}`), 'supplementary');
    assert.equal(pk.supersededBy(RRB, `pk.${slug}`), null, 'RRB SO IT unchanged');
  }
  for (const id of Object.keys(IT_LEGACY)) {
    assert.ok(pk.getNode(id), id);
    assert.equal(pk.isApplicable(SO, id), true, `${id} still applicable`);
    assert.equal(syllabusOfNode(id, SO), pk);
  }
  assert.ok(!pk.search(SO, 'Banker').some((h) => h.nodeId.startsWith('pk.operating_systems')));
  assert.ok(syllabusFor(SO, 'operating_systems').search(SO, 'Banker').length > 0);
});

test('old → new lookup: every old node of the 4 chapters mapped (C programming deferred); targets exist', () => {
  const exists = (id) => ['os', 'db', 'ds', 'al'].includes(id) || Boolean(syllabusOfNode(id)?.getNode(id));
  for (const [from, m] of Object.entries(IT_LEGACY)) for (const to of m.to) assert.ok(exists(to), `${from} → ${to}`);
  const olds = [...pk.nodes.keys()].filter((id) => /^pk\.(operating_systems|dbms|algorithms|programming_ds)(\.|$)/.test(id));
  const deferred = olds.filter((id) => !IT_LEGACY[id]);
  assert.ok(deferred.every((id) => IT_DEFERRED.some((d) => id === d || id.startsWith(`${d}.`))), deferred.join(','));
  assert.equal(deferred.length, 9);
  assert.deepEqual(legacyTargets('pk.dbms.sql.joins'), { nodeId: 'pk.dbms.sql.joins', targets: ['db.sql.joins'], match: 'exact' });
  assert.ok(legacySources('os.deadlocks.handling.bankers').some((s) => s.nodeId === 'pk.operating_systems.deadlock.bankers'));
  // Earlier stages still resolve through the merged table.
  assert.ok(legacyTargets('pk.computer_networks.data_link.mac'));
  assert.ok(legacyTargets('gs.physics.light.eye'));
});

test('flat subjects learning-only; Study Notes template and Quick Revision format are "computer"', () => {
  for (const e of [SO, RRB]) {
    for (const s of IT_SUBJECTS) {
      const flat = getSyllabus(e).subjects.find((x) => x.id === s.id);
      assert.equal(flat.learningOnly, true, `${e}/${s.id}`);
      assert.deepEqual(flat.topics.map((t) => t.id), s.chapters.map((c) => `${s.id}.${c}`));
    }
  }
  for (const s of IT_SUBJECTS) {
    assert.equal(templateFor(s.id).id, templateFor('computer').id, s.id);
    assert.equal(subjectKind({ id: s.id, name: s.name }), 'computer', s.id);
  }
});

let server;
let base;
before(async () => {
  const app = createApp({ config: { jwtSecret: 't', jwtExpiresIn: '1h', ai: { geminiApiKey: '' }, practice: {}, plans: { free: {}, pro: {}, offers: [] } } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server?.close());
const get = async (p) => {
  const r = await fetch(base + p);
  return { status: r.status, body: await r.json() };
};

test('API: subject list, tree, old ids and lookup', async () => {
  const subjects = await get(`/syllabus/${SO}/subjects`);
  for (const s of IT_SUBJECTS) {
    const row = subjects.body.subjects.find((x) => x.id === s.id);
    assert.deepEqual([row.hasTree, row.chapterCount, row.conceptCount], [true, COUNTS[s.prefix][0], COUNTS[s.prefix][2]]);
  }
  const db = await get(`/syllabus/${SO}/dbms/tree`);
  assert.equal(db.body.nodes.length, 14);
  assert.equal(db.body.syllabusVersion, 1);
  const old = await get(`/syllabus/${SO}/professional_it/tree?nodeId=pk.dbms.normalisation`);
  assert.equal(old.status, 200);
  assert.equal(old.body.nodes[0].supersededBy, 'db');
  const lookup = await get('/syllabus/legacy/pk.operating_systems.memory_management.tlb');
  assert.deepEqual([lookup.status, lookup.body.targets, lookup.body.match], [200, ['os.paging_segmentation.tlb'], 'exact']);
});
