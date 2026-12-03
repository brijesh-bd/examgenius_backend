// Physics, Chemistry and Biology as dedicated subjects (Stage 2, approved 2026-12-02).
// Chapters → topics → subtopics; every subtopic is a selectable leaf.
// Ids: <ph|ch|bi>.<chapter>.<topic>.<subtopic> (stable; never rename a slug).
//
// The older General Science tree (gs, syllabusId railway_general_science) is
// KEPT unchanged: all 444 gs.* ids still resolve, so saved notes, revision
// copies, progress and question tags keep working. GS_MAP links old → new.
export const PHYSICS = `
C units_measurements | Units and Measurements | मात्रक और मापन | -
T physical_quantities | Physical Quantities | भौतिक राशियाँ
S definition_types | Physical Quantities and Their Types | भौतिक राशियाँ और उनके प्रकार
S fundamental_derived | Fundamental and Derived Quantities | मूल और व्युत्पन्न राशियाँ
T unit_systems | Systems of Units | मात्रकों की पद्धतियाँ
S unit_need | Need for Standard Units | मानक मात्रकों की आवश्यकता
S cgs_fps_mks | CGS, FPS and MKS Systems | CGS, FPS और MKS पद्धतियाँ
S si_base_units | SI Base Units | SI मूल मात्रक
S derived_units | SI Derived Units | SI व्युत्पन्न मात्रक
S prefixes | SI Prefixes and Powers of Ten | SI उपसर्ग और दस की घातें
S practical_units | Practical Units (Light Year, AU, Angstrom, Horsepower) | व्यावहारिक मात्रक (प्रकाश वर्ष, AU, ऐंगस्ट्रॉम, अश्वशक्ति)
S unit_conversion | Conversion of Units | मात्रकों का रूपांतरण
T instruments | Measuring Instruments | मापक यंत्र
S vernier | Vernier Callipers | वर्नियर कैलिपर्स
S screw_gauge | Screw Gauge | स्क्रू गेज
S common_instruments | Common Instruments and What They Measure | सामान्य यंत्र और उनसे मापी जाने वाली राशियाँ
T mass_density | Mass, Weight and Density | द्रव्यमान, भार और घनत्व
S mass_weight | Mass vs Weight | द्रव्यमान बनाम भार
S density_rd | Density and Relative Density | घनत्व और आपेक्षिक घनत्व

C dimensions_errors | Dimensions and Errors | विमाएँ और त्रुटियाँ | -
T dimensions | Dimensional Analysis | विमीय विश्लेषण
S dimensional_formula | Dimensions and Dimensional Formulae | विमाएँ और विमीय सूत्र
S homogeneity | Principle of Homogeneity | समांगता का सिद्धांत
S dimension_uses | Uses of Dimensional Analysis | विमीय विश्लेषण के उपयोग
S limitations | Limitations of Dimensional Analysis | विमीय विश्लेषण की सीमाएँ
T errors | Errors in Measurement | मापन में त्रुटियाँ
S least_count | Least Count | अल्पतमांक
S error_types | Types of Errors (Systematic, Random, Gross) | त्रुटियों के प्रकार (क्रमबद्ध, यादृच्छिक, स्थूल)
S absolute_relative | Absolute, Relative and Percentage Error | निरपेक्ष, आपेक्षिक और प्रतिशत त्रुटि
S error_combination | Combination of Errors | त्रुटियों का संयोजन
T significant_figures | Significant Figures | सार्थक अंक
S rules | Rules for Significant Figures | सार्थक अंकों के नियम
S rounding | Rounding Off and Arithmetic with Significant Figures | पूर्णांकन और सार्थक अंकों के साथ गणना

C scalars_vectors | Scalars and Vectors | अदिश और सदिश | -
T basics | Scalar and Vector Quantities | अदिश और सदिश राशियाँ
S examples | Definitions and Examples | परिभाषाएँ और उदाहरण
S vector_types | Types of Vectors (Unit, Zero, Equal, Negative) | सदिशों के प्रकार (इकाई, शून्य, समान, ऋणात्मक)
T operations | Vector Operations | सदिश संक्रियाएँ
S vector_addition | Vector Addition (Triangle and Parallelogram Law) | सदिश योग (त्रिभुज और समांतर चतुर्भुज नियम)
S subtraction | Vector Subtraction | सदिश व्यवकलन
S resolution | Resolution of Vectors | सदिशों का वियोजन
S products | Dot and Cross Product (basic) | डॉट और क्रॉस गुणनफल (मूल)

C motion | Motion | गति | -
T description | Describing Motion | गति का वर्णन
S rest_motion | Rest, Motion and Frame of Reference | विराम, गति और निर्देश तंत्र
S distance_displacement | Distance and Displacement | दूरी और विस्थापन
S speed_velocity | Speed and Velocity | चाल और वेग
S average_speed | Average Speed and Average Velocity | औसत चाल और औसत वेग
S relative_velocity | Relative Velocity | आपेक्षिक वेग
T acceleration | Acceleration and Equations of Motion | त्वरण और गति के समीकरण
S uniform_acceleration | Uniform and Non-uniform Acceleration | एकसमान और असमान त्वरण
S equations | Equations of Motion | गति के समीकरण
S motion_graphs | Distance-Time and Velocity-Time Graphs | दूरी-समय और वेग-समय ग्राफ
S numericals | Numericals on Equations of Motion | गति के समीकरणों पर संख्यात्मक प्रश्न
T projectile | Projectile Motion | प्रक्षेप्य गति
S projectile_basics | Projectile Basics | प्रक्षेप्य की मूल बातें
S range_height | Time of Flight, Range and Maximum Height | उड्डयन काल, परास और अधिकतम ऊँचाई
T circular | Circular Motion | वृत्तीय गति
S angular_velocity | Angular Displacement and Angular Velocity | कोणीय विस्थापन और कोणीय वेग
S centripetal | Centripetal and Centrifugal Force | अभिकेंद्र और अपकेंद्र बल
S banking_roads | Banking of Roads | सड़कों का ढाल (बैंकिंग)

C laws_of_motion | Laws of Motion | गति के नियम | -
T newton_laws | Newton's Laws of Motion | न्यूटन के गति नियम
S first_law_inertia | First Law and Inertia | प्रथम नियम और जड़त्व
S second_law | Second Law (F = ma) | द्वितीय नियम (F = ma)
S third_law | Third Law (Action and Reaction) | तृतीय नियम (क्रिया और प्रतिक्रिया)
T momentum | Momentum and Impulse | संवेग और आवेग
S momentum_def | Linear Momentum | रैखिक संवेग
S conservation_momentum | Conservation of Momentum | संवेग संरक्षण
S impulse | Impulse | आवेग
T friction | Friction | घर्षण
S friction_types | Types of Friction (Static, Sliding, Rolling) | घर्षण के प्रकार (स्थैतिक, सर्पी, लोटनिक)
S laws_coefficient | Laws of Friction and Coefficient of Friction | घर्षण के नियम और घर्षण गुणांक
S friction_methods | Methods to Increase and Reduce Friction | घर्षण बढ़ाने और घटाने के उपाय
T rotation | Torque and Equilibrium | बल आघूर्ण और संतुलन
S moment_of_force | Moment of Force (Torque) | बल आघूर्ण
S centre_of_gravity | Centre of Gravity and Centre of Mass | गुरुत्व केंद्र और द्रव्यमान केंद्र
S equilibrium | Types of Equilibrium | संतुलन के प्रकार
S moment_inertia | Moment of Inertia (basic) | जड़त्व आघूर्ण (मूल)

C work_energy_power | Work, Energy and Power | कार्य, ऊर्जा और शक्ति | -
T work | Work | कार्य
S work_def | Work and Its Unit | कार्य और उसका मात्रक
S positive_negative_work | Positive, Negative and Zero Work | धनात्मक, ऋणात्मक और शून्य कार्य
T energy | Energy | ऊर्जा
S kinetic | Kinetic Energy | गतिज ऊर्जा
S potential | Potential Energy | स्थितिज ऊर्जा
S work_energy_theorem | Work-Energy Theorem | कार्य-ऊर्जा प्रमेय
S conservation_energy | Conservation of Mechanical Energy | यांत्रिक ऊर्जा संरक्षण
S energy_transformation | Energy Transformation | ऊर्जा रूपांतरण
T power | Power | शक्ति
S power_def | Power and Its Units | शक्ति और उसके मात्रक
S commercial_unit | Commercial Unit of Energy (kWh) | ऊर्जा का व्यावसायिक मात्रक (kWh)
S efficiency | Efficiency | दक्षता
T collisions | Collisions | संघट्ट
S elastic_inelastic | Elastic and Inelastic Collisions | प्रत्यास्थ और अप्रत्यास्थ संघट्ट
S restitution | Coefficient of Restitution | प्रत्यानयन गुणांक

C gravitation | Gravitation | गुरुत्वाकर्षण | -
T universal_law | Universal Law of Gravitation | गुरुत्वाकर्षण का सार्वत्रिक नियम
S newton_gravitation | Newton's Law of Gravitation and G | न्यूटन का गुरुत्वाकर्षण नियम और G
S kepler | Kepler's Laws | केप्लर के नियम
T acceleration_g | Acceleration due to Gravity | गुरुत्वीय त्वरण
S value_g | Value of g | g का मान
S g_variation | Variation of g (Height, Depth, Latitude) | g में परिवर्तन (ऊँचाई, गहराई, अक्षांश)
S planets_weight | Mass and Weight on Different Planets | विभिन्न ग्रहों पर द्रव्यमान और भार
T free_fall | Free Fall | मुक्त पतन
S free_fall_motion | Motion under Free Fall | मुक्त पतन में गति
S weightlessness | Weightlessness | भारहीनता
T satellites | Satellites | उपग्रह
S orbital_velocity | Orbital Velocity and Time Period | कक्षीय वेग और आवर्तकाल
S escape_velocity | Escape Velocity | पलायन वेग
S satellite_types | Geostationary and Polar Satellites | भूस्थिर और ध्रुवीय उपग्रह
S gravitational_potential | Gravitational Potential Energy (basic) | गुरुत्वीय स्थितिज ऊर्जा (मूल)

C properties_matter | Properties of Matter | द्रव्य के गुण | -
T elasticity | Elasticity | प्रत्यास्थता
S stress_strain | Stress and Strain | प्रतिबल और विकृति
S hookes_law | Hooke's Law and Elastic Limit | हुक का नियम और प्रत्यास्थता सीमा
S elastic_moduli | Young's, Bulk and Shear Modulus | यंग, आयतन और दृढ़ता प्रत्यास्थता गुणांक
T surface_tension | Surface Tension | पृष्ठ तनाव
S surface_tension_basics | Surface Tension and Its Examples | पृष्ठ तनाव और उसके उदाहरण
S cohesion_adhesion | Cohesion, Adhesion and Angle of Contact | संसंजक, आसंजक बल और स्पर्श कोण
S capillarity | Capillarity | केशिकत्व
T viscosity | Viscosity | श्यानता
S viscosity_basics | Viscosity and Its Coefficient | श्यानता और श्यानता गुणांक
S stokes_terminal | Stokes' Law and Terminal Velocity | स्टोक्स का नियम और सीमांत वेग
S streamline_turbulent | Streamline and Turbulent Flow | धारारेखीय और विक्षुब्ध प्रवाह

C pressure_fluids | Pressure and Fluids | दाब और तरल | -
T pressure | Pressure | दाब
S pressure_def | Pressure and Its Units | दाब और उसके मात्रक
S atmospheric | Atmospheric Pressure and Barometer | वायुमंडलीय दाब और बैरोमीटर
S liquid_pressure | Pressure in Liquids | द्रवों में दाब
S pascal | Pascal's Law and Hydraulic Machines | पास्कल का नियम और द्रवचालित मशीनें
T buoyancy | Buoyancy and Flotation | उत्प्लावकता और प्लवन
S buoyant_force | Buoyant Force | उत्प्लावन बल
S archimedes | Archimedes' Principle | आर्किमिडीज़ का सिद्धांत
S flotation | Law of Flotation | प्लवन का नियम
S applications | Applications (Ships, Hydrometer, Submarines) | अनुप्रयोग (जहाज़, हाइड्रोमीटर, पनडुब्बी)
T fluid_dynamics | Fluid Flow | तरल प्रवाह
S continuity | Equation of Continuity | सांतत्य समीकरण
S bernoulli | Bernoulli's Principle and Applications | बर्नौली का सिद्धांत और अनुप्रयोग

C simple_machines | Simple Machines | सरल मशीनें | -
T basics | Machine Basics | मशीन की मूल बातें
S mechanical_advantage | Mechanical Advantage | यांत्रिक लाभ
S velocity_ratio | Velocity Ratio and Efficiency | वेग अनुपात और दक्षता
T levers | Levers | उत्तोलक
S lever_classes | Three Classes of Levers | उत्तोलक के तीन वर्ग
S lever_examples | Everyday Examples of Levers | उत्तोलकों के दैनिक उदाहरण
T other_machines | Other Simple Machines | अन्य सरल मशीनें
S pulley | Pulley | घिरनी
S inclined_plane | Inclined Plane | आनत तल
S wheel_axle | Wheel and Axle | पहिया और धुरी
S screw_wedge | Screw and Wedge | पेंच और फान

C waves_sound | Waves and Sound | तरंगें और ध्वनि | -
T waves | Waves | तरंगें
S wave_types | Transverse and Longitudinal Waves | अनुप्रस्थ और अनुदैर्ध्य तरंगें
S wave_terms | Wavelength, Frequency, Amplitude and Time Period | तरंगदैर्ध्य, आवृत्ति, आयाम और आवर्तकाल
S wave_speed | Wave Speed (v = fλ) | तरंग वेग (v = fλ)
S mechanical_em | Mechanical and Electromagnetic Waves | यांत्रिक और विद्युत-चुंबकीय तरंगें
T sound | Sound | ध्वनि
S propagation | Propagation of Sound | ध्वनि का संचरण
S speed_of_sound | Speed of Sound in Different Media | विभिन्न माध्यमों में ध्वनि की चाल
S sound_characteristics | Loudness, Pitch and Quality | प्रबलता, तारत्व और गुणता
S decibel | Intensity and Decibel | तीव्रता और डेसिबल
T reflection_sound | Reflection of Sound | ध्वनि का परावर्तन
S echo | Echo | प्रतिध्वनि
S reverberation | Reverberation | अनुरणन
S sonar | SONAR | सोनार (SONAR)
T hearing_ultrasound | Range of Hearing and Ultrasound | श्रव्यता परास और पराश्रव्य
S audible_range | Infrasonic, Audible and Ultrasonic Ranges | अवश्रव्य, श्रव्य और पराश्रव्य परास
S ultrasound_uses | Uses of Ultrasound | पराश्रव्य के उपयोग
S doppler | Doppler Effect | डॉप्लर प्रभाव
S resonance_beats | Resonance and Beats | अनुनाद और विस्पंद

C heat_thermodynamics | Heat and Thermodynamics | ऊष्मा और ऊष्मागतिकी | -
T temperature | Heat and Temperature | ऊष्मा और ताप
S heat_vs_temperature | Heat vs Temperature | ऊष्मा बनाम ताप
S scales_conversion | Temperature Scales and Conversion | ताप के पैमाने और रूपांतरण
S thermometers | Thermometers | तापमापी
T thermal_properties | Thermal Properties of Matter | द्रव्य के तापीय गुण
S thermal_expansion | Thermal Expansion | तापीय प्रसार
S anomalous_water | Anomalous Expansion of Water | जल का असंगत प्रसार
S specific_heat | Specific Heat Capacity | विशिष्ट ऊष्मा धारिता
S latent_heat | Latent Heat and Change of State | गुप्त ऊष्मा और अवस्था परिवर्तन
S evaporation | Evaporation and Boiling | वाष्पीकरण और क्वथन
T heat_transfer | Transfer of Heat | ऊष्मा का स्थानांतरण
S conduction | Conduction | चालन
S convection | Convection | संवहन
S radiation | Radiation | विकिरण
S newton_cooling | Newton's Law of Cooling | न्यूटन का शीतलन नियम
T thermodynamics | Thermodynamics | ऊष्मागतिकी
S laws_thermo | Zeroth and First Law of Thermodynamics | ऊष्मागतिकी का शून्यवाँ और प्रथम नियम
S second_law | Second Law of Thermodynamics | ऊष्मागतिकी का द्वितीय नियम
S processes | Thermodynamic Processes (Isothermal, Adiabatic) | ऊष्मागतिक प्रक्रम (समतापी, रुद्धोष्म)
S heat_engines | Heat Engines and Refrigerators | ऊष्मा इंजन और प्रशीतक

C light_optics | Light and Optics | प्रकाश और प्रकाशिकी | -
T nature_light | Nature of Light | प्रकाश की प्रकृति
S light_properties | Properties and Speed of Light | प्रकाश के गुण और चाल
S em_spectrum | Electromagnetic Spectrum | विद्युत-चुंबकीय स्पेक्ट्रम
T reflection | Reflection of Light | प्रकाश का परावर्तन
S laws_reflection | Laws of Reflection | परावर्तन के नियम
S plane_mirror | Plane Mirror | समतल दर्पण
S spherical_mirrors | Spherical Mirrors (Concave and Convex) | गोलीय दर्पण (अवतल और उत्तल)
S mirror_formula | Mirror Formula and Magnification | दर्पण सूत्र और आवर्धन
S mirror_uses | Uses of Mirrors | दर्पणों के उपयोग
T refraction | Refraction of Light | प्रकाश का अपवर्तन
S laws_refraction | Laws of Refraction and Refractive Index | अपवर्तन के नियम और अपवर्तनांक
S total_internal_reflection | Total Internal Reflection | पूर्ण आंतरिक परावर्तन
S everyday_refraction | Everyday Effects of Refraction | अपवर्तन के दैनिक प्रभाव
T lenses | Lenses | लेंस
S lens_types | Convex and Concave Lenses | उत्तल और अवतल लेंस
S lens_formula | Lens Formula and Magnification | लेंस सूत्र और आवर्धन
S lens_power | Power of a Lens | लेंस की क्षमता
T dispersion_scattering | Dispersion and Scattering | विक्षेपण और प्रकीर्णन
S prism_dispersion | Dispersion by a Prism | प्रिज़्म द्वारा विक्षेपण
S rainbow | Rainbow | इंद्रधनुष
S scattering | Scattering (Blue Sky, Red Sunset) | प्रकीर्णन (नीला आकाश, लाल सूर्यास्त)
T wave_optics | Wave Optics (basic) | तरंग प्रकाशिकी (मूल)
S interference | Interference | व्यतिकरण
S diffraction | Diffraction | विवर्तन
S polarisation | Polarisation | ध्रुवण
T optical_instruments | Optical Instruments | प्रकाशिक यंत्र
S microscope | Simple and Compound Microscope | सरल और संयुक्त सूक्ष्मदर्शी
S telescope | Telescope | दूरदर्शी
S periscope_camera | Periscope, Kaleidoscope and Camera | पेरिस्कोप, बहुरूपदर्शी और कैमरा

C human_eye | Human Eye | मानव नेत्र | -
T structure | Structure of the Human Eye | मानव नेत्र की संरचना
S eye_structure | Parts of the Eye and Their Functions | नेत्र के भाग और उनके कार्य
S accommodation | Power of Accommodation | समंजन क्षमता
S near_far_point | Near Point and Far Point | निकट बिंदु और दूर बिंदु
T eye_defects | Defects of Vision and Correction | दृष्टि दोष और उनका निवारण
S myopia | Myopia (Short-sightedness) | निकट-दृष्टि दोष
S hypermetropia | Hypermetropia (Long-sightedness) | दूर-दृष्टि दोष
S presbyopia | Presbyopia | जरा-दूरदर्शिता
S astigmatism_cataract | Astigmatism and Cataract | दृष्टिवैषम्य और मोतियाबिंद
T vision | Vision Phenomena | दृष्टि संबंधी घटनाएँ
S persistence | Persistence of Vision | दृष्टि-निर्बंध
S colour_vision | Colour Vision and Colour Blindness | रंग दृष्टि और वर्णांधता

C electricity | Electricity | विद्युत | -
T electrostatics | Electrostatics | स्थिरवैद्युतिकी
S charge | Electric Charge and Its Properties | विद्युत आवेश और उसके गुण
S conductors_insulators | Conductors and Insulators | चालक और कुचालक
S coulomb | Coulomb's Law | कूलॉम का नियम
S field_potential | Electric Field and Potential | विद्युत क्षेत्र और विभव
S capacitors | Capacitors (basic) | संधारित्र (मूल)
T current_circuits | Electric Current and Circuits | विद्युत धारा और परिपथ
S current | Electric Current and Its Unit | विद्युत धारा और उसका मात्रक
S potential_difference | Potential Difference and EMF | विभवांतर और विद्युत वाहक बल
S ohms_law | Ohm's Law | ओम का नियम
S resistivity | Resistance and Resistivity | प्रतिरोध और प्रतिरोधकता
S circuit_symbols | Circuit Components and Symbols | परिपथ घटक और प्रतीक
T combinations | Combination of Resistors | प्रतिरोधों का संयोजन
S series | Resistors in Series | श्रेणीक्रम में प्रतिरोध
S parallel | Resistors in Parallel | समांतरक्रम में प्रतिरोध
S circuit_problems | Circuit Numericals | परिपथ संख्यात्मक प्रश्न
S kirchhoff | Kirchhoff's Laws (basic) | किरचॉफ के नियम (मूल)
T heating_power | Heating Effect and Electric Power | ऊष्मीय प्रभाव और विद्युत शक्ति
S joule_heating | Joule's Law of Heating | जूल का तापन नियम
S power_energy | Electric Power and Energy | विद्युत शक्ति और ऊर्जा
S heating_applications | Applications of Heating Effect (Fuse, Heater, Bulb) | ऊष्मीय प्रभाव के अनुप्रयोग (फ्यूज़, हीटर, बल्ब)
T domestic | Domestic Electricity | घरेलू विद्युत
S domestic_circuits | Domestic Wiring and Safety Devices | घरेलू वायरिंग और सुरक्षा उपकरण
S ac_dc | AC and DC | AC और DC
S cells_batteries | Cells and Batteries | सेल और बैटरी

C magnetism | Magnetism | चुंबकत्व | -
T magnets | Magnets and Magnetic Field | चुंबक और चुंबकीय क्षेत्र
S magnet_properties | Properties of Magnets | चुंबक के गुण
S field_lines | Magnetic Field and Field Lines | चुंबकीय क्षेत्र और क्षेत्र रेखाएँ
S earth_magnetism | Earth's Magnetism | पृथ्वी का चुंबकत्व
S magnetic_materials | Dia, Para and Ferromagnetic Materials | प्रति, अनु और लौह-चुंबकीय पदार्थ
T current_magnetism | Magnetic Effect of Current | धारा का चुंबकीय प्रभाव
S oersted | Oersted's Experiment | ओर्स्टेड का प्रयोग
S current_field | Field due to Straight Conductor and Circular Loop | सीधे चालक और वृत्ताकार पाश के कारण क्षेत्र
S solenoid_electromagnet | Solenoid and Electromagnet | परिनालिका और विद्युत-चुंबक
S hand_rules | Right-Hand Thumb Rule and Fleming's Left-Hand Rule | दक्षिण-हस्त अंगुष्ठ नियम और फ्लेमिंग का वाम-हस्त नियम
T force_current | Force on a Current-carrying Conductor | धारावाही चालक पर बल
S force_on_conductor | Force on a Conductor in a Magnetic Field | चुंबकीय क्षेत्र में चालक पर बल
S electric_motor | Electric Motor | विद्युत मोटर
S galvanometer | Galvanometer, Ammeter and Voltmeter | गैल्वेनोमीटर, अमीटर और वोल्टमीटर

C electromagnetic_induction | Electromagnetic Induction | विद्युत-चुंबकीय प्रेरण | -
T induction | Laws of Induction | प्रेरण के नियम
S faraday | Faraday's Laws | फैराडे के नियम
S lenz | Lenz's Law | लेंज़ का नियम
S fleming_right | Fleming's Right-Hand Rule | फ्लेमिंग का दक्षिण-हस्त नियम
S self_mutual | Self and Mutual Induction | स्व-प्रेरण और अन्योन्य प्रेरण
T devices | Devices Based on Induction | प्रेरण पर आधारित उपकरण
S generator | AC and DC Generator | AC और DC जनित्र
S transformer | Transformer | ट्रांसफ़ॉर्मर
S eddy_currents | Eddy Currents | भँवर धाराएँ
T alternating_current | Alternating Current (basic) | प्रत्यावर्ती धारा (मूल)
S peak_rms | Peak and RMS Values | शिखर और RMS मान
S transmission | Power Transmission | शक्ति संचरण

C modern_physics | Modern Physics | आधुनिक भौतिकी | -
T atom_physics | Structure of the Atom (Physics View) | परमाणु की संरचना (भौतिकी दृष्टिकोण)
S particle_discovery | Discovery of Electron, Proton and Neutron | इलेक्ट्रॉन, प्रोटॉन और न्यूट्रॉन की खोज
S bohr_levels | Bohr's Model and Energy Levels | बोहर मॉडल और ऊर्जा स्तर
T photoelectric | Photoelectric Effect and Dual Nature | प्रकाश-विद्युत प्रभाव और द्वैत प्रकृति
S photoelectric_effect | Photoelectric Effect | प्रकाश-विद्युत प्रभाव
S photons | Photons and Einstein's Equation | फोटॉन और आइंस्टीन का समीकरण
S de_broglie | Dual Nature of Matter (de Broglie) | द्रव्य की द्वैत प्रकृति (डी ब्रॉग्ली)
T xrays_lasers | X-rays and Lasers | एक्स-किरणें और लेज़र
S xrays | X-rays: Production, Properties and Uses | एक्स-किरणें: उत्पादन, गुण और उपयोग
S lasers | Lasers and Their Uses | लेज़र और उनके उपयोग
T relativity | Relativity (basic) | सापेक्षता (मूल)
S mass_energy | Mass-Energy Equivalence (E = mc²) | द्रव्यमान-ऊर्जा तुल्यता (E = mc²)

C nuclear_physics | Nuclear Physics | नाभिकीय भौतिकी | -
T nucleus | The Nucleus | नाभिक
S atom_nucleus | Composition and Size of the Nucleus | नाभिक की संरचना और आकार
S nuclear_force | Nuclear Force | नाभिकीय बल
S mass_defect | Mass Defect and Binding Energy | द्रव्यमान क्षति और बंधन ऊर्जा
T radioactivity | Radioactivity | रेडियोधर्मिता
S discovery | Discovery of Radioactivity | रेडियोधर्मिता की खोज
S radiation_types | Alpha, Beta and Gamma Radiation | अल्फ़ा, बीटा और गामा विकिरण
S half_life | Radioactive Decay and Half-life | रेडियोधर्मी क्षय और अर्ध-आयु
S uses_hazards | Uses and Hazards of Radioactivity | रेडियोधर्मिता के उपयोग और खतरे
T fission_fusion | Nuclear Fission and Fusion | नाभिकीय विखंडन और संलयन
S fission | Nuclear Fission and Chain Reaction | नाभिकीय विखंडन और श्रृंखला अभिक्रिया
S reactor | Nuclear Reactor (Moderator, Control Rods, Coolant) | नाभिकीय रिएक्टर (मंदक, नियंत्रक छड़ें, शीतलक)
S fusion | Nuclear Fusion (Energy of Stars) | नाभिकीय संलयन (तारों की ऊर्जा)
S bombs | Atom Bomb and Hydrogen Bomb | परमाणु बम और हाइड्रोजन बम

C semiconductors | Semiconductors | अर्धचालक | -
T basics | Semiconductor Basics | अर्धचालक की मूल बातें
S band_theory | Conductors, Insulators and Semiconductors (Energy Bands) | चालक, कुचालक और अर्धचालक (ऊर्जा बैंड)
S semiconductor_types | Intrinsic and Extrinsic Semiconductors | नैज और अपद्रव्यी अर्धचालक
S n_p_type | N-type and P-type Semiconductors | N-प्रकार और P-प्रकार अर्धचालक
T devices | Semiconductor Devices | अर्धचालक युक्तियाँ
S pn_junction | P-N Junction Diode | P-N संधि डायोड
S rectifier | Diode as a Rectifier | दिष्टकारी के रूप में डायोड
S special_diodes | LED, Zener Diode and Solar Cell | LED, ज़ेनर डायोड और सौर सेल
S diode_transistor | Transistor (basic) | ट्रांज़िस्टर (मूल)
T logic_gates | Logic Gates | लॉजिक गेट
S basic_gates | AND, OR and NOT Gates | AND, OR और NOT गेट
S universal_gates | NAND and NOR (Universal Gates) | NAND और NOR (सार्वत्रिक गेट)
S integrated_circuits | Integrated Circuits | एकीकृत परिपथ (IC)

C energy_sources | Sources of Energy | ऊर्जा के स्रोत | -
T conventional | Conventional Sources | पारंपरिक स्रोत
S fossil_thermal | Fossil Fuels and Thermal Power Plants | जीवाश्म ईंधन और ताप विद्युत संयंत्र
S hydro | Hydroelectric Power | जलविद्युत शक्ति
S biomass | Biomass and Biogas | जैव-द्रव्यमान और बायोगैस
T non_conventional | Non-conventional (Renewable) Sources | गैर-पारंपरिक (नवीकरणीय) स्रोत
S solar | Solar Energy | सौर ऊर्जा
S wind | Wind Energy | पवन ऊर्जा
S tidal_wave | Tidal and Wave Energy | ज्वारीय और तरंग ऊर्जा
S geothermal | Geothermal Energy | भू-तापीय ऊर्जा
S ocean_thermal | Ocean Thermal Energy | महासागरीय तापीय ऊर्जा
T nuclear_energy | Nuclear Energy as a Source | ऊर्जा स्रोत के रूप में नाभिकीय ऊर्जा
S nuclear_power | Nuclear Power Plants | नाभिकीय विद्युत संयंत्र
S pros_cons | Advantages and Limitations | लाभ और सीमाएँ
T energy_environment | Energy and Environment | ऊर्जा और पर्यावरण
S good_source | Characteristics of a Good Source of Energy | ऊर्जा के अच्छे स्रोत की विशेषताएँ
S energy_conservation | Energy Conservation and Environmental Impact | ऊर्जा संरक्षण और पर्यावरणीय प्रभाव
`;

export const CHEMISTRY = `
C basic_concepts | Basic Concepts of Chemistry | रसायन विज्ञान की मूल अवधारणाएँ | -
T introduction | Introduction to Chemistry | रसायन विज्ञान का परिचय
S scope_branches | Scope and Branches of Chemistry | रसायन विज्ञान का क्षेत्र और शाखाएँ
S importance | Importance of Chemistry in Daily Life | दैनिक जीवन में रसायन का महत्व
T laws_combination | Laws of Chemical Combination | रासायनिक संयोजन के नियम
S conservation_mass | Law of Conservation of Mass | द्रव्यमान संरक्षण का नियम
S constant_proportion | Law of Constant Proportions | स्थिर अनुपात का नियम
S multiple_proportion | Law of Multiple Proportions | गुणित अनुपात का नियम
S gay_lussac_avogadro | Gay-Lussac's Law and Avogadro's Law | गे-लुसाक का नियम और आवोगाद्रो का नियम
T atoms_molecules | Atoms and Molecules | परमाणु और अणु
S dalton | Dalton's Atomic Theory | डाल्टन का परमाणु सिद्धांत
S symbols | Symbols of Elements | तत्वों के प्रतीक
S formulae_valency | Chemical Formulae and Valency | रासायनिक सूत्र और संयोजकता
S ions | Ions (Cations, Anions, Polyatomic Ions) | आयन (धनायन, ऋणायन, बहुपरमाणुक आयन)

C matter_classification | Matter and Its Classification | द्रव्य और उसका वर्गीकरण | -
T states | States of Matter | द्रव्य की अवस्थाएँ
S solid_liquid_gas | Solids, Liquids and Gases | ठोस, द्रव और गैस
S change_of_state | Change of State (Melting, Boiling, Sublimation) | अवस्था परिवर्तन (गलन, क्वथन, ऊर्ध्वपातन)
S plasma_bec | Plasma and Bose-Einstein Condensate | प्लाज़्मा और बोस-आइंस्टीन संघनित
T gas_laws | Gas Laws | गैस नियम
S boyle_charles | Boyle's Law and Charles' Law | बॉयल का नियम और चार्ल्स का नियम
S ideal_gas | Ideal Gas Equation | आदर्श गैस समीकरण
S diffusion | Diffusion and Graham's Law | विसरण और ग्राहम का नियम
T classification | Classification of Matter | द्रव्य का वर्गीकरण
S pure_mixture | Pure Substances and Mixtures | शुद्ध पदार्थ और मिश्रण
S elements | Elements (Metals, Non-metals, Metalloids) | तत्व (धातु, अधातु, उपधातु)
S compounds | Compounds | यौगिक
S physical_chemical_change | Physical and Chemical Changes | भौतिक और रासायनिक परिवर्तन

C atomic_structure | Atomic Structure | परमाणु संरचना | -
T subatomic | Subatomic Particles | उप-परमाणुक कण
S electron_proton_neutron | Electron, Proton and Neutron | इलेक्ट्रॉन, प्रोटॉन और न्यूट्रॉन
S atomic_number_mass | Atomic Number and Mass Number | परमाणु क्रमांक और द्रव्यमान संख्या
T models | Atomic Models | परमाणु मॉडल
S thomson | Thomson's Model | थॉमसन मॉडल
S rutherford | Rutherford's Model | रदरफ़ोर्ड मॉडल
S bohr | Bohr's Model | बोहर मॉडल
S quantum_model | Quantum Mechanical Model (basic) | क्वांटम यांत्रिक मॉडल (मूल)
T electron_configuration | Electronic Configuration | इलेक्ट्रॉनिक विन्यास
S shells | Shells and Distribution of Electrons | कोश और इलेक्ट्रॉनों का वितरण
S valency | Valence Electrons and Valency | संयोजी इलेक्ट्रॉन और संयोजकता
S quantum_numbers | Quantum Numbers and Orbitals (basic) | क्वांटम संख्याएँ और कक्षक (मूल)
S filling_rules | Aufbau, Pauli and Hund's Rules | ऑफ़बाऊ, पाउली और हुंड के नियम
T isotopes | Isotopes, Isobars and Isotones | समस्थानिक, समभारिक और समन्यूट्रॉनिक
S iso_types | Definitions and Examples | परिभाषाएँ और उदाहरण
S isotope_uses | Uses of Isotopes | समस्थानिकों के उपयोग

C periodic_table | Periodic Table | आवर्त सारणी | -
T early | Early Classification | प्रारंभिक वर्गीकरण
S dobereiner_newlands | Döbereiner's Triads and Newlands' Octaves | डोबेराइनर के त्रिक और न्यूलैंड्स के अष्टक
S mendeleev | Mendeleev's Periodic Table | मेंडेलीफ़ की आवर्त सारणी
T modern | Modern Periodic Table | आधुनिक आवर्त सारणी
S modern_law | Modern Periodic Law | आधुनिक आवर्त नियम
S groups_periods | Groups and Periods | समूह और आवर्त
S blocks | s, p, d and f Blocks | s, p, d और f ब्लॉक
S special_groups | Alkali Metals, Halogens and Noble Gases | क्षार धातुएँ, हैलोजन और उत्कृष्ट गैसें
T trends | Periodic Trends | आवर्त प्रवृत्तियाँ
S atomic_size | Atomic Size | परमाणु आकार
S ionisation_energy | Ionisation Energy | आयनन ऊर्जा
S electronegativity | Electronegativity and Electron Affinity | विद्युत-ऋणात्मकता और इलेक्ट्रॉन बंधुता
S metallic_character | Metallic and Non-metallic Character | धात्विक और अधात्विक गुण
S valency_trend | Valency across Periods and Groups | आवर्तों और समूहों में संयोजकता

C chemical_bonding | Chemical Bonding | रासायनिक बंधन | -
T basics | Basics of Bonding | बंधन की मूल बातें
S octet | Octet Rule | अष्टक नियम
S lewis | Lewis Dot Structures | लुईस बिंदु संरचनाएँ
T bond_types | Types of Bonds | बंधों के प्रकार
S ionic | Ionic Bond | आयनिक बंध
S covalent | Covalent Bond (Single, Double, Triple) | सहसंयोजक बंध (एकल, द्विक, त्रिक)
S coordinate | Coordinate Bond | उपसहसंयोजक बंध
S metallic | Metallic Bond | धात्विक बंध
S hydrogen_bond | Hydrogen Bond | हाइड्रोजन बंध
T compound_properties | Properties of Compounds | यौगिकों के गुण
S ionic_vs_covalent | Ionic vs Covalent Compounds | आयनिक बनाम सहसंयोजक यौगिक
S polarity | Polar and Non-polar Molecules | ध्रुवीय और अध्रुवीय अणु
S shapes | Shapes of Molecules (VSEPR, basic) | अणुओं की आकृतियाँ (VSEPR, मूल)

C chemical_reactions | Chemical Reactions | रासायनिक अभिक्रियाएँ | -
T equations | Chemical Equations | रासायनिक समीकरण
S writing | Writing Chemical Equations | रासायनिक समीकरण लिखना
S balancing | Balancing Chemical Equations | रासायनिक समीकरणों को संतुलित करना
T types | Types of Reactions | अभिक्रियाओं के प्रकार
S combination | Combination Reactions | संयोजन अभिक्रियाएँ
S decomposition | Decomposition Reactions | वियोजन अभिक्रियाएँ
S displacement | Displacement and Double Displacement | विस्थापन और द्वि-विस्थापन
S precipitation_neutralisation | Precipitation and Neutralisation | अवक्षेपण और उदासीनीकरण
S exo_endo | Exothermic and Endothermic Reactions | ऊष्माक्षेपी और ऊष्माशोषी अभिक्रियाएँ
T rate_equilibrium | Rate of Reaction and Equilibrium | अभिक्रिया का वेग और साम्य
S rate_factors | Factors Affecting Rate of Reaction | अभिक्रिया वेग को प्रभावित करने वाले कारक
S catalysts | Catalysts and Enzymes | उत्प्रेरक और एंज़ाइम
S equilibrium | Chemical Equilibrium and Le Chatelier's Principle | रासायनिक साम्य और ले शातेलिए का सिद्धांत

C acids_bases_salts | Acids, Bases and Salts | अम्ल, क्षार और लवण | -
T acids | Acids | अम्ल
S properties_acids | Properties of Acids | अम्लों के गुण
S acid_types | Strong, Weak, Organic and Mineral Acids | प्रबल, दुर्बल, कार्बनिक और खनिज अम्ल
S natural_acids | Natural Sources of Acids | अम्लों के प्राकृतिक स्रोत
T bases | Bases | क्षार
S properties_bases | Properties of Bases and Alkalis | क्षारकों और क्षारों के गुण
S common_bases | Common Bases and Their Uses | सामान्य क्षारक और उनके उपयोग
T concepts | Acid-Base Concepts | अम्ल-क्षार अवधारणाएँ
S arrhenius | Arrhenius Concept | आरेनियस अवधारणा
S bronsted_lewis | Brønsted-Lowry and Lewis Concepts | ब्रॉन्स्टेड-लौरी और लुईस अवधारणाएँ
S neutralisation | Neutralisation | उदासीनीकरण
T ph | Indicators and pH | सूचक और pH
S indicators | Acid-Base Indicators | अम्ल-क्षार सूचक
S ph_scale | pH Scale | pH पैमाना
S ph_daily | pH in Daily Life | दैनिक जीवन में pH
T salts | Salts | लवण
S salt_types | Types of Salts (Acidic, Basic, Neutral) | लवणों के प्रकार (अम्लीय, क्षारीय, उदासीन)
S important_salts | Important Salts (Common Salt, Baking Soda, Washing Soda, Bleaching Powder, Plaster of Paris) | महत्वपूर्ण लवण (साधारण नमक, बेकिंग सोडा, धावन सोडा, विरंजक चूर्ण, प्लास्टर ऑफ़ पेरिस)
S water_crystallisation | Water of Crystallisation | क्रिस्टलन जल

C metals_nonmetals | Metals and Non-metals | धातु और अधातु | -
T properties | Properties | गुण
S physical_properties | Physical Properties of Metals and Non-metals | धातुओं और अधातुओं के भौतिक गुण
S chemical_properties | Chemical Properties of Metals | धातुओं के रासायनिक गुण
S non_metals | Properties of Non-metals | अधातुओं के गुण
S reactivity_series | Reactivity Series | सक्रियता श्रेणी
T metallurgy | Metallurgy | धातुकर्म
S ores_minerals | Minerals and Ores | खनिज और अयस्क
S concentration | Concentration of Ores | अयस्कों का सांद्रण
S extraction | Extraction (Roasting, Calcination, Reduction) | निष्कर्षण (भर्जन, निस्तापन, अपचयन)
S refining | Refining of Metals | धातुओं का शोधन
T alloys | Alloys | मिश्रधातुएँ
S common_alloys | Common Alloys and Their Composition | सामान्य मिश्रधातुएँ और उनका संघटन
S amalgam | Amalgams | अमलगम
T important_metals | Important Metals and Non-metals | महत्वपूर्ण धातुएँ और अधातुएँ
S iron_aluminium_copper | Iron, Aluminium and Copper | लोहा, एल्युमिनियम और तांबा
S noble_metals | Gold, Silver and Platinum | सोना, चाँदी और प्लेटिनम
S important_non_metals | Hydrogen, Oxygen, Nitrogen, Carbon, Sulphur and Phosphorus | हाइड्रोजन, ऑक्सीजन, नाइट्रोजन, कार्बन, सल्फ़र और फ़ॉस्फ़ोरस

C carbon_compounds | Carbon and Its Compounds | कार्बन और उसके यौगिक | -
T carbon | Carbon | कार्बन
S carbon_bonding | Covalent Bonding in Carbon (Catenation, Tetravalency) | कार्बन में सहसंयोजक बंधन (शृंखलन, चतु:संयोजकता)
S allotropes | Allotropes of Carbon (Diamond, Graphite, Fullerene) | कार्बन के अपररूप (हीरा, ग्रेफ़ाइट, फ़ुलेरीन)
T hydrocarbons | Hydrocarbons | हाइड्रोकार्बन
S saturated_unsaturated | Saturated and Unsaturated Hydrocarbons | संतृप्त और असंतृप्त हाइड्रोकार्बन
S alkanes_alkenes | Alkanes, Alkenes and Alkynes | एल्केन, एल्कीन और एल्काइन
S homologous | Homologous Series | सजातीय श्रेणी
T compounds | Important Carbon Compounds | महत्वपूर्ण कार्बन यौगिक
S ethanol | Ethanol | एथेनॉल
S ethanoic_acid | Ethanoic Acid | एथेनॉइक अम्ल
S soaps_detergents | Soaps and Detergents | साबुन और अपमार्जक
S carbon_oxides | Carbon Monoxide and Carbon Dioxide | कार्बन मोनोऑक्साइड और कार्बन डाइऑक्साइड

C organic_basics | Organic Chemistry Basics | कार्बनिक रसायन की मूल बातें | -
T nomenclature | Nomenclature and Isomerism | नामपद्धति और समावयवता
S functional_groups | Functional Groups | प्रकार्यात्मक समूह
S iupac | IUPAC Nomenclature (basic) | IUPAC नामपद्धति (मूल)
S isomerism | Isomerism (basic) | समावयवता (मूल)
T organic_reactions | Organic Reactions | कार्बनिक अभिक्रियाएँ
S combustion_oxidation | Combustion and Oxidation | दहन और ऑक्सीकरण
S addition_substitution | Addition and Substitution Reactions | योगात्मक और प्रतिस्थापन अभिक्रियाएँ
S esterification | Esterification and Saponification | एस्टरीकरण और साबुनीकरण
T polymers | Polymers | बहुलक
S natural_synthetic | Natural and Synthetic Polymers | प्राकृतिक और संश्लेषित बहुलक
S fibres | Synthetic Fibres (Nylon, Polyester, Rayon) | संश्लेषित रेशे (नायलॉन, पॉलिएस्टर, रेयॉन)
S plastics | Plastics (Thermoplastic, Thermosetting) | प्लास्टिक (थर्मोप्लास्टिक, थर्मोसेटिंग)
S rubber | Natural and Vulcanised Rubber | प्राकृतिक और वल्कनीकृत रबर
T biomolecules | Biomolecules (Chemistry View) | जैव-अणु (रसायन दृष्टिकोण)
S carbohydrates | Carbohydrates | कार्बोहाइड्रेट
S proteins_fats | Proteins, Fats and Oils | प्रोटीन, वसा और तेल

C inorganic | Inorganic Chemistry | अकार्बनिक रसायन | -
T hydrogen | Hydrogen and Water | हाइड्रोजन और जल
S hydrogen_basics | Hydrogen: Preparation, Properties and Uses | हाइड्रोजन: निर्माण, गुण और उपयोग
S water_hardness | Hard and Soft Water | कठोर और मृदु जल
S heavy_water | Heavy Water and Hydrogen Peroxide | भारी जल और हाइड्रोजन पेरॉक्साइड
T s_block | s-Block Elements | s-ब्लॉक तत्व
S alkali_metals | Alkali Metals | क्षार धातुएँ
S alkaline_earth | Alkaline Earth Metals | क्षारीय मृदा धातुएँ
T p_block | p-Block Elements | p-ब्लॉक तत्व
S nitrogen_compounds | Nitrogen and Its Compounds (Ammonia, Nitric Acid) | नाइट्रोजन और उसके यौगिक (अमोनिया, नाइट्रिक अम्ल)
S oxygen_sulphur | Oxygen, Ozone and Sulphur Compounds | ऑक्सीजन, ओज़ोन और सल्फ़र यौगिक
S halogens | Halogens | हैलोजन
S noble_gases | Noble Gases and Their Uses | उत्कृष्ट गैसें और उनके उपयोग
T d_f_block | d- and f-Block Elements (basic) | d- और f-ब्लॉक तत्व (मूल)
S transition | Transition Elements | संक्रमण तत्व
S lanthanides | Lanthanides and Actinides | लैंथेनाइड और ऐक्टिनाइड
T industrial | Industrial Processes | औद्योगिक प्रक्रम
S processes | Haber, Contact and Ostwald Processes | हेबर, संपर्क और ओस्टवाल्ड प्रक्रम

C physical_chemistry | Physical Chemistry | भौतिक रसायन | -
T thermochemistry | Thermochemistry (basic) | ऊष्मा-रसायन (मूल)
S enthalpy | Enthalpy and Heat of Reaction | एन्थैल्पी और अभिक्रिया की ऊष्मा
S hess | Hess's Law | हेस का नियम
T electrochemistry | Electrochemistry | विद्युत रसायन
S electrolysis_basics | Electrolysis | विद्युत-अपघटन
S electroplating | Electroplating and Electrorefining | विद्युत-लेपन और विद्युत-शोधन
S electrochemical_cells | Electrochemical Cells | विद्युत-रासायनिक सेल
S electrolytes | Electrolytes and Non-electrolytes | विद्युत-अपघट्य और अविद्युत-अपघट्य
T kinetics | Chemical Kinetics (basic) | रासायनिक बलगतिकी (मूल)
S rate_order | Rate of Reaction and Order | अभिक्रिया का वेग और कोटि
S activation_energy | Activation Energy | सक्रियण ऊर्जा
T surface | Surface Chemistry | पृष्ठ रसायन
S adsorption | Adsorption | अधिशोषण
S catalysis_types | Homogeneous and Heterogeneous Catalysis | समांगी और विषमांगी उत्प्रेरण

C solutions_mixtures | Solutions and Mixtures | विलयन और मिश्रण | -
T mixtures | Mixtures | मिश्रण
S mixture_types | Homogeneous and Heterogeneous Mixtures | समांगी और विषमांगी मिश्रण
S solutions_colloids | True Solutions, Suspensions and Colloids | वास्तविक विलयन, निलंबन और कोलॉइड
S tyndall | Tyndall Effect | टिंडल प्रभाव
T separation | Separation Techniques | पृथक्करण तकनीकें
S filtration_evaporation | Filtration, Evaporation and Crystallisation | निस्यंदन, वाष्पीकरण और क्रिस्टलीकरण
S distillation | Distillation and Fractional Distillation | आसवन और प्रभाजी आसवन
S chromatography | Chromatography | वर्णलेखन
S centrifugation_sublimation | Centrifugation, Sublimation and Separating Funnel | अपकेंद्रण, ऊर्ध्वपातन और पृथक्कारी कीप
T solutions | Solutions | विलयन
S solute_solvent | Solute, Solvent and Solubility | विलेय, विलायक और विलेयता
S concentration_terms | Concentration (Percentage, Molarity, Molality) | सांद्रता (प्रतिशत, मोलरता, मोललता)
S saturated | Saturated, Unsaturated and Supersaturated Solutions | संतृप्त, असंतृप्त और अतिसंतृप्त विलयन
S colligative | Colligative Properties (basic) | अणुसंख्य गुणधर्म (मूल)

C mole_concept | Mole Concept | मोल अवधारणा | -
T masses | Atomic and Molecular Mass | परमाणु और आण्विक द्रव्यमान
S atomic_mass | Atomic Mass Unit and Atomic Mass | परमाणु द्रव्यमान इकाई और परमाणु द्रव्यमान
S molecular_mass | Molecular Mass and Formula Mass | आण्विक द्रव्यमान और सूत्र द्रव्यमान
T mole | The Mole | मोल
S avogadro_number | Mole and Avogadro's Number | मोल और आवोगाद्रो संख्या
S molar_mass | Molar Mass | मोलर द्रव्यमान
S molar_volume | Molar Volume of Gases at STP | STP पर गैसों का मोलर आयतन
T stoichiometry | Stoichiometry | रससमीकरणमिति
S percentage_composition | Percentage Composition | प्रतिशत संघटन
S empirical_molecular | Empirical and Molecular Formula | मूलानुपाती और आण्विक सूत्र
S equation_calculations | Calculations Based on Equations | समीकरणों पर आधारित गणनाएँ
S limiting_reagent | Limiting Reagent | सीमांत अभिकर्मक

C redox | Oxidation and Reduction | ऑक्सीकरण और अपचयन | -
T concepts | Redox Concepts | रेडॉक्स अवधारणाएँ
S oxidation_reduction | Oxidation and Reduction (Oxygen and Hydrogen View) | ऑक्सीकरण और अपचयन (ऑक्सीजन और हाइड्रोजन दृष्टिकोण)
S electron_transfer | Electron Transfer View | इलेक्ट्रॉन स्थानांतरण दृष्टिकोण
S oxidation_number | Oxidation Number | ऑक्सीकरण संख्या
S agents | Oxidising and Reducing Agents | ऑक्सीकारक और अपचायक
T redox_reactions | Redox Reactions | रेडॉक्स अभिक्रियाएँ
S redox_balancing | Balancing Redox Reactions (basic) | रेडॉक्स अभिक्रियाओं को संतुलित करना (मूल)
S disproportionation | Disproportionation | असमानुपातन
T daily_effects | Effects in Daily Life | दैनिक जीवन में प्रभाव
S corrosion | Corrosion and Its Prevention | संक्षारण और उसकी रोकथाम
S rancidity | Rancidity | विकृतगंधिता
S bleaching | Bleaching and Disinfection | विरंजन और कीटाणुशोधन

C fuels_combustion | Fuels and Combustion | ईंधन और दहन | -
T combustion | Combustion | दहन
S conditions | Conditions for Combustion and Ignition Temperature | दहन की शर्तें और ज्वलन ताप
S combustion_types | Types of Combustion (Rapid, Spontaneous, Explosion) | दहन के प्रकार (तीव्र, स्वतः, विस्फोट)
S combustion_flame | Structure of a Flame | ज्वाला की संरचना
S fire_control | Fire Extinguishers and Fire Control | अग्निशामक और अग्नि नियंत्रण
T fuels | Fuels | ईंधन
S fuel_types | Solid, Liquid and Gaseous Fuels | ठोस, द्रव और गैसीय ईंधन
S calorific_value | Calorific Value and a Good Fuel | ऊष्मीय मान और अच्छा ईंधन
S fossil_fuels | Coal, Petroleum and Natural Gas | कोयला, पेट्रोलियम और प्राकृतिक गैस
S petroleum_refining | Refining of Petroleum | पेट्रोलियम का शोधन
S cng_lpg | CNG, LPG and Biogas | CNG, LPG और बायोगैस
S octane | Octane Number and Knocking | ऑक्टेन संख्या और अपस्फोटन
T fuel_impact | Environmental Impact of Fuels | ईंधनों का पर्यावरणीय प्रभाव
S fuel_pollutants | Pollutants from Burning Fuels | ईंधन जलाने से उत्पन्न प्रदूषक
S cleaner_fuels | Cleaner Fuels and Alternatives | स्वच्छ ईंधन और विकल्प

C everyday_chemistry | Chemistry in Everyday Life | दैनिक जीवन में रसायन | -
T medicines | Chemicals in Medicine | औषधियों में रसायन
S drug_types | Analgesics, Antibiotics, Antiseptics and Antacids | पीड़ाहारी, प्रतिजैविक, पूतिरोधी और प्रतिअम्ल
S tranquilisers | Tranquilisers and Antihistamines | प्रशांतक और प्रतिहिस्टामिन
T food_chemicals | Chemicals in Food | भोजन में रसायन
S preservatives | Food Preservatives | खाद्य परिरक्षक
S sweeteners | Artificial Sweeteners | कृत्रिम मधुरक
S antioxidants_colours | Antioxidants and Food Colours | प्रति-ऑक्सीकारक और खाद्य रंग
T cleansing | Cleansing Agents | शोधक पदार्थ
S cleansing_action | Cleansing Action of Soaps and Detergents | साबुन और अपमार्जक की शोधन क्रिया
T common_substances | Common Chemical Substances | सामान्य रासायनिक पदार्थ
S common_names | Common and Chemical Names | सामान्य और रासायनिक नाम
S gases | Important Gases and Their Uses | महत्वपूर्ण गैसें और उनके उपयोग
S fertilisers | Fertilisers and Pesticides | उर्वरक और कीटनाशक
S cement_glass | Cement, Glass and Paints | सीमेंट, काँच और पेंट

C environmental_chemistry | Environmental Chemistry | पर्यावरणीय रसायन | -
T air | Air Pollution | वायु प्रदूषण
S air_pollutants | Major Air Pollutants and Sources | प्रमुख वायु प्रदूषक और स्रोत
S smog | Smog (Classical and Photochemical) | धुआँ-कोहरा (पारंपरिक और प्रकाश-रासायनिक)
S acid_rain | Acid Rain | अम्ल वर्षा
T global | Global Effects | वैश्विक प्रभाव
S ozone | Ozone Layer Depletion | ओज़ोन परत क्षरण
S greenhouse | Greenhouse Effect and Global Warming | ग्रीनहाउस प्रभाव और भूमंडलीय ऊष्मीकरण
T water_soil | Water and Soil Pollution | जल और मृदा प्रदूषण
S water_pollution | Water Pollutants and BOD | जल प्रदूषक और BOD
S heavy_metals | Heavy Metal Contamination | भारी धातु संदूषण
S soil_pollution | Soil Pollution and Pesticides | मृदा प्रदूषण और कीटनाशक
T green | Green Chemistry | हरित रसायन
S principles | Principles of Green Chemistry | हरित रसायन के सिद्धांत
S waste | Waste Management and Recycling | अपशिष्ट प्रबंधन और पुनर्चक्रण
`;

export const BIOLOGY = `
C introduction | Introduction to Biology | जीव विज्ञान का परिचय | -
T basics | Biology and Its Branches | जीव विज्ञान और उसकी शाखाएँ
S definition_scope | Definition and Scope of Biology | जीव विज्ञान की परिभाषा और क्षेत्र
S branches | Branches of Biology | जीव विज्ञान की शाखाएँ
S biologists | Important Biologists and Discoveries | प्रमुख जीव वैज्ञानिक और खोजें
T living | Characteristics of Living Organisms | सजीवों की विशेषताएँ
S features | Features of Living Things | सजीवों के लक्षण
S organisation_levels | Levels of Organisation | संगठन के स्तर
T biomolecules | Biomolecules | जैव-अणु
S carbs_proteins_fats | Carbohydrates, Proteins and Fats | कार्बोहाइड्रेट, प्रोटीन और वसा
S enzymes | Enzymes | एंज़ाइम
S nucleic_acids | Nucleic Acids (DNA and RNA) | न्यूक्लिक अम्ल (DNA और RNA)

C cell | Cell Structure and Functions | कोशिका संरचना और कार्य | -
T cell_basics | The Cell | कोशिका
S cell_theory | Discovery of the Cell and Cell Theory | कोशिका की खोज और कोशिका सिद्धांत
S prokaryotic_eukaryotic | Prokaryotic and Eukaryotic Cells | प्रोकैरियोटिक और यूकैरियोटिक कोशिकाएँ
S plant_animal_cell | Plant Cell vs Animal Cell | पादप कोशिका बनाम जंतु कोशिका
T organelles | Cell Organelles | कोशिकांग
S membrane_wall | Cell Membrane and Cell Wall | कोशिका झिल्ली और कोशिका भित्ति
S nucleus | Nucleus | केंद्रक
S mitochondria_plastids | Mitochondria and Plastids | माइटोकॉन्ड्रिया और लवक
S er_golgi | Endoplasmic Reticulum and Golgi Apparatus | अंतःप्रद्रव्यी जालिका और गॉल्जी उपकरण
S lysosome_vacuole | Lysosomes, Vacuoles and Ribosomes | लाइसोसोम, रिक्तिका और राइबोसोम
T membrane_transport | Transport across the Membrane | झिल्ली के आर-पार परिवहन
S diffusion_osmosis | Diffusion and Osmosis | विसरण और परासरण
S active_transport | Active Transport, Endocytosis and Exocytosis | सक्रिय परिवहन, अंतःकोशिकता और बहिःकोशिकता

C cell_division | Cell Division | कोशिका विभाजन | -
T cell_cycle | Cell Cycle | कोशिका चक्र
S phases | Phases of the Cell Cycle | कोशिका चक्र की अवस्थाएँ
S chromatin | Chromosomes and Chromatin | गुणसूत्र और क्रोमैटिन
T mitosis | Mitosis | समसूत्री विभाजन
S mitosis_stages | Stages of Mitosis | समसूत्री विभाजन की अवस्थाएँ
S mitosis_significance | Significance of Mitosis | समसूत्री विभाजन का महत्व
T meiosis | Meiosis | अर्धसूत्री विभाजन
S meiosis_stages | Meiosis I and Meiosis II | अर्धसूत्री I और अर्धसूत्री II
S crossing_over | Crossing Over | जीन विनिमय
S meiosis_significance | Significance of Meiosis | अर्धसूत्री विभाजन का महत्व
S mitosis_vs_meiosis | Mitosis vs Meiosis | समसूत्री बनाम अर्धसूत्री विभाजन

C tissues | Tissues | ऊतक | -
T plant_tissues | Plant Tissues | पादप ऊतक
S meristematic | Meristematic Tissue | विभज्योतक ऊतक
S simple_permanent | Simple Permanent Tissues (Parenchyma, Collenchyma, Sclerenchyma) | सरल स्थायी ऊतक (मृदूतक, स्थूलकोण ऊतक, दृढ़ ऊतक)
S complex_permanent | Complex Tissues (Xylem and Phloem) | जटिल ऊतक (जाइलम और फ्लोएम)
T animal_tissues | Animal Tissues | जंतु ऊतक
S epithelial | Epithelial Tissue | उपकला ऊतक
S connective | Connective Tissue (Blood, Bone, Cartilage) | संयोजी ऊतक (रक्त, अस्थि, उपास्थि)
S muscular | Muscular Tissue | पेशी ऊतक
S nervous_tissue | Nervous Tissue | तंत्रिका ऊतक

C classification | Classification of Living Organisms | सजीवों का वर्गीकरण | -
T basis | Basis of Classification | वर्गीकरण का आधार
S need_hierarchy | Need and Hierarchy of Classification | वर्गीकरण की आवश्यकता और पदानुक्रम
S binomial | Binomial Nomenclature | द्विनाम पद्धति
S taxonomists | Contributions of Linnaeus and Whittaker | लिनियस और व्हिटेकर का योगदान
T kingdoms | Five Kingdom Classification | पाँच जगत वर्गीकरण
S monera | Monera | मोनेरा
S protista | Protista | प्रोटिस्टा
S fungi_kingdom | Fungi | कवक
S plantae_animalia | Plantae and Animalia (Overview) | प्लांटी और एनिमेलिया (अवलोकन)
T acellular | Viruses, Viroids and Lichens | विषाणु, वाइरॉइड और लाइकेन
S viruses_viroids | Viruses and Viroids (Classification Status) | विषाणु और वाइरॉइड (वर्गीकरण में स्थान)
S lichens | Lichens | लाइकेन

C plant_kingdom | Plant Kingdom | पादप जगत | -
T plant_groups | Major Plant Groups | प्रमुख पादप समूह
S algae | Algae (Thallophyta) | शैवाल (थैलोफ़ाइटा)
S bryophytes | Bryophytes | ब्रायोफ़ाइट्स
S pteridophytes | Pteridophytes | टेरिडोफ़ाइट्स
S gymnosperms | Gymnosperms | अनावृतबीजी
S angiosperms | Angiosperms (Monocots and Dicots) | आवृतबीजी (एकबीजपत्री और द्विबीजपत्री)
T morphology | Morphology of Flowering Plants | पुष्पी पादपों की आकारिकी
S root_stem | Root and Stem (Modifications) | जड़ और तना (रूपांतरण)
S leaf | Leaf and Venation | पत्ती और शिराविन्यास
S flower_fruit_seed | Flower, Fruit and Seed | पुष्प, फल और बीज
T plant_physiology | Plant Physiology | पादप कार्यिकी
S transport_plants | Transport in Plants (Xylem, Phloem, Transpiration) | पौधों में परिवहन (जाइलम, फ्लोएम, वाष्पोत्सर्जन)
S hormones | Plant Hormones | पादप हॉर्मोन
S tropisms | Plant Movements and Tropisms | पादप गतियाँ और अनुवर्तन
S plant_respiration | Respiration in Plants | पौधों में श्वसन
S mineral_nutrition | Mineral Nutrition | खनिज पोषण

C animal_kingdom | Animal Kingdom | जंतु जगत | -
T basis | Basis of Animal Classification | जंतु वर्गीकरण का आधार
S symmetry_coelom | Symmetry, Germ Layers and Coelom | सममिति, जनन स्तर और देहगुहा
S chordates | Non-chordates and Chordates | अरज्जुकी और रज्जुकी
T non_chordates | Non-chordate Phyla | अरज्जुकी संघ
S porifera_cnidaria | Porifera and Cnidaria | पोरिफ़ेरा और निडेरिया
S worms | Platyhelminthes, Nematoda and Annelida | प्लेटीहेल्मिंथीज़, निमेटोडा और ऐनेलिडा
S arthropoda_mollusca | Arthropoda and Mollusca | आर्थ्रोपोडा और मोलस्का
S echinodermata | Echinodermata | इकाइनोडर्मेटा
T vertebrates | Vertebrates | कशेरुकी
S fishes_amphibians | Fishes and Amphibians | मत्स्य और उभयचर
S reptiles_birds | Reptiles and Birds | सरीसृप और पक्षी
S mammals | Mammals | स्तनधारी

C human_body | Human Body Systems | मानव शरीर तंत्र | -
T organisation | Organisation of the Human Body | मानव शरीर का संगठन
S systems_overview | Organ Systems Overview | अंग तंत्रों का अवलोकन
S body_facts | Important Facts about the Human Body | मानव शरीर से जुड़े महत्वपूर्ण तथ्य
T skeletal | Skeletal System | कंकाल तंत्र
S bones_joints | Bones and Joints | हड्डियाँ और संधियाँ
S skeleton_parts | Axial and Appendicular Skeleton | अक्षीय और उपांगीय कंकाल
S skeletal_disorders | Skeletal Disorders (Arthritis, Osteoporosis) | कंकाल विकार (गठिया, अस्थि-सुषिरता)
T muscular | Muscular System | पेशी तंत्र
S muscles | Types of Muscles | पेशियों के प्रकार
S contraction | Muscle Contraction (basic) | पेशी संकुचन (मूल)
T integumentary | Skin and Integumentary System | त्वचा और अध्यावरणी तंत्र
S skin | Structure and Functions of Skin | त्वचा की संरचना और कार्य

C nutrition_digestion | Nutrition and Digestion | पोषण और पाचन | -
T nutrition_modes | Modes of Nutrition | पोषण की विधियाँ
S autotrophic | Autotrophic Nutrition | स्वपोषी पोषण
S heterotrophic | Heterotrophic Nutrition (Parasitic, Saprophytic, Holozoic) | परपोषी पोषण (परजीवी, मृतजीवी, प्राणिसम)
T photosynthesis | Photosynthesis | प्रकाश-संश्लेषण
S photosynthesis_process | Process of Photosynthesis | प्रकाश-संश्लेषण की प्रक्रिया
S light_dark | Light and Dark Reactions | प्रकाश और अंधकार अभिक्रियाएँ
S factors | Factors Affecting Photosynthesis | प्रकाश-संश्लेषण को प्रभावित करने वाले कारक
T human_digestion | Human Digestive System | मानव पाचन तंत्र
S alimentary_canal | Alimentary Canal | आहारनाल
S glands_enzymes | Digestive Glands and Enzymes | पाचक ग्रंथियाँ और एंज़ाइम
S absorption | Absorption and Assimilation | अवशोषण और स्वांगीकरण
S digestive_disorders | Digestive Disorders | पाचन विकार
T balanced_diet | Nutrients and Balanced Diet | पोषक तत्व और संतुलित आहार
S nutrients | Nutrients and Their Functions | पोषक तत्व और उनके कार्य
S diet_calories | Balanced Diet and Calorie Requirement | संतुलित आहार और कैलोरी आवश्यकता
S malnutrition | Malnutrition (Kwashiorkor, Marasmus) | कुपोषण (क्वाशियोरकॉर, मरास्मस)

C respiration | Respiration | श्वसन | -
T cellular | Cellular Respiration | कोशिकीय श्वसन
S aerobic_anaerobic | Aerobic and Anaerobic Respiration | वायवीय और अवायवीय श्वसन
S glycolysis_krebs | Glycolysis and Krebs Cycle (basic) | ग्लाइकोलिसिस और क्रेब्स चक्र (मूल)
S atp | ATP: Energy Currency | ATP: ऊर्जा मुद्रा
S fermentation_resp | Fermentation | किण्वन
T human_respiratory | Human Respiratory System | मानव श्वसन तंत्र
S respiratory_organs | Respiratory Organs | श्वसन अंग
S breathing | Mechanism of Breathing | श्वासोच्छ्वास की क्रियाविधि
S gas_exchange | Exchange and Transport of Gases | गैसों का विनिमय और परिवहन
S respiratory_disorders | Respiratory Disorders | श्वसन विकार
T other_organisms | Respiration in Other Organisms | अन्य जीवों में श्वसन
S animal_organs | Respiratory Organs in Animals (Gills, Skin, Trachea) | जंतुओं में श्वसन अंग (गिल, त्वचा, श्वासनली)
S breathing_vs_respiration | Breathing vs Respiration | श्वासोच्छ्वास बनाम श्वसन

C circulatory | Circulatory System | परिसंचरण तंत्र | -
T blood | Blood | रक्त
S composition | Composition of Blood (Plasma, RBC, WBC, Platelets) | रक्त का संघटन (प्लाज़्मा, RBC, WBC, प्लेटलेट्स)
S blood_groups | Blood Groups and Transfusion | रक्त समूह और आधान
S clotting | Blood Clotting | रक्त का थक्का बनना
T heart | Heart | हृदय
S heart_structure | Structure of the Heart | हृदय की संरचना
S cardiac_cycle | Cardiac Cycle and Heartbeat | हृदय चक्र और हृदय-स्पंदन
S double_circulation | Double Circulation | दोहरा परिसंचरण
S blood_pressure | Blood Pressure and Pulse | रक्तचाप और नाड़ी
T vessels_lymph | Blood Vessels and Lymphatic System | रक्त वाहिकाएँ और लसीका तंत्र
S vessels | Arteries, Veins and Capillaries | धमनियाँ, शिराएँ और केशिकाएँ
S lymph | Lymph and Lymphatic System | लसीका और लसीका तंत्र
S circulatory_disorders | Circulatory Disorders | परिसंचरण विकार

C excretory | Excretory System | उत्सर्जन तंत्र | -
T human_excretion | Human Excretory System | मानव उत्सर्जन तंत्र
S excretory_organs | Excretory Organs | उत्सर्जी अंग
S kidney_nephron | Kidney and Nephron | वृक्क और नेफ्रॉन
S urine_formation | Urine Formation | मूत्र निर्माण
S osmoregulation | Osmoregulation and ADH | परासरण नियमन और ADH
T kidney_disorders | Kidney Disorders and Treatment | वृक्क विकार और उपचार
S stones_failure | Kidney Stones and Kidney Failure | गुर्दे की पथरी और वृक्क विफलता
S dialysis | Dialysis and Transplant | डायलिसिस और प्रत्यारोपण
T other_excretion | Excretion in Other Organisms | अन्य जीवों में उत्सर्जन
S excretory_products | Ammonia, Urea and Uric Acid Excretion | अमोनिया, यूरिया और यूरिक अम्ल उत्सर्जन
S plant_excretion | Excretion in Plants | पौधों में उत्सर्जन

C nervous | Nervous System | तंत्रिका तंत्र | -
T neuron | Neuron and Nerve Impulse | न्यूरॉन और तंत्रिका आवेग
S neuron_structure | Structure of a Neuron | न्यूरॉन की संरचना
S impulse_synapse | Nerve Impulse and Synapse | तंत्रिका आवेग और सिनैप्स
T cns_pns | Central and Peripheral Nervous System | केंद्रीय और परिधीय तंत्रिका तंत्र
S brain | Brain (Forebrain, Midbrain, Hindbrain) | मस्तिष्क (अग्रमस्तिष्क, मध्यमस्तिष्क, पश्चमस्तिष्क)
S spinal_cord | Spinal Cord | मेरुरज्जु
S pns_ans | Peripheral and Autonomic Nervous System | परिधीय और स्वायत्त तंत्रिका तंत्र
S reflex | Reflex Action and Reflex Arc | प्रतिवर्ती क्रिया और प्रतिवर्ती चाप
T sense_organs | Sense Organs | ज्ञानेंद्रियाँ
S eye | Eye | नेत्र
S ear | Ear | कान
S nose_tongue_skin | Nose, Tongue and Skin | नाक, जीभ और त्वचा
T nervous_disorders | Nervous Disorders | तंत्रिका विकार
S common_disorders | Common Nervous Disorders (Epilepsy, Parkinson's, Alzheimer's) | सामान्य तंत्रिका विकार (मिर्गी, पार्किंसन, अल्ज़ाइमर)

C endocrine | Endocrine System | अंतःस्रावी तंत्र | -
T hormones | Hormones | हॉर्मोन
S hormone_nature | Hormones and Their Nature | हॉर्मोन और उनकी प्रकृति
S feedback | Feedback Control | प्रतिपुष्टि नियंत्रण
T glands | Endocrine Glands | अंतःस्रावी ग्रंथियाँ
S pituitary_hypothalamus | Hypothalamus and Pituitary | हाइपोथैलेमस और पीयूष ग्रंथि
S thyroid_parathyroid | Thyroid and Parathyroid | थायरॉइड और पैराथायरॉइड
S adrenal | Adrenal Gland | अधिवृक्क ग्रंथि
S pancreas | Pancreas (Insulin and Glucagon) | अग्न्याशय (इंसुलिन और ग्लूकागॉन)
S gonads_others | Gonads, Thymus and Pineal Gland | जनन ग्रंथियाँ, थाइमस और पीनियल ग्रंथि
T hormone_disorders | Hormonal Disorders | हॉर्मोन संबंधी विकार
S deficiency_excess | Disorders of Deficiency and Excess (Diabetes, Goitre, Dwarfism) | कमी और अधिकता के विकार (मधुमेह, घेंघा, बौनापन)

C reproduction | Reproduction | जनन | -
T asexual | Asexual Reproduction | अलैंगिक जनन
S asexual_modes | Fission, Budding, Fragmentation and Spores | विखंडन, मुकुलन, खंडन और बीजाणु
S vegetative | Vegetative Propagation | कायिक प्रवर्धन
T plant_sexual | Sexual Reproduction in Plants | पौधों में लैंगिक जनन
S flower_structure | Structure of a Flower | पुष्प की संरचना
S pollination | Pollination | परागण
S double_fertilisation | Fertilisation and Double Fertilisation | निषेचन और द्विनिषेचन
S seeds_fruits | Seeds, Fruits and Germination | बीज, फल और अंकुरण
T human_reproduction | Human Reproduction | मानव जनन
S reproductive_systems | Male and Female Reproductive Systems | नर और मादा जनन तंत्र
S gametogenesis | Gametogenesis and Menstrual Cycle | युग्मकजनन और ऋतुस्राव चक्र
S embryo_development | Fertilisation and Embryo Development | निषेचन और भ्रूण विकास
T reproductive_health | Reproductive Health | जनन स्वास्थ्य
S contraception | Contraception and Family Planning | गर्भनिरोध और परिवार नियोजन
S stds | Sexually Transmitted Diseases | यौन संचारित रोग

C genetics | Genetics and Heredity | आनुवंशिकी और वंशागति | -
T mendelian | Mendelian Genetics | मेंडेलीय आनुवंशिकी
S mendel_laws | Mendel's Laws of Inheritance | मेंडल के वंशागति नियम
S mono_dihybrid | Monohybrid and Dihybrid Cross | एकसंकर और द्विसंकर संकरण
S genetic_terms | Genes, Alleles, Genotype and Phenotype | जीन, युग्मविकल्पी, जीनोटाइप और फ़ीनोटाइप
S incomplete_codominance | Incomplete Dominance and Co-dominance | अपूर्ण प्रभाविता और सह-प्रभाविता
T molecular | Molecular Basis of Inheritance | वंशागति का आणविक आधार
S dna_structure | DNA Structure and Replication | DNA की संरचना और प्रतिकृतियन
S gene_expression | Transcription and Translation (basic) | अनुलेखन और अनुवादन (मूल)
S genetic_code | Genetic Code | आनुवंशिक कूट
T chromosomes | Chromosomes and Sex Determination | गुणसूत्र और लिंग निर्धारण
S chromosomes_genes | Chromosomes and Genes | गुणसूत्र और जीन
S sex_determination | Sex Determination in Humans | मनुष्यों में लिंग निर्धारण
S linkage | Linkage and Sex-linked Inheritance | सहलग्नता और लिंग-सहलग्न वंशागति
T disorders_biotech | Genetic Disorders and Biotechnology | आनुवंशिक विकार और जैव प्रौद्योगिकी
S genetic_disorders | Genetic Disorders (Down Syndrome, Haemophilia, Colour Blindness) | आनुवंशिक विकार (डाउन सिंड्रोम, हीमोफ़ीलिया, वर्णांधता)
S mutation | Mutation | उत्परिवर्तन
S biotechnology | Genetic Engineering and Biotechnology (basic) | आनुवंशिक अभियांत्रिकी और जैव प्रौद्योगिकी (मूल)

C evolution | Evolution | विकास | -
T origin | Origin of Life | जीवन की उत्पत्ति
S origin_theories | Theories of the Origin of Life | जीवन की उत्पत्ति के सिद्धांत
S miller_urey | Miller-Urey Experiment | मिलर-यूरे प्रयोग
T evidence | Evidence of Evolution | विकास के प्रमाण
S homologous_analogous | Homologous and Analogous Organs | समजात और समरूप अंग
S fossils | Fossils | जीवाश्म
S vestigial | Vestigial Organs | अवशेषी अंग
T theories | Theories of Evolution | विकास के सिद्धांत
S lamarck | Lamarckism | लैमार्कवाद
S darwin | Darwinism and Natural Selection | डार्विनवाद और प्राकृतिक वरण
S modern_synthesis | Mutation Theory and Modern Synthesis | उत्परिवर्तन सिद्धांत और आधुनिक संश्लेषण
S speciation | Speciation | जाति-उद्भवन
T human_evolution | Human Evolution | मानव विकास
S human_stages | Stages of Human Evolution | मानव विकास के चरण

C diseases_immunity | Diseases and Immunity | रोग और प्रतिरक्षा | -
T health_disease | Health and Disease | स्वास्थ्य और रोग
S health_definitions | Health, Disease and Their Causes | स्वास्थ्य, रोग और उनके कारण
S disease_types | Communicable and Non-communicable Diseases | संचारी और असंचारी रोग
S disease_transmission | Modes of Disease Transmission | रोग संचरण के तरीके
T pathogen_diseases | Diseases by Pathogen | रोगजनक के अनुसार रोग
S bacterial | Bacterial Diseases | जीवाणु जनित रोग
S viral | Viral Diseases | विषाणु जनित रोग
S protozoan_fungal | Protozoan, Fungal and Worm Diseases | प्रोटोज़ोआ, कवक और कृमि जनित रोग
S vectors | Vectors and Vector-borne Diseases | रोगवाहक और रोगवाहक जनित रोग
T lifestyle | Non-communicable and Lifestyle Diseases | असंचारी और जीवनशैली रोग
S lifestyle_diseases | Diabetes, Hypertension, Heart Disease and Cancer | मधुमेह, उच्च रक्तचाप, हृदय रोग और कैंसर
S drugs_abuse | Drugs, Alcohol and Tobacco Abuse | मादक पदार्थ, शराब और तंबाकू का दुरुपयोग
T immunity | Immunity | प्रतिरक्षा
S immunity_types | Innate and Acquired Immunity | सहज और उपार्जित प्रतिरक्षा
S active_passive | Active and Passive Immunity | सक्रिय और निष्क्रिय प्रतिरक्षा
S antigen_antibody | Antigens and Antibodies | प्रतिजन और प्रतिरक्षी
S vaccines | Vaccines and Immunisation | टीके और टीकाकरण
S immune_disorders | Allergies, Autoimmunity and AIDS | एलर्जी, स्व-प्रतिरक्षा और AIDS

C vitamins_minerals | Vitamins and Minerals | विटामिन और खनिज | -
T vitamins | Vitamins | विटामिन
S fat_water_soluble | Fat-soluble and Water-soluble Vitamins | वसा-विलेय और जल-विलेय विटामिन
S vitamin_sources | Sources and Functions of Vitamins | विटामिनों के स्रोत और कार्य
S vitamin_deficiency | Vitamin Deficiency Diseases | विटामिन की कमी से होने वाले रोग
S chemical_names | Chemical Names of Vitamins | विटामिनों के रासायनिक नाम
T minerals | Minerals | खनिज
S macro_micro | Macro and Micro Minerals | मुख्य और सूक्ष्म खनिज
S mineral_sources | Sources and Functions of Minerals | खनिजों के स्रोत और कार्य
S mineral_deficiency | Mineral Deficiency Disorders (Anaemia, Goitre) | खनिज की कमी से होने वाले विकार (रक्ताल्पता, घेंघा)

C microorganisms | Microorganisms | सूक्ष्मजीव | -
T microbe_types | Types of Microorganisms | सूक्ष्मजीवों के प्रकार
S bacteria | Bacteria | जीवाणु
S viruses | Viruses | विषाणु
S fungi | Fungi | कवक
S protozoa_algae | Protozoa and Algae | प्रोटोज़ोआ और शैवाल
T useful | Useful Microorganisms | उपयोगी सूक्ष्मजीव
S fermentation | Fermentation and the Food Industry | किण्वन और खाद्य उद्योग
S antibiotics | Antibiotics and Vaccines | प्रतिजैविक और टीके
S nitrogen_fixation | Nitrogen Fixation and Soil Fertility | नाइट्रोजन स्थिरीकरण और मृदा उर्वरता
S sewage_biogas | Sewage Treatment and Biogas | सीवेज उपचार और बायोगैस
T harmful | Harmful Microorganisms | हानिकारक सूक्ष्मजीव
S pathogens | Pathogens of Humans, Animals and Plants | मनुष्यों, जंतुओं और पौधों के रोगजनक
S food_preservation | Food Spoilage and Preservation | भोजन का खराब होना और परिरक्षण

C ecology | Ecology and Environment | पारिस्थितिकी और पर्यावरण | -
T ecosystem | Ecosystem | पारितंत्र
S components | Biotic and Abiotic Components | जैविक और अजैविक घटक
S food_chain_web | Food Chains and Food Webs | आहार शृंखला और आहार जाल
S trophic_pyramids | Trophic Levels and Ecological Pyramids | पोषी स्तर और पारिस्थितिक पिरामिड
S energy_flow | Energy Flow (10% Law) | ऊर्जा प्रवाह (10% नियम)
T biogeochemical | Biogeochemical Cycles | जैव-भू-रासायनिक चक्र
S carbon_nitrogen | Carbon and Nitrogen Cycles | कार्बन और नाइट्रोजन चक्र
S water_oxygen | Water and Oxygen Cycles | जल और ऑक्सीजन चक्र
T interactions | Population and Interactions | समष्टि और अंतःक्रियाएँ
S population_community | Population and Community | समष्टि और समुदाय
S relationships | Symbiosis, Parasitism, Predation and Competition | सहजीविता, परजीविता, परभक्षण और प्रतिस्पर्धा
S adaptations | Adaptations | अनुकूलन
T environment | Environmental Issues | पर्यावरणीय समस्याएँ
S pollution_types | Air, Water, Soil and Noise Pollution | वायु, जल, मृदा और ध्वनि प्रदूषण
S biomagnification | Biomagnification | जैव-आवर्धन
S natural_resources | Natural Resources and Their Management | प्राकृतिक संसाधन और उनका प्रबंधन
S climate_change | Climate Change | जलवायु परिवर्तन

C biodiversity | Biodiversity | जैव विविधता | -
T basics | Biodiversity Basics | जैव विविधता की मूल बातें
S biodiversity_levels | Genetic, Species and Ecosystem Diversity | आनुवंशिक, जातीय और पारितंत्र विविधता
S importance | Importance of Biodiversity | जैव विविधता का महत्व
S hotspots | Biodiversity Hotspots and Megadiverse Countries | जैव विविधता हॉटस्पॉट और महाविविधता वाले देश
T threats | Threats to Biodiversity | जैव विविधता के खतरे
S loss_causes | Causes of Biodiversity Loss | जैव विविधता ह्रास के कारण
S iucn | IUCN Red List and Endangered Species | IUCN रेड लिस्ट और संकटग्रस्त प्रजातियाँ
T conservation | Conservation | संरक्षण
S in_situ | In-situ Conservation (National Parks, Sanctuaries, Biosphere Reserves) | स्व-स्थाने संरक्षण (राष्ट्रीय उद्यान, अभयारण्य, जैवमंडल आरक्षित क्षेत्र)
S ex_situ | Ex-situ Conservation (Zoos, Seed Banks) | बाह्य-स्थाने संरक्षण (चिड़ियाघर, बीज बैंक)
S conservation_projects | Conservation Projects and Laws | संरक्षण परियोजनाएँ और कानून
`;

// Old gs.* node → new ph/ch/bi node. Keys are relative to "gs.", values are new ids.
// Concepts not listed resolve automatically: same slug inside the parent's target
// sub-tree → exact; otherwise they inherit the parent's target (partial).
export const GS_MAP = {
  // ── Physics ──
  physics: 'ph',
  'physics.units': 'ph.units_measurements',
  'physics.units.si_units': 'ph.units_measurements.unit_systems',
  'physics.units.si_units.physical_quantities': 'ph.units_measurements.physical_quantities.definition_types',
  'physics.units.si_units.fundamental_derived': 'ph.units_measurements.physical_quantities.fundamental_derived',
  'physics.units.dimensions': 'ph.dimensions_errors.dimensions',
  'physics.units.instruments': 'ph.units_measurements.instruments',
  'physics.units.errors': 'ph.dimensions_errors.errors',
  'physics.units.errors.significant_figures': 'ph.dimensions_errors.significant_figures',
  'physics.units.mass_density': 'ph.units_measurements.mass_density',
  'physics.vectors': 'ph.scalars_vectors',
  'physics.vectors.scalar_vector': 'ph.scalars_vectors',
  'physics.motion': 'ph.motion',
  'physics.motion.distance_speed': 'ph.motion.description',
  'physics.motion.acceleration': 'ph.motion.acceleration',
  'physics.motion.projectile': 'ph.motion.projectile',
  'physics.motion.circular_motion': 'ph.motion.circular',
  'physics.force': 'ph.laws_of_motion',
  'physics.force.newton_laws': 'ph.laws_of_motion.newton_laws',
  'physics.force.momentum': 'ph.laws_of_motion.momentum',
  'physics.force.friction': 'ph.laws_of_motion.friction',
  'physics.force.torque': 'ph.laws_of_motion.rotation',
  'physics.gravitation': 'ph.gravitation',
  'physics.gravitation.universal_law': 'ph.gravitation',
  'physics.gravitation.free_fall': 'ph.gravitation.free_fall',
  'physics.gravitation.satellites': 'ph.gravitation.satellites',
  'physics.work_energy': 'ph.work_energy_power',
  'physics.work_energy.work': 'ph.work_energy_power.work',
  'physics.work_energy.kinetic_potential': 'ph.work_energy_power.energy',
  'physics.work_energy.power': 'ph.work_energy_power.power',
  'physics.machines': 'ph.simple_machines',
  'physics.machines.levers': 'ph.simple_machines',
  'physics.machines.levers.pulley_inclined': 'ph.simple_machines.other_machines',
  'physics.matter_properties': 'ph.properties_matter',
  'physics.matter_properties.elasticity': 'ph.properties_matter.elasticity',
  'physics.matter_properties.surface_tension': 'ph.properties_matter.surface_tension',
  'physics.matter_properties.viscosity': 'ph.properties_matter.viscosity',
  'physics.matter_properties.viscosity.bernoulli': 'ph.pressure_fluids.fluid_dynamics.bernoulli',
  'physics.pressure': 'ph.pressure_fluids',
  'physics.pressure.pressure_buoyancy': 'ph.pressure_fluids',
  'physics.pressure.pressure_buoyancy.buoyancy': 'ph.pressure_fluids.buoyancy.buoyant_force',
  'physics.sound': 'ph.waves_sound',
  'physics.sound.waves': 'ph.waves_sound',
  'physics.sound.hearing': 'ph.waves_sound.hearing_ultrasound',
  'physics.sound.hearing.sound_characteristics': 'ph.waves_sound.sound.sound_characteristics',
  'physics.heat': 'ph.heat_thermodynamics',
  'physics.heat.temperature_scales': 'ph.heat_thermodynamics.temperature',
  'physics.heat.heat_transfer': 'ph.heat_thermodynamics',
  'physics.heat.heat_transfer.conduction_convection_radiation': 'ph.heat_thermodynamics.heat_transfer',
  'physics.heat.thermodynamics': 'ph.heat_thermodynamics.thermodynamics',
  'physics.light': 'ph.light_optics',
  'physics.light.reflection': 'ph.light_optics.reflection',
  'physics.light.refraction': 'ph.light_optics',
  'physics.light.refraction.lenses': 'ph.light_optics.lenses.lens_types',
  'physics.light.eye': 'ph.human_eye',
  'physics.light.eye.optical_instruments': 'ph.light_optics.optical_instruments',
  'physics.light.dispersion': 'ph.light_optics.dispersion_scattering',
  'physics.electricity': 'ph.electricity',
  'physics.electricity.electrostatics': 'ph.electricity.electrostatics',
  'physics.electricity.ohm_law': 'ph.electricity.current_circuits',
  'physics.electricity.resistance': 'ph.electricity.combinations',
  'physics.electricity.electric_power': 'ph.electricity',
  'physics.magnetism': 'ph.magnetism',
  'physics.magnetism.magnetic_field': 'ph.magnetism',
  'physics.magnetism.motor_generator': 'ph.electromagnetic_induction',
  'physics.magnetism.motor_generator.force_on_conductor': 'ph.magnetism.force_current.force_on_conductor',
  'physics.magnetism.motor_generator.electric_motor': 'ph.magnetism.force_current.electric_motor',
  'physics.magnetism.motor_generator.generator_transformer': 'ph.electromagnetic_induction.devices',
  'physics.modern': 'ph.modern_physics',
  'physics.modern.radioactivity': 'ph.nuclear_physics',
  'physics.modern.photoelectric': 'ph.modern_physics.photoelectric',
  'physics.modern.photoelectric.em_spectrum': 'ph.light_optics.nature_light.em_spectrum',
  'physics.modern.semiconductors': 'ph.semiconductors',
  'physics.energy_sources': 'ph.energy_sources',
  'physics.energy_sources.renewable': 'ph.energy_sources',
  'physics.energy_sources.renewable.nuclear_energy': 'ph.energy_sources.nuclear_energy',
  // ── Chemistry ──
  chemistry: 'ch',
  'chemistry.matter': 'ch.matter_classification',
  'chemistry.matter.states': 'ch.matter_classification.states',
  'chemistry.matter.states.gas_laws': 'ch.matter_classification.gas_laws',
  'chemistry.matter.mixtures': 'ch.solutions_mixtures',
  'chemistry.matter.mixtures.elements': 'ch.matter_classification.classification.elements',
  'chemistry.matter.mixtures.compounds': 'ch.matter_classification.classification.compounds',
  'chemistry.matter.mole_concept': 'ch.mole_concept',
  'chemistry.matter.mole_concept.laws_combination': 'ch.basic_concepts.laws_combination',
  'chemistry.matter.mole_concept.atomic_molecular_mass': 'ch.mole_concept.masses',
  'chemistry.matter.mole_concept.mole': 'ch.mole_concept.mole',
  'chemistry.atom': 'ch.atomic_structure',
  'chemistry.atom.models': 'ch.atomic_structure.models',
  'chemistry.atom.models.subatomic': 'ch.atomic_structure.subatomic',
  'chemistry.atom.models.thomson_rutherford': 'ch.atomic_structure.models',
  'chemistry.atom.electron_configuration': 'ch.atomic_structure.electron_configuration',
  'chemistry.atom.isotopes': 'ch.atomic_structure',
  'chemistry.periodic': 'ch.periodic_table',
  'chemistry.periodic.early_classification': 'ch.periodic_table.early',
  'chemistry.periodic.periodic_table': 'ch.periodic_table',
  'chemistry.periodic.periodic_table.periodic_trends': 'ch.periodic_table.trends',
  'chemistry.bonding': 'ch.chemical_bonding',
  'chemistry.bonding.ionic_covalent': 'ch.chemical_bonding',
  'chemistry.bonding.ionic_covalent.other_bonds': 'ch.chemical_bonding.bond_types',
  'chemistry.reactions': 'ch.chemical_reactions',
  'chemistry.reactions.reaction_types': 'ch.chemical_reactions',
  'chemistry.reactions.reaction_types.combination_decomposition': 'ch.chemical_reactions.types',
  'chemistry.reactions.reaction_types.rate_catalyst': 'ch.chemical_reactions.rate_equilibrium',
  'chemistry.reactions.redox': 'ch.redox',
  'chemistry.reactions.electrolysis': 'ch.physical_chemistry.electrochemistry',
  'chemistry.acids': 'ch.acids_bases_salts',
  'chemistry.acids.acid_base': 'ch.acids_bases_salts',
  'chemistry.acids.ph': 'ch.acids_bases_salts.ph',
  'chemistry.acids.salts': 'ch.acids_bases_salts.salts',
  'chemistry.metals': 'ch.metals_nonmetals',
  'chemistry.metals.reactivity': 'ch.metals_nonmetals.properties',
  'chemistry.metals.metallurgy': 'ch.metals_nonmetals',
  'chemistry.metals.metallurgy.alloys': 'ch.metals_nonmetals.alloys',
  'chemistry.metals.metallurgy.important_metals': 'ch.metals_nonmetals.important_metals',
  'chemistry.carbon': 'ch.carbon_compounds',
  'chemistry.carbon.hydrocarbons': 'ch.carbon_compounds',
  'chemistry.carbon.hydrocarbons.homologous_nomenclature': 'ch.carbon_compounds.hydrocarbons.homologous',
  'chemistry.carbon.functional_groups': 'ch.carbon_compounds.compounds',
  'chemistry.carbon.functional_groups.groups': 'ch.organic_basics.nomenclature.functional_groups',
  'chemistry.carbon.polymers': 'ch.organic_basics.polymers',
  'chemistry.everyday': 'ch.everyday_chemistry',
  'chemistry.everyday.fuels': 'ch.fuels_combustion',
  'chemistry.everyday.common_compounds': 'ch.everyday_chemistry.common_substances',
  'chemistry.everyday.common_compounds.water_hardness': 'ch.inorganic.hydrogen.water_hardness',
  'chemistry.everyday.daily_chemicals': 'ch.everyday_chemistry',
  'chemistry.everyday.daily_chemicals.medicines': 'ch.everyday_chemistry.medicines',
  'chemistry.everyday.daily_chemicals.food_chemicals': 'ch.everyday_chemistry.food_chemicals',
  'chemistry.everyday.green_chemistry': 'ch.environmental_chemistry',
  'chemistry.everyday.green_chemistry.ozone_greenhouse': 'ch.environmental_chemistry.global',
  // ── Biology ──
  biology: 'bi',
  'biology.cell': 'bi.cell',
  'biology.cell.structure': 'bi.cell',
  'biology.cell.structure.organelles': 'bi.cell.organelles',
  'biology.cell.structure.membrane_transport': 'bi.cell.membrane_transport',
  'biology.cell.division': 'bi.cell_division',
  'biology.cell.biomolecules': 'bi.introduction.biomolecules',
  'biology.tissues': 'bi.tissues',
  'biology.tissues.plant_animal_tissues': 'bi.tissues',
  'biology.diversity': 'bi.classification',
  'biology.diversity.kingdoms': 'bi.classification',
  'biology.diversity.kingdoms.five_kingdom': 'bi.classification.kingdoms',
  'biology.diversity.kingdoms.plant_kingdom': 'bi.plant_kingdom',
  'biology.diversity.kingdoms.animal_kingdom': 'bi.animal_kingdom',
  'biology.microorganisms': 'bi.microorganisms',
  'biology.microorganisms.microbe_types': 'bi.microorganisms.microbe_types',
  'biology.microorganisms.microbe_types.fungi_protozoa_algae': 'bi.microorganisms.microbe_types',
  'biology.microorganisms.useful_harmful': 'bi.microorganisms',
  'biology.nutrition': 'bi.nutrition_digestion',
  'biology.nutrition.photosynthesis': 'bi.nutrition_digestion.photosynthesis',
  'biology.nutrition.photosynthesis.nutrition_modes': 'bi.nutrition_digestion.nutrition_modes',
  'biology.nutrition.human_nutrition': 'bi.nutrition_digestion.balanced_diet',
  'biology.nutrition.human_nutrition.vitamins': 'bi.vitamins_minerals.vitamins',
  'biology.nutrition.human_nutrition.minerals': 'bi.vitamins_minerals.minerals',
  'biology.physiology': 'bi.human_body',
  'biology.physiology.digestive': 'bi.nutrition_digestion.human_digestion',
  'biology.physiology.respiratory': 'bi.respiration',
  'biology.physiology.circulatory': 'bi.circulatory',
  'biology.physiology.circulatory.heart': 'bi.circulatory.heart',
  'biology.physiology.circulatory.blood': 'bi.circulatory.blood',
  'biology.physiology.excretory': 'bi.excretory',
  'biology.physiology.nervous': 'bi.nervous',
  'biology.physiology.nervous.neuron': 'bi.nervous.neuron',
  'biology.physiology.nervous.brain_spinal': 'bi.nervous.cns_pns',
  'biology.physiology.endocrine': 'bi.endocrine',
  'biology.physiology.endocrine.glands': 'bi.endocrine.glands',
  'biology.physiology.skeletal': 'bi.human_body',
  'biology.physiology.skeletal.muscles': 'bi.human_body.muscular.muscles',
  'biology.reproduction': 'bi.reproduction',
  'biology.reproduction.plant_reproduction': 'bi.reproduction',
  'biology.reproduction.plant_reproduction.flower_pollination': 'bi.reproduction.plant_sexual',
  'biology.reproduction.human_reproduction': 'bi.reproduction',
  'biology.heredity': 'bi.genetics',
  'biology.heredity.mendel': 'bi.genetics',
  'biology.heredity.evolution': 'bi.evolution',
  'biology.heredity.evolution.origin_life': 'bi.evolution.origin',
  'biology.heredity.evolution.evolution_evidence': 'bi.evolution.evidence',
  'biology.heredity.evolution.darwin_lamarck': 'bi.evolution.theories',
  'biology.health': 'bi.diseases_immunity',
  'biology.health.diseases': 'bi.diseases_immunity',
  'biology.health.immunity': 'bi.diseases_immunity',
  'biology.plant_physiology': 'bi.plant_kingdom.plant_physiology',
  'biology.plant_physiology.plant_hormones': 'bi.plant_kingdom.plant_physiology',
  'biology.ecology': 'bi.ecology',
  'biology.ecology.ecosystems': 'bi.ecology',
  'biology.ecology.pollution': 'bi.ecology.environment',
  'biology.ecology.biodiversity': 'bi.biodiversity',
  'biology.ecology.biodiversity.conservation': 'bi.biodiversity.conservation',
  'biology.ecology.biodiversity.climate_change': 'bi.ecology.environment.climate_change',
};

/** Old nodes deliberately NOT moved (Technician Gr3 non-science content; stays in gs). */
export const GS_RETAINED = ['physics.safety'];

/** General Awareness science chapter (NTPC / SSC): unchanged; "see also" links only. */
export const GS_CROSS_LINKS = {
  'ga.general_science.physics': ['ph'],
  'ga.general_science.chemistry': ['ch'],
  'ga.general_science.biology': ['bi'],
};

/**
 * Exam mapping proposal. Chapters keep the CURRENT status/sources of the old
 * gs chapter (unverified, coaching sources). Beyond-10th-level chapters are
 * 'supplementary' (useful extra learning, NOT claimed as exam syllabus).
 */
export const SCIENCE_ADVANCED = {
  ph: ['nuclear_physics', 'semiconductors'],
  ch: ['organic_basics', 'inorganic', 'physical_chemistry'],
  bi: [],
};

const chaptersOf = (text) => [...text.matchAll(/^C ([a-z0-9_]+) \|/gm)].map((m) => m[1]);
/** Chapter slugs in order, per subject prefix (exam mappings). */
export const SCIENCE_CHAPTERS = { ph: chaptersOf(PHYSICS), ch: chaptersOf(CHEMISTRY), bi: chaptersOf(BIOLOGY) };
