import { SYLLABI, legacyTargets } from '../syllabusTrees/index.js';
import { listCategories } from '../../services/examService.js';
import { contentUnits } from '../../services/contentGenerator.js';
import { DOUBTFUL, GRAFT, INTO_UNIT, MERGE, SUBJECTS, TIME_SENSITIVE } from './mergeRules.js';

/**
 * Builds the universal syllabus in memory from every exam tree plus
 * mergeRules.js. Pure: reads no database and writes nothing.
 *
 * Levels: subject → topic → (group) → subtopic → mini-topic.
 *   subtopic = the lowest heading that still has rows under it; questions and
 *              notes are made per subtopic
 *   mini     = the rows under it (they spread a batch over the whole subtopic)
 *
 * Every old id keeps pointing somewhere: `aliases` maps each old leaf to
 * universal subtopics / mini-topics.
 */

const parentOf = (id) => (id.includes('.') ? id.slice(0, id.lastIndexOf('.')) : null);
const lastOf = (id) => id.slice(id.lastIndexOf('.') + 1);
const fail = (msg) => {
  throw new Error(`Universal syllabus: ${msg}`);
};

/** All old nodes (hidden figure rows and retired rows included) + flat topics without a tree. */
function readSources() {
  const nodes = new Map();
  const add = (n) => nodes.set(n.id, { kids: [], ...n });
  for (const s of SYLLABI) {
    for (const n of s.nodes.values()) {
      add({
        id: n.nodeId, en: n.titleEn, hi: n.titleHi, figure: Boolean(n.hidden), patterns: n.patterns ?? [],
        retired: s.isRetired?.(n.nodeId) ?? false, replacedBy: s.replacedBy?.(n.nodeId) ?? null,
      });
    }
  }
  for (const c of listCategories()) {
    for (const e of c.exams) {
      for (const u of contentUnits(e.id).leaves) {
        if (nodes.has(u.nodeId)) continue;
        if (u.scope !== 'topic') fail(`exam row ${u.nodeId} is in no tree`);
        add({ id: u.nodeId, en: u.name, hi: FLAT_HI[u.nodeId] ?? null, figure: false, patterns: [], retired: false, replacedBy: null });
      }
    }
  }
  for (const n of nodes.values()) nodes.get(parentOf(n.id))?.kids.push(n.id);
  return nodes;
}

const FLAT_HI = { 'technical.engineering_drawing': 'इंजीनियरिंग ड्राइंग' };

function parseRules(text, kind) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [from, rest] = line.split(' -> ');
    if (!rest) fail(`unreadable rule "${line}"`);
    if (rest.startsWith('+ ')) {
      const [unit, slug] = rest.slice(2).split(' / ').map((s) => s.trim());
      out.push([from, { kind: 'add', unit, slug }]);
    } else out.push([from, { kind, to: rest.split(' , ').map((s) => s.trim()) }]);
  }
  return out;
}

// ---- mini-topic names (INTO_UNIT only) ----
const STOP = new Set('a an and the of in on to for with by vs versus its their basic basics concept concepts introduction intro overview type types system systems process using based method methods other general key'.split(' '));
const words = (s) =>
  new Set(
    s.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').split(' ')
      .map((w) => (w.length > 4 ? w.replace(/(ations?|ings?|ies|es|ed|s|e)$/, '') : w))
      .filter((w) => w && !STOP.has(w)),
  );
/** 0–1: how sure two mini-topics are the same thing. */
function sameness(a, b) {
  if (lastOf(a.id) === lastOf(b.id)) return 1;
  const A = words(`${a.en} ${lastOf(a.id).replace(/_/g, ' ')}`);
  const B = words(`${b.en} ${lastOf(b.id).replace(/_/g, ' ')}`);
  const common = [...A].filter((w) => B.has(w)).length;
  return common ? common / Math.min(A.size, B.size) : 0;
}
const SAME = 0.75;
/** An old subtopic with at least this many unmatched rows (and most of its rows) becomes its own subtopic. */
const OWN_SUBTOPIC = 3;

export function buildUniversalSyllabus() {
  const src = readSources();
  const need = (id, where) => src.get(id) ?? fail(`${where}: unknown id ${id}`);
  const isTree = (id) => SYLLABI.some((s) => s.prefix === id);

  const rules = new Map();
  for (const [from, r] of [...parseRules(MERGE, 'merge'), ...parseRules(INTO_UNIT, 'unit')]) {
    need(from, 'rule');
    if (rules.has(from)) fail(`two rules for ${from}`);
    for (const t of r.to ?? [r.unit]) if (!isTree(t)) need(t, `rule for ${from}`);
    rules.set(from, r);
  }
  const used = new Set();
  const ruleFor = (id) => {
    for (let x = id; x; x = parentOf(x)) {
      if (rules.has(x)) {
        used.add(x);
        return { at: x, ...rules.get(x) };
      }
    }
    const n = src.get(id);
    if (n.retired && n.replacedBy) return { at: id, kind: 'merge', to: [n.replacedBy], why: 'retired' };
    if (id.startsWith('gs.')) {
      const t = legacyTargets(id);
      if (t) return { at: id, kind: 'merge', to: t.targets, why: 'science' };
    }
    return null;
  };

  const homeOf = new Map(SUBJECTS.map((s) => [s.base, s.id]));
  const grafts = GRAFT.map(([id, subject]) => [need(id, 'graft').id, subject]);
  const subjectOf = (id) => grafts.find(([g]) => id === g || id.startsWith(`${g}.`))?.[1] ?? homeOf.get(id.split('.')[0]) ?? null;

  // 1. live rows = old leaves that stay as they are
  const live = new Map(); // old id → { id, kids }
  const keep = (id) => {
    if (live.has(id)) return live.get(id);
    const n = { ...src.get(id), kids: [], from: [] };
    live.set(id, n);
    const isTop = grafts.some(([g]) => g === id) || !src.has(parentOf(id) ?? '');
    if (isTop) n.top = true;
    else keep(parentOf(id)).kids.push(id);
    return n;
  };
  const oldLeaves = [...src.values()].filter((n) => !n.kids.length);
  for (const n of oldLeaves) if (!ruleFor(n.id)) (subjectOf(n.id) ? keep(n.id) : fail(`${n.id} (${n.en}) has no place`));

  // 2. rows that a rule adds as new mini-topics
  const addedAs = new Map(); // old id → live id
  const addMini = (unitId, slug, from, why) => {
    const unit = live.get(unitId) ?? fail(`${from}: ${unitId} is not in the merged tree`);
    const id = `${unitId}.${slug}`;
    if (!live.has(id)) {
      const s = src.get(from);
      live.set(id, { ...s, id, kids: [], from: [], addedFrom: from, why });
      unit.kids.push(id);
    }
    addedAs.set(from, id);
    return id;
  };
  for (const [from, r] of rules) if (r.kind === 'add') addMini(r.unit, r.slug, from, 'rule');

  // 3. old subtopic → newer subtopic: match mini-topics by name, add the rest
  const matched = new Map(); // old leaf → { to, score }
  const unmatched = new Map(); // old subtopic → rows without a match
  for (const n of oldLeaves) {
    const r = ruleFor(n.id);
    if (r?.kind !== 'unit') continue;
    const options = r.to.flatMap((u) => (live.get(u) ?? fail(`${n.id}: ${u} is not in the merged tree`)).kids.map((k) => live.get(k)));
    const best = options.map((o) => ({ o, s: sameness(n, o) })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s >= SAME) matched.set(n.id, { to: [best.o.id], score: best.s });
    else (unmatched.get(parentOf(n.id)) ?? unmatched.set(parentOf(n.id), []).get(parentOf(n.id))).push([n, r.to[0]]);
  }
  for (const [oldUnit, rows] of unmatched) {
    let into = rows[0][1];
    if (rows.length >= OWN_SUBTOPIC && rows.length * 2 > src.get(oldUnit).kids.length) {
      // the newer tree has nothing like it: keep it as a subtopic of the same topic
      const topic = live.get(parentOf(into));
      into = `${topic.id}.${oldUnit.split('.').slice(1).join('_')}`;
      if (live.has(into)) fail(`no free name for ${oldUnit}`);
      live.set(into, { ...src.get(oldUnit), id: into, kids: [], from: [], addedFrom: oldUnit });
      topic.kids.push(into);
      for (const [n] of rows) matched.set(n.id, { to: [addMini(into, lastOf(n.id), n.id, 'own subtopic')], score: 0 });
    } else for (const [n, to] of rows) matched.set(n.id, { to: [addMini(to, lastOf(n.id), n.id, 'no match')], score: 0 });
  }

  // 4. where every old leaf went
  const resolve = (id, trail = []) => {
    if (trail.includes(id)) fail(`rules run in a circle: ${[...trail, id].join(' → ')}`);
    if (live.has(id)) return [id];
    if (isTree(id)) return [...live.values()].filter((n) => n.top && n.id.split('.')[0] === id).map((n) => n.id);
    if (addedAs.has(id)) return [addedAs.get(id)];
    if (matched.has(id)) return matched.get(id).to;
    const r = ruleFor(id);
    if (r?.kind === 'merge') return [...new Set(r.to.flatMap((t) => resolve(t, [...trail, id])))];
    // a heading whose rows all moved: follow the rows
    const n = src.get(id);
    if (n?.kids.length) return [...new Set(n.kids.flatMap((k) => resolve(k, [...trail, id])))];
    return fail(`${id} leads nowhere`);
  };

  // 5. universal levels
  const universalId = new Map();
  const subtopics = [];
  const subjects = SUBJECTS.map((s) => ({ id: s.id, en: s.en, hi: s.hi, topics: [] }));
  const bySubject = new Map(subjects.map((s) => [s.id, s]));
  const unitOfLive = new Map(); // live leaf → subtopic
  const tops = [...live.values()].filter((n) => n.top);
  const order = (n) => [grafts.some(([g]) => g === n.id) ? 1 : 0, [...src.keys()].indexOf(n.id)];
  tops.sort((a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1]);
  for (const top of tops) {
    const subject = bySubject.get(subjectOf(top.id));
    const topicId = `${subject.id}.${lastOf(top.id)}`;
    if (subject.topics.some((t) => t.id === topicId)) fail(`two topics called ${topicId}`);
    const timeSensitive = TIME_SENSITIVE.includes(top.id);
    const topic = { id: topicId, en: top.en, hi: top.hi, oldId: top.id, ...(timeSensitive && { timeSensitive }), subtopics: [] };
    subject.topics.push(topic);
    const uid = (id) => `${topicId}${id.slice(top.id.length)}`;
    const unit = (n, minis, group) => {
      const u = {
        id: n.id === top.id ? `${topicId}.all` : uid(n.id), en: n.en, hi: n.hi, oldId: n.id,
        ...(group && { group: { en: group.en, hi: group.hi } }),
        ...(n.figure && { figure: true }),
        ...(timeSensitive && { timeSensitive }),
        minis: minis.map((m) => ({
          id: uid(m.id), en: m.en, hi: m.hi, oldId: m.id,
          ...(m.figure && { figure: true }), ...(m.patterns?.length && { patterns: m.patterns }), ...(m.addedFrom && { addedFrom: m.addedFrom }),
        })),
        absorbed: [], exams: [],
      };
      if (!minis.length && n.patterns?.length) u.patterns = n.patterns;
      topic.subtopics.push(u);
      subtopics.push(u);
      universalId.set(n.id, u.id);
      unitOfLive.set(n.id, u);
      for (const m of minis) {
        universalId.set(m.id, uid(m.id));
        unitOfLive.set(m.id, u);
      }
    };
    const walk = (n, group) => {
      const kids = n.kids.map((k) => live.get(k));
      const isTop = n === top;
      if (!kids.length) return unit(n, [], group);
      if (!isTop && kids.every((k) => !k.kids.length)) return unit(n, kids, group);
      for (const k of kids) walk(k, isTop ? null : n);
    };
    walk(top, null);
  }
  const seen = new Set();
  for (const u of subtopics) for (const id of [u.id, ...u.minis.map((m) => m.id)]) seen.has(id) ? fail(`duplicate universal id ${id}`) : seen.add(id);

  /** live id (any level) → [{ unit, mini? }] */
  const spots = (id) => {
    const u = unitOfLive.get(id);
    if (u) return [{ unit: u, mini: u.oldId === id ? null : universalId.get(id) }];
    const n = live.get(id);
    return n.kids.flatMap(spots);
  };

  // 6. aliases, what was merged into what, exams
  const aliases = new Map();
  for (const n of oldLeaves) {
    const to = resolve(n.id).flatMap(spots);
    if (!to.length) fail(`${n.id} leads nowhere`);
    const units = new Map();
    for (const t of to) {
      const m = units.get(t.unit) ?? units.set(t.unit, new Set()).get(t.unit);
      if (t.mini) m.add(t.mini);
      else m.add('*');
    }
    const whole = live.has(n.id) && live.get(n.id).from !== undefined && !addedAs.has(n.id);
    const r = ruleFor(n.id);
    const how = whole ? 'same' : addedAs.has(n.id) ? 'added' : r?.kind === 'unit' ? 'matched' : r?.why === 'retired' ? 'retired' : 'merged';
    aliases.set(n.id, {
      how,
      ...(how === 'matched' && { score: matched.get(n.id).score }),
      to: [...units].map(([u, m]) => ({ subtopic: u.id, minis: m.has('*') || m.size === u.minis.length ? null : [...m] })),
    });
    if (!whole) for (const u of units.keys()) u.absorbed.push({ id: n.id, en: n.en, how });
  }

  const unitById = new Map(subtopics.map((u) => [u.id, u]));
  const exams = [];
  let examRows = 0;
  for (const c of listCategories()) {
    for (const e of c.exams) {
      const map = new Map(); // subtopic → Set(mini) | null = whole
      const { leaves } = contentUnits(e.id);
      for (const l of leaves) {
        examRows++;
        for (const t of (aliases.get(l.nodeId) ?? fail(`${e.id}: ${l.nodeId} was not mapped`)).to) {
          if (!t.minis || map.get(t.subtopic) === null) map.set(t.subtopic, null);
          else {
            const s = map.get(t.subtopic) ?? map.set(t.subtopic, new Set()).get(t.subtopic);
            for (const m of t.minis) s.add(m);
            if (s.size === unitById.get(t.subtopic).minis.length) map.set(t.subtopic, null);
          }
        }
      }
      for (const id of map.keys()) unitById.get(id).exams.push(e.id);
      exams.push({
        id: e.id, name: e.name, category: c.id, oldRows: leaves.length,
        subtopics: [...map].map(([id, m]) => ({ id, minis: m ? [...m] : null })),
      });
    }
  }

  for (const id of rules.keys()) if (!used.has(id) && rules.get(id).kind !== 'add') fail(`rule for ${id} is never used`);

  const label = (id) => {
    const us = resolve(id).flatMap(spots).map((s) => s.unit);
    return { id, en: src.get(id).en, subtopics: new Set(us).size, where: [...new Set(us.map((u) => u.id.split('.').slice(0, 2).join('.')))] };
  };
  const doubtful = DOUBTFUL.map(([a, b, why]) => ({ a: label(a), b: label(b), why }));

  return {
    subjects, exams, aliases, doubtful,
    stats: {
      oldLeaves: oldLeaves.length,
      oldTrees: SYLLABI.length,
      examRows,
      topics: subjects.reduce((n, s) => n + s.topics.length, 0),
      subtopics: subtopics.length,
      minis: subtopics.reduce((n, u) => n + u.minis.length, 0),
      noExam: subtopics.filter((u) => !u.exams.length).map((u) => u.id),
      how: [...aliases.values()].reduce((o, a) => ({ ...o, [a.how]: (o[a.how] ?? 0) + 1 }), {}),
    },
  };
}
