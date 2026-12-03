// Computer Networks — dedicated subject (Stage 1, approved 2026-12-02).
// 12 chapters → topics → subtopics; every subtopic is a selectable leaf.
// Ids: cn.<chapter>.<topic>.<subtopic> (stable; never rename a slug).
//
// The older chapter pk.computer_networks (professional_it) is KEPT unchanged:
// its ids still resolve, so saved notes, revision copies, progress, bookmarks
// and question tags keep working. CN_LEGACY maps each old node to its new
// place (exact = same scope, partial = the new node covers more).
export const COMPUTER_NETWORKS = `
C introduction | Introduction to Computer Networks | कंप्यूटर नेटवर्क का परिचय | -
T fundamentals | Network Fundamentals | नेटवर्क के मूल तत्व
S definition | Definition of Computer Network | कंप्यूटर नेटवर्क की परिभाषा
S objectives | Objectives of Networking | नेटवर्किंग के उद्देश्य
S characteristics | Characteristics of Networks | नेटवर्क की विशेषताएँ
S components | Components of a Network | नेटवर्क के घटक
S applications | Applications of Computer Networks | कंप्यूटर नेटवर्क के अनुप्रयोग
S advantages | Advantages of Networking | नेटवर्किंग के लाभ
S disadvantages | Disadvantages of Networking | नेटवर्किंग की हानियाँ
S performance | Network Performance Criteria | नेटवर्क प्रदर्शन के मानदंड
S reliability | Network Reliability | नेटवर्क विश्वसनीयता
S security_basics | Network Security Basics | नेटवर्क सुरक्षा की मूल बातें
T types | Types of Networks | नेटवर्क के प्रकार
S pan | PAN (Personal Area Network) | PAN (व्यक्तिगत क्षेत्र नेटवर्क)
S lan | LAN (Local Area Network) | LAN (स्थानीय क्षेत्र नेटवर्क)
S wlan | WLAN (Wireless LAN) | WLAN (वायरलेस LAN)
S can | CAN (Campus Area Network) | CAN (कैंपस क्षेत्र नेटवर्क)
S man | MAN (Metropolitan Area Network) | MAN (महानगरीय क्षेत्र नेटवर्क)
S wan | WAN (Wide Area Network) | WAN (विस्तृत क्षेत्र नेटवर्क)
S san | SAN (Storage Area Network) | SAN (स्टोरेज क्षेत्र नेटवर्क)
S internet_intranet_extranet | Internet, Intranet and Extranet | इंटरनेट, इंट्रानेट और एक्स्ट्रानेट
T topologies | Network Topologies | नेटवर्क टोपोलॉजी
S bus | Bus Topology | बस टोपोलॉजी
S star | Star Topology | स्टार टोपोलॉजी
S ring | Ring Topology | रिंग टोपोलॉजी
S mesh | Mesh Topology | मेश टोपोलॉजी
S tree | Tree Topology | ट्री टोपोलॉजी
S hybrid | Hybrid Topology | हाइब्रिड टोपोलॉजी
S comparison | Comparison of Topologies (Advantages and Disadvantages) | टोपोलॉजी की तुलना (लाभ और हानियाँ)
S physical_logical | Physical vs Logical Topology | भौतिक बनाम तार्किक टोपोलॉजी
T architecture | Network Architecture | नेटवर्क आर्किटेक्चर
S client_server | Client-Server Architecture | क्लाइंट-सर्वर आर्किटेक्चर
S peer_to_peer | Peer-to-Peer Architecture | पीयर-टू-पीयर आर्किटेक्चर
S centralized | Centralized Architecture | केंद्रीकृत आर्किटेक्चर
S distributed | Distributed Architecture | वितरित आर्किटेक्चर
T data_communication | Data Communication Basics | डेटा संचार की मूल बातें
S components | Components of Data Communication | डेटा संचार के घटक
S data_flow | Data Flow: Simplex, Half-duplex and Full-duplex | डेटा प्रवाह: सिंप्लेक्स, हाफ-डुप्लेक्स और फुल-डुप्लेक्स
S line_configuration | Line Configuration: Point-to-point and Multipoint | लाइन विन्यास: पॉइंट-टू-पॉइंट और मल्टीपॉइंट
S protocols_standards | Protocols and Standards | प्रोटोकॉल और मानक
S standards_bodies | Standards Organisations (ISO, IEEE, IETF, ITU) | मानक संगठन (ISO, IEEE, IETF, ITU)
T history | History and Evolution | इतिहास और विकास
S arpanet | ARPANET and Evolution of the Internet | ARPANET और इंटरनेट का विकास
S isp_backbone | ISPs and the Internet Backbone | ISP और इंटरनेट बैकबोन

C models | Network Models and Architectures | नेटवर्क मॉडल और आर्किटेक्चर | -
T osi_model | OSI Reference Model | OSI संदर्भ मॉडल
S layering_need | Need for Layered Architecture | परतदार आर्किटेक्चर की आवश्यकता
S seven_layers | Seven Layers of the OSI Model | OSI मॉडल की सात परतें
S layer_functions | Functions of Each OSI Layer | प्रत्येक OSI परत के कार्य
S encapsulation | Encapsulation and Decapsulation | एनकैप्सुलेशन और डीकैप्सुलेशन
S pdus | Protocol Data Units (Bits, Frames, Packets, Segments) | प्रोटोकॉल डेटा यूनिट (बिट, फ्रेम, पैकेट, सेगमेंट)
S peer_processes | Peer-to-Peer Processes and Interfaces | पीयर-टू-पीयर प्रक्रियाएँ और इंटरफ़ेस
T tcpip_model | TCP/IP Model | TCP/IP मॉडल
S layers | Layers of the TCP/IP Model | TCP/IP मॉडल की परतें
S layer_functions | Functions of Each TCP/IP Layer | प्रत्येक TCP/IP परत के कार्य
S protocols_by_layer | Protocols at Each Layer | प्रत्येक परत के प्रोटोकॉल
S osi_vs_tcpip | OSI vs TCP/IP Model | OSI बनाम TCP/IP मॉडल
T addressing | Addressing in Networks | नेटवर्क में एड्रेसिंग
S physical_address | Physical (MAC) Address | भौतिक (MAC) पता
S logical_address | Logical (IP) Address | तार्किक (IP) पता
S port_address | Port Address | पोर्ट पता
S specific_address | Specific Addresses (URL, Email) | विशिष्ट पते (URL, ईमेल)
T switching | Switching Techniques | स्विचिंग तकनीकें
S circuit | Circuit Switching | सर्किट स्विचिंग
S datagram | Datagram Packet Switching | डेटाग्राम पैकेट स्विचिंग
S virtual_circuit | Virtual-Circuit Switching | वर्चुअल-सर्किट स्विचिंग
S message | Message Switching | मैसेज स्विचिंग
S comparison | Comparison of Switching Techniques | स्विचिंग तकनीकों की तुलना
T services | Network Services | नेटवर्क सेवाएँ
S connection_oriented | Connection-oriented vs Connectionless Services | कनेक्शन-आधारित बनाम कनेक्शनरहित सेवाएँ
S primitives | Service Primitives | सेवा प्रिमिटिव
S qos_basics | Quality of Service Basics | सेवा की गुणवत्ता (QoS) की मूल बातें

C physical | Physical Layer and Transmission Media | भौतिक परत और संचरण माध्यम | -
T signals | Signals and Data | सिग्नल और डेटा
S analog_digital_data | Analog and Digital Data | एनालॉग और डिजिटल डेटा
S analog_digital_signals | Analog and Digital Signals | एनालॉग और डिजिटल सिग्नल
S signal_properties | Amplitude, Frequency, Phase and Wavelength | आयाम, आवृत्ति, कला और तरंगदैर्ध्य
S bandwidth | Bandwidth | बैंडविड्थ
S bit_baud_rate | Bit Rate and Baud Rate | बिट दर और बॉड दर
S composite | Composite Signals | संयुक्त सिग्नल
T impairments_capacity | Transmission Impairments and Channel Capacity | संचरण दोष और चैनल क्षमता
S attenuation | Attenuation | क्षीणन
S distortion | Distortion | विरूपण
S noise | Noise | शोर
S nyquist | Nyquist Bit Rate | नाइक्विस्ट बिट दर
S shannon | Shannon Capacity | शैनन क्षमता
S throughput_latency | Throughput, Latency and Jitter | थ्रूपुट, विलंबता और जिटर
S bandwidth_delay | Bandwidth-Delay Product | बैंडविड्थ-विलंब गुणनफल
T digital_transmission | Digital Transmission | डिजिटल संचरण
S line_coding | Line Coding (NRZ, RZ, Manchester, Differential Manchester) | लाइन कोडिंग (NRZ, RZ, मैनचेस्टर, डिफरेंशियल मैनचेस्टर)
S block_coding | Block Coding (4B/5B) | ब्लॉक कोडिंग (4B/5B)
S pcm_delta | PCM and Delta Modulation | PCM और डेल्टा मॉड्यूलेशन
S parallel_serial | Parallel vs Serial Transmission | समानांतर बनाम क्रमिक संचरण
S sync_async | Synchronous vs Asynchronous Transmission | समकालिक बनाम असमकालिक संचरण
T analog_transmission | Analog Transmission (Digital-to-Analog Conversion) | एनालॉग संचरण (डिजिटल-से-एनालॉग रूपांतरण)
S ask | Amplitude Shift Keying (ASK) | आयाम शिफ्ट कीइंग (ASK)
S fsk | Frequency Shift Keying (FSK) | आवृत्ति शिफ्ट कीइंग (FSK)
S psk | Phase Shift Keying (PSK) | कला शिफ्ट कीइंग (PSK)
S qam | Quadrature Amplitude Modulation (QAM) | क्वाड्रेचर आयाम मॉड्यूलेशन (QAM)
T multiplexing | Multiplexing | मल्टीप्लेक्सिंग
S fdm | Frequency Division Multiplexing (FDM) | आवृत्ति विभाजन मल्टीप्लेक्सिंग (FDM)
S wdm | Wavelength Division Multiplexing (WDM) | तरंगदैर्ध्य विभाजन मल्टीप्लेक्सिंग (WDM)
S sync_tdm | Synchronous TDM | समकालिक TDM
S stat_tdm | Statistical TDM | सांख्यिकीय TDM
S spread_spectrum | Spread Spectrum (FHSS, DSSS) | स्प्रेड स्पेक्ट्रम (FHSS, DSSS)
T guided_media | Guided Transmission Media | निर्देशित संचरण माध्यम
S twisted_pair | Twisted Pair Cable (UTP, STP, Categories) | ट्विस्टेड पेयर केबल (UTP, STP, श्रेणियाँ)
S coaxial | Coaxial Cable | समाक्षीय केबल
S optical_fibre | Optical Fibre (Single-mode, Multimode) | ऑप्टिकल फाइबर (सिंगल-मोड, मल्टीमोड)
S connectors | Connectors (RJ45, BNC, SC/ST) | कनेक्टर (RJ45, BNC, SC/ST)
T unguided_media | Unguided (Wireless) Media | अनिर्देशित (वायरलेस) माध्यम
S radio_waves | Radio Waves | रेडियो तरंगें
S microwaves | Microwaves | माइक्रोवेव
S infrared | Infrared | इन्फ्रारेड
S satellite | Satellite Communication | उपग्रह संचार

C data_link | Data Link Layer and Error Control | डेटा लिंक परत और त्रुटि नियंत्रण | -
T basics | Data Link Layer Basics | डेटा लिंक परत की मूल बातें
S functions | Functions of the Data Link Layer | डेटा लिंक परत के कार्य
S llc_mac | LLC and MAC Sublayers | LLC और MAC उप-परतें
S framing | Framing (Character Count, Byte Stuffing, Bit Stuffing) | फ्रेमिंग (कैरेक्टर काउंट, बाइट स्टफिंग, बिट स्टफिंग)
T error_detection | Error Detection | त्रुटि का पता लगाना
S error_types | Types of Errors (Single-bit, Burst) | त्रुटियों के प्रकार (एकल-बिट, बर्स्ट)
S parity | Parity Check (Simple, Two-dimensional) | पैरिटी जाँच (सरल, द्वि-आयामी)
S checksum | Checksum | चेकसम
S crc | Cyclic Redundancy Check (CRC) | चक्रीय अतिरेक जाँच (CRC)
S hamming_distance | Hamming Distance | हैमिंग दूरी
T error_correction | Error Correction | त्रुटि सुधार
S hamming_code | Hamming Code | हैमिंग कोड
S fec_vs_retransmission | Forward Error Correction vs Retransmission | फॉरवर्ड त्रुटि सुधार बनाम पुनःप्रेषण
T flow_control | Flow Control | प्रवाह नियंत्रण
S need | Need for Flow Control | प्रवाह नियंत्रण की आवश्यकता
S stop_and_wait | Stop-and-Wait Protocol | स्टॉप-एंड-वेट प्रोटोकॉल
S sliding_window | Sliding Window Concept | स्लाइडिंग विंडो अवधारणा
T arq | ARQ Protocols | ARQ प्रोटोकॉल
S stop_and_wait_arq | Stop-and-Wait ARQ | स्टॉप-एंड-वेट ARQ
S go_back_n | Go-Back-N ARQ | गो-बैक-N ARQ
S selective_repeat | Selective Repeat ARQ | सेलेक्टिव रिपीट ARQ
S window_size | Window Size and Sequence Numbers | विंडो आकार और अनुक्रम संख्याएँ
S efficiency_numericals | Efficiency and Throughput Numericals | दक्षता और थ्रूपुट संख्यात्मक प्रश्न
S piggybacking | Piggybacking | पिगीबैकिंग
T protocols | Data Link Protocols | डेटा लिंक प्रोटोकॉल
S hdlc | HDLC (Frame Types and Modes) | HDLC (फ्रेम प्रकार और मोड)
S ppp | PPP (LCP, NCP and Authentication) | PPP (LCP, NCP और प्रमाणीकरण)

C mac_ethernet | MAC, Ethernet and Switching | MAC, ईथरनेट और स्विचिंग | -
T multiple_access | Multiple Access Protocols | मल्टीपल एक्सेस प्रोटोकॉल
S random_access | Random Access Overview | रैंडम एक्सेस का अवलोकन
S pure_aloha | Pure ALOHA | प्योर ALOHA
S slotted_aloha | Slotted ALOHA | स्लॉटेड ALOHA
S csma | CSMA (1-persistent, Non-persistent, p-persistent) | CSMA (1-परसिस्टेंट, नॉन-परसिस्टेंट, p-परसिस्टेंट)
S csma_cd | CSMA/CD | CSMA/CD (टकराव पहचान सहित कैरियर सेंस)
S csma_ca | CSMA/CA | CSMA/CA (टकराव से बचाव सहित कैरियर सेंस)
S controlled_access | Controlled Access (Reservation, Polling, Token Passing) | नियंत्रित एक्सेस (आरक्षण, पोलिंग, टोकन पासिंग)
S channelization | Channelization (FDMA, TDMA, CDMA) | चैनलीकरण (FDMA, TDMA, CDMA)
S efficiency_numericals | Efficiency Numericals (ALOHA, CSMA/CD Minimum Frame Size) | दक्षता संख्यात्मक प्रश्न (ALOHA, CSMA/CD न्यूनतम फ्रेम आकार)
T ethernet | Ethernet (IEEE 802.3) | ईथरनेट (IEEE 802.3)
S frame_format | Ethernet Frame Format | ईथरनेट फ्रेम प्रारूप
S mac_addressing | MAC Addressing (Unicast, Multicast, Broadcast) | MAC एड्रेसिंग (यूनिकास्ट, मल्टीकास्ट, ब्रॉडकास्ट)
S generations | Standard, Fast, Gigabit and 10G Ethernet | स्टैंडर्ड, फास्ट, गीगाबिट और 10G ईथरनेट
S cabling_standards | Cabling Standards (10BASE-T, 100BASE-TX, 1000BASE-T) | केबलिंग मानक (10BASE-T, 100BASE-TX, 1000BASE-T)
T other_lans | Other LAN Standards | अन्य LAN मानक
S token_ring | Token Ring (IEEE 802.5) | टोकन रिंग (IEEE 802.5)
S fddi | FDDI | FDDI (फाइबर वितरित डेटा इंटरफ़ेस)
S ieee_802 | IEEE 802 Family Overview | IEEE 802 परिवार का अवलोकन
T lan_switching | LAN Switching | LAN स्विचिंग
S bridges | Bridges and Transparent Bridging | ब्रिज और ट्रांसपेरेंट ब्रिजिंग
S learning_switch | Learning Switches and the MAC Address Table | लर्निंग स्विच और MAC पता तालिका
S stp | Spanning Tree Protocol (STP) | स्पैनिंग ट्री प्रोटोकॉल (STP)
S domains | Collision Domains and Broadcast Domains | कोलिज़न डोमेन और ब्रॉडकास्ट डोमेन
S switching_methods | Store-and-Forward vs Cut-Through Switching | स्टोर-एंड-फॉरवर्ड बनाम कट-थ्रू स्विचिंग
T vlan | Virtual LANs (VLANs) | वर्चुअल LAN (VLAN)
S concept | VLAN Concept and Benefits | VLAN अवधारणा और लाभ
S tagging_trunking | VLAN Tagging (IEEE 802.1Q) and Trunking | VLAN टैगिंग (IEEE 802.1Q) और ट्रंकिंग
S inter_vlan | Inter-VLAN Routing | इंटर-VLAN रूटिंग

C network_layer | Network Layer and IP Addressing | नेटवर्क परत और IP एड्रेसिंग | -
T basics | Network Layer Basics | नेटवर्क परत की मूल बातें
S functions | Functions of the Network Layer | नेटवर्क परत के कार्य
S datagram_vc | Datagram vs Virtual-Circuit Networks | डेटाग्राम बनाम वर्चुअल-सर्किट नेटवर्क
S forwarding | Packet Forwarding | पैकेट अग्रेषण
T ipv4 | IPv4 Protocol | IPv4 प्रोटोकॉल
S header | IPv4 Header Format | IPv4 हेडर प्रारूप
S fragmentation | Fragmentation and Reassembly | विखंडन और पुनर्संयोजन
S ttl_options | TTL and Options | TTL और विकल्प
T ipv4_addressing | IPv4 Addressing | IPv4 एड्रेसिंग
S notation | Dotted-Decimal and Binary Notation | डॉटेड-डेसिमल और बाइनरी संकेतन
S classful | Classful Addressing (Classes A–E) | क्लासफुल एड्रेसिंग (क्लास A–E)
S private_special | Private and Special Addresses (Loopback, Broadcast) | निजी और विशेष पते (लूपबैक, ब्रॉडकास्ट)
S address_calculation | Network, Host and Broadcast Address Calculation | नेटवर्क, होस्ट और ब्रॉडकास्ट पते की गणना
T subnetting | Subnetting and CIDR | सबनेटिंग और CIDR
S subnet_mask | Subnet Mask | सबनेट मास्क
S subnetting_numericals | Subnetting Numericals | सबनेटिंग संख्यात्मक प्रश्न
S vlsm | Variable Length Subnet Masking (VLSM) | परिवर्तनीय लंबाई सबनेट मास्किंग (VLSM)
S cidr_supernetting | CIDR and Supernetting (Route Aggregation) | CIDR और सुपरनेटिंग (रूट एकत्रीकरण)
T ipv6 | IPv6 | IPv6 (इंटरनेट प्रोटोकॉल संस्करण 6)
S address_format | IPv6 Address Format and Notation | IPv6 पता प्रारूप और संकेतन
S address_types | IPv6 Address Types (Unicast, Multicast, Anycast) | IPv6 पता प्रकार (यूनिकास्ट, मल्टीकास्ट, एनीकास्ट)
S header | IPv6 Header | IPv6 हेडर
S ipv4_vs_ipv6 | IPv4 vs IPv6 | IPv4 बनाम IPv6
S transition | Transition Mechanisms (Dual Stack, Tunnelling, NAT64) | संक्रमण तंत्र (ड्यूल स्टैक, टनलिंग, NAT64)
T support_protocols | Address Mapping and Support Protocols | पता मैपिंग और सहायक प्रोटोकॉल
S arp | ARP (Address Resolution Protocol) | ARP (पता समाधान प्रोटोकॉल)
S rarp | RARP | RARP (रिवर्स पता समाधान प्रोटोकॉल)
S dhcp | DHCP | DHCP (डायनेमिक होस्ट विन्यास प्रोटोकॉल)
S icmp | ICMP (Messages, ping, traceroute) | ICMP (संदेश, ping, traceroute)
S igmp | IGMP | IGMP (इंटरनेट समूह प्रबंधन प्रोटोकॉल)
S nat_pat | NAT and PAT | NAT और PAT

C routing | Routing and Routing Protocols | रूटिंग और रूटिंग प्रोटोकॉल | -
T basics | Routing Basics | रूटिंग की मूल बातें
S routing_vs_forwarding | Routing vs Forwarding | रूटिंग बनाम फॉरवर्डिंग
S routing_table | Routing Table Structure | रूटिंग तालिका की संरचना
S static_dynamic | Static vs Dynamic Routing | स्थैतिक बनाम गतिशील रूटिंग
S default_route | Default Route | डिफ़ॉल्ट रूट
S metrics | Administrative Distance and Metrics | प्रशासनिक दूरी और मेट्रिक्स
T algorithms | Routing Algorithms | रूटिंग एल्गोरिद्म
S dijkstra | Dijkstra's Shortest Path Algorithm | डाइक्स्ट्रा का लघुतम पथ एल्गोरिद्म
S bellman_ford | Bellman-Ford Algorithm | बेलमैन-फोर्ड एल्गोरिद्म
S flooding | Flooding | फ्लडिंग
S hierarchical | Hierarchical Routing | पदानुक्रमित रूटिंग
S broadcast_multicast | Broadcast and Multicast Routing | ब्रॉडकास्ट और मल्टीकास्ट रूटिंग
T distance_vector | Distance Vector Routing | डिस्टेंस वेक्टर रूटिंग
S algorithm | Distance Vector Algorithm | डिस्टेंस वेक्टर एल्गोरिद्म
S count_to_infinity | Count-to-Infinity Problem | काउंट-टू-इन्फिनिटी समस्या
S split_horizon | Split Horizon and Poison Reverse | स्प्लिट होराइज़न और पॉइज़न रिवर्स
S rip | RIP (v1 and v2) | RIP (v1 और v2)
T link_state | Link State Routing | लिंक स्टेट रूटिंग
S algorithm | Link State Algorithm | लिंक स्टेट एल्गोरिद्म
S ospf | OSPF (Areas, LSAs, Cost) | OSPF (क्षेत्र, LSA, लागत)
S is_is | IS-IS | IS-IS (इंटरमीडिएट सिस्टम से इंटरमीडिएट सिस्टम)
T inter_domain | Path Vector and Inter-domain Routing | पाथ वेक्टर और अंतर-डोमेन रूटिंग
S autonomous_systems | Autonomous Systems | स्वायत्त प्रणालियाँ (AS)
S bgp | BGP Basics | BGP की मूल बातें
S igp_egp | IGP vs EGP | IGP बनाम EGP
T router_concepts | Router Concepts | राउटर अवधारणाएँ
S architecture | Router Architecture | राउटर आर्किटेक्चर
S longest_prefix | Longest Prefix Match | सबसे लंबा प्रीफ़िक्स मिलान
S congestion | Congestion at the Network Layer | नेटवर्क परत पर भीड़ (कंजेशन)

C transport | Transport Layer – TCP and UDP | ट्रांसपोर्ट परत – TCP और UDP | -
T basics | Transport Layer Basics | ट्रांसपोर्ट परत की मूल बातें
S process_delivery | Process-to-Process Delivery | प्रक्रिया-से-प्रक्रिया वितरण
S port_numbers | Port Numbers (Well-known, Registered, Dynamic) | पोर्ट संख्याएँ (वेल-नोन, पंजीकृत, गतिशील)
S mux_demux | Multiplexing and Demultiplexing | मल्टीप्लेक्सिंग और डीमल्टीप्लेक्सिंग
S sockets | Sockets and Socket Addresses | सॉकेट और सॉकेट पते
T udp | UDP (User Datagram Protocol) | UDP (यूज़र डेटाग्राम प्रोटोकॉल)
S header | UDP Header Format | UDP हेडर प्रारूप
S features_applications | Features and Applications of UDP | UDP की विशेषताएँ और अनुप्रयोग
S checksum | UDP Checksum | UDP चेकसम
T tcp | TCP (Transmission Control Protocol) | TCP (ट्रांसमिशन कंट्रोल प्रोटोकॉल)
S features | TCP Features | TCP की विशेषताएँ
S segment_header | TCP Segment Header | TCP सेगमेंट हेडर
S three_way_handshake | Three-Way Handshake | थ्री-वे हैंडशेक
S termination | Connection Termination | कनेक्शन समापन
S state_diagram | TCP State Transition Diagram | TCP अवस्था संक्रमण आरेख
S seq_ack | Sequence and Acknowledgement Numbers | अनुक्रम और पावती संख्याएँ
T tcp_flow_error | TCP Flow and Error Control | TCP प्रवाह और त्रुटि नियंत्रण
S sliding_window | Sliding Window in TCP | TCP में स्लाइडिंग विंडो
S timers | Retransmission Timers (RTO, RTT Estimation) | पुनःप्रेषण टाइमर (RTO, RTT अनुमान)
S silly_window | Silly Window Syndrome | सिली विंडो सिंड्रोम
S nagle | Nagle's Algorithm | नेगल का एल्गोरिद्म
T congestion | Congestion Control | भीड़ (कंजेशन) नियंत्रण
S causes | Causes of Congestion | भीड़ के कारण
S slow_start | Slow Start and Congestion Avoidance | स्लो स्टार्ट और कंजेशन अवॉयडेंस
S fast_retransmit | Fast Retransmit and Fast Recovery | फास्ट रीट्रांसमिट और फास्ट रिकवरी
S leaky_token_bucket | Leaky Bucket and Token Bucket | लीकी बकेट और टोकन बकेट
S numericals | Congestion Control Numericals | कंजेशन नियंत्रण संख्यात्मक प्रश्न
T other_qos | Other Transport Protocols and QoS | अन्य ट्रांसपोर्ट प्रोटोकॉल और QoS
S sctp | SCTP | SCTP (स्ट्रीम कंट्रोल ट्रांसमिशन प्रोटोकॉल)
S tcp_vs_udp | TCP vs UDP | TCP बनाम UDP
S qos_parameters | QoS Parameters | QoS पैरामीटर
S intserv_diffserv | Integrated and Differentiated Services | इंटीग्रेटेड और डिफरेंशिएटेड सेवाएँ

C application | Application Layer and Network Protocols | एप्लिकेशन परत और नेटवर्क प्रोटोकॉल | -
T basics | Application Layer Basics | एप्लिकेशन परत की मूल बातें
S client_server_p2p | Client-Server and P2P Applications | क्लाइंट-सर्वर और P2P अनुप्रयोग
S paradigms | Application Layer Paradigms | एप्लिकेशन परत के प्रतिमान
T dns | DNS (Domain Name System) | DNS (डोमेन नाम प्रणाली)
S name_space | Domain Name Space and Hierarchy | डोमेन नाम स्थान और पदानुक्रम
S resolution | Iterative and Recursive Resolution | पुनरावृत्त और पुनरावर्ती समाधान
S records | DNS Records | DNS रिकॉर्ड
S tlds | Top-level Domains | शीर्ष-स्तरीय डोमेन
T web_http | Web and HTTP | वेब और HTTP
S www_urls | World Wide Web and URLs | वर्ल्ड वाइड वेब और URL
S request_response | HTTP Request and Response | HTTP अनुरोध और प्रतिक्रिया
S methods_status | HTTP Methods and Status Codes | HTTP मेथड और स्टेटस कोड
S persistent | Persistent vs Non-persistent Connections | स्थायी बनाम अस्थायी कनेक्शन
S cookies | Cookies | कुकीज़
S caching_proxy | Web Caching and Proxy Servers | वेब कैशिंग और प्रॉक्सी सर्वर
S https | HTTPS | HTTPS (सुरक्षित HTTP)
T email | Electronic Mail | इलेक्ट्रॉनिक मेल
S architecture | Email Architecture | ईमेल आर्किटेक्चर
S smtp | SMTP | SMTP (सरल मेल स्थानांतरण प्रोटोकॉल)
S pop3 | POP3 | POP3 (पोस्ट ऑफ़िस प्रोटोकॉल 3)
S imap | IMAP | IMAP (इंटरनेट संदेश एक्सेस प्रोटोकॉल)
S mime | MIME | MIME (बहुउद्देशीय इंटरनेट मेल विस्तार)
T file_remote | File Transfer and Remote Access | फ़ाइल स्थानांतरण और रिमोट एक्सेस
S ftp | FTP | FTP (फ़ाइल स्थानांतरण प्रोटोकॉल)
S tftp | TFTP | TFTP (सरल फ़ाइल स्थानांतरण प्रोटोकॉल)
S telnet | Telnet | टेलनेट
S ssh | SSH | SSH (सुरक्षित शेल)
T management | Network Management and Other Protocols | नेटवर्क प्रबंधन और अन्य प्रोटोकॉल
S snmp | SNMP | SNMP (सरल नेटवर्क प्रबंधन प्रोटोकॉल)
S ntp | NTP | NTP (नेटवर्क समय प्रोटोकॉल)
S port_reference | Well-known Port Numbers Reference | प्रमुख पोर्ट संख्याओं की सूची
T p2p_multimedia | Peer-to-Peer and Multimedia | पीयर-टू-पीयर और मल्टीमीडिया
S p2p_sharing | P2P File Sharing (BitTorrent) | P2P फ़ाइल साझाकरण (BitTorrent)
S streaming_voip | Streaming and VoIP Basics | स्ट्रीमिंग और VoIP की मूल बातें

C security | Network Security | नेटवर्क सुरक्षा | -
T fundamentals | Security Fundamentals | सुरक्षा के मूल तत्व
S cia | Security Goals (Confidentiality, Integrity, Availability) | सुरक्षा लक्ष्य (गोपनीयता, अखंडता, उपलब्धता)
S services_mechanisms | Security Services and Mechanisms | सुरक्षा सेवाएँ और तंत्र
S passive_active | Passive and Active Attacks | निष्क्रिय और सक्रिय हमले
T attacks | Network Attacks | नेटवर्क हमले
S malware | Malware (Virus, Worm, Trojan, Ransomware) | मैलवेयर (वायरस, वर्म, ट्रोजन, रैनसमवेयर)
S phishing | Phishing and Social Engineering | फ़िशिंग और सोशल इंजीनियरिंग
S dos_ddos | DoS and DDoS Attacks | DoS और DDoS हमले
S mitm | Man-in-the-Middle Attack | मैन-इन-द-मिडल हमला
S spoofing | Spoofing (IP, ARP, DNS) | स्पूफ़िंग (IP, ARP, DNS)
S sniffing_hijacking | Sniffing and Session Hijacking | स्निफ़िंग और सेशन हाइजैकिंग
T cryptography | Cryptography Basics | क्रिप्टोग्राफी की मूल बातें
S symmetric | Symmetric Key Cryptography (DES, AES) | सममित कुंजी क्रिप्टोग्राफी (DES, AES)
S asymmetric | Asymmetric Key Cryptography (RSA) | असममित कुंजी क्रिप्टोग्राफी (RSA)
S diffie_hellman | Diffie-Hellman Key Exchange | डिफी-हेलमैन कुंजी विनिमय
S hash | Hash Functions (MD5, SHA) | हैश फ़ंक्शन (MD5, SHA)
S digital_signature | Digital Signatures | डिजिटल हस्ताक्षर
S certificates_pki | Digital Certificates and PKI | डिजिटल प्रमाणपत्र और PKI
T protocols | Security Protocols | सुरक्षा प्रोटोकॉल
S ssl_tls | SSL/TLS | SSL/TLS (सुरक्षित सॉकेट परत / ट्रांसपोर्ट परत सुरक्षा)
S ipsec | IPSec (AH, ESP; Transport and Tunnel Mode) | IPSec (AH, ESP; ट्रांसपोर्ट और टनल मोड)
S vpn | Virtual Private Network (VPN) | वर्चुअल प्राइवेट नेटवर्क (VPN)
S kerberos | Kerberos | केरबरोस
T defence | Network Defence | नेटवर्क रक्षा
S firewalls | Firewalls (Packet Filter, Stateful, Application Gateway) | फ़ायरवॉल (पैकेट फ़िल्टर, स्टेटफुल, एप्लिकेशन गेटवे)
S proxy | Proxy Servers | प्रॉक्सी सर्वर
S ids_ips | IDS and IPS | IDS और IPS
S dmz | DMZ (Demilitarized Zone) | DMZ (डिमिलिटराइज़्ड ज़ोन)
S acl | Access Control Lists | एक्सेस कंट्रोल लिस्ट

C wireless | Wireless and Mobile Networks | वायरलेस और मोबाइल नेटवर्क | -
T fundamentals | Wireless Fundamentals | वायरलेस के मूल तत्व
S link_characteristics | Characteristics of Wireless Links | वायरलेस लिंक की विशेषताएँ
S hidden_exposed | Hidden and Exposed Terminal Problems | हिडन और एक्सपोज़्ड टर्मिनल समस्याएँ
S modes | Infrastructure vs Ad hoc Mode | इन्फ्रास्ट्रक्चर बनाम एड-हॉक मोड
T wlan_80211 | Wireless LAN (IEEE 802.11) | वायरलेस LAN (IEEE 802.11)
S architecture | 802.11 Architecture (BSS, ESS, Access Point) | 802.11 आर्किटेक्चर (BSS, ESS, एक्सेस पॉइंट)
S mac | 802.11 MAC (CSMA/CA, RTS/CTS) | 802.11 MAC उप-परत (CSMA/CA, RTS/CTS)
S standards | 802.11 Standards (a/b/g/n/ac/ax) | 802.11 मानक (a/b/g/n/ac/ax)
S wifi_security | Wi-Fi Security (WEP, WPA, WPA2, WPA3) | वाई-फ़ाई सुरक्षा (WEP, WPA, WPA2, WPA3)
T short_range | Short-range Wireless | लघु-दूरी वायरलेस
S bluetooth | Bluetooth (Piconet, Scatternet) | ब्लूटूथ (पिकोनेट, स्कैटरनेट)
S zigbee | Zigbee | ज़िगबी
S rfid_nfc | RFID and NFC | RFID और NFC
T cellular | Cellular Networks | सेलुलर नेटवर्क
S cellular_concept | Cells, Frequency Reuse and Handoff | सेल, आवृत्ति पुनःउपयोग और हैंडऑफ़
S generations | Generations of Mobile Networks (1G to 5G) | मोबाइल नेटवर्क की पीढ़ियाँ (1G से 5G)
S gsm | GSM Architecture | GSM आर्किटेक्चर
S cdma | CDMA Basics | CDMA की मूल बातें
S lte_5g | 4G LTE and 5G Features | 4G LTE और 5G की विशेषताएँ
T mobile_other | Mobile IP and Other Wireless Networks | मोबाइल IP और अन्य वायरलेस नेटवर्क
S mobile_ip | Mobile IP (Home Agent, Foreign Agent) | मोबाइल IP (होम एजेंट, फ़ॉरेन एजेंट)
S wimax | WiMAX (IEEE 802.16) | WiMAX ब्रॉडबैंड वायरलेस (IEEE 802.16)
S satellite_networks | Satellite Networks (GEO, MEO, LEO) | उपग्रह नेटवर्क (GEO, MEO, LEO)
S manet_wsn | MANET and Wireless Sensor Networks | MANET और वायरलेस सेंसर नेटवर्क

C devices_advanced | Network Devices, Troubleshooting and Advanced Concepts | नेटवर्क उपकरण, समस्या निवारण और उन्नत अवधारणाएँ | -
T devices | Network Devices | नेटवर्क उपकरण
S nic | Network Interface Card (NIC) | नेटवर्क इंटरफ़ेस कार्ड (NIC)
S repeater_hub | Repeater and Hub | रिपीटर और हब
S modem | Modem | मॉडेम
S bridge_switch | Bridge and Switch | ब्रिज और स्विच
S router | Router | राउटर
S gateway | Gateway | गेटवे
S layer3_switch | Layer-3 Switch | लेयर-3 स्विच
S access_point | Access Point | एक्सेस पॉइंट
S devices_by_layer | Network Devices and Their OSI Layers | नेटवर्क उपकरण और उनकी OSI परतें
T commands | Network Commands and Tools | नेटवर्क कमांड और टूल
S ping | ping | ping कमांड
S traceroute | traceroute / tracert | traceroute / tracert कमांड
S ipconfig | ipconfig / ifconfig | ipconfig / ifconfig कमांड
S netstat | netstat | netstat कमांड
S nslookup_dig | nslookup / dig | nslookup / dig कमांड
S arp_command | arp Command | arp कमांड
S wireshark | Wireshark (Packet Analysis) | वायरशार्क (पैकेट विश्लेषण)
T troubleshooting | Network Troubleshooting | नेटवर्क समस्या निवारण
S methodology | Layer-by-layer Troubleshooting Methodology | परत-दर-परत समस्या निवारण पद्धति
S connectivity | Common Connectivity Problems | सामान्य कनेक्टिविटी समस्याएँ
S ip_dns_problems | IP Conflict and DNS Problems | IP टकराव और DNS समस्याएँ
S latency_loss | Latency and Packet Loss Diagnosis | विलंबता और पैकेट हानि का निदान
T advanced | Advanced Networking Concepts | उन्नत नेटवर्किंग अवधारणाएँ
S sdn | Software-Defined Networking (SDN) | सॉफ़्टवेयर-परिभाषित नेटवर्किंग (SDN)
S nfv | Network Function Virtualisation (NFV) | नेटवर्क फ़ंक्शन वर्चुअलाइज़ेशन (NFV)
S cdn | Content Delivery Networks (CDN) | कंटेंट डिलीवरी नेटवर्क (CDN)
S overlay | Network Virtualisation and Overlays (VXLAN) | नेटवर्क वर्चुअलाइज़ेशन और ओवरले (VXLAN)
S mpls | MPLS | MPLS (मल्टीप्रोटोकॉल लेबल स्विचिंग)
S sd_wan | SD-WAN | SD-WAN (सॉफ़्टवेयर-परिभाषित WAN)
T iot_cloud | IoT, Data Centre and Cloud Networking | IoT, डेटा सेंटर और क्लाउड नेटवर्किंग
S iot | IoT Networking | IoT नेटवर्किंग
S data_centre | Data Centre Networking | डेटा सेंटर नेटवर्किंग
S cloud | Cloud Networking Basics | क्लाउड नेटवर्किंग की मूल बातें
T design_admin | Network Design and Administration | नेटवर्क डिज़ाइन और प्रशासन
S hierarchical_design | Hierarchical Design (Core, Distribution, Access) | पदानुक्रमित डिज़ाइन (कोर, डिस्ट्रीब्यूशन, एक्सेस)
S redundancy_lb | Redundancy and Load Balancing | अतिरेकता और लोड बैलेंसिंग
S documentation_monitoring | Network Documentation and Monitoring | नेटवर्क दस्तावेज़ीकरण और निगरानी
`;

/** Old professional_it node → new node(s). `exact` = same scope; `partial` = new node covers more. */
export const CN_LEGACY = {
  'pk.computer_networks': { to: ['cn'], match: 'partial' },
  'pk.computer_networks.layering': { to: ['cn.models'], match: 'partial' },
  'pk.computer_networks.layering.osi_tcpip': { to: ['cn.models.osi_model', 'cn.models.tcpip_model'], match: 'partial' },
  'pk.computer_networks.layering.switching': { to: ['cn.models.switching'], match: 'exact' },
  'pk.computer_networks.data_link': { to: ['cn.data_link'], match: 'partial' },
  'pk.computer_networks.data_link.framing': { to: ['cn.data_link.basics.framing'], match: 'exact' },
  'pk.computer_networks.data_link.error_detection': { to: ['cn.data_link.error_detection'], match: 'exact' },
  'pk.computer_networks.data_link.mac': { to: ['cn.mac_ethernet.multiple_access'], match: 'exact' },
  'pk.computer_networks.data_link.ethernet_bridging': { to: ['cn.mac_ethernet.ethernet', 'cn.mac_ethernet.lan_switching'], match: 'partial' },
  'pk.computer_networks.data_link.flow_control': { to: ['cn.data_link.arq'], match: 'exact' },
  'pk.computer_networks.network_layer': { to: ['cn.network_layer'], match: 'partial' },
  'pk.computer_networks.network_layer.routing': { to: ['cn.routing.algorithms'], match: 'exact' },
  'pk.computer_networks.network_layer.ipv4': { to: ['cn.network_layer.ipv4'], match: 'exact' },
  'pk.computer_networks.network_layer.subnetting': { to: ['cn.network_layer.subnetting'], match: 'exact' },
  'pk.computer_networks.network_layer.arp_dhcp_icmp': { to: ['cn.network_layer.support_protocols'], match: 'exact' },
  'pk.computer_networks.transport_layer': { to: ['cn.transport'], match: 'partial' },
  'pk.computer_networks.transport_layer.udp_tcp': { to: ['cn.transport.tcp', 'cn.transport.udp'], match: 'partial' },
  'pk.computer_networks.transport_layer.tcp_flow': { to: ['cn.transport.congestion', 'cn.transport.tcp_flow_error'], match: 'partial' },
  'pk.computer_networks.transport_layer.sockets': { to: ['cn.transport.basics.sockets'], match: 'exact' },
  'pk.computer_networks.application_layer': { to: ['cn.application'], match: 'partial' },
  'pk.computer_networks.application_layer.app_protocols': { to: ['cn.application'], match: 'partial' },
};

/** Cross-links (no move, no copy). */
export const CN_CROSS_LINKS = { 'pk.information_security.network_security': ['cn.security'] };

/** Chapter slugs in order (exam mappings). */
export const CN_CHAPTERS = [...COMPUTER_NETWORKS.matchAll(/^C ([a-z0-9_]+) \|/gm)].map((m) => m[1]);
