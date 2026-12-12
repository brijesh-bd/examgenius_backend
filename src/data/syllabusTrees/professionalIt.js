/**
 * Professional Knowledge (IT) — IBPS SO IT Officer and IBPS RRB Officer
 * Scale-II (IT). Format: see engine.js. Prefix pk.
 *
 * Part A follows the sections of the official GATE CS/IT syllabus (the
 * baseline the product team chose; IBPS itself prints no topic list, so for
 * IBPS every chapter here is 'supplementary' — see ./bankExams.js).
 * Part B adds Banking-IT specialisation chapters (recommended coverage).
 *
 * Patterns (question categories for AI generation; children inherit):
 *   conceptual  — definition / property / which-statement-is-true
 *   numerical   — compute a value (NAT-style)
 *   trace       — trace code / algorithm / automaton output
 *   design      — choose a design / query / configuration
 */
const C = 'conceptual';
const N = 'numerical';
const T = 'trace';
const DZ = 'design';

export const PROFESSIONAL_IT = String.raw`
C engineering_mathematics | Engineering Mathematics | इंजीनियरिंग गणित | -
T discrete_math | Discrete Mathematics | असतत गणित | ${C}; ${N}
S propositional_logic | Propositional and First-order Logic | प्रस्तावात्मक और प्रथम-क्रम तर्क
M connectives | Connectives, Truth Tables, Tautology | संयोजक, सत्यता सारणी, पुनरुक्ति
M equivalence | Logical Equivalence and Normal Forms | तार्किक तुल्यता और सामान्य रूप
M quantifiers | Predicates and Quantifiers | विधेय और परिमाणक
M inference_rules | Rules of Inference | अनुमान के नियम
S sets_relations | Sets, Relations and Functions | समुच्चय, संबंध और फलन
M set_operations | Set Operations and Power Set | समुच्चय संक्रियाएँ और घात समुच्चय
M relation_properties | Reflexive, Symmetric, Transitive; Equivalence Relations | स्वतुल्य, सममित, संक्रामक; तुल्यता संबंध
M functions | Injective, Surjective, Bijective; Composition | एकैकी, आच्छादक, एकैकी-आच्छादक; संयोजन
M posets_lattices | Partial Orders and Lattices | आंशिक क्रम और जालक
S monoids_groups | Monoids and Groups | मोनॉइड और समूह
M group_axioms | Group Axioms, Subgroups, Cyclic Groups | समूह अभिगृहीत, उपसमूह, चक्रीय समूह
S graph_theory | Graph Theory | ग्राफ सिद्धांत
M connectivity | Connectivity, Paths and Cycles | संयोजकता, पथ और चक्र
M matching | Matching | मिलान
M colouring | Graph Colouring and Chromatic Number | ग्राफ रंगाई और वर्णिक संख्या
M euler_hamilton | Euler and Hamiltonian Graphs; Planarity | ऑयलर और हैमिल्टनी ग्राफ; समतलता
S combinatorics | Combinatorics | संयोजिकी
M counting | Counting, Permutations and Combinations | गणना, क्रमचय और संचय
M recurrence | Recurrence Relations | पुनरावृत्ति संबंध
M generating_functions | Generating Functions | जनक फलन
M pigeonhole_ie | Pigeonhole and Inclusion–Exclusion | कबूतरखाना और समावेश–अपवर्जन
T linear_algebra | Linear Algebra | रैखिक बीजगणित | ${C}; ${N}
M matrices | Matrices and Determinants | आव्यूह और सारणिक
M linear_systems | Systems of Linear Equations; Rank | रैखिक समीकरण निकाय; कोटि
M eigen | Eigenvalues and Eigenvectors | आइगेन मान और आइगेन सदिश
M lu | LU Decomposition | एलयू अपघटन
T calculus | Calculus | कलन | ${N}
M limits_continuity | Limits, Continuity and Differentiability | सीमा, सांतत्य और अवकलनीयता
M maxima_minima | Maxima and Minima | उच्चिष्ठ और निम्निष्ठ
M mean_value | Mean Value Theorem | माध्य मान प्रमेय
M integration | Integration | समाकलन
T probability_statistics | Probability and Statistics | प्रायिकता और सांख्यिकी | ${N}
M random_variables | Random Variables | यादृच्छिक चर
M distributions | Uniform, Normal, Exponential, Poisson, Binomial | समान, सामान्य, घातांकी, प्वासों, द्विपद बंटन
M mean_median_mode | Mean, Median, Mode and Standard Deviation | माध्य, माध्यिका, बहुलक और मानक विचलन
M conditional_bayes | Conditional Probability and Bayes' Theorem | सप्रतिबंध प्रायिकता और बेज़ प्रमेय

C digital_logic | Digital Logic | डिजिटल लॉजिक | professional_it.digital_logic
T introduction | Introduction to Digital Logic | Digital Logic का परिचय | ${C}
M analog_digital | Analog vs Digital Signals | Analog बनाम Digital Signals
M logic_levels | Digital Systems and Logic Levels | Digital Systems और Logic Levels
M basic_components | Basic Digital Components | मूल Digital Components
M binary_information | Binary Information and Digital Representation | Binary Information और Digital Representation
T number_representation | Number Systems and Conversion | Number Systems और Conversion | ${N}; ${C}
M bases | Binary, Decimal, Octal and Hexadecimal | Binary, Decimal, Octal और Hexadecimal
M conversion | Number System Conversion | Number System Conversion की विधियाँ
M binary_arithmetic | Binary Arithmetic | Binary Arithmetic की मूल संक्रियाएँ
M complements | 1's and 2's Complement | 1's और 2's Complement
M signed_unsigned | Signed and Unsigned Numbers | Signed और Unsigned Numbers
M fixed_float | Fixed and Floating Point (IEEE 754) | स्थिर और चल बिंदु (आईईईई 754)
T arithmetic_codes | Binary Arithmetic and Codes | Binary Arithmetic और Codes | ${N}; ${C}
M add_subtract | Binary Addition and Subtraction | Binary Addition और Subtraction
M multiply_divide | Binary Multiplication and Division | Binary Multiplication और Division
M bcd | BCD Code | BCD Code और उसका उपयोग
M gray | Gray Code | Gray Code और उसका रूपांतरण
M excess_3 | Excess-3 Code | Excess-3 Code और उसका रूपांतरण
M ascii_ebcdic | ASCII and EBCDIC | ASCII और EBCDIC
M error_detection | Error Detection Codes | Error Detection Codes (Parity, Hamming आदि)
T logic_gates | Logic Gates | Logic Gates और उनके प्रकार | ${C}; ${T}
M and_or_not | AND, OR, NOT | AND, OR, NOT Gates की कार्यप्रणाली
M nand_nor | NAND and NOR | NAND और NOR
M xor_xnor | XOR and XNOR | XOR और XNOR
M universal_gates | Universal Gates | Universal Gates (NAND और NOR)
M truth_tables | Truth Tables | Truth Tables बनाना और पढ़ना
M gate_implementation | Logic Gate Implementation | Logic Gates से Implementation
T boolean_algebra | Boolean Algebra | Boolean Algebra के नियम और प्रमेय | ${C}; ${N}
M variables_expressions | Boolean Variables and Expressions | Boolean Variables और Expressions
M laws | Boolean Laws and Identities | Boolean Laws और Identities
M de_morgan | De Morgan's Theorems | De Morgan's Theorems (प्रमेय)
M duality | Principle of Duality | Duality का सिद्धांत
M simplification | Boolean Expression Simplification | Boolean Expression का Simplification
M sop_pos | SOP and POS Forms | SOP और POS Forms
M minimisation | Minimisation and K-maps | न्यूनीकरण और के-मैप
T boolean_minimisation | Boolean Function Simplification | Boolean Function Simplification की विधियाँ | ${N}; ${C}
M karnaugh_maps | Karnaugh Maps | Karnaugh Maps (K-Map) का परिचय
M kmap_2_3_4 | 2, 3 and 4 Variable K-Maps | 2, 3 और 4 Variable K-Maps
M minterms_maxterms | Minterms and Maxterms | Minterms और Maxterms
M dont_care | Don't Care Conditions | Don't Care Conditions का उपयोग
M prime_implicants | Prime and Essential Prime Implicants | Prime और Essential Prime Implicants
T combinational | Combinational Logic Circuits | Combinational Logic Circuits की डिज़ाइन | ${C}; ${T}
M adders | Half and Full Adder | Half और Full Adder
M subtractors | Half and Full Subtractor | Half और Full Subtractor
M parallel_adder | Parallel Binary Adder | Parallel Binary Adder की संरचना
M comparators | Magnitude Comparator | Magnitude Comparator की संरचना
M encoder_decoder | Encoder and Decoder | Encoder और Decoder
M mux_demux | Multiplexer and Demultiplexer | Multiplexer और Demultiplexer
M code_converters | Code Converters | Code Converters की संरचना
M mux_decoder | Multiplexers, Decoders, Encoders | मल्टीप्लेक्सर, डिकोडर, एनकोडर
T sequential | Sequential Logic Circuits | Sequential Logic Circuits और Flip-Flops | ${C}; ${T}
M comb_vs_seq | Combinational vs Sequential | Combinational बनाम Sequential
M latches | Latches | Latches और उनके प्रकार
M flip_flops | SR, JK, D and T Flip-Flops | SR, JK, D और T Flip-Flops
M excitation_tables | Truth and Excitation Tables | Truth और Excitation Tables
M race_around | Race Around Condition | Race Around Condition और उसका समाधान
M master_slave | Master-Slave Flip-Flop | Master-Slave Flip-Flop की कार्यप्रणाली
M ff_conversion | Flip-Flop Conversion | Flip-Flop Conversion की विधि
M counters | Counters (Synchronous / Asynchronous) | गणक (समकालिक / असमकालिक)
M registers | Shift Registers | शिफ्ट रजिस्टर
M fsm | Finite State Machines (Moore / Mealy) | परिमित अवस्था मशीन (मूर / मीली)
T registers | Registers and Shift Registers | Registers और Shift Registers | ${C}; ${T}
M register_basics | Registers | Registers की मूल बातें
M shift_types | SISO, SIPO, PISO and PIPO | SISO, SIPO, PISO और PIPO
M bidirectional | Bidirectional Shift Registers | Bidirectional Shift Registers की कार्यप्रणाली
M universal | Universal Shift Registers | Universal Shift Registers की कार्यप्रणाली
M applications | Register Applications | Registers के अनुप्रयोग
T counters | Counters | Counters और उनके प्रकार | ${C}; ${T}; ${N}
M ripple | Asynchronous (Ripple) Counters | Asynchronous (Ripple) Counters की कार्यप्रणाली
M synchronous | Synchronous Counters | Synchronous Counters की कार्यप्रणाली
M up_down | Up and Down Counters | Up और Down Counters
M mod_n | Mod-N Counters | Mod-N Counters की डिज़ाइन
M ring | Ring Counter | Ring Counter की कार्यप्रणाली
M johnson | Johnson Counter | Johnson Counter की कार्यप्रणाली
M counter_design | Counter Design | Counter Design की विधि
T logic_families | Logic Families and Digital ICs | Logic Families और Digital ICs | ${C}; ${N}
M ttl_cmos | TTL and CMOS | TTL और CMOS
M ecl | ECL | ECL (Emitter Coupled Logic) की विशेषताएँ
M fan_in_out | Fan-in and Fan-out | Fan-in और Fan-out
M propagation_delay | Propagation Delay | Propagation Delay की गणना
M noise_margin | Noise Margin | Noise Margin की गणना
M power_dissipation | Power Dissipation | Power Dissipation की गणना
M ic_logic_levels | Logic Levels | ICs के Logic Levels
T logic_design | Digital Logic Design | Digital Logic Design की प्रक्रिया | ${DZ}; ${T}
M circuit_design | Logic Circuit Design | Logic Circuit Design के चरण
M state_tables | State Tables and State Diagrams | State Tables और State Diagrams
M fsm | Finite State Machines | Finite State Machines (FSM) का परिचय
M mealy_moore | Mealy and Moore Machines | Mealy और Moore Machines
M state_reduction | State Reduction and Assignment | State Reduction और Assignment
T memory_pld | Memory and Programmable Logic Devices | Memory और Programmable Logic Devices | ${C}; ${N}
M ram_rom | RAM and ROM | RAM और ROM
M sram_dram | SRAM and DRAM | SRAM और DRAM
M prom_eprom | PROM, EPROM and EEPROM | PROM, EPROM और EEPROM
M pla_pal | PLA and PAL | PLA और PAL
M fpga | FPGA Basics | FPGA की मूल बातें
M memory_organization | Memory Organization | Memory Organization की संरचना
T adc_dac | ADC, DAC and Advanced Concepts | ADC, DAC और Advanced Concepts | ${C}; ${N}
M adc | Analog to Digital Converter | Analog to Digital Converter (ADC) की कार्यप्रणाली
M dac | Digital to Analog Converter | Digital to Analog Converter (DAC) की कार्यप्रणाली
M sampling | Sampling and Quantization | Sampling और Quantization
M resolution_accuracy | Resolution and Accuracy | Resolution और Accuracy की गणना
M multiplexing | Multiplexing Applications | Multiplexing के अनुप्रयोग
M system_applications | Basic Digital System Applications | Digital Systems के मूल अनुप्रयोग

C coa | Computer Organization and Architecture | कंप्यूटर ऑर्गेनाइज़ेशन और आर्किटेक्चर | professional_it.coa
T introduction | Introduction to Computer Organization and Architecture | Computer Organization और Architecture का परिचय | ${C}
M org_vs_arch | Computer Organization vs Computer Architecture | Computer Organization बनाम Computer Architecture
M functional_units | Functional Units of a Computer | Computer की Functional Units
M basic_structure | Basic Computer Structure | Computer की मूल संरचना
M von_neumann | Von Neumann Architecture | Von Neumann Architecture की संरचना
M harvard | Harvard Architecture | Harvard Architecture की संरचना
M stored_program | Stored Program Concept | Stored Program की अवधारणा
M generations | Computer Generations and Classification | Computer Generations और वर्गीकरण
T data_representation | Data Representation | Data Representation की विधियाँ | ${N}; ${C}
M number_systems | Number Systems: Binary, Decimal, Octal, Hexadecimal | Number Systems: Binary, Decimal, Octal, Hexadecimal का परिचय
M signed_unsigned | Signed and Unsigned Numbers | Signed और Unsigned Numbers
M complements | 1's and 2's Complement | 1's और 2's Complement
M fixed_point | Fixed-Point Representation | Fixed-Point Representation की विधि
M floating_point | Floating-Point Representation | Floating-Point Representation की विधि
M ieee_754 | IEEE 754 Standard | IEEE 754 Standard का प्रारूप
M overflow_underflow | Overflow and Underflow | Overflow और Underflow
M characters | Character Representation: ASCII, Unicode, EBCDIC | Character Representation: ASCII, Unicode, EBCDIC का उपयोग
T register_transfer | Register Transfer and Microoperations | Register Transfer और Microoperations | ${C}; ${T}
M rtl | Register Transfer Language (RTL) | Register Transfer Language (RTL) का परिचय
M transfer_ops | Register Transfer Operations | Register Transfer Operations के प्रकार
M bus_memory_transfer | Bus and Memory Transfers | Bus और Memory Transfers
M arithmetic_micro | Arithmetic Microoperations | Arithmetic Microoperations के प्रकार
M logic_micro | Logic Microoperations | Logic Microoperations के प्रकार
M shift_micro | Shift Microoperations | Shift Microoperations के प्रकार
M alsu | Arithmetic Logic Shift Unit | Arithmetic Logic Shift Unit की संरचना
T basic_computer | Basic Computer Organization and Design | Basic Computer Organization और Design | ${C}; ${T}
M basic_instructions | Basic Computer Instructions | Basic Computer Instructions के प्रकार
M instruction_codes | Instruction Codes | Instruction Codes का प्रारूप
M common_bus | Common Bus System | Common Bus System की संरचना
M computer_registers | Computer Registers | Computer Registers के प्रकार
M instruction_cycle | Instruction Cycle | Instruction Cycle के चरण
M fetch_decode_execute | Fetch, Decode and Execute Cycle | Fetch, Decode और Execute Cycle
M interrupt_cycle | Interrupt Cycle | Interrupt Cycle की प्रक्रिया
M memory_reference | Memory Reference Instructions | Memory Reference Instructions के प्रकार
M io_instructions | Input-Output Instructions | Input-Output Instructions के प्रकार
T cpu | Central Processing Unit (CPU) | Central Processing Unit (CPU) की संरचना | ${C}
M components | CPU Components | CPU के Components
M alu | Arithmetic Logic Unit (ALU) | Arithmetic Logic Unit (ALU) का कार्य
M control_unit | Control Unit (CU) | Control Unit (CU) का कार्य
M gp_registers | General Purpose Registers | General Purpose Registers का उपयोग
M sp_registers | Special Purpose Registers | Special Purpose Registers के प्रकार
M program_counter | Program Counter (PC) | Program Counter (PC) का कार्य
M instruction_register | Instruction Register (IR) | Instruction Register (IR) का कार्य
M stack_pointer | Stack Pointer | Stack Pointer का कार्य
M flag_registers | Status and Flag Registers | Status और Flag Registers
T machine_instructions | Instruction Set Architecture (ISA) | Instruction Set Architecture (ISA) की अवधारणा | ${C}; ${N}
M instruction_formats | Instruction Format | Instruction Format की संरचना
M opcode_operand | Opcode and Operand | Opcode और Operand
M address_instructions | Zero, One, Two and Three Address Instructions | Zero, One, Two और Three Address Instructions
M isa_design | Instruction Set Design | Instruction Set Design के सिद्धांत
M data_transfer | Data Transfer Instructions | Data Transfer Instructions के प्रकार
M arithmetic_logical | Arithmetic and Logical Instructions | Arithmetic और Logical Instructions
M control_transfer | Control Transfer Instructions | Control Transfer Instructions के प्रकार
M isa | RISC and CISC Architecture | RISC और CISC Architecture
M arm_x86 | ARM and x86 Fundamentals | ARM और x86 की मूल बातें
M addressing_modes | Addressing Modes | पता मोड
T addressing_modes | Addressing Modes | Addressing Modes के प्रकार | ${N}; ${C}
M immediate | Immediate Addressing | Immediate Addressing की विधि
M direct | Direct Addressing | Direct Addressing की विधि
M indirect | Indirect Addressing | Indirect Addressing की विधि
M register | Register Addressing | Register Addressing की विधि
M register_indirect | Register Indirect Addressing | Register Indirect Addressing की विधि
M indexed | Indexed Addressing | Indexed Addressing की विधि
M base_register | Base Register Addressing | Base Register Addressing की विधि
M relative | Relative Addressing | Relative Addressing की विधि
M auto_inc_dec | Auto Increment and Auto Decrement | Auto Increment और Auto Decrement
M effective_address | Effective Address Calculation | Effective Address की गणना
T control_unit | Control Unit | Control Unit के प्रकार | ${C}
M cu_basics | Control Unit Fundamentals | Control Unit की मूल बातें
M hardwired | Hardwired Control Unit | Hardwired Control Unit की संरचना
M microprogrammed | Microprogrammed Control Unit | Microprogrammed Control Unit की संरचना
M control_memory | Control Memory | Control Memory की संरचना
M microinstructions | Microinstructions | Microinstructions का प्रारूप
M horizontal_vertical | Horizontal and Vertical Microprogramming | Horizontal और Vertical Microprogramming
M control_signals | Control Signal Generation | Control Signals का निर्माण
T alu_design | Arithmetic and Logic Unit | Arithmetic और Logic Unit | ${N}; ${C}
M binary_arithmetic | Binary Arithmetic | Binary Arithmetic की संक्रियाएँ
M add_subtract | Addition and Subtraction | Addition और Subtraction
M adder_circuits | Adder and Subtractor Circuits | Adder और Subtractor Circuits
M carry_lookahead | Carry Look-Ahead Adder | Carry Look-Ahead Adder की संरचना
M multiplication | Multiplication Algorithms | Multiplication Algorithms की विधियाँ
M booth | Booth's Multiplication Algorithm | Booth's Multiplication Algorithm की विधि
M division | Division Algorithms | Division Algorithms की विधियाँ
M float_arithmetic | Floating-Point Arithmetic | Floating-Point Arithmetic की संक्रियाएँ
M alu_design | ALU Design | ALU Design की विधि
T memory_hierarchy | Computer Memory Organization | Computer Memory Organization की संरचना | ${N}; ${C}
M hierarchy | Memory Hierarchy | Memory Hierarchy के स्तर
M primary_secondary | Primary and Secondary Memory | Primary और Secondary Memory
M ram_rom | RAM and ROM | RAM और ROM
M sram_dram | SRAM and DRAM | SRAM और DRAM
M cache | Cache Memory | Cache Memory का परिचय
M cache_mapping | Cache Mapping Techniques | Cache Mapping Techniques के प्रकार
M mapping_types | Direct, Associative and Set-Associative Mapping | Direct, Associative और Set-Associative Mapping
M replacement | Cache Replacement Algorithms | Cache Replacement Algorithms के प्रकार
M write_policies | Cache Write Policies | Cache Write Policies के प्रकार
M virtual_memory | Virtual Memory | Virtual Memory की अवधारणा
M mmu | Memory Management Unit (MMU) | Memory Management Unit (MMU) का कार्य
M paging_segmentation | Paging and Segmentation | Paging और Segmentation
M cache_performance | Hit Ratio and Average Access Time | हिट अनुपात और औसत अभिगम समय
M main_memory | Main Memory Organisation | मुख्य मेमोरी संगठन
M secondary_storage | Secondary Storage (Disk Access Time) | द्वितीयक भंडारण (डिस्क अभिगम समय)
T memory_interfacing | Memory Interfacing and Organization | Memory Interfacing और Organization | ${N}; ${C}
M addressing | Memory Addressing | Memory Addressing की विधि
M capacity | Memory Capacity Calculation | Memory Capacity की गणना
M address_data_bus | Address Bus and Data Bus | Address Bus और Data Bus
M chips | Memory Chips | Memory Chips की संरचना
M banks | Memory Bank Organization | Memory Bank Organization की संरचना
M interleaved | Interleaved Memory | Interleaved Memory की अवधारणा
M access_time | Memory Access Time | Memory Access Time की गणना
M bandwidth | Memory Bandwidth | Memory Bandwidth की गणना
M associative | Associative Memory | Associative Memory की संरचना
T io_interface | Input/Output Organization | Input/Output Organization की संरचना | ${C}; ${N}
M interface | I/O Interface | I/O Interface का कार्य
M controllers | I/O Controllers | I/O Controllers का कार्य
M programmed_io | Programmed I/O | Programmed I/O की विधि
M interrupt_io | Interrupt-Driven I/O | Interrupt-Driven I/O की विधि
M dma | Direct Memory Access (DMA) | Direct Memory Access (DMA) की विधि
M io_processor | I/O Processor | I/O Processor का कार्य
M memory_mapped | Memory-Mapped I/O | Memory-Mapped I/O की विधि
M isolated | Isolated I/O | Isolated I/O की विधि
M handshaking | Handshaking | Handshaking की प्रक्रिया
M interrupts | Interrupt and Polling | व्यवधान और पोलिंग
T interrupts | Interrupts and Interrupt Handling | Interrupts और Interrupt Handling | ${C}
M basics | Interrupt Fundamentals | Interrupt की मूल बातें
M hw_sw | Hardware and Software Interrupts | Hardware और Software Interrupts
M maskable | Maskable and Non-Maskable Interrupts | Maskable और Non-Maskable Interrupts
M vectored | Vectored and Non-Vectored Interrupts | Vectored और Non-Vectored Interrupts
M priority | Interrupt Priority | Interrupt Priority का निर्धारण
M isr | Interrupt Service Routine (ISR) | Interrupt Service Routine (ISR) का कार्य
M latency | Interrupt Latency | Interrupt Latency की अवधारणा
M daisy_chaining | Daisy Chaining | Daisy Chaining की विधि
M mechanism | Interrupt Handling Mechanism | Interrupt Handling की प्रक्रिया
T pipelining | Pipelining | Pipelining की अवधारणा | ${N}; ${C}
M basics | Pipeline Fundamentals | Pipeline की मूल बातें
M instruction_pipeline | Instruction Pipeline | Instruction Pipeline की संरचना
M arithmetic_pipeline | Arithmetic Pipeline | Arithmetic Pipeline की संरचना
M stages | Pipeline Stages | Pipeline Stages का विभाजन
M pipeline_speedup | Pipeline Speedup and Efficiency | Pipeline Speedup और Efficiency
M throughput | Pipeline Throughput | Pipeline Throughput की गणना
M hazards | Pipeline Hazards | Pipeline Hazards का परिचय
M hazard_types | Structural, Data and Control Hazards | Structural, Data और Control Hazards
M forwarding | Data Forwarding | Data Forwarding की विधि
M stalling | Pipeline Stalling | Pipeline Stalling की स्थिति
M branch_prediction | Branch Prediction | Branch Prediction की विधि
M forwarding_branch | Forwarding and Branch Prediction | फ़ॉरवर्डिंग और ब्रांच पूर्वानुमान
T parallel_processing | Parallel Processing and Multiprocessors | Parallel Processing और Multiprocessors | ${C}
M basics | Parallel Processing Fundamentals | Parallel Processing की मूल बातें
M flynn | Flynn's Classification | Flynn's Classification का परिचय
M flynn_types | SISD, SIMD, MISD and MIMD | SISD, SIMD, MISD और MIMD
M multiprocessor | Multiprocessor Systems | Multiprocessor Systems की संरचना
M multicore | Multicore Processors | Multicore Processors की संरचना
M shared_distributed | Shared and Distributed Memory | Shared और Distributed Memory
M interconnection | Interconnection Networks | Interconnection Networks के प्रकार
M cache_coherence | Cache Coherence | Cache Coherence की समस्या
M mp_vs_mt | Multiprocessing vs Multithreading | Multiprocessing बनाम Multithreading
T bus_organization | Computer Bus Organization | Computer Bus Organization की संरचना | ${C}
M system_bus | System Bus | System Bus की संरचना
M data_bus | Data Bus | Data Bus का कार्य
M address_bus | Address Bus | Address Bus का कार्य
M control_bus | Control Bus | Control Bus का कार्य
M arbitration | Bus Arbitration | Bus Arbitration की विधियाँ
M sync_async | Synchronous and Asynchronous Bus | Synchronous और Asynchronous Bus
M pci | PCI and PCI Express Fundamentals | PCI और PCI Express की मूल बातें
M usb | USB and Peripheral Interfaces | USB और Peripheral Interfaces
T performance | Performance and Advanced Architecture | Performance और Advanced Architecture | ${N}; ${C}
M metrics | CPU Performance Metrics | CPU Performance Metrics के प्रकार
M clock_cpi | Clock Speed and CPI | Clock Speed और CPI
M execution_time | Instruction Execution Time | Instruction Execution Time की गणना
M mips_flops | MIPS and FLOPS | MIPS और FLOPS
M amdahl | Amdahl's Law | Amdahl's Law का उपयोग
M benchmarking | Benchmarking | Benchmarking की विधि
M superscalar | Superscalar Architecture | Superscalar Architecture की संरचना
M out_of_order | Out-of-Order Execution | Out-of-Order Execution की अवधारणा
M speculative | Speculative Execution | Speculative Execution की अवधारणा
M multilevel_cache | Multilevel Cache Architecture | Multilevel Cache Architecture की संरचना
T modern_architecture | Modern Computer Architecture | Modern Computer Architecture की अवधारणाएँ | ${C}
M bit_width | 32-bit vs 64-bit Architecture | 32-bit बनाम 64-bit Architecture
M mp_vs_mc | Microprocessor vs Microcontroller | Microprocessor बनाम Microcontroller
M gpu | GPU Architecture Fundamentals | GPU Architecture की मूल बातें
M soc | SoC (System on Chip) | SoC (System on Chip) की अवधारणा
M virtualization | Virtualization Basics | Virtualization की मूल बातें
M modern_processor | Modern Processor Architecture | Modern Processor Architecture की संरचना
M ai_accelerators | Basic Concepts of AI Accelerators | AI Accelerators की मूल अवधारणाएँ
T alu_datapath | ALU, Data-path and Control Unit | एएलयू, डेटा-पथ और नियंत्रण इकाई | ${C}
M datapath | Data-path Design | डेटा-पथ डिज़ाइन
M control | Hardwired and Microprogrammed Control | हार्डवायर्ड और माइक्रोप्रोग्राम्ड नियंत्रण

C programming_ds | Programming and Data Structures | प्रोग्रामिंग और डेटा स्ट्रक्चर | professional_it.data_structures
T fundamentals | Programming Fundamentals | Programming की मूल बातें | ${C}
M intro_programming | Introduction to Programming | Programming का परिचय
M language_levels | Programming Languages: Machine, Assembly and High-Level | Programming Languages: Machine, Assembly और High-Level
M translators | Compiler, Interpreter and Assembler | Compiler, Interpreter और Assembler
M code_forms | Source Code, Object Code and Executable Code | Source Code, Object Code और Executable Code
M algorithm_flowchart | Algorithm and Flowchart | Algorithm और Flowchart
M pseudocode | Pseudocode | Pseudocode लिखना
M errors | Syntax, Runtime and Logical Errors | Syntax, Runtime और Logical Errors
M paradigms | Programming Paradigms | Programming Paradigms के प्रकार
T data_types_operators | Data Types, Variables and Operators | Data Types, Variables और Operators | ${C}; ${T}
M variables_constants | Variables and Constants | Variables और Constants
M primitive_types | Primitive and Non-Primitive Data Types | Primitive और Non-Primitive Data Types
M basic_types | Integer, Float, Character and Boolean | Integer, Float, Character और Boolean
M type_conversion | Type Conversion and Type Casting | Type Conversion और Type Casting
M arithmetic_ops | Arithmetic Operators | Arithmetic Operators का उपयोग
M relational_logical | Relational and Logical Operators | Relational और Logical Operators
M assignment_bitwise | Assignment and Bitwise Operators | Assignment और Bitwise Operators
M increment_decrement | Increment and Decrement | Increment और Decrement Operators
M precedence | Operator Precedence and Associativity | Operator Precedence और Associativity
T control_functions | Control Statements, Loops and Functions | Control Statements, Loops और Functions | ${T}; ${C}
M conditionals | Conditional Statements: if, if-else, nested if | Conditional Statements: if, if-else, nested if का उपयोग
M switch_case | Switch Case | Switch Case का उपयोग
M loops | Loops: for, while and do-while | Loops: for, while और do-while
M nested_loops | Nested Loops | Nested Loops का उपयोग
M break_continue | Break and Continue | Break और Continue
M goto | Goto Statement | Goto Statement का उपयोग
M functions | Functions and Function Prototypes | Functions और Function Prototypes
M arguments_returns | Function Arguments and Return Values | Function Arguments और Return Values
M recursion | Recursion | Recursion (पुनरावर्तन)
M call_by_value_reference | Call by Value and Call by Reference | Call by Value और Call by Reference
T arrays_strings | Arrays and Strings | Arrays और Strings | ${T}; ${C}
M one_d | One-Dimensional Arrays | One-Dimensional Arrays (एक-विमीय)
M two_d | Two-Dimensional Arrays | Two-Dimensional Arrays (द्वि-विमीय)
M multi_d | Multidimensional Arrays | Multidimensional Arrays (बहु-विमीय)
M traversal | Array Traversal and Manipulation | Array Traversal और Manipulation
M insert_delete | Array Insertion and Deletion | Array में Insertion और Deletion
M string_basics | String Fundamentals | String की मूल बातें
M string_operations | String Operations | String Operations के प्रकार
M string_functions | String Functions | String Functions का उपयोग
M char_arrays | Character Arrays | Character Arrays का उपयोग
M matrix_operations | Matrix Operations | Matrix Operations के प्रकार
T pointers_memory | Pointers and Dynamic Memory Allocation | Pointers और Dynamic Memory Allocation | ${T}; ${C}
M pointer_basics | Pointer Fundamentals | Pointer की मूल बातें
M declaration | Pointer Declaration and Initialization | Pointer Declaration और Initialization
M arithmetic | Pointer Arithmetic | Pointer Arithmetic के नियम
M double_pointer | Pointer to Pointer | Pointer to Pointer का उपयोग
M arrays_pointers | Arrays and Pointers | Arrays और Pointers
M pointers_functions | Pointers and Functions | Pointers और Functions
M function_pointers | Function Pointers | Function Pointers का उपयोग
M special_pointers | Null, Void and Wild Pointers | Null, Void और Wild Pointers
M dynamic_allocation | Dynamic Memory Allocation | Dynamic Memory Allocation का परिचय
M allocation_functions | malloc(), calloc(), realloc() and free() | malloc(), calloc(), realloc() और free()
M leaks_dangling | Memory Leaks and Dangling Pointers | Memory Leaks और Dangling Pointers
T structures_files | Structures, Unions, Enumerations and File Handling | Structures, Unions, Enumerations और File Handling | ${T}; ${C}
M structures | Structures and Structure Variables | Structures और Structure Variables
M nested_structures | Nested Structures | Nested Structures का उपयोग
M structure_arrays | Arrays of Structures | Structures के Arrays
M structure_pointers | Pointers to Structures | Structures के Pointers
M union_vs_structure | Union vs Structure | Union बनाम Structure
M enum | Enumeration (enum) | Enumeration (enum) का उपयोग
M typedef | typedef | typedef का उपयोग
M file_handling | File Handling | File Handling का परिचय
M text_binary | Text and Binary Files | Text और Binary Files
M file_operations | File Operations: fopen(), fclose(), fread(), fwrite() | File Operations: fopen(), fclose(), fread(), fwrite() का उपयोग
M access_modes | File Access Modes | File Access Modes के प्रकार
T oop | Object-Oriented Programming (OOP) | Object-Oriented Programming (OOP) की अवधारणाएँ | ${C}; ${T}
M procedural_vs_oop | Procedural vs Object-Oriented Programming | Procedural बनाम Object-Oriented Programming
M classes_objects | Classes and Objects | Classes और Objects
M encapsulation | Encapsulation | Encapsulation की अवधारणा
M abstraction | Abstraction | Abstraction की अवधारणा
M inheritance | Inheritance | Inheritance और उसके प्रकार
M polymorphism | Polymorphism | Polymorphism और उसके प्रकार
M overloading_overriding | Method Overloading and Overriding | Method Overloading और Overriding
M constructors_destructors | Constructors and Destructors | Constructors और Destructors
M static_members | Static Members | Static Members का उपयोग
M access_modifiers | Access Modifiers | Access Modifiers के प्रकार
M virtual_functions | Virtual Functions | Virtual Functions का उपयोग
M abstract_interfaces | Abstract Classes and Interfaces | Abstract Classes और Interfaces
T ds_fundamentals | Data Structures Fundamentals | Data Structures की मूल बातें | ${C}
M intro_ds | Introduction to Data Structures | Data Structures का परिचय
M linear_nonlinear | Linear and Non-Linear Data Structures | Linear और Non-Linear Data Structures
M static_dynamic | Static and Dynamic Data Structures | Static और Dynamic Data Structures
M primitive_ds | Primitive and Non-Primitive Data Structures | Primitive और Non-Primitive Data Structures
M adt | Abstract Data Types (ADT) | Abstract Data Types (ADT) की अवधारणा
M ds_operations | Data Structure Operations | Data Structure Operations के प्रकार
M memory_representation | Memory Representation | Memory में Representation
M complexity_basics | Time and Space Complexity Basics | Time और Space Complexity की मूल बातें
T linked_lists | Linked Lists | Linked Lists और उनके प्रकार | ${T}; ${C}
M singly | Singly Linked List | Singly Linked List की संरचना
M doubly | Doubly Linked List | Doubly Linked List की संरचना
M circular | Circular Linked List | Circular Linked List की संरचना
M circular_doubly | Circular Doubly Linked List | Circular Doubly Linked List की संरचना
M insert_delete | Insertion and Deletion | Insertion और Deletion
M traverse_search | Traversal and Searching | Traversal और Searching
M reverse | Reversing a Linked List | Linked List को Reverse करना
M applications | Applications of Linked Lists | Linked Lists के अनुप्रयोग
M array_vs_list | Array vs Linked List | Array बनाम Linked List
T stacks | Stacks | Stacks और उनके अनुप्रयोग | ${T}; ${N}
M stack_basics | Stack Fundamentals | Stack की मूल बातें
M lifo | LIFO Principle | LIFO सिद्धांत
M operations | Stack Operations: Push, Pop and Peek | Stack Operations: Push, Pop और Peek
M array_impl | Stack Implementation Using Arrays | Arrays से Stack Implementation
M list_impl | Stack Implementation Using Linked Lists | Linked Lists से Stack Implementation
M overflow_underflow | Stack Overflow and Underflow | Stack Overflow और Underflow
M notations | Infix, Prefix and Postfix Expressions | Infix, Prefix और Postfix Expressions
M conversion | Expression Conversion | Expression Conversion की विधि
M evaluation | Expression Evaluation | Expression Evaluation की विधि
M call_stack | Recursion and Function Call Stack | Recursion और Function Call Stack
T queues | Queues | Queues और उनके प्रकार | ${T}; ${C}
M queue_basics | Queue Fundamentals | Queue की मूल बातें
M fifo | FIFO Principle | FIFO सिद्धांत
M enqueue_dequeue | Enqueue and Dequeue | Enqueue और Dequeue
M linear_queue | Linear Queue | Linear Queue की संरचना
M circular_queue | Circular Queue | Circular Queue की संरचना
M priority_queue | Priority Queue | Priority Queue की संरचना
M deque | Double-Ended Queue (Deque) | Double-Ended Queue (Deque) की संरचना
M implementation | Queue Implementation | Queue Implementation की विधि
M applications | Queue Applications | Queue के अनुप्रयोग
T trees | Trees and Binary Trees | Trees और Binary Trees | ${T}; ${N}
M terminology | Tree Terminology | Tree की शब्दावली
M node_terms | Root, Parent, Child, Leaf and Height | Root, Parent, Child, Leaf और Height
M binary_trees | Binary Trees | Binary Trees की संरचना
M full_complete_perfect | Full, Complete and Perfect Binary Trees | Full, Complete और Perfect Binary Trees
M balanced_skewed | Balanced and Skewed Trees | Balanced और Skewed Trees
M representation | Binary Tree Representation | Binary Tree का Representation
M dfs_traversals | Tree Traversals: Inorder, Preorder and Postorder | Tree Traversals: Inorder, Preorder और Postorder
M level_order | Level Order Traversal | Level Order Traversal की विधि
M bst | Binary Search Trees (BST) | Binary Search Trees (BST) की संरचना
M bst_operations | BST Insertion, Deletion and Searching | BST में Insertion, Deletion और Searching
M avl | Balanced Trees (AVL) | संतुलित वृक्ष (एवीएल)
M heaps | Binary Heaps | द्विआधारी हीप
T advanced_trees | Advanced Trees | Advanced Trees के प्रकार | ${T}; ${N}
M avl | AVL Trees | AVL Trees की संरचना
M rotations | Rotations: LL, RR, LR and RL | Rotations: LL, RR, LR और RL
M red_black | Red-Black Trees | Red-Black Trees की संरचना
M b_trees | B-Trees and B+ Trees | B-Trees और B+ Trees
M heap | Heap Data Structure | Heap Data Structure की संरचना
M min_max_heap | Min Heap and Max Heap | Min Heap और Max Heap
M heap_operations | Heap Operations | Heap Operations के प्रकार
M heapify | Heapify | Heapify की विधि
M heap_priority_queue | Priority Queue Using Heaps | Heaps से Priority Queue
M trie | Trie Data Structure | Trie Data Structure की संरचना
T graphs_ds | Graphs | Graphs और उनके Algorithms | ${T}; ${N}
M terminology | Graph Terminology | Graph की शब्दावली
M directed_undirected | Directed and Undirected Graphs | Directed और Undirected Graphs
M weighted | Weighted and Unweighted Graphs | Weighted और Unweighted Graphs
M adjacency_matrix | Adjacency Matrix | Adjacency Matrix से Representation
M adjacency_list | Adjacency List | Adjacency List से Representation
M traversal | Graph Traversal | Graph Traversal का परिचय
M bfs | Breadth-First Search (BFS) | Breadth-First Search (BFS) की विधि
M dfs | Depth-First Search (DFS) | Depth-First Search (DFS) की विधि
M mst | Minimum Spanning Tree | Minimum Spanning Tree की अवधारणा
M prim | Prim's Algorithm | Prim's Algorithm की विधि
M kruskal | Kruskal's Algorithm | Kruskal's Algorithm की विधि
M dijkstra | Shortest Path: Dijkstra's Algorithm | Shortest Path: Dijkstra's Algorithm की विधि
M topological | Topological Sorting | Topological Sorting की विधि
M representation | Adjacency Matrix and List | आसन्नता आव्यूह और सूची
T searching | Searching Algorithms | Searching Algorithms के प्रकार | ${T}; ${N}
M linear_search | Linear Search | Linear Search की विधि
M binary_search | Binary Search | Binary Search की विधि
M jump_search | Jump Search | Jump Search की विधि
M interpolation_search | Interpolation Search | Interpolation Search की विधि
M hash_search | Hash-Based Searching | Hash-Based Searching की विधि
M search_complexity | Search Complexity Analysis | Search Complexity का विश्लेषण
M search_cases | Best, Average and Worst Cases | Searching में Best, Average और Worst Cases
T sorting | Sorting Algorithms | Sorting Algorithms के प्रकार | ${T}; ${N}
M bubble | Bubble Sort | Bubble Sort की विधि
M selection | Selection Sort | Selection Sort की विधि
M insertion | Insertion Sort | Insertion Sort की विधि
M merge | Merge Sort | Merge Sort की विधि
M quick | Quick Sort | Quick Sort की विधि
M heap_sort | Heap Sort | Heap Sort की विधि
M counting | Counting Sort | Counting Sort की विधि
M radix | Radix Sort | Radix Sort की विधि
M bucket | Bucket Sort | Bucket Sort की विधि
M stability | Stable vs Unstable Sorting | Stable बनाम Unstable Sorting
M in_place | In-Place vs Out-of-Place Sorting | In-Place बनाम Out-of-Place Sorting
M comparison | Sorting Complexity Comparison | Sorting Complexity की तुलना
T design_techniques | Algorithm Design Techniques | Algorithm Design Techniques के प्रकार | ${DZ}; ${T}
M brute_force | Brute Force | Brute Force की विधि
M divide_conquer | Divide and Conquer | Divide and Conquer की विधि
M greedy | Greedy Algorithms | Greedy Algorithms की विधि
M dynamic_programming | Dynamic Programming | Dynamic Programming की विधि
M backtracking | Backtracking | Backtracking की विधि
M recursion_iteration | Recursion and Iteration | Recursion और Iteration
M memo_tabulation | Memoization and Tabulation | Memoization और Tabulation
M branch_bound | Branch and Bound | Branch and Bound की विधि
M common_problems | Common Algorithmic Problems | सामान्य Algorithmic Problems
T complexity | Algorithm Complexity and Advanced Concepts | Algorithm Complexity और Advanced Concepts | ${N}; ${C}
M time_complexity | Time Complexity | Time Complexity की गणना
M space_complexity | Space Complexity | Space Complexity की गणना
M big_o | Big O Notation | Big O Notation का अर्थ
M big_omega | Big Omega (Ω) | Big Omega (Ω) का अर्थ
M big_theta | Big Theta (Θ) | Big Theta (Θ) का अर्थ
M cases | Best, Average and Worst Case | Best, Average और Worst Case
M asymptotic | Asymptotic Analysis | Asymptotic Analysis की विधि
M recurrences | Recurrence Relations | Recurrence Relations हल करना
M master_theorem | Master Theorem | Master Theorem का उपयोग
M hash_tables | Hashing and Hash Tables | Hashing और Hash Tables
M collision_resolution | Collision Resolution | Collision Resolution की विधियाँ
M open_addressing | Open Addressing | Open Addressing की विधि
M chaining | Chaining | Chaining की विधि
M amortized | Amortized Analysis | Amortized Analysis की विधि
T hashing_techniques | Hashing Techniques | Hashing की तकनीकें | ${N}; ${C}
M load_factor | Hash Table and Load Factor | Hash Table और Load Factor
M hash_function_methods | Hash Functions: Division, Mid-square and Folding | Hash Functions: Division, Mid-square और Folding
M separate_chaining | Separate Chaining | Separate Chaining (पृथक श्रृंखलन)
M linear_probing | Linear Probing and Primary Clustering | Linear Probing और Primary Clustering
M quadratic_double | Quadratic Probing and Double Hashing | Quadratic Probing और Double Hashing
M probe_numericals | Probe Count and Final Table Numericals | Probe Count और Final Table के संख्यात्मक प्रश्न
M rehashing | Rehashing | Rehashing की विधि
M hashing_applications | Applications of Hashing | Hashing के अनुप्रयोग
T c_programming | Programming in C | सी में प्रोग्रामिंग | ${T}; ${C}
M data_types_operators | Data Types, Operators and Precedence | डेटा प्रकार, संचालक और वरीयता
M control_flow | Control Flow and Loops | नियंत्रण प्रवाह और लूप
M functions_scope | Functions, Scope and Storage Classes | फ़ंक्शन, स्कोप और भंडारण वर्ग
M recursion | Recursion | पुनरावर्तन
M parameter_passing | Parameter Passing | पैरामीटर पासिंग
M pointers | Pointers, Arrays and Strings | पॉइंटर, ऐरे और स्ट्रिंग
M structures_dynamic | Structures and Dynamic Memory | संरचनाएँ और गतिशील मेमोरी
T linear_ds | Arrays, Stacks, Queues and Linked Lists | ऐरे, स्टैक, क्यू और लिंक्ड लिस्ट | ${T}; ${C}
M arrays | Arrays (Row / Column Major) | ऐरे (पंक्ति / स्तंभ प्रधान)
M stacks | Stacks and Expression Evaluation | स्टैक और व्यंजक मूल्यांकन
M queues | Queues, Circular Queues, Deques | क्यू, वृत्ताकार क्यू, डेक
M linked_lists | Singly, Doubly and Circular Linked Lists | एकल, द्वि और वृत्ताकार लिंक्ड लिस्ट
T hashing | Hashing | हैशिंग | ${N}
M hash_functions | Hash Functions | हैश फ़ंक्शन
M collisions | Collision Resolution (Chaining, Open Addressing) | टकराव समाधान (चेनिंग, ओपन एड्रेसिंग)

C algorithms | Algorithms | एल्गोरिदम | professional_it.algorithms
T introduction | Introduction to Algorithms | Algorithms का परिचय | ${C}
M definition | Definition and Characteristics of Algorithms | Algorithms की परिभाषा और विशेषताएँ
M good_properties | Properties of a Good Algorithm | अच्छे Algorithm के गुण
M algorithm_vs_program | Algorithm vs Program | Algorithm बनाम Program
M representation | Algorithm Representation | Algorithm का Representation
M pseudocode_flowcharts | Pseudocode and Flowcharts | Pseudocode और Flowcharts
M design_process | Algorithm Design Process | Algorithm Design की प्रक्रिया
M correctness | Correctness of Algorithms | Algorithms की Correctness
M iterative_recursive | Iterative vs Recursive Algorithms | Iterative बनाम Recursive Algorithms
T analysis | Algorithm Analysis and Complexity | Algorithm Analysis और Complexity | ${N}; ${C}
M intro_analysis | Introduction to Algorithm Analysis | Algorithm Analysis का परिचय
M time_complexity | Time Complexity | Time Complexity की गणना
M space_complexity | Space Complexity | Space Complexity की गणना
M worst_average | Best, Average and Worst Cases | Best, Average और Worst Cases
M growth_rate | Input Size and Growth Rate | Input Size और Growth Rate
M asymptotic | Asymptotic Analysis | Asymptotic Analysis की विधि
M big_o | Big O Notation | Big O Notation का अर्थ
M big_omega | Big Omega (Ω) | Big Omega (Ω) का अर्थ
M big_theta | Big Theta (Θ) | Big Theta (Θ) का अर्थ
M little_o_omega | Little o and Little omega | Little o और Little omega
M complexity_comparison | Complexity Comparison | Complexities की तुलना
M recurrences | Solving Recurrences (Master Theorem) | पुनरावृत्ति हल करना (मास्टर प्रमेय)
T math_foundations | Mathematical Foundations | Algorithms के लिए गणितीय आधार | ${N}
M logs_exponents | Logarithms and Exponents | Logarithms और Exponents
M summations | Summations | Summations की गणना
M series | Arithmetic and Geometric Series | Arithmetic और Geometric Series
M harmonic | Harmonic Series | Harmonic Series का योग
M induction | Mathematical Induction | Mathematical Induction की विधि
M counting | Counting Principles | Counting के सिद्धांत
M perm_comb | Permutations and Combinations | Permutations और Combinations
M probability | Basic Probability for Algorithms | Algorithms के लिए मूल Probability
M recurrence_relations | Recurrence Relations | Recurrence Relations का परिचय
T recursion | Recursion and Recurrence Relations | Recursion और Recurrence Relations | ${N}; ${T}
M intro_recursion | Introduction to Recursion | Recursion का परिचय
M base_recursive | Base and Recursive Cases | Base और Recursive Cases
M direct_indirect | Direct and Indirect Recursion | Direct और Indirect Recursion
M tail | Tail and Non-Tail Recursion | Tail और Non-Tail Recursion
M recursive_vs_iterative | Recursive vs Iterative Solutions | Recursive बनाम Iterative Solutions
M recursion_tree | Recursion Tree | Recursion Tree बनाना
M formation | Recurrence Relation Formation | Recurrence Relation बनाना
M substitution | Substitution Method | Substitution Method से हल
M tree_method | Recursion Tree Method | Recursion Tree Method से हल
M master_theorem | Master Theorem | Master Theorem का उपयोग
T searching | Searching Algorithms | Searching Algorithms के प्रकार | ${T}; ${N}
M linear_search | Linear Search | Linear Search की विधि
M binary_search | Binary Search | Binary Search की विधि
M recursive_binary | Recursive Binary Search | Recursive Binary Search की विधि
M jump_search | Jump Search | Jump Search की विधि
M interpolation_search | Interpolation Search | Interpolation Search की विधि
M exponential_search | Exponential Search | Exponential Search की विधि
M ternary_search | Ternary Search | Ternary Search की विधि
M hash_search | Hash-Based Searching | Hash-Based Searching की विधि
M search_comparison | Search Complexity Comparison | Search Complexity की तुलना
T basic_sorting | Sorting Algorithms: Basic | Sorting Algorithms: मूल विधियाँ | ${T}; ${N}
M bubble | Bubble Sort | Bubble Sort की विधि
M selection | Selection Sort | Selection Sort की विधि
M insertion | Insertion Sort | Insertion Sort की विधि
M shell | Shell Sort | Shell Sort की विधि
M counting | Counting Sort | Counting Sort की विधि
M bucket | Bucket Sort | Bucket Sort की विधि
M radix | Radix Sort | Radix Sort की विधि
M stability | Stable vs Unstable Sorting | Stable बनाम Unstable Sorting
M in_place | In-Place vs Out-of-Place Sorting | In-Place बनाम Out-of-Place Sorting
M case_analysis | Best, Average and Worst-Case Analysis | Best, Average और Worst-Case Analysis
T advanced_sorting | Advanced Sorting Algorithms | Advanced Sorting Algorithms की विधियाँ | ${T}; ${N}
M merge_sort | Merge Sort | Merge Sort की विधि
M quick_sort | Quick Sort | Quick Sort की विधि
M heap_sort | Heap Sort | Heap Sort की विधि
M tree_sort | Tree Sort | Tree Sort की विधि
M external | External Sorting | External Sorting की विधि
M partitioning | Quick Sort Partitioning | Quick Sort Partitioning की विधि
M merge_operations | Merge Operations | Merge Operations की विधि
M lower_bound | Sorting Lower Bound | Sorting की Lower Bound
M comparison_based | Comparison-Based vs Non-Comparison Sorting | Comparison-Based बनाम Non-Comparison Sorting
T divide_conquer | Divide and Conquer | Divide and Conquer तकनीक | ${DZ}; ${N}
M strategy | Divide and Conquer Strategy | Divide and Conquer की रणनीति
M decomposition | Problem Decomposition | Problem Decomposition की विधि
M combining | Combining Subproblems | Subproblems को जोड़ना
M binary_search | Binary Search (Divide and Conquer) | Binary Search (Divide and Conquer) की विधि
M merge_sort | Merge Sort (Divide and Conquer) | Merge Sort (Divide and Conquer) की विधि
M quick_sort | Quick Sort (Divide and Conquer) | Quick Sort (Divide and Conquer) की विधि
M strassen | Strassen's Matrix Multiplication | Strassen's Matrix Multiplication की विधि
M closest_pair | Closest Pair of Points | Closest Pair of Points की समस्या
M max_min | Maximum and Minimum Finding | Maximum और Minimum ज्ञात करना
M complexity | Complexity Analysis (Divide and Conquer) | Complexity Analysis (Divide and Conquer) की विधि
T greedy | Greedy Algorithms | Greedy Algorithms की विधि | ${DZ}; ${N}
M strategy | Greedy Strategy | Greedy की रणनीति
M choice_property | Greedy Choice Property | Greedy Choice Property की अवधारणा
M optimal_substructure | Optimal Substructure (Greedy) | Optimal Substructure (Greedy) की अवधारणा
M activity_selection | Activity Selection Problem | Activity Selection की समस्या
M fractional_knapsack | Fractional Knapsack | Fractional Knapsack की समस्या
M job_sequencing | Job Sequencing with Deadlines | Deadlines के साथ Job Sequencing
M huffman | Huffman Coding | Huffman Coding की विधि
M mst | Minimum Spanning Tree (Greedy) | Minimum Spanning Tree (Greedy) की अवधारणा
M prim | Prim's Algorithm (Greedy) | Prim's Algorithm (Greedy) की विधि
M kruskal | Kruskal's Algorithm (Greedy) | Kruskal's Algorithm (Greedy) की विधि
M dijkstra | Dijkstra's Algorithm (Greedy) | Dijkstra's Algorithm (Greedy) की विधि
M greedy_vs_dp | Greedy vs Dynamic Programming | Greedy बनाम Dynamic Programming
T dynamic_programming | Dynamic Programming | Dynamic Programming की विधि | ${DZ}; ${N}
M intro_dp | Introduction to Dynamic Programming | Dynamic Programming का परिचय
M overlapping | Overlapping Subproblems | Overlapping Subproblems की अवधारणा
M optimal_substructure | Optimal Substructure | Optimal Substructure की अवधारणा
M memoization | Memoization | Memoization की विधि
M tabulation | Tabulation | Tabulation की विधि
M fibonacci | Fibonacci Sequence | Fibonacci Sequence की गणना
M knapsack_01 | 0/1 Knapsack Problem | 0/1 Knapsack की समस्या
M lcs | Longest Common Subsequence (LCS) | Longest Common Subsequence (LCS) की समस्या
M lis | Longest Increasing Subsequence (LIS) | Longest Increasing Subsequence (LIS) की समस्या
M matrix_chain | Matrix Chain Multiplication | Matrix Chain Multiplication की समस्या
M coin_change | Coin Change Problem | Coin Change की समस्या
M floyd_warshall | Floyd-Warshall Algorithm (DP) | Floyd-Warshall Algorithm (DP) की विधि
T backtracking | Backtracking Algorithms | Backtracking Algorithms की विधि | ${DZ}; ${T}
M intro | Introduction to Backtracking | Backtracking का परिचय
M state_space | State Space Tree | State Space Tree की अवधारणा
M n_queens | N-Queens Problem | N-Queens की समस्या
M sudoku | Sudoku Solver | Sudoku Solver की विधि
M rat_maze | Rat in a Maze | Rat in a Maze की समस्या
M subset_sum | Subset Sum Problem | Subset Sum की समस्या
M graph_coloring | Graph Coloring | Graph Coloring की समस्या
M hamiltonian | Hamiltonian Cycle | Hamiltonian Cycle की समस्या
M vs_brute_force | Backtracking vs Brute Force | Backtracking बनाम Brute Force
M complexity | Complexity Analysis (Backtracking) | Complexity Analysis (Backtracking) की विधि
T graph_algorithms | Graph Algorithms | Graph Algorithms की विधियाँ | ${T}; ${N}
M terminology | Graph Terminology and Representation | Graph की शब्दावली और Representation
M matrix_list | Adjacency Matrix and Adjacency List | Adjacency Matrix और Adjacency List
M bfs | Breadth-First Search (BFS) | Breadth-First Search (BFS) की विधि
M dfs | Depth-First Search (DFS) | Depth-First Search (DFS) की विधि
M topological | Topological Sorting | Topological Sorting की विधि
M components | Connected Components | Connected Components ज्ञात करना
M cycle_detection | Cycle Detection | Cycle Detection की विधि
M scc | Strongly Connected Components | Strongly Connected Components ज्ञात करना
M articulation | Articulation Points and Bridges | Articulation Points और Bridges
M traversal_complexity | Graph Traversal Complexity | Graph Traversal की Complexity
M traversals | BFS and DFS | बीएफ़एस और डीएफ़एस
M mst | Minimum Spanning Trees (Prim, Kruskal) | न्यूनतम विस्तृत वृक्ष (प्रिम, क्रुस्कल)
M shortest_paths | Shortest Paths (Dijkstra, Bellman-Ford, Floyd-Warshall) | लघुतम पथ
T shortest_paths | Shortest Path Algorithms | Shortest Path Algorithms की विधियाँ | ${T}; ${N}
M single_source | Single-Source Shortest Path | Single-Source Shortest Path की समस्या
M dijkstra | Dijkstra's Algorithm | Dijkstra's Algorithm की विधि
M bellman_ford | Bellman-Ford Algorithm | Bellman-Ford Algorithm की विधि
M all_pairs | All-Pairs Shortest Path | All-Pairs Shortest Path की समस्या
M floyd_warshall | Floyd-Warshall Algorithm | Floyd-Warshall Algorithm की विधि
M negative_edges | Negative Edge Weights | Negative Edge Weights का प्रभाव
M negative_cycles | Negative Weight Cycles | Negative Weight Cycles की पहचान
M dag | Shortest Path in DAG | DAG में Shortest Path
M comparison | Algorithm Comparison | Shortest Path Algorithms की तुलना
T mst | Minimum Spanning Tree | Minimum Spanning Tree के Algorithms | ${T}; ${N}
M spanning_basics | Spanning Tree Fundamentals | Spanning Tree की मूल बातें
M mst_definition | Minimum Spanning Tree (MST) | Minimum Spanning Tree (MST) की परिभाषा
M prim | Prim's Algorithm | Prim's Algorithm की विधि
M kruskal | Kruskal's Algorithm | Kruskal's Algorithm की विधि
M dsu | Disjoint Set Union (DSU) | Disjoint Set Union (DSU) की संरचना
M union_find | Union-Find Operations | Union-Find Operations की विधि
M cycle_detection | Cycle Detection (Union-Find) | Cycle Detection (Union-Find) की विधि
M applications | MST Applications | MST के अनुप्रयोग
M prim_vs_kruskal | Prim vs Kruskal Comparison | Prim बनाम Kruskal की तुलना
T string_matching | String Matching Algorithms | String Matching Algorithms की विधियाँ | ${T}; ${N}
M naive | Naive String Matching | Naive String Matching की विधि
M rabin_karp | Rabin-Karp Algorithm | Rabin-Karp Algorithm की विधि
M kmp | Knuth-Morris-Pratt (KMP) | Knuth-Morris-Pratt (KMP) की विधि
M lps | Prefix Function and LPS Array | Prefix Function और LPS Array
M boyer_moore | Boyer-Moore Algorithm | Boyer-Moore Algorithm की विधि
M pattern_matching | Pattern Matching | Pattern Matching की अवधारणा
M string_hashing | String Hashing | String Hashing की विधि
M comparison | Time Complexity Comparison | Time Complexity की तुलना
T hashing | Hashing Algorithms | Hashing Algorithms की विधियाँ | ${N}; ${C}
M hash_functions | Hash Functions | Hash Functions के प्रकार
M hash_tables | Hash Tables | Hash Tables की संरचना
M collision_resolution | Collision Resolution | Collision Resolution की विधियाँ
M separate_chaining | Separate Chaining | Separate Chaining की विधि
M linear_probing | Linear Probing | Linear Probing की विधि
M quadratic_probing | Quadratic Probing | Quadratic Probing की विधि
M double_hashing | Double Hashing | Double Hashing की विधि
M load_factor | Load Factor | Load Factor की गणना
M rehashing | Rehashing | Rehashing की विधि
M complexity | Hashing Complexity | Hashing की Complexity
T advanced_design | Advanced Algorithm Design | Advanced Algorithm Design की तकनीकें | ${DZ}; ${C}
M branch_bound | Branch and Bound | Branch and Bound की विधि
M randomized | Randomized Algorithms | Randomized Algorithms की अवधारणा
M approximation | Approximation Algorithms | Approximation Algorithms की अवधारणा
M online | Online Algorithms | Online Algorithms की अवधारणा
M local_search | Local Search | Local Search की विधि
M amortized | Amortized Analysis | Amortized Analysis की विधि
M aggregate | Aggregate Method | Aggregate Method की विधि
M accounting | Accounting Method | Accounting Method की विधि
M potential | Potential Method | Potential Method की विधि
M disjoint_set | Disjoint Set Algorithms | Disjoint Set Algorithms की विधि
T np_complexity | Computational Complexity and NP Problems | Computational Complexity और NP Problems | ${C}
M tractable | Tractable and Intractable Problems | Tractable और Intractable Problems
M p_class | P Class | P Class की परिभाषा
M np_class | NP Class | NP Class की परिभाषा
M np_hard | NP-Hard Problems | NP-Hard Problems की अवधारणा
M np_complete | NP-Complete Problems | NP-Complete Problems की अवधारणा
M p_vs_np | P vs NP Problem | P बनाम NP की समस्या
M reduction | Polynomial-Time Reduction | Polynomial-Time Reduction की विधि
M decision_optimization | Decision and Optimization Problems | Decision और Optimization Problems
M tsp | Travelling Salesman Problem (TSP) | Travelling Salesman Problem (TSP) की समस्या
M vertex_cover | Vertex Cover | Vertex Cover की समस्या
M clique | Clique Problem | Clique की समस्या
M subset_sum | Subset Sum Problem (NP-Complete) | Subset Sum Problem (NP-Complete) की समस्या
T searching_sorting | Searching and Sorting | खोज और छँटाई | ${T}; ${N}
M binary_search | Linear and Binary Search | रैखिक और द्विआधारी खोज
M comparison_sorts | Bubble, Insertion, Selection Sort | बबल, इंसर्शन, सिलेक्शन सॉर्ट
M merge_quick_heap | Merge, Quick and Heap Sort | मर्ज, क्विक और हीप सॉर्ट
M linear_sorts | Counting and Radix Sort | काउंटिंग और रेडिक्स सॉर्ट
T design_techniques | Algorithm Design Techniques | एल्गोरिदम डिज़ाइन तकनीकें | ${DZ}; ${T}
M greedy | Greedy (Huffman, Activity Selection, Fractional Knapsack) | लालची (हफ़मैन, गतिविधि चयन, भिन्नात्मक नैपसैक)
M dynamic_programming | Dynamic Programming (LCS, 0/1 Knapsack, Matrix Chain) | गतिशील प्रोग्रामिंग
M divide_conquer | Divide and Conquer | विभाजन और विजय

C theory_of_computation | Theory of Computation | थ्योरी ऑफ़ कम्प्यूटेशन | professional_it.theory_of_computation
T introduction | Introduction to Theory of Computation | Theory of Computation का परिचय | ${C}
M intro_toc | Introduction to TOC | TOC का परिचय
M math_foundations | Mathematical Foundations | TOC के गणितीय आधार
M alphabets_strings | Alphabets, Strings and Languages | Alphabets, Strings और Languages
M empty | Empty String (ε) and Empty Set (∅) | Empty String (ε) और Empty Set (∅)
M string_ops | String Length and String Operations | String Length और String Operations
M kleene | Kleene Star and Positive Closure | Kleene Star और Positive Closure
M language_ops | Language Operations | Language Operations के प्रकार
M formal_languages | Formal Languages | Formal Languages की अवधारणा
M applications | Applications of TOC | TOC के अनुप्रयोग
T finite_automata | Finite Automata | Finite Automata की अवधारणा | ${C}; ${T}
M intro_fa | Introduction to Finite Automata | Finite Automata का परिचय
M dfa | Deterministic Finite Automata (DFA) | Deterministic Finite Automata (DFA) की संरचना
M nfa | Non-Deterministic Finite Automata (NFA) | Non-Deterministic Finite Automata (NFA) की संरचना
M transition_functions | Transition Functions | Transition Functions की परिभाषा
M diagrams_tables | Transition Diagrams and Transition Tables | Transition Diagrams और Transition Tables
M initial_final | Initial and Final States | Initial और Final States
M acceptance | Language Acceptance | Language Acceptance की प्रक्रिया
M dfa_vs_nfa | DFA and NFA Comparison | DFA और NFA की तुलना
M design | Designing Finite Automata | Finite Automata की डिज़ाइन
T nfa_to_dfa | NFA to DFA Conversion | NFA से DFA Conversion | ${T}; ${N}
M subset_construction | Subset Construction Method | Subset Construction Method की विधि
M epsilon_nfa | ε-NFA Fundamentals | ε-NFA की मूल बातें
M epsilon_closure | ε-Closure | ε-Closure की गणना
M conversion | NFA to DFA Conversion Steps | NFA से DFA Conversion के चरण
M epsilon_conversion | ε-NFA to DFA Conversion | ε-NFA से DFA Conversion
M equivalent | Equivalent Automata | Equivalent Automata की अवधारणा
M state_construction | State Construction | States का निर्माण
M dead_trap | Dead and Trap States | Dead और Trap States
M solved | Solved Conversion Problems | Conversion के हल किए गए प्रश्न
T dfa_minimization | DFA Minimization | DFA Minimization की विधियाँ | ${T}; ${N}
M distinguishable | Equivalent and Distinguishable States | Equivalent और Distinguishable States
M unreachable | Unreachable States | Unreachable States की पहचान
M state_minimization | State Minimization | State Minimization की प्रक्रिया
M partition | Partition Method | Partition Method की विधि
M table_filling | Table-Filling Method | Table-Filling Method की विधि
M myhill_nerode | Myhill-Nerode Theorem | Myhill-Nerode Theorem का कथन
M minimal_dfa | Minimal DFA Construction | Minimal DFA का निर्माण
M language_equivalence | Language Equivalence | Language Equivalence की जाँच
T regular | Regular Expressions and Regular Languages | Regular Expressions और Regular Languages | ${C}; ${T}
M regex | Regular Expressions | Regular Expressions की परिभाषा
M regular_basics | Regular Language Fundamentals | Regular Language की मूल बातें
M operations | Union, Concatenation and Kleene Star | Union, Concatenation और Kleene Star
M positive_closure | Positive Closure | Positive Closure की परिभाषा
M algebraic | Algebraic Properties | Algebraic Properties के नियम
M regex_to_fa | Regular Expression to FA | Regular Expression से FA
M fa_to_regex | FA to Regular Expression | FA से Regular Expression
M arden | Arden's Theorem | Arden's Theorem का उपयोग
M applications | Applications of Regular Expressions | Regular Expressions के अनुप्रयोग
M finite_automata | DFA and NFA; Conversion | डीएफ़ए और एनएफ़ए; रूपांतरण
M minimisation | DFA Minimisation | डीएफ़ए न्यूनीकरण
M pumping_regular | Pumping Lemma (Regular) | पम्पिंग लेम्मा (नियमित)
M closure_regular | Closure Properties | संवृत गुणधर्म
T regular_properties | Regular Languages and Their Properties | Regular Languages और उनके गुणधर्म | ${C}; ${T}
M closure | Closure Properties of Regular Languages | Regular Languages के Closure Properties
M union_intersection | Union and Intersection | Union और Intersection
M complement_difference | Complement and Difference | Complement और Difference
M concat_kleene | Concatenation and Kleene Closure | Concatenation और Kleene Closure
M reversal | Reversal | Reversal की संक्रिया
M homomorphism | Homomorphism and Inverse Homomorphism | Homomorphism और Inverse Homomorphism
M pumping_lemma | Pumping Lemma for Regular Languages | Regular Languages के लिए Pumping Lemma
M non_regular | Proving Non-Regular Languages | Non-Regular Languages सिद्ध करना
M myhill_nerode_apps | Myhill-Nerode Theorem Applications | Myhill-Nerode Theorem के अनुप्रयोग
T cfg | Context-Free Grammars (CFG) | Context-Free Grammars (CFG) की अवधारणा | ${C}; ${T}
M intro_grammar | Introduction to Grammar | Grammar का परिचय
M components | Grammar Components | Grammar के Components
M cfg_definition | Context-Free Grammar | Context-Free Grammar की परिभाषा
M productions | Production Rules | Production Rules की संरचना
M derivations | Derivations | Derivations की प्रक्रिया
M lm_rm | Leftmost and Rightmost Derivation | Leftmost और Rightmost Derivation
M parse_trees | Parse Trees | Parse Trees बनाना
M ambiguity | Ambiguous and Unambiguous Grammar | Ambiguous और Unambiguous Grammar
M sentential | Sentential Forms | Sentential Forms की अवधारणा
M generation | Language Generation | Grammar से Language Generation
T cfg_simplification | Simplification of CFG | CFG का Simplification | ${T}
M null_productions | Removing Null Productions | Null Productions हटाना
M unit_productions | Removing Unit Productions | Unit Productions हटाना
M useless | Removing Useless Symbols | Useless Symbols हटाना
M epsilon | Eliminating ε-Productions | ε-Productions का निष्कासन
M unit_rules | Eliminating Unit Rules | Unit Rules का निष्कासन
M simplification | Grammar Simplification | Grammar Simplification की प्रक्रिया
M equivalent | Equivalent Grammars | Equivalent Grammars की अवधारणा
M solved | Solved CFG Simplification Problems | CFG Simplification के हल किए गए प्रश्न
T normal_forms | Normal Forms | Grammar के Normal Forms | ${T}
M cnf | Chomsky Normal Form (CNF) | Chomsky Normal Form (CNF) की परिभाषा
M gnf | Greibach Normal Form (GNF) | Greibach Normal Form (GNF) की परिभाषा
M to_cnf | Conversion to CNF | CNF में Conversion
M to_gnf | Conversion to GNF | GNF में Conversion
M properties | Properties of Normal Forms | Normal Forms के गुणधर्म
M applications | Applications of Normal Forms | Normal Forms के अनुप्रयोग
T pda | Pushdown Automata (PDA) | Pushdown Automata (PDA) की अवधारणा | ${C}; ${T}
M intro | Introduction to PDA | PDA का परिचय
M architecture | PDA Architecture | PDA की संरचना
M stack_ops | Stack Operations | PDA में Stack Operations
M states_transitions | States and Transition Functions | States और Transition Functions
M dpda | Deterministic PDA | Deterministic PDA की संरचना
M npda | Non-Deterministic PDA | Non-Deterministic PDA की संरचना
M final_state | Acceptance by Final State | Final State से Acceptance
M empty_stack | Acceptance by Empty Stack | Empty Stack से Acceptance
M design | PDA Design | PDA की डिज़ाइन
M pda_cfg | PDA and CFG Equivalence | PDA और CFG की Equivalence
T context_free | Context-Free Languages and Their Properties | Context-Free Languages और उनके गुणधर्म | ${C}; ${T}
M cfl | Context-Free Languages | Context-Free Languages की परिभाषा
M pumping_cfl | Pumping Lemma for CFL | CFL के लिए Pumping Lemma
M closure | Closure Properties of CFL | CFL के Closure Properties
M intersection_regular | Intersection with Regular Languages | Regular Languages के साथ Intersection
M non_closure_intersection | Non-Closure Under Intersection | Intersection के अंतर्गत Non-Closure
M non_closure_complement | Non-Closure Under Complement | Complement के अंतर्गत Non-Closure
M decidability | Decidability Properties | Decidability के गुणधर्म
M cfl_vs_regular | CFL vs Regular Languages | CFL बनाम Regular Languages
M cfg | Context-free Grammars and Ambiguity | संदर्भ-मुक्त व्याकरण और अस्पष्टता
M pda | Push-down Automata | पुश-डाउन ऑटोमेटा
M normal_forms | CNF and GNF | सीएनएफ़ और जीएनएफ़
T turing | Turing Machines | Turing Machines की अवधारणा | ${C}; ${T}
M tm | Introduction to Turing Machines | Turing Machines का परिचय
M architecture | Turing Machine Architecture | Turing Machine की संरचना
M tape_head_state | Tape, Head and State | Tape, Head और State
M transition_functions | Transition Functions (Turing Machine) | Turing Machine के Transition Functions
M instantaneous | Instantaneous Description | Instantaneous Description की अवधारणा
M acceptance | Language Acceptance and Recognition | Language Acceptance और Recognition
M decider_recognizer | Decider and Recognizer | Decider और Recognizer
M multi_tape | Multi-Tape Turing Machines | Multi-Tape Turing Machines की संरचना
M multi_track | Multi-Track Turing Machines | Multi-Track Turing Machines की संरचना
M ntm | Non-Deterministic Turing Machines | Non-Deterministic Turing Machines की संरचना
M utm | Universal Turing Machine | Universal Turing Machine की अवधारणा
M decidability | Recursive and Recursively Enumerable Languages | पुनरावर्ती और पुनरावर्ती गणनीय भाषाएँ
M undecidable | Undecidable Problems | अनिर्णेय समस्याएँ
T tm_design | Turing Machine Design and Variants | Turing Machine Design और Variants | ${T}; ${C}
M designing | Designing Turing Machines | Turing Machines की डिज़ाइन
M recognition | Turing Machine for Language Recognition | Language Recognition के लिए Turing Machine
M arithmetic | Turing Machine for Arithmetic Operations | Arithmetic Operations के लिए Turing Machine
M two_way | Two-Way Infinite Tape | Two-Way Infinite Tape की अवधारणा
M multi_tape | Multi-Tape Turing Machine | Multi-Tape Turing Machine की डिज़ाइन
M multi_head | Multi-Head Turing Machine | Multi-Head Turing Machine की संरचना
M enumerator | Enumerator | Enumerator की अवधारणा
M church_turing | Church-Turing Thesis | Church-Turing Thesis का कथन
M equivalence | Equivalence of Turing Machine Variants | Turing Machine Variants की Equivalence
T recursive_languages | Recursive and Recursively Enumerable Languages | Recursive और Recursively Enumerable Languages | ${C}
M recursive | Recursive Languages | Recursive Languages की परिभाषा
M re | Recursively Enumerable Languages | Recursively Enumerable Languages की परिभाषा
M recursive_vs_re | Recursive vs RE Languages | Recursive बनाम RE Languages
M decidable_undecidable | Decidable and Undecidable Languages | Decidable और Undecidable Languages
M closure | Closure Properties | Recursive और RE Languages के Closure Properties
M universal | Universal Language | Universal Language की अवधारणा
M diagonalization | Diagonalization | Diagonalization की विधि
M recognition_decidability | Language Recognition and Decidability | Language Recognition और Decidability
T undecidability | Undecidability and Computability | Undecidability और Computability | ${C}
M decidability_problems | Decidability Problems | Decidability की समस्याएँ
M undecidability | Undecidability | Undecidability की अवधारणा
M halting | Halting Problem | Halting Problem की अवधारणा
M pcp | Post Correspondence Problem (PCP) | Post Correspondence Problem (PCP) की अवधारणा
M mpcp | Modified PCP | Modified PCP की अवधारणा
M rice | Rice's Theorem | Rice's Theorem का कथन
M reduction | Reduction Techniques | Reduction Techniques की विधि
M acceptance_problem | Acceptance Problem | Acceptance Problem की अवधारणा
M emptiness_equivalence | Emptiness and Equivalence Problems | Emptiness और Equivalence Problems
M computable_functions | Total Computable Functions | Total Computable Functions की अवधारणा
T complexity | Computational Complexity Theory | Computational Complexity Theory का परिचय | ${C}
M intro | Introduction to Complexity Theory | Complexity Theory का परिचय
M time_space | Time and Space Complexity | Time और Space Complexity
M det_nondet | Deterministic and Non-Deterministic Computation | Deterministic और Non-Deterministic Computation
M p_np | Complexity Classes P and NP | Complexity Classes P और NP
M np_hard_complete | NP-Hard and NP-Complete | NP-Hard और NP-Complete
M reduction | Polynomial-Time Reduction | Polynomial-Time Reduction की विधि
M sat | SAT and 3-SAT | SAT और 3-SAT
M cook_levin | Cook-Levin Theorem | Cook-Levin Theorem का कथन
M pspace_exptime | PSPACE and EXPTIME | PSPACE और EXPTIME
M tractable | Tractable and Intractable Problems | Tractable और Intractable Problems

C compiler_design | Compiler Design | कंपाइलर डिज़ाइन | professional_it.compiler_design
T introduction | Introduction to Compiler Design | Compiler Design का परिचय | ${C}
M intro_compiler | Introduction to Compiler | Compiler का परिचय
M compiler_vs_interpreter | Compiler vs Interpreter | Compiler बनाम Interpreter
M assembler_linker_loader | Assembler, Linker and Loader | Assembler, Linker और Loader
M language_processing | Language Processing System | Language Processing System की संरचना
M phases | Phases of Compiler | Compiler के Phases
M front_back_end | Front End and Back End | Front End और Back End
M passes | Compiler Passes | Compiler Passes की अवधारणा
M single_multi_pass | Single-Pass and Multi-Pass Compiler | Single-Pass और Multi-Pass Compiler
M bootstrapping | Bootstrapping | Bootstrapping की प्रक्रिया
M cross_compiler | Cross Compiler | Cross Compiler की अवधारणा
M construction_tools | Compiler Construction Tools | Compiler Construction Tools के प्रकार
T lexical | Lexical Analysis | Lexical Analysis की प्रक्रिया | ${C}; ${T}
M intro_lexer | Introduction to Lexical Analyzer | Lexical Analyzer का परिचय
M role | Role of Lexical Analyzer | Lexical Analyzer की भूमिका
M tokens | Tokens, Patterns and Lexemes | Tokens, Patterns और Lexemes
M token_recognition | Token Recognition | Token Recognition की विधि
M input_buffering | Input Buffering | Input Buffering की विधि
M buffer_pairs | Buffer Pairs and Sentinels | Buffer Pairs और Sentinels
M lexical_errors | Lexical Errors | Lexical Errors के प्रकार
M symbol_table | Symbol Table Interaction | Symbol Table के साथ Interaction
M regex_tokens | Regular Expressions for Tokens | Tokens के लिए Regular Expressions
M transition_diagrams | Transition Diagrams | Transition Diagrams बनाना
M lex_flex | Lexical Analyzer Generators (LEX/FLEX) | Lexical Analyzer Generators (LEX/FLEX) का उपयोग
T regex_automata | Regular Expressions and Finite Automata | Regular Expressions और Finite Automata | ${C}; ${T}
M regular_basics | Regular Language Fundamentals | Regular Language की मूल बातें
M regex | Regular Expressions | Regular Expressions की परिभाषा
M algebraic_laws | Algebraic Laws of Regular Expressions | Regular Expressions के Algebraic Laws
M finite_automata | Finite Automata | Finite Automata की अवधारणा
M dfa_nfa | DFA and NFA | DFA और NFA
M epsilon_nfa | ε-NFA | ε-NFA की अवधारणा
M nfa_to_dfa | NFA to DFA Conversion | NFA से DFA Conversion
M epsilon_closure | ε-Closure | ε-Closure की गणना
M regex_to_automata | Regular Expression to Automata | Regular Expression से Automata
M automata_to_regex | Automata to Regular Expression | Automata से Regular Expression
M dfa_minimization | DFA Minimization | DFA Minimization की विधि
M lexical_applications | Applications in Lexical Analysis | Lexical Analysis में अनुप्रयोग
T parsing | Syntax Analysis and Parsing | Syntax Analysis और Parsing | ${T}; ${C}
M intro_syntax | Introduction to Syntax Analysis | Syntax Analysis का परिचय
M parser_role | Role of Parser | Parser की भूमिका
M cfg | Context-Free Grammar (CFG) | Context-Free Grammar (CFG) की परिभाषा
M derivation_trees | Derivation and Parse Trees | Derivation और Parse Trees
M lm_rm | Leftmost and Rightmost Derivation | Leftmost और Rightmost Derivation
M ambiguous | Ambiguous Grammar | Ambiguous Grammar की पहचान
M transformations | Grammar Transformations | Grammar Transformations की विधियाँ
M parser_types | Parser Types | Parsers के प्रकार
M top_down_bottom_up | Top-Down and Bottom-Up Parsing | Top-Down और Bottom-Up Parsing
M syntax_recovery | Syntax Errors and Recovery | Syntax Errors और Recovery
M first_follow | FIRST and FOLLOW Sets | FIRST और FOLLOW समुच्चय
M ll1 | Top-down (LL(1)) Parsing | टॉप-डाउन (LL(1)) पार्सिंग
M lr_parsing | Bottom-up Parsing (SLR, CLR, LALR) | बॉटम-अप पार्सिंग
M conflicts | Shift-Reduce and Reduce-Reduce Conflicts | शिफ्ट-रिड्यूस और रिड्यूस-रिड्यूस विरोध
T top_down | Top-Down Parsing | Top-Down Parsing की विधियाँ | ${T}; ${N}
M basics | Top-Down Parsing Fundamentals | Top-Down Parsing की मूल बातें
M recursive_descent | Recursive Descent Parsing | Recursive Descent Parsing की विधि
M predictive | Predictive Parsing | Predictive Parsing की विधि
M ll1 | LL(1) Parser | LL(1) Parser की संरचना
M first_set | FIRST Set | FIRST Set की गणना
M follow_set | FOLLOW Set | FOLLOW Set की गणना
M ll1_table | LL(1) Parsing Table | LL(1) Parsing Table बनाना
M left_recursion | Left Recursion Elimination | Left Recursion का निष्कासन
M left_factoring | Left Factoring | Left Factoring की विधि
M ll1_suitability | Grammar Suitability for LL(1) | LL(1) के लिए Grammar की उपयुक्तता
M predictive_errors | Error Handling in Predictive Parsing | Predictive Parsing में Error Handling
T bottom_up | Bottom-Up Parsing | Bottom-Up Parsing की विधियाँ | ${T}; ${N}
M basics | Bottom-Up Parsing Fundamentals | Bottom-Up Parsing की मूल बातें
M shift_reduce | Shift-Reduce Parsing | Shift-Reduce Parsing की विधि
M handles | Handle and Handle Pruning | Handle और Handle Pruning
M viable_prefixes | Viable Prefixes | Viable Prefixes की अवधारणा
M lr_parsing | LR Parsing | LR Parsing की विधि
M lr0_items | LR(0) Items | LR(0) Items बनाना
M slr | SLR(1) Parsing | SLR(1) Parsing की विधि
M clr | Canonical LR(1) Parsing | Canonical LR(1) Parsing की विधि
M lalr | LALR(1) Parsing | LALR(1) Parsing की विधि
M tables | Parsing Tables | Parsing Tables बनाना
M conflicts | Shift-Reduce and Reduce-Reduce Conflicts | Shift-Reduce और Reduce-Reduce Conflicts
M comparison | Comparison of LL, SLR, CLR and LALR | LL, SLR, CLR और LALR की तुलना
T sdt | Syntax-Directed Translation | Syntax-Directed Translation की अवधारणा | ${C}; ${T}
M sdd | Syntax-Directed Definitions (SDD) | Syntax-Directed Definitions (SDD) की परिभाषा
M sdt_schemes | Syntax-Directed Translation (SDT) | Syntax-Directed Translation (SDT) की विधि
M attributes | Attributes and Attribute Grammars | Attributes और Attribute Grammars
M synthesized | Synthesized Attributes | Synthesized Attributes की अवधारणा
M inherited | Inherited Attributes | Inherited Attributes की अवधारणा
M dependency_graphs | Dependency Graphs | Dependency Graphs बनाना
M evaluation_order | Evaluation Order | Evaluation Order का निर्धारण
M annotated_trees | Annotated Parse Trees | Annotated Parse Trees बनाना
M translation_schemes | Translation Schemes | Translation Schemes की संरचना
M applications | Applications of Syntax-Directed Translation | Syntax-Directed Translation के अनुप्रयोग
T semantic | Semantic Analysis | Semantic Analysis की प्रक्रिया | ${C}
M intro | Introduction to Semantic Analysis | Semantic Analysis का परिचय
M type_checking | Type Checking | Type Checking की विधि
M type_systems | Type Systems | Type Systems की अवधारणा
M type_expressions | Type Expressions | Type Expressions की संरचना
M type_conversion | Type Conversion | Type Conversion के प्रकार
M type_equivalence | Type Equivalence | Type Equivalence की जाँच
M static_dynamic | Static and Dynamic Type Checking | Static और Dynamic Type Checking
M scope_binding | Scope and Binding | Scope और Binding
M declaration_checking | Declaration Checking | Declarations की जाँच
M semantic_errors | Semantic Errors | Semantic Errors के प्रकार
M symbol_table | Symbol Table Use in Semantic Analysis | Semantic Analysis में Symbol Table का उपयोग
T intermediate_code | Intermediate Code Generation | Intermediate Code Generation की प्रक्रिया | ${T}
M ir | Intermediate Representation (IR) | Intermediate Representation (IR) के प्रकार
M three_address | Three-Address Code (TAC) | Three-Address Code (TAC) की संरचना
M quadruples | Quadruples | Quadruples की संरचना
M triples | Triples | Triples की संरचना
M indirect_triples | Indirect Triples | Indirect Triples की संरचना
M syntax_trees | Syntax Trees | Syntax Trees बनाना
M dag | Directed Acyclic Graphs (DAG) | Directed Acyclic Graphs (DAG) बनाना
M expressions | Translation of Expressions | Expressions का Translation
M boolean_expressions | Translation of Boolean Expressions | Boolean Expressions का Translation
M control_flow | Control Flow Statements | Control Flow Statements का Translation
M backpatching | Backpatching | Backpatching की विधि
M loops_conditionals | Intermediate Code for Loops and Conditionals | Loops और Conditionals के लिए Intermediate Code
T symbol_table | Symbol Table Management | Symbol Table Management की विधियाँ | ${C}
M intro | Introduction to Symbol Tables | Symbol Tables का परिचय
M operations | Symbol Table Operations | Symbol Table Operations के प्रकार
M organization | Symbol Table Organization | Symbol Table Organization की विधियाँ
M hash_tables | Hash Tables | Hash Tables से Implementation
M linked_list | Linked List Implementation | Linked List से Implementation
M scope | Scope Management | Scope Management की विधि
M nested_scopes | Handling Nested Scopes | Nested Scopes को संभालना
M attributes | Attributes Stored in Symbol Tables | Symbol Tables में Stored Attributes
M phases | Symbol Table in Compiler Phases | Compiler Phases में Symbol Table
T runtime | Runtime Environment | Runtime Environment की संरचना | ${C}
M storage_organization | Runtime Storage Organization | Runtime Storage Organization की संरचना
M static_dynamic | Static and Dynamic Allocation | Static और Dynamic Allocation
M stack_allocation | Stack Allocation | Stack Allocation की विधि
M heap_allocation | Heap Allocation | Heap Allocation की विधि
M activation_records | Activation Records | Activation Records की संरचना
M procedure_calls | Procedure Calls | Procedure Calls की प्रक्रिया
M parameter_passing | Parameter Passing Methods | Parameter Passing Methods के प्रकार
M non_local | Access to Non-Local Data | Non-Local Data तक पहुँच
M links | Static and Dynamic Links | Static और Dynamic Links
M memory_management | Memory Management | Runtime में Memory Management
T optimisation | Code Optimization | Code Optimization की तकनीकें | ${C}; ${T}
M intro | Introduction to Code Optimization | Code Optimization का परिचय
M machine_independent | Machine-Independent Optimization | Machine-Independent Optimization की तकनीकें
M machine_dependent | Machine-Dependent Optimization | Machine-Dependent Optimization की तकनीकें
M basic_blocks | Basic Blocks | Basic Blocks की पहचान
M flow_graphs | Control Flow Graphs (CFG) | Control Flow Graphs (CFG) बनाना
M cse | Common Subexpression Elimination | Common Subexpression Elimination की विधि
M constant_folding | Constant Folding | Constant Folding की विधि
M constant_propagation | Constant Propagation | Constant Propagation की विधि
M dead_code | Dead Code Elimination | Dead Code Elimination की विधि
M copy_propagation | Copy Propagation | Copy Propagation की विधि
M loop_optimization | Loop Optimization | Loop Optimization की तकनीकें
M loop_unrolling | Loop Unrolling | Loop Unrolling की विधि
M strength_reduction | Strength Reduction | Strength Reduction की विधि
M code_motion | Code Motion | Code Motion की विधि
M peephole | Peephole Optimization | Peephole Optimization की विधि
M dataflow_for_optimization | Data Flow Analysis for Optimization | Optimization के लिए Data Flow Analysis
M liveness | Liveness Analysis | जीवंतता विश्लेषण
T data_flow | Data Flow Analysis | Data Flow Analysis की विधियाँ | ${T}; ${N}
M intro | Introduction to Data Flow Analysis | Data Flow Analysis का परिचय
M reaching_definitions | Reaching Definitions | Reaching Definitions की गणना
M live_variables | Live Variable Analysis | Live Variable Analysis की विधि
M available_expressions | Available Expressions | Available Expressions की गणना
M ud_chains | Use-Definition Chains | Use-Definition Chains बनाना
M du_chains | Def-Use Chains | Def-Use Chains बनाना
M equations | Data Flow Equations | Data Flow Equations की संरचना
M forward_backward | Forward and Backward Analysis | Forward और Backward Analysis
M fixed_point | Fixed-Point Computation | Fixed-Point Computation की विधि
T code_generation | Code Generation | Code Generation की प्रक्रिया | ${C}; ${T}
M intro | Introduction to Code Generation | Code Generation का परिचय
M target_machine | Target Machine Architecture | Target Machine Architecture की संरचना
M instruction_selection | Instruction Selection | Instruction Selection की विधि
M register_allocation | Register Allocation | Register Allocation की विधि
M register_assignment | Register Assignment | Register Assignment की विधि
M instruction_scheduling | Instruction Scheduling | Instruction Scheduling की विधि
M addressing_modes | Addressing Modes | Code Generation में Addressing Modes
M basic_block_codegen | Basic Block Code Generation | Basic Block के लिए Code Generation
M design_issues | Code Generator Design Issues | Code Generator Design के मुद्दे
M machine_code | Machine Code Generation | Machine Code Generation की प्रक्रिया
T error_handling | Error Handling and Recovery | Error Handling और Recovery | ${C}
M error_types | Types of Compiler Errors | Compiler Errors के प्रकार
M lexical_errors | Lexical Errors (Error Handling) | Lexical Errors (Error Handling) की पहचान
M syntax_errors | Syntax Errors | Syntax Errors की पहचान
M semantic_errors | Semantic Errors (Error Handling) | Semantic Errors (Error Handling) की पहचान
M detection | Error Detection | Error Detection की विधि
M panic_mode | Panic Mode Recovery | Panic Mode Recovery की विधि
M phrase_level | Phrase-Level Recovery | Phrase-Level Recovery की विधि
M error_productions | Error Productions | Error Productions का उपयोग
M global_correction | Global Correction | Global Correction की विधि
M reporting | Error Reporting | Error Reporting की विधि

C operating_systems | Operating Systems | ऑपरेटिंग सिस्टम | professional_it.operating_system
T fundamentals | Operating System Fundamentals | Operating System की मूल बातें | ${C}
M intro | Introduction to Operating Systems | Operating Systems का परिचय
M objectives | Objectives and Functions of OS | OS के उद्देश्य और कार्य
M types_overview | Types of Operating Systems: Overview | Operating Systems के प्रकार: एक झलक
M batch | Batch Operating System | Batch Operating System की अवधारणा
M multiprogramming | Multiprogramming OS | Multiprogramming OS की अवधारणा
M multitasking | Multitasking OS | Multitasking OS की अवधारणा
M multiprocessing | Multiprocessing OS | Multiprocessing OS की अवधारणा
M time_sharing | Time-Sharing OS | Time-Sharing OS की अवधारणा
M real_time | Real-Time OS | Real-Time OS की अवधारणा
M distributed | Distributed OS | Distributed OS की अवधारणा
M network | Network OS | Network OS की अवधारणा
M components_services | OS Components and Services | OS Components और Services
M system_calls | System Calls | System Calls की अवधारणा
M kernel_shell | Kernel and Shell | Kernel और Shell
M user_kernel_mode | User Mode and Kernel Mode | User Mode और Kernel Mode
T os_types | Types of Operating Systems | Operating Systems के प्रकार | ${C}
M batch_processing | Batch Processing Systems | Batch Processing Systems की विशेषताएँ
M multiprogramming | Multiprogramming Systems | Multiprogramming Systems की विशेषताएँ
M multitasking | Multitasking Systems | Multitasking Systems की विशेषताएँ
M time_sharing | Time-Sharing Systems | Time-Sharing Systems की विशेषताएँ
M multiprocessing | Multiprocessing Systems | Multiprocessing Systems की विशेषताएँ
M distributed | Distributed Systems | Distributed Systems की विशेषताएँ
M network | Network Operating Systems | Network Operating Systems की विशेषताएँ
M real_time | Real-Time Operating Systems | Real-Time Operating Systems की विशेषताएँ
M embedded | Embedded Operating Systems | Embedded Operating Systems की विशेषताएँ
M mobile | Mobile Operating Systems | Mobile Operating Systems की विशेषताएँ
M comparison | Comparison of OS Types | OS Types की तुलना
T architecture | OS Architecture, Kernel and System Calls | OS Architecture, Kernel और System Calls | ${C}
M monolithic | Monolithic Kernel | Monolithic Kernel की संरचना
M microkernel | Microkernel | Microkernel की संरचना
M hybrid | Hybrid Kernel | Hybrid Kernel की संरचना
M layered | Layered Architecture | Layered Architecture की संरचना
M modular | Modular Architecture | Modular Architecture की संरचना
M virtual_machines | Virtual Machines | Virtual Machines की अवधारणा
M syscall_interface | System Call Interface | System Call Interface की संरचना
M syscall_types | Types of System Calls | System Calls के प्रकार
M process_control | Process Control Calls | Process Control Calls के उदाहरण
M file_calls | File Management Calls | File Management Calls के उदाहरण
M device_calls | Device Management Calls | Device Management Calls के उदाहरण
M info_calls | Information Maintenance Calls | Information Maintenance Calls के उदाहरण
M comm_calls | Communication Calls | Communication Calls के उदाहरण
M interrupts_traps | Interrupts and Traps | Interrupts और Traps
T processes | Process Management and Process States | Process Management और Process States | ${C}
M program_vs_process | Program vs Process | Program बनाम Process
M pcb | Process Control Block (PCB) | Process Control Block (PCB) की संरचना
M process_states | Process States | Process States के प्रकार
M state_diagram | Process State Transition Diagram | Process State Transition Diagram बनाना
M creation_termination | Process Creation and Termination | Process Creation और Termination
M context_switching | Context Switching | Context Switching की प्रक्रिया
M queues | Process Queues | Process Queues के प्रकार
M process_scheduling | Process Scheduling | Process Scheduling की अवधारणा
M schedulers | Long-Term, Short-Term and Medium-Term Schedulers | Long-Term, Short-Term और Medium-Term Schedulers
M dispatcher | Dispatcher | Dispatcher का कार्य
M ipc | Inter-Process Communication (IPC) | Inter-Process Communication (IPC) की विधियाँ
M shared_memory_messages | Shared Memory and Message Passing | Shared Memory और Message Passing
M system_calls | System Calls | सिस्टम कॉल
M threads | Threads and Context Switching | थ्रेड और संदर्भ परिवर्तन
T scheduling | CPU Scheduling | CPU Scheduling के Algorithms | ${N}
M burst_cycle | CPU-I/O Burst Cycle | CPU-I/O Burst Cycle की अवधारणा
M criteria | Scheduling Criteria | Scheduling Criteria के प्रकार
M preemptive | Preemptive and Non-Preemptive Scheduling | Preemptive और Non-Preemptive Scheduling
M fcfs | First Come First Served (FCFS) | First Come First Served (FCFS) की विधि
M sjf | Shortest Job First (SJF) | Shortest Job First (SJF) की विधि
M srtf | Shortest Remaining Time First (SRTF) | Shortest Remaining Time First (SRTF) की विधि
M priority | Priority Scheduling | Priority Scheduling की विधि
M round_robin | Round Robin Scheduling | Round Robin Scheduling की विधि
M multilevel_queue | Multilevel Queue Scheduling | Multilevel Queue Scheduling की विधि
M mlfq | Multilevel Feedback Queue Scheduling | Multilevel Feedback Queue Scheduling की विधि
M waiting_time | Waiting Time | Waiting Time की गणना
M turnaround_time | Turnaround Time | Turnaround Time की गणना
M response_time | Response Time | Response Time की गणना
M throughput_utilization | Throughput and CPU Utilization | Throughput और CPU Utilization
M numericals | Numerical Problems | CPU Scheduling के Numerical प्रश्न
M fcfs_sjf | FCFS, SJF, SRTF | एफ़सीएफ़एस, एसजेएफ़, एसआरटीएफ़
M rr_priority | Round Robin and Priority | राउंड रॉबिन और प्राथमिकता
M scheduling_metrics | Waiting, Turnaround and Response Time | प्रतीक्षा, टर्नअराउंड और प्रतिक्रिया समय
T threads | Threads and Multithreading | Threads और Multithreading | ${C}
M intro | Introduction to Threads | Threads का परिचय
M process_vs_thread | Process vs Thread | Process बनाम Thread
M user_threads | User-Level Threads | User-Level Threads की अवधारणा
M kernel_threads | Kernel-Level Threads | Kernel-Level Threads की अवधारणा
M models | Multithreading Models | Multithreading Models के प्रकार
M many_to_one | Many-to-One Model | Many-to-One Model की संरचना
M one_to_one | One-to-One Model | One-to-One Model की संरचना
M many_to_many | Many-to-Many Model | Many-to-Many Model की संरचना
M libraries | Thread Libraries | Thread Libraries के उदाहरण
M synchronization | Thread Synchronization | Thread Synchronization की विधि
M benefits | Benefits of Multithreading | Multithreading के लाभ
M scheduling | Thread Scheduling | Thread Scheduling की विधि
M multicore | Multicore Programming | Multicore Programming की अवधारणा
T synchronisation | Process Synchronization | Process Synchronization की विधियाँ | ${C}; ${T}
M race_conditions | Race Conditions | Race Conditions की अवधारणा
M critical_section | Critical Section Problem | Critical Section Problem की अवधारणा
M mutual_exclusion | Mutual Exclusion | Mutual Exclusion की शर्त
M progress_bounded | Progress and Bounded Waiting | Progress और Bounded Waiting
M peterson | Peterson's Solution | Peterson's Solution की विधि
M mutex | Mutex Locks | Mutex Locks का उपयोग
M semaphores | Semaphores | Semaphores का उपयोग
M binary_counting | Binary and Counting Semaphores | Binary और Counting Semaphores
M monitors | Monitors | Monitors की अवधारणा
M condition_variables | Condition Variables | Condition Variables का उपयोग
M classic_problems | Classical Synchronization Problems | Classical Synchronization Problems का परिचय
M producer_consumer | Producer-Consumer Problem | Producer-Consumer की समस्या
M readers_writers | Readers-Writers Problem | Readers-Writers की समस्या
M dining_philosophers | Dining Philosophers Problem | Dining Philosophers की समस्या
T deadlock | Deadlocks | Deadlocks की अवधारणा | ${N}; ${C}
M intro | Introduction to Deadlocks | Deadlocks का परिचय
M necessary_conditions | Necessary Conditions for Deadlock | Deadlock की आवश्यक शर्तें
M mutual_exclusion | Mutual Exclusion (Deadlock Condition) | Mutual Exclusion (Deadlock की शर्त)
M hold_wait | Hold and Wait | Hold and Wait की शर्त
M no_preemption | No Preemption | No Preemption की शर्त
M circular_wait | Circular Wait | Circular Wait की शर्त
M rag | Resource Allocation Graph | Resource Allocation Graph बनाना
M prevention | Deadlock Prevention | Deadlock Prevention की विधियाँ
M avoidance | Deadlock Avoidance | Deadlock Avoidance की विधियाँ
M bankers | Banker's Algorithm | Banker's Algorithm की विधि
M safe_unsafe | Safe and Unsafe States | Safe और Unsafe States
M detection | Deadlock Detection | Deadlock Detection की विधि
M recovery | Deadlock Recovery | Deadlock Recovery की विधियाँ
M starvation | Starvation vs Deadlock | Starvation बनाम Deadlock
M conditions | Necessary Conditions and RAG | आवश्यक शर्तें और आरएजी
M detection_recovery | Detection and Recovery | पहचान और पुनर्प्राप्ति
T memory_management | Memory Management | Memory Management की विधियाँ | ${N}; ${C}
M basics | Memory Management Fundamentals | Memory Management की मूल बातें
M logical_physical | Logical and Physical Address | Logical और Physical Address
M address_binding | Address Binding | Address Binding की प्रक्रिया
M dynamic_loading_linking | Dynamic Loading and Linking | Dynamic Loading और Linking
M contiguous | Contiguous Memory Allocation | Contiguous Memory Allocation की विधि
M partitioning | Fixed and Variable Partitioning | Fixed और Variable Partitioning
M fragmentation | Internal and External Fragmentation | Internal और External Fragmentation
M compaction | Compaction | Compaction की प्रक्रिया
M swapping | Swapping | Swapping की प्रक्रिया
M protection | Memory Protection | Memory Protection की विधि
M base_limit | Base and Limit Registers | Base और Limit Registers
M paging | Paging and Page Tables | पेजिंग और पेज टेबल
M segmentation | Segmentation | सेगमेंटेशन
M tlb | TLB and Effective Access Time | टीएलबी और प्रभावी अभिगम समय
M page_replacement | Page Replacement (FIFO, LRU, Optimal) | पेज प्रतिस्थापन
M thrashing | Thrashing and Working Set | थ्रैशिंग और वर्किंग सेट
T paging_segmentation | Paging and Segmentation | Paging और Segmentation | ${N}; ${C}
M paging_basics | Paging Fundamentals | Paging की मूल बातें
M pages_frames | Pages and Frames | Pages और Frames
M page_tables | Page Tables | Page Tables की संरचना
M multilevel | Multilevel Paging | Multilevel Paging की संरचना
M inverted | Inverted Page Tables | Inverted Page Tables की संरचना
M tlb | Translation Lookaside Buffer (TLB) | Translation Lookaside Buffer (TLB) का कार्य
M segmentation | Segmentation | Segmentation की अवधारणा
M segment_tables | Segment Tables | Segment Tables की संरचना
M segmented_paging | Segmentation with Paging | Paging के साथ Segmentation
M address_translation | Address Translation | Address Translation की प्रक्रिया
M page_offset | Page Number and Offset Calculations | Page Number और Offset की गणना
M fragmentation | Internal and External Fragmentation (Paging and Segmentation) | Paging और Segmentation में Internal और External Fragmentation
T virtual_memory | Virtual Memory | Virtual Memory की अवधारणा | ${N}; ${C}
M basics | Virtual Memory Fundamentals | Virtual Memory की मूल बातें
M demand_paging | Demand Paging | Demand Paging की प्रक्रिया
M page_faults | Page Faults | Page Faults की गणना
M page_replacement | Page Replacement Algorithms | Page Replacement Algorithms का परिचय
M fifo | FIFO | FIFO Page Replacement की विधि
M optimal | Optimal Page Replacement | Optimal Page Replacement की विधि
M lru | LRU | LRU Page Replacement की विधि
M lfu | LFU | LFU Page Replacement की विधि
M second_chance | Second Chance Algorithm | Second Chance Algorithm की विधि
M clock | Clock Algorithm | Clock Algorithm की विधि
M belady | Belady's Anomaly | Belady's Anomaly की अवधारणा
M thrashing | Thrashing | Thrashing की अवधारणा
M working_set | Working Set Model | Working Set Model की अवधारणा
M locality | Locality of Reference | Locality of Reference की अवधारणा
M eat | Effective Access Time | Effective Access Time की गणना
T file_systems | File System Management | File System Management की विधियाँ | ${C}; ${N}
M concepts | File Concepts and Attributes | File Concepts और Attributes
M operations | File Operations | File Operations के प्रकार
M types | File Types | File Types के प्रकार
M access_methods | File Access Methods | File Access Methods का परिचय
M sequential | Sequential Access | Sequential Access की विधि
M direct | Direct Access | Direct Access की विधि
M indexed_access | Indexed Access | Indexed Access की विधि
M directories | Directory Structures | Directory Structures का परिचय
M single_two_level | Single-Level and Two-Level Directories | Single-Level और Two-Level Directories
M tree_directories | Tree-Structured Directories | Tree-Structured Directories की संरचना
M graph_directories | Acyclic and General Graph Directories | Acyclic और General Graph Directories
M allocation | File Allocation Methods | File Allocation Methods का परिचय
M contiguous | Contiguous Allocation | Contiguous Allocation की विधि
M linked | Linked Allocation | Linked Allocation की विधि
M indexed | Indexed Allocation | Indexed Allocation की विधि
M free_space | Free Space Management | Free Space Management की विधियाँ
M protection | File Protection | File Protection की विधियाँ
M disk_scheduling | Disk Scheduling | डिस्क शेड्यूलिंग
T io_systems | I/O Systems and Device Management | I/O Systems और Device Management | ${C}
M hardware | I/O Hardware | I/O Hardware की संरचना
M controllers | I/O Controllers | I/O Controllers का कार्य
M drivers | Device Drivers | Device Drivers का कार्य
M programmed | Programmed I/O | Programmed I/O की विधि
M interrupt_driven | Interrupt-Driven I/O | Interrupt-Driven I/O की विधि
M dma | Direct Memory Access (DMA) | Direct Memory Access (DMA) की विधि
M buffering | Buffering | Buffering की विधि
M caching | Caching | Caching की विधि
M spooling | Spooling | Spooling की विधि
M blocking | Blocking and Non-Blocking I/O | Blocking और Non-Blocking I/O
M sync_async | Synchronous and Asynchronous I/O | Synchronous और Asynchronous I/O
M device_allocation | Device Allocation | Device Allocation की विधि
M kernel_io | Kernel I/O Subsystem | Kernel I/O Subsystem की संरचना
T disk | Disk Management and Disk Scheduling | Disk Management और Disk Scheduling | ${N}; ${C}
M structure | Disk Structure | Disk Structure की संरचना
M access_time | Disk Access Time | Disk Access Time की गणना
M seek_time | Seek Time | Seek Time की गणना
M rotational_latency | Rotational Latency | Rotational Latency की गणना
M transfer_time | Transfer Time | Transfer Time की गणना
M scheduling_algorithms | Disk Scheduling Algorithms | Disk Scheduling Algorithms का परिचय
M fcfs | FCFS | FCFS Disk Scheduling की विधि
M sstf | SSTF | SSTF Disk Scheduling की विधि
M scan | SCAN | SCAN Disk Scheduling की विधि
M c_scan | C-SCAN | C-SCAN Disk Scheduling की विधि
M look | LOOK | LOOK Disk Scheduling की विधि
M c_look | C-LOOK | C-LOOK Disk Scheduling की विधि
M formatting | Disk Formatting | Disk Formatting की प्रक्रिया
M boot_blocks | Boot Blocks | Boot Blocks की अवधारणा
M bad_blocks | Bad Block Management | Bad Block Management की विधि
M raid | RAID Levels | RAID Levels के प्रकार
T protection_security | Protection and Security | Protection और Security | ${C}
M protection_basics | OS Protection Fundamentals | OS Protection की मूल बातें
M principles | Security Principles | Security के सिद्धांत
M authn_authz | Authentication and Authorization | Authentication और Authorization
M access_control | Access Control | Access Control की विधियाँ
M access_matrix | Access Matrix | Access Matrix की संरचना
M domains | Protection Domains | Protection Domains की अवधारणा
M acl_capability | ACL and Capability Lists | ACL और Capability Lists
M permissions | User and Kernel Permissions | User और Kernel Permissions
M malware | Malware and Threats | Malware और Threats
M privilege_escalation | Privilege Escalation | Privilege Escalation की अवधारणा
M buffer_overflow | Buffer Overflow | Buffer Overflow की अवधारणा
M secure_design | Secure Operating System Design | Secure Operating System Design के सिद्धांत
T distributed_os | Distributed Operating Systems | Distributed Operating Systems की अवधारणा | ${C}
M basics | Distributed System Fundamentals | Distributed System की मूल बातें
M architecture | Distributed OS Architecture | Distributed OS Architecture की संरचना
M communication | Communication Models | Communication Models के प्रकार
M rpc | Remote Procedure Call (RPC) | Remote Procedure Call (RPC) की प्रक्रिया
M dfs | Distributed File Systems | Distributed File Systems की संरचना
M sync | Distributed Synchronization | Distributed Synchronization की विधियाँ
M mutual_exclusion | Distributed Mutual Exclusion | Distributed Mutual Exclusion की विधियाँ
M deadlocks | Distributed Deadlocks | Distributed Deadlocks की पहचान
M fault_tolerance | Fault Tolerance | Fault Tolerance की विधियाँ
M replication | Replication | Replication की विधियाँ
M load_balancing | Load Balancing | Load Balancing की विधियाँ
T linux_windows | Linux and Windows Operating System | Linux और Windows Operating System | ${C}
M linux_architecture | Linux Architecture | Linux Architecture की संरचना
M linux_kernel_shell | Linux Kernel and Shell | Linux Kernel और Shell
M linux_fs | Linux File System | Linux File System की संरचना
M linux_commands | Linux Commands | Linux Commands का उपयोग
M linux_processes | Process Management in Linux | Linux में Process Management
M linux_permissions | Linux Permissions | Linux Permissions की व्यवस्था
M windows_architecture | Windows Architecture | Windows Architecture की संरचना
M windows_processes | Windows Process and Thread Management | Windows Process और Thread Management
M windows_memory | Windows Memory Management | Windows Memory Management की विधि
M windows_fs | Windows File System | Windows File System की संरचना
M ntfs_fat | NTFS and FAT | NTFS और FAT
M linux_vs_windows | Linux vs Windows | Linux बनाम Windows

C dbms | Database Management Systems | डेटाबेस मैनेजमेंट सिस्टम (DBMS) | professional_it.dbms
T introduction | Introduction to DBMS | DBMS का परिचय | ${C}
M intro | Introduction to Database and DBMS | Database और DBMS का परिचय
M file_vs_dbms | File System vs DBMS | File System बनाम DBMS
M pros_cons | Advantages and Disadvantages of DBMS | DBMS के लाभ और हानियाँ
M applications | Database Applications | Database के अनुप्रयोग
M users_dba | Database Users and DBA | Database Users और DBA
M languages | Database Languages: DDL, DML, DCL, TCL and DQL | Database Languages: DDL, DML, DCL, TCL और DQL
M system_architecture | Database System Architecture | Database System Architecture की संरचना
M three_schema | Three-Schema Architecture | Three-Schema Architecture की संरचना
M data_independence | Data Independence | Data Independence की अवधारणा
M logical_physical | Logical and Physical Data Independence | Logical और Physical Data Independence
T models | Database Models and Architecture | Database Models और Architecture | ${C}
M hierarchical | Hierarchical Database Model | Hierarchical Database Model की संरचना
M network | Network Database Model | Network Database Model की संरचना
M relational | Relational Database Model | Relational Database Model की संरचना
M object_oriented | Object-Oriented Database Model | Object-Oriented Database Model की संरचना
M object_relational | Object-Relational Model | Object-Relational Model की संरचना
M client_server | Client-Server Architecture | Client-Server Architecture की संरचना
M tiers | Two-Tier and Three-Tier Architecture | Two-Tier और Three-Tier Architecture
M centralized_distributed | Centralized and Distributed Databases | Centralized और Distributed Databases
M schema_instance | Schema and Instance | Schema और Instance
T er_model | ER Model and Relational Model | ER Model और Relational Model | ${DZ}; ${C}
M entities | Entity, Entity Set and Attributes | Entity, Entity Set और Attributes
M simple_composite | Simple and Composite Attributes | Simple और Composite Attributes
M single_multi | Single-Valued and Multivalued Attributes | Single-Valued और Multivalued Attributes
M derived | Derived Attributes | Derived Attributes की अवधारणा
M relationships | Relationships and Relationship Sets | Relationships और Relationship Sets
M cardinality | Cardinality Constraints | Cardinality Constraints के प्रकार
M participation | Participation Constraints | Participation Constraints के प्रकार
M weak_strong | Weak and Strong Entities | Weak और Strong Entities
M er_diagrams | ER Diagrams | ER Diagrams बनाना
M eer | Extended ER Model | Extended ER Model की अवधारणा
M relational_basics | Relational Model Fundamentals | Relational Model की मूल बातें
M tables_tuples | Tables, Tuples and Attributes | Tables, Tuples और Attributes
M relational_schema | Relational Schema | Relational Schema की संरचना
M er_to_relational | ER to Relational Mapping | ईआर से संबंधपरक मानचित्रण
T keys | Keys and Constraints | Keys और Constraints | ${C}; ${N}
M super_key | Super Key | Super Key की परिभाषा
M candidate_key | Candidate Key | Candidate Key की परिभाषा
M primary_key | Primary Key | Primary Key की परिभाषा
M alternate_key | Alternate Key | Alternate Key की परिभाषा
M foreign_key | Foreign Key | Foreign Key की परिभाषा
M composite_key | Composite Key | Composite Key की परिभाषा
M unique_key | Unique Key | Unique Key की परिभाषा
M surrogate_key | Surrogate Key | Surrogate Key की परिभाषा
M entity_integrity | Entity Integrity | Entity Integrity का नियम
M referential_integrity | Referential Integrity | Referential Integrity का नियम
M domain_constraints | Domain Constraints | Domain Constraints के प्रकार
M sql_constraints | NOT NULL, UNIQUE, CHECK and DEFAULT | NOT NULL, UNIQUE, CHECK और DEFAULT
M pk_vs_fk | Primary Key vs Foreign Key | Primary Key बनाम Foreign Key
T relational_model | Relational Algebra and Relational Calculus | Relational Algebra और Relational Calculus | ${T}; ${C}
M relational_algebra | Relational Algebra Fundamentals | Relational Algebra की मूल बातें
M selection | Selection (σ) | Selection (σ) संक्रिया
M projection | Projection (π) | Projection (π) संक्रिया
M union | Union (∪) | Union (∪) संक्रिया
M difference | Set Difference (−) | Set Difference (−) संक्रिया
M cartesian | Cartesian Product (×) | Cartesian Product (×) संक्रिया
M rename | Rename (ρ) | Rename (ρ) संक्रिया
M intersection | Intersection | Intersection संक्रिया
M joins | Joins: Theta, Equi and Natural | Joins: Theta, Equi और Natural
M outer_joins | Outer Joins | Outer Joins के प्रकार
M division | Division Operation | Division संक्रिया
M tuple_calculus | Tuple Relational Calculus | Tuple Relational Calculus की अवधारणा
M domain_calculus | Domain Relational Calculus | Domain Relational Calculus की अवधारणा
M algebra_vs_calculus | Relational Algebra vs Relational Calculus | Relational Algebra बनाम Relational Calculus
M keys | Super, Candidate, Primary and Foreign Keys | सुपर, उम्मीदवार, प्राथमिक और विदेशी कुंजियाँ
T sql_ddl | SQL Fundamentals and Data Definition Language | SQL Fundamentals और Data Definition Language | ${T}; ${DZ}
M intro_sql | Introduction to SQL | SQL का परिचय
M data_types | SQL Data Types | SQL Data Types के प्रकार
M create_alter_drop | CREATE, ALTER and DROP | CREATE, ALTER और DROP
M truncate | TRUNCATE | TRUNCATE कमांड का उपयोग
M constraints | Constraints in SQL | SQL में Constraints
M create_table | CREATE TABLE | CREATE TABLE कमांड का उपयोग
M alter_table | ALTER TABLE | ALTER TABLE कमांड का उपयोग
M drop_table | DROP TABLE | DROP TABLE कमांड का उपयोग
M schema_creation | Database and Schema Creation | Database और Schema Creation
M ddl_commands | DDL Commands | DDL Commands का परिचय
M syntax | SQL Syntax and Query Structure | SQL Syntax और Query Structure
T sql | SQL Data Manipulation and Queries | SQL Data Manipulation और Queries | ${T}; ${DZ}
M insert | INSERT Statement | INSERT Statement का उपयोग
M update | UPDATE Statement | UPDATE Statement का उपयोग
M delete | DELETE Statement | DELETE Statement का उपयोग
M select | SELECT Statement | SELECT Statement का उपयोग
M where | WHERE Clause | WHERE Clause का उपयोग
M distinct | DISTINCT | DISTINCT का उपयोग
M order_by | ORDER BY | ORDER BY का उपयोग
M group_by | GROUP BY | GROUP BY का उपयोग
M having | HAVING | HAVING का उपयोग
M aggregates | Aggregate Functions | Aggregate Functions का उपयोग
M aggregate_list | COUNT, SUM, AVG, MIN and MAX | COUNT, SUM, AVG, MIN और MAX
M predicates | LIKE, IN, BETWEEN and EXISTS | LIKE, IN, BETWEEN और EXISTS
M nulls | NULL Handling | NULL Values को संभालना
M operators | SQL Operators and Conditions | SQL Operators और Conditions
M ddl_dml | DDL and DML | डीडीएल और डीएमएल
M joins | Joins | जॉइन
M subqueries | Nested and Correlated Subqueries | नेस्टेड और सहसंबद्ध उपप्रश्न
M views_constraints | Views, Constraints and Triggers | व्यू, प्रतिबंध और ट्रिगर
T sql_advanced | SQL Joins, Subqueries and Advanced SQL | SQL Joins, Subqueries और Advanced SQL | ${T}; ${DZ}
M inner_join | INNER JOIN | INNER JOIN का उपयोग
M left_join | LEFT OUTER JOIN | LEFT OUTER JOIN का उपयोग
M right_join | RIGHT OUTER JOIN | RIGHT OUTER JOIN का उपयोग
M full_join | FULL OUTER JOIN | FULL OUTER JOIN का उपयोग
M cross_join | CROSS JOIN | CROSS JOIN का उपयोग
M self_join | SELF JOIN | SELF JOIN का उपयोग
M equi_natural | Equi Join and Natural Join | Equi Join और Natural Join
M nested | Nested Queries | Nested Queries का उपयोग
M correlated | Correlated Subqueries | Correlated Subqueries का उपयोग
M any_all | ANY and ALL | ANY और ALL
M exists | EXISTS and NOT EXISTS | EXISTS और NOT EXISTS
M set_ops | UNION, UNION ALL and INTERSECT | UNION, UNION ALL और INTERSECT
M minus | MINUS / EXCEPT | MINUS / EXCEPT का उपयोग
M case | CASE Expression | CASE Expression का उपयोग
T functional_dependencies | Functional Dependencies | Functional Dependencies की अवधारणा | ${C}; ${N}
M intro | Introduction to Functional Dependencies | Functional Dependencies का परिचय
M trivial | Trivial and Non-Trivial Dependencies | Trivial और Non-Trivial Dependencies
M full | Full Functional Dependency | Full Functional Dependency की परिभाषा
M partial | Partial Dependency | Partial Dependency की परिभाषा
M transitive | Transitive Dependency | Transitive Dependency की परिभाषा
M closure | Attribute Closure | Attribute Closure की गणना
M candidate_keys | Candidate Key Calculation | Candidate Key की गणना
M armstrong | Armstrong's Axioms | Armstrong's Axioms के नियम
M closure_rules | Attribute Closure Rules | Attribute Closure के नियम
M minimal_cover | Minimal Cover | Minimal Cover की गणना
M canonical_cover | Canonical Cover | Canonical Cover की गणना
M inference | Functional Dependency Inference | Functional Dependency Inference के नियम
T normalisation | Database Normalization | Database Normalization की विधियाँ | ${C}; ${N}
M anomalies | Database Anomalies | Database Anomalies का परिचय
M anomaly_types | Insertion, Deletion and Update Anomalies | Insertion, Deletion और Update Anomalies
M nf1 | First Normal Form (1NF) | First Normal Form (1NF) की शर्तें
M nf2 | Second Normal Form (2NF) | Second Normal Form (2NF) की शर्तें
M nf3 | Third Normal Form (3NF) | Third Normal Form (3NF) की शर्तें
M bcnf | Boyce-Codd Normal Form (BCNF) | Boyce-Codd Normal Form (BCNF) की शर्तें
M nf4 | Fourth Normal Form (4NF) | Fourth Normal Form (4NF) की शर्तें
M nf5 | Fifth Normal Form (5NF) | Fifth Normal Form (5NF) की शर्तें
M mvd | Multivalued Dependencies | Multivalued Dependencies की अवधारणा
M join_dependencies | Join Dependencies | Join Dependencies की अवधारणा
M decomposition | Lossless Decomposition | Lossless Decomposition की जाँच
M dependency_preservation | Dependency Preservation | Dependency Preservation की जाँच
M nf3_vs_bcnf | 3NF vs BCNF | 3NF बनाम BCNF
M fd | Functional Dependencies and Closure | फलनात्मक निर्भरताएँ और संवरक
M normal_forms | 1NF, 2NF, 3NF, BCNF | 1NF, 2NF, 3NF, BCNF के नियम
T transactions | Transaction Management | Transaction Management की अवधारणा | ${C}; ${T}
M intro | Introduction to Transactions | Transactions का परिचय
M states | Transaction States | Transaction States के प्रकार
M acid | ACID Properties | ACID Properties की अवधारणा
M atomicity | Atomicity | Atomicity का गुण
M consistency | Consistency | Consistency का गुण
M isolation | Isolation | Isolation का गुण
M durability | Durability | Durability का गुण
M schedules | Transaction Schedules | Transaction Schedules की अवधारणा
M serial | Serial and Non-Serial Schedules | Serial और Non-Serial Schedules
M serializability | Serializability | Serializability की अवधारणा
M serialisability | Conflict Serializability | Conflict Serializability की जाँच
M view_serializability | View Serializability | View Serializability की जाँच
M recoverable | Recoverable Schedules | Recoverable Schedules की पहचान
M cascading | Cascading Rollback | Cascading Rollback की अवधारणा
M cascadeless_strict | Cascadeless and Strict Schedules | Cascadeless और Strict Schedules
M locking | Two-phase Locking and Timestamps | द्वि-चरण लॉकिंग और टाइमस्टैम्प
M recovery | Recoverability and Recovery | पुनर्प्राप्ति योग्यता और पुनर्प्राप्ति
T concurrency | Concurrency Control | Concurrency Control की विधियाँ | ${C}; ${T}
M concurrent_execution | Concurrent Transaction Execution | Concurrent Transaction Execution की अवधारणा
M problems | Concurrency Problems | Concurrency Problems के प्रकार
M lost_update | Lost Update Problem | Lost Update की समस्या
M dirty_read | Dirty Read | Dirty Read की समस्या
M non_repeatable | Non-Repeatable Read | Non-Repeatable Read की समस्या
M phantom | Phantom Read | Phantom Read की समस्या
M lock_protocols | Lock-Based Protocols | Lock-Based Protocols की विधि
M shared_exclusive | Shared and Exclusive Locks | Shared और Exclusive Locks
M two_pl | Two-Phase Locking (2PL) | Two-Phase Locking (2PL) की विधि
M strict_rigorous | Strict 2PL and Rigorous 2PL | Strict 2PL और Rigorous 2PL
M timestamp | Timestamp Ordering | Timestamp Ordering की विधि
M optimistic | Optimistic Concurrency Control | Optimistic Concurrency Control की विधि
M deadlock | Deadlock in DBMS | DBMS में Deadlock
M deadlock_handling | Deadlock Prevention and Detection | Deadlock Prevention और Detection
M mvcc | Multiversion Concurrency Control (MVCC) | Multiversion Concurrency Control (MVCC) की विधि
T recovery | Database Recovery System | Database Recovery System की विधियाँ | ${C}
M failure_types | Database Failure Types | Database Failure के प्रकार
M transaction_failure | Transaction Failure | Transaction Failure की स्थिति
M system_crash | System Crash | System Crash की स्थिति
M disk_failure | Disk Failure | Disk Failure की स्थिति
M log_based | Log-Based Recovery | Log-Based Recovery की विधि
M wal | Write-Ahead Logging (WAL) | Write-Ahead Logging (WAL) की विधि
M deferred | Deferred Database Modification | Deferred Database Modification की विधि
M immediate | Immediate Database Modification | Immediate Database Modification की विधि
M checkpoints | Checkpoints | Checkpoints का उपयोग
M undo_redo | Undo and Redo Operations | Undo और Redo Operations
M shadow_paging | Shadow Paging | Shadow Paging की विधि
M techniques | Recovery Techniques | Recovery Techniques के प्रकार
T indexing | Indexing and Hashing | Indexing और Hashing | ${N}
M intro | Introduction to Indexing | Indexing का परिचय
M index_types | Primary Index | Primary Index की संरचना
M secondary | Secondary Index | Secondary Index की संरचना
M clustering | Clustering Index | Clustering Index की संरचना
M dense_sparse | Dense and Sparse Index | Dense और Sparse Index
M multilevel | Multilevel Indexing | Multilevel Indexing की संरचना
M b_tree | B-Tree | B-Tree की संरचना
M bplus_trees | B+ Tree | B+ Tree की संरचना
M static_hashing | Static Hashing | Static Hashing की विधि
M dynamic_hashing | Dynamic Hashing | Dynamic Hashing की विधि
M extendible | Extendible Hashing | Extendible Hashing की विधि
M linear_hashing | Linear Hashing | Linear Hashing की विधि
M collisions | Collision Resolution | Collision Resolution की विधियाँ
M performance | Indexing Performance | Indexing Performance का विश्लेषण
T query_processing | Query Processing and Optimization | Query Processing और Optimization | ${C}; ${N}
M basics | Query Processing Fundamentals | Query Processing की मूल बातें
M parsing | Query Parsing and Translation | Query Parsing और Translation
M evaluation_plans | Query Evaluation Plans | Query Evaluation Plans की संरचना
M optimization | Query Optimization | Query Optimization की अवधारणा
M heuristic | Heuristic Optimization | Heuristic Optimization की विधि
M cost_based | Cost-Based Optimization | Cost-Based Optimization की विधि
M pushdown | Selection and Projection Pushdown | Selection और Projection Pushdown
M join_ordering | Join Ordering | Join Ordering की विधि
M execution_algorithms | Query Execution Algorithms | Query Execution Algorithms के प्रकार
M join_algorithms | Join Algorithms | Join Algorithms के प्रकार
M cost_estimation | Query Cost Estimation | Query Cost की गणना
M plan_analysis | Execution Plan Analysis | Execution Plan का विश्लेषण
T distributed | Distributed Databases | Distributed Databases की अवधारणा | ${C}
M basics | Distributed DBMS Fundamentals | Distributed DBMS की मूल बातें
M architecture | Distributed Database Architecture | Distributed Database Architecture की संरचना
M fragmentation | Data Fragmentation | Data Fragmentation की अवधारणा
M horizontal_vertical | Horizontal and Vertical Fragmentation | Horizontal और Vertical Fragmentation
M replication | Data Replication | Data Replication की विधि
M allocation | Data Allocation | Data Allocation की विधि
M query_processing | Distributed Query Processing | Distributed Query Processing की विधि
M transactions | Distributed Transactions | Distributed Transactions की अवधारणा
M two_pc | Two-Phase Commit (2PC) | Two-Phase Commit (2PC) की विधि
M concurrency | Distributed Concurrency Control | Distributed Concurrency Control की विधि
M cap | CAP Theorem | CAP Theorem का कथन
M homo_hetero | Homogeneous and Heterogeneous Databases | Homogeneous और Heterogeneous Databases
T nosql | NoSQL and Modern Database Systems | NoSQL और Modern Database Systems | ${C}
M intro | Introduction to NoSQL | NoSQL का परिचय
M sql_vs_nosql | SQL vs NoSQL | SQL बनाम NoSQL
M key_value | Key-Value Databases | Key-Value Databases की संरचना
M document | Document Databases | Document Databases की संरचना
M column_family | Column-Family Databases | Column-Family Databases की संरचना
M graph | Graph Databases | Graph Databases की संरचना
M mongodb | MongoDB Fundamentals | MongoDB की मूल बातें
M collections | Collections and Documents | Collections और Documents
M bson | BSON | BSON प्रारूप
M crud | CRUD Operations | CRUD Operations का उपयोग
M base | BASE Properties | BASE Properties की अवधारणा
M eventual_consistency | Eventual Consistency | Eventual Consistency की अवधारणा
M newsql | NewSQL Fundamentals | NewSQL की मूल बातें
T security_advanced | Database Security and Advanced Concepts | Database Security और Advanced Concepts | ${C}
M security_basics | Database Security Fundamentals | Database Security की मूल बातें
M authn_authz | Authentication and Authorization | Authentication और Authorization
M privileges | Database Privileges | Database Privileges के प्रकार
M grant_revoke | GRANT and REVOKE | GRANT और REVOKE
M rbac | Role-Based Access Control | Role-Based Access Control की विधि
M sql_injection | SQL Injection | SQL Injection की अवधारणा
M encryption | Database Encryption | Database Encryption की विधि
M backup_restore | Backup and Restore | Backup और Restore
M auditing | Database Auditing | Database Auditing की प्रक्रिया
M views | Views and Materialized Views | Views और Materialized Views
M stored_procedures | Stored Procedures | Stored Procedures का उपयोग
M functions_triggers | Functions and Triggers | Functions और Triggers
M cursors | Cursors | Cursors का उपयोग
M warehousing_olap | Data Warehousing and OLAP | Data Warehousing और OLAP
M oltp_olap | OLTP vs OLAP | OLTP बनाम OLAP
M data_mining | Data Mining Fundamentals | Data Mining की मूल बातें

C computer_networks | Computer Networks | कंप्यूटर नेटवर्क | professional_it.networking
T introduction | Introduction to Computer Networks | Computer Networks का परिचय | ${C}
M overview | Computer Networks: Definition and Overview | Computer Networks: परिभाषा और झलक
M goals | Network Goals and Applications | Network के लक्ष्य और अनुप्रयोग
M pros_cons | Advantages and Disadvantages of Networking | Networking के लाभ और हानियाँ
M components | Network Components | Network Components के प्रकार
M criteria | Network Criteria: Performance, Reliability and Security | Network Criteria: Performance, Reliability और Security
M data_communication | Data Communication Fundamentals | Data Communication की मूल बातें
M characteristics | Characteristics of Data Communication | Data Communication की विशेषताएँ
M modes | Simplex, Half-Duplex and Full-Duplex | Simplex, Half-Duplex और Full-Duplex
M connections | Point-to-Point and Multipoint Connections | Point-to-Point और Multipoint Connections
M protocols_standards | Protocols and Standards | Protocols और Standards
T network_types | Types of Networks and Network Topologies | Networks के प्रकार और Network Topologies | ${C}
M pan_lan_man_wan | PAN, LAN, MAN and WAN | PAN, LAN, MAN और WAN
M wlan_can | WLAN and CAN | WLAN और CAN
M intranet_extranet | Intranet, Extranet and Internet | Intranet, Extranet और Internet
M client_server_p2p | Client-Server and Peer-to-Peer Networks | Client-Server और Peer-to-Peer Networks
M bus | Bus Topology | Bus Topology की संरचना
M star | Star Topology | Star Topology की संरचना
M ring | Ring Topology | Ring Topology की संरचना
M mesh | Mesh Topology | Mesh Topology की संरचना
M tree_hybrid | Tree and Hybrid Topology | Tree और Hybrid Topology
M topology_pros_cons | Topology Advantages and Disadvantages | Topologies के लाभ और हानियाँ
T osi | OSI Reference Model | OSI Reference Model की संरचना | ${C}
M intro | Introduction to OSI Model | OSI Model का परिचय
M seven_layers | Seven Layers of OSI | OSI की सात Layers
M physical | Physical Layer | Physical Layer के कार्य
M data_link | Data Link Layer | Data Link Layer के कार्य
M network | Network Layer | Network Layer के कार्य
M transport | Transport Layer | Transport Layer के कार्य
M session | Session Layer | Session Layer के कार्य
M presentation | Presentation Layer | Presentation Layer के कार्य
M application | Application Layer | Application Layer के कार्य
M layer_functions | Functions of Each Layer | हर Layer के कार्य
M pdu | Protocol Data Units (PDU) | Protocol Data Units (PDU) के प्रकार
M encapsulation | Encapsulation and Decapsulation | Encapsulation और Decapsulation
M advantages | OSI Model Advantages | OSI Model के लाभ
T tcpip | TCP/IP Model and Network Architecture | TCP/IP Model और Network Architecture | ${C}
M reference_model | TCP/IP Reference Model | TCP/IP Reference Model की संरचना
M layer_counts | Four-Layer and Five-Layer Representations | Four-Layer और Five-Layer Representations
M network_access | Network Access Layer | Network Access Layer के कार्य
M internet | Internet Layer | Internet Layer के कार्य
M transport | Transport Layer (TCP/IP) | TCP/IP की Transport Layer
M application | Application Layer (TCP/IP) | TCP/IP की Application Layer
M osi_vs_tcpip | OSI vs TCP/IP | OSI बनाम TCP/IP
M protocol_mapping | Protocol Mapping | Layers में Protocol Mapping
M encapsulation | Encapsulation | TCP/IP में Encapsulation
M end_to_end | End-to-End Communication | End-to-End Communication की प्रक्रिया
T transmission | Transmission Media and Data Transmission | Transmission Media और Data Transmission | ${C}; ${N}
M guided_unguided | Guided and Unguided Media | Guided और Unguided Media
M twisted_pair | Twisted Pair Cable | Twisted Pair Cable की संरचना
M utp_stp | UTP and STP | UTP और STP
M coaxial | Coaxial Cable | Coaxial Cable की संरचना
M optical_fiber | Optical Fiber | Optical Fiber की संरचना
M radio | Radio Waves | Radio Waves का उपयोग
M microwaves | Microwaves | Microwaves का उपयोग
M infrared | Infrared | Infrared का उपयोग
M satellite | Satellite Communication | Satellite Communication की प्रक्रिया
M signals | Analog and Digital Signals | Analog और Digital Signals
M transmission_types | Analog and Digital Transmission | Analog और Digital Transmission
M bandwidth_rate | Bandwidth and Data Rate | Bandwidth और Data Rate
M impairments | Transmission Impairments | Transmission Impairments के प्रकार
M attenuation | Attenuation, Distortion and Noise | Attenuation, Distortion और Noise
M serial_parallel | Serial and Parallel Transmission | Serial और Parallel Transmission
M sync_async | Synchronous and Asynchronous Transmission | Synchronous और Asynchronous Transmission
T data_link | Data Link Layer and Error Detection | Data Link Layer और Error Detection | ${N}; ${C}
M functions | Data Link Layer Functions | Data Link Layer के कार्य
M framing | Framing | Framing की विधियाँ
M flow_control | Flow Control | Flow Control की विधियाँ
M error_control | Error Control | Error Control की विधियाँ
M error_detection | Error Detection and Correction | Error Detection और Correction
M parity | Parity Check | Parity Check की विधि
M checksum | Checksum | Checksum की गणना
M crc | Cyclic Redundancy Check (CRC) | Cyclic Redundancy Check (CRC) की गणना
M hamming_code | Hamming Code | Hamming Code की गणना
M hamming_distance | Hamming Distance | Hamming Distance की गणना
M stop_wait | Stop-and-Wait Protocol | Stop-and-Wait Protocol की विधि
M sliding_window | Sliding Window Protocol | Sliding Window Protocol की विधि
M go_back_n | Go-Back-N ARQ | Go-Back-N ARQ की विधि
M selective_repeat | Selective Repeat ARQ | Selective Repeat ARQ की विधि
M mac | Medium Access Control (CSMA/CD, Aloha) | माध्यम अभिगम नियंत्रण
M ethernet_bridging | Ethernet and Bridging | ईथरनेट और ब्रिजिंग
T devices_switching | Network Devices and Switching | Network Devices और Switching | ${C}
M nic | NIC | NIC का कार्य
M repeater | Repeater | Repeater का कार्य
M hub | Hub | Hub का कार्य
M bridge | Bridge | Bridge का कार्य
M switch | Switch | Switch का कार्य
M router | Router | Router का कार्य
M gateway | Gateway | Gateway का कार्य
M modem | Modem | Modem का कार्य
M access_point | Access Point | Access Point का कार्य
M firewall | Firewall | Firewall का कार्य
M layer_classification | Layer-wise Device Classification | Layers के अनुसार Devices का वर्गीकरण
M circuit_switching | Circuit Switching | Circuit Switching की प्रक्रिया
M packet_switching | Packet Switching | Packet Switching की प्रक्रिया
M message_switching | Message Switching | Message Switching की प्रक्रिया
M datagram_vc | Datagram and Virtual Circuit Networks | Datagram और Virtual Circuit Networks
T mac_ethernet | MAC Layer and Ethernet | MAC Layer और Ethernet | ${N}; ${C}
M mac | Media Access Control | Media Access Control की अवधारणा
M multiple_access | Multiple Access Protocols | Multiple Access Protocols के प्रकार
M aloha | ALOHA and Slotted ALOHA | ALOHA और Slotted ALOHA
M csma | CSMA | CSMA की विधि
M csma_cd | CSMA/CD | CSMA/CD की विधि
M csma_ca | CSMA/CA | CSMA/CA की विधि
M token_passing | Token Passing | Token Passing की विधि
M ethernet | Ethernet Fundamentals | Ethernet की मूल बातें
M ieee_8023 | IEEE 802.3 | IEEE 802.3 मानक
M mac_address | MAC Address | MAC Address की संरचना
M frame_format | Ethernet Frame Format | Ethernet Frame Format की संरचना
M domains | Collision and Broadcast Domains | Collision और Broadcast Domains
M vlan | VLAN Fundamentals | VLAN की मूल बातें
M ieee_8021q | IEEE 802.1Q | IEEE 802.1Q मानक
T ip_addressing | IP Addressing and Subnetting | IP Addressing और Subnetting | ${N}
M ipv4_structure | IPv4 Address Structure | IPv4 Address की संरचना
M public_private | Public and Private IP Addresses | Public और Private IP Addresses
M classful | Classful Addressing: A, B, C, D and E | Classful Addressing: A, B, C, D और E
M cidr | Classless Addressing (CIDR) | Classless Addressing (CIDR) की विधि
M net_host_id | Network ID and Host ID | Network ID और Host ID
M subnet_mask | Subnet Mask | Subnet Mask की गणना
M subnetting | Subnetting | Subnetting की विधि
M supernetting | Supernetting | Supernetting की विधि
M vlsm | VLSM | VLSM की विधि
M net_broadcast | Network and Broadcast Addresses | Network और Broadcast Addresses
M usable_hosts | Usable Host Calculation | Usable Hosts की गणना
M loopback_apipa | Loopback and APIPA | Loopback और APIPA
M special | Special IP Addresses | Special IP Addresses के प्रकार
M numericals | Numerical Subnetting Problems | Subnetting के Numerical प्रश्न
T network_layer | IPv4 and IPv6 Protocols | IPv4 और IPv6 Protocols | ${N}; ${C}
M ipv4_header | IPv4 Header Format | IPv4 Header Format की संरचना
M ipv4 | IPv4 Datagram | IPv4 Datagram की संरचना
M fragmentation | Fragmentation and Reassembly | Fragmentation और Reassembly
M ttl | Time to Live (TTL) | Time to Live (TTL) का उपयोग
M ipv6_structure | IPv6 Address Structure | IPv6 Address की संरचना
M ipv6_header | IPv6 Header Format | IPv6 Header Format की संरचना
M ipv4_vs_ipv6 | IPv4 vs IPv6 | IPv4 बनाम IPv6
M ipv6_types | IPv6 Address Types | IPv6 Address के प्रकार
M casting | Unicast, Multicast and Anycast | Unicast, Multicast और Anycast
M icmp | ICMP and ICMPv6 | ICMP और ICMPv6
M arp_dhcp_icmp | ARP and RARP | ARP और RARP
M dhcp | DHCP | DHCP की प्रक्रिया
M nat_pat | NAT and PAT | NAT और PAT
M routing | Shortest Path, Flooding, Distance Vector, Link State | रूटिंग प्रोटोकॉल
M subnetting | IP Addressing, CIDR and Subnetting | आईपी पता, सीआईडीआर और सबनेटिंग
T routing | Routing and Routing Algorithms | Routing और Routing Algorithms | ${N}; ${T}
M intro | Introduction to Routing | Routing का परिचय
M static_dynamic | Static and Dynamic Routing | Static और Dynamic Routing
M distance_vector | Distance Vector Routing | Distance Vector Routing की विधि
M link_state | Link State Routing | Link State Routing की विधि
M path_vector | Path Vector Routing | Path Vector Routing की विधि
M bellman_ford | Bellman-Ford Algorithm | Bellman-Ford Algorithm की विधि
M dijkstra | Dijkstra's Algorithm | Dijkstra's Algorithm की विधि
M tables | Routing Tables | Routing Tables की संरचना
M rip | RIP | RIP Protocol की विधि
M ospf | OSPF | OSPF Protocol की विधि
M bgp | BGP | BGP Protocol की विधि
M eigrp | EIGRP Fundamentals | EIGRP की मूल बातें
M default_routing | Default Routing | Default Routing की विधि
M metrics | Routing Metrics | Routing Metrics के प्रकार
M loops | Routing Loops and Count-to-Infinity | Routing Loops और Count-to-Infinity
T transport_layer | Transport Layer and TCP | Transport Layer और TCP | ${N}; ${C}
M functions | Transport Layer Functions | Transport Layer के कार्य
M process_delivery | Process-to-Process Delivery | Process-to-Process Delivery की अवधारणा
M ports | Port Numbers | Port Numbers का उपयोग
M tcp_basics | TCP Fundamentals | TCP की मूल बातें
M segment_format | TCP Segment Format | TCP Segment Format की संरचना
M handshake | Three-Way Handshake | Three-Way Handshake की प्रक्रिया
M termination | Connection Termination | Connection Termination की प्रक्रिया
M tcp_flow | TCP Flow Control | TCP Flow Control की विधि
M congestion | TCP Congestion Control | TCP Congestion Control की विधि
M slow_start | Slow Start | Slow Start की विधि
M congestion_avoidance | Congestion Avoidance | Congestion Avoidance की विधि
M fast_retransmit | Fast Retransmit and Recovery | Fast Retransmit और Recovery
M seq_ack | Sequence and Acknowledgment Numbers | Sequence और Acknowledgment Numbers
M timers | TCP Timers | TCP Timers के प्रकार
M reliable | Reliable Data Transmission | Reliable Data Transmission की विधि
M udp_tcp | UDP and TCP | यूडीपी और टीसीपी
M sockets | Sockets | सॉकेट
T udp | UDP and Transport Protocol Comparison | UDP और Transport Protocols की तुलना | ${C}
M udp_basics | UDP Fundamentals | UDP की मूल बातें
M udp_header | UDP Header Format | UDP Header Format की संरचना
M tcp_vs_udp | TCP vs UDP | TCP बनाम UDP
M services | Connection-Oriented and Connectionless Services | Connection-Oriented और Connectionless Services
M port_addressing | Port Addressing | Port Addressing की अवधारणा
M sockets | Socket Programming Fundamentals | Socket Programming की मूल बातें
M multiplexing | Multiplexing and Demultiplexing | Multiplexing और Demultiplexing
M rtp_rtcp | RTP and RTCP Fundamentals | RTP और RTCP की मूल बातें
M real_time | Real-Time Communication | Real-Time Communication की अवधारणा
M udp_applications | Common UDP Applications | UDP के सामान्य अनुप्रयोग
T application_layer | Application Layer Protocols | Application Layer Protocols के प्रकार | ${C}
M http | HTTP and HTTPS | HTTP और HTTPS
M ftp | FTP and SFTP | FTP और SFTP
M tftp | TFTP | TFTP Protocol का उपयोग
M smtp | SMTP | SMTP Protocol का उपयोग
M pop3 | POP3 | POP3 Protocol का उपयोग
M imap | IMAP | IMAP Protocol का उपयोग
M dns | DNS | DNS की प्रक्रिया
M dhcp | DHCP (Application Layer) | DHCP (Application Layer) का उपयोग
M telnet_ssh | Telnet and SSH | Telnet और SSH
M snmp | SNMP | SNMP Protocol का उपयोग
M ntp | NTP | NTP Protocol का उपयोग
M mime | MIME | MIME का उपयोग
M url_uri | URL and URI | URL और URI
M web_browsing | Web Browsing Process | Web Browsing की प्रक्रिया
M email_process | Email Communication Process | Email Communication की प्रक्रिया
M app_protocols | DNS, SMTP, HTTP, FTP, Email | डीएनएस, एसएमटीपी, एचटीटीपी, एफ़टीपी, ईमेल
T security | Network Security and Cryptography | Network Security और Cryptography | ${C}
M basics | Network Security Fundamentals | Network Security की मूल बातें
M cia | CIA Triad | CIA Triad की अवधारणा
M authn_authz | Authentication and Authorization | Authentication और Authorization
M symmetric | Symmetric Key Cryptography | Symmetric Key Cryptography की अवधारणा
M asymmetric | Asymmetric Key Cryptography | Asymmetric Key Cryptography की अवधारणा
M des_aes | DES and AES | DES और AES
M rsa | RSA | RSA Algorithm की विधि
M hashing | Hashing Algorithms | Hashing Algorithms के प्रकार
M sha_md5 | SHA and MD5 | SHA और MD5
M signatures | Digital Signatures | Digital Signatures की प्रक्रिया
M certificates | Digital Certificates | Digital Certificates की अवधारणा
M pki | Public Key Infrastructure (PKI) | Public Key Infrastructure (PKI) की संरचना
M ssl_tls | SSL and TLS | SSL और TLS
M ipsec | IPsec | IPsec Protocol की संरचना
M vpn | VPN | VPN की अवधारणा
M firewalls | Firewalls | Firewalls के प्रकार
M ids_ips | IDS and IPS | IDS और IPS
M attacks | Common Network Attacks | सामान्य Network Attacks
M dos | DoS and DDoS | DoS और DDoS
M mitm | Man-in-the-Middle Attack | Man-in-the-Middle Attack की अवधारणा
M spoofing_sniffing | Spoofing and Sniffing | Spoofing और Sniffing
M phishing | Phishing | Phishing की अवधारणा
T wireless | Wireless and Mobile Networks | Wireless और Mobile Networks | ${C}
M basics | Wireless Network Fundamentals | Wireless Network की मूल बातें
M wifi | Wi-Fi and IEEE 802.11 | Wi-Fi और IEEE 802.11
M wifi_standards | Wi-Fi Standards | Wi-Fi Standards के प्रकार
M bluetooth | Bluetooth | Bluetooth तकनीक
M zigbee | Zigbee | Zigbee तकनीक
M nfc | NFC | NFC तकनीक
M wimax | WiMAX | WiMAX तकनीक
M cellular | Cellular Networks | Cellular Networks की संरचना
M generations | 2G, 3G, 4G and 5G | 2G, 3G, 4G और 5G
M gsm_cdma | GSM and CDMA | GSM और CDMA
M access_points | Wireless Access Points | Wireless Access Points का कार्य
M wifi_security | Wi-Fi Security | Wi-Fi Security की विधियाँ
M wep_wpa | WEP, WPA, WPA2 and WPA3 | WEP, WPA, WPA2 और WPA3
M mobile_ip | Mobile IP Fundamentals | Mobile IP की मूल बातें
T performance | Network Performance and Quality of Service | Network Performance और Quality of Service | ${N}; ${C}
M bandwidth_throughput | Bandwidth and Throughput | Bandwidth और Throughput
M latency | Latency and Delay | Latency और Delay
M jitter | Jitter | Jitter की अवधारणा
M packet_loss | Packet Loss | Packet Loss की अवधारणा
M transmission_delay | Transmission Delay | Transmission Delay की गणना
M propagation_delay | Propagation Delay | Propagation Delay की गणना
M queuing_delay | Queuing Delay | Queuing Delay की गणना
M bdp | Bandwidth-Delay Product | Bandwidth-Delay Product की गणना
M qos | Quality of Service (QoS) | Quality of Service (QoS) की अवधारणा
M traffic_shaping | Traffic Shaping | Traffic Shaping की विधि
M leaky_bucket | Leaky Bucket Algorithm | Leaky Bucket Algorithm की विधि
M token_bucket | Token Bucket Algorithm | Token Bucket Algorithm की विधि
M congestion_control | Congestion Control | Congestion Control की विधियाँ
M monitoring | Network Monitoring | Network Monitoring की विधियाँ
M measurement | Performance Measurement | Performance Measurement की विधियाँ
T management | Network Management and Advanced Networking | Network Management और Advanced Networking | ${C}
M basics | Network Management Fundamentals | Network Management की मूल बातें
M snmp_architecture | SNMP Architecture | SNMP Architecture की संरचना
M mib_nms | MIB and Network Management Stations | MIB और Network Management Stations
M troubleshooting | Network Troubleshooting | Network Troubleshooting की विधियाँ
M ping_traceroute | Ping and Traceroute | Ping और Traceroute
M ipconfig_ifconfig | ipconfig and ifconfig | ipconfig और ifconfig
M netstat_nslookup | netstat and nslookup | netstat और nslookup
M routing_switching | Routing and Switching Basics | Routing और Switching की मूल बातें
M mpls | MPLS Fundamentals | MPLS की मूल बातें
M sdn | Software Defined Networking (SDN) | Software Defined Networking (SDN) की अवधारणा
M nfv | Network Function Virtualization (NFV) | Network Function Virtualization (NFV) की अवधारणा
M cloud_networking | Cloud Networking | Cloud Networking की अवधारणा
M cdn | CDN Fundamentals | CDN की मूल बातें
M load_balancing | Load Balancing | Load Balancing की विधियाँ
M nat | Network Address Translation | Network Address Translation (NAT) की विधि
M data_center | Data Center Networking | Data Center Networking की संरचना
T layering | Layering Concepts | परत अवधारणाएँ | ${C}
M osi_tcpip | OSI and TCP/IP Protocol Stacks | ओएसआई और टीसीपी/आईपी स्टैक
M switching | Packet, Circuit and Virtual-circuit Switching | पैकेट, सर्किट और आभासी-सर्किट स्विचिंग

C java_oop | Java and Object-Oriented Programming | जावा और वस्तु-उन्मुख प्रोग्रामिंग | -
T oop_concepts | OOP Concepts | ओओपी अवधारणाएँ | ${C}; ${T}
M encapsulation | Classes, Objects and Encapsulation | क्लास, ऑब्जेक्ट और एनकैप्सुलेशन
M inheritance | Inheritance | इनहेरिटेंस
M polymorphism | Polymorphism (Overloading, Overriding) | बहुरूपता
M abstraction | Abstraction and Interfaces | अमूर्तता और इंटरफ़ेस
T java | Java Language | जावा भाषा | ${T}
M jvm | JVM, JDK and JRE | जेवीएम, जेडीके और जेआरई
M exceptions | Exception Handling | अपवाद प्रबंधन
M collections | Collections Framework | कलेक्शंस फ़्रेमवर्क
M multithreading | Multithreading | मल्टीथ्रेडिंग
M cpp_basics | C++ OOP Features (Constructors, Virtual Functions) | सी++ ओओपी विशेषताएँ

C software_engineering | Software Engineering | सॉफ़्टवेयर इंजीनियरिंग | professional_it.software_engineering
T sdlc | SDLC Models | एसडीएलसी मॉडल | ${C}
M waterfall_spiral | Waterfall, Spiral, Prototype, V-model | वॉटरफ़ॉल, स्पाइरल, प्रोटोटाइप, वी-मॉडल
M agile | Agile, Scrum and DevOps | एजाइल, स्क्रम और डेवऑप्स
T requirements_design | Requirements and Design | आवश्यकताएँ और डिज़ाइन | ${C}
M srs | SRS and UML Diagrams | एसआरएस और यूएमएल आरेख
M coupling_cohesion | Coupling and Cohesion | युग्मन और संसंजन
T testing | Software Testing | सॉफ़्टवेयर परीक्षण | ${C}; ${N}
M testing_levels | Unit, Integration, System, Acceptance | इकाई, एकीकरण, प्रणाली, स्वीकृति
M black_white_box | Black-box and White-box Testing | ब्लैक-बॉक्स और व्हाइट-बॉक्स परीक्षण
M cyclomatic | Cyclomatic Complexity | साइक्लोमैटिक जटिलता
T project_management | Estimation and Maintenance | आकलन और रखरखाव | ${N}
M cocomo | COCOMO and Function Points | कोकोमो और फ़ंक्शन पॉइंट
M maintenance | Maintenance and Configuration Management | रखरखाव और कॉन्फ़िगरेशन प्रबंधन

C web_technologies | Web Technologies | वेब प्रौद्योगिकियाँ | professional_it.web_technology
T frontend | HTML, CSS and JavaScript | एचटीएमएल, सीएसएस और जावास्क्रिप्ट | ${C}; ${T}
M html | HTML Elements and Forms | एचटीएमएल तत्व और फ़ॉर्म
M css | CSS Selectors and Box Model | सीएसएस चयनकर्ता और बॉक्स मॉडल
M javascript_dom | JavaScript and DOM | जावास्क्रिप्ट और डॉम
T backend_web | Web Servers and Services | वेब सर्वर और सेवाएँ | ${C}
M http_methods | HTTP Methods, Status Codes and Cookies | एचटीटीपी विधियाँ, स्थिति कोड और कुकी
M xml_json | XML and JSON | एक्सएमएल और जेसन
M rest_soap | REST and SOAP Web Services | रेस्ट और सोप वेब सेवाएँ
M server_side | Server-side Scripting (Servlets, JSP, PHP) | सर्वर-साइड स्क्रिप्टिंग

C information_security | Information Security | सूचना सुरक्षा | professional_it.security
T principles | Security Principles | सुरक्षा सिद्धांत | ${C}
M cia | Confidentiality, Integrity, Availability | गोपनीयता, अखंडता, उपलब्धता
M authentication | Authentication, Authorisation and MFA | प्रमाणीकरण, प्राधिकरण और एमएफ़ए
M access_control | Access Control Models | अभिगम नियंत्रण मॉडल
T network_security | Network Security | नेटवर्क सुरक्षा | ${C}
M firewalls | Firewalls, IDS and IPS | फ़ायरवॉल, आईडीएस और आईपीएस
M vpn_ssl | VPN, SSL/TLS and IPSec | वीपीएन, एसएसएल/टीएलएस और आईपीसेक

C cryptography | Cryptography | क्रिप्टोग्राफ़ी | -
T symmetric | Symmetric Cryptography | सममित क्रिप्टोग्राफ़ी | ${C}; ${N}
M classical_ciphers | Classical Ciphers | शास्त्रीय सिफ़र
M des_aes | DES and AES | डीईएस और एईएस
T asymmetric | Public-key Cryptography | सार्वजनिक-कुंजी क्रिप्टोग्राफ़ी | ${N}; ${C}
M rsa | RSA | आरएसए
M diffie_hellman | Diffie–Hellman Key Exchange | डिफ़ी–हेलमैन कुंजी विनिमय
T integrity | Hashing, MAC and Digital Signatures | हैशिंग, मैक और डिजिटल हस्ताक्षर | ${C}
M hash | SHA and MD5 | एसएचए और एमडी5
M pki | Digital Certificates and PKI | डिजिटल प्रमाणपत्र और पीकेआई

C cyber_security | Cyber Security | साइबर सुरक्षा | -
T attacks | Cyber Attacks | साइबर हमले | ${C}
M malware | Malware and Ransomware | मैलवेयर और रैंसमवेयर
M web_attacks | SQL Injection, XSS and CSRF | एसक्यूएल इंजेक्शन, एक्सएसएस और सीएसआरएफ़
M dos | DoS / DDoS | डॉस / डीडॉस
M social_engineering | Phishing and Social Engineering | फ़िशिंग और सोशल इंजीनियरिंग
T cyber_governance | Cyber Law and Response | साइबर कानून और प्रतिक्रिया | ${C}
M it_act | IT Act, 2000 | आईटी अधिनियम, 2000
M cert_in | CERT-In and Incident Response | सर्ट-इन और घटना प्रतिक्रिया
M rbi_cyber | RBI Cyber Security Framework for Banks | बैंकों के लिए आरबीआई साइबर सुरक्षा ढाँचा

C core_banking | Core Banking Solutions | कोर बैंकिंग समाधान | -
T cbs | CBS Architecture | सीबीएस वास्तुकला | ${C}
M cbs_concept | Centralised Banking and CBS Modules | केंद्रीकृत बैंकिंग और सीबीएस मॉड्यूल
M finacle_flexcube | Common CBS Platforms | सामान्य सीबीएस प्लेटफ़ॉर्म
M channels_integration | Channel and Middleware Integration | चैनल और मिडलवेयर एकीकरण

C atm_cards | ATM and Card Technology | एटीएम और कार्ड प्रौद्योगिकी | -
T cards | Cards | कार्ड | ${C}
M card_types | Debit, Credit and Prepaid Cards | डेबिट, क्रेडिट और प्रीपेड कार्ड
M emv | EMV Chip and Contactless (NFC) | ईएमवी चिप और संपर्क रहित (एनएफ़सी)
M tokenisation | Card Tokenisation | कार्ड टोकनाइज़ेशन
T atm | ATM Network | एटीएम नेटवर्क | ${C}
M atm_switch | ATM Switch and Interoperability | एटीएम स्विच और अंतरसंचालनीयता
M pos | POS and Payment Gateways | पीओएस और भुगतान गेटवे

C payment_systems | UPI, IMPS, NEFT and RTGS | यूपीआई, आईएमपीएस, एनईएफ़टी और आरटीजीएस | -
T retail_payments | Retail Payment Systems | खुदरा भुगतान प्रणालियाँ | ${C}
M upi | UPI Architecture | यूपीआई वास्तुकला
M imps | IMPS | आईएमपीएस
M neft | NEFT | एनईएफ़टी
M rtgs | RTGS | आरटीजीएस
M iso_messaging | ISO 20022 and SWIFT Messaging | आईएसओ 20022 और स्विफ़्ट संदेश

C npci | NPCI and Payment Systems | एनपीसीआई और भुगतान प्रणालियाँ | -
T npci_products | NPCI Products | एनपीसीआई उत्पाद | ${C}
M rupay | RuPay | रुपे
M nach_aeps | NACH and AePS | एनएसीएच और एईपीएस
M bbps_fastag | BBPS and NETC FASTag | बीबीपीएस और फ़ास्टैग
M pss_act | Payment and Settlement Systems Act, 2007 | भुगतान और निपटान प्रणाली अधिनियम, 2007

C cloud_computing | Cloud Computing | क्लाउड कंप्यूटिंग | -
T cloud_models | Service and Deployment Models | सेवा और परिनियोजन मॉडल | ${C}
M iaas_paas_saas | IaaS, PaaS, SaaS | आईएएएस, पीएएएस, एसएएएस
M deployment | Public, Private, Hybrid and Community Cloud | सार्वजनिक, निजी, हाइब्रिड और सामुदायिक क्लाउड
M virtualisation | Virtualisation and Containers | आभासीकरण और कंटेनर

C data_warehousing | Data Warehousing and Data Mining | डेटा वेयरहाउसिंग और डेटा माइनिंग | -
T warehousing | Data Warehousing | डेटा वेयरहाउसिंग | ${C}
M etl | ETL | ईटीएल
M olap | OLAP, Star and Snowflake Schema | ओएलएपी, स्टार और स्नोफ़्लेक स्कीमा
T mining | Data Mining | डेटा माइनिंग | ${C}; ${N}
M association | Association Rules (Apriori) | साहचर्य नियम (एप्रियोरी)
M classification_clustering | Classification and Clustering | वर्गीकरण और क्लस्टरिंग
M big_data | Big Data and Hadoop | बिग डेटा और हडूप

C ai_ml | Artificial Intelligence and Machine Learning | कृत्रिम बुद्धिमत्ता और मशीन लर्निंग | -
T ai_basics | AI Basics | एआई की मूल बातें | ${C}
M search | Search Strategies | खोज रणनीतियाँ
M knowledge_representation | Knowledge Representation | ज्ञान निरूपण
T ml | Machine Learning | मशीन लर्निंग | ${C}; ${N}
M supervised | Supervised Learning (Regression, Classification) | पर्यवेक्षित अधिगम
M unsupervised | Unsupervised Learning | अपर्यवेक्षित अधिगम
M neural_networks | Neural Networks and Deep Learning | तंत्रिका नेटवर्क और डीप लर्निंग
M evaluation | Model Evaluation (Accuracy, Precision, Recall) | मॉडल मूल्यांकन
M banking_ai | AI in Banking (Fraud Detection, Credit Scoring, Chatbots) | बैंकिंग में एआई

C it_governance | IT Governance and Audit | आईटी शासन और ऑडिट | -
T frameworks | Governance Frameworks | शासन ढाँचे | ${C}
M cobit_itil | COBIT and ITIL | कोबिट और आईटीआईएल
M iso_27001 | ISO/IEC 27001 | आईएसओ/आईईसी 27001
T audit | IS Audit | आईएस ऑडिट | ${C}
M audit_process | IS Audit Process and Controls | आईएस ऑडिट प्रक्रिया और नियंत्रण
M rbi_it_governance | RBI IT Governance Directions | आरबीआई आईटी शासन निर्देश

C it_risk | IT Risk Management | आईटी जोखिम प्रबंधन | -
T risk | Risk Assessment | जोखिम आकलन | ${C}
M risk_process | Identify, Assess, Mitigate, Monitor | पहचान, आकलन, शमन, निगरानी
M vendor_risk | Outsourcing and Vendor Risk | आउटसोर्सिंग और विक्रेता जोखिम
M data_privacy | Data Protection (DPDP Act, 2023) | डेटा संरक्षण (डीपीडीपी अधिनियम, 2023)

C banking_infrastructure | Banking IT Infrastructure | बैंकिंग आईटी अवसंरचना | -
T infrastructure | Data Centres and Networks | डेटा सेंटर और नेटवर्क | ${C}
M data_centre | Data Centre Tiers | डेटा सेंटर टियर
M bank_networks | Branch Networks, SD-WAN and INFINET | शाखा नेटवर्क, एसडी-वैन और इन्फ़िनेट
M soc | Security Operations Centre | सुरक्षा संचालन केंद्र

C disaster_recovery | Disaster Recovery and Business Continuity | आपदा पुनर्प्राप्ति और व्यवसाय निरंतरता | -
T bcp_dr | BCP and DR | बीसीपी और डीआर | ${C}; ${N}
M rpo_rto | RPO and RTO | आरपीओ और आरटीओ
M dr_sites | Hot, Warm and Cold Sites; Near-DR | हॉट, वार्म और कोल्ड साइट; नियर-डीआर
M backup | Backup Strategies and RAID | बैकअप रणनीतियाँ और रेड

C emerging_technologies | Emerging Banking Technologies | उभरती बैंकिंग प्रौद्योगिकियाँ | -
T fintech | Fintech and New Technologies | फ़िनटेक और नई प्रौद्योगिकियाँ | ${C}
M blockchain | Blockchain and DLT | ब्लॉकचेन और डीएलटी
M cbdc | Central Bank Digital Currency | केंद्रीय बैंक डिजिटल मुद्रा
M open_banking | Open Banking, APIs and Account Aggregators | ओपन बैंकिंग, एपीआई और अकाउंट एग्रीगेटर
M iot_rpa | IoT and Robotic Process Automation | आईओटी और आरपीए
M regtech | RegTech and Regulatory Sandbox | रेगटेक और नियामक सैंडबॉक्स
`;

/**
 * Digital Logic (2026-12-09): 14 chapters (topic level, in the order above).
 * Old ids are kept: number_representation, boolean_algebra, combinational and
 * sequential keep their slugs; leaves that moved are retired here (they still
 * resolve for notes / progress, replacedBy the new node).
 */
export const PROFESSIONAL_IT_RETIRED = {
  'digital_logic.boolean_algebra.minimisation': 'digital_logic.boolean_minimisation.karnaugh_maps',
  'digital_logic.combinational.mux_decoder': 'digital_logic.combinational.mux_demux',
  'digital_logic.sequential.counters': 'digital_logic.counters',
  'digital_logic.sequential.registers': 'digital_logic.registers',
  'digital_logic.sequential.fsm': 'digital_logic.logic_design.fsm',
  // IEEE 754 is not in the 14-chapter list: nearest live chapter.
  'digital_logic.number_representation.fixed_float': 'digital_logic.number_representation',
  // Programming and Data Structures (2026-12-09): 18 chapters; trees and graphs_ds keep
  // their slugs, the old C / linear / hashing topics are retired onto the new nodes.
  'programming_ds.c_programming': 'programming_ds.fundamentals',
  'programming_ds.c_programming.data_types_operators': 'programming_ds.data_types_operators',
  'programming_ds.c_programming.control_flow': 'programming_ds.control_functions.conditionals',
  'programming_ds.c_programming.functions_scope': 'programming_ds.control_functions.functions',
  'programming_ds.c_programming.recursion': 'programming_ds.control_functions.recursion',
  'programming_ds.c_programming.parameter_passing': 'programming_ds.control_functions.call_by_value_reference',
  'programming_ds.c_programming.pointers': 'programming_ds.pointers_memory.pointer_basics',
  'programming_ds.c_programming.structures_dynamic': 'programming_ds.structures_files.structures',
  'programming_ds.linear_ds': 'programming_ds.ds_fundamentals',
  'programming_ds.linear_ds.arrays': 'programming_ds.arrays_strings.one_d',
  'programming_ds.linear_ds.stacks': 'programming_ds.stacks',
  'programming_ds.linear_ds.queues': 'programming_ds.queues',
  'programming_ds.linear_ds.linked_lists': 'programming_ds.linked_lists',
  'programming_ds.trees.avl': 'programming_ds.advanced_trees.avl',
  'programming_ds.trees.heaps': 'programming_ds.advanced_trees.heap',
  'programming_ds.graphs_ds.representation': 'programming_ds.graphs_ds.adjacency_matrix',
  'programming_ds.hashing': 'programming_ds.complexity.hash_tables',
  'programming_ds.hashing.hash_functions': 'programming_ds.complexity.hash_tables',
  'programming_ds.hashing.collisions': 'programming_ds.complexity.collision_resolution',
  // Computer Organization and Architecture (2026-12-09): 18 chapters; machine_instructions,
  // memory_hierarchy, io_interface and pipelining keep their slugs (and matching leaves).
  'coa.machine_instructions.addressing_modes': 'coa.addressing_modes',
  'coa.alu_datapath': 'coa.cpu',
  'coa.alu_datapath.datapath': 'coa.cpu.components',
  'coa.alu_datapath.control': 'coa.control_unit.hardwired',
  'coa.memory_hierarchy.cache_performance': 'coa.memory_hierarchy.cache',
  'coa.memory_hierarchy.main_memory': 'coa.memory_interfacing',
  'coa.memory_hierarchy.secondary_storage': 'coa.memory_hierarchy.primary_secondary',
  'coa.io_interface.interrupts': 'coa.interrupts',
  'coa.pipelining.forwarding_branch': 'coa.pipelining.forwarding',
  // Algorithms (2026-12-09): 18 chapters; analysis and graph_algorithms keep their slugs.
  'algorithms.analysis.recurrences': 'algorithms.recursion.master_theorem',
  'algorithms.searching_sorting': 'algorithms.searching',
  'algorithms.searching_sorting.binary_search': 'algorithms.searching.binary_search',
  'algorithms.searching_sorting.comparison_sorts': 'algorithms.basic_sorting.bubble',
  'algorithms.searching_sorting.merge_quick_heap': 'algorithms.advanced_sorting.merge_sort',
  'algorithms.searching_sorting.linear_sorts': 'algorithms.basic_sorting.counting',
  'algorithms.design_techniques': 'algorithms.divide_conquer',
  'algorithms.design_techniques.greedy': 'algorithms.greedy',
  'algorithms.design_techniques.dynamic_programming': 'algorithms.dynamic_programming',
  'algorithms.design_techniques.divide_conquer': 'algorithms.divide_conquer',
  'algorithms.graph_algorithms.traversals': 'algorithms.graph_algorithms.bfs',
  'algorithms.graph_algorithms.mst': 'algorithms.mst',
  'algorithms.graph_algorithms.shortest_paths': 'algorithms.shortest_paths',
  // Theory of Computation (2026-12-09): 16 chapters; regular, context_free and turing keep their slugs.
  'theory_of_computation.regular.finite_automata': 'theory_of_computation.finite_automata',
  'theory_of_computation.regular.minimisation': 'theory_of_computation.dfa_minimization',
  'theory_of_computation.regular.pumping_regular': 'theory_of_computation.regular_properties.pumping_lemma',
  'theory_of_computation.regular.closure_regular': 'theory_of_computation.regular_properties.closure',
  'theory_of_computation.context_free.cfg': 'theory_of_computation.cfg',
  'theory_of_computation.context_free.pda': 'theory_of_computation.pda',
  'theory_of_computation.context_free.normal_forms': 'theory_of_computation.normal_forms',
  'theory_of_computation.turing.decidability': 'theory_of_computation.recursive_languages',
  'theory_of_computation.turing.undecidable': 'theory_of_computation.undecidability',
  // Compiler Design (2026-12-09): 15 chapters; lexical, parsing, sdt, runtime,
  // intermediate_code and optimisation keep their slugs.
  'compiler_design.parsing.first_follow': 'compiler_design.top_down.first_set',
  'compiler_design.parsing.ll1': 'compiler_design.top_down.ll1',
  'compiler_design.parsing.lr_parsing': 'compiler_design.bottom_up.lr_parsing',
  'compiler_design.parsing.conflicts': 'compiler_design.bottom_up.conflicts',
  'compiler_design.optimisation.liveness': 'compiler_design.data_flow.live_variables',
  // Operating Systems (2026-12-09): 17 chapters; processes, scheduling, synchronisation,
  // deadlock, memory_management and file_systems keep their slugs.
  'operating_systems.processes.system_calls': 'operating_systems.fundamentals.system_calls',
  'operating_systems.processes.threads': 'operating_systems.threads',
  'operating_systems.scheduling.fcfs_sjf': 'operating_systems.scheduling.fcfs',
  'operating_systems.scheduling.rr_priority': 'operating_systems.scheduling.round_robin',
  'operating_systems.scheduling.scheduling_metrics': 'operating_systems.scheduling.waiting_time',
  'operating_systems.deadlock.conditions': 'operating_systems.deadlock.necessary_conditions',
  'operating_systems.deadlock.detection_recovery': 'operating_systems.deadlock.detection',
  'operating_systems.memory_management.paging': 'operating_systems.paging_segmentation.paging_basics',
  'operating_systems.memory_management.segmentation': 'operating_systems.paging_segmentation.segmentation',
  'operating_systems.memory_management.tlb': 'operating_systems.paging_segmentation.tlb',
  'operating_systems.memory_management.page_replacement': 'operating_systems.virtual_memory.page_replacement',
  'operating_systems.memory_management.thrashing': 'operating_systems.virtual_memory.thrashing',
  'operating_systems.file_systems.disk_scheduling': 'operating_systems.disk.scheduling_algorithms',
  // DBMS (2026-12-09): 18 chapters; er_model, relational_model, sql, normalisation,
  // transactions and indexing keep their slugs.
  'dbms.er_model.er_to_relational': 'dbms.er_model.relational_schema',
  'dbms.relational_model.keys': 'dbms.keys',
  'dbms.sql.ddl_dml': 'dbms.sql_ddl.ddl_commands',
  'dbms.sql.joins': 'dbms.sql_advanced',
  'dbms.sql.subqueries': 'dbms.sql_advanced.nested',
  'dbms.sql.views_constraints': 'dbms.security_advanced.views',
  'dbms.normalisation.fd': 'dbms.functional_dependencies',
  'dbms.normalisation.normal_forms': 'dbms.normalisation',
  'dbms.transactions.locking': 'dbms.concurrency.two_pl',
  'dbms.transactions.recovery': 'dbms.recovery',
  // Computer Networks (2026-12-09, Network Management added 2026-12-10): 18 chapters; data_link, network_layer, transport_layer
  // and application_layer keep their slugs, layering is retired onto osi.
  'computer_networks.layering': 'computer_networks.osi',
  'computer_networks.layering.osi_tcpip': 'computer_networks.tcpip.osi_vs_tcpip',
  'computer_networks.layering.switching': 'computer_networks.devices_switching.packet_switching',
  'computer_networks.data_link.mac': 'computer_networks.mac_ethernet.mac',
  'computer_networks.data_link.ethernet_bridging': 'computer_networks.mac_ethernet.ethernet',
  'computer_networks.network_layer.routing': 'computer_networks.routing',
  'computer_networks.network_layer.subnetting': 'computer_networks.ip_addressing.subnetting',
  'computer_networks.transport_layer.udp_tcp': 'computer_networks.udp.tcp_vs_udp',
  'computer_networks.transport_layer.sockets': 'computer_networks.udp.sockets',
  'computer_networks.application_layer.app_protocols': 'computer_networks.application_layer.http',
};

/** Exam priority of each Digital Logic / COA / Programming and DS / Algorithms / TOC / Compiler Design / OS / DBMS / Computer Networks chapter (IBPS SO / RRB SO IT previous papers). */
const dl = (level, slugs) => Object.fromEntries(slugs.map((s) => [`digital_logic.${s}`, level]));
const coa = (level, slugs) => Object.fromEntries(slugs.map((s) => [`coa.${s}`, level]));
const alg = (level, slugs) => Object.fromEntries(slugs.map((s) => [`algorithms.${s}`, level]));
const toc = (level, slugs) => Object.fromEntries(slugs.map((s) => [`theory_of_computation.${s}`, level]));
const cd = (level, slugs) => Object.fromEntries(slugs.map((s) => [`compiler_design.${s}`, level]));
const os = (level, slugs) => Object.fromEntries(slugs.map((s) => [`operating_systems.${s}`, level]));
const db = (level, slugs) => Object.fromEntries(slugs.map((s) => [`dbms.${s}`, level]));
const cn = (level, slugs) => Object.fromEntries(slugs.map((s) => [`computer_networks.${s}`, level]));
const pds = (level, slugs) => Object.fromEntries(slugs.map((s) => [`programming_ds.${s}`, level]));
export const PROFESSIONAL_IT_PRIORITY = {
  ...dl('very_high', ['number_representation', 'logic_gates', 'boolean_algebra', 'boolean_minimisation']),
  ...dl('high', ['combinational', 'sequential', 'counters', 'registers']),
  ...dl('medium', ['logic_families', 'memory_pld', 'adc_dac']),
  ...dl('normal', ['introduction', 'arithmetic_codes', 'logic_design']),
  ...coa('very_high', ['addressing_modes', 'memory_hierarchy', 'pipelining']),
  ...coa('high', ['data_representation', 'cpu', 'machine_instructions', 'io_interface', 'interrupts']),
  ...coa('medium', ['introduction', 'register_transfer', 'basic_computer', 'control_unit', 'alu_design', 'memory_interfacing', 'parallel_processing', 'bus_organization', 'performance', 'modern_architecture']),
  ...alg('very_high', ['analysis', 'basic_sorting', 'advanced_sorting', 'dynamic_programming', 'shortest_paths']),
  ...alg('high', ['recursion', 'searching', 'greedy', 'graph_algorithms', 'mst', 'np_complexity']),
  ...alg('medium', ['introduction', 'math_foundations', 'divide_conquer', 'backtracking', 'string_matching', 'hashing', 'advanced_design']),
  ...toc('very_high', ['finite_automata', 'nfa_to_dfa', 'dfa_minimization', 'regular']),
  ...toc('high', ['regular_properties', 'cfg', 'pda', 'context_free', 'turing', 'undecidability']),
  ...toc('medium', ['introduction', 'cfg_simplification', 'normal_forms', 'tm_design', 'recursive_languages', 'complexity']),
  ...cd('very_high', ['top_down', 'bottom_up', 'intermediate_code']),
  ...cd('high', ['lexical', 'parsing', 'sdt', 'optimisation', 'data_flow']),
  ...cd('medium', ['introduction', 'regex_automata', 'semantic', 'symbol_table', 'runtime', 'code_generation', 'error_handling']),
  ...os('very_high', ['scheduling', 'synchronisation', 'deadlock', 'paging_segmentation', 'virtual_memory']),
  ...os('high', ['processes', 'threads', 'memory_management', 'file_systems', 'disk']),
  ...os('medium', ['fundamentals', 'os_types', 'architecture', 'io_systems', 'protection_security', 'distributed_os', 'linux_windows']),
  ...db('very_high', ['relational_model', 'functional_dependencies', 'normalisation', 'transactions', 'concurrency']),
  ...db('high', ['er_model', 'keys', 'sql', 'sql_advanced', 'indexing']),
  ...db('medium', ['introduction', 'models', 'sql_ddl', 'recovery', 'query_processing', 'distributed', 'nosql', 'security_advanced']),
  ...cn('very_high', ['osi', 'tcpip', 'ip_addressing', 'routing', 'transport_layer', 'application_layer']),
  ...cn('high', ['data_link', 'devices_switching', 'mac_ethernet', 'network_layer', 'udp', 'security']),
  ...cn('medium', ['introduction', 'network_types', 'transmission', 'wireless', 'performance', 'management']),
  ...pds('very_high', ['stacks', 'queues', 'trees', 'searching', 'sorting', 'complexity']),
  ...pds('high', ['pointers_memory', 'oop', 'linked_lists', 'advanced_trees', 'graphs_ds', 'hashing_techniques']),
  ...pds('medium', ['fundamentals', 'data_types_operators', 'control_functions', 'arrays_strings', 'structures_files', 'ds_fundamentals', 'design_techniques']),
};

/**
 * Chapter-test defaults by chapter slug (the existing topic test, other
 * defaults only): question count, exact level split, marking.
 */
const TEST_40 = { count: 40, levels: { easy: 10, medium: 15, hard: 15 }, marking: { marks: 1, negative: 0.25 } };
export const PROFESSIONAL_IT_TEST_DEFAULTS = { digital_logic: TEST_40, coa: TEST_40, programming_ds: TEST_40, algorithms: TEST_40, theory_of_computation: TEST_40, compiler_design: TEST_40, operating_systems: TEST_40, dbms: TEST_40, computer_networks: TEST_40 };

/** GATE CS/IT sections (Part A); the rest is Banking-IT (Part B). */
export const GATE_CHAPTERS = [
  'engineering_mathematics', 'digital_logic', 'coa', 'programming_ds', 'algorithms',
  'theory_of_computation', 'compiler_design', 'operating_systems', 'dbms', 'computer_networks',
];
export const BANKING_IT_CHAPTERS = [
  'java_oop', 'software_engineering', 'web_technologies', 'information_security', 'cryptography',
  'cyber_security', 'core_banking', 'atm_cards', 'payment_systems', 'npci', 'cloud_computing',
  'data_warehousing', 'ai_ml', 'it_governance', 'it_risk', 'banking_infrastructure',
  'disaster_recovery', 'emerging_technologies',
];
