import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SYLLABI, validateAll } from '../src/data/syllabusTrees/index.js';
import { GENERAL_AWARENESS } from '../src/data/syllabusTrees/generalAwareness.js';
import { TreeSyllabus } from '../src/data/syllabusTrees/engine.js';
import { GA_RETIRED, STATIC_GK_CHAPTERS } from '../src/data/syllabusTrees/generalAwarenessAdditions.js';

const ga = SYLLABI.find((s) => s.prefix === 'ga');
const v1 = new TreeSyllabus({ syllabusId: 'v1', prefix: 'ga', subjectId: 'general_awareness', text: GENERAL_AWARENESS, mapping: {} });
const kids = (id) => ga.children.get(id) ?? [];
const live = (id) => kids(id).filter((c) => !ga.isRetired(c));

test('GA v2 validates (no duplicate ids, titles, bad mappings, bad retirements)', () => {
  assert.deepEqual(validateAll(), []);
  assert.deepEqual(ga.validate(), []);
});

test('every v1 node id still exists with the same parent and titles', () => {
  for (const n of v1.nodes.values()) {
    const m = ga.getNode(n.nodeId);
    assert.ok(m, n.nodeId);
    assert.equal(m.parentId, n.parentId, n.nodeId);
    assert.equal(m.titleEn, n.titleEn, n.nodeId);
    assert.ok(!m.added, `${n.nodeId} must not be flagged added`);
  }
});

test('v1 leaves stay leaves (saved notes keep their meaning)', () => {
  for (const n of v1.nodes.values()) {
    if ((v1.children.get(n.nodeId) ?? []).length === 0) assert.equal(kids(n.nodeId).length, 0, n.nodeId);
  }
});

test('Static GK has exactly the 18 chapters, each with topics and leaves', () => {
  assert.deepEqual(live('ga.static_gk').map((id) => ga.getNode(id).slug), STATIC_GK_CHAPTERS);
  for (const slug of STATIC_GK_CHAPTERS) {
    const topics = kids(`ga.static_gk.${slug}`);
    assert.ok(topics.length >= 2, `${slug} has topics`);
    for (const t of topics) assert.ok(kids(t).length >= 2, `${t} has subtopics`);
  }
});

test('required spec headings exist', () => {
  const titles = new Set([...ga.nodes.values()].filter((n) => !ga.isRetired(n.nodeId)).map((n) => n.titleEn.toLowerCase()));
  const must = [
    'classical dances', 'folk dances', 'olympic games', 'asian games', 'commonwealth games', 'cricket', 'chess', 'stadiums', 'trophies and cups',
    'health awareness days', 'environment days', 'themes of important days',
    'slave (mamluk) dynasty', 'lodi dynasty', 'battle of plassey (1757)', 'governor-generals and viceroys', 'quit india and independence',
    'ramsar sites', 'biosphere reserves', 'straits', 'canals', 'countries and currencies',
    'preamble', 'citizenship', 'judicial review', 'comptroller and auditor general', 'finance commission', 'emergency provisions', 'schedules',
    'niti aayog: structure and functions', 'balance of payments', 'digital payments', 'financial inclusion', 'taxation and gst',
  ];
  const missing = must.filter((t) => ![...titles].some((x) => x === t || x.startsWith(t)));
  assert.deepEqual(missing, []);
});

test('every live topic below a section has children; every leaf has EN+HI', () => {
  for (const n of ga.nodes.values()) {
    if (ga.isRetired(n.nodeId)) continue;
    assert.ok(n.titleEn && n.titleHi, n.nodeId);
    if (n.added && n.nodeType === 'subtopic') assert.ok(kids(n.nodeId).length > 0, `${n.nodeId} empty subtopic`);
  }
});

test('retired nodes resolve, point to a live replacement, and leave navigation and search', () => {
  for (const [slugPath, to] of Object.entries(GA_RETIRED)) {
    const id = `ga.${slugPath}`;
    assert.ok(ga.getNode(id), id);
    assert.ok(ga.isApplicable('ssc_cgl', id) || !ga.hasExam('ssc_cgl'), `${id} still applicable`);
    const pub = ga.publicNode('ssc_cgl', ga.getNode(id));
    assert.equal(pub.retired, true);
    assert.equal(pub.replacedBy, `ga.${to}`);
    assert.ok(!ga.childIds('ssc_cgl', ga.getNode(id).parentId).includes(id), `${id} hidden from navigation`);
  }
  assert.ok(!ga.search('ssc_cgl', 'Abbreviations').some((h) => ga.isRetired(h.nodeId)));
});

test('Static GK is mapped per exam, not every chapter everywhere', () => {
  const ch = (e) => ga.childIds(e, 'ga.static_gk').map((id) => ga.getNode(id).slug);
  assert.equal(ch('ssc_cgl').length, 18);
  assert.equal(ch('rrb_ntpc').length, 18);
  assert.ok(!ch('rrb_group_d').includes('india_history_facts'));
  for (const e of ['ibps_po', 'sbi_po']) {
    if (!ga.hasExam(e)) continue;
    assert.ok(ch(e).includes('economy_facts'));
    assert.ok(!ch(e).includes('indian_art_culture'), `${e} has no culture chapter`);
  }
  // A scoped-out chapter is not reachable for that exam.
  assert.equal(ga.isApplicable('ibps_po', 'ga.static_gk.indian_art_culture'), false);
});

test('World History is never official; added nodes are never official', () => {
  for (const e of ga.examIds()) {
    assert.notEqual(ga.status(e, 'ga.history.world_history'), 'official', e);
    for (const n of ga.nodes.values()) if (n.added) assert.notEqual(ga.status(e, n.nodeId), 'official', `${e} ${n.nodeId}`);
  }
});

test('leaf selection: only leaves resolve to themselves', () => {
  const r = ga.resolve('ssc_cgl', ['ga.static_gk.sports_games.major_sports.cricket']);
  assert.deepEqual(r.conceptIds, ['ga.static_gk.sports_games.major_sports.cricket']);
  const parent = ga.resolve('ssc_cgl', ['ga.static_gk.sports_games']);
  assert.ok(parent.conceptIds.length > 10);
  assert.ok(parent.conceptIds.every((id) => !ga.isRetired(id)));
});
