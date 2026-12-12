/**
 * Hand-reviewed rules that merge every exam syllabus tree into ONE universal
 * syllabus (subject → topic → subtopic → mini-topic). Names alone are never
 * trusted: "Cause and Effect" is an analogy type in one tree and a critical
 * reasoning type in another.
 *
 * SUBJECTS  universal subjects in tab order. `base`: the tree that gives the
 *           subject its topics as they are.
 * GRAFT     old branch → placed as a topic of a universal subject (nothing
 *           like it exists in the base tree).
 * MERGE     old node -> existing node(s) it is the same as or falls inside.
 *             "a -> b"          same as b, or inside it (b may be a whole topic)
 *             "a -> b , c"      covers more than one place
 *             "a -> + b / slug" not there yet: becomes a new mini-topic of b
 *           A rule on a parent covers all its children; a closer rule wins.
 * INTO_UNIT old subtopic -> newer subtopic(s). Its mini-topics are then matched
 *           by name; one without a match is ADDED there, so nothing is lost.
 */
export const SUBJECTS = [
  { id: 'maths', en: 'Mathematics', hi: 'गणित', base: 'rm' },
  { id: 'reasoning', en: 'Reasoning', hi: 'तर्कशक्ति', base: 'rr' },
  { id: 'english', en: 'English', hi: 'अंग्रेज़ी', base: 'en' },
  { id: 'hindi', en: 'Hindi', hi: 'हिंदी', base: 'hl' },
  { id: 'gk', en: 'General Awareness', hi: 'सामान्य जागरूकता', base: 'ga' },
  { id: 'physics', en: 'Physics', hi: 'भौतिक विज्ञान', base: 'ph' },
  { id: 'chemistry', en: 'Chemistry', hi: 'रसायन विज्ञान', base: 'ch' },
  { id: 'biology', en: 'Biology', hi: 'जीव विज्ञान', base: 'bi' },
  { id: 'computer', en: 'Computer Awareness', hi: 'कंप्यूटर ज्ञान', base: 'bc' },
  { id: 'banking', en: 'Banking Awareness', hi: 'बैंकिंग जागरूकता', base: 'ba' },
  { id: 'statistics', en: 'Statistics (Advanced)', hi: 'सांख्यिकी (उन्नत)', base: 'st' },
  { id: 'finance_economics', en: 'Finance and Economics', hi: 'वित्त और अर्थशास्त्र', base: 'fe' },
  { id: 'je_civil', en: 'Civil Engineering', hi: 'सिविल इंजीनियरिंग', base: 'jc' },
  { id: 'je_electrical', en: 'Electrical Engineering', hi: 'विद्युत इंजीनियरिंग', base: 'jl' },
  { id: 'je_mechanical', en: 'Mechanical Engineering', hi: 'यांत्रिक इंजीनियरिंग', base: 'jm' },
  { id: 'professional_it', en: 'Professional Knowledge (IT)', hi: 'व्यावसायिक ज्ञान (IT)', base: 'pk' },
];

/** [old branch, universal subject] */
export const GRAFT = [
  ['bq.quadratic_equations', 'maths'],
  ['bq.probability', 'maths'],
  ['bq.permutation_combination', 'maths'],
  ['bq.data_sufficiency', 'maths'],
  ['bq.quantity_comparison', 'maths'],
  ['br.inequality', 'reasoning'],
  ['br.input_output', 'reasoning'],
  ['sr.critical_thinking', 'reasoning'],
  ['sr.indexing', 'reasoning'],
  ['sr.address_matching', 'reasoning'],
  ['sr.date_city_matching', 'reasoning'],
  ['sr.centre_codes', 'reasoning'],
  ['sr.small_capital_coding', 'reasoning'],
  ['sr.emotional_intelligence', 'reasoning'],
  ['sr.social_intelligence', 'reasoning'],
  ['sr.arithmetical_reasoning', 'reasoning'],
  ['sr.following_directions', 'reasoning'],
  ['sr.figural_series', 'reasoning'],
  ['sr.space_visualization', 'reasoning'],
  ['sr.visual_memory', 'reasoning'],
  ['sr.discrimination_observation', 'reasoning'],
  ['gs.physics.safety', 'physics'],
  ['technical.engineering_drawing', 'je_mechanical'],
];

export const MERGE = `
# ---------------------------------------------------------------- Maths: SSC
sq.number_systems.relationship_numbers -> rm.number_system.operations.word_problems
sq.number_systems.integers_whole -> rm.number_system.types.classification
sq.number_systems.whole_numbers.divisibility -> rm.number_system.divisibility.rules
sq.number_systems.whole_numbers.unit_digit -> rm.number_system.unit_digit.unit_digit , rm.number_system.remainders.division
sq.number_systems.whole_numbers.factors -> rm.number_system.factors.factorization , rm.number_system.factors.counting
sq.number_systems.decimals_fractions.recurring -> rm.decimals_fractions.decimals.decimal_basics.recurring_to_fraction
sq.number_systems.decimals_fractions.comparison -> rm.decimals_fractions.fractions.fraction_ops.comparing_fractions
sq.number_systems.lcm_hcf.lcm_hcf_methods -> rm.lcm_hcf.methods.methods
sq.number_systems.lcm_hcf.lcm_hcf_word -> rm.lcm_hcf.applications.hcf_problems , rm.lcm_hcf.applications.lcm_problems
sq.number_systems.lcm_hcf.lcm_hcf_fractions -> rm.lcm_hcf.methods.methods.lcm_hcf_fractions
sq.number_systems.bodmas.simplification -> rm.bodmas_simplification.bodmas.order , rm.bodmas_simplification.fraction_simplification.fractions
sq.number_systems.bodmas.approximation -> rm.approximation.approximation.approx
sq.number_systems.bodmas.surds_indices_basic -> rm.bodmas_simplification.powers.indices , rm.bodmas_simplification.powers.square_cube_values
sq.arithmetic.direct_inverse -> rm.ratio_proportion.proportion.proportion_types
sq.arithmetic.square_roots -> rm.square_cube_root.square_root.square_root
sq.arithmetic.ratio_time -> rm.time_speed_distance.basics.basics.speed_ratio , rm.ratio_proportion.ratio.ratio_problems
sq.arithmetic.percentage.percent_basics -> rm.percentage.basics.conversion
sq.arithmetic.percentage.successive_percent -> rm.percentage.change.increase_decrease.successive_change
sq.arithmetic.percentage.population_depreciation -> rm.percentage.applications.applied.population , rm.percentage.applications.applied.depreciation
sq.arithmetic.percentage.expenditure_consumption -> rm.percentage.change.increase_decrease.price_consumption
sq.arithmetic.ratio_proportion.ratio_basics -> rm.ratio_proportion.ratio.ratio_basics
sq.arithmetic.ratio_proportion.proportion_types -> rm.ratio_proportion.proportion.proportion_types
sq.arithmetic.ratio_proportion.coins_ages -> rm.ratio_proportion.ratio.ratio_problems , rm.ages.ages.present_past_future
sq.arithmetic.averages.average_basics -> rm.average.basics.simple , rm.average.weighted.weighted
sq.arithmetic.averages.replacement -> rm.average.changes.replacement
sq.arithmetic.averages.average_speed -> rm.time_speed_distance.average_speed.avg
sq.arithmetic.interest_simple.si_formula -> rm.interest.simple_interest.si
sq.arithmetic.interest_simple.si_instalments -> rm.interest.simple_interest.si.instalments_si
sq.arithmetic.interest_compound.ci_annual -> rm.interest.compound_interest.ci
sq.arithmetic.interest_compound.ci_si_difference -> rm.interest.compound_interest.comparison
sq.arithmetic.interest_compound.ci_instalments -> + rm.interest.compound_interest.ci / instalments_ci
sq.arithmetic.profit_loss.cp_sp_mp -> rm.profit_loss.basics.cp_sp , rm.profit_loss.discount.discount.marked_price
sq.arithmetic.profit_loss.false_weights -> rm.profit_loss.special.special.false_weight
sq.arithmetic.profit_loss.successive_transactions -> rm.profit_loss.special.special.multiple_transactions
sq.arithmetic.discount.successive_discount -> rm.profit_loss.discount.discount.successive_discount
sq.arithmetic.discount.discount_profit -> rm.profit_loss.discount.discount.mp_discount_profit
sq.arithmetic.partnership.simple_partnership -> rm.partnership.partnership.partnership.simple_partnership
sq.arithmetic.partnership.compound_partnership -> rm.partnership.partnership.partnership.compound_partnership
sq.arithmetic.mixture_alligation.alligation_rule -> rm.mixture_alligation.alligation.alligation
sq.arithmetic.mixture_alligation.replacement_mixture -> rm.mixture_alligation.mixtures.mixtures.replacement
sq.arithmetic.time_distance.speed_basics -> rm.time_speed_distance.basics.basics
sq.arithmetic.time_distance.relative_speed -> rm.time_speed_distance.relative_speed.relative
sq.arithmetic.time_distance.trains -> rm.trains
sq.arithmetic.time_distance.boats_streams -> rm.boats_streams
sq.arithmetic.time_distance.races -> rm.time_speed_distance.races.races
sq.arithmetic.time_work.work_efficiency -> rm.time_work.basics.efficiency , rm.time_work.combined.together
sq.arithmetic.time_work.pipes_cisterns -> rm.pipes_cisterns
sq.arithmetic.time_work.wages -> rm.time_work.wages.wages
sq.arithmetic.time_work.man_days -> rm.time_work.combined.together.mdh_formula
sq.algebra.identities_surds.identities -> rm.algebra.identities.identities
sq.algebra.identities_surds.surds_indices -> rm.bodmas_simplification.powers.indices
sq.algebra.identities_surds.x_plus_1_by_x -> rm.algebra.identities.identities.x_plus_1_by_x
sq.algebra.identities_surds.polynomials -> rm.algebra.polynomials.polynomials
sq.algebra.linear_graphs.linear_equations -> rm.algebra.equations.two_variables
sq.algebra.linear_graphs.slope_intercept -> + rm.algebra.equations.two_variables / graphs_intercepts_area
sq.geometry.elementary_figures -> rm.geometry
sq.geometry.lines_angles -> rm.geometry.lines_angles.angles
sq.geometry.congruence_similarity -> rm.geometry.triangles.triangle_theorems.congruence , rm.geometry.triangles.triangle_theorems.similarity
sq.geometry.triangle_centres.centroid -> rm.geometry.triangles.triangle_theorems.centres
sq.geometry.triangle_centres.incentre_circumcentre -> rm.geometry.triangles.triangle_theorems.centres
sq.geometry.triangle_centres.triangle_theorems -> rm.geometry.triangles.triangle_theorems.pythagoras , rm.geometry.triangles.triangle_theorems.midpoint_bpt
sq.geometry.circle_chords_tangents.chord_properties -> rm.geometry.circles.circles.chords
sq.geometry.circle_chords_tangents.tangent_properties -> rm.geometry.circles.circles.tangents
sq.geometry.circle_chords_tangents.cyclic_quadrilateral -> rm.geometry.circles.circles.cyclic_quadrilateral
sq.mensuration.area_perimeter_basic -> rm.mensuration_2d.rectilinear
sq.mensuration.plane_figures.triangle_area -> rm.mensuration_2d.rectilinear.triangles_area
sq.mensuration.plane_figures.quadrilateral_area -> rm.mensuration_2d.rectilinear.quads_area , rm.geometry.quadrilaterals.polygons
sq.mensuration.plane_figures.circle_sector -> rm.mensuration_2d.circular.circle
sq.mensuration.solids.cube_cuboid -> rm.mensuration_3d.prisms.cuboids
sq.mensuration.solids.cylinder_cone -> rm.mensuration_3d.round_solids.round.cylinder , rm.mensuration_3d.round_solids.round.cone
sq.mensuration.solids.sphere_hemisphere -> rm.mensuration_3d.round_solids.round.sphere , rm.mensuration_3d.round_solids.round.hemisphere
sq.mensuration.solids.prism_pyramid -> rm.mensuration_3d.others.prism_pyramid
sq.trigonometry.trig_ratios -> rm.trigonometry.ratios.ratios , rm.trigonometry.ratios.standard_angles
sq.trigonometry.degree_radian -> + rm.trigonometry.ratios.standard_angles / degree_radian
sq.trigonometry.complementary_angles -> rm.trigonometry.ratios.standard_angles.complementary_angles
sq.trigonometry.standard_identities.pythagorean_identities -> rm.trigonometry.identities.identities.pythagorean_identities
sq.trigonometry.standard_identities.max_min -> rm.trigonometry.identities.identities.max_min
sq.trigonometry.heights_distances.elevation -> rm.trigonometry.heights_distances.heights.elevation
sq.trigonometry.heights_distances.depression -> rm.trigonometry.heights_distances.heights.depression
sq.statistics.statistical_charts -> + rm.data_interpretation.charts.chart_types / histogram_frequency_polygon
sq.statistics.standard_deviation -> + rm.statistics.dispersion.dispersion / standard_deviation
sq.statistics.tables_graphs.di_tables -> rm.data_interpretation.charts.chart_types.table
sq.statistics.tables_graphs.di_bar_line -> rm.data_interpretation.charts.chart_types.bar_graph , rm.data_interpretation.charts.chart_types.line_graph
sq.statistics.tables_graphs.di_pie -> rm.data_interpretation.charts.chart_types.pie_chart
sq.statistics.central_tendency.mean_types -> rm.statistics.central_tendency.mean_median_mode.mean_frequency
sq.statistics.central_tendency.median_mode -> rm.statistics.central_tendency.mean_median_mode.median , rm.statistics.central_tendency.mean_median_mode.mode
sq.statistics.probability.coins_dice -> bq.probability.basic_probability.coins_dice
sq.statistics.probability.cards_balls -> bq.probability.basic_probability.cards , bq.probability.basic_probability.balls_bags

# ------------------------------------------------------------ Maths: Banking
bq.simplification.bodmas.brackets -> rm.bodmas_simplification.bodmas.order
bq.simplification.bodmas.fractions_decimals -> rm.bodmas_simplification.fraction_simplification.fractions
bq.simplification.powers_roots.square_roots -> rm.square_cube_root
bq.simplification.powers_roots.indices -> rm.bodmas_simplification.powers.indices
bq.simplification.percentage_based.percent_of -> + rm.bodmas_simplification.fraction_simplification.fractions / percentage_based
bq.approximation.rounding.decimal_rounding -> rm.approximation.approximation.approx.rounding
bq.approximation.rounding.root_approx -> rm.approximation.approximation.approx.approx_roots_percent
bq.approximation.rounding.percent_approx -> rm.approximation.approximation.approx.approx_roots_percent
bq.number_series.missing_series.difference_based.first_difference -> rr.number_series.difference.constant_difference , rr.number_series.difference.increasing_difference
bq.number_series.missing_series.difference_based.second_difference -> rr.number_series.difference.second_difference
bq.number_series.missing_series.multiplication_based.mixed_operation -> rr.number_series.ratio.multiply_add
bq.number_series.missing_series.power_based.square_cube_series -> rr.number_series.powers.power_offset
bq.number_series.missing_series.power_based.prime_series -> rr.number_series.special.prime
bq.number_series.missing_series.alternate.alternate_series -> rr.number_series.alternate.alternate
bq.number_series.wrong_series.wrong_term -> rr.number_series.task.wrong_term
bq.number_series.new_pattern.statement_series -> + rr.number_series.task / new_pattern_statement_series
bq.percentage.basics.fraction_percent -> rm.percentage.basics.conversion.fraction_percent
bq.percentage.basics.percent_change -> rm.percentage.change.increase_decrease.increase_decrease
bq.percentage.applications.successive -> rm.percentage.change.increase_decrease.successive_change
bq.percentage.applications.population -> rm.percentage.applications.applied.population , rm.percentage.applications.applied.depreciation
bq.percentage.applications.expenditure -> rm.percentage.change.increase_decrease.price_consumption
bq.percentage.applications.elections_exams -> rm.percentage.applications.applied.elections , rm.percentage.applications.applied.marks_exam , rm.percentage.applications.applied.income_expenditure
bq.ratio_proportion.ratio.compound_ratio -> rm.ratio_proportion.ratio.ratio_basics.compound_ratio , rm.ratio_proportion.ratio.ratio_basics.duplicate_triplicate
bq.ratio_proportion.ratio.ratio_change -> rm.ratio_proportion.ratio.ratio_problems.changed_ratio
bq.ratio_proportion.proportion.mean_third -> rm.ratio_proportion.proportion.proportion_types.mean_proportional , rm.ratio_proportion.proportion.proportion_types.third_proportional , rm.ratio_proportion.proportion.proportion_types.fourth_proportional
bq.ratio_proportion.proportion.direct_inverse -> rm.ratio_proportion.proportion.proportion_types.direct_proportion , rm.ratio_proportion.proportion.proportion_types.inverse_proportion
bq.ratio_proportion.coins_salary.distribution -> rm.ratio_proportion.ratio.ratio_problems.distribution
bq.average.simple_average.replacement -> rm.average.changes.replacement
bq.average.simple_average.consecutive -> rm.average.basics.simple.consecutive_average
bq.average.weighted_average.group_average -> rm.average.weighted.weighted.combined_average
bq.average.weighted_average.cricket_marks -> rm.average.weighted.special_average
bq.profit_loss.cp_sp.profit_percent -> rm.profit_loss.basics.cp_sp.profit_percent , rm.profit_loss.basics.cp_sp.loss_percent
bq.profit_loss.cp_sp.same_sp -> rm.profit_loss.special.special.two_articles_same_sp
bq.profit_loss.discount.successive_discount -> rm.profit_loss.discount.discount.successive_discount
bq.profit_loss.discount.dishonest -> rm.profit_loss.special.special.false_weight
bq.interest.simple_interest.si_basic -> rm.interest.simple_interest.si
bq.interest.compound_interest.ci_annual -> rm.interest.compound_interest.ci
bq.interest.compound_interest.ci_si_difference -> rm.interest.compound_interest.comparison
bq.interest.compound_interest.instalments -> sq.arithmetic.interest_compound.ci_instalments
bq.interest.compound_interest.growth_depreciation -> rm.interest.growth.growth
bq.partnership.profit_share.simple_partnership -> rm.partnership.partnership.partnership.simple_partnership
bq.partnership.profit_share.compound_partnership -> rm.partnership.partnership.partnership.compound_partnership
bq.partnership.profit_share.working_partner -> rm.partnership.partnership.partnership.working_partner
bq.mixtures_alligation.alligation.mean_price -> rm.mixture_alligation.alligation.alligation.mean_price
bq.mixtures_alligation.alligation.ratio_mixing -> rm.mixture_alligation.alligation.alligation.alligation_rule
bq.mixtures_alligation.replacement.removal_replacement -> rm.mixture_alligation.mixtures.mixtures.replacement
bq.time_work.work_efficiency.lcm_method -> rm.time_work.basics.efficiency.lcm_method
bq.time_work.work_efficiency.alternate_days -> rm.time_work.combined.together.alternate_days , rm.time_work.combined.together.join_leave
bq.time_work.work_efficiency.men_women_children -> rm.time_work.combined.together.men_women_children
bq.time_work.work_efficiency.wages -> rm.time_work.wages.wages
bq.pipes_cisterns.inlet_outlet.leak -> rm.pipes_cisterns.special.leakage.leakage
bq.pipes_cisterns.inlet_outlet.alternate_opening -> rm.pipes_cisterns.special.leakage.alternate_opening
bq.time_speed_distance.speed_basics.average_speed -> rm.time_speed_distance.average_speed.avg
bq.time_speed_distance.speed_basics.relative_speed -> rm.time_speed_distance.relative_speed.relative
bq.time_speed_distance.trains.train_platform -> rm.trains.crossing
bq.time_speed_distance.boats_streams.upstream_downstream -> rm.boats_streams
bq.time_speed_distance.races.head_start -> rm.time_speed_distance.races.races
bq.ages.age_ratio.present_past_future -> rm.ages.ages.present_past_future
bq.mensuration.two_d.rectangle_square -> rm.mensuration_2d.rectilinear.squares_rectangles
bq.mensuration.two_d.triangle -> rm.mensuration_2d.rectilinear.triangles_area
bq.mensuration.two_d.circle -> rm.mensuration_2d.circular.circle
bq.mensuration.three_d.cuboid_cube -> rm.mensuration_3d.prisms.cuboids
bq.mensuration.three_d.cylinder_cone_sphere -> rm.mensuration_3d.round_solids.round
bq.data_interpretation.di_types.table_di -> rm.data_interpretation.charts.chart_types.table
bq.data_interpretation.di_types.bar_di -> rm.data_interpretation.charts.chart_types.bar_graph
bq.data_interpretation.di_types.line_di -> rm.data_interpretation.charts.chart_types.line_graph
bq.data_interpretation.di_types.pie_di -> rm.data_interpretation.charts.chart_types.pie_chart
bq.data_interpretation.di_types.mixed_di -> rm.data_interpretation.charts.chart_types.mixed_graph
bq.data_interpretation.di_types.caselet_di -> + rm.data_interpretation.charts.chart_types / caselet
bq.data_interpretation.di_types.missing_di -> rm.data_interpretation.calculations.calc.missing_data
bq.data_interpretation.arithmetic_di.arithmetic_di_sets -> + rm.data_interpretation.calculations.calc / arithmetic_sets
bq.number_system.divisibility.hcf_lcm -> rm.lcm_hcf
bq.number_system.divisibility.unit_digit -> rm.number_system.unit_digit.unit_digit

# ------------------------------------------------- Maths: Station Master (CEN)
smb.basic_science_math.mathematics.number_system -> rm.number_system
smb.basic_science_math.mathematics.ratio_proportion -> rm.ratio_proportion
smb.basic_science_math.mathematics.averages -> rm.average
smb.basic_science_math.mathematics.percentages -> rm.percentage
smb.basic_science_math.mathematics.profit_loss_discount -> rm.profit_loss
smb.basic_science_math.mathematics.time_speed_distance -> rm.time_speed_distance
smb.basic_science_math.mathematics.power_work -> rm.time_work
smb.basic_science_math.mathematics.algebra -> rm.algebra
smb.basic_science_math.mathematics.linear_equations -> rm.algebra.equations
smb.basic_science_math.mathematics.arithmetic_progression -> + rm.algebra.equations.one_variable / arithmetic_progression
smb.basic_science_math.mathematics.lcm_hcf -> rm.lcm_hcf
smb.basic_science_math.mathematics.geometry_trigonometry -> rm.geometry , rm.trigonometry
smb.basic_science_math.mathematics.area_volumes -> rm.mensuration_2d , rm.mensuration_3d
smb.basic_science_math.mathematics.probability -> bq.probability
smb.basic_science_math.mathematics.statistics -> rm.statistics
smb.basic_science_math.basic_science.units_measurements -> ph.units_measurements
smb.basic_science_math.basic_science.mass_weight_density -> ph.units_measurements.mass_density
smb.basic_science_math.basic_science.work_power_energy -> ph.work_energy_power
smb.basic_science_math.basic_science.kinetic_energy -> ph.work_energy_power.energy
smb.basic_science_math.basic_science.friction -> ph.laws_of_motion.friction
smb.basic_science_math.basic_science.speed_velocity -> ph.motion.description
smb.basic_science_math.basic_science.heat_temperature -> ph.heat_thermodynamics
smb.basic_science_math.basic_science.basic_electricity -> ph.electricity
smb.basic_science_math.basic_science.levers_machines -> ph.simple_machines
smb.data_analysis.venn -> rr.venn
smb.data_analysis.data_sufficiency -> rr.data_sufficiency , bq.data_sufficiency
smb.data_analysis.data_arrangement -> rr.analytical
smb.data_analysis.multi_source.text_data -> rr.statements.inference
smb.data_analysis.multi_source.tabular_data -> rm.data_interpretation.charts.chart_types.table
smb.data_analysis.multi_source.charts_graphs -> rm.data_interpretation.charts.chart_types.bar_graph , rm.data_interpretation.charts.chart_types.line_graph
smb.data_analysis.multi_source.pie_chart -> rm.data_interpretation.charts.chart_types.pie_chart
smb.data_analysis.multi_source.scatter_plot -> + rm.data_interpretation.charts.chart_types / scatter_plot
smb.data_analysis.multi_source.statistical_distribution -> + rm.data_interpretation.charts.chart_types / distribution_curve

# ------------------------------- Calendar, clock, ages, DI: one home per topic
rm.calendar_clock.calendar.calendar.odd_days -> rr.calendar_clock.calendar.odd_days
rm.calendar_clock.calendar.calendar.leap_year -> + rr.calendar_clock.calendar / leap_year
rm.calendar_clock.calendar.calendar.day_of_date -> rr.calendar_clock.calendar.day_of_date
rm.calendar_clock.calendar.calendar.repeating_calendar -> rr.calendar_clock.calendar.repeating_calendar
rm.calendar_clock.clock.clock.angle_between_hands -> rr.calendar_clock.clock.hand_angle
rm.calendar_clock.clock.clock.hands_coincide -> rr.calendar_clock.clock.coinciding
rm.calendar_clock.clock.clock.fast_slow_clock -> + rr.calendar_clock.clock / fast_slow_clock
rr.data_interpretation.tables.table_reading -> rm.data_interpretation.charts.chart_types.table
rr.maps_graphs.graphs.simple_graph -> rm.data_interpretation.charts.chart_types

# ------------------------------------------------------------ Reasoning: SSC
sr.semantic_analogy.word_relation.synonym_antonym -> rr.analogy.word.meaning
sr.semantic_analogy.word_relation.part_whole -> rr.analogy.word.relation.part_whole , rr.analogy.word.relation.worker_tool , rr.analogy.word.relation.cause_effect
sr.semantic_analogy.word_relation.gk_based -> rr.analogy.word.relation.country_capital
sr.number_analogy.arithmetic.operations -> rr.analogy.number.arithmetic
sr.number_analogy.arithmetic.powers -> rr.analogy.number.powers
sr.number_analogy.letter_number.letter_position -> rr.analogy.letter_number
sr.figural_analogy -> rr.analogy.figure
sr.semantic_classification.word_odd_one.category -> rr.classification.word.category
sr.semantic_classification.word_odd_one.meaning -> rr.classification.word.meaning
sr.number_classification.number_odd_one.number_property -> rr.classification.number
sr.number_classification.number_odd_one.pair_relation -> rr.classification.number.number_pairs
sr.figural_classification -> rr.classification.figure
sr.semantic_series.letter_series.letter_pattern -> rr.alphabet_series.letter_series
sr.number_series.patterns.difference -> rr.number_series.difference
sr.number_series.patterns.ratio -> rr.number_series.ratio
sr.number_series.patterns.squares_cubes -> rr.number_series.powers
sr.number_series.patterns.alternate -> rr.number_series.alternate
sr.number_series.question_type.missing_term -> rr.number_series.task.missing_term
sr.number_series.question_type.wrong_term -> rr.number_series.task.wrong_term
sr.alpha_numeric_series.alphabet_series.letter_positions -> rr.alphabet_series.position
sr.alpha_numeric_series.alphabet_series.letter_gaps -> rr.alphabet_series.letter_series.skip
sr.alpha_numeric_series.mixed_series.combined_pattern -> rr.alphabet_series.alpha_numeric
sr.alpha_numeric_series.mixed_series.position_based -> rr.alphabet_series.alpha_numeric.element_position
sr.non_verbal_series -> sr.figural_series
sr.problem_solving.logic_problems.ordering_ranking -> rr.order_ranking
sr.problem_solving.logic_problems.puzzles_basic -> rr.analytical.puzzles
sr.problem_solving.logic_problems.seating -> rr.analytical.seating.linear , rr.analytical.seating.circular
sr.word_building.word_formation.from_letters -> rr.jumbling.letters
sr.word_building.word_formation.meaningful_order -> rr.jumbling.words.meaningful_order
sr.coding_decoding.letter_coding.shift -> rr.coding_decoding.letter.forward_shift , rr.coding_decoding.letter.backward_shift , rr.coding_decoding.letter.variable_shift
sr.coding_decoding.letter_coding.reverse_opposite -> rr.coding_decoding.letter.reverse_order , rr.coding_decoding.letter.opposite
sr.coding_decoding.number_coding.position_values -> rr.coding_decoding.number.letter_positions
sr.coding_decoding.sentence_coding.common_word -> rr.coding_decoding.sentence
sr.numerical_operations.operations.sign_interchange -> rr.math_operations.interchange
sr.numerical_operations.operations.missing_number -> rr.math_operations.missing_number
sr.symbolic_operations.symbol_ops.coded_operators -> rr.math_operations.substitution
sr.symbolic_operations.symbol_ops.inequality_symbols -> br.inequality.coded
sr.trends.trend_patterns.number_trends -> rr.number_series.task.next_term
sr.trends.trend_patterns.graph_trends -> rm.data_interpretation.charts.chart_types.line_graph
sr.space_orientation.directions.direction_sense -> rr.direction_distance.direction
sr.space_orientation.directions.shortest_distance -> rr.direction_distance.distance
sr.space_orientation.directions.shadows -> rr.direction_distance.shadow
sr.venn_diagrams.venn_types.logical_venn -> rr.venn.representation
sr.venn_diagrams.venn_types.count_regions -> rr.venn.counting
sr.drawing_inferences.inferences.assumptions -> rr.statements.assumption
sr.drawing_inferences.inferences.arguments -> rr.statements.argument
sr.drawing_inferences.inferences.courses_action -> rr.statements.course_action
sr.punched_hole -> rr.non_verbal.figures.paper_folding
sr.pattern_folding -> + rr.non_verbal.figures / pattern_completion
sr.embedded_figures -> rr.non_verbal.figures.embedded
sr.non_verbal_diagrams -> rr.non_verbal
sr.critical_thinking.critical.cause_effect -> rr.statements.cause_effect
sr.similarities_differences.compare.common_property -> rr.similarities.common
sr.similarities_differences.compare.distinguishing -> rr.similarities.differs
sr.statement_conclusion.conclusions.definite_conclusion -> rr.statements.conclusion
sr.statement_conclusion.conclusions.data_conclusion -> + rr.statements.conclusion / conclusions_from_data
sr.syllogistic_reasoning.syllogism.two_statement -> rr.syllogism.statements.two_statements
sr.syllogistic_reasoning.syllogism.multi_statement -> rr.syllogism.statements.three_statements
sr.syllogistic_reasoning.syllogism.possibility -> rr.syllogism.cases.possibility
sr.decision_making.decisions.eligibility -> rr.decision_making.eligibility
sr.decision_making.decisions.data_sufficiency -> rr.data_sufficiency.reasoning_ds
sr.decision_making.decisions.analytical_puzzles -> rr.analytical.puzzles.multi_attribute
sr.relationship_concepts.blood_relations.family -> rr.blood_relations
sr.following_directions.instructions.input_output -> br.input_output
sr.jumbling.jumbles.word_jumble -> rr.jumbling.letters.form_word
sr.jumbling.jumbles.logical_sequence -> rr.jumbling.words.meaningful_order
sr.age_calculations.ages.present_age -> rm.ages.ages.present_past_future.present_age
sr.age_calculations.ages.age_ratio -> rm.ages.ages.present_past_future.ratio_of_ages
sr.calendar_clock.calendar.odd_days -> rr.calendar_clock.calendar.odd_days , rr.calendar_clock.calendar.day_of_date
sr.calendar_clock.calendar.leap_years -> rm.calendar_clock.calendar.calendar.leap_year , rr.calendar_clock.calendar.repeating_calendar
sr.calendar_clock.clock.hand_angles -> rr.calendar_clock.clock.hand_angle
sr.calendar_clock.clock.gain_loss -> rm.calendar_clock.clock.clock.fast_slow_clock
sr.calendar_clock.clock.mirror_clock -> rr.calendar_clock.clock.mirror_time

# -------------------------------------------------------- Reasoning: Banking
br.syllogism.basic.all_some_no -> rr.syllogism.statements
br.syllogism.basic.possibility -> rr.syllogism.cases.possibility
br.syllogism.only_few.only_few_cases -> + rr.syllogism.cases / only_a_few
br.syllogism.reverse_syllogism.find_statements -> + rr.syllogism.cases / reverse_syllogism
br.coding_decoding.letter_coding.shift_coding -> rr.coding_decoding.letter.forward_shift , rr.coding_decoding.letter.backward_shift
br.coding_decoding.letter_coding.reverse_coding -> rr.coding_decoding.letter.reverse_order , rr.coding_decoding.letter.opposite
br.coding_decoding.sentence_coding.chinese_coding -> rr.coding_decoding.sentence
br.coding_decoding.new_coding.number_symbol -> rr.coding_decoding.symbol , rr.coding_decoding.mixed
br.blood_relations.family_tree.direct_relation -> rr.blood_relations.direct
br.blood_relations.family_tree.coded_relation -> rr.blood_relations.coded
br.blood_relations.family_tree.puzzle_relation -> rr.blood_relations.puzzle
br.direction_sense.distance.pythagoras -> rr.direction_distance.distance.shortest_distance
br.direction_sense.distance.point_based -> rr.direction_distance.coded.point_to_point
br.direction_sense.distance.shadow -> rr.direction_distance.shadow
br.order_ranking.position.total_persons -> rr.order_ranking.position.total_count
br.order_ranking.position.comparison_ranking -> rr.order_ranking.comparison
br.alphanumeric_series.element_series.preceded_followed -> rr.alphabet_series.alpha_numeric.element_count
br.alphanumeric_series.element_series.word_formation -> rr.jumbling.letters.word_formation
br.seating_arrangement.linear.single_row -> rr.analytical.seating.linear
br.seating_arrangement.linear.double_row -> + rr.analytical.seating / double_row_facing
br.seating_arrangement.linear.unknown_persons -> + rr.analytical.seating / unknown_persons
br.seating_arrangement.circular.facing_centre -> rr.analytical.seating.circular
br.seating_arrangement.circular.mixed_facing -> + rr.analytical.seating / circular_mixed_facing
br.seating_arrangement.polygon.corner_side -> rr.analytical.seating.square_rect
br.puzzles.floor.floor_based -> rr.analytical.puzzles.floor_box
br.puzzles.floor.floor_flat -> + rr.analytical.puzzles / floor_flat
br.puzzles.box.stacked_boxes -> rr.analytical.puzzles.floor_box
br.puzzles.scheduling.day_month -> rr.analytical.puzzles.scheduling
br.puzzles.scheduling.date_based -> + rr.analytical.puzzles / date_based
br.puzzles.categorised.parameters -> rr.analytical.puzzles.multi_attribute
br.puzzles.categorised.comparison_puzzle -> rr.analytical.puzzles.comparison_puzzle
br.data_sufficiency.ds_reasoning.ds_arrangement -> rr.data_sufficiency.reasoning_ds
br.logical_reasoning.statement_based.assumption -> rr.statements.assumption
br.logical_reasoning.statement_based.conclusion -> rr.statements.conclusion
br.logical_reasoning.statement_based.course_action -> rr.statements.course_action
br.logical_reasoning.statement_based.argument -> rr.statements.argument
br.logical_reasoning.critical.strengthen_weaken -> sr.critical_thinking.critical.strengthen_weaken
br.logical_reasoning.critical.inference -> rr.statements.inference
br.logical_reasoning.critical.cause_effect -> rr.statements.cause_effect
br.miscellaneous.odd_pair.meaningful_words -> rr.jumbling.letters.form_word
br.miscellaneous.odd_pair.number_based -> + rr.order_ranking.position / digit_arrangement

# ------------------------------------------------- Reasoning: Station Master
sml.logical_reasoning.binary_logic -> + rr.analytical.puzzles / binary_logic
sml.logical_reasoning.syllogism -> rr.syllogism
sml.logical_reasoning.clocks_calendars -> rr.calendar_clock
sml.logical_reasoning.assumptions -> rr.statements.assumption
sml.logical_reasoning.blood_relations -> rr.blood_relations
sml.logical_reasoning.family_tree -> rr.blood_relations.puzzle , rr.blood_relations.generation
sml.logical_reasoning.puzzles -> rr.analytical.puzzles
sml.reading_comprehension.main_idea -> en.comprehension.reading.main_idea
sml.reading_comprehension.supporting_idea -> en.comprehension.reading.detail
sml.reading_comprehension.application -> en.comprehension.reading.inference
sml.reading_comprehension.structure_style -> en.comprehension.reading.author_purpose
smr.analogy -> rr.analogy
smr.series_completion -> rr.number_series , rr.alphabet_series
smr.coding_decoding -> rr.coding_decoding
smr.ranking_arrangement -> rr.order_ranking , rr.analytical.seating

# ------------------------------------------------------------- Computer: SSC
ck.computer_basics.organisation -> bc.fundamentals.hardware
ck.computer_basics.cpu -> bc.fundamentals.hardware.cpu
ck.computer_basics.io_devices -> bc.fundamentals.hardware.io_devices
ck.computer_basics.memory -> bc.fundamentals.memory
ck.computer_basics.backup -> bc.fundamentals.memory.secondary_storage
ck.computer_basics.ports -> + bc.fundamentals.hardware / ports
ck.computer_basics.windows_explorer -> + bc.software.os / windows_explorer
ck.computer_basics.shortcuts -> bc.ms_office.shortcuts
ck.software.windows_os -> bc.software.os.windows_linux
ck.software.ms_word -> bc.ms_office.word
ck.software.ms_excel -> bc.ms_office.excel
ck.software.ms_powerpoint -> bc.ms_office.powerpoint
ck.internet_email.browsing -> bc.networking.internet.web_email
ck.internet_email.download_upload -> + bc.networking.internet / download_upload
ck.internet_email.email_account -> bc.networking.internet.web_email
ck.internet_email.e_banking -> bc.digital_banking.channels.internet_mobile_banking
ck.networking_security.devices_protocols -> bc.networking.network_basics.devices , bc.networking.internet.protocols
ck.networking_security.threats -> bc.security.threats
ck.networking_security.prevention -> bc.security.protection
ga.science_tech.computers_basic.computer_basics -> bc.fundamentals , bc.software , bc.networking , bc.security

# ------------------- General Awareness: old quick rows -> their detailed rows
ga.history.ancient.post_mauryan.sangam -> ga.history.ancient.sangam_age
ga.history.modern.british_policy.governors -> ga.history.modern.governor_generals
ga.history.modern.british_policy.acts -> ga.history.modern.constitutional_dev
ga.geography.physical_world.solar_system -> ga.geography.physical_world.universe
ga.geography.physical_world.earth_structure -> ga.geography.physical_world.earth_basics
ga.geography.physical_world.landforms -> ga.geography.physical_world.landform_types
ga.geography.physical_world.atmosphere -> ga.geography.physical_world.climatology
ga.geography.physical_world.oceans -> ga.geography.physical_world.oceanography
ga.geography.india_physical.physiography -> ga.geography.india_physical.physiographic
ga.geography.india_physical.rivers -> ga.geography.india_physical.drainage
ga.geography.india_physical.monsoon -> ga.geography.india_physical.climate_india
ga.geography.india_physical.soils_vegetation -> ga.geography.india_physical.soils_forests
ga.geography.india_economic.agriculture -> ga.geography.india_economic.agri
ga.geography.india_economic.minerals_energy -> ga.geography.india_economic.resources
ga.geography.india_economic.industries -> ga.geography.india_economic.industry
ga.geography.india_human.population -> ga.geography.india_human.demography
ga.geography.india_human.transport -> ga.geography.india_human.transport_network
ga.geography.world_regional.countries_capitals -> ga.geography.world_regional.countries
ga.geography.world_regional.world_features -> ga.geography.world_regional.world_physical
ga.geography.environment.biodiversity -> ga.geography.environment.ecology
ga.geography.environment.protected_areas -> ga.geography.environment.conservation
ga.geography.environment.climate_change -> ga.geography.environment.env_issues
ga.polity.constitution.making -> ga.polity.constitution.making_constitution , ga.polity.constitution.constituent_assembly , ga.polity.constitution.constitution_sources , ga.polity.constitution.preamble
ga.polity.constitution.rights_duties -> ga.polity.constitution.fundamental_rights , ga.polity.constitution.dpsp , ga.polity.constitution.fundamental_duties
ga.polity.constitution.amendments -> ga.polity.constitution.const_amendments , ga.polity.constitution.important_articles , ga.polity.constitution.schedules
ga.polity.government.union_executive -> ga.polity.government.president , ga.polity.government.vice_president , ga.polity.government.prime_minister , ga.polity.government.council_ministers
ga.polity.government.parliament -> ga.polity.government.parliament_basics , ga.polity.government.lok_sabha , ga.polity.government.rajya_sabha , ga.polity.government.parl_committees
ga.polity.government.state_government -> ga.polity.government.governor , ga.polity.government.chief_minister , ga.polity.government.state_legislature
ga.polity.government.local_government -> ga.polity.government.panchayati_raj , ga.polity.government.municipalities
ga.polity.judiciary.courts -> ga.polity.judiciary.supreme_court , ga.polity.judiciary.high_courts
ga.polity.bodies.election_commission -> ga.polity.bodies.eci , ga.polity.elections
ga.polity.bodies.other_bodies -> ga.polity.bodies.cag , ga.polity.bodies.upsc_psc , ga.polity.bodies.finance_commission , ga.polity.bodies.constitutional_bodies
ga.economy.basics.national_income -> ga.economy.basics.national_income_acc
ga.economy.basics.inflation -> ga.economy.basics.inflation_deflation
ga.economy.basics.sectors -> ga.economy.basics.economic_sectors
ga.economy.planning.niti_aayog -> ga.economy.planning.economic_planning , ga.economy.planning.five_year_plans
ga.economy.external.trade -> ga.economy.external.foreign_trade
ga.economy.external.world_bodies -> ga.economy.external.intl_economic_orgs
ga.art_culture.performing.dances -> ga.static_gk.indian_art_culture.classical_dances , ga.static_gk.indian_art_culture.folk_dances
ga.art_culture.performing.music -> ga.static_gk.indian_art_culture.indian_music , ga.static_gk.indian_art_culture.instruments
ga.art_culture.heritage.monuments -> ga.static_gk.indian_art_culture.architecture
ga.art_culture.heritage.festivals -> ga.static_gk.indian_art_culture.festivals_fairs
ga.art_culture.heritage.literature -> ga.static_gk.indian_art_culture.languages_literature
ga.static_gk.world_geo_facts.world_country_facts.capitals_currencies -> ga.geography.world_regional.countries.capitals , ga.geography.world_regional.countries.currencies
ga.static_gk.world_geo_facts.world_country_facts.national_symbols_world -> ga.geography.world_regional.countries.parliaments
ga.static_gk.world_geo_facts.world_country_facts.intl_borders -> ga.geography.world_regional.geo_lines.boundary_lines
ga.static_gk.parks_wildlife.protected_static.parks_states -> ga.geography.environment.conservation.national_parks
ga.static_gk.parks_wildlife.protected_static.tiger_elephant -> ga.geography.environment.conservation.wildlife_sanctuaries
ga.general_science.physics.physics_basics -> ph
ga.general_science.chemistry.chemistry_basics -> ch
ga.general_science.biology.human_body -> bi.human_body , bi.nutrition_digestion , bi.respiration , bi.circulatory , bi.excretory , bi.nervous , bi.endocrine , bi.diseases_immunity , bi.vitamins_minerals
ga.general_science.biology.plants_animals -> bi.introduction , bi.cell , bi.cell_division , bi.tissues , bi.classification , bi.plant_kingdom , bi.animal_kingdom , bi.reproduction , bi.genetics , bi.evolution , bi.microorganisms , bi.ecology , bi.biodiversity

# ------------------------------- Banking rows of GA <-> Banking Awareness
ga.economy.banking.rbi -> ba.rbi
ga.economy.banking.budget_tax -> ga.economy.banking.govt_budget , ga.economy.banking.taxation
ga.economy.banking.money_banking.banks_types -> ba.banking_history.structure
ga.economy.banking.reserve_bank.rbi_functions -> ba.rbi.rbi_basics.rbi_functions
ga.economy.banking.reserve_bank.rbi_governors -> ba.rbi.rbi_basics.rbi_governors
ga.economy.banking.monetary_policy.policy_rates -> ba.rbi.monetary_policy.policy_rates , ba.rbi.monetary_policy.reserve_ratios
ga.economy.banking.monetary_policy.mpc -> ba.rbi.monetary_policy.mpc
ga.economy.banking.financial_institutions.regulators -> ba.financial_system.regulators
ga.economy.banking.financial_institutions.capital_markets -> ba.financial_system.markets.capital_market
ga.economy.banking.financial_inclusion.inclusion_schemes -> ba.products_services.inclusion.jan_dhan
ga.economy.banking.financial_inclusion.small_banks -> ba.banking_history.structure.payments_small_finance
ga.economy.banking.digital_payments.upi_systems -> ba.payment_systems.systems.imps_upi , ba.payment_systems.systems.neft_rtgs
ga.economy.banking.digital_payments.npci -> ba.payment_systems.systems.npci
ba.financial_system.regulators.international -> ga.economy.external.intl_economic_orgs
ba.public_finance.budget.deficits -> ga.economy.banking.govt_budget.deficits
ba.public_finance.budget.taxation -> ga.economy.banking.taxation
ba.public_finance.survey.indicators -> ga.economy.basics.indicators
fe.economics_governance.cag -> ga.polity.bodies.cag
fe.economics_governance.finance_commission -> ga.polity.bodies.finance_commission

# ------------------------------------------------- Railway ALP / JE technical
technical.units_measurements -> ph.units_measurements
technical.basic_electricity -> ph.electricity
technical.work_power_energy -> ph.work_energy_power
technical.levers_pulleys -> ph.simple_machines
technical.heat_temperature -> ph.heat_thermodynamics
technical.engineering_mechanics -> jm.engineering_mechanics
technical.materials -> jm.materials
technical.environment -> ch.environmental_chemistry , jc.environmental

# --------------------------------- Professional IT: taught twice in one tree
pk.programming_ds.design_techniques.brute_force -> + pk.algorithms.introduction / brute_force
pk.programming_ds.design_techniques.divide_conquer -> pk.algorithms.divide_conquer
pk.programming_ds.design_techniques.greedy -> pk.algorithms.greedy
pk.programming_ds.design_techniques.dynamic_programming -> pk.algorithms.dynamic_programming
pk.programming_ds.design_techniques.backtracking -> pk.algorithms.backtracking
pk.programming_ds.design_techniques.recursion_iteration -> pk.algorithms.recursion.recursive_vs_iterative
pk.programming_ds.design_techniques.memo_tabulation -> pk.algorithms.dynamic_programming.memoization , pk.algorithms.dynamic_programming.tabulation
pk.programming_ds.design_techniques.branch_bound -> pk.algorithms.advanced_design.branch_bound
pk.programming_ds.design_techniques.common_problems -> pk.algorithms.greedy , pk.algorithms.dynamic_programming
pk.programming_ds.graphs_ds.bfs -> pk.algorithms.graph_algorithms.bfs
pk.programming_ds.graphs_ds.dfs -> pk.algorithms.graph_algorithms.dfs
pk.programming_ds.graphs_ds.topological -> pk.algorithms.graph_algorithms.topological
pk.programming_ds.graphs_ds.mst -> pk.algorithms.mst.mst_definition
pk.programming_ds.graphs_ds.prim -> pk.algorithms.mst.prim
pk.programming_ds.graphs_ds.kruskal -> pk.algorithms.mst.kruskal
pk.programming_ds.graphs_ds.dijkstra -> pk.algorithms.shortest_paths.dijkstra

# ------------------------------------------------ Railway JE: CEN extra lines
gs.physics.safety.environment_education -> ga.geography.environment.env_issues
gs.physics.safety.it_literacy -> bc.fundamentals , bc.software

# ------------- Old IT subjects: same row under another name (closer rule wins)
cn.introduction.types.pan -> pk.computer_networks.network_types.pan_lan_man_wan
cn.introduction.types.lan -> pk.computer_networks.network_types.pan_lan_man_wan
cn.introduction.types.man -> pk.computer_networks.network_types.pan_lan_man_wan
cn.introduction.types.wan -> pk.computer_networks.network_types.pan_lan_man_wan
cn.introduction.types.wlan -> pk.computer_networks.network_types.wlan_can
cn.introduction.types.can -> pk.computer_networks.network_types.wlan_can
cn.introduction.topologies.comparison -> pk.computer_networks.network_types.topology_pros_cons
cn.introduction.architecture.client_server -> pk.computer_networks.network_types.client_server_p2p
cn.introduction.architecture.peer_to_peer -> pk.computer_networks.network_types.client_server_p2p
cn.introduction.fundamentals.objectives -> pk.computer_networks.introduction.goals
cn.models.osi_model.layering_need -> pk.computer_networks.osi.intro
cn.models.tcpip_model.protocols_by_layer -> pk.computer_networks.tcpip.protocol_mapping
cn.models.tcpip_model.layer_functions -> pk.computer_networks.tcpip
cn.models.addressing.logical_address -> pk.computer_networks.ip_addressing.ipv4_structure
cn.models.addressing.port_address -> pk.computer_networks.transport_layer.ports
cn.models.addressing.specific_address -> pk.computer_networks.application_layer.url_uri
cn.models.services.connection_oriented -> pk.computer_networks.introduction.connections
cn.models.services.qos_basics -> pk.computer_networks.performance.qos
cn.physical.impairments_capacity.throughput_latency -> pk.computer_networks.performance.bandwidth_throughput , pk.computer_networks.performance.latency
cn.physical.impairments_capacity.bandwidth_delay -> pk.computer_networks.performance.bdp
cn.physical.guided_media.optical_fibre -> pk.computer_networks.transmission.optical_fiber
cn.data_link.arq.stop_and_wait_arq -> pk.computer_networks.data_link.stop_wait
cn.mac_ethernet.multiple_access.pure_aloha -> pk.computer_networks.mac_ethernet.aloha
cn.mac_ethernet.multiple_access.random_access -> pk.computer_networks.mac_ethernet.multiple_access
cn.mac_ethernet.ethernet.mac_addressing -> pk.computer_networks.mac_ethernet.mac_address
cn.mac_ethernet.lan_switching.bridges -> pk.computer_networks.devices_switching.bridge
cn.mac_ethernet.vlan.concept -> pk.computer_networks.mac_ethernet.vlan
cn.mac_ethernet.vlan.tagging_trunking -> pk.computer_networks.mac_ethernet.ieee_8021q
cn.network_layer.basics.datagram_vc -> pk.computer_networks.devices_switching.datagram_vc
cn.network_layer.ipv4.ttl_options -> pk.computer_networks.network_layer.ttl
cn.network_layer.ipv4_addressing.notation -> pk.computer_networks.ip_addressing.ipv4_structure
cn.network_layer.ipv4_addressing.private_special -> pk.computer_networks.ip_addressing.public_private , pk.computer_networks.ip_addressing.special
cn.network_layer.ipv6.address_format -> pk.computer_networks.network_layer.ipv6_structure
cn.network_layer.support_protocols.arp -> pk.computer_networks.network_layer.arp_dhcp_icmp
cn.routing.distance_vector.algorithm -> pk.computer_networks.routing.distance_vector
cn.routing.distance_vector.count_to_infinity -> pk.computer_networks.routing.loops
cn.routing.link_state.algorithm -> pk.computer_networks.routing.link_state
cn.transport.basics.mux_demux -> pk.computer_networks.udp.multiplexing
cn.transport.congestion.leaky_token_bucket -> pk.computer_networks.performance.leaky_bucket , pk.computer_networks.performance.token_bucket
cn.transport.congestion.numericals -> pk.computer_networks.transport_layer.congestion
cn.application.basics.client_server_p2p -> pk.computer_networks.network_types.client_server_p2p
cn.application.web_http.www_urls -> pk.computer_networks.application_layer.url_uri , pk.computer_networks.application_layer.web_browsing
cn.application.email.architecture -> pk.computer_networks.application_layer.email_process
cn.security.attacks.spoofing -> pk.computer_networks.security.spoofing_sniffing
cn.security.attacks.sniffing_hijacking -> pk.computer_networks.security.spoofing_sniffing
cn.security.attacks.malware -> pk.cyber_security.attacks.malware
cn.security.cryptography.diffie_hellman -> pk.cryptography.asymmetric.diffie_hellman
cn.wireless.wlan_80211.standards -> pk.computer_networks.wireless.wifi_standards
cn.wireless.cellular.gsm -> pk.computer_networks.wireless.gsm_cdma
cn.wireless.cellular.lte_5g -> pk.computer_networks.wireless.generations
cn.wireless.cellular.cellular_concept -> pk.computer_networks.wireless.cellular
cn.devices_advanced.devices.devices_by_layer -> pk.computer_networks.devices_switching.layer_classification
cn.devices_advanced.commands.traceroute -> pk.computer_networks.management.ping_traceroute
cn.devices_advanced.commands.nslookup_dig -> pk.computer_networks.management.netstat_nslookup
cn.devices_advanced.troubleshooting -> pk.computer_networks.management.troubleshooting
cn.devices_advanced.iot_cloud.data_centre -> pk.computer_networks.management.data_center
os.introduction.basics.definition_goals -> pk.operating_systems.fundamentals.intro , pk.operating_systems.fundamentals.objectives
os.introduction.basics.os_as_manager -> pk.operating_systems.fundamentals.objectives
os.introduction.types.multiprocessor -> pk.operating_systems.os_types.multiprocessing
os.introduction.examples.windows_linux_unix -> pk.operating_systems.linux_windows.linux_vs_windows
os.introduction.examples.android_ios -> pk.operating_systems.os_types.mobile
os.functions_services.functions -> pk.operating_systems.fundamentals.components_services
os.functions_services.services -> pk.operating_systems.fundamentals.components_services
os.functions_services.modes.privileged_instructions -> pk.operating_systems.fundamentals.user_kernel_mode
os.functions_services.modes.interrupts_traps -> pk.operating_systems.architecture.interrupts_traps
os.system_calls.basics -> pk.operating_systems.architecture.syscall_interface
os.system_calls.types.file_manipulation -> pk.operating_systems.architecture.file_calls
os.system_calls.types.device_info -> pk.operating_systems.architecture.device_calls , pk.operating_systems.architecture.info_calls
os.paging_segmentation.tlb -> pk.operating_systems.paging_segmentation.tlb
os.file_systems.implementation.fat_ntfs -> pk.operating_systems.linux_windows.ntfs_fat
os.protection_security.protection.goals_principles -> pk.operating_systems.protection_security.principles
os.protection_security.security.authentication -> pk.operating_systems.protection_security.authn_authz
os.distributed_os.basics.definition_goals -> pk.operating_systems.distributed_os.basics
os.distributed_os.basics.architectures -> pk.operating_systems.distributed_os.architecture
os.distributed_os.communication.clock_sync -> pk.operating_systems.distributed_os.sync
db.introduction.basics.dbms_definition -> pk.dbms.introduction.intro
db.introduction.basics.data_information -> pk.dbms.introduction.intro
db.introduction.users_roles.users -> pk.dbms.introduction.users_dba
db.data_models.models.hierarchical_network -> pk.dbms.models.hierarchical , pk.dbms.models.network
db.er_model.extended_er -> pk.dbms.er_model.eer
db.er_model.er_to_relational -> pk.dbms.er_model.er_to_relational
db.relational_model.concepts -> pk.dbms.er_model.tables_tuples
db.relational_algebra.joins_division.natural_theta -> pk.dbms.relational_model.joins
db.sql.dml.insert_update_delete -> pk.dbms.sql.insert , pk.dbms.sql.update , pk.dbms.sql.delete
db.sql.subqueries.set_operations -> pk.dbms.sql_advanced.set_ops
db.normalization.dependencies.fd_basics -> pk.dbms.functional_dependencies.intro
db.normalization.normal_forms.first_nf -> pk.dbms.normalisation.nf1
db.normalization.normal_forms.second_nf -> pk.dbms.normalisation.nf2
db.normalization.normal_forms.third_nf -> pk.dbms.normalisation.nf3
db.normalization.normal_forms.higher_nf -> pk.dbms.normalisation.nf4 , pk.dbms.normalisation.nf5
db.indexing.file_organisation.hashed_files -> pk.dbms.indexing.static_hashing
db.transactions.schedules.anomalies -> pk.dbms.concurrency.problems
db.concurrency_control.locking.two_phase -> pk.dbms.concurrency.two_pl
db.concurrency_control.optimistic -> pk.dbms.concurrency.optimistic
db.recovery.log_recovery.deferred_immediate -> pk.dbms.recovery.deferred , pk.dbms.recovery.immediate
db.recovery.log_recovery.write_ahead_log -> pk.dbms.recovery.wal
db.recovery.other_recovery.backup -> pk.dbms.security_advanced.backup_restore
db.query_processing.processing.steps -> pk.dbms.query_processing.basics
db.advanced_databases.distributed.fragmentation_replication -> pk.dbms.distributed.fragmentation , pk.dbms.distributed.replication
db.database_security.access_control.authorisation -> pk.dbms.security_advanced.authn_authz , pk.dbms.security_advanced.grant_revoke
db.database_security.access_control.dac_mac_rbac -> pk.dbms.security_advanced.rbac
db.database_security.threats.encryption_auditing -> pk.dbms.security_advanced.encryption , pk.dbms.security_advanced.auditing
ds.introduction.basics.definition_need -> pk.programming_ds.ds_fundamentals.intro_ds
ds.introduction.basics.classification -> pk.programming_ds.ds_fundamentals.linear_nonlinear
ds.introduction.basics.operations -> pk.programming_ds.ds_fundamentals.ds_operations
ds.arrays_strings.arrays.multi_dimensional -> pk.programming_ds.arrays_strings.multi_d
ds.arrays_strings.arrays.array_operations -> pk.programming_ds.arrays_strings.insert_delete , pk.programming_ds.arrays_strings.traversal
ds.linked_lists.singly.node_structure -> pk.programming_ds.linked_lists.singly
ds.linked_lists.singly.sll_operations -> pk.programming_ds.linked_lists.insert_delete
ds.linked_lists.singly.reversal_search -> pk.programming_ds.linked_lists.reverse , pk.programming_ds.linked_lists.traverse_search
ds.stacks.basics.implementation -> pk.programming_ds.stacks.array_impl , pk.programming_ds.stacks.list_impl
ds.trees.basics.terms -> pk.programming_ds.trees.terminology
ds.search_trees.bst.bst_property -> pk.programming_ds.trees.bst
ds.search_trees.bst.bst_insert_delete -> pk.programming_ds.trees.bst_operations
ds.search_trees.avl.balance_factor -> pk.programming_ds.advanced_trees.avl
ds.heaps.binary_heap.build_heap -> pk.programming_ds.advanced_trees.heapify
ds.heaps.heap_applications.heap_sort -> pk.algorithms.advanced_sorting.heap_sort
ds.graphs.basics.terms -> pk.programming_ds.graphs_ds.terminology
ds.graphs.traversal_basics -> pk.programming_ds.graphs_ds.bfs , pk.programming_ds.graphs_ds.dfs
ds.advanced.sets_union_find -> pk.algorithms.mst.union_find , pk.algorithms.advanced_design.disjoint_set
ds.arrays_strings.strings.pattern_matching -> pk.algorithms.string_matching
al.analysis.cases.amortised -> pk.algorithms.advanced_design.amortized
al.analysis.asymptotic.growth_order -> pk.algorithms.analysis.growth_rate
al.analysis.recurrences.recurrence_numericals -> pk.algorithms.recursion.formation
al.sorting.properties.comparison_table -> pk.algorithms.basic_sorting.case_analysis
al.backtracking.branch_bound.tsp -> pk.algorithms.np_complexity.tsp
al.complexity_classes.classes.approximation -> pk.algorithms.advanced_design.approximation
pk.programming_ds.complexity.open_addressing -> pk.algorithms.hashing.linear_probing , pk.algorithms.hashing.quadratic_probing , pk.algorithms.hashing.double_hashing
pk.programming_ds.searching.search_complexity -> pk.algorithms.searching.search_comparison
pk.programming_ds.sorting.comparison -> pk.algorithms.advanced_sorting.comparison_based
`;

export const INTO_UNIT = `
# programming_ds <-> algorithms (same tree, same content)
pk.programming_ds.searching -> pk.algorithms.searching
pk.programming_ds.sorting -> pk.algorithms.basic_sorting , pk.algorithms.advanced_sorting
pk.programming_ds.hashing_techniques -> pk.algorithms.hashing
pk.programming_ds.complexity -> pk.algorithms.analysis , pk.algorithms.recursion , pk.algorithms.hashing , pk.algorithms.advanced_design
# old Computer Networks subject
cn.introduction -> pk.computer_networks.introduction
cn.introduction.types -> pk.computer_networks.network_types
cn.introduction.topologies -> pk.computer_networks.network_types
cn.models.osi_model -> pk.computer_networks.osi
cn.models.tcpip_model -> pk.computer_networks.tcpip
cn.models.addressing -> pk.computer_networks.ip_addressing , pk.computer_networks.mac_ethernet , pk.computer_networks.transport_layer
cn.models.switching -> pk.computer_networks.devices_switching
cn.models.services -> pk.computer_networks.osi
cn.physical -> pk.computer_networks.transmission
cn.data_link -> pk.computer_networks.data_link
cn.mac_ethernet -> pk.computer_networks.mac_ethernet
cn.network_layer -> pk.computer_networks.network_layer
cn.network_layer.ipv4_addressing -> pk.computer_networks.ip_addressing
cn.network_layer.subnetting -> pk.computer_networks.ip_addressing
cn.routing -> pk.computer_networks.routing
cn.transport -> pk.computer_networks.transport_layer
cn.transport.udp -> pk.computer_networks.udp
cn.transport.other_qos -> pk.computer_networks.performance , pk.computer_networks.udp
cn.application -> pk.computer_networks.application_layer
cn.security -> pk.computer_networks.security
cn.wireless -> pk.computer_networks.wireless
cn.devices_advanced -> pk.computer_networks.management
cn.devices_advanced.devices -> pk.computer_networks.devices_switching
# old Operating Systems subject
os.introduction -> pk.operating_systems.fundamentals
os.introduction.types -> pk.operating_systems.os_types
os.functions_services -> pk.operating_systems.fundamentals
os.structures -> pk.operating_systems.architecture
os.system_calls -> pk.operating_systems.architecture
os.processes -> pk.operating_systems.processes
os.threads -> pk.operating_systems.threads
os.cpu_scheduling -> pk.operating_systems.scheduling
os.synchronization -> pk.operating_systems.synchronisation
os.deadlocks -> pk.operating_systems.deadlock
os.memory_management -> pk.operating_systems.memory_management
os.virtual_memory -> pk.operating_systems.virtual_memory
os.paging_segmentation -> pk.operating_systems.paging_segmentation
os.file_systems -> pk.operating_systems.file_systems
os.disk_scheduling -> pk.operating_systems.disk
os.io_management -> pk.operating_systems.io_systems
os.protection_security -> pk.operating_systems.protection_security
os.distributed_os -> pk.operating_systems.distributed_os
# old DBMS subject
db.introduction -> pk.dbms.introduction
db.data_models -> pk.dbms.models , pk.dbms.introduction
db.er_model -> pk.dbms.er_model
db.relational_model.keys -> pk.dbms.keys
db.relational_model.integrity -> pk.dbms.keys
db.relational_algebra -> pk.dbms.relational_model
db.sql -> pk.dbms.sql
db.sql.ddl -> pk.dbms.sql_ddl
db.sql.joins -> pk.dbms.sql_advanced
db.sql.subqueries -> pk.dbms.sql_advanced
db.sql.advanced -> pk.dbms.sql_advanced , pk.dbms.security_advanced
db.normalization -> pk.dbms.normalisation
db.normalization.dependencies -> pk.dbms.functional_dependencies , pk.dbms.normalisation
db.indexing -> pk.dbms.indexing
db.transactions -> pk.dbms.transactions
db.concurrency_control -> pk.dbms.concurrency
db.recovery -> pk.dbms.recovery
db.query_processing -> pk.dbms.query_processing
db.advanced_databases -> pk.dbms.distributed
db.advanced_databases.nosql -> pk.dbms.nosql
db.advanced_databases.warehouse_basics -> pk.dbms.security_advanced
db.database_security -> pk.dbms.security_advanced
# old Data Structures subject
ds.introduction -> pk.programming_ds.ds_fundamentals
ds.introduction.complexity -> pk.algorithms.analysis
ds.arrays_strings -> pk.programming_ds.arrays_strings
ds.linked_lists -> pk.programming_ds.linked_lists
ds.stacks -> pk.programming_ds.stacks
ds.queues -> pk.programming_ds.queues
ds.trees -> pk.programming_ds.trees
ds.search_trees -> pk.programming_ds.advanced_trees , pk.programming_ds.trees
ds.heaps -> pk.programming_ds.advanced_trees
ds.graphs -> pk.programming_ds.graphs_ds
ds.hashing -> pk.algorithms.hashing
ds.advanced -> pk.programming_ds.advanced_trees
# old Algorithms subject
al.introduction -> pk.algorithms.introduction
al.analysis -> pk.algorithms.analysis
al.analysis.recurrences -> pk.algorithms.recursion
al.searching -> pk.algorithms.searching
al.sorting -> pk.algorithms.basic_sorting , pk.algorithms.advanced_sorting
al.divide_conquer -> pk.algorithms.divide_conquer
al.greedy -> pk.algorithms.greedy
al.dynamic_programming -> pk.algorithms.dynamic_programming
al.graph_algorithms -> pk.algorithms.graph_algorithms
al.graph_algorithms.mst -> pk.algorithms.mst
al.graph_algorithms.shortest_paths -> pk.algorithms.shortest_paths
al.backtracking -> pk.algorithms.backtracking
al.backtracking.branch_bound -> pk.algorithms.advanced_design
al.string_algorithms -> pk.algorithms.string_matching
al.complexity_classes -> pk.algorithms.np_complexity
`;

/** Similar rows deliberately left apart; the admin decides. [a, b, why (shown in Hindi)] */
export const DOUBTFUL = [
  ['rm.statistics', 'st.central_tendency', 'Maths वाला 10वीं के स्तर का है, दूसरा SSC CGL के Statistics paper का graduate स्तर का'],
  ['bq.probability', 'st.probability_theory', 'Maths वाला basic है, Statistics paper वाला theory के साथ गहरा'],
  ['bi.ecology', 'ga.geography.environment', 'Ecosystem, pollution और climate change Biology और GK दोनों में हैं'],
  ['ga.polity.constitution.background', 'ga.history.modern.constitutional_dev', 'Regulating Act से Government of India Act तक की बातें Polity और History दोनों में हैं'],
  ['fe.economics_governance', 'ga.economy', 'SSC CGL के Finance paper का Economics गहरा है, GK वाला हल्का'],
  ['jc.engineering_mechanics', 'jm.engineering_mechanics', 'Engineering Mechanics Civil और Mechanical दोनों papers में है'],
  ['jc.solid_mechanics', 'jm.strength_materials', 'Strength of Materials Civil और Mechanical दोनों papers में है'],
  ['jc.fluid_hydraulics', 'jm.fluid_machinery', 'Fluid Mechanics Civil और Mechanical दोनों papers में है'],
  ['bc.networking', 'pk.computer_networks', 'Computer Awareness वाला basic है, IT Officer वाला गहरा'],
  ['bc.dbms', 'pk.dbms', 'Computer Awareness वाला basic है, IT Officer वाला गहरा'],
  ['pk.computer_networks.security', 'pk.cryptography', 'Encryption और hashing IT Officer के Networks और Cryptography दोनों में हैं'],
  ['pk.programming_ds.oop', 'pk.java_oop', 'OOP की बातें Programming और Java दोनों topics में हैं'],
  ['pk.theory_of_computation.complexity', 'pk.algorithms.np_complexity', 'P, NP और NP-complete दोनों जगह हैं'],
  ['pk.payment_systems', 'ba.payment_systems', 'IT Officer में तकनीकी पक्ष है, Banking Awareness में सामान्य जानकारी'],
];

/** Changes every month: kept in the tree, but not for one-time question generation. */
export const TIME_SENSITIVE = ['ga.current_affairs'];
