// Stage 1: dedicated Computer Networks subject (cn), legacy pk.computer_networks kept.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/app.js';
import { SYLLABI, crossLinks, legacySources, legacyTargets, syllabusFor, syllabusOfNode, validateAll } from '../src/data/syllabusTrees/index.js';
import { CN_CHAPTERS, CN_CROSS_LINKS, CN_LEGACY } from '../src/data/syllabusTrees/computerNetworks.js';
import { getSyllabus } from '../src/services/examService.js';
import { subjectKind } from '../src/services/quickRevision.js';

const SO = 'ibps_so_it';
const RRB = 'ibps_rrb_so_it';
const cn = SYLLABI.find((s) => s.syllabusId === 'computer_networks');
const pk = SYLLABI.find((s) => s.syllabusId === 'professional_it');
const nodes = [...cn.nodes.values()];
const kids = (id) => cn.children.get(id) ?? [];
const of = (t) => nodes.filter((n) => n.nodeType === t);
const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

test('structure: exactly 12 chapters → topics → subtopics; every subtopic is a leaf', () => {
  assert.deepEqual(cn.problems, []);
  assert.deepEqual(validateAll(), []);
  assert.equal(of('chapter').length, 12);
  assert.deepEqual(CN_CHAPTERS, ['introduction', 'models', 'physical', 'data_link', 'mac_ethernet', 'network_layer', 'routing', 'transport', 'application', 'security', 'wireless', 'devices_advanced']);
  assert.deepEqual(of('chapter').map((c) => c.titleEn), [
    'Introduction to Computer Networks', 'Network Models and Architectures', 'Physical Layer and Transmission Media',
    'Data Link Layer and Error Control', 'MAC, Ethernet and Switching', 'Network Layer and IP Addressing',
    'Routing and Routing Protocols', 'Transport Layer – TCP and UDP', 'Application Layer and Network Protocols',
    'Network Security', 'Wireless and Mobile Networks', 'Network Devices, Troubleshooting and Advanced Concepts',
  ]);
  for (const c of of('chapter')) assert.ok(kids(c.nodeId).length >= 1 && kids(c.nodeId).every((id) => cn.getNode(id).nodeType === 'topic'), c.nodeId);
  for (const t of of('topic')) assert.ok(kids(t.nodeId).length >= 1, `${t.nodeId} has subtopics`);
  for (const s of of('subtopic')) assert.equal(kids(s.nodeId).length, 0, `${s.nodeId} is a leaf`);
  assert.equal(of('concept').length, 0);
  assert.deepEqual([of('topic').length, of('subtopic').length], [70, 315]);
  const leaves = cn.chapters(SO).flatMap((c) => cn.leafIds(SO, c.nodeId));
  assert.equal(leaves.length, 315, 'every subtopic is a selectable leaf for IBPS SO IT');
  assert.ok(leaves.every((id) => cn.getNode(id).nodeType === 'subtopic'));
});

test('titles and ids: English + Devanagari Hindi everywhere, no duplicates, stable id format', () => {
  for (const n of nodes) {
    assert.ok(/[A-Za-z]/.test(n.titleEn), n.nodeId);
    assert.ok(/[ऀ-ॿ]/.test(n.titleHi), `${n.nodeId} Hindi`);
    assert.match(n.nodeId, /^cn(\.[a-z0-9_]+){1,3}$/);
  }
  assert.equal(new Set(nodes.map((n) => n.nodeId)).size, nodes.length);
  for (const [, list] of cn.children) {
    for (const lang of ['titleEn', 'titleHi']) {
      const t = list.map((id) => norm(cn.getNode(id)[lang]));
      assert.equal(new Set(t).size, t.length, `duplicate ${lang} under a parent`);
    }
  }
  // Prefix / subject id are not shared with another syllabus.
  assert.equal(SYLLABI.filter((s) => s.prefix === 'cn').length, 1);
  assert.equal(cn.version, 1, 'own syllabus version');
});

test('coverage: the agreed key Computer Networks topics are present', () => {
  const all = nodes.map((n) => n.titleEn).join(' | ').toLowerCase();
  for (const k of ['OSI', 'TCP/IP', 'topolog', 'Manchester', 'Nyquist', 'Shannon', 'Multiplexing', 'Optical Fibre', 'CRC', 'Hamming', 'Go-Back-N', 'Selective Repeat', 'ALOHA', 'CSMA/CD', 'CSMA/CA', 'Ethernet', 'Spanning Tree', 'VLAN', 'IPv4', 'IPv6', 'Subnet', 'CIDR', 'ARP', 'DHCP', 'ICMP', 'NAT', 'Dijkstra', 'Bellman-Ford', 'RIP', 'OSPF', 'BGP', 'UDP', 'Three-Way Handshake', 'Token Bucket', 'DNS', 'HTTP', 'SMTP', 'POP3', 'IMAP', 'FTP', 'SNMP', 'Firewall', 'VPN', 'IPSec', 'SSL/TLS', 'RSA', 'DDoS', '802.11', 'Bluetooth', 'GSM', '5G', 'Router', 'Gateway', 'ping', 'SDN', 'MPLS']) {
    assert.ok(all.includes(k.toLowerCase()), k);
  }
  // The example from the brief.
  assert.equal(cn.getNode('cn.introduction.fundamentals.definition').titleEn, 'Definition of Computer Network');
  assert.deepEqual(kids('cn.introduction.types').map((id) => cn.getNode(id).slug).slice(0, 7), ['pan', 'lan', 'wlan', 'can', 'man', 'wan', 'san']);
});

test('exam mapping: IBPS SO IT supplementary (ibps_spl_xv), RRB SO IT draft, nothing official, no other exam', () => {
  for (const c of cn.chapters(SO)) {
    assert.equal(cn.status(SO, c.nodeId), 'supplementary');
    assert.deepEqual(cn.sources(SO, c.nodeId), ['ibps_spl_xv']);
    for (const id of cn.leafIds(SO, c.nodeId)) assert.equal(cn.status(SO, id), 'supplementary');
  }
  for (const n of nodes) assert.notEqual(cn.status(SO, n.nodeId), 'official');
  assert.equal(cn.chapters(RRB).length, 12);
  for (const n of nodes) assert.equal(cn.status(RRB, n.nodeId), 'draft');
  assert.deepEqual(cn.examIds().sort(), [RRB, SO].sort());
  assert.equal(syllabusFor('ibps_po', 'computer_networks'), null);
  assert.equal(syllabusFor('ssc_cgl', 'computer_networks'), null);
  // Listed as a subject of both IT exams (flat syllabus), one flat topic per chapter.
  for (const e of [SO, RRB]) {
    const s = getSyllabus(e).subjects.find((x) => x.id === 'computer_networks');
    assert.ok(s, e);
    assert.deepEqual(s.topics.map((t) => t.id), CN_CHAPTERS.map((c) => `computer_networks.${c}`));
  }
  assert.equal(subjectKind({ id: 'computer_networks', name: 'Computer Networks' }), 'computer', 'Quick Revision format');
});

test('legacy chapter: hidden from IBPS SO IT navigation and search, still resolves by id; RRB unchanged', () => {
  assert.ok(!pk.chapters(SO).some((c) => c.slug === 'computer_networks'), 'no duplicate in navigation');
  // Superseded in SO IT navigation: Computer Networks (Stage 1) and OS / DBMS / Algorithms (Stage 3a-1).
  assert.equal(pk.chapters(SO).length, pk.childIds(SO, 'pk').length - 4);
  assert.deepEqual(pk.childIds(SO, 'pk').filter((id) => pk.supersededBy(SO, id)).sort(), ['pk.algorithms', 'pk.computer_networks', 'pk.dbms', 'pk.operating_systems']);
  assert.ok(!pk.search(SO, 'Subnetting').some((h) => h.nodeId.startsWith('pk.computer_networks')));
  assert.ok(cn.search(SO, 'Subnetting').some((h) => h.nodeId.startsWith('cn.network_layer.subnetting')));
  for (const id of Object.keys(CN_LEGACY)) {
    assert.ok(pk.getNode(id), id);
    assert.equal(pk.isApplicable(SO, id), true, `${id} still applicable (notes / progress / questions)`);
    assert.equal(syllabusOfNode(id, SO), pk);
  }
  assert.equal(pk.supersededBy(SO, 'pk.computer_networks.network_layer.ipv4'), 'cn');
  assert.equal(pk.publicNode(SO, pk.getNode('pk.computer_networks')).supersededBy, 'cn');
  assert.equal(pk.tree(SO, 'pk.computer_networks')[0].children.length, 5, 'direct access to the old sub-tree');
  const r = pk.resolve(SO, ['pk.computer_networks.network_layer.subnetting']);
  assert.deepEqual([r.invalid, r.conceptIds], [[], ['pk.computer_networks.network_layer.subnetting']]);
  // Status of the old chapter is unchanged.
  assert.equal(pk.status(SO, 'pk.computer_networks'), 'supplementary');
  assert.deepEqual(pk.sources(SO, 'pk.computer_networks'), ['ibps_spl_xv']);
  // RRB SO IT keeps the old chapter visible (only IBPS SO IT was asked to hide it).
  assert.equal(pk.supersededBy(RRB, 'pk.computer_networks'), null);
  assert.ok(pk.chapters(RRB).some((c) => c.slug === 'computer_networks'));
  assert.equal(pk.status(RRB, 'pk.computer_networks'), 'draft');
});

test('old → new lookup: every old node mapped, every target exists; cross-link kept in place', () => {
  const oldIds = [...pk.nodes.keys()].filter((id) => id.startsWith('pk.computer_networks'));
  assert.deepEqual(oldIds.filter((id) => !CN_LEGACY[id]), []);
  for (const [from, m] of Object.entries(CN_LEGACY)) {
    assert.ok(['exact', 'partial'].includes(m.match), from);
    for (const to of m.to) assert.ok(to === 'cn' || cn.getNode(to), `${from} → ${to}`);
  }
  assert.deepEqual(legacyTargets('pk.computer_networks.network_layer.subnetting'), { nodeId: 'pk.computer_networks.network_layer.subnetting', targets: ['cn.network_layer.subnetting'], match: 'exact' });
  assert.deepEqual(legacySources('cn.routing.algorithms'), [{ nodeId: 'pk.computer_networks.network_layer.routing', match: 'exact' }]);
  assert.equal(legacyTargets('cn.routing'), null);
  // Information Security keeps its own node; only a link to Chapter 10.
  assert.ok(pk.getNode('pk.information_security.network_security'));
  assert.equal(pk.isApplicable(SO, 'pk.information_security.network_security'), true);
  assert.deepEqual(crossLinks('pk.information_security.network_security'), ['cn.security']);
  assert.deepEqual(Object.keys(CN_CROSS_LINKS), ['pk.information_security.network_security']);
});

test('SSC and Bank basic networking syllabi unchanged', () => {
  const ck = syllabusFor('ssc_cgl', 'computer');
  if (ck) assert.ok(!ck.chapters('ssc_cgl').some((c) => c.supersededBy));
  for (const e of ['ibps_po', 'ibps_rrb_po', 'sbi_po']) {
    const bc = syllabusFor(e, 'computer');
    if (!bc) continue;
    for (const c of bc.chapters(e)) assert.equal(bc.supersededBy(e, c.nodeId), null, `${e}/${c.nodeId}`);
  }
  const rrbComputer = syllabusFor(RRB, 'computer');
  assert.ok(rrbComputer.chapters(RRB).some((c) => c.slug === 'networking'));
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

test('API: subjects, tree, old-id access and lookup endpoint', async () => {
  const subjects = await get(`/syllabus/${SO}/subjects`);
  assert.equal(subjects.status, 200);
  const s = subjects.body.subjects.find((x) => x.id === 'computer_networks');
  assert.deepEqual([s.hasTree, s.chapterCount, s.conceptCount], [true, 12, 315]);

  const tree = await get(`/syllabus/${SO}/computer_networks/tree`);
  assert.equal(tree.status, 200);
  assert.equal(tree.body.nodes.length, 12);
  assert.equal(tree.body.nodes[0].children[0].children[0].nodeId, 'cn.introduction.fundamentals.definition');
  assert.equal(tree.body.nodes[0].children[0].children[0].titleHi, 'कंप्यूटर नेटवर्क की परिभाषा');

  const pkTree = await get(`/syllabus/${SO}/professional_it/tree`);
  assert.ok(!pkTree.body.nodes.some((n) => n.nodeId === 'pk.computer_networks'));
  const old = await get(`/syllabus/${SO}/professional_it/tree?nodeId=pk.computer_networks.network_layer`);
  assert.equal(old.status, 200, 'old id still opens');
  assert.equal(old.body.nodes[0].supersededBy, 'cn');

  const lookup = await get('/syllabus/legacy/pk.computer_networks.data_link.mac');
  assert.deepEqual([lookup.status, lookup.body.targets, lookup.body.match], [200, ['cn.mac_ethernet.multiple_access'], 'exact']);
  const back = await get('/syllabus/legacy/cn.data_link.arq');
  assert.deepEqual(back.body.sources, [{ nodeId: 'pk.computer_networks.data_link.flow_control', match: 'exact' }]);
  const link = await get('/syllabus/legacy/pk.information_security.network_security');
  assert.deepEqual(link.body.crossLinks, ['cn.security']);
  assert.equal((await get('/syllabus/legacy/pk.nope.nothing')).status, 404);
});
