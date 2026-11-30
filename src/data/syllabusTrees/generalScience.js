/**
 * General Science — shared concept library (Railway). Format: see engine.js.
 * Ids: gs.<chapter>.<topic>.<subtopic>.<micro>. Chapters = disciplines.
 * Exam availability (incl. Technician Gr-III's basic-physics-only scope): ./exams.js.
 *
 * Scope: the Railway notifications name "Physics, Chemistry and Life Sciences
 * up to 10th standard (CBSE)". The breakdown below follows the NCERT Class
 * 6–10 science books (plus the basic Class 11 items Railway papers ask:
 * dimensions, errors, vectors, satellites, properties of matter). It is our
 * breakdown, so every node below a chapter stays 'draft' in the exam mapping
 * (not claimed as official wording).
 *
 * v2 (2026-11-30): the former micro-concepts are now subtopics (same slugs →
 * same ids, so saved notes and progress keep working), each with microtopics.
 */
export const GENERAL_SCIENCE = String.raw`
C physics | Physics | भौतिकी | general_science.physics
T units | Units and Measurement | मात्रक और मापन
S si_units | Physical Quantities and SI Units | भौतिक राशियाँ और SI मात्रक
M physical_quantities | Physical Quantities | भौतिक राशियाँ
M fundamental_derived | Fundamental and Derived Quantities | मूल और व्युत्पन्न राशियाँ
M si_base_units | Seven SI Base Units | सात SI मूल मात्रक
M derived_units | SI Derived Units | SI व्युत्पन्न मात्रक
M prefixes | SI Prefixes and Unit Conversion | SI उपसर्ग और मात्रक रूपांतरण
M practical_units | Practical Units (light year, AU, angstrom) | व्यावहारिक मात्रक (प्रकाश वर्ष, AU, एंगस्ट्रॉम)
S dimensions | Dimensional Analysis | विमीय विश्लेषण
M dimensional_formula | Dimensional Formulae | विमीय सूत्र
M homogeneity | Principle of Homogeneity | समांगता का सिद्धांत
M dimension_uses | Uses and Limitations of Dimensions | विमाओं के उपयोग और सीमाएँ
S instruments | Measuring Instruments | मापक यंत्र
M vernier | Vernier Callipers | वर्नियर कैलिपर्स
M screw_gauge | Screw Gauge | स्क्रू गेज
M common_instruments | Common Instruments and What They Measure | सामान्य यंत्र और उनके माप
S errors | Least Count and Errors | अल्पतमांक और त्रुटियाँ
M least_count | Least Count | अल्पतमांक
M error_types | Types of Errors | त्रुटियों के प्रकार
M significant_figures | Significant Figures | सार्थक अंक
S mass_density | Mass, Weight and Density | द्रव्यमान, भार और घनत्व
M mass_weight | Mass vs Weight | द्रव्यमान बनाम भार
M density_rd | Density and Relative Density | घनत्व और आपेक्षिक घनत्व
T vectors | Scalar and Vector Quantities | अदिश और सदिश राशियाँ
S scalar_vector | Scalars and Vectors | अदिश और सदिश
M examples | Examples of Scalars and Vectors | अदिश और सदिश के उदाहरण
M vector_addition | Addition of Vectors | सदिशों का योग
M resolution | Resolution of Vectors | सदिशों का वियोजन
T motion | Motion | गति
S distance_speed | Distance, Displacement, Speed, Velocity | दूरी, विस्थापन, चाल, वेग
M distance_displacement | Distance and Displacement | दूरी और विस्थापन
M speed_velocity | Speed and Velocity | चाल और वेग
M average_speed | Average Speed and Average Velocity | औसत चाल और औसत वेग
M relative_velocity | Relative Velocity | आपेक्षिक वेग
S acceleration | Acceleration and Equations of Motion | त्वरण और गति के समीकरण
M uniform_acceleration | Uniform and Non-uniform Acceleration | एकसमान और असमान त्वरण
M equations | Three Equations of Motion | गति के तीन समीकरण
M motion_graphs | Distance-Time and Velocity-Time Graphs | दूरी-समय और वेग-समय ग्राफ
S projectile | Projectile Motion (basic) | प्रक्षेप्य गति (मूल)
M projectile_basics | Range, Maximum Height and Time of Flight | परास, अधिकतम ऊँचाई और उड़ान काल
S circular_motion | Circular Motion | वृत्तीय गति
M angular_velocity | Angular Velocity | कोणीय वेग
M centripetal | Centripetal and Centrifugal Force | अभिकेंद्र और अपकेंद्र बल
M banking_roads | Banking of Roads and Tracks | सड़कों और पटरियों का ढलान
T force | Force and Laws of Motion | बल और गति के नियम
S newton_laws | Newton's Laws | न्यूटन के नियम
M first_law_inertia | First Law and Inertia | पहला नियम और जड़त्व
M second_law | Second Law (F = ma) | दूसरा नियम (F = ma)
M third_law | Third Law (Action and Reaction) | तीसरा नियम (क्रिया और प्रतिक्रिया)
S momentum | Momentum and Impulse | संवेग और आवेग
M momentum_def | Linear Momentum | रैखिक संवेग
M conservation_momentum | Conservation of Momentum | संवेग संरक्षण
M impulse | Impulse | आवेग
S friction | Friction | घर्षण
M friction_types | Static, Sliding and Rolling Friction | स्थैतिक, सर्पी और लोटनिक घर्षण
M friction_methods | Increasing and Reducing Friction | घर्षण बढ़ाना और घटाना
S torque | Torque and Equilibrium | बल-आघूर्ण और संतुलन
M moment_of_force | Moment of Force | बल-आघूर्ण
M centre_of_gravity | Centre of Gravity and Stability | गुरुत्व केंद्र और स्थायित्व
T gravitation | Gravitation | गुरुत्वाकर्षण
S universal_law | Universal Law and g | सार्वत्रिक नियम और g
M newton_gravitation | Newton's Law of Gravitation | न्यूटन का गुरुत्वाकर्षण नियम
M g_variation | Variation of g | g में परिवर्तन
M kepler | Kepler's Laws | केप्लर के नियम
S free_fall | Free Fall, Mass and Weight | मुक्त पतन, द्रव्यमान और भार
M free_fall_motion | Free Fall | मुक्त पतन
M weightlessness | Weight and Weightlessness | भार और भारहीनता
S satellites | Satellites and Escape Velocity | उपग्रह और पलायन वेग
M orbital_velocity | Orbital Velocity | कक्षीय वेग
M escape_velocity | Escape Velocity | पलायन वेग
M satellite_types | Geostationary and Polar Satellites | भूस्थिर और ध्रुवीय उपग्रह
T work_energy | Work, Energy and Power | कार्य, ऊर्जा और शक्ति
S work | Work | कार्य
M work_def | Work Done by a Force | बल द्वारा किया गया कार्य
M positive_negative_work | Positive, Negative and Zero Work | धनात्मक, ऋणात्मक और शून्य कार्य
S kinetic_potential | Kinetic and Potential Energy | गतिज और स्थितिज ऊर्जा
M kinetic | Kinetic Energy | गतिज ऊर्जा
M potential | Potential Energy | स्थितिज ऊर्जा
M conservation_energy | Conservation of Energy | ऊर्जा संरक्षण
M energy_transformation | Energy Transformations | ऊर्जा रूपांतरण
S power | Power and Commercial Unit | शक्ति और वाणिज्यिक मात्रक
M power_def | Power and Its Units | शक्ति और उसके मात्रक
M commercial_unit | Kilowatt-hour and Horsepower | किलोवाट-घंटा और अश्वशक्ति
T machines | Simple Machines | सरल मशीनें
S levers | Levers and Simple Machines | उत्तोलक और सरल मशीनें
M lever_classes | Three Classes of Levers | उत्तोलक के तीन वर्ग
M mechanical_advantage | Mechanical Advantage and Efficiency | यांत्रिक लाभ और दक्षता
M pulley_inclined | Pulley, Inclined Plane, Wheel and Axle | घिरनी, आनत तल, पहिया और धुरी
T matter_properties | Properties of Matter | द्रव्य के गुण
S elasticity | Elasticity | प्रत्यास्थता
M stress_strain | Stress, Strain and Hooke's Law | प्रतिबल, विकृति और हुक का नियम
M elastic_moduli | Young's Modulus (basic) | यंग प्रत्यास्थता गुणांक (मूल)
S surface_tension | Surface Tension | पृष्ठ तनाव
M surface_tension_basics | Surface Tension and Its Effects | पृष्ठ तनाव और उसके प्रभाव
M capillarity | Capillary Action | केशिका क्रिया
S viscosity | Viscosity | श्यानता
M viscosity_basics | Viscosity and Terminal Velocity | श्यानता और सीमांत वेग
M bernoulli | Bernoulli's Principle (basic) | बर्नूली का सिद्धांत (मूल)
T pressure | Pressure and Fluids | दाब और तरल
S pressure_buoyancy | Pressure, Buoyancy, Archimedes | दाब, उत्प्लावकता, आर्किमिडीज़
M pressure_def | Pressure and Its Units | दाब और उसके मात्रक
M atmospheric | Atmospheric Pressure and Barometer | वायुमंडलीय दाब और बैरोमीटर
M liquid_pressure | Pressure in Liquids and Pascal's Law | द्रवों में दाब और पास्कल का नियम
M buoyancy | Buoyancy and Archimedes' Principle | उत्प्लावकता और आर्किमिडीज़ का सिद्धांत
M flotation | Law of Flotation | प्लवन का नियम
T sound | Sound | ध्वनि
S waves | Waves, Speed and Echo | तरंगें, चाल और प्रतिध्वनि
M wave_types | Longitudinal and Transverse Waves | अनुदैर्ध्य और अनुप्रस्थ तरंगें
M wave_terms | Frequency, Wavelength and Amplitude | आवृत्ति, तरंगदैर्ध्य और आयाम
M speed_of_sound | Speed of Sound in Different Media | विभिन्न माध्यमों में ध्वनि की चाल
M echo | Echo and Reverberation | प्रतिध्वनि और अनुरणन
S hearing | Range of Hearing and Ultrasound | श्रव्यता परिसर और पराध्वनि
M audible_range | Infrasonic, Audible and Ultrasonic | अवश्रव्य, श्रव्य और पराश्रव्य
M sound_characteristics | Pitch, Loudness and Quality | तारत्व, प्रबलता और गुणता
M ultrasound_uses | Uses of Ultrasound and SONAR | पराध्वनि और सोनार के उपयोग
M doppler | Doppler Effect (basic) | डॉप्लर प्रभाव (मूल)
T heat | Heat and Temperature | ऊष्मा और ताप
S temperature_scales | Temperature Scales | ताप पैमाने
M heat_vs_temperature | Heat vs Temperature | ऊष्मा बनाम ताप
M scales_conversion | Celsius, Fahrenheit and Kelvin Conversion | सेल्सियस, फ़ारेनहाइट और केल्विन रूपांतरण
M thermometers | Thermometers | तापमापी
S heat_transfer | Expansion, Specific Heat, Transfer | प्रसार, विशिष्ट ऊष्मा, स्थानांतरण
M thermal_expansion | Thermal Expansion | तापीय प्रसार
M specific_heat | Specific Heat Capacity | विशिष्ट ऊष्मा धारिता
M latent_heat | Latent Heat and Change of State | गुप्त ऊष्मा और अवस्था परिवर्तन
M conduction_convection_radiation | Conduction, Convection and Radiation | चालन, संवहन और विकिरण
M evaporation | Evaporation, Humidity and Cooling | वाष्पन, आर्द्रता और शीतलन
S thermodynamics | Thermodynamics (basic) | ऊष्मागतिकी (मूल)
M laws_thermo | Laws of Thermodynamics | ऊष्मागतिकी के नियम
M heat_engines | Heat Engines and Refrigerators | ऊष्मा इंजन और प्रशीतक
T light | Light | प्रकाश
S reflection | Reflection and Mirrors | परावर्तन और दर्पण
M laws_reflection | Laws of Reflection | परावर्तन के नियम
M plane_mirror | Images in a Plane Mirror | समतल दर्पण में प्रतिबिंब
M spherical_mirrors | Concave and Convex Mirrors | अवतल और उत्तल दर्पण
M mirror_formula | Mirror Formula and Magnification | दर्पण सूत्र और आवर्धन
S refraction | Refraction and Lenses | अपवर्तन और लेंस
M laws_refraction | Laws of Refraction and Refractive Index | अपवर्तन के नियम और अपवर्तनांक
M total_internal_reflection | Total Internal Reflection | पूर्ण आंतरिक परावर्तन
M lenses | Convex and Concave Lenses | उत्तल और अवतल लेंस
M lens_formula | Lens Formula and Power of a Lens | लेंस सूत्र और लेंस की क्षमता
S eye | Human Eye and Defects | मानव नेत्र और दोष
M eye_structure | Structure of the Human Eye | मानव नेत्र की संरचना
M eye_defects | Myopia, Hypermetropia and Presbyopia | निकट दृष्टि, दूर दृष्टि और जरा दृष्टि
M optical_instruments | Microscope and Telescope (basic) | सूक्ष्मदर्शी और दूरदर्शी (मूल)
S dispersion | Dispersion and Scattering | विक्षेपण और प्रकीर्णन
M prism_dispersion | Dispersion by a Prism | प्रिज़्म द्वारा विक्षेपण
M scattering | Scattering of Light (blue sky, red sunset) | प्रकाश का प्रकीर्णन (नीला आकाश, लाल सूर्यास्त)
M rainbow | Rainbow and Atmospheric Refraction | इंद्रधनुष और वायुमंडलीय अपवर्तन
T electricity | Electricity | विद्युत
S electrostatics | Electric Charge (basic) | विद्युत आवेश (मूल)
M charge | Charge and Coulomb's Law | आवेश और कूलॉम का नियम
M conductors_insulators | Conductors and Insulators | चालक और विद्युतरोधी
S ohm_law | Current, Potential and Ohm's Law | धारा, विभव और ओम का नियम
M current | Electric Current | विद्युत धारा
M potential_difference | Potential Difference | विभवांतर
M ohms_law | Ohm's Law | ओम का नियम
M resistivity | Resistance and Resistivity | प्रतिरोध और प्रतिरोधकता
S resistance | Resistance in Series and Parallel | श्रेणी और समांतर प्रतिरोध
M series | Resistors in Series | श्रेणीक्रम में प्रतिरोध
M parallel | Resistors in Parallel | समांतरक्रम में प्रतिरोध
M circuit_problems | Combined Circuit Problems | संयुक्त परिपथ प्रश्न
S electric_power | Heating Effect and Electric Power | ऊष्मीय प्रभाव और विद्युत शक्ति
M joule_heating | Joule's Law of Heating | जूल का तापन नियम
M power_energy | Electric Power and Energy (kWh) | विद्युत शक्ति और ऊर्जा (kWh)
M domestic_circuits | Domestic Circuits, Fuse, MCB and Earthing | घरेलू परिपथ, फ्यूज़, MCB और भूसंपर्कन
M ac_dc | AC and DC | AC और DC
T magnetism | Magnetic Effects of Current | धारा के चुंबकीय प्रभाव
S magnetic_field | Magnetic Field and Electromagnet | चुंबकीय क्षेत्र और विद्युत चुंबक
M magnet_properties | Magnets and Their Properties | चुंबक और उनके गुण
M earth_magnetism | Earth's Magnetism and Compass | पृथ्वी का चुंबकत्व और दिक्सूचक
M magnetic_materials | Dia-, Para- and Ferromagnetic Materials | प्रति-, अनु- और लौह-चुंबकीय पदार्थ
M field_lines | Magnetic Field Lines | चुंबकीय क्षेत्र रेखाएँ
M current_field | Field due to a Current (Oersted) | धारा का चुंबकीय क्षेत्र (ऑर्स्टेड)
M solenoid_electromagnet | Solenoid and Electromagnet | परिनालिका और विद्युत चुंबक
M hand_rules | Right-Hand and Left-Hand Rules | दक्षिण-हस्त और वाम-हस्त नियम
S motor_generator | Motor, Generator and Induction | मोटर, जनित्र और प्रेरण
M force_on_conductor | Force on a Current-carrying Conductor | धारावाही चालक पर बल
M electric_motor | Electric Motor | विद्युत मोटर
M induction | Electromagnetic Induction (Faraday) | विद्युत चुंबकीय प्रेरण (फैराडे)
M generator_transformer | Generator and Transformer | जनित्र और ट्रांसफॉर्मर
T modern | Modern Physics (basic) | आधुनिक भौतिकी (मूल)
S radioactivity | Atom, Nucleus and Radioactivity | परमाणु, नाभिक और रेडियोधर्मिता
M atom_nucleus | Atom and Nucleus | परमाणु और नाभिक
M radiation_types | Alpha, Beta and Gamma Radiation | अल्फा, बीटा और गामा विकिरण
M half_life | Half-life | अर्धायु
M fission_fusion | Nuclear Fission and Fusion | नाभिकीय विखंडन और संलयन
S photoelectric | Photoelectric Effect and X-rays | प्रकाश-विद्युत प्रभाव और X-किरणें
M photoelectric_effect | Photoelectric Effect | प्रकाश-विद्युत प्रभाव
M em_spectrum | Electromagnetic Spectrum | विद्युत चुंबकीय स्पेक्ट्रम
S semiconductors | Semiconductors (basic) | अर्धचालक (मूल)
M semiconductor_types | Intrinsic and Extrinsic (p-type, n-type) | नैज और बाह्य (p-प्रकार, n-प्रकार)
M diode_transistor | Diode, LED and Transistor (basic) | डायोड, LED और ट्रांज़िस्टर (मूल)
T energy_sources | Sources of Energy | ऊर्जा के स्रोत
S renewable | Conventional and Renewable Sources | पारंपरिक और नवीकरणीय स्रोत
M conventional | Conventional Sources (fossil fuels, hydro, thermal) | पारंपरिक स्रोत (जीवाश्म ईंधन, जल, तापीय)
M non_conventional | Solar, Wind, Tidal, Geothermal and Biogas | सौर, पवन, ज्वारीय, भूतापीय और बायोगैस
M nuclear_energy | Nuclear Energy | नाभिकीय ऊर्जा
T safety | Safety and Environment | सुरक्षा और पर्यावरण
M occupational_safety | Occupational Safety and Health | व्यावसायिक सुरक्षा और स्वास्थ्य
M environment_education | Environment Education | पर्यावरण शिक्षा
M it_literacy | IT Literacy | सूचना प्रौद्योगिकी साक्षरता

C chemistry | Chemistry | रसायन विज्ञान | general_science.chemistry
T matter | Matter and Its States | पदार्थ और उसकी अवस्थाएँ
S states | States of Matter | पदार्थ की अवस्थाएँ
M solid_liquid_gas | Solids, Liquids and Gases | ठोस, द्रव और गैस
M change_of_state | Change of State (melting, boiling, sublimation) | अवस्था परिवर्तन (गलन, क्वथन, ऊर्ध्वपातन)
M gas_laws | Gas Laws (Boyle, Charles) | गैस नियम (बॉयल, चार्ल्स)
M plasma_bec | Plasma and Bose-Einstein Condensate | प्लाज़्मा और बोस-आइंस्टीन संघनित
S mixtures | Elements, Compounds and Mixtures | तत्व, यौगिक और मिश्रण
M elements | Elements | तत्व
M compounds | Compounds | यौगिक
M mixture_types | Homogeneous and Heterogeneous Mixtures | समांगी और विषमांगी मिश्रण
M solutions_colloids | Solutions, Suspensions and Colloids | विलयन, निलंबन और कोलॉइड
M separation | Separation Techniques | पृथक्करण की विधियाँ
S mole_concept | Atoms, Molecules and Mole Concept | परमाणु, अणु और मोल संकल्पना
M laws_combination | Laws of Chemical Combination | रासायनिक संयोजन के नियम
M atomic_molecular_mass | Atomic and Molecular Mass | परमाणु और आण्विक द्रव्यमान
M mole | Mole and Avogadro Number | मोल और आवोगाद्रो संख्या
T atom | Atomic Structure | परमाणु संरचना
S models | Atomic Models | परमाणु मॉडल
M subatomic | Electron, Proton and Neutron | इलेक्ट्रॉन, प्रोटॉन और न्यूट्रॉन
M thomson_rutherford | Thomson and Rutherford Models | थॉमसन और रदरफोर्ड मॉडल
M bohr | Bohr's Model | बोर मॉडल
S electron_configuration | Electronic Configuration and Valency | इलेक्ट्रॉनिक विन्यास और संयोजकता
M shells | Shells and Electron Distribution | कोश और इलेक्ट्रॉन वितरण
M valency | Valency | संयोजकता
M quantum_numbers | Orbitals and Quantum Numbers (basic) | कक्षक और क्वांटम संख्याएँ (मूल)
S isotopes | Isotopes and Isobars | समस्थानिक और समभारिक
M atomic_number_mass | Atomic Number and Mass Number | परमाणु संख्या और द्रव्यमान संख्या
M iso_types | Isotopes, Isobars and Isotones | समस्थानिक, समभारिक और समन्यूट्रॉनिक
M isotope_uses | Uses of Isotopes | समस्थानिकों के उपयोग
T periodic | Periodic Classification | आवर्त वर्गीकरण
S early_classification | Early Classification | प्रारंभिक वर्गीकरण
M dobereiner_newlands | Döbereiner's Triads and Newlands' Octaves | डोबेराइनर त्रिक और न्यूलैंड्स अष्टक
M mendeleev | Mendeleev's Periodic Table | मेंडेलीफ़ की आवर्त सारणी
S periodic_table | Modern Periodic Table and Trends | आधुनिक आवर्त सारणी और प्रवृत्तियाँ
M modern_law | Modern Periodic Law, Groups and Periods | आधुनिक आवर्त नियम, समूह और आवर्त
M periodic_trends | Trends in Size, Metallic Character and Electronegativity | आकार, धात्विक गुण और विद्युत ऋणात्मकता की प्रवृत्तियाँ
M blocks | s, p, d, f Blocks and Noble Gases | s, p, d, f ब्लॉक और उत्कृष्ट गैसें
T bonding | Chemical Bonding | रासायनिक बंधन
S ionic_covalent | Ionic and Covalent Bonds | आयनिक और सहसंयोजक बंध
M octet | Octet Rule | अष्टक नियम
M ionic | Ionic Bond and Properties of Ionic Compounds | आयनिक बंध और आयनिक यौगिकों के गुण
M covalent | Covalent Bond (single, double, triple) | सहसंयोजक बंध (एकल, द्वि, त्रि)
M other_bonds | Metallic and Hydrogen Bonds | धात्विक और हाइड्रोजन बंध
T reactions | Chemical Reactions | रासायनिक अभिक्रियाएँ
S reaction_types | Types and Balancing | प्रकार और संतुलन
M equations | Chemical Equations and Balancing | रासायनिक समीकरण और संतुलन
M combination_decomposition | Combination and Decomposition Reactions | संयोजन और अपघटन अभिक्रियाएँ
M displacement | Displacement and Double Displacement | विस्थापन और द्विविस्थापन
M exo_endo | Exothermic and Endothermic Reactions | ऊष्माक्षेपी और ऊष्माशोषी अभिक्रियाएँ
M rate_catalyst | Rate of Reaction and Catalysts | अभिक्रिया की दर और उत्प्रेरक
S redox | Oxidation, Reduction, Corrosion | ऑक्सीकरण, अपचयन, संक्षारण
M oxidation_reduction | Oxidation and Reduction | ऑक्सीकरण और अपचयन
M corrosion | Corrosion and Its Prevention | संक्षारण और उसका बचाव
M rancidity | Rancidity | विकृतगंधिता
S electrolysis | Electrolysis | विद्युत अपघटन
M electrolysis_basics | Electrolytes and Electrolysis | विद्युत अपघट्य और विद्युत अपघटन
M electroplating | Electroplating and Electrolytic Refining | विद्युत लेपन और विद्युत अपघटनी शोधन
T acids | Acids, Bases and Salts | अम्ल, क्षार और लवण
S acid_base | Acids and Bases | अम्ल और क्षारक
M properties_acids | Properties of Acids | अम्लों के गुण
M properties_bases | Properties of Bases and Alkalis | क्षारकों और क्षारों के गुण
M neutralisation | Neutralisation | उदासीनीकरण
M natural_acids | Acids in Nature and Food | प्रकृति और भोजन में अम्ल
S ph | Indicators and pH | सूचक और pH
M indicators | Indicators (litmus, phenolphthalein, methyl orange) | सूचक (लिटमस, फ़िनॉल्फ़्थेलिन, मेथिल ऑरेंज)
M ph_scale | pH Scale | pH स्केल
M ph_daily | pH in Daily Life | दैनिक जीवन में pH
S salts | Common Salts and Uses | सामान्य लवण और उपयोग
M salt_types | Types of Salts | लवणों के प्रकार
M important_salts | Baking Soda, Washing Soda, Bleaching Powder, Plaster of Paris | बेकिंग सोडा, धावन सोडा, विरंजक चूर्ण, प्लास्टर ऑफ पेरिस
M water_crystallisation | Water of Crystallisation | क्रिस्टलन जल
T metals | Metals and Non-metals | धातु और अधातु
S reactivity | Properties and Reactivity Series | गुण और सक्रियता श्रेणी
M physical_properties | Physical Properties of Metals and Non-metals | धातुओं और अधातुओं के भौतिक गुण
M chemical_properties | Chemical Properties of Metals | धातुओं के रासायनिक गुण
M reactivity_series | Reactivity Series | सक्रियता श्रेणी
M non_metals | Important Non-metals and Their Uses | महत्त्वपूर्ण अधातुएँ और उनके उपयोग
S metallurgy | Metallurgy and Alloys | धातुकर्म और मिश्रधातु
M ores_minerals | Minerals and Ores | खनिज और अयस्क
M extraction | Extraction and Refining of Metals | धातुओं का निष्कर्षण और शोधन
M alloys | Alloys and Their Uses | मिश्रधातुएँ और उनके उपयोग
M important_metals | Important Metals and Their Compounds | महत्त्वपूर्ण धातुएँ और उनके यौगिक
T carbon | Carbon and Its Compounds | कार्बन और उसके यौगिक
S hydrocarbons | Allotropes and Hydrocarbons | अपररूप और हाइड्रोकार्बन
M carbon_bonding | Versatile Nature of Carbon | कार्बन की सर्वतोमुखी प्रकृति
M allotropes | Allotropes (diamond, graphite, fullerene) | अपररूप (हीरा, ग्रेफाइट, फुलरीन)
M alkanes_alkenes | Alkanes, Alkenes and Alkynes | ऐल्केन, ऐल्कीन और ऐल्काइन
M homologous_nomenclature | Homologous Series and Nomenclature | समजातीय श्रेणी और नामकरण
S functional_groups | Functional Groups, Soaps and Detergents | क्रियात्मक समूह, साबुन और अपमार्जक
M groups | Functional Groups | क्रियात्मक समूह
M ethanol_ethanoic | Ethanol and Ethanoic Acid | एथेनॉल और एथेनॉइक अम्ल
M soaps_detergents | Soaps, Detergents and Micelles | साबुन, अपमार्जक और मिसेल
S polymers | Polymers, Fibres and Plastics | बहुलक, रेशे और प्लास्टिक
M natural_synthetic | Natural and Synthetic Polymers | प्राकृतिक और संश्लेषित बहुलक
M fibres | Synthetic Fibres | संश्लेषित रेशे
M plastics | Thermoplastics and Thermosetting Plastics | थर्मोप्लास्टिक और थर्मोसेटिंग प्लास्टिक
T everyday | Chemistry in Everyday Life | दैनिक जीवन में रसायन
S fuels | Fuels and Combustion | ईंधन और दहन
M fuel_types | Solid, Liquid and Gaseous Fuels | ठोस, द्रव और गैसीय ईंधन
M calorific_value | Calorific Value and Ignition Temperature | कैलोरी मान और ज्वलन ताप
M combustion_flame | Combustion and Flame | दहन और ज्वाला
M fossil_fuels | Coal, Petroleum, CNG and LPG | कोयला, पेट्रोलियम, CNG और LPG
S common_compounds | Common Chemical Substances | सामान्य रासायनिक पदार्थ
M common_names | Common Names and Formulae | सामान्य नाम और सूत्र
M gases | Important Gases and Their Uses | महत्त्वपूर्ण गैसें और उनके उपयोग
M water_hardness | Hard and Soft Water | कठोर और मृदु जल
S daily_chemicals | Chemicals in Daily Life | दैनिक जीवन के रसायन
M medicines | Medicines (antacids, antibiotics, analgesics) | औषधियाँ (प्रतिअम्ल, प्रतिजैविक, पीड़ाहारी)
M food_chemicals | Food Preservatives and Additives | खाद्य परिरक्षक और योज्य
M fertilisers | Fertilisers and Pesticides | उर्वरक और कीटनाशक
M cement_glass | Cement, Glass and Ceramics | सीमेंट, काँच और सिरेमिक
S green_chemistry | Environmental Chemistry | पर्यावरण रसायन
M air_pollutants | Air Pollutants, Acid Rain and Smog | वायु प्रदूषक, अम्ल वर्षा और धूम-कोहरा
M ozone_greenhouse | Ozone Depletion and Greenhouse Effect | ओज़ोन क्षरण और ग्रीनहाउस प्रभाव
M water_pollution | Water Pollution and Treatment | जल प्रदूषण और उपचार

C biology | Biology (Life Sciences) | जीव विज्ञान | general_science.biology
T cell | Cell Biology | कोशिका विज्ञान
S structure | Cell Structure and Organelles | कोशिका संरचना और कोशिकांग
M cell_theory | Cell Theory and Discovery | कोशिका सिद्धांत और खोज
M prokaryotic_eukaryotic | Prokaryotic and Eukaryotic Cells | प्रोकैरियोटिक और यूकैरियोटिक कोशिकाएँ
M plant_animal_cell | Plant Cell vs Animal Cell | पादप कोशिका बनाम जंतु कोशिका
M organelles | Cell Organelles and Their Functions | कोशिकांग और उनके कार्य
M membrane_transport | Cell Membrane, Diffusion and Osmosis | कोशिका झिल्ली, विसरण और परासरण
S division | Cell Division | कोशिका विभाजन
M mitosis | Mitosis | समसूत्री विभाजन
M meiosis | Meiosis | अर्धसूत्री विभाजन
S biomolecules | Biomolecules | जैव अणु
M carbs_proteins_fats | Carbohydrates, Proteins and Fats | कार्बोहाइड्रेट, प्रोटीन और वसा
M enzymes | Enzymes | एंज़ाइम
M nucleic_acids | DNA and RNA | DNA और RNA
T tissues | Tissues | ऊतक
S plant_animal_tissues | Plant and Animal Tissues | पादप और जंतु ऊतक
M plant_tissues | Meristematic and Permanent Tissues | विभज्योतक और स्थायी ऊतक
M animal_tissues | Epithelial, Connective, Muscular and Nervous Tissues | उपकला, संयोजी, पेशीय और तंत्रिका ऊतक
T diversity | Classification of Organisms | जीवों का वर्गीकरण
S kingdoms | Kingdoms and Classification | जगत और वर्गीकरण
M five_kingdom | Whittaker's Five-Kingdom Classification | व्हिटेकर का पाँच-जगत वर्गीकरण
M binomial | Binomial Nomenclature and Taxonomic Hierarchy | द्विनाम पद्धति और वर्गिकी पदानुक्रम
M plant_kingdom | Groups of the Plant Kingdom | पादप जगत के समूह
M animal_kingdom | Animal Kingdom (phyla and vertebrates) | जंतु जगत (संघ और कशेरुकी)
T microorganisms | Microorganisms | सूक्ष्मजीव
S microbe_types | Types of Microorganisms | सूक्ष्मजीवों के प्रकार
M bacteria | Bacteria | जीवाणु
M viruses | Viruses | विषाणु
M fungi_protozoa_algae | Fungi, Protozoa and Algae | कवक, प्रोटोज़ोआ और शैवाल
S useful_harmful | Useful and Harmful Microorganisms | उपयोगी और हानिकारक सूक्ष्मजीव
M fermentation | Fermentation and the Food Industry | किण्वन और खाद्य उद्योग
M nitrogen_fixation | Nitrogen Fixation | नाइट्रोजन स्थिरीकरण
M antibiotics | Antibiotics from Microbes | सूक्ष्मजीवों से प्रतिजैविक
M food_preservation | Food Spoilage and Preservation | खाद्य विकृति और परिरक्षण
T nutrition | Nutrition | पोषण
S photosynthesis | Nutrition in Plants (Photosynthesis) | पादपों में पोषण (प्रकाश संश्लेषण)
M photosynthesis_process | Photosynthesis: Process and Equation | प्रकाश संश्लेषण: प्रक्रिया और समीकरण
M factors | Factors Affecting Photosynthesis | प्रकाश संश्लेषण को प्रभावित करने वाले कारक
M nutrition_modes | Autotrophic and Heterotrophic Nutrition | स्वपोषी और विषमपोषी पोषण
S human_nutrition | Nutrients and Deficiency Diseases | पोषक तत्व और कमी से होने वाले रोग
M nutrients | Nutrients and Balanced Diet | पोषक तत्व और संतुलित आहार
M vitamins | Vitamins and Their Deficiency Diseases | विटामिन और उनकी कमी से होने वाले रोग
M minerals | Minerals and Their Deficiency Diseases | खनिज और उनकी कमी से होने वाले रोग
M malnutrition | Malnutrition (kwashiorkor, marasmus) | कुपोषण (क्वाशियोरकोर, मरास्मस)
T physiology | Human Body Systems | मानव शरीर तंत्र
S digestive | Digestive System | पाचन तंत्र
M alimentary_canal | Alimentary Canal | आहार नाल
M glands_enzymes | Digestive Glands and Enzymes | पाचक ग्रंथियाँ और एंज़ाइम
M absorption | Absorption and Assimilation | अवशोषण और स्वांगीकरण
S respiratory | Respiratory System | श्वसन तंत्र
M respiratory_organs | Respiratory Organs and Breathing | श्वसन अंग और श्वास
M aerobic_anaerobic | Aerobic and Anaerobic Respiration | वायवीय और अवायवीय श्वसन
M gas_exchange | Gas Exchange and Lung Capacity | गैस विनिमय और फेफड़ों की क्षमता
S circulatory | Circulatory System and Blood | परिसंचरण तंत्र और रक्त
M heart | Structure and Working of the Heart | हृदय की संरचना और कार्य
M blood | Blood and Its Components | रक्त और उसके घटक
M blood_groups | Blood Groups and Transfusion | रक्त समूह और आधान
M vessels_lymph | Blood Vessels, Blood Pressure and Lymph | रक्त वाहिकाएँ, रक्तचाप और लसीका
S excretory | Excretory System | उत्सर्जन तंत्र
M kidney_nephron | Kidney and Nephron | वृक्क और नेफ्रॉन
M urine_formation | Urine Formation | मूत्र निर्माण
M dialysis | Dialysis and Other Excretory Organs | डायलिसिस और अन्य उत्सर्जी अंग
S nervous | Nervous System and Sense Organs | तंत्रिका तंत्र और संवेदी अंग
M neuron | Neuron and Nerve Impulse | तंत्रिका कोशिका और तंत्रिका आवेग
M brain_spinal | Brain and Spinal Cord | मस्तिष्क और मेरुरज्जु
M reflex | Reflex Action | प्रतिवर्ती क्रिया
M sense_organs | Sense Organs | संवेदी अंग
S endocrine | Endocrine System | अंतःस्रावी तंत्र
M glands | Endocrine Glands and Hormones | अंतःस्रावी ग्रंथियाँ और हार्मोन
M hormone_disorders | Hormonal Disorders | हार्मोनल विकार
S skeletal | Skeletal and Muscular System | कंकाल और पेशी तंत्र
M bones_joints | Bones and Joints | अस्थियाँ और संधियाँ
M muscles | Muscles | पेशियाँ
T reproduction | Reproduction | जनन
S plant_reproduction | Reproduction in Plants | पादपों में जनन
M vegetative | Vegetative Propagation | कायिक प्रवर्धन
M flower_pollination | Flower, Pollination and Fertilisation | पुष्प, परागण और निषेचन
M seeds_fruits | Seeds and Fruits | बीज और फल
S human_reproduction | Human Reproduction | मानव जनन
M asexual_modes | Modes of Asexual Reproduction | अलैंगिक जनन की विधियाँ
M reproductive_systems | Male and Female Reproductive Systems | नर और मादा जनन तंत्र
M reproductive_health | Reproductive Health and Contraception | जनन स्वास्थ्य और गर्भनिरोधन
T heredity | Genetics and Evolution | आनुवंशिकी और विकास
S mendel | Mendel's Laws and Genetics | मेंडल के नियम और आनुवंशिकी
M mendel_laws | Mendel's Laws of Inheritance | मेंडल के वंशागति के नियम
M mono_dihybrid | Monohybrid and Dihybrid Crosses | एकसंकर और द्विसंकर संकरण
M chromosomes_genes | Chromosomes, DNA and Genes | गुणसूत्र, DNA और जीन
M sex_determination | Sex Determination | लिंग निर्धारण
M genetic_disorders | Genetic Disorders | आनुवंशिक विकार
S evolution | Evolution | विकास
M origin_life | Origin of Life | जीवन की उत्पत्ति
M evolution_evidence | Evidence of Evolution | विकास के प्रमाण
M darwin_lamarck | Lamarck's and Darwin's Theories | लैमार्क और डार्विन के सिद्धांत
M human_evolution | Human Evolution | मानव विकास
T health | Health and Diseases | स्वास्थ्य और रोग
S diseases | Communicable and Non-communicable Diseases | संचारी और असंचारी रोग
M disease_types | Types of Diseases | रोगों के प्रकार
M pathogen_diseases | Diseases Caused by Bacteria, Viruses and Protozoa | जीवाणु, विषाणु और प्रोटोज़ोआ जनित रोग
M lifestyle_diseases | Lifestyle Diseases (diabetes, cancer) | जीवनशैली रोग (मधुमेह, कैंसर)
M disease_transmission | Transmission and Prevention | संचरण और रोकथाम
S immunity | Immunity and Vaccines | प्रतिरक्षा और टीके
M immunity_types | Innate and Acquired Immunity | जन्मजात और उपार्जित प्रतिरक्षा
M vaccines | Vaccines and Immunisation | टीके और टीकाकरण
M drugs_abuse | Drugs, Alcohol and Health | मादक पदार्थ, शराब और स्वास्थ्य
T plant_physiology | Plant Physiology | पादप शरीर क्रिया विज्ञान
S plant_hormones | Plant Hormones and Transport | पादप हार्मोन और परिवहन
M hormones | Auxin, Gibberellin, Cytokinin, Abscisic Acid, Ethylene | ऑक्सिन, जिबरेलिन, साइटोकाइनिन, एब्सिसिक अम्ल, एथिलीन
M tropisms | Tropic Movements | अनुवर्ती गतियाँ
M transport_plants | Xylem, Phloem and Transpiration | जाइलम, फ्लोएम और वाष्पोत्सर्जन
M plant_respiration | Respiration and Excretion in Plants | पादपों में श्वसन और उत्सर्जन
T ecology | Ecology and Environment | पारिस्थितिकी और पर्यावरण
S ecosystems | Ecosystems and Food Chains | पारिस्थितिक तंत्र और खाद्य श्रृंखला
M components | Biotic and Abiotic Components | जैविक और अजैविक घटक
M food_chain_web | Food Chain and Food Web | खाद्य श्रृंखला और खाद्य जाल
M trophic_pyramids | Trophic Levels, 10% Law and Ecological Pyramids | पोषी स्तर, 10% नियम और पारिस्थितिक पिरामिड
M biogeochemical | Nitrogen, Carbon and Water Cycles | नाइट्रोजन, कार्बन और जल चक्र
S pollution | Pollution and Natural Resources | प्रदूषण और प्राकृतिक संसाधन
M pollution_types | Air, Water, Soil and Noise Pollution | वायु, जल, मृदा और ध्वनि प्रदूषण
M biomagnification | Biomagnification | जैव आवर्धन
M natural_resources | Management of Natural Resources | प्राकृतिक संसाधनों का प्रबंधन
S biodiversity | Biodiversity and Conservation | जैव विविधता और संरक्षण
M biodiversity_levels | Biodiversity and Hotspots | जैव विविधता और हॉटस्पॉट
M conservation | National Parks, Sanctuaries and Biosphere Reserves | राष्ट्रीय उद्यान, अभयारण्य और जैवमंडल आरक्षित क्षेत्र
M climate_change | Climate Change and Global Warming | जलवायु परिवर्तन और वैश्विक तापन
`;
