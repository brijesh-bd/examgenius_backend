import { topicIndex } from '../../services/examService.js';

/**
 * Generic hierarchical syllabus: ONE shared concept library per subject +
 * an exam-wise mapping. Used for every subject that has a concept tree, so
 * no subject has its own code or UI.
 *
 * Library format, one node per line (depth from the tag; any node may be a leaf):
 *   C slug | English | Hindi | legacyTopicId|- [| fig]   chapter
 *   T slug | English | Hindi [| fig | patterns]    topic
 *   S slug | English | Hindi [| fig | patterns]    subtopic
 *   M slug | English | Hindi [| fig | patterns]    micro-concept
 * patterns = "pattern; pattern; …" (question patterns; children inherit them).
 * Ids = `<prefix>.<slug path>` (stable). `fig` = needs a figure → hidden
 * (text-MCQ practice only).
 *
 * Mapping: examId → { chapterSlug: { status, sources, topics?, verifiedTopics?,
 *   childStatus?, verifiedAll?, note? } }. Below a chapter, a topic listed in
 *   verifiedTopics is 'official' (named by the notification); every other node
 *   gets childStatus (default 'draft'), e.g. 'supplementary' practice detail.
 * A node belongs to an exam only through its chapter's entry (and `topics`).
 */
export const STATUSES = ['official', 'supplementary', 'unverified', 'draft'];
export const PRIORITIES = ['very_high', 'high', 'medium', 'normal'];
const TYPES = { C: 'chapter', T: 'topic', S: 'subtopic', M: 'concept' };
const DEPTH = { chapter: 0, topic: 1, subtopic: 2, concept: 3 };
const norm = (s) => String(s).toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();

const LINE_DEPTH = { C: 0, T: 1, S: 2, M: 3 };

/**
 * In-place deepening without editing verified source text: inserts each
 * addition block (keyed by the parent's slug path, e.g. "dispersion" or
 * "engineering_mechanics.friction") after that parent's existing sub-tree.
 * Returns { text, unknown } — unknown = keys that match no existing node.
 */
export function extendTree(base, additions = {}) {
  const out = [];
  const path = [];
  const pending = new Map(Object.entries(additions));
  const close = (depth) => {
    while (path.length > depth) {
      const key = path.join('.');
      path.pop();
      if (pending.has(key)) {
        out.push(...pending.get(key).trim().split('\n'));
        pending.delete(key);
      }
    }
  };
  for (const raw of base.split('\n')) {
    const line = raw.trim();
    const depth = LINE_DEPTH[line[0]];
    if (depth === undefined || line[1] !== ' ') {
      out.push(raw);
      continue;
    }
    close(depth);
    out.push(raw);
    path.push(line.slice(2).split('|')[0].trim());
  }
  close(0);
  return { text: out.join('\n'), unknown: [...pending.keys()] };
}

export class TreeSyllabus {
  /**
   * `additions` (optional): nodes added below the verified source text (see
   * extendTree). They are flagged `added`; under a verifiedAll (official)
   * mapping they are 'supplementary', never 'official'.
   */
  constructor({ syllabusId, prefix, subjectId, text, mapping, difficulty = {}, additions = null, retired = {}, statusCap = {}, topicScope = null, priority = {}, testDefaults = {} }) {
    Object.assign(this, { syllabusId, prefix, subjectId, mapping, difficultyByExam: difficulty });
    // priority: slugPath → very_high|high|medium|normal (exam weight shown to students).
    this.priority = new Map(Object.entries(priority).map(([k, v]) => [`${prefix}.${k}`, v]));
    // testDefaults: chapterSlug → { count, levels, marking } for that chapter's test.
    this.testDefaults = testDefaults;
    // retired: slugPath → replacement slugPath. Retired nodes keep their ids and
    // still resolve (old notes, progress, links) but leave navigation/search.
    this.retired = new Map(Object.entries(retired).map(([k, v]) => [`${prefix}.${k}`, v ? `${prefix}.${v}` : null]));
    // statusCap: slugPath → status; that branch is never shown as official (e.g. World History).
    this.statusCap = new Map(Object.entries(statusCap).map(([k, v]) => [`${prefix}.${k}`, v]));
    // topicScope(examId, chapterSlug) → topic slugs, or null = mapping as written.
    this.topicScope = topicScope;
    this.nodes = new Map();
    this.children = new Map([[prefix, []]]);
    this.problems = [];
    let baseIds = null;
    if (additions) {
      baseIds = new Set(new TreeSyllabus({ syllabusId, prefix, subjectId, text, mapping: {} }).nodes.keys());
      const ext = extendTree(text, additions);
      for (const k of ext.unknown) this.problems.push(`addition for unknown node ${prefix}.${k}`);
      text = ext.text;
    }
    const stack = [];
    for (const [i, raw] of text.split('\n').entries()) {
      const line = raw.trim();
      if (!line) continue;
      const type = TYPES[line[0]];
      if (!type || line[1] !== ' ') {
        this.problems.push(`line ${i + 1}: unknown entry`);
        continue;
      }
      const [slug, titleEn, titleHi, extra, extra2] = line.slice(2).split('|').map((s) => s.trim());
      const depth = DEPTH[type];
      // Nearest shallower node: a micro-concept may sit directly under a topic.
      let parent = null;
      for (let d = depth - 1; d >= 0 && !parent; d--) parent = stack[d] ?? null;
      stack.length = depth;
      if (depth && !parent) {
        this.problems.push(`line ${i + 1}: ${slug} has no parent`);
        continue;
      }
      const parentId = parent ? parent.nodeId : prefix;
      const nodeId = `${parentId}.${slug}`;
      if (this.nodes.has(nodeId)) this.problems.push(`duplicate id ${nodeId}`);
      const siblings = this.children.get(parentId);
      const node = {
        nodeId,
        parentId,
        nodeType: type,
        slug,
        titleEn,
        titleHi,
        chapterSlug: parent ? parent.chapterSlug : slug,
        topicSlug: depth === 1 ? slug : depth > 1 ? parent.topicSlug : null,
        displayOrder: siblings.length + 1,
        // A figure parent hides its whole branch.
        hidden: (type === 'chapter' ? extra2 === 'fig' : extra === 'fig') || Boolean(parent?.hidden),
        legacyTopicId: type === 'chapter' && extra && extra !== '-' ? extra : null,
        patterns:
          type !== 'chapter' && extra && extra !== 'fig'
            ? extra.split(';').map((p) => p.trim()).filter(Boolean)
            : (parent?.patterns ?? []),
      };
      this.nodes.set(nodeId, node);
      siblings.push(nodeId);
      this.children.set(nodeId, []);
      stack[depth] = node;
    }
    if (baseIds) for (const n of this.nodes.values()) if (!baseIds.has(n.nodeId)) n.added = true;
  }

  examIds() {
    return Object.keys(this.mapping);
  }

  hasExam(examId) {
    return Boolean(this.mapping[examId]);
  }

  entry(examId, chapterSlug) {
    return this.mapping[examId]?.[chapterSlug] ?? null;
  }

  getNode(id) {
    return this.nodes.get(id) ?? null;
  }

  isApplicable(examId, id) {
    const n = this.getNode(id);
    if (!n || n.hidden) return false;
    const e = this.entry(examId, n.chapterSlug);
    if (!e) return false;
    const topics = this.topicScope?.(examId, n.chapterSlug) ?? e.topics;
    if (!topics || n.nodeType === 'chapter' || topics.includes(n.topicSlug)) return true;
    // Retired topics stay reachable by id for every exam that had them.
    return this.isRetired(id) && (!e.topics || e.topics.includes(n.topicSlug));
  }

  /** Retired node, or below one. */
  isRetired(id) {
    for (let n = this.getNode(id); n; n = this.getNode(n.parentId)) if (this.retired.has(n.nodeId)) return true;
    return false;
  }

  /** Replacement for a retired node (nearest retired ancestor's), else null. */
  replacedBy(id) {
    for (let n = this.getNode(id); n; n = this.getNode(n.parentId)) if (this.retired.has(n.nodeId)) return this.retired.get(n.nodeId);
    return null;
  }

  /** Navigation children: applicable and not retired. */
  childIds(examId, id) {
    return (this.children.get(id) ?? []).filter((c) => this.isApplicable(examId, c) && !this.retired.has(c));
  }

  /** Applicable leaves under a node, in order. */
  leafIds(examId, id) {
    if (!this.isApplicable(examId, id)) return [];
    const kids = this.childIds(examId, id);
    return kids.length ? kids.flatMap((c) => this.leafIds(examId, c)) : [id];
  }

  pathOf(id) {
    const out = [];
    for (let n = this.getNode(id); n; n = this.getNode(n.parentId)) out.unshift(n);
    return out;
  }

  /** Dedicated subject replacing this node's chapter for the exam (e.g. 'cn'), else null. */
  supersededBy(examId, id) {
    const n = this.getNode(id);
    return (n && this.entry(examId, n.chapterSlug)?.supersededBy) ?? null;
  }

  /**
   * Chapters shown in this exam's navigation. A superseded chapter is left
   * out (no duplicate of its new subject) but stays applicable: direct
   * access by id, resolve(), notes and progress keep working.
   */
  chapters(examId, { includeSuperseded = false } = {}) {
    return this.childIds(examId, this.prefix)
      .filter((id) => includeSuperseded || !this.supersededBy(examId, id))
      .map((id) => this.getNode(id));
  }

  /** official / unverified / draft for this exam (below chapter: draft). */
  status(examId, id) {
    const s = this.rawStatus(examId, id);
    if (s !== 'official') return s;
    for (let n = this.getNode(id); n; n = this.getNode(n.parentId)) {
      const cap = this.statusCap.get(n.nodeId);
      if (cap) return cap;
    }
    return s;
  }

  rawStatus(examId, id) {
    const n = this.getNode(id);
    const e = n && this.entry(examId, n.chapterSlug);
    if (!e) return null;
    // Added detail below verified text is never official (verifiedAll covers the source text only).
    if (n.added && e.verifiedAll) return 'supplementary';
    // verifiedAll: every node is printed verbatim in the official source.
    if (n.nodeType === 'chapter' || e.verifiedAll) return e.status;
    if (n.nodeType === 'topic' && e.verifiedTopics?.includes(n.topicSlug)) return 'official';
    return e.childStatus ?? 'draft';
  }

  sources(examId, id) {
    const n = this.getNode(id);
    return (n && this.entry(examId, n.chapterSlug)?.sources) ?? [];
  }

  difficulty(examId) {
    return this.difficultyByExam[examId] ?? 'medium';
  }

  /** Practice topic used for Library / bank / weak-topic stats. */
  practiceTopic(examId, chapterId) {
    const c = this.getNode(chapterId);
    // The chapter's own flat topic ("<subject>.<chapter>") when it has no legacy id.
    const legacyId = c.legacyTopicId ?? `${this.subjectId}.${c.slug}`;
    const legacy = topicIndex(examId).get(legacyId);
    return legacy ? { id: legacyId, name: legacy.topic.name } : { id: c.nodeId, name: c.titleEn };
  }

  publicNode(examId, n, { withCounts = true } = {}) {
    const out = {
      nodeId: n.nodeId,
      parentId: n.parentId,
      nodeType: n.nodeType,
      titleEn: n.titleEn,
      titleHi: n.titleHi,
      displayOrder: n.displayOrder,
      isSelectable: true,
      hasChildren: this.childIds(examId, n.nodeId).length > 0,
      status: this.status(examId, n.nodeId),
    };
    if (n.patterns.length) out.questionPatterns = n.patterns;
    if (n.added) out.added = true; // detail added below the verified source text
    const priority = this.priority.get(n.nodeId);
    if (priority) out.priority = priority;
    if (n.nodeType === 'chapter' && this.testDefaults[n.slug]) out.testDefaults = this.testDefaults[n.slug];
    const superseded = this.supersededBy(examId, n.nodeId);
    if (superseded) out.supersededBy = superseded;
    if (this.isRetired(n.nodeId)) {
      out.retired = true;
      const r = this.replacedBy(n.nodeId);
      if (r) out.replacedBy = r;
    }
    if (withCounts && out.hasChildren) out.conceptCount = this.leafIds(examId, n.nodeId).length;
    return out;
  }

  /** `includeSuperseded`: practice screens — their question pools stay on superseded chapters. */
  tree(examId, fromId = null, { includeSuperseded = false } = {}) {
    const build = (n) => ({
      ...this.publicNode(examId, n),
      children: this.childIds(examId, n.nodeId).map((id) => build(this.getNode(id))),
    });
    if (fromId) return this.isApplicable(examId, fromId) ? [build(this.getNode(fromId))] : null;
    return this.chapters(examId, { includeSuperseded }).map(build);
  }

  search(examId, query, { limit = 30 } = {}) {
    const q = norm(query);
    if (!q) return [];
    const hits = [];
    for (const n of this.nodes.values()) {
      if (!this.isApplicable(examId, n.nodeId) || this.supersededBy(examId, n.nodeId) || this.isRetired(n.nodeId)) continue;
      const en = norm(n.titleEn);
      const hi = norm(n.titleHi);
      const score = en.startsWith(q) || hi.startsWith(q) ? 0 : en.includes(q) || hi.includes(q) ? 1 : -1;
      if (score >= 0) hits.push({ score, depth: DEPTH[n.nodeType], n });
    }
    hits.sort((a, b) => a.score - b.score || a.depth - b.depth);
    return hits.slice(0, limit).map(({ n }) => ({
      ...this.publicNode(examId, n, { withCounts: false }),
      path: this.pathOf(n.nodeId).map((p) => ({ nodeId: p.nodeId, titleEn: p.titleEn, titleHi: p.titleHi })),
    }));
  }

  /** Selection → concepts (parents expanded, duplicates removed, invalid ids reported). */
  resolve(examId, nodeIds) {
    const invalid = [];
    const selected = [];
    for (const id of new Set(nodeIds)) (this.isApplicable(examId, id) ? selected : invalid).push(id);
    const set = new Set(selected);
    const effective = selected.filter((id) => !this.pathOf(id).slice(0, -1).some((a) => set.has(a.nodeId)));
    const conceptIds = [...new Set(effective.flatMap((id) => this.leafIds(examId, id)))];
    const byChapter = new Map();
    for (const id of conceptIds) {
      const c = this.pathOf(id)[0].nodeId;
      (byChapter.get(c) ?? byChapter.set(c, []).get(c)).push(id);
    }
    return { conceptIds, selectedIds: effective, invalid, byChapter };
  }

  /** Structural + mapping problems (empty = valid). */
  validate() {
    const problems = [...this.problems];
    const seen = new Map();
    for (const n of this.nodes.values()) {
      if (!n.titleEn || !n.titleHi) problems.push(`${n.nodeId}: missing English or Hindi title`);
      if (!/^[a-z0-9_]+$/.test(n.slug)) problems.push(`${n.nodeId}: slug must be snake_case`);
      if (this.retired.has(n.nodeId)) continue; // may share its replacement's title
      const key = `${n.parentId}|${norm(n.titleEn)}`;
      if (seen.has(key)) problems.push(`${n.nodeId}: duplicate title under ${n.parentId}`);
      seen.set(key, n.nodeId);
    }
    for (const [id, to] of this.retired) {
      if (!this.nodes.has(id)) problems.push(`retired unknown node ${id}`);
      if (to && (!this.nodes.has(to) || this.isRetired(to))) problems.push(`${id}: replacedBy ${to} is not a live node`);
    }
    for (const id of this.statusCap.keys()) if (!this.nodes.has(id)) problems.push(`statusCap unknown node ${id}`);
    for (const [id, p] of this.priority) {
      if (!this.nodes.has(id)) problems.push(`priority unknown node ${id}`);
      if (!PRIORITIES.includes(p)) problems.push(`${id}: bad priority ${p}`);
    }
    // A parent with any prioritised child must give every live child a priority.
    for (const parentId of new Set([...this.priority.keys()].map((id) => this.getNode(id)?.parentId).filter(Boolean))) {
      for (const c of this.children.get(parentId) ?? []) if (!this.retired.has(c) && !this.priority.has(c)) problems.push(`${c}: missing priority`);
    }
    for (const [slug, d] of Object.entries(this.testDefaults)) {
      if (!this.nodes.has(`${this.prefix}.${slug}`)) problems.push(`testDefaults unknown chapter ${slug}`);
      const sum = Object.values(d.levels ?? {}).reduce((a, n) => a + n, 0);
      if (d.levels && sum !== d.count) problems.push(`${slug}: testDefaults levels add up to ${sum}, not ${d.count}`);
    }
    for (const [examId, chapters] of Object.entries(this.mapping)) {
      for (const slug of Object.keys(chapters)) {
        for (const t of this.topicScope?.(examId, slug) ?? []) {
          if (!this.nodes.has(`${this.prefix}.${slug}.${t}`)) problems.push(`${examId}.${slug}: scope topic ${t} unknown`);
        }
      }
      for (const [slug, e] of Object.entries(chapters)) {
        const c = this.getNode(`${this.prefix}.${slug}`);
        if (!c) problems.push(`${examId}: unknown chapter ${slug}`);
        if (!STATUSES.includes(e.status)) problems.push(`${examId}.${slug}: bad status ${e.status}`);
        if (e.supersededBy !== undefined && !/^[a-z]{2,3}$/.test(e.supersededBy)) problems.push(`${examId}.${slug}: bad supersededBy ${e.supersededBy}`);
        if (e.status === 'official' && !e.sources?.some((s) => /^(cen|ssc|ibps|sbi)_/.test(s))) {
          problems.push(`${examId}.${slug}: official without an official notification source`);
        }
        for (const t of e.topics ?? []) if (!this.getNode(`${this.prefix}.${slug}.${t}`)) problems.push(`${examId}.${slug}: unknown topic ${t}`);
      }
    }
    return problems;
  }

  counts(examId) {
    const c = { chapters: 0, topics: 0, subtopics: 0, concepts: 0, status: { official: 0, supplementary: 0, unverified: 0, draft: 0 } };
    for (const n of this.nodes.values()) {
      if (!this.isApplicable(examId, n.nodeId) || this.isRetired(n.nodeId)) continue;
      c[{ chapter: 'chapters', topic: 'topics', subtopic: 'subtopics', concept: 'concepts' }[n.nodeType]]++;
      c.status[this.status(examId, n.nodeId)]++;
    }
    return c;
  }
}
