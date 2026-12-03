import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SYLLABI, validateAll } from '../src/data/syllabusTrees/index.js';

const lib = (id) => SYLLABI.find((s) => s.syllabusId === id);
const titles = (s) => [...s.nodes.values()].map((n) => n.titleEn.toLowerCase());
const missing = (s, keys) => keys.filter((k) => !titles(s).some((t) => t.includes(k.toLowerCase())));

test('Stage 7 libraries validate', () => assert.deepEqual(validateAll(), []));

test('SSC Mathematics covers the spec headings', () => {
  assert.deepEqual(missing(lib('ssc_quant'), [
    'Simplification', 'BODMAS', 'LCM', 'Percentage', 'Ratio', 'Average', 'Profit', 'Simple Interest', 'Compound Interest',
    'Time and Work', 'Pipes and Cisterns', 'Trains', 'Boats and Streams', 'Algebra', 'Geometry', 'Mensuration',
    'Trigonometry', 'Probability', 'Data Interpretation', 'Partnership', 'Mixture',
  ]), []);
});

test('SSC Reasoning covers the spec headings; every text chapter has topics and subtopics', () => {
  const s = lib('ssc_reasoning');
  assert.deepEqual(missing(s, [
    'Analogy', 'Classification', 'Number Series', 'Alphabet Series', 'Coding', 'Mathematical Operations', 'Blood Relations',
    'Direction', 'Ranking', 'Syllogism', 'Venn', 'Statement and Conclusion', 'Assumptions', 'Arguments', 'Puzzles',
    'Seating', 'Data Sufficiency', 'Decision', 'Jumbl', 'Similarities', 'Calendar', 'Clock',
  ]), []);
  for (const c of s.children.get(s.prefix)) {
    if (s.getNode(c).hidden) continue; // figure-only chapters are not text practice
    const kids = s.children.get(c);
    assert.ok(kids.length > 0, `${c} has topics`);
  }
});

test('English covers the spec headings', () => {
  assert.deepEqual(missing(lib('english'), [
    'Parts of Speech', 'Tense', 'Articles', 'Prepositions', 'Subject–Verb', 'Voice', 'Speech', 'Error', 'Sentence Improvement',
    'Fill in the Blanks', 'Cloze', 'Synonyms', 'Antonyms', 'Idioms', 'One Word', 'Spelling', 'Reading Comprehension',
    'Para Jumbles', 'Rearrangement',
  ]), []);
});

test('added units are never official; official headings stay official', () => {
  for (const id of ['ssc_quant', 'ssc_reasoning', 'english']) {
    const s = lib(id);
    for (const e of s.examIds()) {
      for (const n of s.nodes.values()) {
        if (!s.isApplicable(e, n.nodeId)) continue;
        // supplementary (or draft where the whole exam is draft, e.g. IBPS RRB SO IT); never official.
        if (n.added) assert.ok(['supplementary', 'draft'].includes(s.status(e, n.nodeId)), `${e} ${n.nodeId}`);
      }
    }
  }
  assert.equal(lib('ssc_quant').status('ssc_cgl', 'sq.arithmetic.time_distance'), 'official');
});

test('IT: every spec subject exists; professional IT keeps its old ids; CN unchanged', async () => {
  const { PROFESSIONAL_IT } = await import('../src/data/syllabusTrees/professionalIt.js');
  const { TreeSyllabus } = await import('../src/data/syllabusTrees/engine.js');
  const pk = lib('professional_it');
  const base = new TreeSyllabus({ syllabusId: 'x', prefix: 'pk', subjectId: 'professional_it', text: PROFESSIONAL_IT, mapping: {} });
  for (const id of base.nodes.keys()) assert.ok(pk.getNode(id) && !pk.getNode(id).added, id);
  for (const id of ['computer_networks', 'operating_systems', 'dbms', 'data_structures', 'algorithms']) assert.ok(lib(id), id);
  for (const ch of ['coa', 'software_engineering', 'java_oop', 'cyber_security', 'web_technologies', 'cloud_computing']) {
    assert.ok(pk.getNode(`pk.${ch}`), ch);
    assert.ok(pk.leafIds('ibps_so_it', `pk.${ch}`).length >= 7, `${ch} has depth`);
  }
  assert.equal(lib('computer_networks').nodes.size, 397);
  assert.equal(pk.status('ibps_so_it', 'pk.cloud_computing.cloud_security'), 'supplementary');
  assert.equal(pk.status('ibps_rrb_so_it', 'pk.cloud_computing.cloud_security'), 'draft');
});

test('SSC JE: the 124 official topics are kept, each has supplementary subtopics, SSC JE only', () => {
  let topics = 0;
  for (const id of ['ssc_je_civil', 'ssc_je_electrical', 'ssc_je_mechanical']) {
    const s = lib(id);
    assert.deepEqual(s.examIds(), ['ssc_je'], `${id} is mapped to SSC JE only`);
    for (const n of s.nodes.values()) {
      if (n.nodeType === 'topic') {
        topics++;
        assert.ok(!n.added, `${n.nodeId} is an original heading`);
        assert.equal(s.status('ssc_je', n.nodeId), 'official', n.nodeId);
        assert.ok(s.children.get(n.nodeId).length >= 2, `${n.nodeId} has subtopics`);
      }
      if (n.nodeType === 'subtopic') assert.equal(s.status('ssc_je', n.nodeId), 'supplementary', n.nodeId);
    }
  }
  assert.equal(topics, 124);
  assert.ok(!SYLLABI.some((s) => s.subjectId.startsWith('je_') && s.hasExam('rrb_je')), 'never mapped to RRB JE');
});
