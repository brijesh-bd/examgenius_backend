// Professional Knowledge (IT) → Computer Networks: 18 chapters,
// bilingual titles, priority, supplementary status, stable ids, test defaults. No database.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { chapterTestDefaults, subjectSuperseded, syllabusFor } from '../src/data/syllabusTrees/index.js';
import { auditSubject } from '../src/services/syllabusAudit.js';

const EXAMS = ['ibps_so_it', 'ibps_rrb_so_it'];
const VH = 'very_high';
const H = 'high';
const MD = 'medium';
const CHAPTERS = [
  ['introduction', MD, 10], ['network_types', MD, 10], ['osi', VH, 13], ['tcpip', VH, 10],
  ['transmission', MD, 16], ['data_link', H, 14], ['devices_switching', H, 15], ['mac_ethernet', H, 14],
  ['ip_addressing', VH, 14], ['network_layer', H, 13], ['routing', VH, 15], ['transport_layer', VH, 15],
  ['udp', H, 10], ['application_layer', VH, 15], ['security', H, 22], ['wireless', MD, 14], ['performance', MD, 15], ['management', MD, 16],
];

for (const examId of EXAMS) {
  test(`${examId}: Computer Networks has 18 chapters in order with priority`, () => {
    const pk = syllabusFor(examId, 'professional_it');
    const [ch] = pk.tree(examId, 'pk.computer_networks');
    assert.equal(ch.titleHi, 'कंप्यूटर नेटवर्क');
    assert.equal(ch.status, 'supplementary');
    assert.ok(['gate_cs_2026', 'pyq_ibps_it'].every((s) => pk.sources(examId, 'pk.computer_networks').includes(s)));
    assert.deepEqual(ch.children.map((c) => c.nodeId.split('.')[2]), CHAPTERS.map(([s]) => s));
    for (const [i, c] of ch.children.entries()) {
      assert.equal(c.priority, CHAPTERS[i][1], c.nodeId);
      assert.equal(c.children.length, CHAPTERS[i][2], c.nodeId);
      for (const n of [c, ...c.children]) assert.ok(n.titleEn && /[ऀ-ॿ]/.test(n.titleHi), n.nodeId);
    }
    assert.deepEqual(ch.testDefaults, { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } });
    assert.equal(chapterTestDefaults(examId, 'professional_it.networking')?.count, 40);
  });

  test(`${examId}: audit clean; earlier subjects listed once`, () => {
    const a = auditSubject(examId, 'professional_it');
    const mine = (x) => x.nodeId.startsWith('pk.computer_networks');
    assert.deepEqual(a.problems, []);
    for (const k of ['titleProblems', 'chaptersWithoutTopics', 'topicsWithoutSubtopics', 'repeatsParentTitle']) assert.deepEqual(a[k].filter(mine), [], k);
    assert.deepEqual(a.duplicates.filter((d) => d.nodeIds.some((id) => id.startsWith('pk.computer_networks'))), []);
    const ids = syllabusFor(examId, 'professional_it').chapters(examId).map((c) => c.nodeId);
    assert.equal(ids.filter((id) => id === 'pk.digital_logic').length, 1);
    for (const c of ['pk.computer_networks', 'pk.dbms', 'pk.operating_systems', 'pk.compiler_design', 'pk.theory_of_computation', 'pk.algorithms', 'pk.coa', 'pk.programming_ds', 'pk.digital_logic']) assert.equal(ids.filter((id) => id === c).length, 1, c);
  });
}

test('Computer Networks: old ids resolve; the dedicated cn subject is superseded, not removed', () => {
  for (const examId of EXAMS) {
    const pk = syllabusFor(examId, 'professional_it');
    assert.equal(pk.supersededBy(examId, 'pk.computer_networks'), null);
    assert.equal(subjectSuperseded(examId, 'computer_networks'), true);
    const db = syllabusFor(examId, 'computer_networks');
    assert.ok(db.isApplicable(examId, db.chapters(examId, { includeSuperseded: true })[0].nodeId), 'db ids still resolve');
  }
  const pk = syllabusFor('ibps_so_it', 'professional_it');
  for (const id of ['pk.computer_networks.data_link.framing', 'pk.computer_networks.network_layer.ipv4', 'pk.computer_networks.transport_layer.tcp_flow', 'pk.computer_networks.network_layer.arp_dhcp_icmp']) {
    assert.ok(pk.isApplicable('ibps_so_it', id) && !pk.isRetired(id), id);
  }
  assert.equal(pk.replacedBy('pk.computer_networks.layering.switching'), 'pk.computer_networks.devices_switching.packet_switching');
  assert.equal(pk.replacedBy('pk.computer_networks.network_layer.routing'), 'pk.computer_networks.routing');
});
