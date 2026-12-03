/**
 * Stage 7 (2026-12-03): in-place deepening of SSC Mathematics, SSC Reasoning
 * and English (see engine.js `extendTree`). Source text and ids unchanged; every
 * node here is flagged `added` → 'supplementary' (never official) under the
 * verbatim SSC notice headings. Keys = existing node slug paths.
 *
 * Coverage references (secondary, not proof of official syllabus): SSC
 * previous-paper patterns as listed by preparation platforms.
 * Banking and Railway libraries are NOT changed here: their missing spec
 * headings (e.g. Geometry for IBPS, Probability for RRB) are not in those
 * exams' syllabi.
 */

const T = (slug, en, hi, subs) =>
  [`T ${slug} | ${en} | ${hi}`, ...subs.map(([s, e, h]) => `S ${s} | ${e} | ${h}`)].join('\n');

// ───────────────────────── SSC Mathematics ─────────────────────────
// Topics under the notice headings get final-level units (M).
const M = (rows) => rows.map(([s, e, h]) => `M ${s} | ${e} | ${h}`).join('\n');

export const SSC_QUANT_ADDITIONS = {
  'number_systems.whole_numbers': M([
    ['divisibility', 'Divisibility Rules', 'विभाज्यता के नियम'],
    ['unit_digit', 'Unit Digit and Remainders', 'इकाई अंक और शेषफल'],
    ['factors', 'Factors and Prime Factorisation', 'गुणनखंड और अभाज्य गुणनखंडन'],
  ]),
  'number_systems.decimals_fractions': M([
    ['recurring', 'Recurring Decimals to Fractions', 'आवर्ती दशमलव से भिन्न'],
    ['comparison', 'Comparing and Ordering Fractions', 'भिन्नों की तुलना और क्रम'],
  ]),
  'number_systems.lcm_hcf': M([
    ['lcm_hcf_methods', 'Prime Factor and Division Methods', 'अभाज्य गुणनखंड और भाग विधियाँ'],
    ['lcm_hcf_word', 'Word Problems (Bells, Tiles, Remainders)', 'शाब्दिक प्रश्न (घंटियाँ, टाइल, शेषफल)'],
    ['lcm_hcf_fractions', 'LCM and HCF of Fractions', 'भिन्नों का LCM और HCF'],
  ]),
  'number_systems.bodmas': M([
    ['simplification', 'Simplification', 'सरलीकरण'],
    ['approximation', 'Approximation', 'सन्निकटन'],
    ['surds_indices_basic', 'Powers, Indices and Square Roots in Simplification', 'सरलीकरण में घात, घातांक और वर्गमूल'],
  ]),
  'arithmetic.percentage': M([
    ['percent_basics', 'Percentage Conversion and Basics', 'प्रतिशत रूपांतरण और मूल बातें'],
    ['successive_percent', 'Successive Percentage Change', 'क्रमागत प्रतिशत परिवर्तन'],
    ['population_depreciation', 'Population and Depreciation', 'जनसंख्या और मूल्यह्रास'],
    ['expenditure_consumption', 'Price, Consumption and Expenditure', 'मूल्य, खपत और व्यय'],
  ]),
  'arithmetic.ratio_proportion': M([
    ['ratio_basics', 'Ratio Basics and Comparison', 'अनुपात की मूल बातें और तुलना'],
    ['proportion_types', 'Mean, Third and Fourth Proportional', 'मध्यानुपाती, तृतीयानुपाती और चतुर्थानुपाती'],
    ['coins_ages', 'Ratio Word Problems: Coins and Ages', 'अनुपात शाब्दिक प्रश्न: सिक्के और आयु'],
  ]),
  'arithmetic.averages': M([
    ['average_basics', 'Average of Numbers and Groups', 'संख्याओं और समूहों का औसत'],
    ['replacement', 'Replacement and Inclusion/Exclusion', 'प्रतिस्थापन और जोड़ना/हटाना'],
    ['average_speed', 'Average Speed', 'औसत चाल'],
  ]),
  'arithmetic.interest_simple': M([
    ['si_formula', 'Simple Interest Formula Problems', 'साधारण ब्याज सूत्र प्रश्न'],
    ['si_instalments', 'Instalments and Rate/Time Changes', 'किश्तें और दर/समय परिवर्तन'],
  ]),
  'arithmetic.interest_compound': M([
    ['ci_annual', 'Annual, Half-yearly and Quarterly Compounding', 'वार्षिक, अर्धवार्षिक और त्रैमासिक चक्रवृद्धि'],
    ['ci_si_difference', 'Difference between CI and SI', 'चक्रवृद्धि और साधारण ब्याज में अंतर'],
    ['ci_instalments', 'Instalments under Compound Interest', 'चक्रवृद्धि ब्याज में किश्तें'],
  ]),
  'arithmetic.profit_loss': M([
    ['cp_sp_mp', 'Cost Price, Selling Price and Marked Price', 'क्रय मूल्य, विक्रय मूल्य और अंकित मूल्य'],
    ['false_weights', 'Dishonest Dealer and False Weights', 'बेईमान व्यापारी और गलत बाट'],
    ['successive_transactions', 'Successive Transactions', 'क्रमागत लेन-देन'],
  ]),
  'arithmetic.discount': M([
    ['successive_discount', 'Successive Discounts', 'क्रमागत छूट'],
    ['discount_profit', 'Discount with Profit and Loss', 'लाभ-हानि के साथ छूट'],
  ]),
  'arithmetic.partnership': M([
    ['simple_partnership', 'Simple Partnership', 'साधारण साझेदारी'],
    ['compound_partnership', 'Compound Partnership (Time-weighted)', 'यौगिक साझेदारी (समय-भारित)'],
  ]),
  'arithmetic.mixture_alligation': M([
    ['alligation_rule', 'Rule of Alligation', 'एलिगेशन का नियम'],
    ['replacement_mixture', 'Repeated Replacement of Mixtures', 'मिश्रण का बार-बार प्रतिस्थापन'],
  ]),
  'arithmetic.time_distance': M([
    ['speed_basics', 'Speed, Time and Distance Basics', 'चाल, समय और दूरी की मूल बातें'],
    ['relative_speed', 'Relative Speed', 'सापेक्ष चाल'],
    ['trains', 'Problems on Trains', 'रेलगाड़ी पर प्रश्न'],
    ['boats_streams', 'Boats and Streams', 'नाव और धारा'],
    ['races', 'Races and Circular Tracks', 'दौड़ और वृत्ताकार पथ'],
  ]),
  'arithmetic.time_work': M([
    ['work_efficiency', 'Work and Efficiency', 'कार्य और दक्षता'],
    ['pipes_cisterns', 'Pipes and Cisterns', 'नल और टंकी'],
    ['wages', 'Work and Wages', 'कार्य और मज़दूरी'],
    ['man_days', 'Men, Days and Hours (Chain Rule)', 'व्यक्ति, दिन और घंटे (श्रृंखला नियम)'],
  ]),
  'algebra.identities_surds': M([
    ['identities', 'Algebraic Identities', 'बीजीय सर्वसमिकाएँ'],
    ['surds_indices', 'Surds and Indices', 'करणी और घातांक'],
    ['x_plus_1_by_x', 'Problems on x + 1/x', 'x + 1/x पर आधारित प्रश्न'],
    ['polynomials', 'Polynomials and Factorisation', 'बहुपद और गुणनखंडन'],
  ]),
  'algebra.linear_graphs': M([
    ['linear_equations', 'Linear Equations in Two Variables', 'दो चरों वाले रैखिक समीकरण'],
    ['slope_intercept', 'Slope, Intercepts and Area under Lines', 'ढाल, अंतःखंड और रेखाओं के बीच क्षेत्रफल'],
  ]),
  'geometry.triangle_centres': M([
    ['centroid', 'Centroid and Medians', 'केन्द्रक और माध्यिकाएँ'],
    ['incentre_circumcentre', 'Incentre, Circumcentre and Orthocentre', 'अंतःकेंद्र, परिकेंद्र और लंबकेंद्र'],
    ['triangle_theorems', 'Pythagoras and Angle Bisector Theorems', 'पाइथागोरस और कोण समद्विभाजक प्रमेय'],
  ]),
  'geometry.circle_chords_tangents': M([
    ['chord_properties', 'Chord Properties', 'जीवा के गुण'],
    ['tangent_properties', 'Tangents and Common Tangents', 'स्पर्शरेखाएँ और उभयनिष्ठ स्पर्शरेखाएँ'],
    ['cyclic_quadrilateral', 'Cyclic Quadrilaterals', 'चक्रीय चतुर्भुज'],
  ]),
  'mensuration.plane_figures': M([
    ['triangle_area', 'Area of Triangles (Heron\'s Formula)', 'त्रिभुज का क्षेत्रफल (हीरोन सूत्र)'],
    ['quadrilateral_area', 'Quadrilaterals and Polygons', 'चतुर्भुज और बहुभुज'],
    ['circle_sector', 'Circle, Sector and Segment', 'वृत्त, त्रिज्यखंड और वृत्तखंड'],
  ]),
  'mensuration.solids': M([
    ['cube_cuboid', 'Cube and Cuboid', 'घन और घनाभ'],
    ['cylinder_cone', 'Cylinder and Cone', 'बेलन और शंकु'],
    ['sphere_hemisphere', 'Sphere and Hemisphere', 'गोला और अर्धगोला'],
    ['prism_pyramid', 'Prism and Pyramid', 'प्रिज़्म और पिरामिड'],
  ]),
  'trigonometry.standard_identities': M([
    ['pythagorean_identities', 'Pythagorean Identities', 'पाइथागोरीय सर्वसमिकाएँ'],
    ['max_min', 'Maximum and Minimum Values', 'अधिकतम और न्यूनतम मान'],
  ]),
  'trigonometry.heights_distances': M([
    ['elevation', 'Angle of Elevation', 'उन्नयन कोण'],
    ['depression', 'Angle of Depression', 'अवनमन कोण'],
  ]),
  'statistics.tables_graphs': M([
    ['di_tables', 'Data Interpretation: Tables', 'आँकड़ा निर्वचन: तालिकाएँ'],
    ['di_bar_line', 'Data Interpretation: Bar and Line Graphs', 'आँकड़ा निर्वचन: दंड और रेखा आलेख'],
    ['di_pie', 'Data Interpretation: Pie Charts', 'आँकड़ा निर्वचन: पाई चार्ट'],
  ]),
  'statistics.central_tendency': M([
    ['mean_types', 'Arithmetic Mean of Grouped Data', 'समूहित आँकड़ों का समांतर माध्य'],
    ['median_mode', 'Median and Mode', 'माध्यिका और बहुलक'],
  ]),
  'statistics.probability': M([
    ['coins_dice', 'Coins and Dice', 'सिक्के और पासे'],
    ['cards_balls', 'Cards and Balls', 'ताश और गेंदें'],
  ]),
};

// ───────────────────────── SSC Reasoning ─────────────────────────
// Bare text-based notice headings get topics → subtopics (figure-only
// chapters stay hidden and are not deepened).
export const SSC_REASONING_ADDITIONS = {
  semantic_classification: T('word_odd_one', 'Odd One Out (Words)', 'विषम शब्द', [
    ['category', 'By Category or Use', 'श्रेणी या उपयोग के आधार पर'],
    ['meaning', 'By Meaning or Relation', 'अर्थ या संबंध के आधार पर'],
  ]),
  number_classification: T('number_odd_one', 'Odd One Out (Numbers)', 'विषम संख्या', [
    ['number_property', 'Prime, Square, Cube and Divisibility', 'अभाज्य, वर्ग, घन और विभाज्यता'],
    ['pair_relation', 'Number Pairs and Triplets', 'संख्या युग्म और त्रिक'],
  ]),
  alpha_numeric_series: [
    T('alphabet_series', 'Alphabet Series', 'वर्णमाला श्रृंखला', [
      ['letter_positions', 'Letter Positions and Opposites', 'अक्षरों की स्थिति और विपरीत अक्षर'],
      ['letter_gaps', 'Letter Gap Series', 'अक्षर अंतर श्रृंखला'],
    ]),
    T('mixed_series', 'Mixed Alpha-Numeric Series', 'मिश्रित अक्षरांकीय श्रृंखला', [
      ['combined_pattern', 'Combined Letter–Number Patterns', 'संयुक्त अक्षर–संख्या पैटर्न'],
      ['position_based', 'Position-based Arrangements', 'स्थिति आधारित व्यवस्थाएँ'],
    ]),
  ].join('\n'),
  problem_solving: T('logic_problems', 'Logical Problem Solving', 'तार्किक समस्या समाधान', [
    ['ordering_ranking', 'Order and Ranking', 'क्रम और रैंकिंग'],
    ['puzzles_basic', 'Simple Puzzles', 'सरल पहेलियाँ'],
    ['seating', 'Seating Arrangement (Linear and Circular)', 'बैठक व्यवस्था (रैखिक और वृत्ताकार)'],
  ]),
  word_building: T('word_formation', 'Word Formation', 'शब्द निर्माण', [
    ['from_letters', 'Words from Given Letters', 'दिए गए अक्षरों से शब्द'],
    ['meaningful_order', 'Meaningful Word Order', 'सार्थक शब्द क्रम'],
  ]),
  numerical_operations: T('operations', 'Mathematical Operations', 'गणितीय संक्रियाएँ', [
    ['sign_interchange', 'Sign and Number Interchange', 'चिह्न और संख्या परिवर्तन'],
    ['missing_number', 'Missing Number in Figures', 'आकृतियों में लुप्त संख्या'],
  ]),
  symbolic_operations: T('symbol_ops', 'Symbolic Operations', 'प्रतीकात्मक संक्रियाएँ', [
    ['coded_operators', 'Coded Operators', 'कूटबद्ध संक्रियक'],
    ['inequality_symbols', 'Coded Inequalities', 'कूटबद्ध असमिकाएँ'],
  ]),
  trends: T('trend_patterns', 'Trend Analysis', 'प्रवृत्ति विश्लेषण', [
    ['number_trends', 'Number Trends', 'संख्या प्रवृत्तियाँ'],
    ['graph_trends', 'Trends from Simple Graphs', 'सरल आलेखों से प्रवृत्तियाँ'],
  ]),
  space_orientation: T('directions', 'Direction and Distance', 'दिशा और दूरी', [
    ['direction_sense', 'Direction Sense Test', 'दिशा ज्ञान परीक्षण'],
    ['shortest_distance', 'Shortest Distance and Displacement', 'न्यूनतम दूरी और विस्थापन'],
    ['shadows', 'Shadow-based Directions', 'छाया आधारित दिशाएँ'],
  ]),
  venn_diagrams: T('venn_types', 'Venn Diagram Questions', 'वेन आरेख प्रश्न', [
    ['logical_venn', 'Logical Relationship of Classes', 'वर्गों का तार्किक संबंध'],
    ['count_regions', 'Counting from Overlapping Regions', 'अतिव्यापी क्षेत्रों से गणना'],
  ]),
  drawing_inferences: T('inferences', 'Drawing Inferences', 'निष्कर्ष निकालना', [
    ['assumptions', 'Statement and Assumptions', 'कथन और पूर्वधारणाएँ'],
    ['arguments', 'Statement and Arguments', 'कथन और तर्क'],
    ['courses_action', 'Courses of Action', 'कार्यवाही के क्रम'],
  ]),
  indexing: T('dictionary_order', 'Indexing and Dictionary Order', 'अनुक्रमण और शब्दकोश क्रम', [
    ['alphabetical_order', 'Arranging Words Alphabetically', 'शब्दों को वर्णानुक्रम में लगाना'],
    ['index_lookup', 'Index Position Questions', 'अनुक्रम स्थिति प्रश्न'],
  ]),
  address_matching: T('matching_details', 'Address Matching', 'पता मिलान', [
    ['exact_match', 'Exact Matching', 'सटीक मिलान'],
    ['error_spotting_detail', 'Spotting Mismatched Details', 'असंगत विवरण पहचानना'],
  ]),
  date_city_matching: T('date_city', 'Date and City Matching', 'दिनांक और शहर मिलान', [
    ['date_formats', 'Date Formats', 'दिनांक प्रारूप'],
    ['city_codes', 'City Names and Codes', 'शहरों के नाम और कोड'],
  ]),
  centre_codes: T('code_classification', 'Centre Code and Roll Number Classification', 'केंद्र कोड और अनुक्रमांक वर्गीकरण', [
    ['code_rules', 'Classification Rules', 'वर्गीकरण नियम'],
    ['roll_number_patterns', 'Roll Number Patterns', 'अनुक्रमांक पैटर्न'],
  ]),
  small_capital_coding: T('case_coding', 'Small and Capital Letter Coding', 'छोटे और बड़े अक्षरों का कूटन', [
    ['case_patterns', 'Case Patterns', 'अक्षर रूप पैटर्न'],
    ['mixed_classification', 'Mixed Letter–Number Classification', 'मिश्रित अक्षर–संख्या वर्गीकरण'],
  ]),
  critical_thinking: T('critical', 'Critical Thinking', 'आलोचनात्मक चिंतन', [
    ['strengthen_weaken', 'Strengthening and Weakening Arguments', 'तर्कों को मज़बूत और कमज़ोर करना'],
    ['cause_effect', 'Cause and Effect', 'कारण और प्रभाव'],
  ]),
  emotional_intelligence: T('ei_situations', 'Emotional Intelligence Situations', 'भावनात्मक बुद्धिमत्ता स्थितियाँ', [
    ['self_awareness', 'Self-awareness and Self-regulation', 'आत्म-जागरूकता और आत्म-नियमन'],
    ['empathy', 'Empathy and Relationships', 'सहानुभूति और संबंध'],
  ]),
  social_intelligence: T('si_situations', 'Social Intelligence Situations', 'सामाजिक बुद्धिमत्ता स्थितियाँ', [
    ['social_judgement', 'Social Judgement', 'सामाजिक निर्णय'],
    ['teamwork', 'Teamwork and Communication', 'टीम कार्य और संचार'],
  ]),
  similarities_differences: T('compare', 'Similarities and Differences', 'समानताएँ और अंतर', [
    ['common_property', 'Common Property', 'उभयनिष्ठ गुण'],
    ['distinguishing', 'Distinguishing Feature', 'विशिष्ट गुण'],
  ]),
  statement_conclusion: T('conclusions', 'Statement and Conclusion', 'कथन और निष्कर्ष', [
    ['definite_conclusion', 'Definitely Follows', 'निश्चित रूप से अनुसरण'],
    ['data_conclusion', 'Conclusions from Data', 'आँकड़ों से निष्कर्ष'],
  ]),
  syllogistic_reasoning: T('syllogism', 'Syllogism', 'न्याय निगमन', [
    ['two_statement', 'Two-statement Syllogism', 'दो-कथन न्याय निगमन'],
    ['multi_statement', 'Three or More Statements', 'तीन या अधिक कथन'],
    ['possibility', 'Possibility Cases', 'संभावना मामले'],
  ]),
  decision_making: T('decisions', 'Analysis and Decision Making', 'विश्लेषण और निर्णय', [
    ['eligibility', 'Eligibility-based Decisions', 'पात्रता आधारित निर्णय'],
    ['data_sufficiency', 'Data Sufficiency', 'आँकड़ों की पर्याप्तता'],
    ['analytical_puzzles', 'Analytical Puzzles', 'विश्लेषणात्मक पहेलियाँ'],
  ]),
  arithmetical_reasoning: T('arith_reasoning', 'Arithmetical Reasoning', 'अंकगणितीय तर्क', [
    ['counting_problems', 'Counting and Word Problems', 'गणना और शाब्दिक प्रश्न'],
    ['equation_reasoning', 'Equation-based Reasoning', 'समीकरण आधारित तर्क'],
  ]),
  following_directions: T('instructions', 'Following Directions', 'निर्देशों का पालन', [
    ['step_instructions', 'Step-by-step Instructions', 'चरणबद्ध निर्देश'],
    ['input_output', 'Input–Output Machine', 'इनपुट–आउटपुट मशीन'],
  ]),
  jumbling: T('jumbles', 'Jumbling', 'जंबलिंग', [
    ['word_jumble', 'Jumbled Words', 'अव्यवस्थित शब्द'],
    ['logical_sequence', 'Logical Sequence of Words', 'शब्दों का तार्किक क्रम'],
  ]),
  age_calculations: T('ages', 'Age Calculations', 'आयु गणना', [
    ['present_age', 'Present and Future Ages', 'वर्तमान और भावी आयु'],
    ['age_ratio', 'Ages in Ratio', 'अनुपात में आयु'],
  ]),
  calendar_clock: [
    T('calendar', 'Calendar', 'कैलेंडर', [
      ['odd_days', 'Odd Days and Day of the Week', 'विषम दिन और सप्ताह का दिन'],
      ['leap_years', 'Leap Years and Repeating Calendars', 'लीप वर्ष और दोहराए जाने वाले कैलेंडर'],
    ]),
    T('clock', 'Clock', 'घड़ी', [
      ['hand_angles', 'Angle between the Hands', 'सुइयों के बीच का कोण'],
      ['gain_loss', 'Clocks Gaining or Losing Time', 'आगे या पीछे चलने वाली घड़ियाँ'],
      ['mirror_clock', 'Mirror Image of Clocks', 'घड़ी का दर्पण प्रतिबिंब'],
    ]),
  ].join('\n'),
};

// ───────────────────────── English ─────────────────────────
// Grammar theory units (the existing error-detection units are question formats).
export const ENGLISH_ADDITIONS = {
  grammar: [
    T('grammar_rules', 'Grammar Rules', 'व्याकरण के नियम', [
      ['parts_of_speech', 'Parts of Speech', 'शब्द भेद'],
      ['tense_rules', 'Tense Rules and Usage', 'काल के नियम और प्रयोग'],
      ['article_rules', 'Rules of Articles', 'आर्टिकल के नियम'],
      ['preposition_rules', 'Rules of Prepositions', 'पूर्वसर्ग के नियम'],
      ['agreement_rules', 'Rules of Subject–Verb Agreement', 'कर्ता–क्रिया सामंजस्य के नियम'],
      ['degrees_comparison', 'Degrees of Comparison', 'तुलना की अवस्थाएँ'],
      ['conditionals', 'Conditional Sentences', 'शर्तवाचक वाक्य'],
      ['question_tags', 'Question Tags', 'प्रश्न टैग'],
      ['clauses', 'Clauses and Sentence Types', 'उपवाक्य और वाक्य के प्रकार'],
      ['non_finites', 'Gerunds, Infinitives and Participles', 'गेरुंड, इनफिनिटिव और पार्टिसिपल'],
    ]),
  ].join('\n'),
  'vocabulary.spelling': `M commonly_misspelt | Commonly Misspelt Words | सामान्यतः गलत लिखे जाने वाले शब्द`,
  'vocabulary.one_word': `M one_word_people | One Word for People and Professions | व्यक्तियों और व्यवसायों के लिए एक शब्द`,
  'vocabulary.idioms': `M phrasal_verbs | Phrasal Verbs | फ्रेज़ल वर्ब्स`,
  'comprehension.reading': `M author_purpose | Author's Purpose and Passage Type | लेखक का उद्देश्य और गद्यांश का प्रकार`,
  'comprehension.cloze': `M cloze_grammar | Grammar-based Cloze | व्याकरण आधारित क्लोज़
M cloze_vocabulary | Vocabulary-based Cloze | शब्दावली आधारित क्लोज़`,
};

// ───────────────────────── Professional IT (IBPS SO IT) ─────────────────────────
// Thin chapters deepened (new topics, ids unchanged). Status follows the
// existing mapping: supplementary (ibps_spl_xv) for IBPS SO IT, draft for
// IBPS RRB SO IT. Computer Networks and basic networking are NOT touched.
export const PROFESSIONAL_IT_ADDITIONS = {
  cloud_computing: `
T cloud_architecture | Cloud Architecture and Features | क्लाउड आर्किटेक्चर और विशेषताएँ
M characteristics | Essential Characteristics (NIST) | आवश्यक विशेषताएँ (NIST)
M elasticity_scaling | Elasticity, Scaling and Load Balancing | लोच, स्केलिंग और लोड संतुलन
M serverless | Serverless and Microservices | सर्वरलेस और माइक्रोसर्विसेज़
T cloud_security | Cloud Security and Governance | क्लाउड सुरक्षा और शासन
M shared_responsibility | Shared Responsibility Model | साझा उत्तरदायित्व मॉडल
M data_localisation | Data Localisation and Bank Cloud Guidelines | डेटा स्थानीयकरण और बैंक क्लाउड दिशानिर्देश
M cloud_iam | Identity and Access Management in Cloud | क्लाउड में पहचान और पहुँच प्रबंधन
T cloud_storage | Cloud Storage and Services | क्लाउड स्टोरेज और सेवाएँ
M storage_types | Object, Block and File Storage | ऑब्जेक्ट, ब्लॉक और फ़ाइल स्टोरेज
M cloud_providers | Major Cloud Platforms and Services | प्रमुख क्लाउड प्लेटफ़ॉर्म और सेवाएँ`,
  web_technologies: `
T web_security | Web Security | वेब सुरक्षा
M https_tls | HTTPS, TLS and Certificates | HTTPS, TLS और प्रमाणपत्र
M sessions_auth | Sessions, Tokens and Authentication | सत्र, टोकन और प्रमाणीकरण
M cors_csp | Same-origin Policy, CORS and CSP | समान-मूल नीति, CORS और CSP
T web_architecture | Web Application Architecture | वेब अनुप्रयोग आर्किटेक्चर
M client_server_mvc | Client–Server and MVC | क्लाइंट–सर्वर और MVC
M ajax_spa | AJAX and Single-page Applications | AJAX और सिंगल-पेज अनुप्रयोग
M web_performance | Caching, CDN and Performance | कैशिंग, CDN और प्रदर्शन`,
  software_engineering: `
T quality_process | Software Quality and Process | सॉफ़्टवेयर गुणवत्ता और प्रक्रिया
M cmmi_iso | CMMI and ISO 9001 | CMMI और ISO 9001
M reliability_metrics | Reliability and Quality Metrics | विश्वसनीयता और गुणवत्ता मापदंड
M risk_management | Risk Management | जोखिम प्रबंधन
T design_concepts | Design Concepts | डिज़ाइन अवधारणाएँ
M design_patterns | Design Patterns (Basic) | डिज़ाइन पैटर्न (मूल)
M architecture_styles | Architectural Styles | आर्किटेक्चरल शैलियाँ
M version_control | Version Control and CI/CD | संस्करण नियंत्रण और CI/CD`,
  cyber_security: `
T defence_controls | Security Controls | सुरक्षा नियंत्रण
M firewalls_ids | Firewalls, IDS and IPS | फ़ायरवॉल, IDS और IPS
M authentication | Multi-factor Authentication | बहु-कारक प्रमाणीकरण
M endpoint_security | Endpoint Security and Patching | एंडपॉइंट सुरक्षा और पैचिंग
M vapt | Vulnerability Assessment and Penetration Testing | भेद्यता आकलन और प्रवेशन परीक्षण
T security_operations | Security Operations | सुरक्षा संचालन
M soc_siem | SOC and SIEM | SOC और SIEM
M forensics | Digital Forensics Basics | डिजिटल फ़ोरेंसिक की मूल बातें
M data_protection | Data Protection and DPDP Act | डेटा संरक्षण और DPDP अधिनियम`,
};
