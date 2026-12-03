# ExamGenius AI — Syllabus and Learning Architecture: Final Report

Date: 2026-12-03 · Branch: `feature/mock-tests-quick-revision` (backend and Flutter)
All numbers in the appendix are generated from the code (`syllabusTrees`, `syllabusAudit`), not typed by hand.

## Results at a glance

| Check | Result |
|---|---|
| Backend tests (`npm test`) | **284 / 284 passed**, 0 failed, 0 skipped |
| Flutter `flutter analyze` | **No issues** |
| Flutter tests (`flutter test`) | **180 / 180 passed** |
| Syllabus validation (`validateAll`) | **0 problems** (duplicate ids, orphans, titles, mappings, retired/replacedBy, scope) |
| Audit across 136 exam × subject trees | 0 structural problems · 0 title problems · 0 unknown sources |
| Database | **Not yet synced** (see 17) |

## 1. Subject-wise syllabus

One master library per subject, reused by every exam through its own mapping. Library sizes are in Appendix A; exam-wise counts in Appendix B. Work done in this project:

| Stage | Subject(s) | Change |
|---|---|---|
| 5 | General Awareness | v2: 18 Static GK chapters; History, Geography, Polity (40 headings), Economics (30 headings) deepened; 15 Current Affairs categories; 42 shallow leaves retired (ids kept) |
| 4 | SSC JE (Civil, Electrical, Mechanical) | 421 supplementary subtopics under the 124 official topics |
| 7 | SSC Mathematics, SSC Reasoning, English | supplementary units under the official SSC headings; English grammar-rules chapter |
| 7 | Professional IT | Cloud, Web Technologies, Software Engineering, Cyber Security deepened (373 → 409 nodes) |
| — | Computer Networks, OS, DBMS, Data Structures, Algorithms, Statistics, Physics, Chemistry, Biology, Railway Maths, Railway Reasoning, Banking libraries | audited; unchanged (already complete for their approved scope) |

## 2–4. SSC, Railway and Banking exam-wise coverage

Appendix B lists every exam × subject: chapters, topics, final units and the official / supplementary / unverified / draft split. Key rules applied:

- **SSC**: notice headings are `official`; all detail added below them is `supplementary`. SSC JE trees map to SSC JE only.
- **Railway**: no RRB notification text could be verified for most exams, so Railway nodes stay `unverified`/`draft` (Station Master uses the CEN 08/2026 headings verbatim). No SSC engineering trees were mapped to RRB JE. General Science and Basic Science & Engineering stay separate.
- **Banking**: Prelims and Mains keep separate mappings; Computer only where prescribed. IBPS SO IT is `supplementary` (`ibps_spl_xv`); IBPS RRB SO IT stays `draft`.

## 5–9. General Awareness hierarchies

Appendix D–H print the live trees (chapter → topics, with unit counts):

- **Static GK** (D): exactly 18 chapters, each with topics and final units. Scoped per exam: SSC and higher Railway papers get all 18; RRB Group D and Technician III get 15; IBPS/SBI get 13 (banking-relevant static facts).
- **History** (E): Ancient, Medieval, Modern with every period the spec lists; World History added and capped at `supplementary`.
- **Geography** (F): Physical, India (physical, economic, human), World, Environment.
- **Indian Polity** (G): all 40 headings (Constitution, Government, Judiciary, Bodies, Elections, Governance).
- **Economics** (H): all 30 headings.

General Science stays in its own libraries (Physics, Chemistry, Biology and the Railway General Science library) — see 11.

## 10. Current Affairs system

- Collection `current_affairs`, kept apart from the syllabus tree. Hierarchy Year → Month → Week (1–5) → Category (15, Appendix I) → Topic → item.
- Default view: latest **six months**. Older months move to an **archive**, still readable; there is no delete route (rejection is a status).
- Each item: publication date, EN + optional HI (Hindi falls back to English and says so), key facts, exam relevance (railway/ssc/banking), one or more **https sources** (primary sources such as gov.in, PIB and RBI are marked).
- **No invented content**: items come only from admin ingestion and stay hidden from students until an admin **verifies** them. Duplicates (same normalised URL, or same title on the same date) are rejected. Future dates are rejected.
- API: `GET /current-affairs` (filters month, week, category, topic, search, exam, language, paging), `GET /current-affairs/months`, `GET /current-affairs/categories`, admin `POST /admin/current-affairs`, `GET /admin/current-affairs`, `POST /admin/current-affairs/:id/review`.
- App: Home tile → Current Affairs screen (six-month chips, week chips, category filters, search, archive sheet, sources with copy-link).
- **Not built**: automatic import from PIB/RBI feeds, weekly/monthly/six-month compilations and revision quizzes from verified items, an in-app admin ingestion screen. The collection is empty until items are ingested.

## 11. Physics, Chemistry and Biology

Audited and unchanged: Railway General Science library 444 nodes (310 units); Physics 348 nodes (250 units), Chemistry 276 (194), Biology 310 (216). Existing ids and mappings preserved; no library was shortened.

## 12. Mathematics, Reasoning and English

- SSC Mathematics 47 → 121 nodes: Trains, Boats and Streams, Relative Speed, Pipes and Cisterns, Simplification, Approximation, Data Interpretation (tables, bar/line, pie), CI–SI difference and more.
- SSC Reasoning 73 → 169 nodes: all 29 text-based chapters got topics and subtopics (Alphabet Series, Mathematical Operations, Ranking and Seating, Syllogism, Assumptions/Arguments, Data Sufficiency, Puzzles, Direction, Calendar, Clock, Input–Output…). Figure-only chapters left as they are (hidden from text practice).
- English 69 → 86 nodes: Grammar Rules chapter (parts of speech, tenses, articles, prepositions, subject–verb agreement, comparison, conditionals, question tags, clauses, non-finites) plus spelling, phrasal verbs, author's purpose, grammar/vocabulary cloze.
- Railway Maths (504 nodes) and Railway Reasoning (257) already covered the spec; banking libraries unchanged because the missing spec headings (e.g. Geometry, Non-verbal) are not in banking syllabi.

## 13. IT subjects

Dedicated subjects: Computer Networks 397, Operating Systems 246, DBMS 187, Data Structures 125, Algorithms 109 nodes. Inside Professional IT (409): COA, Programming/Java OOP, Software Engineering, Web Technologies, Cyber Security, Cloud Computing and the banking-IT chapters. Computer Networks invariants verified by tests: exactly 12 chapters, 397 nodes, all legacy ids resolve, old chapter `supersededBy: 'cn'`, Network Security kept in place with the Chapter 10 cross-link, SSC and Bank basic networking unchanged.

## 14. Counts

Appendix A (per library: chapters, topics, subtopics, concepts, total) and Appendix B (per exam × subject: chapters, topics, final units).

## 15. Official versus supplementary

Totals over all exams (node × exam): see Appendix C. Rules enforced by tests: nodes added in this project are **never** `official`; official status needs an official notification source (`cen_`, `ssc_`, `ibps_`, `sbi_`); coaching sites (Adda247, Oliveboard, Testbook, PW) are secondary references only.

## 16. Missing and unverified content

- Railway syllabi (except Station Master) are not verified against an official RRB notification: `unverified`/`draft`.
- Station Master Mental Ability: 4 official CEN headings have no topics (Analogy, Series Completion, Coding-Decoding, Ranking/Arrangement).
- Appendix K: 287 topics have units directly under them (allowed by the engine); 72 repeated titles within a chapter and 107 child-repeats-parent titles to review in the Admin Audit (some come from the Stage 7 Reasoning additions).
- Current Affairs has no content yet (see 10).

## 17. Database migration summary

- **Approach**: no bulk delete. Syllabus changes are in-place deepening (`additions`) with stable ids; replaced nodes are **retired** (kept, still resolve, `replacedBy`), never removed. `npm run syllabus` is idempotent and never deletes (removed nodes → `isActive:false`, old versions → history); only retired nodes carry new fields, so other nodes' content hashes do not change.
- **New collection**: `current_affairs` (indexes created at start-up).
- **Not run yet**: the database sync for GA v2, Stage 4 and Stage 7. Before running: `node scripts/syllabus-backup.js`, then `npm run syllabus`. Rollback = restore that backup (the code changes are separate git commits).
- User data (progress, bookmarks, notes, Library, question bank, mock and practice history, subscriptions) is not modified by any change. Old notes on nodes that became parents stay readable.

## 18. Files changed

Backend (since `0fe7b43`): 25 files, +2963 / −253 — `src/app.js`, `src/config.js`, `src/db.js`, `src/server.js`; syllabus: `engine.js`, `index.js`, `generalAwarenessAdditions.js`, `coreAdditions.js`, `sscJeAdditions.js`; services: `currentAffairs.js`, `syllabusAudit.js`, `notesCache.js`, `notesStore.js`, `notesStream.js`, `mockTests.js`, `subscription.js`, `syllabusStore.js`; tests: `generalAwarenessV2`, `currentAffairs`, `coreSubjects`, `syllabusAudit`, plus updates to `api`, `mock`, `notesStream`; `reports/syllabus-coverage.json`.

Flutter (since `31d4736`): 30 files, +2517 / −117 — new features `current_affairs/` and `admin_audit/`; single-leaf Create Practice (`question_generator_providers.dart`, `preparation_screen.dart`); routes, colours, dashboard tile, profile entry, mock limit dialog, subscription limit kind; EN + HI strings; tests `current_affairs_test`, `syllabus_audit_test` and updated `concept_hierarchy`, `dashboard_layout`, `preparation_screen`, `question_generator`, `subscription` tests.

## 19. Backend test results

`npm test` on 2026-12-03: **284 tests, 284 passed, 0 failed, 0 skipped** (~39 s), against a local MongoDB.

## 20. Flutter test results

`flutter analyze`: **No issues found**. `flutter test`: **180 tests, all passed**. Covers single-leaf selection (parents not selectable, one leaf replaces another), Current Affairs (six months, filters, Hindi at 320 px), Admin Audit (overview, filters, detail, Hindi), mock daily limit mapping, plus the existing suites.

## 21. Remaining issues and limitations

1. Database sync not yet run (17).
2. Current Affairs: no automatic source import, no compilations or revision quizzes from items, no in-app ingestion screen; empty until items are added.
3. Free plan now has **2 mock tests per day** (`FREE_MOCKS_PER_DAY`); before, mocks were unlimited.
4. Custom mock tests still let a student combine several subjects/chapters (test assembly). Not restricted to one leaf pending your decision.
5. Railway syllabi remain unverified until official RRB notification text is checked.
6. Engine depth is four levels, so General Awareness is Section → Chapter → Topic → Unit (the spec's Subject level is the subject itself).
7. About 40 SSC Reasoning/Maths units and the 124 SSC JE topics became parents; saved notes on them remain readable, but new selections use the new units.
8. Review list in the Admin Audit: repeated and echoed titles (16).
9. `geminiClient.js`, `quickRevision.js` and `test/geminiOverload.test.js` contain uncommitted changes that were not part of this work.

---

# Appendix (generated)

## A. Library sizes (all node types, whole master library)
| Library | Subject | Chapters | Topics | Subtopics | Concepts | Total nodes |
|---|---|---:|---:|---:|---:|---:|
| railway_math | Mathematics | 27 | 73 | 91 | 313 | 504 |
| railway_reasoning | General Intelligence & Reasoning | 21 | 72 | 8 | 156 | 257 |
| railway_general_awareness | General Awareness | 9 | 50 | 173 | 550 | 782 |
| railway_general_science | General Science | 3 | 37 | 94 | 310 | 444 |
| station_master_science_math | sm_science_math | 2 | 6 | 0 | 30 | 38 |
| station_master_logical | sm_logical | 2 | 0 | 0 | 11 | 13 |
| station_master_mental | sm_mental | 4 | 0 | 0 | 0 | 4 |
| ssc_quant | Mathematics | 7 | 40 | 0 | 74 | 121 |
| ssc_reasoning | General Intelligence & Reasoning | 45 | 40 | 66 | 18 | 169 |
| english | english | 6 | 25 | 10 | 45 | 86 |
| ssc_computer | computer | 4 | 0 | 0 | 19 | 23 |
| ssc_statistics | statistics | 12 | 35 | 112 | 0 | 159 |
| ssc_finance_economics | finance_economics | 2 | 12 | 0 | 7 | 21 |
| ssc_je_civil | je_civil | 13 | 54 | 171 | 0 | 238 |
| ssc_je_electrical | je_electrical | 11 | 29 | 103 | 0 | 143 |
| ssc_je_mechanical | je_mechanical | 11 | 41 | 147 | 0 | 199 |
| bank_quant | Mathematics | 22 | 41 | 4 | 87 | 154 |
| bank_reasoning | General Intelligence & Reasoning | 13 | 25 | 0 | 47 | 85 |
| bank_hindi | hindi | 5 | 19 | 0 | 12 | 36 |
| bank_awareness | banking_awareness | 8 | 19 | 0 | 53 | 80 |
| bank_computer | computer | 8 | 17 | 0 | 28 | 53 |
| professional_it | professional_it | 28 | 88 | 5 | 288 | 409 |
| computer_networks | computer_networks | 12 | 70 | 315 | 0 | 397 |
| physics | Physics | 21 | 77 | 250 | 0 | 348 |
| chemistry | Chemistry | 18 | 64 | 194 | 0 | 276 |
| biology | Biology | 22 | 72 | 216 | 0 | 310 |
| operating_systems | operating_systems | 17 | 52 | 177 | 0 | 246 |
| dbms | dbms | 14 | 43 | 130 | 0 | 187 |
| data_structures | data_structures | 11 | 30 | 84 | 0 | 125 |
| algorithms | algorithms | 11 | 24 | 74 | 0 | 109 |

## B. Railway: exam-wise coverage (student-visible tree)
| Exam | Subject | Chapters | Topics | Final units | Official | Supplementary | Unverified | Draft |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| RRB NTPC | Mathematics | 26 | 71 | 306 | 0 | 0 | 21 | 471 |
| RRB NTPC | General Intelligence & Reasoning | 20 | 65 | 146 | 0 | 0 | 15 | 224 |
| RRB NTPC | General Awareness | 9 | 47 | 502 | 0 | 0 | 9 | 722 |
| RRB Group D | Mathematics | 27 | 73 | 313 | 0 | 0 | 22 | 482 |
| RRB Group D | General Intelligence & Reasoning | 20 | 67 | 148 | 0 | 0 | 17 | 226 |
| RRB Group D | General Awareness | 8 | 41 | 484 | 0 | 0 | 5 | 694 |
| RRB Group D | General Science | 3 | 37 | 310 | 0 | 0 | 3 | 441 |
| RRB Group D | Physics | 21 | 77 | 250 | 0 | 29 | 19 | 300 |
| RRB Group D | Chemistry | 18 | 64 | 194 | 0 | 50 | 15 | 211 |
| RRB Group D | Biology | 22 | 72 | 216 | 0 | 0 | 22 | 288 |
| RRB ALP | Mathematics | 27 | 73 | 313 | 0 | 0 | 20 | 484 |
| RRB ALP | General Intelligence & Reasoning | 19 | 65 | 146 | 0 | 0 | 17 | 221 |
| RRB ALP | General Science | 3 | 37 | 310 | 0 | 0 | 3 | 441 |
| RRB ALP | Physics | 21 | 77 | 250 | 0 | 29 | 19 | 300 |
| RRB ALP | Chemistry | 18 | 64 | 194 | 0 | 50 | 15 | 211 |
| RRB ALP | Biology | 22 | 72 | 216 | 0 | 0 | 22 | 288 |
| RRB JE | Mathematics | 27 | 73 | 313 | 0 | 0 | 20 | 484 |
| RRB JE | General Intelligence & Reasoning | 19 | 65 | 146 | 0 | 0 | 17 | 221 |
| RRB JE | General Awareness | 8 | 44 | 498 | 0 | 0 | 8 | 715 |
| RRB JE | General Science | 3 | 37 | 310 | 0 | 0 | 3 | 441 |
| RRB JE | Physics | 21 | 77 | 250 | 0 | 29 | 19 | 300 |
| RRB JE | Chemistry | 18 | 64 | 194 | 0 | 50 | 15 | 211 |
| RRB JE | Biology | 22 | 72 | 216 | 0 | 0 | 22 | 288 |
| RRB Technician Grade I Signal | Mathematics | 27 | 73 | 313 | 0 | 0 | 0 | 504 |
| RRB Technician Grade I Signal | General Intelligence & Reasoning | 19 | 65 | 146 | 0 | 0 | 17 | 221 |
| RRB Technician Grade I Signal | General Awareness | 8 | 44 | 498 | 0 | 0 | 8 | 715 |
| RRB Technician Grade III | Mathematics | 27 | 73 | 313 | 0 | 0 | 0 | 504 |
| RRB Technician Grade III | General Intelligence & Reasoning | 19 | 65 | 146 | 0 | 0 | 17 | 221 |
| RRB Technician Grade III | General Awareness | 6 | 31 | 275 | 0 | 0 | 5 | 419 |
| RRB Technician Grade III | General Science | 1 | 7 | 65 | 0 | 0 | 1 | 92 |
| RRB Station Master | sm_science_math | 2 | 6 | 33 | 38 | 0 | 0 | 0 |
| RRB Station Master | sm_logical | 2 | 0 | 11 | 13 | 0 | 0 | 0 |
| RRB Station Master | sm_mental | 4 | 0 | 4 | 4 | 0 | 0 | 0 |

## B. SSC: exam-wise coverage (student-visible tree)
| Exam | Subject | Chapters | Topics | Final units | Official | Supplementary | Unverified | Draft |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| SSC CGL | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC CGL | Mathematics | 7 | 31 | 73 | 38 | 65 | 0 | 0 |
| SSC CGL | General Intelligence & Reasoning | 29 | 33 | 69 | 29 | 102 | 0 | 0 |
| SSC CGL | english | 4 | 16 | 47 | 18 | 49 | 0 | 0 |
| SSC CGL | computer | 4 | 0 | 19 | 23 | 0 | 0 | 0 |
| SSC CGL | statistics | 12 | 35 | 112 | 12 | 147 | 0 | 0 |
| SSC CGL | finance_economics | 2 | 12 | 18 | 21 | 0 | 0 | 0 |
| SSC CHSL | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC CHSL | Mathematics | 7 | 30 | 72 | 37 | 65 | 0 | 0 |
| SSC CHSL | General Intelligence & Reasoning | 18 | 22 | 46 | 18 | 68 | 0 | 0 |
| SSC CHSL | english | 4 | 16 | 47 | 18 | 49 | 0 | 0 |
| SSC CHSL | computer | 4 | 0 | 19 | 23 | 0 | 0 | 0 |
| SSC MTS | General Awareness | 6 | 26 | 371 | 7 | 520 | 0 | 0 |
| SSC MTS | Mathematics | 5 | 18 | 43 | 23 | 37 | 0 | 0 |
| SSC MTS | General Intelligence & Reasoning | 10 | 15 | 30 | 10 | 45 | 0 | 0 |
| SSC MTS | english | 4 | 16 | 47 | 8 | 59 | 0 | 0 |
| SSC GD | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC GD | Mathematics | 3 | 16 | 44 | 16 | 44 | 0 | 0 |
| SSC GD | General Intelligence & Reasoning | 8 | 12 | 24 | 8 | 36 | 0 | 0 |
| SSC GD | english | 4 | 16 | 47 | 2 | 65 | 0 | 0 |
| SSC CPO | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC CPO | Mathematics | 7 | 28 | 68 | 35 | 61 | 0 | 0 |
| SSC CPO | General Intelligence & Reasoning | 29 | 33 | 69 | 29 | 102 | 0 | 0 |
| SSC CPO | english | 4 | 16 | 47 | 12 | 55 | 0 | 0 |
| SSC JE (Civil, Electrical, Mechanical) | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC JE (Civil, Electrical, Mechanical) | General Intelligence & Reasoning | 9 | 11 | 25 | 9 | 36 | 0 | 0 |
| SSC JE (Civil, Electrical, Mechanical) | je_civil | 13 | 54 | 171 | 67 | 171 | 0 | 0 |
| SSC JE (Civil, Electrical, Mechanical) | je_electrical | 11 | 29 | 103 | 40 | 103 | 0 | 0 |
| SSC JE (Civil, Electrical, Mechanical) | je_mechanical | 11 | 41 | 147 | 52 | 147 | 0 | 0 |
| SSC Stenographer Grade 'C' & 'D' | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC Stenographer Grade 'C' & 'D' | General Intelligence & Reasoning | 9 | 11 | 25 | 9 | 36 | 0 | 0 |
| SSC Stenographer Grade 'C' & 'D' | english | 4 | 16 | 47 | 6 | 61 | 0 | 0 |
| SSC Selection Post (Matriculation) | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC Selection Post (Matriculation) | Mathematics | 4 | 17 | 47 | 18 | 47 | 0 | 0 |
| SSC Selection Post (Matriculation) | General Intelligence & Reasoning | 6 | 7 | 17 | 6 | 24 | 0 | 0 |
| SSC Selection Post (Matriculation) | english | 4 | 16 | 47 | 6 | 61 | 0 | 0 |
| SSC Selection Post (Higher Secondary) | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC Selection Post (Higher Secondary) | Mathematics | 7 | 29 | 71 | 36 | 64 | 0 | 0 |
| SSC Selection Post (Higher Secondary) | General Intelligence & Reasoning | 18 | 22 | 46 | 18 | 68 | 0 | 0 |
| SSC Selection Post (Higher Secondary) | english | 4 | 16 | 47 | 18 | 49 | 0 | 0 |
| SSC Selection Post (Graduation) | General Awareness | 9 | 47 | 502 | 8 | 723 | 0 | 0 |
| SSC Selection Post (Graduation) | Mathematics | 7 | 28 | 68 | 35 | 61 | 0 | 0 |
| SSC Selection Post (Graduation) | General Intelligence & Reasoning | 29 | 33 | 69 | 29 | 102 | 0 | 0 |
| SSC Selection Post (Graduation) | english | 4 | 16 | 47 | 8 | 59 | 0 | 0 |

## B. Banking: exam-wise coverage (student-visible tree)
| Exam | Subject | Chapters | Topics | Final units | Official | Supplementary | Unverified | Draft |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| IBPS PO | General Awareness | 6 | 33 | 324 | 0 | 487 | 0 | 0 |
| IBPS PO | english | 6 | 25 | 56 | 0 | 86 | 0 | 0 |
| IBPS PO | Mathematics | 21 | 40 | 85 | 0 | 150 | 0 | 0 |
| IBPS PO | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| IBPS PO | banking_awareness | 8 | 19 | 53 | 0 | 80 | 0 | 0 |
| IBPS PO | computer | 2 | 3 | 7 | 0 | 12 | 0 | 0 |
| IBPS Clerk | General Awareness | 6 | 33 | 324 | 0 | 487 | 0 | 0 |
| IBPS Clerk | english | 5 | 22 | 53 | 0 | 80 | 0 | 0 |
| IBPS Clerk | Mathematics | 20 | 38 | 83 | 0 | 145 | 0 | 0 |
| IBPS Clerk | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| IBPS Clerk | banking_awareness | 8 | 19 | 53 | 0 | 80 | 0 | 0 |
| IBPS RRB PO | General Awareness | 6 | 33 | 324 | 0 | 487 | 0 | 0 |
| IBPS RRB PO | english | 5 | 22 | 53 | 0 | 80 | 0 | 0 |
| IBPS RRB PO | Mathematics | 21 | 40 | 85 | 0 | 150 | 0 | 0 |
| IBPS RRB PO | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| IBPS RRB PO | hindi | 5 | 19 | 22 | 0 | 36 | 0 | 0 |
| IBPS RRB PO | banking_awareness | 8 | 19 | 53 | 0 | 80 | 0 | 0 |
| IBPS RRB PO | computer | 8 | 17 | 32 | 0 | 53 | 0 | 0 |
| IBPS RRB Clerk | General Awareness | 6 | 33 | 324 | 0 | 487 | 0 | 0 |
| IBPS RRB Clerk | english | 5 | 22 | 53 | 0 | 80 | 0 | 0 |
| IBPS RRB Clerk | Mathematics | 20 | 38 | 83 | 0 | 145 | 0 | 0 |
| IBPS RRB Clerk | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| IBPS RRB Clerk | hindi | 5 | 19 | 22 | 0 | 36 | 0 | 0 |
| IBPS RRB Clerk | banking_awareness | 8 | 19 | 53 | 0 | 80 | 0 | 0 |
| IBPS RRB Clerk | computer | 8 | 17 | 32 | 0 | 53 | 0 | 0 |
| IBPS SO IT Officer | english | 5 | 22 | 53 | 0 | 80 | 0 | 0 |
| IBPS SO IT Officer | Mathematics | 19 | 36 | 77 | 0 | 136 | 0 | 0 |
| IBPS SO IT Officer | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| IBPS SO IT Officer | professional_it | 28 | 88 | 288 | 0 | 409 | 0 | 0 |
| IBPS SO IT Officer | computer_networks | 12 | 70 | 315 | 0 | 397 | 0 | 0 |
| IBPS SO IT Officer | operating_systems | 17 | 52 | 177 | 0 | 246 | 0 | 0 |
| IBPS SO IT Officer | dbms | 14 | 43 | 130 | 0 | 187 | 0 | 0 |
| IBPS SO IT Officer | data_structures | 11 | 30 | 84 | 0 | 125 | 0 | 0 |
| IBPS SO IT Officer | algorithms | 11 | 24 | 74 | 0 | 109 | 0 | 0 |
| IBPS RRB Officer Scale-II (IT) | General Awareness | 6 | 33 | 324 | 0 | 0 | 0 | 487 |
| IBPS RRB Officer Scale-II (IT) | english | 5 | 22 | 53 | 0 | 0 | 0 | 80 |
| IBPS RRB Officer Scale-II (IT) | Mathematics | 19 | 36 | 77 | 0 | 0 | 0 | 136 |
| IBPS RRB Officer Scale-II (IT) | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 0 | 0 | 85 |
| IBPS RRB Officer Scale-II (IT) | hindi | 5 | 19 | 22 | 0 | 0 | 0 | 36 |
| IBPS RRB Officer Scale-II (IT) | banking_awareness | 8 | 19 | 53 | 0 | 0 | 0 | 80 |
| IBPS RRB Officer Scale-II (IT) | computer | 8 | 17 | 32 | 0 | 0 | 0 | 53 |
| IBPS RRB Officer Scale-II (IT) | professional_it | 28 | 88 | 288 | 0 | 0 | 0 | 409 |
| IBPS RRB Officer Scale-II (IT) | computer_networks | 12 | 70 | 315 | 0 | 0 | 0 | 397 |
| IBPS RRB Officer Scale-II (IT) | operating_systems | 17 | 52 | 177 | 0 | 0 | 0 | 246 |
| IBPS RRB Officer Scale-II (IT) | dbms | 14 | 43 | 130 | 0 | 0 | 0 | 187 |
| IBPS RRB Officer Scale-II (IT) | data_structures | 11 | 30 | 84 | 0 | 0 | 0 | 125 |
| IBPS RRB Officer Scale-II (IT) | algorithms | 11 | 24 | 74 | 0 | 0 | 0 | 109 |
| SBI PO | General Awareness | 6 | 33 | 324 | 0 | 487 | 0 | 0 |
| SBI PO | english | 6 | 25 | 56 | 0 | 86 | 0 | 0 |
| SBI PO | Mathematics | 21 | 40 | 85 | 0 | 150 | 0 | 0 |
| SBI PO | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| SBI PO | banking_awareness | 8 | 19 | 53 | 0 | 80 | 0 | 0 |
| SBI PO | computer | 8 | 17 | 32 | 0 | 53 | 0 | 0 |
| SBI Clerk | General Awareness | 6 | 33 | 324 | 0 | 487 | 0 | 0 |
| SBI Clerk | english | 5 | 22 | 53 | 0 | 80 | 0 | 0 |
| SBI Clerk | Mathematics | 20 | 38 | 83 | 0 | 145 | 0 | 0 |
| SBI Clerk | General Intelligence & Reasoning | 13 | 25 | 47 | 0 | 85 | 0 | 0 |
| SBI Clerk | banking_awareness | 8 | 19 | 53 | 0 | 80 | 0 | 0 |
| SBI Clerk | computer | 8 | 17 | 32 | 0 | 53 | 0 | 0 |

## C. Status totals (node × exam, all exams)
Official 871 · Supplementary 16761 · Unverified 396 · Draft 13770

## D. Static GK: 18 chapters (chapter → topics; leaf counts in brackets)
- Indian Art and Culture / भारतीय कला और संस्कृति
  - Classical Dances / शास्त्रीय नृत्य (2)
  - Folk Dances / लोक नृत्य (2)
  - Indian Music / भारतीय संगीत (2)
  - Musical Instruments / वाद्य यंत्र (2)
  - Indian Paintings / भारतीय चित्रकला (2)
  - Indian Architecture / भारतीय स्थापत्य (2)
  - Festivals and Fairs / त्योहार और मेले (2)
  - Languages and Literature / भाषाएँ और साहित्य (2)
- Indian Geography – Static Facts / भारतीय भूगोल – स्थिर तथ्य
  - Largest, Longest and Highest in India / भारत में सबसे बड़ा, लंबा और ऊँचा (2)
  - Rivers, Lakes and Waterfalls / नदियाँ, झीलें और जलप्रपात (2)
  - Nicknames and Places / उपनाम और स्थान (2)
- World Geography – Static Facts / विश्व भूगोल – स्थिर तथ्य
  - Largest, Longest and Highest in the World / विश्व में सबसे बड़ा, लंबा और ऊँचा (2)
  - Country Facts / देश संबंधी तथ्य (3)
- Indian History – Important Static Facts / भारतीय इतिहास – महत्वपूर्ण स्थिर तथ्य
  - Important Battles / महत्वपूर्ण युद्ध (2)
  - Dynasties, Founders and Capitals / राजवंश, संस्थापक और राजधानियाँ (2)
  - Freedom Movement Facts / स्वतंत्रता आंदोलन तथ्य (2)
- Indian Polity – Static GK / भारतीय राजव्यवस्था – स्थिर सामान्य ज्ञान
  - Firsts in Indian Polity / भारतीय राजव्यवस्था में प्रथम (2)
  - National Symbols of India / भारत के राष्ट्रीय प्रतीक (2)
- Indian Economy – Static GK / भारतीय अर्थव्यवस्था – स्थिर सामान्य ज्ञान
  - Headquarters and Heads / मुख्यालय और प्रमुख (2)
  - Economic Facts / आर्थिक तथ्य (2)
- Important National Institutions and Organizations / महत्वपूर्ण राष्ट्रीय संस्थान और संगठन
  - Research Institutes / अनुसंधान संस्थान (2)
  - National Bodies and Headquarters / राष्ट्रीय निकाय और मुख्यालय (2)
- International Organizations / अंतर्राष्ट्रीय संगठन
  - United Nations / संयुक्त राष्ट्र (2)
  - Regional and Global Groupings / क्षेत्रीय और वैश्विक समूह (3)
- Important Days and Dates / महत्वपूर्ण दिवस और तिथियाँ
  - National Days / राष्ट्रीय दिवस (2)
  - International Days / अंतर्राष्ट्रीय दिवस (2)
  - Thematic Days / विषयगत दिवस (3)
  - Historical Anniversaries and Themes / ऐतिहासिक वर्षगाँठ और विषय (2)
- Awards and Honours / पुरस्कार और सम्मान
  - National Awards / राष्ट्रीय पुरस्कार (4)
  - International Awards / अंतर्राष्ट्रीय पुरस्कार (2)
- Books and Authors / पुस्तकें और लेखक
  - Classical and Historical Works / शास्त्रीय और ऐतिहासिक कृतियाँ (2)
  - Modern Books / आधुनिक पुस्तकें (2)
- Sports and Games / खेल
  - National and International Games / राष्ट्रीय और अंतर्राष्ट्रीय खेल (2)
  - Multi-sport Events / बहु-खेल आयोजन (3)
  - Major Sports / प्रमुख खेल (6)
  - Sports Facts / खेल तथ्य (4)
- Indian States – Special Facts / भारतीय राज्य – विशेष तथ्य
  - State Profiles / राज्य परिचय (2)
  - State Specialities / राज्य विशेषताएँ (2)
- National Parks, Wildlife and Environment / राष्ट्रीय उद्यान, वन्यजीव और पर्यावरण
  - Protected Areas / संरक्षित क्षेत्र (2)
  - Wildlife / वन्यजीव (2)
- Indian Defence and Military / भारतीय रक्षा और सेना
  - Armed Forces / सशस्त्र बल (2)
  - Defence Technology / रक्षा प्रौद्योगिकी (3)
  - Paramilitary and Defence Organisations / अर्धसैनिक और रक्षा संगठन (2)
- Important Inventions and Discoveries / महत्वपूर्ण आविष्कार और खोजें
  - Inventions / आविष्कार (2)
  - Discoveries / खोजें (3)
- Religious and Cultural Heritage / धार्मिक और सांस्कृतिक विरासत
  - Religions of India / भारत के धर्म (2)
  - Temples and Shrines / मंदिर और धार्मिक स्थल (2)
- Miscellaneous Static GK / विविध स्थिर सामान्य ज्ञान
  - Firsts and Superlatives / प्रथम और सर्वोच्च (2)
  - General Facts / सामान्य तथ्य (3)

Static GK exam scope: SSC and RRB NTPC/JE/ALP/Technician I/Station Master: all 18; RRB Group D and Technician III: 15; IBPS/SBI: 13 (no culture, history-facts, religion, defence, inventions chapters).

## E. History (period → topics; units in brackets)
- Ancient India / प्राचीन भारत
  - Prehistoric Cultures / प्रागैतिहासिक संस्कृतियाँ (3)
  - Indus Valley Civilisation / सिंधु घाटी सभ्यता (4)
  - Vedic Period / वैदिक काल (4)
  - Jainism and Buddhism / जैन और बौद्ध धर्म (4)
  - Mahajanapadas and Rise of Magadha / महाजनपद और मगध का उदय (4)
  - Mauryan Empire / मौर्य साम्राज्य (6)
  - Post-Mauryan Period / मौर्योत्तर काल (3)
  - Gupta Empire / गुप्त साम्राज्य (4)
  - Post-Gupta Kingdoms / गुप्तोत्तर राज्य (5)
  - Sources of Ancient Indian History / प्राचीन भारतीय इतिहास के स्रोत (3)
  - Sangam Age / संगम युग (3)
  - Ancient South Indian Kingdoms / प्राचीन दक्षिण भारतीय राज्य (3)
  - Ancient Art, Architecture and Literature / प्राचीन कला, स्थापत्य और साहित्य (3)
- Medieval India / मध्यकालीन भारत
  - Early Medieval / प्रारंभिक मध्यकाल (4)
  - Delhi Sultanate / दिल्ली सल्तनत (7)
  - Vijayanagara and Bahmani / विजयनगर और बहमनी (3)
  - Mughal Empire / मुगल साम्राज्य (8)
  - Marathas / मराठा (3)
  - Bhakti and Sufi Movements / भक्ति और सूफी आंदोलन (4)
  - Rajput Kingdoms / राजपूत राज्य (2)
  - Medieval Art and Architecture / मध्यकालीन कला और स्थापत्य (3)
- Modern India / आधुनिक भारत
  - Advent of Europeans / यूरोपीय लोगों का आगमन (6)
  - British Expansion and Policies / ब्रिटिश विस्तार और नीतियाँ (7)
  - Revolt of 1857 / 1857 का विद्रोह (3)
  - Socio-religious Reform Movements / सामाजिक-धार्मिक सुधार आंदोलन (5)
  - Freedom Struggle / स्वतंत्रता संग्राम (12)
  - Constitutional Development / संवैधानिक विकास (3)
  - Governor-Generals and Viceroys / गवर्नर-जनरल और वायसराय (3)
- World History / विश्व इतिहास
  - Revolutions / क्रांतियाँ (4)
  - World Wars and After / विश्व युद्ध और उसके बाद (3)
  - Renaissance and Reformation / पुनर्जागरण और धर्मसुधार (2)

## F. Geography (area → topics; units in brackets)
- Physical Geography (World) / भौतिक भूगोल (विश्व)
  - Universe and Solar System / ब्रह्मांड और सौरमंडल (3)
  - Earth: Structure and Movements / पृथ्वी: संरचना और गतियाँ (4)
  - Landforms / स्थलरूप (4)
  - Atmosphere and Climate / वायुमंडल और जलवायु (6)
  - Oceans / महासागर (3)
- India: Physical / भारत: भौतिक
  - Location and Extent of India / भारत की स्थिति और विस्तार (2)
  - Physiographic Divisions / भौतिक विभाग (6)
  - Drainage System / अपवाह तंत्र (3)
  - Climate and Monsoon / जलवायु और मानसून (2)
  - Soils and Natural Vegetation / मृदा और प्राकृतिक वनस्पति (2)
- India: Economic / भारत: आर्थिक
  - Agriculture / कृषि (3)
  - Minerals and Energy / खनिज और ऊर्जा (4)
  - Industries / उद्योग (3)
- India: Human / भारत: मानव
  - Population / जनसंख्या (3)
  - Transport / परिवहन (4)
- World: Regional / विश्व: क्षेत्रीय
  - Continents and Oceans / महाद्वीप और महासागर (2)
  - Countries / देश (3)
  - World Physical Features / विश्व की भौतिक विशेषताएँ (6)
  - Straits, Canals, Gulfs and Bays / जलडमरूमध्य, नहरें, खाड़ियाँ (3)
  - Important Geographical Lines / महत्वपूर्ण भौगोलिक रेखाएँ (2)
- Environment and Ecology / पर्यावरण और पारिस्थितिकी
  - Ecology / पारिस्थितिकी (2)
  - Protected Areas / संरक्षित क्षेत्र (4)
  - Environmental Issues / पर्यावरणीय मुद्दे (4)

## G. Indian Polity (area → topics; units in brackets)
- Constitution / संविधान
  - Historical Background / ऐतिहासिक पृष्ठभूमि (2)
  - Constituent Assembly / संविधान सभा (2)
  - Making of the Constitution / संविधान का निर्माण (2)
  - Sources of the Constitution / संविधान के स्रोत (2)
  - Preamble / प्रस्तावना (2)
  - Salient Features / प्रमुख विशेषताएँ (2)
  - Union and Its Territory / संघ और उसका राज्यक्षेत्र (2)
  - Citizenship / नागरिकता (2)
  - Fundamental Rights / मौलिक अधिकार (2)
  - Directive Principles of State Policy / राज्य के नीति निदेशक तत्व (2)
  - Fundamental Duties / मौलिक कर्तव्य (2)
  - Constitutional Amendments / संवैधानिक संशोधन (3)
  - Important Articles / महत्वपूर्ण अनुच्छेद (2)
  - Schedules / अनुसूचियाँ (2)
  - Emergency Provisions / आपातकालीन प्रावधान (3)
- Government / सरकार
  - President / राष्ट्रपति (2)
  - Vice President / उपराष्ट्रपति (2)
  - Prime Minister / प्रधानमंत्री (2)
  - Council of Ministers / मंत्रिपरिषद (2)
  - Parliament / संसद (3)
  - Lok Sabha / लोकसभा (2)
  - Rajya Sabha / राज्यसभा (2)
  - Parliamentary Committees / संसदीय समितियाँ (2)
  - Governor / राज्यपाल (2)
  - Chief Minister / मुख्यमंत्री (2)
  - State Legislature / राज्य विधानमंडल (2)
  - Centre-State Relations / केंद्र-राज्य संबंध (3)
  - Panchayati Raj / पंचायती राज (2)
  - Municipalities / नगरपालिकाएँ (2)
- Judiciary / न्यायपालिका
  - Supreme Court / सर्वोच्च न्यायालय (2)
  - High Courts / उच्च न्यायालय (2)
  - Judicial Review / न्यायिक पुनर्विलोकन (2)
- Constitutional and Statutory Bodies / संवैधानिक और वैधानिक निकाय
  - Constitutional Bodies / संवैधानिक निकाय (3)
  - Statutory Bodies / वैधानिक निकाय (3)
  - Election Commission / निर्वाचन आयोग (2)
  - Comptroller and Auditor General / नियंत्रक एवं महालेखा परीक्षक (1)
  - UPSC and State PSC / संघ और राज्य लोक सेवा आयोग (2)
  - Finance Commission / वित्त आयोग (2)
- Elections and Representation / चुनाव और प्रतिनिधित्व
  - Electoral System / निर्वाचन प्रणाली (3)
  - Electoral Reforms / चुनाव सुधार (2)
- Governance and Public Administration / शासन और लोक प्रशासन
  - Public Administration / लोक प्रशासन (2)
  - Transparency and Accountability / पारदर्शिता और जवाबदेही (2)

## H. Economics (area → topics; units in brackets)
- Basic Concepts / मूल अवधारणाएँ
  - Introduction to Economics / अर्थशास्त्र का परिचय (2)
  - Basic Economic Concepts / मूल आर्थिक अवधारणाएँ (2)
  - Microeconomics / व्यष्टि अर्थशास्त्र (3)
  - Macroeconomics / समष्टि अर्थशास्त्र (2)
  - National Income / राष्ट्रीय आय (3)
  - Economic Growth and Development / आर्थिक संवृद्धि और विकास (2)
  - Economic Sectors / आर्थिक क्षेत्र (2)
  - Inflation and Deflation / मुद्रास्फीति और अपस्फीति (3)
  - Important Economic Indicators / महत्वपूर्ण आर्थिक संकेतक (2)
  - Poverty and Unemployment / गरीबी और बेरोज़गारी (3)
- Planning / योजना
  - Indian Economic Planning / भारतीय आर्थिक नियोजन (2)
  - Five-Year Plans / पंचवर्षीय योजनाएँ (2)
  - Economic Reforms of 1991 / 1991 के आर्थिक सुधार (2)
  - Indian Agriculture / भारतीय कृषि (2)
  - Indian Industry / भारतीय उद्योग (2)
- Banking and Finance / बैंकिंग और वित्त
  - Money and Banking / मुद्रा और बैंकिंग (2)
  - Reserve Bank of India / भारतीय रिज़र्व बैंक (2)
  - Monetary Policy / मौद्रिक नीति (2)
  - Fiscal Policy / राजकोषीय नीति (2)
  - Government Budget / सरकारी बजट (2)
  - Taxation and GST / कराधान और GST (2)
  - Public Finance / लोक वित्त (2)
  - Financial Institutions / वित्तीय संस्थाएँ (2)
  - Financial Inclusion / वित्तीय समावेशन (2)
  - Digital Payments / डिजिटल भुगतान (2)
- External Sector / बाह्य क्षेत्र
  - Foreign Trade / विदेशी व्यापार (2)
  - Balance of Payments / भुगतान संतुलन (3)
  - International Economic Organisations / अंतर्राष्ट्रीय आर्थिक संगठन (2)
- Government Schemes and PSUs / सरकारी योजनाएँ और सार्वजनिक उपक्रम
  - Flagship Government Programmes / प्रमुख सरकारी कार्यक्रम
  - Important PSUs and Organisations / प्रमुख सार्वजनिक उपक्रम और संगठन

## I. Current Affairs categories (15)
- National Affairs / राष्ट्रीय मामले (`national`)
- International Affairs / अंतर्राष्ट्रीय मामले (`international`)
- Government Schemes / सरकारी योजनाएँ (`govt_schemes`)
- Banking and Financial Awareness / बैंकिंग और वित्तीय जागरूकता (`banking_financial`)
- Economy and Business / अर्थव्यवस्था और व्यापार (`economy_business`)
- Appointments and Resignations / नियुक्तियाँ और त्यागपत्र (`appointments`)
- Awards and Honours / पुरस्कार और सम्मान (`awards`)
- Sports / खेल (`sports`)
- Science and Technology / विज्ञान और प्रौद्योगिकी (`science_tech`)
- Defence / रक्षा (`defence`)
- Reports and Indexes / रिपोर्ट और सूचकांक (`reports_indexes`)
- Summits and Conferences / शिखर सम्मेलन और सम्मेलन (`summits`)
- Important Days and Themes / महत्वपूर्ण दिवस और विषय (`days_themes`)
- Environment / पर्यावरण (`environment`)
- Railway and Infrastructure Developments / रेलवे और अवसंरचना विकास (`railway_infra`)

## J. Science, Maths/Reasoning/English and IT subject sizes
- railway_general_science: 444 nodes, 310 final units; mapped to 4 exams
- physics: 348 nodes, 250 final units; mapped to 3 exams
- chemistry: 276 nodes, 194 final units; mapped to 3 exams
- biology: 310 nodes, 216 final units; mapped to 3 exams
- railway_math: 504 nodes, 313 final units; mapped to 6 exams
- ssc_quant: 121 nodes, 88 final units; mapped to 8 exams
- bank_quant: 154 nodes, 87 final units; mapped to 8 exams
- railway_reasoning: 257 nodes, 156 final units; mapped to 6 exams
- ssc_reasoning: 169 nodes, 95 final units; mapped to 10 exams
- bank_reasoning: 85 nodes, 47 final units; mapped to 8 exams
- english: 86 nodes, 56 final units; mapped to 17 exams
- computer_networks: 397 nodes, 315 final units; mapped to 2 exams
- operating_systems: 246 nodes, 177 final units; mapped to 2 exams
- dbms: 187 nodes, 130 final units; mapped to 2 exams
- data_structures: 125 nodes, 84 final units; mapped to 2 exams
- algorithms: 109 nodes, 74 final units; mapped to 2 exams
- professional_it: 409 nodes, 288 final units; mapped to 2 exams
- ssc_statistics: 159 nodes, 112 final units; mapped to 1 exams
- ssc_je_civil: 238 nodes, 171 final units; mapped to 1 exams
- ssc_je_electrical: 143 nodes, 103 final units; mapped to 1 exams
- ssc_je_mechanical: 199 nodes, 147 final units; mapped to 1 exams

## K. Audit issue totals (summed over exam × subject rows)
- missingChapters: 271
- chaptersWithoutTopics: 4
- topicsWithoutSubtopics: 163
- titleProblems: 0
- duplicates: 72
- repeatsParentTitle: 107
- problems: 0
