/**
 * Stage 4 (2026-12-03): subtopics for the 124 official SSC JE topics
 * (Civil 54, Electrical 29, Mechanical 41). The official headings and their ids
 * are unchanged (sscJe.js, verbatim, 'official'); every subtopic here is
 * flagged `added` → 'supplementary'. Mapped to SSC JE only (never RRB JE).
 * Each subtopic is mostly one of the items the official heading itself lists.
 *
 * Format per topic: 'chapter.topic': 'English | Hindi; English | Hindi; …'
 */

const slug = (en) =>
  en
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
    .replace(/_+$/, '');

/** 'a | b; c | d' → subtopic lines with unique slugs. */
function subs(spec) {
  const used = new Set();
  return spec
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [en, hi] = p.split('|').map((x) => x.trim());
      if (!en || !hi) throw new Error(`SSC JE addition needs "English | Hindi": ${p}`);
      let s = slug(en);
      for (let i = 2; used.has(s); i++) s = `${slug(en)}_${i}`;
      used.add(s);
      return `S ${s} | ${en} | ${hi}`;
    })
    .join('\n');
}
const build = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, subs(v)]));

export const JE_CIVIL_ADDITIONS = build({
  'engineering_mechanics.forces_equilibrium': 'Coplanar Concurrent Forces | समतलीय संगामी बल; Resultant and Moments | परिणामी और आघूर्ण; Free-body Diagrams | मुक्त-पिंड आरेख; Equations of Equilibrium | संतुलन के समीकरण',
  'engineering_mechanics.internal_forces': 'Axial Force, Shear and Moment | अक्षीय बल, अपरूपण और आघूर्ण; Method of Sections | खंड विधि',
  'engineering_mechanics.friction': 'Laws of Friction | घर्षण के नियम; Angle of Friction and Repose | घर्षण कोण और विश्राम कोण; Ladder and Wedge Friction | सीढ़ी और फान घर्षण',
  'engineering_mechanics.centre_mass_moi': 'Centroid and Centre of Mass | केंद्रक और द्रव्यमान केंद्र; Moment of Inertia of Areas | क्षेत्रफलों का जड़त्व आघूर्ण; Parallel and Perpendicular Axis Theorems | समांतर और लंब अक्ष प्रमेय',
  'solid_mechanics.bm_sf': 'Shear Force and Bending Moment Diagrams | अपरूपण बल और बंकन आघूर्ण आरेख; Cantilever and Simply Supported Beams | प्रास और शुद्धालंबित धरन; Point of Contraflexure | प्रतिनमन बिंदु',
  'solid_mechanics.stress_strain': "Hooke's Law and Elastic Constants | हुक का नियम और प्रत्यास्थ नियतांक; Thermal Stresses | ऊष्मीय प्रतिबल; Strain Energy | विकृति ऊर्जा; Principal Stresses | मुख्य प्रतिबल",
  'solid_mechanics.bending_torsion': 'Theory of Simple Bending | सरल बंकन का सिद्धांत; Shear Stress Distribution | अपरूपण प्रतिबल वितरण; Torsion of Circular Shafts | वृत्ताकार शाफ़्ट का ऐंठन',
  'solid_mechanics.columns': "Euler's Buckling Theory | ऑयलर का बकलन सिद्धांत; Effective Length and Slenderness | प्रभावी लंबाई और पतलापन; Combined Direct and Bending Stress | संयुक्त प्रत्यक्ष और बंकन प्रतिबल",
  'structural_analysis.determinacy': 'Static and Kinematic Indeterminacy | स्थैतिक और गतिक अनिर्धार्यता; Principle of Superposition | अध्यारोपण का सिद्धांत',
  'structural_analysis.trusses_arches': 'Analysis of Trusses | कैंची का विश्लेषण; Three-hinged Arches | त्रि-कब्जा मेहराब; Cables | केबल; Frames | ढाँचे',
  'structural_analysis.slope_moment': 'Slope Deflection Method | ढलान विक्षेप विधि; Moment Distribution Method | आघूर्ण वितरण विधि; Deflection of Beams | धरनों का विक्षेप',
  'structural_analysis.influence_lines': 'Influence Lines for Reactions | प्रतिक्रियाओं के लिए प्रभाव रेखाएँ; Influence Lines for Shear and Moment | अपरूपण और आघूर्ण के लिए प्रभाव रेखाएँ; Rolling Loads | चल भार',
  'materials_management.materials': 'Bricks and Stones | ईंट और पत्थर; Timber | लकड़ी; Cement and Aggregates | सीमेंट और समुच्चय; Steel | इस्पात; Plastics, Polymers and Glass | प्लास्टिक, बहुलक और काँच',
  'materials_management.concrete': 'Properties of Fresh and Hardened Concrete | ताज़ा और कठोर कंक्रीट के गुण; Concrete Mix Design | कंक्रीट मिश्रण डिज़ाइन; Testing of Concrete | कंक्रीट का परीक्षण; Admixtures | मिश्रक',
  'materials_management.management': 'Construction Project Planning | निर्माण परियोजना योजना; PERT | PERT; CPM and Network Analysis | CPM और नेटवर्क विश्लेषण; Construction Equipment | निर्माण उपकरण',
  'estimating.estimates': 'Types of Estimates | प्राक्कलन के प्रकार; Detailed Estimates of Buildings | भवनों का विस्तृत प्राक्कलन; Earthwork and Road Estimates | मिट्टी कार्य और सड़क प्राक्कलन; Specifications | विनिर्देश',
  'estimating.rate_valuation': 'Rate Analysis | दर विश्लेषण; Valuation Methods | मूल्यांकन विधियाँ; Depreciation and Sinking Fund | मूल्यह्रास और निक्षेप निधि',
  'concrete_structures.design_concepts': 'Working Stress Method | कार्यकारी प्रतिबल विधि; Limit State Method | सीमा अवस्था विधि; IS 456 Provisions | IS 456 प्रावधान',
  'concrete_structures.members': 'Singly and Doubly Reinforced Beams | एकल और द्वि-प्रबलित धरन; One-way and Two-way Slabs | एक-दिशीय और द्वि-दिशीय स्लैब; Axially Loaded Columns | अक्षीय भारित स्तंभ',
  'concrete_structures.foundations': 'Isolated and Combined Footings | पृथक और संयुक्त नींव; Retaining Walls | प्रतिधारक दीवारें; Pile Foundations | पाइल नींव',
  'concrete_structures.bond': 'Bond Stress | बंध प्रतिबल; Development Length | विकास लंबाई; Lap Splices and Anchorage | लैप जोड़ और लंगर',
  'steel_structures.steel_design_concepts': 'Working Stress Design | कार्यकारी प्रतिबल डिज़ाइन; Limit State Design (IS 800) | सीमा अवस्था डिज़ाइन (IS 800); Rolled Steel Sections | रोल्ड इस्पात खंड',
  'steel_structures.connections': 'Bolted Connections | बोल्ट युक्त जोड़; Welded Connections | वेल्डेड जोड़; Efficiency of Joints | जोड़ों की दक्षता',
  'steel_structures.steel_members': 'Tension Members | तनाव सदस्य; Compression Members | संपीड़न सदस्य; Laterally Supported Beams | पार्श्व समर्थित धरन; Column Bases | स्तंभ आधार',
  'steel_structures.plastic_analysis': 'Plastic Hinge and Shape Factor | प्लास्टिक कब्जा और आकार गुणांक; Collapse Mechanisms | पतन तंत्र',
  'surveying.principles_errors': 'Principles of Surveying | सर्वेक्षण के सिद्धांत; Errors and their Adjustment | त्रुटियाँ और उनका समायोजन; Maps and Scales | मानचित्र और पैमाने',
  'surveying.chain_compass': 'Chain Surveying | जरीब सर्वेक्षण; Compass Surveying and Bearings | कम्पास सर्वेक्षण और दिक्मान; Local Attraction | स्थानीय आकर्षण; Plane Table Surveying | समतल पटल सर्वेक्षण',
  'surveying.levelling': 'Levelling Instruments | तलेक्षण यंत्र; Reduction of Levels | तलों का परिकलन; Contouring | समोच्च रेखण; Trigonometric Levelling | त्रिकोणमितीय तलेक्षण',
  'surveying.traverse': 'Traverse Computation | माला-रेखन परिकलन; Triangulation | त्रिभुजन',
  'surveying.instruments': 'Theodolite | थियोडोलाइट; Tacheometry | टैकियोमिति; Total Station and GPS | टोटल स्टेशन और GPS',
  'soil_mechanics.phase_index': 'Three-phase Relationships | त्रिकलीय संबंध; Index Properties | सूचकांक गुण; Atterberg Limits | एटरबर्ग सीमाएँ',
  'soil_mechanics.classification': 'Indian Standard Soil Classification | भारतीय मानक मृदा वर्गीकरण; Unified Soil Classification | एकीकृत मृदा वर्गीकरण',
  'soil_mechanics.permeability': "Darcy's Law and Permeability Tests | डार्सी का नियम और पारगम्यता परीक्षण; Seepage and Flow Nets | रिसाव और प्रवाह जाल; Piping and Capillarity | पाइपिंग और केशिकत्व",
  'soil_mechanics.effective_stress': 'Effective Stress Principle | प्रभावी प्रतिबल सिद्धांत; Quicksand Condition | चलरेत स्थिति',
  'soil_mechanics.compaction_consolidation': 'Proctor Compaction | प्रॉक्टर संघनन; One-dimensional Consolidation | एक-आयामी समेकन; Settlement | निषदन',
  'soil_mechanics.shear_strength': "Mohr–Coulomb Theory | मोहर–कूलॉम सिद्धांत; Shear Tests | अपरूपण परीक्षण; Earth Pressure and Bearing Capacity | मृदा दाब और धारण क्षमता",
  'fluid_hydraulics.fluid_properties': "Properties of Fluids | तरलों के गुण; Pressure and Manometers | दाब और मैनोमीटर; Hydrostatic Forces and Buoyancy | द्रवस्थैतिक बल और उत्प्लावकता",
  'fluid_hydraulics.equations': "Continuity Equation | सांतत्य समीकरण; Bernoulli's Equation | बर्नूली समीकरण; Momentum Equation | संवेग समीकरण",
  'fluid_hydraulics.pipe_flow': 'Laminar Flow | स्तरीय प्रवाह; Turbulent Flow and Friction Losses | विक्षुब्ध प्रवाह और घर्षण हानियाँ; Pipes in Series and Parallel | श्रेणी और समांतर पाइप',
  'fluid_hydraulics.lift_drag': 'Drag on Immersed Bodies | डूबे पिंडों पर कर्षण; Lift | उत्थापक बल; Boundary Layer | सीमा परत',
  'fluid_hydraulics.flow_measurement': 'Venturimeter and Orificemeter | वेंचुरीमीटर और ओरिफ़िसमीटर; Notches and Weirs | नॉच और वियर; Pitot Tube | पिटो नली',
  'fluid_hydraulics.channel_hydraulics': 'Specific Energy and Critical Flow | विशिष्ट ऊर्जा और क्रांतिक प्रवाह; Hydraulic Jump | द्रवचालित उछाल; Uniform Flow (Manning, Chezy) | एकसमान प्रवाह (मैनिंग, शेज़ी)',
  'hydrology_irrigation.hydrologic_cycle': 'Precipitation Measurement | वर्षण मापन; Evaporation and Infiltration | वाष्पन और अंतःस्यंदन; Runoff and Watershed | अपवाह और जलग्रहण',
  'hydrology_irrigation.hydrographs': 'Unit Hydrograph | इकाई जलालेख; Flood Estimation | बाढ़ आकलन; Flood Routing and Reservoir Capacity | बाढ़ अनुशीलन और जलाशय क्षमता',
  'hydrology_irrigation.groundwater': "Aquifers | जलभृत; Well Hydraulics | कुआँ द्रवचालिकी; Darcy's Law in Groundwater | भूजल में डार्सी का नियम",
  'hydrology_irrigation.irrigation_systems': 'Methods of Irrigation | सिंचाई की विधियाँ; Duty, Delta and Base Period | ड्यूटी, डेल्टा और आधार अवधि; Crop Water Requirement | फसल जल आवश्यकता',
  'hydrology_irrigation.dams_canals': 'Gravity Dams | गुरुत्व बाँध; Spillways | उत्प्लव मार्ग; Canal Design (Lined and Unlined) | नहर डिज़ाइन (आस्तरित और अनास्तरित); Cross Drainage Works | पार-जलनिकास संरचनाएँ',
  'environmental.water_treatment': 'Water Quality Parameters | जल गुणवत्ता मापदंड; Water Demand | जल माँग; Sedimentation, Filtration and Disinfection | अवसादन, निस्यंदन और विसंक्रमण; Distribution Systems | वितरण प्रणालियाँ',
  'environmental.wastewater': 'Sewer Design | सीवर डिज़ाइन; BOD and COD | BOD और COD; Activated Sludge and Trickling Filters | सक्रियित आपंक और ट्रिकलिंग फ़िल्टर; Effluent Standards and Reuse | बहिःस्राव मानक और पुनः उपयोग',
  'environmental.air_pollution': 'Air Pollutants and Sources | वायु प्रदूषक और स्रोत; Control Equipment | नियंत्रण उपकरण; Air Quality Index | वायु गुणवत्ता सूचकांक',
  'environmental.solid_waste': 'Collection and Transport | संग्रह और परिवहन; Composting and Landfills | कम्पोस्टिंग और भूमि-भराव; Incineration | भस्मीकरण',
  'transportation.geometric_design': 'Sight Distances | दृष्टि दूरियाँ; Super-elevation | अधि-उत्थान; Horizontal and Vertical Curves | क्षैतिज और ऊर्ध्वाधर वक्र',
  'transportation.pavements': 'Highway Materials Tests | राजमार्ग सामग्री परीक्षण; Flexible Pavement Design (IRC) | लचीला पेवमेंट डिज़ाइन (IRC); Rigid Pavement Design | दृढ़ पेवमेंट डिज़ाइन',
  'transportation.traffic': 'Traffic Studies | यातायात अध्ययन; Traffic Signs and Markings | यातायात संकेत और चिह्न; Signal Design (Webster) | सिग्नल डिज़ाइन (वेबस्टर); Intersections and Capacity | प्रतिच्छेदन और क्षमता',
});

export const JE_ELECTRICAL_ADDITIONS = build({
  'fundamentals.circuit_elements': 'Resistors and Resistivity | प्रतिरोधक और प्रतिरोधकता; Capacitors | संधारित्र; Inductors | प्रेरक; Batteries and Cells | बैटरी और सेल',
  'fundamentals.quantities_units': 'Voltage, Current and Resistance | वोल्टता, धारा और प्रतिरोध; Power and Energy | शक्ति और ऊर्जा; Magnetic Flux and Units | चुंबकीय फ्लक्स और इकाइयाँ',
  'fundamentals.network_methods': "Kirchhoff's Laws (KCL, KVL) | किरचॉफ़ के नियम (KCL, KVL); Node Analysis | नोड विश्लेषण; Mesh Analysis | मेश विश्लेषण; Star–Delta Conversion | स्टार–डेल्टा रूपांतरण",
  'fundamentals.network_theorems': "Thevenin's Theorem | थेवेनिन प्रमेय; Norton's Theorem | नॉर्टन प्रमेय; Superposition Theorem | अध्यारोपण प्रमेय; Maximum Power Transfer | अधिकतम शक्ति स्थानांतरण",
  'magnetic_circuits.flux_reluctance': 'Magnetic Circuit Laws | चुंबकीय परिपथ नियम; MMF and Reluctance | चुंबक वाहक बल और प्रतिष्टंभ; Self and Mutual Inductance | स्व और अन्योन्य प्रेरकत्व; Hysteresis and Eddy Current Loss | शैथिल्य और भँवर धारा हानि',
  'ac_fundamentals.rms_average': 'RMS Value | RMS मान; Average Value | औसत मान; Form and Peak Factor | रूप और शिखर गुणांक',
  'ac_fundamentals.ac_circuits': 'Series R-L-C Circuits | श्रेणी R-L-C परिपथ; Parallel A.C. Circuits | समांतर AC परिपथ; Series and Parallel Resonance | श्रेणी और समांतर अनुनाद',
  'ac_fundamentals.three_phase': 'Star and Delta Connections | स्टार और डेल्टा संयोजन; Line and Phase Quantities | लाइन और कला राशियाँ; Three-phase Power Measurement | त्रि-कला शक्ति मापन',
  'ac_fundamentals.power_factor': 'Active, Reactive and Apparent Power | सक्रिय, प्रतिक्रियाशील और आभासी शक्ति; Power Factor and its Improvement | शक्ति गुणांक और उसका सुधार',
  'measurement.measuring_quantities': 'Measurement of Voltage and Current | वोल्टता और धारा का मापन; Measurement of Power | शक्ति का मापन; Measurement of Power Factor | शक्ति गुणांक का मापन',
  'measurement.instrument_errors': 'Classification of Instruments | यंत्रों का वर्गीकरण; Types of Errors | त्रुटियों के प्रकार; Deflecting, Controlling and Damping Torque | विक्षेपक, नियंत्रक और अवमंदन बलाघूर्ण',
  'measurement.meters_bridges': 'Galvanometer, Ammeter and Voltmeter | धारामापी, एमीटर और वोल्टमीटर; Wattmeter and Energy Meter | वाटमीटर और ऊर्जा मीटर; Bridges | ब्रिज; Megger | मेगर',
  'measurement.ct_pt': 'Current Transformer | धारा ट्रांसफ़ॉर्मर; Potential Transformer | विभव ट्रांसफ़ॉर्मर; Ratio and Phase Angle Errors | अनुपात और कला कोण त्रुटियाँ',
  'machines.transformers': 'EMF Equation and Equivalent Circuit | EMF समीकरण और तुल्य परिपथ; Losses, Efficiency and Regulation | हानियाँ, दक्षता और नियमन; OC and SC Tests | खुला-परिपथ और लघु-परिपथ परीक्षण; Three-phase Transformer Connections | त्रि-कला ट्रांसफ़ॉर्मर संयोजन',
  'machines.dc_machines': 'Construction and EMF Equation | संरचना और EMF समीकरण; Types and Characteristics | प्रकार और अभिलक्षण; Losses and Efficiency | हानियाँ और दक्षता; Speed Control and Starters | गति नियंत्रण और प्रवर्तक',
  'machines.induction_motors': 'Rotating Magnetic Field and Slip | घूर्णी चुंबकीय क्षेत्र और सर्पण; Torque–Speed Characteristics | बलाघूर्ण–गति अभिलक्षण; Starting Methods | प्रवर्तन विधियाँ; Speed Control and Braking | गति नियंत्रण और ब्रेकिंग',
  'special_machines.fractional_servo': 'Single-phase Induction Motors | एकल-कला प्रेरण मोटर; Stepper Motors | स्टेपर मोटर; Servomotors | सर्वोमोटर',
  'special_machines.synchronous': 'Armature Reaction | आर्मेचर प्रतिक्रिया; Voltage Regulation of Alternators | प्रत्यावर्तक का वोल्टता नियमन; Synchronization and Parallel Operation | तुल्यकालन और समांतर संचालन',
  'power_systems.power_stations': 'Thermal, Hydro and Nuclear Stations | ऊष्मीय, जल और परमाणु केंद्र; Load, Demand and Diversity Factors | भार, माँग और विविधता गुणांक; Power Factor Improvement | शक्ति गुणांक सुधार; Tariffs | शुल्क दरें',
  'power_systems.lines': 'Line Parameters | लाइन पैरामीटर; Short, Medium and Long Lines | लघु, मध्यम और दीर्घ लाइनें; Corona | कोरोना; Ferranti Effect | फ़ेरांटी प्रभाव; Insulators | विद्युतरोधी',
  'power_systems.protection': 'Circuit Breakers | परिपथ वियोजक; Relays | रिले; Protection of Generators | जनित्र संरक्षण; Protection of Transformers | ट्रांसफ़ॉर्मर संरक्षण',
  'power_systems.cables': 'Types of Cables | केबल के प्रकार; Insulation Resistance and Capacitance | विद्युतरोधन प्रतिरोध और धारिता; Cable Ratings | केबल रेटिंग',
  'estimation_costing.lighting_installation': 'Lighting Schemes | प्रकाश योजनाएँ; Wiring Systems and Estimation | वायरिंग प्रणालियाँ और प्राक्कलन; Earthing | भू-संपर्कन; IE Rules | IE नियम',
  'utilization.utilization_topics': 'Illumination | प्रदीपन; Electric Heating | विद्युत तापन; Electric Welding | विद्युत वेल्डिंग; Electroplating | विद्युत लेपन; Electric Traction and Drives | विद्युत कर्षण और ड्राइव',
  'basic_electronics.diodes': 'P-N Junction Diode | P-N संधि डायोड; Rectifiers | दिष्टकारी; Zener Diode | ज़ेनर डायोड; Clipping and Clamping Circuits | क्लिपिंग और क्लैम्पिंग परिपथ',
  'basic_electronics.transistors': 'BJT Configurations | BJT विन्यास; FET and MOSFET | FET और MOSFET; Amplifiers | प्रवर्धक; Oscillators | दोलित्र',
  'power_electronics.thyristor': 'SCR V-I Characteristics | SCR V-I अभिलक्षण; Triggering and Gating Circuits | ट्रिगरिंग और गेटिंग परिपथ; Commutation | दिक्परिवर्तन',
  'power_electronics.dc_dc': 'Buck Converter | बक परिवर्तक; Boost Converter | बूस्ट परिवर्तक; Buck-Boost Converter | बक-बूस्ट परिवर्तक',
  'power_electronics.rectifiers': 'Half-controlled Rectifiers | अर्ध-नियंत्रित दिष्टकारी; Fully Controlled Rectifiers | पूर्ण-नियंत्रित दिष्टकारी; Midpoint Rectifiers | मध्य-बिंदु दिष्टकारी',
});

export const JE_MECHANICAL_ADDITIONS = build({
  'engineering_mechanics.equilibrium': "Free Body Diagrams | मुक्त पिंड आरेख; Resultant of Forces | बलों का परिणामी; Lami's Theorem | लामी प्रमेय; Conditions of Equilibrium | संतुलन की शर्तें",
  'engineering_mechanics.friction': 'Laws of Friction | घर्षण के नियम; Sliding Friction | सर्पी घर्षण; Rolling Friction | लोटनिक घर्षण',
  'engineering_mechanics.centroid': 'Centroid of Plane Figures | समतल आकृतियों का केंद्रक; Centre of Gravity of Solids | ठोसों का गुरुत्व केंद्र; Moment of Inertia | जड़त्व आघूर्ण',
  'strength_materials.stress_strain': "Stress–Strain Diagram | प्रतिबल–विकृति आरेख; Elastic Constants | प्रत्यास्थ नियतांक; Thermal Stress | ऊष्मीय प्रतिबल; Strain Energy | विकृति ऊर्जा",
  'strength_materials.beams': 'Types of Beams and Supports | धरन और आलंब के प्रकार; Shear Force and Bending Moment Diagrams | अपरूपण बल और बंकन आघूर्ण आरेख; Bending Stress | बंकन प्रतिबल; Deflection | विक्षेप',
  'strength_materials.torsion_shells': 'Torsion of Circular Shafts | वृत्ताकार शाफ़्ट का ऐंठन; Power Transmitted by Shafts | शाफ़्ट द्वारा संचरित शक्ति; Thin Cylindrical Shells | पतले बेलनाकार कोश',
  'theory_machines.cams_drives': 'Cams and Followers | कैम और अनुगामी; Belt, Rope and Chain Drives | पट्टा, रस्सी और शृंखला चालन; Gear Drives | गियर चालन; Gear Trains | गियर ट्रेन',
  'theory_machines.flywheel_governors': 'Flywheels and Turning Moment | गतिपालक चक्र और घूर्णन आघूर्ण; Governors | नियंत्रक; Sensitivity and Stability | संवेदनशीलता और स्थिरता',
  'theory_machines.balancing_vibration': 'Balancing of Rotating Masses | घूर्णी द्रव्यमानों का संतुलन; Balancing of Reciprocating Masses | प्रत्यागामी द्रव्यमानों का संतुलन; Free and Forced Vibration | मुक्त और प्रणोदित कंपन',
  'theory_machines.brakes_clutches': 'Brakes | ब्रेक; Dynamometers | डायनेमोमीटर; Clutches | क्लच; Bearings | बेयरिंग',
  'machine_design.loads_failure': 'Types of Loads and Stresses | भार और प्रतिबल के प्रकार; Creep and Fatigue | विसर्पण और श्रांति; Theories of Failure | विफलता के सिद्धांत; Factor of Safety | सुरक्षा गुणांक',
  'machine_design.joints': 'Cotter Joint | कॉटर जोड़; Knuckle Joint | नकल जोड़; Levers | उत्तोलक; Crank Design | क्रैंक डिज़ाइन',
  'machine_design.elements': 'Keys and Couplings | की और युग्मन; Shafts | शाफ़्ट; Spur Gears | स्पर गियर; Power Screws | शक्ति पेंच; Springs | स्प्रिंग; Bearings | बेयरिंग',
  'machine_design.fasteners': 'Screw Fasteners | पेंच बंधक; Bolted Joints | बोल्ट युक्त जोड़; Welded Joints | वेल्डेड जोड़',
  'materials.crystal': 'Crystal Structures (BCC, FCC, HCP) | क्रिस्टल संरचनाएँ (BCC, FCC, HCP); Bonds in Solids | ठोसों में बंध; Crystal Imperfections | क्रिस्टल दोष',
  'materials.iron_carbon': 'Iron–Carbon Phase Diagram | लोहा–कार्बन कला आरेख; Annealing, Normalising, Hardening and Tempering | अनीलन, सामान्यीकरण, कठोरीकरण और टेम्परिंग; Case Hardening | केस कठोरीकरण',
  'materials.alloys': 'Cast Iron | ढलवाँ लोहा; Plain Carbon and Alloy Steels | सादा कार्बन और मिश्रधातु इस्पात; Non-ferrous Alloys | अलौह मिश्रधातुएँ',
  'materials.testing': 'Mechanical Properties | यांत्रिक गुण; Tensile, Hardness and Impact Tests | तनन, कठोरता और संघट्ट परीक्षण; Non-destructive Testing | अविनाशी परीक्षण; Corrosion | संक्षारण',
  'thermal.thermodynamics': 'Sources of Energy | ऊर्जा के स्रोत; First Law of Thermodynamics | ऊष्मागतिकी का प्रथम नियम; Second Law and Entropy | द्वितीय नियम और एन्ट्रॉपी; Heat Engine, Heat Pump and Refrigerator | ऊष्मा इंजन, ऊष्मा पंप और प्रशीतक',
  'thermal.steam': 'Properties of Steam | भाप के गुण; Steam Generators (Boilers) | भाप जनित्र (बॉयलर); Steam Turbines and Nozzles | भाप टरबाइन और नोज़ल; Cooling Towers | शीतलन टावर',
  'thermal.power_plant': 'Rankine Cycle | रैंकिन चक्र; Components of a Thermal Power Plant | ऊष्मीय विद्युत संयंत्र के घटक; Efficiency Improvement | दक्षता सुधार',
  'thermal.ic_engines': 'Otto Cycle | ओटो चक्र; Diesel and Dual Cycles | डीज़ल और द्वैत चक्र; Two- and Four-stroke Engines | द्वि- और चतुर-स्ट्रोक इंजन; Engine Performance | इंजन प्रदर्शन',
  'thermal.compressors_refrigeration': 'Reciprocating Air Compressors | प्रत्यागामी वायु संपीडक; Vapour Compression Refrigeration | वाष्प संपीडन प्रशीतन; Refrigerants | प्रशीतक द्रव; Psychrometry and Air Conditioning | आर्द्रतामिति और वातानुकूलन',
  'thermal.gas_turbine': 'Brayton Cycle | ब्रेटन चक्र; Gas Turbine Improvements | गैस टरबाइन सुधार; Jet Propulsion | जेट प्रणोदन',
  'thermal.heat_transfer': 'Conduction | चालन; Convection | संवहन; Radiation | विकिरण; Heat Exchangers (LMTD) | ऊष्मा विनिमयक (LMTD)',
  'fluid_machinery.fluid_flow': "Fluid Properties | तरल के गुण; Continuity and Bernoulli's Equation | सांतत्य और बर्नूली समीकरण; Flow through Pipes and Losses | पाइपों में प्रवाह और हानियाँ",
  'fluid_machinery.jets': 'Jet on Stationary Plates | स्थिर प्लेटों पर जेट; Jet on Moving Plates and Vanes | गतिशील प्लेटों और फलकों पर जेट',
  'fluid_machinery.turbines_pumps': 'Pelton, Francis and Kaplan Turbines | पेल्टन, फ्रांसिस और कपलान टरबाइन; Hydroelectric Power Plant | जलविद्युत संयंत्र; Centrifugal Pumps | अपकेंद्री पंप; Reciprocating Pumps | प्रत्यागामी पंप',
  'industrial.plant_layout': 'Site Selection | स्थल चयन; Types of Plant Layout | संयंत्र अभिन्यास के प्रकार; Material Handling | सामग्री प्रबंधन',
  'industrial.work_study': 'Method Study | विधि अध्ययन; Time Study | समय अध्ययन; Work Measurement Techniques | कार्य मापन तकनीकें',
  'industrial.ppc_quality': 'Production Planning and Control | उत्पादन योजना और नियंत्रण; Control Charts | नियंत्रण चार्ट; Acceptance Sampling | स्वीकृति प्रतिचयन',
  'industrial.inventory': 'EOQ Models | EOQ मॉडल; ABC Analysis | ABC विश्लेषण; Safety Stock and Reorder Level | सुरक्षा भंडार और पुनःआदेश स्तर',
  'manufacturing.casting': 'Pattern Making and Allowances | प्रतिरूप निर्माण और छूटें; Moulding Sands and Methods | साँचा रेत और विधियाँ; Casting Defects | ढलाई दोष; Special Casting Processes | विशेष ढलाई प्रक्रियाएँ',
  'manufacturing.forming_welding': 'Forging, Rolling and Extrusion | गढ़ाई, बेल्लन और बहिर्वेधन; Gas Welding | गैस वेल्डिंग; Arc Welding | आर्क वेल्डिंग; Resistance Welding | प्रतिरोध वेल्डिंग',
  'manufacturing.machining': 'Lathe Operations | खराद संक्रियाएँ; Drilling and Broaching | ड्रिलिंग और ब्रोचिंग; Milling and Gear Making | मिलिंग और गियर निर्माण; Grinding | घर्षण-पिसाई; Press Working | प्रेस कार्य; Cutting Tools and Tool Life | कर्तन औज़ार और औज़ार आयु',
  'metrology.measurement_terms': 'Precision and Accuracy | परिशुद्धता और यथार्थता; Sensitivity and Repeatability | संवेदनशीलता और पुनरावर्तनीयता; Calibration | अंशांकन',
  'metrology.linear_angular': 'Linear Measurement Instruments | रैखिक मापन यंत्र; Angular Measurement | कोणीय मापन; Comparators | तुलनित्र; Surface Finish and CMM | सतह परिष्करण और CMM',
  'metrology.fits': 'Limits and Tolerances | सीमाएँ और सहनशीलता; Types of Fits | अन्वायोजन के प्रकार; Interchangeability and Gauges | विनिमेयता और गेज',
  'advanced_manufacturing.jigs_cnc': 'Jigs and Fixtures | जिग और फ़िक्स्चर; CNC Machines and Part Programming | CNC मशीनें और पार्ट प्रोग्रामिंग; Machining Centres | मशीनिंग केंद्र; PLC | PLC',
  'advanced_manufacturing.non_traditional': 'Special Purpose Machines | विशेष प्रयोजन मशीनें; EDM and ECM | EDM और ECM; Abrasive Jet Machining | अपघर्षी जेट मशीनिंग; Laser and Electron Beam Machining | लेज़र और इलेक्ट्रॉन बीम मशीनिंग',
  'advanced_manufacturing.cad_cam': 'CAD and CAM | CAD और CAM; Industrial Robots | औद्योगिक रोबोट; Flexible Manufacturing Systems | लचीली विनिर्माण प्रणालियाँ',
});
