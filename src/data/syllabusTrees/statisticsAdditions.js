// Statistics (SSC CGL Paper-II) — detail added below the 12 official chapter
// headings (approved 2026-12-02). The headings in sscLibraries.js stay
// verbatim and official; every node here is flagged `added` by the engine and
// is 'supplementary' (never official). Keys = existing chapter slugs.
export const STATISTICS_ADDITIONS = {
  data_presentation: `
T collection | Collection of Data | आँकड़ों का संग्रह
S primary_secondary | Primary and Secondary Data | प्राथमिक और द्वितीयक आँकड़े
S collection_methods | Methods of Collecting Primary Data (Interview, Questionnaire, Observation) | प्राथमिक आँकड़े एकत्र करने की विधियाँ (साक्षात्कार, प्रश्नावली, अवलोकन)
S census_sample | Census and Sample Survey | जनगणना और प्रतिदर्श सर्वेक्षण
S measurement_scales | Scales of Measurement (Nominal, Ordinal, Interval, Ratio) | मापन के पैमाने (नामिक, क्रमिक, अंतराल, अनुपात)
T classification | Classification and Tabulation | वर्गीकरण और सारणीयन
S classification_types | Qualitative, Quantitative, Geographical and Chronological Classification | गुणात्मक, मात्रात्मक, भौगोलिक और कालानुक्रमिक वर्गीकरण
S frequency_distribution | Frequency Distribution, Class Intervals and Class Marks | आवृत्ति बंटन, वर्ग अंतराल और वर्ग चिह्न
S cumulative_frequency | Cumulative and Relative Frequency | संचयी और सापेक्ष आवृत्ति
S tabulation | Parts and Types of a Statistical Table | सांख्यिकीय सारणी के भाग और प्रकार
T presentation | Diagrams and Graphs | आरेख और ग्राफ
S bar_pie | Bar Diagrams and Pie Charts | दंड आरेख और पाई चार्ट
S histogram_polygon | Histogram, Frequency Polygon and Frequency Curve | आयतचित्र, आवृत्ति बहुभुज और आवृत्ति वक्र
S ogive | Ogives (Less-than and More-than) | तोरण (से कम और से अधिक)
S stem_leaf_box | Stem-and-Leaf Plot and Box Plot | तना-पत्ती आलेख और बॉक्स आलेख
`,
  central_tendency: `
T means | Mathematical Averages | गणितीय माध्य
S arithmetic_mean | Arithmetic Mean (Direct, Short-cut, Step-deviation) | समांतर माध्य (प्रत्यक्ष, लघु विधि, पद-विचलन)
S weighted_combined | Weighted Mean and Combined Mean | भारित माध्य और संयुक्त माध्य
S geometric_harmonic | Geometric Mean and Harmonic Mean | गुणोत्तर माध्य और हरात्मक माध्य
S mean_relations | Relation between AM, GM and HM | समांतर, गुणोत्तर और हरात्मक माध्य में संबंध
T positional | Positional Averages | स्थितीय माध्य
S median | Median | माध्यिका
S quartiles_percentiles | Quartiles, Deciles and Percentiles | चतुर्थक, दशमक और शतमक
S mode | Mode (Grouping Method and Formula) | बहुलक (समूहन विधि और सूत्र)
S empirical_relation | Empirical Relation among Mean, Median and Mode | माध्य, माध्यिका और बहुलक का आनुभविक संबंध
T comparison | Choosing an Average | उपयुक्त माध्य का चयन
S merits_demerits | Merits, Demerits and Uses of Each Average | प्रत्येक माध्य के गुण, दोष और उपयोग
`,
  dispersion: `
T absolute | Absolute Measures | निरपेक्ष माप
S range | Range | परिसर
S quartile_deviation | Quartile Deviation | चतुर्थक विचलन
S mean_deviation | Mean Deviation | माध्य विचलन
S standard_deviation | Standard Deviation and Variance | मानक विचलन और प्रसरण
S combined_sd | Combined Standard Deviation | संयुक्त मानक विचलन
T relative | Relative Measures | सापेक्ष माप
S coefficients | Coefficient of Range, Quartile Deviation and Mean Deviation | परिसर, चतुर्थक विचलन और माध्य विचलन के गुणांक
S coefficient_variation | Coefficient of Variation | विचरण गुणांक
T properties | Properties | गुणधर्म
S change_origin_scale | Effect of Change of Origin and Scale | मूल और पैमाने के परिवर्तन का प्रभाव
S lorenz_curve | Lorenz Curve | लॉरेंज वक्र
`,
  moments: `
T moments | Moments | आघूर्ण
S raw_central | Raw and Central Moments | कच्चे और केंद्रीय आघूर्ण
S moment_relations | Relations between Raw and Central Moments | कच्चे और केंद्रीय आघूर्णों में संबंध
S sheppard | Sheppard's Corrections (basic) | शेपर्ड के संशोधन (मूल)
T skewness | Skewness | विषमता
S skewness_types | Positive and Negative Skewness | धनात्मक और ऋणात्मक विषमता
S karl_pearson_bowley | Karl Pearson's and Bowley's Coefficients | कार्ल पियर्सन और बाउले के गुणांक
S moment_skewness | Moment Measure of Skewness (β₁, γ₁) | विषमता का आघूर्ण माप (β₁, γ₁)
T kurtosis | Kurtosis | ककुदता
S kurtosis_types | Leptokurtic, Mesokurtic and Platykurtic | तुंगककुदी, मध्यककुदी और चपटककुदी
S beta2 | Measure of Kurtosis (β₂, γ₂) | ककुदता का माप (β₂, γ₂)
`,
  correlation_regression: `
T correlation | Correlation | सहसंबंध
S correlation_types | Types of Correlation and Scatter Diagram | सहसंबंध के प्रकार और प्रकीर्ण आरेख
S karl_pearson_r | Karl Pearson's Coefficient of Correlation | कार्ल पियर्सन का सहसंबंध गुणांक
S spearman | Spearman's Rank Correlation (with Tied Ranks) | स्पीयरमैन का कोटि सहसंबंध (समान कोटियों सहित)
S r_properties | Properties of the Correlation Coefficient | सहसंबंध गुणांक के गुणधर्म
S partial_multiple | Partial and Multiple Correlation (basic) | आंशिक और बहु सहसंबंध (मूल)
T regression | Regression | समाश्रयण
S regression_lines | Regression Lines (Y on X, X on Y) | समाश्रयण रेखाएँ (X पर Y, Y पर X)
S regression_coefficients | Regression Coefficients and Their Properties | समाश्रयण गुणांक और उनके गुणधर्म
S least_squares | Method of Least Squares | न्यूनतम वर्ग विधि
S angle_lines | Angle between Regression Lines | समाश्रयण रेखाओं के बीच कोण
S correlation_vs_regression | Correlation vs Regression | सहसंबंध बनाम समाश्रयण
`,
  probability_theory: `
T basics | Basic Concepts | मूल अवधारणाएँ
S experiment_events | Random Experiment, Sample Space and Events | यादृच्छिक प्रयोग, प्रतिदर्श समष्टि और घटनाएँ
S definitions | Classical, Empirical and Axiomatic Definitions | शास्त्रीय, आनुभविक और अभिगृहीतीय परिभाषाएँ
T theorems | Probability Theorems | प्रायिकता प्रमेय
S addition | Addition Theorem | योग प्रमेय
S multiplication_conditional | Multiplication Theorem and Conditional Probability | गुणन प्रमेय और सप्रतिबंध प्रायिकता
S independence | Independent Events | स्वतंत्र घटनाएँ
S total_probability | Total Probability | संपूर्ण प्रायिकता
S bayes | Bayes' Theorem | बेज़ प्रमेय
T counting | Counting for Probability | प्रायिकता के लिए गणना
S permutation_combination | Permutations and Combinations in Probability | प्रायिकता में क्रमचय और संचय
`,
  distributions: `
T random_variables | Random Variables | यादृच्छिक चर
S discrete_continuous | Discrete and Continuous Random Variables | असतत और संतत यादृच्छिक चर
S pmf_pdf_cdf | PMF, PDF and Distribution Function | PMF, PDF और बंटन फलन
S expectation_variance | Mathematical Expectation and Variance | गणितीय प्रत्याशा और प्रसरण
S mgf | Moment Generating Function (basic) | आघूर्ण जनक फलन (मूल)
T discrete | Discrete Distributions | असतत बंटन
S bernoulli_binomial | Bernoulli and Binomial Distribution | बर्नौली और द्विपद बंटन
S poisson | Poisson Distribution | प्वासों बंटन
S geometric_hypergeometric | Geometric and Hypergeometric Distribution | गुणोत्तर और अतिगुणोत्तर बंटन
T continuous | Continuous Distributions | संतत बंटन
S uniform_exponential | Uniform and Exponential Distribution | एकसमान और चरघातांकी बंटन
S normal | Normal Distribution and Its Properties | प्रसामान्य बंटन और उसके गुणधर्म
S standard_normal | Standard Normal Variate and Z-table | मानक प्रसामान्य चर और Z-सारणी
S approximations | Normal Approximation to Binomial and Poisson | द्विपद और प्वासों का प्रसामान्य सन्निकटन
`,
  sampling: `
T concepts | Sampling Concepts | प्रतिचयन अवधारणाएँ
S population_sample | Population, Sample, Parameter and Statistic | समष्टि, प्रतिदर्श, प्राचल और प्रतिदर्शज
S sampling_errors | Sampling and Non-sampling Errors | प्रतिचयन और अप्रतिचयन त्रुटियाँ
T methods | Sampling Methods | प्रतिचयन विधियाँ
S srs | Simple Random Sampling (With and Without Replacement) | सरल यादृच्छिक प्रतिचयन (प्रतिस्थापन सहित और रहित)
S stratified | Stratified Sampling | स्तरित प्रतिचयन
S systematic_cluster | Systematic and Cluster Sampling | क्रमबद्ध और गुच्छ प्रतिचयन
S non_probability | Non-probability Sampling (Purposive, Quota, Convenience) | अप्रायिकता प्रतिचयन (उद्देश्यपूर्ण, कोटा, सुविधा)
T sampling_distributions | Sampling Distributions | प्रतिचयन बंटन
S standard_error | Sampling Distribution of the Mean and Standard Error | माध्य का प्रतिचयन बंटन और मानक त्रुटि
S clt | Central Limit Theorem | केंद्रीय सीमा प्रमेय
S chi_t_f | Chi-square, t and F Distributions | काई-वर्ग, t और F बंटन
`,
  inference: `
T estimation | Estimation | आकलन
S point_estimation | Point Estimation and Properties of Estimators | बिंदु आकलन और आकलकों के गुणधर्म
S interval_estimation | Interval Estimation and Confidence Intervals | अंतराल आकलन और विश्वास्यता अंतराल
S mle | Method of Maximum Likelihood (basic) | अधिकतम संभाविता विधि (मूल)
T hypothesis_testing | Testing of Hypothesis | परिकल्पना परीक्षण
S null_alternative | Null and Alternative Hypotheses | शून्य और वैकल्पिक परिकल्पनाएँ
S errors_power | Type I and Type II Errors, Level of Significance and Power | प्रथम और द्वितीय प्रकार की त्रुटियाँ, सार्थकता स्तर और शक्ति
S one_two_tailed | One-tailed and Two-tailed Tests | एक-पुच्छीय और द्वि-पुच्छीय परीक्षण
S p_value | Critical Region and p-value | क्रांतिक क्षेत्र और p-मान
T tests | Tests of Significance | सार्थकता परीक्षण
S z_test | Large-sample (Z) Tests | बड़े प्रतिदर्श (Z) परीक्षण
S t_test | t-tests (One Sample, Two Sample, Paired) | t-परीक्षण (एक प्रतिदर्श, दो प्रतिदर्श, युग्मित)
S chi_square_test | Chi-square Test (Goodness of Fit, Independence) | काई-वर्ग परीक्षण (आसंजन सुष्ठुता, स्वतंत्रता)
S f_test | F-test for Equality of Variances | प्रसरणों की समानता के लिए F-परीक्षण
S non_parametric | Non-parametric Tests (Sign, Run, Median) | अप्राचलिक परीक्षण (चिह्न, रन, माध्यिका)
`,
  anova: `
T basics | ANOVA Basics | ANOVA की मूल बातें
S assumptions | Assumptions and Partition of Total Variation | मान्यताएँ और कुल विचरण का विभाजन
S anova_table | ANOVA Table and F-ratio | ANOVA सारणी और F-अनुपात
T classifications | One-way and Two-way ANOVA | एक-मार्गी और द्वि-मार्गी ANOVA
S one_way | One-way Classification | एक-मार्गी वर्गीकरण
S two_way | Two-way Classification (One Observation per Cell) | द्वि-मार्गी वर्गीकरण (प्रति कोष्ठ एक प्रेक्षण)
T designs | Design of Experiments (basic) | प्रयोग अभिकल्पना (मूल)
S principles | Principles: Randomisation, Replication, Local Control | सिद्धांत: यादृच्छिकीकरण, पुनरावृत्ति, स्थानीय नियंत्रण
S crd_rbd_lsd | CRD, RBD and Latin Square Design | CRD, RBD और लैटिन वर्ग अभिकल्पना
`,
  time_series: `
T components | Components of Time Series | काल श्रेणी के घटक
S trend_seasonal | Secular Trend and Seasonal Variation | दीर्घकालिक प्रवृत्ति और मौसमी विचरण
S cyclical_irregular | Cyclical and Irregular Variation | चक्रीय और अनियमित विचरण
S models | Additive and Multiplicative Models | योगात्मक और गुणात्मक मॉडल
T trend | Measurement of Trend | प्रवृत्ति का मापन
S freehand_semiaverage | Freehand and Semi-average Methods | मुक्तहस्त और अर्ध-माध्य विधियाँ
S moving_average | Moving Averages | चल माध्य
S least_squares_trend | Least Squares (Linear and Quadratic Trend) | न्यूनतम वर्ग (रैखिक और द्विघात प्रवृत्ति)
T seasonal | Measurement of Seasonal Variation | मौसमी विचरण का मापन
S seasonal_indices | Simple Average, Ratio-to-Trend and Ratio-to-Moving-Average Methods | सरल माध्य, प्रवृत्ति-अनुपात और चल-माध्य-अनुपात विधियाँ
S forecasting | Forecasting Basics | पूर्वानुमान की मूल बातें
`,
  index_numbers: `
T basics | Index Number Basics | सूचकांक की मूल बातें
S meaning_uses | Meaning, Uses and Types of Index Numbers | सूचकांकों का अर्थ, उपयोग और प्रकार
S construction_problems | Problems in Constructing Index Numbers | सूचकांक निर्माण की समस्याएँ
T methods | Methods of Construction | निर्माण की विधियाँ
S simple_aggregative | Simple Aggregative and Simple Average of Relatives | सरल समूही और सापेक्षों का सरल माध्य
S laspeyres_paasche | Laspeyres' and Paasche's Indices | लैस्पेयर्स और पाशे सूचकांक
S fisher | Fisher's Ideal Index | फ़िशर का आदर्श सूचकांक
S other_weighted | Marshall-Edgeworth and Kelly's Indices | मार्शल-एजवर्थ और केली सूचकांक
T tests_applications | Tests and Applications | परीक्षण और अनुप्रयोग
S time_factor_reversal | Time Reversal and Factor Reversal Tests | काल उत्क्रमण और गुणक उत्क्रमण परीक्षण
S chain_base | Fixed Base and Chain Base Indices | स्थिर आधार और श्रृंखला आधार सूचकांक
S base_shifting | Base Shifting, Splicing and Deflating | आधार परिवर्तन, संयोजन और अपस्फीतीकरण
S cpi_wpi | Consumer Price Index and Wholesale Price Index | उपभोक्ता मूल्य सूचकांक और थोक मूल्य सूचकांक
`,
};
