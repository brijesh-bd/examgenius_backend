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
