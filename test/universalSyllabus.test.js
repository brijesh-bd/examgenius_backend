import assert from 'node:assert/strict';
import test from 'node:test';
import { SYLLABI } from '../src/data/syllabusTrees/index.js';
import { buildUniversalSyllabus } from '../src/data/universalSyllabus/build.js';
import { contentUnits } from '../src/services/contentGenerator.js';
import { listCategories } from '../src/services/examService.js';

const built = buildUniversalSyllabus();
const units = new Map(built.subjects.flatMap((s) => s.topics.flatMap((t) => t.subtopics.map((u) => [u.id, u]))));
const goesTo = (id) => built.aliases.get(id).to.map((t) => t.subtopic);

test('every row of every syllabus tree has a place in the universal tree', () => {
  for (const s of SYLLABI) {
    const parents = new Set([...s.nodes.values()].map((n) => n.parentId));
    for (const n of s.nodes.values()) {
      if (parents.has(n.nodeId)) continue;
      const a = built.aliases.get(n.nodeId);
      assert.ok(a?.to.length, `${n.nodeId} is missing`);
      for (const t of a.to) {
        const u = units.get(t.subtopic);
        assert.ok(u, `${n.nodeId} → unknown ${t.subtopic}`);
        for (const m of t.minis ?? []) assert.ok(u.minis.some((x) => x.id === m), `${n.nodeId} → unknown ${m}`);
      }
    }
  }
});

test('every row a student sees in any exam is linked to that exam', () => {
  for (const e of listCategories().flatMap((c) => c.exams)) {
    const linked = new Set(built.exams.find((x) => x.id === e.id).subtopics.map((s) => s.id));
    for (const l of contentUnits(e.id).leaves) for (const id of goesTo(l.nodeId)) assert.ok(linked.has(id), `${e.id}: ${l.nodeId}`);
  }
});

test('common topics exist once, different topics with the same name stay apart', () => {
  // trains: Railway, SSC and Banking all land in the same topic
  for (const id of ['sq.arithmetic.time_distance.trains', 'bq.time_speed_distance.trains.train_platform']) {
    assert.ok(goesTo(id).every((x) => x.startsWith('maths.trains.')), id);
  }
  assert.deepEqual(goesTo('sr.syllogistic_reasoning.syllogism.possibility'), goesTo('br.syllogism.basic.possibility'));
  // "Cause and Effect": word analogy vs statement reasoning
  assert.notDeepEqual(goesTo('rr.analogy.word.relation.cause_effect'), goesTo('br.logical_reasoning.critical.cause_effect'));
  // bank-only and railway-only topics are linked only to their exams
  assert.ok(units.get('maths.quadratic_equations.comparison').exams.every((e) => /^(ibps|sbi)_/.test(e)));
});

test('ids are unique and every row has a Hindi name', () => {
  const ids = [...units.values()].flatMap((u) => [u.id, ...u.minis.map((m) => m.id)]);
  assert.equal(new Set(ids).size, ids.length);
  for (const u of units.values()) for (const x of [u, ...u.minis]) assert.ok(x.en && x.hi, x.id);
});
