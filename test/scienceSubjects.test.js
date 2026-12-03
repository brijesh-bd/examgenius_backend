// Stage 2: Physics / Chemistry / Biology as dedicated subjects; General Science (gs) kept.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { SYLLABI, crossLinks, legacySources, legacyTargets, subjectSuperseded, syllabusFor, syllabusOfNode, validateAll } from '../src/data/syllabusTrees/index.js';
import { GS_CROSS_LINKS, GS_MAP, GS_RETAINED, SCIENCE_ADVANCED, SCIENCE_CHAPTERS } from '../src/data/syllabusTrees/scienceSubjects.js';
import { getSyllabus } from '../src/services/examService.js';
import { templateFor } from '../src/data/contentTemplates.js';
import { subjectKind } from '../src/services/quickRevision.js';

const MOVED = ['rrb_group_d', 'rrb_alp', 'rrb_je'];
const SRC = { rrb_group_d: ['adda247_group_d', 'oliveboard_group_d'], rrb_alp: ['adda247_alp'], rrb_je: ['adda247_je'] };
const SUBJ = [
  { prefix: 'ph', id: 'physics', chapters: 21, topics: 77, subtopics: 250 },
  { prefix: 'ch', id: 'chemistry', chapters: 18, topics: 64, subtopics: 194 },
  { prefix: 'bi', id: 'biology', chapters: 22, topics: 72, subtopics: 216 },
];
const tree = (prefix) => SYLLABI.find((s) => s.prefix === prefix);
const gs = SYLLABI.find((s) => s.syllabusId === 'railway_general_science');
const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

test('structure: requested chapter lists; chapter → topic → subtopic; every subtopic is a leaf', () => {
  assert.deepEqual(validateAll(), []);
  const titles = {
    ph: ['Units and Measurements', 'Dimensions and Errors', 'Scalars and Vectors', 'Motion', 'Laws of Motion', 'Work, Energy and Power', 'Gravitation', 'Properties of Matter', 'Pressure and Fluids', 'Simple Machines', 'Waves and Sound', 'Heat and Thermodynamics', 'Light and Optics', 'Human Eye', 'Electricity', 'Magnetism', 'Electromagnetic Induction', 'Modern Physics', 'Nuclear Physics', 'Semiconductors', 'Sources of Energy'],
    ch: ['Basic Concepts of Chemistry', 'Matter and Its Classification', 'Atomic Structure', 'Periodic Table', 'Chemical Bonding', 'Chemical Reactions', 'Acids, Bases and Salts', 'Metals and Non-metals', 'Carbon and Its Compounds', 'Organic Chemistry Basics', 'Inorganic Chemistry', 'Physical Chemistry', 'Solutions and Mixtures', 'Mole Concept', 'Oxidation and Reduction', 'Fuels and Combustion', 'Chemistry in Everyday Life', 'Environmental Chemistry'],
    bi: ['Introduction to Biology', 'Cell Structure and Functions', 'Cell Division', 'Tissues', 'Classification of Living Organisms', 'Plant Kingdom', 'Animal Kingdom', 'Human Body Systems', 'Nutrition and Digestion', 'Respiration', 'Circulatory System', 'Excretory System', 'Nervous System', 'Endocrine System', 'Reproduction', 'Genetics and Heredity', 'Evolution', 'Diseases and Immunity', 'Vitamins and Minerals', 'Microorganisms', 'Ecology and Environment', 'Biodiversity'],
  };
  for (const s of SUBJ) {
    const t = tree(s.prefix);
    assert.equal(t.subjectId, s.id);
    assert.equal(t.version, 1, 'own syllabus version');
    assert.deepEqual(t.problems, []);
    const nodes = [...t.nodes.values()];
    const of = (ty) => nodes.filter((n) => n.nodeType === ty);
    assert.deepEqual([of('chapter').length, of('topic').length, of('subtopic').length, of('concept').length], [s.chapters, s.topics, s.subtopics, 0], s.id);
    assert.deepEqual(of('chapter').map((c) => c.titleEn), titles[s.prefix]);
    assert.deepEqual(SCIENCE_CHAPTERS[s.prefix], of('chapter').map((c) => c.slug));
    const kids = (id) => t.children.get(id) ?? [];
    for (const c of of('chapter')) assert.ok(kids(c.nodeId).length > 0, c.nodeId);
    for (const x of of('topic')) assert.ok(kids(x.nodeId).length > 0, x.nodeId);
    for (const x of of('subtopic')) assert.equal(kids(x.nodeId).length, 0, x.nodeId);
    for (const n of nodes) {
      assert.ok(/[A-Za-z]/.test(n.titleEn) && /[ऀ-ॿ]/.test(n.titleHi), `${n.nodeId} titles`);
      assert.match(n.nodeId, new RegExp(`^${s.prefix}(\\.[a-z0-9_]+){1,3}$`));
    }
    assert.equal(new Set(nodes.map((n) => n.nodeId)).size, nodes.length);
    for (const [, list] of t.children) {
      for (const lang of ['titleEn', 'titleHi']) {
        const v = list.map((id) => norm(t.getNode(id)[lang]));
        assert.equal(new Set(v).size, v.length, `${s.id}: duplicate ${lang} under a parent`);
      }
    }
    assert.equal(SYLLABI.filter((x) => x.prefix === s.prefix).length, 1);
  }
});

test('key coverage terms present', () => {
  const terms = {
    ph: ['Vernier', 'Equations of Motion', 'Kepler', 'Escape Velocity', 'Bernoulli', 'Archimedes', 'Doppler', 'Thermodynamics', 'Lens Formula', 'Myopia', "Ohm's Law", 'Faraday', 'Transformer', 'Photoelectric', 'Half-life', 'Fission', 'Logic Gates', 'Solar Energy'],
    ch: ['Mole', 'Avogadro', 'Isotopes', 'Mendeleev', 'Covalent', 'Balancing', 'pH', 'Plaster of Paris', 'Reactivity Series', 'Allotropes', 'Polymers', 'Electrolysis', 'Corrosion', 'Octane', 'Acid Rain', 'Chromatography', 'Haber'],
    bi: ['Cell Theory', 'Mitosis', 'Meiosis', 'Xylem', 'Binomial', 'Angiosperms', 'Photosynthesis', 'Blood Groups', 'Nephron', 'Reflex', 'Insulin', 'Pollination', 'Mendel', 'DNA', 'Darwin', 'Vaccines', 'Nitrogen Fixation', 'Biomagnification', 'IUCN'],
  };
  for (const [p, list] of Object.entries(terms)) {
    const all = [...tree(p).nodes.values()].map((n) => n.titleEn).join(' | ').toLowerCase();
    for (const k of list) assert.ok(all.includes(k.toLowerCase()), `${p}: ${k}`);
  }
});

test('exam mapping: same status + sources as the old gs chapter; advanced chapters supplementary; nothing official', () => {
  for (const e of MOVED) {
    for (const s of SUBJ) {
      const t = syllabusFor(e, s.id);
      assert.ok(t, `${e}/${s.id}`);
      assert.equal(t.chapters(e).length, s.chapters);
      for (const c of t.chapters(e)) {
        const adv = SCIENCE_ADVANCED[s.prefix].includes(c.slug);
        assert.equal(t.status(e, c.nodeId), adv ? 'supplementary' : 'unverified', `${e}/${c.nodeId}`);
        assert.deepEqual(t.sources(e, c.nodeId), adv ? [] : SRC[e]);
        for (const id of t.leafIds(e, c.nodeId)) assert.notEqual(t.status(e, id), 'official');
      }
    }
  }
  assert.deepEqual(SCIENCE_ADVANCED, { ph: ['nuclear_physics', 'semiconductors'], ch: ['organic_basics', 'inorganic', 'physical_chemistry'], bi: [] });
  // Only Group D / ALP / JE get the new subjects.
  for (const e of ['rrb_tech_gr3', 'rrb_ntpc', 'ssc_cgl', 'ibps_po', 'rrb_station_master']) {
    for (const s of SUBJ) assert.equal(syllabusFor(e, s.id), null, `${e}/${s.id}`);
  }
  for (const s of SUBJ) assert.deepEqual(tree(s.prefix).examIds().sort(), [...MOVED].sort());
});

test('old General Science: superseded in navigation for Group D / ALP / JE, still resolves; Technician Gr3 unchanged', () => {
  for (const e of MOVED) {
    assert.deepEqual(gs.chapters(e), [], `${e}: not listed twice`);
    assert.equal(subjectSuperseded(e, 'general_science'), true);
    assert.deepEqual(['gs.physics', 'gs.chemistry', 'gs.biology'].map((id) => gs.supersededBy(e, id)), ['ph', 'ch', 'bi']);
    for (const id of ['gs.physics.units.errors.least_count', 'gs.chemistry.acids.ph', 'gs.biology.physiology.excretory.dialysis']) {
      assert.equal(gs.isApplicable(e, id), true, `${e}: ${id} still applicable (notes / progress / questions)`);
    }
    assert.equal(gs.status(e, 'gs.physics'), 'unverified');
    assert.deepEqual(gs.sources(e, 'gs.physics'), SRC[e]);
  }
  assert.equal(subjectSuperseded('rrb_tech_gr3', 'general_science'), false);
  assert.deepEqual(gs.chapters('rrb_tech_gr3').map((c) => c.nodeId), ['gs.physics']);
  assert.equal(gs.isApplicable('rrb_tech_gr3', 'gs.physics.safety.occupational_safety'), true);
  assert.equal(gs.version, 3);
  assert.equal(gs.nodes.size, 444);
});

test('old → new lookup: every gs node mapped (except the retained Technician topic); every target exists', () => {
  const exists = (id) => ['ph', 'ch', 'bi'].includes(id) || Boolean(syllabusOfNode(id)?.getNode(id));
  for (const [k, v] of Object.entries(GS_MAP)) {
    assert.ok(gs.getNode(`gs.${k}`), `key gs.${k}`);
    assert.ok(exists(v), `target ${v}`);
  }
  assert.deepEqual(GS_RETAINED, ['physics.safety']);
  let exact = 0;
  for (const id of gs.nodes.keys()) {
    const m = legacyTargets(id);
    if (id.startsWith('gs.physics.safety')) {
      assert.equal(m, null, `${id} retained`);
      continue;
    }
    assert.ok(m, `${id} mapped`);
    assert.ok(['exact', 'partial'].includes(m.match));
    for (const to of m.targets) assert.ok(exists(to), `${id} → ${to}`);
    if (m.match === 'exact') exact++;
  }
  assert.ok(exact > 300, `most mappings exact (${exact})`);
  // Spot checks.
  assert.deepEqual(legacyTargets('gs.physics.light.eye.eye_defects').targets, ['ph.human_eye.eye_defects']);
  assert.deepEqual(legacyTargets('gs.physics.matter_properties.viscosity.bernoulli').targets, ['ph.pressure_fluids.fluid_dynamics.bernoulli']);
  assert.deepEqual(legacyTargets('gs.chemistry.matter.mole_concept').targets, ['ch.mole_concept']);
  assert.deepEqual(legacyTargets('gs.biology.nutrition.human_nutrition.vitamins').targets, ['bi.vitamins_minerals.vitamins']);
  assert.ok(legacySources('ph.human_eye.eye_defects').some((s) => s.nodeId === 'gs.physics.light.eye.eye_defects'));
  // Stage 1 lookups still work through the merged table.
  assert.deepEqual(legacyTargets('pk.computer_networks.data_link.mac').targets, ['cn.mac_ethernet.multiple_access']);
});

test('GA science chapter (NTPC / SSC) unchanged; cross-links only', () => {
  const ga = syllabusFor('rrb_ntpc', 'general_awareness');
  assert.ok(ga.isApplicable('rrb_ntpc', 'ga.general_science.physics'));
  assert.equal(ga.supersededBy('rrb_ntpc', 'ga.general_science'), null);
  for (const [from, to] of Object.entries(GS_CROSS_LINKS)) assert.deepEqual(crossLinks(from), to);
  assert.deepEqual(crossLinks('pk.information_security.network_security'), ['cn.security']);
});

test('flat subjects: learning-only, one topic per chapter; templates and revision formats', () => {
  for (const e of MOVED) {
    const subjects = getSyllabus(e).subjects;
    assert.ok(subjects.some((s) => s.id === 'general_science' && !s.learningOnly), `${e}: general_science kept for mock / practice`);
    for (const s of SUBJ) {
      const flat = subjects.find((x) => x.id === s.id);
      assert.equal(flat.learningOnly, true);
      assert.deepEqual(flat.topics.map((t) => t.id), SCIENCE_CHAPTERS[s.prefix].map((c) => `${s.id}.${c}`));
    }
  }
  for (const e of ['ibps_so_it', 'ibps_rrb_so_it']) assert.equal(getSyllabus(e).subjects.find((s) => s.id === 'computer_networks').learningOnly, true);
  for (const s of SUBJ) {
    assert.equal(templateFor(s.id).id, templateFor('general_science').id);
    assert.equal(subjectKind({ id: s.id, name: s.id }), s.id, 'Quick Revision format');
  }
});

// ── HTTP ─────────────────────────────────────────────────────────────────────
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

test('API: subject list, trees, old ids and lookups', async () => {
  const gd = await get('/syllabus/rrb_group_d/subjects');
  const ids = gd.body.subjects.map((s) => s.id);
  assert.ok(!ids.includes('general_science'), 'not listed twice');
  for (const s of SUBJ) {
    const row = gd.body.subjects.find((x) => x.id === s.id);
    assert.deepEqual([row.hasTree, row.chapterCount, row.conceptCount], [true, s.chapters, s.subtopics]);
  }
  const tech = await get('/syllabus/rrb_tech_gr3/subjects');
  assert.ok(tech.body.subjects.some((s) => s.id === 'general_science'));
  assert.ok(!tech.body.subjects.some((s) => s.id === 'physics'));

  const ph = await get('/syllabus/rrb_alp/physics/tree');
  assert.equal(ph.body.nodes.length, 21);
  assert.equal(ph.body.syllabusVersion, 1);
  assert.equal(ph.body.nodes[0].children[0].children[0].titleHi, 'भौतिक राशियाँ और उनके प्रकार');
  const old = await get('/syllabus/rrb_alp/general_science/tree?nodeId=gs.chemistry.acids');
  assert.equal(old.status, 200);
  assert.equal(old.body.nodes[0].supersededBy, 'ch');
  const lookup = await get('/syllabus/legacy/gs.biology.cell.division');
  assert.deepEqual([lookup.status, lookup.body.targets, lookup.body.match], [200, ['bi.cell_division'], 'exact']);
  const partial = await get('/syllabus/legacy/gs.chemistry.carbon.functional_groups.ethanol_ethanoic');
  assert.deepEqual([partial.body.targets, partial.body.match], [['ch.carbon_compounds.compounds'], 'partial']);
  const back = await get('/syllabus/legacy/bi.cell_division.mitosis');
  assert.ok(back.body.sources.some((s) => s.nodeId === 'gs.biology.cell.division.mitosis' && s.match === 'exact'));
  const link = await get('/syllabus/legacy/ga.general_science.biology');
  assert.deepEqual(link.body.crossLinks, ['bi']);
});
