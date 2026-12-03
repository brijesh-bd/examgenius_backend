/**
 * General Awareness v2 (2026-12-03): in-place deepening of the shared GA
 * library (generalAwareness.js stays verbatim; every old id keeps resolving).
 *
 * Sections = engine chapters: history, geography, polity, economy, static_gk,
 * current_affairs, general_science (+ art_culture, science_tech kept).
 * Inside a section: spec "Chapter → Topic → Subtopic/Leaf" = engine T → S → M.
 *
 * - GA_ADDITIONS: keyed by an existing node's slug path; nodes are flagged
 *   `added` (never 'official' under a verified heading).
 * - GA_RETIRED: old shallow leaves replaced by a detailed branch. They stay in
 *   the tree (notes, progress, links resolve) but leave navigation and search;
 *   `replacedBy` tells the app where the new branch is.
 * - GA_STATUS_CAP: branches never shown as official (World History).
 * - staticGkScope: Static GK chapters per exam (not every chapter everywhere).
 */

export const GA_ADDITIONS = {
  // ───────────────────────────── HISTORY ─────────────────────────────
  'history.ancient.prehistoric': String.raw`
M rock_art | Rock Shelters and Rock Art (Bhimbetka) | शैलाश्रय और शैल चित्र (भीमबेटका)
M neolithic_sites | Neolithic and Chalcolithic Sites | नवपाषाण और ताम्रपाषाण स्थल`,
  'history.ancient.harappan': String.raw`
M harappan_religion | Religion, Seals and Script | धर्म, मुहरें और लिपि
M harappan_decline | Decline of the Civilisation | सभ्यता का पतन`,
  'history.ancient.vedic': String.raw`
M vedic_polity | Vedic Polity and Assemblies | वैदिक राजव्यवस्था और सभाएँ
M vedic_economy | Vedic Economy and Varna | वैदिक अर्थव्यवस्था और वर्ण`,
  'history.ancient.religions': String.raw`
M jainism | Jainism: Tirthankaras, Sects and Councils | जैन धर्म: तीर्थंकर, संप्रदाय और संगीतियाँ
M buddhism | Buddhism: Life of Buddha, Councils and Schools | बौद्ध धर्म: बुद्ध का जीवन, संगीतियाँ और संप्रदाय
M other_sects | Ajivikas and Other Heterodox Sects | आजीवक और अन्य नास्तिक संप्रदाय`,
  'history.ancient.mahajanapadas': String.raw`
M sixteen | Sixteen Mahajanapadas and Capitals | सोलह महाजनपद और राजधानियाँ
M magadha_dynasties | Haryanka, Shishunaga and Nanda Dynasties | हर्यक, शिशुनाग और नंद वंश
M persian_greek | Persian and Macedonian Invasions | फारसी और मकदूनियाई आक्रमण`,
  'history.ancient.mauryan': String.raw`
M bindusara | Bindusara | बिंदुसार
M mauryan_sources | Sources: Arthashastra and Indica | स्रोत: अर्थशास्त्र और इंडिका
M mauryan_decline | Decline of the Mauryas | मौर्य साम्राज्य का पतन`,
  'history.ancient.post_mauryan': String.raw`
M indo_greeks | Indo-Greeks, Shakas and Parthians | हिंद-यवन, शक और पार्थियन
M kanishka | Kanishka and Gandhara/Mathura Art | कनिष्क और गांधार/मथुरा कला`,
  'history.ancient.gupta': String.raw`
M gupta_admin | Gupta Administration and Economy | गुप्त प्रशासन और अर्थव्यवस्था
M golden_age | Science, Literature and Art (Golden Age) | विज्ञान, साहित्य और कला (स्वर्ण युग)
M gupta_decline | Huna Invasions and Decline | हूण आक्रमण और पतन`,
  'history.ancient.post_gupta': String.raw`
M harsha | Harshavardhana | हर्षवर्धन
M pallavas | Pallavas of Kanchi | कांची के पल्लव
M chalukyas | Chalukyas of Badami | बादामी के चालुक्य
M rashtrakutas | Rashtrakutas | राष्ट्रकूट`,
  'history.ancient': String.raw`
S sources_ancient | Sources of Ancient Indian History | प्राचीन भारतीय इतिहास के स्रोत
M literary_sources | Literary Sources | साहित्यिक स्रोत
M archaeological_sources | Archaeological Sources: Inscriptions and Coins | पुरातात्विक स्रोत: अभिलेख और सिक्के
M foreign_accounts | Foreign Travellers' Accounts | विदेशी यात्रियों के विवरण
S sangam_age | Sangam Age | संगम युग
M sangam_literature | Sangam Literature | संगम साहित्य
M sangam_kingdoms | Cheras, Cholas and Pandyas | चेर, चोल और पांड्य
M sangam_society | Sangam Society and Economy | संगम समाज और अर्थव्यवस्था
S south_kingdoms | Ancient South Indian Kingdoms | प्राचीन दक्षिण भारतीय राज्य
M satavahanas | Satavahanas | सातवाहन
M kadambas_gangas | Kadambas and Western Gangas | कदंब और पश्चिमी गंग
M early_cholas | Early Cholas | प्रारंभिक चोल
S ancient_art | Ancient Art, Architecture and Literature | प्राचीन कला, स्थापत्य और साहित्य
M stupas_caves | Stupas, Chaityas and Rock-cut Caves | स्तूप, चैत्य और शैलकृत गुफाएँ
M temple_styles | Temple Architecture: Nagara, Dravida, Vesara | मंदिर स्थापत्य: नागर, द्रविड़, वेसर
M sanskrit_literature | Sanskrit Literature and Scholars | संस्कृत साहित्य और विद्वान`,
  'history.medieval.early_medieval': String.raw`
M tripartite | Tripartite Struggle (Palas, Pratiharas, Rashtrakutas) | त्रिपक्षीय संघर्ष (पाल, प्रतिहार, राष्ट्रकूट)
M imperial_cholas | Imperial Cholas: Administration | शाही चोल: प्रशासन
M arab_turk | Arab and Turkish Invasions | अरब और तुर्क आक्रमण`,
  'history.medieval.sultanate': String.raw`
M slave_dynasty | Slave (Mamluk) Dynasty | गुलाम (मामलुक) वंश
M khilji_dynasty | Khilji Dynasty | खिलजी वंश
M tughlaq_dynasty | Tughlaq Dynasty | तुगलक वंश
M sayyid_dynasty | Sayyid Dynasty | सैयद वंश
M lodi_dynasty | Lodi Dynasty | लोदी वंश
M sultanate_admin | Sultanate Administration (Iqta) | सल्तनत प्रशासन (इक्ता)`,
  'history.medieval.vijayanagara': String.raw`
M krishnadevaraya | Krishnadevaraya and Talikota | कृष्णदेवराय और तालीकोटा
M bahmani | Bahmani Kingdom and Deccan Sultanates | बहमनी राज्य और दक्कन सल्तनतें`,
  'history.medieval.mughal': String.raw`
M babur_humayun | Babur and Humayun | बाबर और हुमायूँ
M sur_empire | Sher Shah Suri and the Sur Empire | शेरशाह सूरी और सूर साम्राज्य
M akbar | Akbar | अकबर
M later_mughals | Jahangir to Aurangzeb and Later Mughals | जहाँगीर से औरंगज़ेब और उत्तर मुगल
M mughal_revenue | Land Revenue: Zabti and Dahsala | भू-राजस्व: ज़ब्ती और दहसाला`,
  'history.medieval.marathas': String.raw`
M maratha_admin | Maratha Administration (Ashtapradhan) | मराठा प्रशासन (अष्टप्रधान)
M third_panipat | Third Battle of Panipat | पानीपत का तीसरा युद्ध`,
  'history.medieval.bhakti_sufi': String.raw`
M bhakti_saints | Bhakti Saints: Kabir, Tulsidas, Mirabai, Chaitanya | भक्ति संत: कबीर, तुलसीदास, मीराबाई, चैतन्य
M sufi_silsilas | Sufi Silsilas: Chishti, Suhrawardi | सूफी सिलसिले: चिश्ती, सुहरावर्दी
M sikh_gurus | Sikh Gurus | सिख गुरु`,
  'history.medieval': String.raw`
S rajput_kingdoms | Rajput Kingdoms | राजपूत राज्य
M rajput_clans | Major Rajput Clans | प्रमुख राजपूत कुल
M rajput_resistance | Battles of Tarain and Rajput Resistance | तराइन के युद्ध और राजपूत प्रतिरोध
S medieval_art | Medieval Art and Architecture | मध्यकालीन कला और स्थापत्य
M indo_islamic | Indo-Islamic Architecture | इंडो-इस्लामिक स्थापत्य
M miniature_painting | Mughal and Rajput Miniature Painting | मुगल और राजपूत लघु चित्रकला
M regional_literature | Medieval Literature and Languages | मध्यकालीन साहित्य और भाषाएँ`,
  'history.modern.europeans': String.raw`
M portuguese_dutch | Portuguese, Dutch, French and Danish | पुर्तगाली, डच, फ्रांसीसी और डेनिश
M east_india_company | English East India Company | अंग्रेज़ी ईस्ट इंडिया कंपनी
M carnatic_wars | Carnatic Wars | कर्नाटक युद्ध
M plassey | Battle of Plassey (1757) | प्लासी का युद्ध (1757)
M buxar | Battle of Buxar (1764) and Treaty of Allahabad | बक्सर का युद्ध (1764) और इलाहाबाद की संधि`,
  'history.modern.british_policy': String.raw`
M anglo_wars | Anglo-Mysore, Anglo-Maratha and Anglo-Sikh Wars | आंग्ल-मैसूर, आंग्ल-मराठा और आंग्ल-सिख युद्ध
M land_revenue | Permanent Settlement, Ryotwari, Mahalwari | स्थायी बंदोबस्त, रैयतवाड़ी, महालवाड़ी
M education_press | Education and Press Policies | शिक्षा और प्रेस नीतियाँ
M economic_drain | Economic Impact and Drain of Wealth | आर्थिक प्रभाव और धन का निष्कासन`,
  'history.modern.revolt_1857': String.raw`
M revolt_centres | Centres and Leaders of the Revolt | विद्रोह के केंद्र और नेता
M peasant_tribal | Peasant and Tribal Movements | किसान और जनजातीय आंदोलन`,
  'history.modern.reform': String.raw`
M brahmo_arya | Brahmo Samaj, Arya Samaj, Prarthana Samaj | ब्रह्म समाज, आर्य समाज, प्रार्थना समाज
M ramakrishna | Ramakrishna Mission and Vivekananda | रामकृष्ण मिशन और विवेकानंद
M muslim_reform | Aligarh and Other Muslim Reform Movements | अलीगढ़ और अन्य मुस्लिम सुधार आंदोलन
M caste_reform | Satyashodhak and Anti-caste Movements | सत्यशोधक और जाति-विरोधी आंदोलन`,
  'history.modern.freedom': String.raw`
M inc_founding | Founding of the Indian National Congress | भारतीय राष्ट्रीय कांग्रेस की स्थापना
M inc_sessions | Important INC Sessions and Presidents | कांग्रेस के महत्वपूर्ण अधिवेशन और अध्यक्ष
M home_rule | Home Rule Movement and Lucknow Pact | होम रूल आंदोलन और लखनऊ समझौता
M non_cooperation | Non-Cooperation and Khilafat | असहयोग और खिलाफत
M civil_disobedience | Civil Disobedience and Round Table Conferences | सविनय अवज्ञा और गोलमेज सम्मेलन
M ina_bose | Subhas Chandra Bose and the INA | सुभाष चंद्र बोस और आज़ाद हिंद फौज
M partition | Independence and Partition (1947) | स्वतंत्रता और विभाजन (1947)`,
  'history.modern': String.raw`
S constitutional_dev | Constitutional Development | संवैधानिक विकास
M company_acts | Regulating Act to Charter Acts | रेगुलेटिंग एक्ट से चार्टर एक्ट तक
M crown_acts | Government of India Acts 1858–1935 | भारत सरकार अधिनियम 1858–1935
M commissions | Commissions and Plans (Simon, Cripps, Cabinet Mission) | आयोग और योजनाएँ (साइमन, क्रिप्स, कैबिनेट मिशन)
S governor_generals | Governor-Generals and Viceroys | गवर्नर-जनरल और वायसराय
M gg_bengal | Governors-General of Bengal | बंगाल के गवर्नर-जनरल
M gg_india | Governors-General of India | भारत के गवर्नर-जनरल
M viceroys | Viceroys and Their Reforms | वायसराय और उनके सुधार
T world_history | World History | विश्व इतिहास
S revolutions | Revolutions | क्रांतियाँ
M american_revolution | American Revolution | अमेरिकी क्रांति
M french_revolution | French Revolution | फ्रांसीसी क्रांति
M russian_revolution | Russian Revolution | रूसी क्रांति
M industrial_revolution | Industrial Revolution | औद्योगिक क्रांति
S world_wars | World Wars and After | विश्व युद्ध और उसके बाद
M world_war_one | First World War | प्रथम विश्व युद्ध
M world_war_two | Second World War | द्वितीय विश्व युद्ध
M cold_war | Cold War and Decolonisation | शीत युद्ध और उपनिवेशवाद का अंत
S renaissance | Renaissance and Reformation | पुनर्जागरण और धर्मसुधार
M renaissance_europe | European Renaissance | यूरोपीय पुनर्जागरण
M reformation | Reformation | धर्मसुधार`,

  // ──────────────────────────── GEOGRAPHY ────────────────────────────
  'geography.physical_world': String.raw`
S universe | Universe and Solar System | ब्रह्मांड और सौरमंडल
M galaxies_stars | Galaxies and Stars | आकाशगंगाएँ और तारे
M planets | Planets, Satellites and Dwarf Planets | ग्रह, उपग्रह और बौने ग्रह
M eclipses | Eclipses and Phases of the Moon | ग्रहण और चंद्रमा की कलाएँ
S earth_basics | Earth: Structure and Movements | पृथ्वी: संरचना और गतियाँ
M earth_layers | Crust, Mantle and Core | भूपर्पटी, मेंटल और क्रोड
M rocks_minerals | Rocks and Minerals | चट्टानें और खनिज
M lat_long | Latitude, Longitude and Time Zones | अक्षांश, देशांतर और समय क्षेत्र
M rotation_revolution | Rotation, Revolution and Seasons | घूर्णन, परिक्रमण और ऋतुएँ
S landform_types | Landforms | स्थलरूप
M plate_tectonics | Plate Tectonics, Earthquakes and Volcanoes | प्लेट विवर्तनिकी, भूकंप और ज्वालामुखी
M mountains_plateaus | Mountains and Plateaus | पर्वत और पठार
M plains_deserts | Plains and Deserts | मैदान और मरुस्थल
M weathering_erosion | Weathering and Erosional Landforms | अपक्षय और अपरदनी स्थलरूप
S climatology | Atmosphere and Climate | वायुमंडल और जलवायु
M atmosphere_layers | Composition and Layers of the Atmosphere | वायुमंडल का संघटन और परतें
M temp_pressure | Temperature and Pressure Belts | तापमान और वायुदाब पेटियाँ
M winds | Planetary, Seasonal and Local Winds | ग्रहीय, मौसमी और स्थानीय पवनें
M rainfall | Humidity, Clouds and Rainfall | आर्द्रता, बादल और वर्षा
M climate_types | Climatic Regions of the World | विश्व के जलवायु प्रदेश
M cyclones | Cyclones and Jet Streams | चक्रवात और जेट धाराएँ
S oceanography | Oceans | महासागर
M ocean_relief | Ocean Floor Relief | महासागरीय तल का उच्चावच
M ocean_currents | Ocean Currents | महासागरीय धाराएँ
M tides_salinity | Tides and Salinity | ज्वार और लवणता`,
  'geography.india_physical': String.raw`
S location_extent | Location and Extent of India | भारत की स्थिति और विस्तार
M boundaries | Boundaries and Neighbours | सीमाएँ और पड़ोसी देश
M states_uts | States and Union Territories | राज्य और केंद्र शासित प्रदेश
S physiographic | Physiographic Divisions | भौतिक विभाग
M himalayas | Himalayan Region | हिमालय क्षेत्र
M northern_plains | Northern Plains | उत्तरी मैदान
M peninsular_plateau | Peninsular Plateau | प्रायद्वीपीय पठार
M thar_desert | Indian Desert | भारतीय मरुस्थल
M coastal_plains | Coastal Plains | तटीय मैदान
M islands_india | Islands of India | भारत के द्वीप
S drainage | Drainage System | अपवाह तंत्र
M himalayan_rivers | Himalayan Rivers and Tributaries | हिमालयी नदियाँ और सहायक नदियाँ
M peninsular_rivers | Peninsular Rivers and Tributaries | प्रायद्वीपीय नदियाँ और सहायक नदियाँ
M lakes_dams | Lakes, Dams and River Projects | झीलें, बाँध और नदी परियोजनाएँ
S climate_india | Climate and Monsoon | जलवायु और मानसून
M monsoon_mechanism | Monsoon Mechanism | मानसून की क्रियाविधि
M seasons_india | Seasons and Rainfall Distribution | ऋतुएँ और वर्षा वितरण
S soils_forests | Soils and Natural Vegetation | मृदा और प्राकृतिक वनस्पति
M soil_types | Soil Types of India | भारत की मृदा के प्रकार
M forest_types | Forest Types of India | भारत के वनों के प्रकार`,
  'geography.india_economic': String.raw`
S agri | Agriculture | कृषि
M cropping_seasons | Cropping Seasons: Kharif, Rabi, Zaid | फसल ऋतुएँ: खरीफ, रबी, ज़ायद
M major_crops | Major Crops and Producing States | प्रमुख फसलें और उत्पादक राज्य
M irrigation | Irrigation and Revolutions in Agriculture | सिंचाई और कृषि क्रांतियाँ
S resources | Minerals and Energy | खनिज और ऊर्जा
M metallic_minerals | Metallic Minerals | धात्विक खनिज
M non_metallic | Non-metallic Minerals | अधात्विक खनिज
M conventional_energy | Coal, Petroleum and Natural Gas | कोयला, पेट्रोलियम और प्राकृतिक गैस
M renewable_energy | Hydro, Nuclear, Solar and Wind Energy | जल, परमाणु, सौर और पवन ऊर्जा
S industry | Industries | उद्योग
M agro_industries | Agro-based Industries | कृषि-आधारित उद्योग
M mineral_industries | Iron-Steel and Mineral-based Industries | लौह-इस्पात और खनिज-आधारित उद्योग
M industrial_regions | Industrial Regions and Corridors | औद्योगिक क्षेत्र और गलियारे`,
  'geography.india_human': String.raw`
S demography | Population | जनसंख्या
M census_data | Census of India: Key Figures | भारत की जनगणना: प्रमुख आँकड़े
M population_distribution | Density, Sex Ratio and Literacy | घनत्व, लिंगानुपात और साक्षरता
M tribes | Major Tribes of India | भारत की प्रमुख जनजातियाँ
S transport_network | Transport | परिवहन
M railways_india | Indian Railways: Zones and Networks | भारतीय रेलवे: ज़ोन और नेटवर्क
M roads_highways | National Highways and Expressways | राष्ट्रीय राजमार्ग और एक्सप्रेसवे
M ports | Major Ports | प्रमुख बंदरगाह
M airports_waterways | Airports and Inland Waterways | हवाई अड्डे और अंतर्देशीय जलमार्ग`,
  'geography.world_regional': String.raw`
S continents_oceans | Continents and Oceans | महाद्वीप और महासागर
M continents | Continents: Facts and Features | महाद्वीप: तथ्य और विशेषताएँ
M world_oceans | Oceans and Seas | महासागर और सागर
S countries | Countries | देश
M capitals | Countries and Capitals | देश और राजधानियाँ
M currencies | Countries and Currencies | देश और मुद्राएँ
M parliaments | National Parliaments and Symbols | राष्ट्रीय संसदें और प्रतीक
S world_physical | World Physical Features | विश्व की भौतिक विशेषताएँ
M world_rivers | Important Rivers | प्रमुख नदियाँ
M world_mountains | Mountain Ranges and Peaks | पर्वत श्रेणियाँ और चोटियाँ
M world_deserts | Deserts | मरुस्थल
M grasslands | Grasslands | घास के मैदान
M world_lakes | Lakes | झीलें
M world_islands | Islands | द्वीप
S water_bodies | Straits, Canals, Gulfs and Bays | जलडमरूमध्य, नहरें, खाड़ियाँ
M straits | Straits | जलडमरूमध्य
M canals | Canals | नहरें
M gulfs_bays | Gulfs and Bays | खाड़ियाँ
S geo_lines | Important Geographical Lines | महत्वपूर्ण भौगोलिक रेखाएँ
M boundary_lines | International Boundary Lines | अंतर्राष्ट्रीय सीमा रेखाएँ
M imaginary_lines | Tropics, Circles and Date Line | कर्क-मकर रेखा, वृत्त और तिथि रेखा`,
  'geography.environment': String.raw`
S ecology | Ecology | पारिस्थितिकी
M ecosystems | Ecosystems and Food Chains | पारितंत्र और खाद्य शृंखलाएँ
M biodiversity_hotspots | Biodiversity and Hotspots | जैव विविधता और हॉटस्पॉट
S conservation | Protected Areas | संरक्षित क्षेत्र
M national_parks | National Parks | राष्ट्रीय उद्यान
M wildlife_sanctuaries | Wildlife Sanctuaries and Tiger Reserves | वन्यजीव अभयारण्य और बाघ अभयारण्य
M biosphere_reserves | Biosphere Reserves | जैवमंडल आरक्षित क्षेत्र
M ramsar_sites | Ramsar Sites | रामसर स्थल
S env_issues | Environmental Issues | पर्यावरणीय मुद्दे
M climate_global_warming | Climate Change and Global Warming | जलवायु परिवर्तन और वैश्विक तापन
M pollution | Air, Water, Soil and Noise Pollution | वायु, जल, मृदा और ध्वनि प्रदूषण
M env_conventions | Environmental Conventions and Protocols | पर्यावरण अभिसमय और प्रोटोकॉल
M natural_disasters | Natural Disasters and Management | प्राकृतिक आपदाएँ और प्रबंधन`,

  // ────────────────────────────── POLITY ──────────────────────────────
  'polity.constitution': String.raw`
S background | Historical Background | ऐतिहासिक पृष्ठभूमि
M company_rule_acts | Acts under Company Rule | कंपनी शासन के अधिनियम
M crown_rule_acts | Acts under Crown Rule | क्राउन शासन के अधिनियम
S constituent_assembly | Constituent Assembly | संविधान सभा
M ca_composition | Composition and Committees | संरचना और समितियाँ
M ca_working | Working and Adoption | कार्यप्रणाली और अंगीकरण
S making_constitution | Making of the Constitution | संविधान का निर्माण
M drafting | Drafting Committee and Timeline | प्रारूप समिति और समय-रेखा
M enactment | Enactment and Enforcement | अधिनियमन और प्रवर्तन
S constitution_sources | Sources of the Constitution | संविधान के स्रोत
M borrowed_features | Borrowed Features by Country | देशवार उधार ली गई विशेषताएँ
M goi_act_1935 | Government of India Act 1935 as a Source | स्रोत के रूप में भारत सरकार अधिनियम 1935
S preamble | Preamble | प्रस्तावना
M preamble_text | Text and Key Words | पाठ और मुख्य शब्द
M preamble_amendment | Amendment and Judicial View | संशोधन और न्यायिक दृष्टि
S salient_features | Salient Features | प्रमुख विशेषताएँ
M federal_unitary | Federal and Unitary Features | संघीय और एकात्मक विशेषताएँ
M parliamentary_system | Parliamentary System | संसदीय प्रणाली
S union_territory | Union and Its Territory | संघ और उसका राज्यक्षेत्र
M articles_1_4 | Articles 1–4 | अनुच्छेद 1–4
M state_reorganisation | Reorganisation of States | राज्यों का पुनर्गठन
S citizenship | Citizenship | नागरिकता
M acquisition_loss | Acquisition and Loss of Citizenship | नागरिकता का अर्जन और समाप्ति
M oci | Overseas Citizenship and Related Laws | प्रवासी नागरिकता और संबंधित कानून
S fundamental_rights | Fundamental Rights | मौलिक अधिकार
M rights_articles | Articles 12–35 | अनुच्छेद 12–35
M writs | Writs and Constitutional Remedies | रिट और संवैधानिक उपचार
S dpsp | Directive Principles of State Policy | राज्य के नीति निदेशक तत्व
M dpsp_classification | Classification of Principles | सिद्धांतों का वर्गीकरण
M fr_dpsp_conflict | Fundamental Rights versus DPSP | मौलिक अधिकार बनाम नीति निदेशक तत्व
S fundamental_duties | Fundamental Duties | मौलिक कर्तव्य
M duties_list | List of Duties (Article 51A) | कर्तव्यों की सूची (अनुच्छेद 51क)
M duties_committees | Swaran Singh Committee and Amendments | स्वर्ण सिंह समिति और संशोधन
S const_amendments | Constitutional Amendments | संवैधानिक संशोधन
M amendment_procedure | Amendment Procedure (Article 368) | संशोधन प्रक्रिया (अनुच्छेद 368)
M major_amendments | Major Amendment Acts | प्रमुख संशोधन अधिनियम
M basic_structure | Basic Structure Doctrine | मूल ढाँचा सिद्धांत
S important_articles | Important Articles | महत्वपूर्ण अनुच्छेद
M articles_parts | Parts and Their Articles | भाग और उनके अनुच्छेद
M frequently_asked | Frequently Asked Articles | अक्सर पूछे जाने वाले अनुच्छेद
S schedules | Schedules | अनुसूचियाँ
M twelve_schedules | Twelve Schedules | बारह अनुसूचियाँ
M eighth_schedule | Eighth Schedule Languages | आठवीं अनुसूची की भाषाएँ
S emergency | Emergency Provisions | आपातकालीन प्रावधान
M national_emergency | National Emergency (Article 352) | राष्ट्रीय आपातकाल (अनुच्छेद 352)
M presidents_rule | President's Rule (Article 356) | राष्ट्रपति शासन (अनुच्छेद 356)
M financial_emergency | Financial Emergency (Article 360) | वित्तीय आपातकाल (अनुच्छेद 360)`,
  'polity.government': String.raw`
S president | President | राष्ट्रपति
M president_election | Election and Removal | निर्वाचन और पदच्युति
M president_powers | Powers and Functions | शक्तियाँ और कार्य
S vice_president | Vice President | उपराष्ट्रपति
M vp_election | Election and Removal | निर्वाचन और पदच्युति
M vp_role | Role as Chairman of Rajya Sabha | राज्यसभा के सभापति के रूप में भूमिका
S prime_minister | Prime Minister | प्रधानमंत्री
M pm_appointment | Appointment and Powers | नियुक्ति और शक्तियाँ
M pm_list | Prime Ministers of India | भारत के प्रधानमंत्री
S council_ministers | Council of Ministers | मंत्रिपरिषद
M cabinet | Cabinet and Collective Responsibility | मंत्रिमंडल और सामूहिक उत्तरदायित्व
M ministers_types | Categories of Ministers | मंत्रियों की श्रेणियाँ
S parliament_basics | Parliament | संसद
M sessions_procedures | Sessions, Motions and Procedures | सत्र, प्रस्ताव और प्रक्रियाएँ
M legislative_process | Law-making and Money Bills | विधि-निर्माण और धन विधेयक
M parliament_officers | Speaker, Chairman and Other Officers | अध्यक्ष, सभापति और अन्य पदाधिकारी
S lok_sabha | Lok Sabha | लोकसभा
M ls_composition | Composition and Tenure | संरचना और कार्यकाल
M ls_powers | Special Powers of Lok Sabha | लोकसभा की विशेष शक्तियाँ
S rajya_sabha | Rajya Sabha | राज्यसभा
M rs_composition | Composition and Tenure | संरचना और कार्यकाल
M rs_powers | Special Powers of Rajya Sabha | राज्यसभा की विशेष शक्तियाँ
S parl_committees | Parliamentary Committees | संसदीय समितियाँ
M financial_committees | Financial Committees (PAC, Estimates, COPU) | वित्तीय समितियाँ (लोक लेखा, प्राक्कलन, सार्वजनिक उपक्रम)
M other_committees | Departmental and Other Committees | विभागीय और अन्य समितियाँ
S governor | Governor | राज्यपाल
M governor_appointment | Appointment and Removal | नियुक्ति और पदच्युति
M governor_powers | Powers and Discretion | शक्तियाँ और विवेकाधिकार
S chief_minister | Chief Minister | मुख्यमंत्री
M cm_appointment | Appointment and Powers | नियुक्ति और शक्तियाँ
M state_council | State Council of Ministers | राज्य मंत्रिपरिषद
S state_legislature | State Legislature | राज्य विधानमंडल
M vidhan_sabha | Legislative Assembly | विधानसभा
M vidhan_parishad | Legislative Council | विधान परिषद
S centre_state | Centre-State Relations | केंद्र-राज्य संबंध
M legislative_relations | Legislative Relations and Lists | विधायी संबंध और सूचियाँ
M admin_financial_relations | Administrative and Financial Relations | प्रशासनिक और वित्तीय संबंध
M inter_state | Inter-State Council and Zonal Councils | अंतर-राज्य परिषद और क्षेत्रीय परिषदें
S panchayati_raj | Panchayati Raj | पंचायती राज
M panchayat_committees | Committees: Balwant Rai Mehta to Ashok Mehta | समितियाँ: बलवंत राय मेहता से अशोक मेहता
M amendment_73 | 73rd Amendment and Three-tier System | 73वाँ संशोधन और त्रिस्तरीय व्यवस्था
S municipalities | Municipalities | नगरपालिकाएँ
M amendment_74 | 74th Amendment | 74वाँ संशोधन
M urban_bodies | Types of Urban Local Bodies | शहरी स्थानीय निकायों के प्रकार`,
  'polity.judiciary': String.raw`
S supreme_court | Supreme Court | सर्वोच्च न्यायालय
M sc_composition | Composition and Appointment of Judges | संरचना और न्यायाधीशों की नियुक्ति
M sc_jurisdiction | Jurisdiction | क्षेत्राधिकार
S high_courts | High Courts | उच्च न्यायालय
M hc_composition | Composition and Jurisdiction | संरचना और क्षेत्राधिकार
M subordinate_courts | Subordinate Courts and Lok Adalats | अधीनस्थ न्यायालय और लोक अदालतें
S judicial_review | Judicial Review | न्यायिक पुनर्विलोकन
M jr_scope | Scope and Landmark Cases | दायरा और ऐतिहासिक मामले
M pil_activism | PIL and Judicial Activism | जनहित याचिका और न्यायिक सक्रियता`,
  'polity.bodies': String.raw`
S constitutional_bodies | Constitutional Bodies | संवैधानिक निकाय
M cb_list | Constitutional Bodies at a Glance | संवैधानिक निकाय: एक नज़र में
M attorney_general | Attorney General and Advocate General | महान्यायवादी और महाधिवक्ता
M sc_st_commissions | National Commissions for SCs, STs and BCs | अनुसूचित जाति, जनजाति और पिछड़ा वर्ग आयोग
S statutory_bodies | Statutory Bodies | वैधानिक निकाय
M nhrc | NHRC and State Human Rights Commissions | राष्ट्रीय और राज्य मानवाधिकार आयोग
M cvc_cbi | CVC, CBI and Lokpal | CVC, CBI और लोकपाल
M information_commission | Central Information Commission | केंद्रीय सूचना आयोग
S eci | Election Commission | निर्वाचन आयोग
M eci_composition | Composition and Powers | संरचना और शक्तियाँ
M state_ec | State Election Commissions | राज्य निर्वाचन आयोग
S cag | Comptroller and Auditor General | नियंत्रक एवं महालेखा परीक्षक
M cag_role | Appointment, Duties and Reports | नियुक्ति, कर्तव्य और प्रतिवेदन
S upsc_psc | UPSC and State PSC | संघ और राज्य लोक सेवा आयोग
M upsc | UPSC: Composition and Functions | संघ लोक सेवा आयोग: संरचना और कार्य
M spsc | State Public Service Commissions | राज्य लोक सेवा आयोग
S finance_commission | Finance Commission | वित्त आयोग
M fc_role | Composition and Functions | संरचना और कार्य
M fc_list | Finance Commissions and Chairpersons | वित्त आयोग और अध्यक्ष
T elections | Elections and Representation | चुनाव और प्रतिनिधित्व
S electoral_system | Electoral System | निर्वाचन प्रणाली
M rpa | Representation of the People Acts | लोक प्रतिनिधित्व अधिनियम
M delimitation | Delimitation and Reserved Seats | परिसीमन और आरक्षित सीटें
M anti_defection | Anti-defection Law (Tenth Schedule) | दल-बदल विरोधी कानून (दसवीं अनुसूची)
S electoral_reforms | Electoral Reforms | चुनाव सुधार
M evm_vvpat | EVM, VVPAT and NOTA | EVM, VVPAT और NOTA
M political_parties | Recognition of Political Parties | राजनीतिक दलों की मान्यता
T governance | Governance and Public Administration | शासन और लोक प्रशासन
S administration | Public Administration | लोक प्रशासन
M civil_services | Civil Services and All India Services | सिविल सेवाएँ और अखिल भारतीय सेवाएँ
M e_governance | E-governance and Citizen's Charter | ई-शासन और नागरिक चार्टर
S accountability | Transparency and Accountability | पारदर्शिता और जवाबदेही
M rti | Right to Information Act | सूचना का अधिकार अधिनियम
M ombudsman | Lokpal and Lokayukta | लोकपाल और लोकायुक्त`,

  // ───────────────────────────── ECONOMICS ─────────────────────────────
  'economy.basics': String.raw`
S intro_economics | Introduction to Economics | अर्थशास्त्र का परिचय
M economic_problem | Central Economic Problems | केंद्रीय आर्थिक समस्याएँ
M economic_systems | Capitalist, Socialist and Mixed Economies | पूँजीवादी, समाजवादी और मिश्रित अर्थव्यवस्थाएँ
S basic_concepts | Basic Economic Concepts | मूल आर्थिक अवधारणाएँ
M goods_services | Goods, Services and Utility | वस्तुएँ, सेवाएँ और उपयोगिता
M factors_production | Factors of Production | उत्पादन के कारक
S micro | Microeconomics | व्यष्टि अर्थशास्त्र
M demand_supply | Demand, Supply and Elasticity | माँग, पूर्ति और लोच
M market_structures | Market Structures | बाज़ार संरचनाएँ
M cost_revenue | Cost and Revenue | लागत और आगम
S macro | Macroeconomics | समष्टि अर्थशास्त्र
M aggregate_demand | Aggregate Demand and Supply | समग्र माँग और पूर्ति
M multiplier | Consumption, Saving and Multiplier | उपभोग, बचत और गुणक
S national_income_acc | National Income | राष्ट्रीय आय
M ni_methods | Methods of Measuring National Income | राष्ट्रीय आय मापने की विधियाँ
M gdp_gnp_nnp | GDP, GNP, NNP and Per Capita Income | GDP, GNP, NNP और प्रति व्यक्ति आय
M base_year | Base Year and Real versus Nominal | आधार वर्ष और वास्तविक बनाम नाममात्र
S growth_development | Economic Growth and Development | आर्थिक संवृद्धि और विकास
M hdi | Human Development Index | मानव विकास सूचकांक
M sustainable_development | Sustainable Development Goals | सतत विकास लक्ष्य
S economic_sectors | Economic Sectors | आर्थिक क्षेत्र
M primary_secondary_tertiary | Primary, Secondary and Tertiary Sectors | प्राथमिक, द्वितीयक और तृतीयक क्षेत्र
M organised_unorganised | Organised and Unorganised Sectors | संगठित और असंगठित क्षेत्र
S inflation_deflation | Inflation and Deflation | मुद्रास्फीति और अपस्फीति
M inflation_types | Types and Causes of Inflation | मुद्रास्फीति के प्रकार और कारण
M price_indices | WPI and CPI | थोक और उपभोक्ता मूल्य सूचकांक
M deflation_stagflation | Deflation and Stagflation | अपस्फीति और मुद्रास्फीतिजनित मंदी
S indicators | Important Economic Indicators | महत्वपूर्ण आर्थिक संकेतक
M iip_pmi | IIP, PMI and Core Sector | IIP, PMI और कोर सेक्टर
M fiscal_indicators | Deficits and Debt Indicators | घाटा और ऋण संकेतक
S poverty_unemployment | Poverty and Unemployment | गरीबी और बेरोज़गारी
M poverty_measurement | Poverty Lines and Committees | गरीबी रेखाएँ और समितियाँ
M unemployment_types | Types of Unemployment and PLFS | बेरोज़गारी के प्रकार और PLFS
M employment_schemes | Employment and Anti-poverty Programmes | रोज़गार और गरीबी-उन्मूलन कार्यक्रम`,
  'economy.planning': String.raw`
S economic_planning | Indian Economic Planning | भारतीय आर्थिक नियोजन
M planning_history | Planning Commission and Its Models | योजना आयोग और उसके मॉडल
M nitiaayog | NITI Aayog: Structure and Functions | नीति आयोग: संरचना और कार्य
S five_year_plans | Five-Year Plans | पंचवर्षीय योजनाएँ
M plans_1_6 | First to Sixth Plans | पहली से छठी योजना
M plans_7_12 | Seventh to Twelfth Plans | सातवीं से बारहवीं योजना
S reforms_1991 | Economic Reforms of 1991 | 1991 के आर्थिक सुधार
M lpg | Liberalisation, Privatisation and Globalisation | उदारीकरण, निजीकरण और वैश्वीकरण
M disinvestment | Disinvestment | विनिवेश
S agri_economy | Indian Agriculture | भारतीय कृषि
M agri_policy | MSP, Procurement and Food Security | MSP, खरीद और खाद्य सुरक्षा
M agri_credit | Agricultural Credit and Insurance | कृषि ऋण और बीमा
S industry_economy | Indian Industry | भारतीय उद्योग
M industrial_policy | Industrial Policies | औद्योगिक नीतियाँ
M msme | MSMEs and Make in India | MSME और मेक इन इंडिया`,
  'economy.banking': String.raw`
S money_banking | Money and Banking | मुद्रा और बैंकिंग
M money_functions | Money: Functions and Supply Measures | मुद्रा: कार्य और मुद्रा आपूर्ति माप
M banks_types | Types of Banks | बैंकों के प्रकार
S reserve_bank | Reserve Bank of India | भारतीय रिज़र्व बैंक
M rbi_functions | Functions of the RBI | RBI के कार्य
M rbi_governors | RBI History and Governors | RBI का इतिहास और गवर्नर
S monetary_policy | Monetary Policy | मौद्रिक नीति
M policy_rates | Repo, Reverse Repo, CRR and SLR | रेपो, रिवर्स रेपो, CRR और SLR
M mpc | Monetary Policy Committee | मौद्रिक नीति समिति
S fiscal_policy | Fiscal Policy | राजकोषीय नीति
M fiscal_tools | Instruments of Fiscal Policy | राजकोषीय नीति के साधन
M frbm | FRBM Act | FRBM अधिनियम
S govt_budget | Government Budget | सरकारी बजट
M budget_components | Revenue and Capital Budget | राजस्व और पूँजीगत बजट
M deficits | Types of Deficit | घाटे के प्रकार
S taxation | Taxation and GST | कराधान और GST
M direct_indirect | Direct and Indirect Taxes | प्रत्यक्ष और अप्रत्यक्ष कर
M gst | GST: Structure and Council | GST: संरचना और परिषद
S public_finance_s | Public Finance | लोक वित्त
M public_debt | Public Debt | सार्वजनिक ऋण
M fiscal_federalism | Fiscal Federalism and Transfers | राजकोषीय संघवाद और हस्तांतरण
S financial_institutions | Financial Institutions | वित्तीय संस्थाएँ
M regulators | SEBI, IRDAI, PFRDA and NABARD | SEBI, IRDAI, PFRDA और NABARD
M capital_markets | Stock Exchanges and Capital Markets | शेयर बाज़ार और पूँजी बाज़ार
S financial_inclusion | Financial Inclusion | वित्तीय समावेशन
M inclusion_schemes | Jan Dhan, Mudra and Inclusion Schemes | जन धन, मुद्रा और समावेशन योजनाएँ
M small_banks | Payments Banks and Small Finance Banks | भुगतान बैंक और लघु वित्त बैंक
S digital_payments | Digital Payments | डिजिटल भुगतान
M upi_systems | UPI, IMPS, NEFT and RTGS | UPI, IMPS, NEFT और RTGS
M npci | NPCI and Payment Systems | NPCI और भुगतान प्रणालियाँ`,
  'economy.external': String.raw`
S foreign_trade | Foreign Trade | विदेशी व्यापार
M trade_policy | Foreign Trade Policy | विदेश व्यापार नीति
M trade_partners | Major Exports, Imports and Partners | प्रमुख निर्यात, आयात और साझेदार
S bop | Balance of Payments | भुगतान संतुलन
M current_capital | Current and Capital Account | चालू और पूँजी खाता
M exchange_rate | Exchange Rate and Forex Reserves | विनिमय दर और विदेशी मुद्रा भंडार
M fdi_fpi | FDI and FPI | प्रत्यक्ष और पोर्टफोलियो विदेशी निवेश
S intl_economic_orgs | International Economic Organisations | अंतर्राष्ट्रीय आर्थिक संगठन
M bretton_woods | IMF, World Bank and WTO | IMF, विश्व बैंक और WTO
M regional_banks | ADB, AIIB, NDB and Regional Groupings | ADB, AIIB, NDB और क्षेत्रीय समूह`,

  // ───────────────────────────── STATIC GK (18 chapters) ─────────────────────────────
  static_gk: String.raw`
T indian_art_culture | Indian Art and Culture | भारतीय कला और संस्कृति
S classical_dances | Classical Dances | शास्त्रीय नृत्य
M classical_dance_forms | Eight Classical Dance Forms and States | आठ शास्त्रीय नृत्य और राज्य
M classical_dancers | Famous Classical Dancers | प्रसिद्ध शास्त्रीय नर्तक
S folk_dances | Folk Dances | लोक नृत्य
M folk_north_west | Folk Dances of North and West India | उत्तर और पश्चिम भारत के लोक नृत्य
M folk_south_east | Folk Dances of South, East and North-East India | दक्षिण, पूर्व और पूर्वोत्तर भारत के लोक नृत्य
S indian_music | Indian Music | भारतीय संगीत
M hindustani_carnatic | Hindustani and Carnatic Music | हिंदुस्तानी और कर्नाटक संगीत
M gharanas_musicians | Gharanas and Famous Musicians | घराने और प्रसिद्ध संगीतकार
S instruments | Musical Instruments | वाद्य यंत्र
M instrument_types | Types of Instruments | वाद्य यंत्रों के प्रकार
M instrument_maestros | Instruments and Their Maestros | वाद्य यंत्र और उनके उस्ताद
S paintings | Indian Paintings | भारतीय चित्रकला
M painting_schools | Schools of Painting | चित्रकला की शैलियाँ
M folk_paintings | Folk and Tribal Paintings | लोक और जनजातीय चित्रकला
S architecture | Indian Architecture | भारतीय स्थापत्य
M heritage_sites | UNESCO World Heritage Sites in India | भारत में यूनेस्को विश्व धरोहर स्थल
M famous_monuments | Famous Monuments and Builders | प्रसिद्ध स्मारक और निर्माता
S festivals_fairs | Festivals and Fairs | त्योहार और मेले
M state_festivals | State-wise Festivals | राज्यवार त्योहार
M fairs_melas | Important Fairs and Melas | प्रमुख मेले
S languages_literature | Languages and Literature | भाषाएँ और साहित्य
M classical_languages | Classical Languages | शास्त्रीय भाषाएँ
M literary_awards_works | Major Literary Works by Language | भाषावार प्रमुख साहित्यिक कृतियाँ
T india_geo_facts | Indian Geography – Static Facts | भारतीय भूगोल – स्थिर तथ्य
S india_largest | Largest, Longest and Highest in India | भारत में सबसे बड़ा, लंबा और ऊँचा
M india_superlatives | Superlatives of India | भारत के सर्वोच्च तथ्य
M india_peaks_passes | Peaks and Mountain Passes | चोटियाँ और दर्रे
S india_water_facts | Rivers, Lakes and Waterfalls | नदियाँ, झीलें और जलप्रपात
M river_cities | Cities on River Banks | नदी तट पर बसे शहर
M waterfalls | Waterfalls of India | भारत के जलप्रपात
S india_places | Nicknames and Places | उपनाम और स्थान
M city_nicknames | Nicknames of Indian Cities | भारतीय शहरों के उपनाम
M tribes_regions | Tribes and Their Regions | जनजातियाँ और उनके क्षेत्र
T world_geo_facts | World Geography – Static Facts | विश्व भूगोल – स्थिर तथ्य
S world_superlatives | Largest, Longest and Highest in the World | विश्व में सबसे बड़ा, लंबा और ऊँचा
M world_records_geo | Geographical Superlatives | भौगोलिक सर्वोच्च तथ्य
M world_nicknames | Nicknames of Countries and Cities | देशों और शहरों के उपनाम
S world_country_facts | Country Facts | देश संबंधी तथ्य
M capitals_currencies | Capitals and Currencies | राजधानियाँ और मुद्राएँ
M national_symbols_world | National Symbols and Parliaments | राष्ट्रीय प्रतीक और संसदें
M intl_borders | International Borders | अंतर्राष्ट्रीय सीमाएँ
T india_history_facts | Indian History – Important Static Facts | भारतीय इतिहास – महत्वपूर्ण स्थिर तथ्य
S battles | Important Battles | महत्वपूर्ण युद्ध
M ancient_medieval_battles | Ancient and Medieval Battles | प्राचीन और मध्यकालीन युद्ध
M modern_battles | Modern Battles and Treaties | आधुनिक युद्ध और संधियाँ
S dynasties_founders | Dynasties, Founders and Capitals | राजवंश, संस्थापक और राजधानियाँ
M dynasty_founders | Dynasties and Founders | राजवंश और संस्थापक
M historic_capitals | Historic Capitals | ऐतिहासिक राजधानियाँ
S freedom_facts | Freedom Movement Facts | स्वतंत्रता आंदोलन तथ्य
M slogans | Slogans and Who Gave Them | नारे और उनके प्रवर्तक
M newspapers_founders | Newspapers, Journals and Organisations | समाचार पत्र, पत्रिकाएँ और संगठन
T polity_facts | Indian Polity – Static GK | भारतीय राजव्यवस्था – स्थिर सामान्य ज्ञान
S polity_firsts | Firsts in Indian Polity | भारतीय राजव्यवस्था में प्रथम
M first_office_holders | First Office Holders | प्रथम पदाधिकारी
M first_women | First Women in Constitutional Posts | संवैधानिक पदों पर प्रथम महिलाएँ
S national_symbols | National Symbols of India | भारत के राष्ट्रीय प्रतीक
M symbols_list | National Flag, Emblem, Anthem and Song | राष्ट्रीय ध्वज, प्रतीक, गान और गीत
M state_symbols | State Animals, Birds and Flowers | राज्य पशु, पक्षी और पुष्प
T economy_facts | Indian Economy – Static GK | भारतीय अर्थव्यवस्था – स्थिर सामान्य ज्ञान
S economy_hq | Headquarters and Heads | मुख्यालय और प्रमुख
M bank_hq | Banks: Headquarters and Taglines | बैंक: मुख्यालय और टैगलाइन
M psu_hq | PSUs and Regulators: Headquarters | सार्वजनिक उपक्रम और नियामक: मुख्यालय
S economy_misc | Economic Facts | आर्थिक तथ्य
M currency_facts | Currency and Coin Facts | मुद्रा और सिक्का तथ्य
M stock_indices | Stock Exchanges and Indices | शेयर बाज़ार और सूचकांक
T national_institutions | Important National Institutions and Organizations | महत्वपूर्ण राष्ट्रीय संस्थान और संगठन
S research_institutes | Research Institutes | अनुसंधान संस्थान
M science_institutes | Science and Space Research Institutes | विज्ञान और अंतरिक्ष अनुसंधान संस्थान
M agri_health_institutes | Agriculture and Health Institutes | कृषि और स्वास्थ्य संस्थान
S national_bodies | National Bodies and Headquarters | राष्ट्रीय निकाय और मुख्यालय
M govt_bodies | Government Bodies and Commissions | सरकारी निकाय और आयोग
M cultural_bodies | Cultural and Educational Bodies | सांस्कृतिक और शैक्षिक निकाय
T international_orgs | International Organizations | अंतर्राष्ट्रीय संगठन
S united_nations | United Nations | संयुक्त राष्ट्र
M un_organs | Principal Organs of the UN | संयुक्त राष्ट्र के प्रमुख अंग
M un_agencies | Specialised Agencies and Headquarters | विशेष एजेंसियाँ और मुख्यालय
S regional_groups | Regional and Global Groupings | क्षेत्रीय और वैश्विक समूह
M g20_brics | G7, G20, BRICS and SCO | G7, G20, BRICS और SCO
M saarc_asean | SAARC, ASEAN, BIMSTEC and Others | सार्क, आसियान, बिम्सटेक और अन्य
M org_heads | Heads, Members and Founding Years | प्रमुख, सदस्य और स्थापना वर्ष
T important_days | Important Days and Dates | महत्वपूर्ण दिवस और तिथियाँ
S national_days | National Days | राष्ट्रीय दिवस
M national_days_list | National Days of India | भारत के राष्ट्रीय दिवस
M jayantis | Birth and Death Anniversaries | जयंतियाँ और पुण्यतिथियाँ
S international_days | International Days | अंतर्राष्ट्रीय दिवस
M un_days | UN International Days | संयुक्त राष्ट्र अंतर्राष्ट्रीय दिवस
M weeks_years | International Weeks, Years and Decades | अंतर्राष्ट्रीय सप्ताह, वर्ष और दशक
S thematic_days | Thematic Days | विषयगत दिवस
M sci_tech_days | Science and Technology Days | विज्ञान और प्रौद्योगिकी दिवस
M environment_days | Environment Days | पर्यावरण दिवस
M health_days | Health Awareness Days | स्वास्थ्य जागरूकता दिवस
S anniversaries | Historical Anniversaries and Themes | ऐतिहासिक वर्षगाँठ और विषय
M historical_anniversaries | Important Historical Anniversaries | महत्वपूर्ण ऐतिहासिक वर्षगाँठ
M day_themes | Themes of Important Days | महत्वपूर्ण दिवसों के विषय
T awards_honours | Awards and Honours | पुरस्कार और सम्मान
S national_awards | National Awards | राष्ट्रीय पुरस्कार
M civilian_awards | Bharat Ratna and Padma Awards | भारत रत्न और पद्म पुरस्कार
M gallantry_awards | Gallantry Awards | वीरता पुरस्कार
M sports_awards | Sports Awards | खेल पुरस्कार
M film_literary_awards | Film and Literary Awards | फ़िल्म और साहित्यिक पुरस्कार
S international_awards | International Awards | अंतर्राष्ट्रीय पुरस्कार
M nobel_prize | Nobel Prize | नोबेल पुरस्कार
M other_intl_awards | Magsaysay, Booker, Pulitzer and Others | मैग्सेसे, बुकर, पुलित्ज़र और अन्य
T books_authors | Books and Authors | पुस्तकें और लेखक
S classic_books | Classical and Historical Works | शास्त्रीय और ऐतिहासिक कृतियाँ
M ancient_texts | Ancient and Medieval Texts | प्राचीन और मध्यकालीन ग्रंथ
M freedom_books | Books by Freedom Fighters | स्वतंत्रता सेनानियों की पुस्तकें
S modern_books | Modern Books | आधुनिक पुस्तकें
M autobiographies | Autobiographies and Biographies | आत्मकथाएँ और जीवनियाँ
M famous_novels | Famous Novels and Authors | प्रसिद्ध उपन्यास और लेखक
T sports_games | Sports and Games | खेल
S games_overview | National and International Games | राष्ट्रीय और अंतर्राष्ट्रीय खेल
M national_games | National Games of India | भारत के राष्ट्रीय खेल
M team_sizes | Players per Team and Field Facts | प्रति टीम खिलाड़ी और मैदान तथ्य
S multi_sport_events | Multi-sport Events | बहु-खेल आयोजन
M olympics | Olympic Games | ओलंपिक खेल
M asian_games | Asian Games | एशियाई खेल
M commonwealth_games | Commonwealth Games | राष्ट्रमंडल खेल
S major_sports | Major Sports | प्रमुख खेल
M cricket | Cricket | क्रिकेट
M football | Football | फ़ुटबॉल
M hockey | Hockey | हॉकी
M badminton | Badminton | बैडमिंटन
M tennis | Tennis | टेनिस
M chess | Chess | शतरंज
S sports_facts | Sports Facts | खेल तथ्य
M stadiums | Stadiums | स्टेडियम
M trophies_cups | Trophies and Cups | ट्रॉफी और कप
M sports_bodies | Sports Organisations | खेल संगठन
M sports_terms | Sports Terminology | खेल शब्दावली
T state_facts | Indian States – Special Facts | भारतीय राज्य – विशेष तथ्य
S state_profiles | State Profiles | राज्य परिचय
M state_capitals_formation | Capitals and Formation Days | राजधानियाँ और स्थापना दिवस
M state_languages | Official Languages of States | राज्यों की आधिकारिक भाषाएँ
S state_specials | State Specialities | राज्य विशेषताएँ
M state_crafts_gi | Crafts and GI Tags | शिल्प और GI टैग
M state_food_dress | Food, Dress and Traditions | भोजन, वेशभूषा और परंपराएँ
T parks_wildlife | National Parks, Wildlife and Environment | राष्ट्रीय उद्यान, वन्यजीव और पर्यावरण
S protected_static | Protected Areas | संरक्षित क्षेत्र
M parks_states | National Parks by State | राज्यवार राष्ट्रीय उद्यान
M tiger_elephant | Tiger and Elephant Reserves | बाघ और हाथी अभयारण्य
S wildlife_static | Wildlife | वन्यजीव
M endangered_species | Endangered Species of India | भारत की संकटग्रस्त प्रजातियाँ
M conservation_projects | Conservation Projects | संरक्षण परियोजनाएँ
T defence | Indian Defence and Military | भारतीय रक्षा और सेना
S armed_forces | Armed Forces | सशस्त्र बल
M forces_structure | Army, Navy and Air Force: Structure and Commands | थल, नौ और वायु सेना: संरचना और कमान
M ranks_chiefs | Ranks, Chiefs and Insignia | रैंक, प्रमुख और प्रतीक चिह्न
S defence_tech | Defence Technology | रक्षा प्रौद्योगिकी
M missiles | Missiles of India | भारत की मिसाइलें
M aircraft_ships | Aircraft, Ships and Tanks | विमान, जहाज़ और टैंक
M military_exercises | Joint Military Exercises | संयुक्त सैन्य अभ्यास
S paramilitary | Paramilitary and Defence Organisations | अर्धसैनिक और रक्षा संगठन
M capf | Central Armed Police Forces | केंद्रीय सशस्त्र पुलिस बल
M drdo_academies | DRDO and Defence Academies | DRDO और रक्षा अकादमियाँ
T inventions | Important Inventions and Discoveries | महत्वपूर्ण आविष्कार और खोजें
S inventions_list | Inventions | आविष्कार
M everyday_inventions | Everyday Inventions and Inventors | दैनिक जीवन के आविष्कार और आविष्कारक
M tech_inventions | Technology and Communication Inventions | प्रौद्योगिकी और संचार आविष्कार
S discoveries | Discoveries | खोजें
M science_discoveries | Scientific Discoveries | वैज्ञानिक खोजें
M medical_discoveries | Medical Discoveries and Vaccines | चिकित्सा खोजें और टीके
M indian_scientists | Indian Scientists and Contributions | भारतीय वैज्ञानिक और योगदान
T religious_heritage | Religious and Cultural Heritage | धार्मिक और सांस्कृतिक विरासत
S religions_india | Religions of India | भारत के धर्म
M sacred_texts | Sacred Texts and Founders | पवित्र ग्रंथ और संस्थापक
M pilgrimage | Pilgrimage Sites | तीर्थ स्थल
S temples_shrines | Temples and Shrines | मंदिर और धार्मिक स्थल
M famous_temples | Famous Temples and Their Locations | प्रसिद्ध मंदिर और उनके स्थान
M mosques_churches | Mosques, Churches, Gurudwaras and Monasteries | मस्जिदें, चर्च, गुरुद्वारे और मठ
T misc_static | Miscellaneous Static GK | विविध स्थिर सामान्य ज्ञान
S firsts_superlatives | Firsts and Superlatives | प्रथम और सर्वोच्च
M firsts_india | Firsts in India | भारत में प्रथम
M firsts_world | Firsts in the World | विश्व में प्रथम
S misc_facts | General Facts | सामान्य तथ्य
M abbreviations_full | Important Abbreviations | महत्वपूर्ण संक्षिप्त रूप
M units_measures | Units and Measurements | इकाइयाँ और मापन
M famous_personalities | Famous Personalities and Their Titles | प्रसिद्ध व्यक्तित्व और उनकी उपाधियाँ`,

  // ───────────────────────── CURRENT AFFAIRS (stable taxonomy) ─────────────────────────
  // Dated items live in the current_affairs collection (see currentAffairs service),
  // never in the syllabus tree.
  'current_affairs.categories': String.raw`
M govt_schemes | Government Schemes | सरकारी योजनाएँ
M banking_financial | Banking and Financial Awareness | बैंकिंग और वित्तीय जागरूकता
M appointments_resignations | Appointments and Resignations | नियुक्तियाँ और त्यागपत्र
M awards_honours_ca | Awards and Honours | पुरस्कार और सम्मान
M defence_ca | Defence | रक्षा
M reports_indexes | Reports and Indexes | रिपोर्ट और सूचकांक
M summits_conferences | Summits and Conferences | शिखर सम्मेलन और सम्मेलन
M days_themes | Important Days and Themes | महत्वपूर्ण दिवस और विषय
M environment_ca | Environment | पर्यावरण
M railway_infrastructure | Railway and Infrastructure Developments | रेलवे और अवसंरचना विकास`,
};

/** Old shallow leaves → their detailed replacement (ids kept, hidden from navigation). */
export const GA_RETIRED = {
  'history.ancient.post_mauryan.sangam': 'history.ancient.sangam_age',
  'geography.physical_world.solar_system': 'geography.physical_world.universe',
  'geography.physical_world.earth_structure': 'geography.physical_world.earth_basics',
  'geography.physical_world.landforms': 'geography.physical_world.landform_types',
  'geography.physical_world.atmosphere': 'geography.physical_world.climatology',
  'geography.physical_world.oceans': 'geography.physical_world.oceanography',
  'geography.india_physical.physiography': 'geography.india_physical.physiographic',
  'geography.india_physical.rivers': 'geography.india_physical.drainage',
  'geography.india_physical.monsoon': 'geography.india_physical.climate_india',
  'geography.india_physical.soils_vegetation': 'geography.india_physical.soils_forests',
  'geography.india_economic.agriculture': 'geography.india_economic.agri',
  'geography.india_economic.minerals_energy': 'geography.india_economic.resources',
  'geography.india_economic.industries': 'geography.india_economic.industry',
  'geography.india_human.population': 'geography.india_human.demography',
  'geography.india_human.transport': 'geography.india_human.transport_network',
  'geography.world_regional.countries_capitals': 'geography.world_regional.countries',
  'geography.world_regional.world_features': 'geography.world_regional.world_physical',
  'geography.environment.biodiversity': 'geography.environment.ecology',
  'geography.environment.protected_areas': 'geography.environment.conservation',
  'geography.environment.climate_change': 'geography.environment.env_issues',
  'polity.constitution.making': 'polity.constitution.making_constitution',
  'polity.constitution.rights_duties': 'polity.constitution.fundamental_rights',
  'polity.constitution.amendments': 'polity.constitution.const_amendments',
  'polity.government.union_executive': 'polity.government.president',
  'polity.government.parliament': 'polity.government.parliament_basics',
  'polity.government.state_government': 'polity.government.governor',
  'polity.government.local_government': 'polity.government.panchayati_raj',
  'polity.judiciary.courts': 'polity.judiciary.supreme_court',
  'polity.bodies.election_commission': 'polity.bodies.eci',
  'polity.bodies.other_bodies': 'polity.bodies.constitutional_bodies',
  'economy.basics.national_income': 'economy.basics.national_income_acc',
  'economy.basics.inflation': 'economy.basics.inflation_deflation',
  'economy.basics.sectors': 'economy.basics.economic_sectors',
  'economy.planning.niti_aayog': 'economy.planning.economic_planning',
  'economy.banking.rbi': 'economy.banking.reserve_bank',
  'economy.banking.budget_tax': 'economy.banking.govt_budget',
  'economy.external.trade': 'economy.external.foreign_trade',
  'economy.external.world_bodies': 'economy.external.intl_economic_orgs',
  'static_gk.people_awards': 'static_gk.awards_honours',
  'static_gk.facts': 'static_gk.misc_static',
  'static_gk.sports': 'static_gk.sports_games',
  'current_affairs.categories.appointments': 'current_affairs.categories.appointments_resignations',
};

/** No exam notification names World History: always supplementary at most. */
export const GA_STATUS_CAP = { 'history.world_history': 'supplementary' };

export const STATIC_GK_CHAPTERS = [
  'indian_art_culture', 'india_geo_facts', 'world_geo_facts', 'india_history_facts', 'polity_facts', 'economy_facts',
  'national_institutions', 'international_orgs', 'important_days', 'awards_honours', 'books_authors', 'sports_games',
  'state_facts', 'parks_wildlife', 'defence', 'inventions', 'religious_heritage', 'misc_static',
];

const ALL = STATIC_GK_CHAPTERS;
const without = (...x) => ALL.filter((c) => !x.includes(c));
/** Banking GA: static facts that banking papers ask (no history/culture chapters). */
const BANK_STATIC = [
  'india_geo_facts', 'world_geo_facts', 'polity_facts', 'economy_facts', 'national_institutions', 'international_orgs',
  'important_days', 'awards_honours', 'books_authors', 'sports_games', 'state_facts', 'parks_wildlife', 'misc_static',
];
/** Lower-level Railway papers (Group D, Technician III): coverage refs omit culture/history depth. */
const RAILWAY_BASIC = without('india_history_facts', 'religious_heritage', 'books_authors');

/** Static GK chapters for an exam. Based on preparation-platform coverage refs: never 'official'. */
export function staticGkChapters(examId) {
  if (/^(ibps|sbi)_/.test(examId)) return BANK_STATIC;
  if (examId === 'rrb_group_d' || examId === 'rrb_tech_gr3') return RAILWAY_BASIC;
  return ALL; // SSC and higher-level Railway papers ask every chapter.
}

/** engine topicScope hook: only static_gk is scoped. */
export const staticGkScope = (examId, chapterSlug) => (chapterSlug === 'static_gk' ? staticGkChapters(examId) : null);
