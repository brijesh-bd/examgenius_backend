// Dedicated IT subjects (Stage 3a, approved 2026-12-02), same pattern as
// Computer Networks: chapters → topics → subtopics, every subtopic a leaf.
// Ids: <prefix>.<chapter>.<topic>.<subtopic> (stable; never rename a slug).
//
// The professional_it chapters they replace are KEPT unchanged (ids still
// resolve: notes, progress, question tags). IT_LEGACY links old → new.
// Batch 3a-1: Operating Systems (os), DBMS (db), Data Structures (ds), Algorithms (al).
export const OPERATING_SYSTEMS = `
C introduction | Introduction to Operating Systems | ऑपरेटिंग सिस्टम का परिचय | -
T basics | Operating System Basics | ऑपरेटिंग सिस्टम की मूल बातें
S definition_goals | Definition and Goals of an OS | OS की परिभाषा और लक्ष्य
S os_as_manager | OS as Resource Manager and Extended Machine | संसाधन प्रबंधक और विस्तारित मशीन के रूप में OS
S kernel_shell | Kernel, Shell and User Interface | कर्नेल, शेल और उपयोगकर्ता इंटरफ़ेस
S booting | Booting Process and Bootstrap Loader | बूटिंग प्रक्रिया और बूटस्ट्रैप लोडर
T types | Types of Operating Systems | ऑपरेटिंग सिस्टम के प्रकार
S batch | Batch Operating Systems | बैच ऑपरेटिंग सिस्टम
S multiprogramming_multitasking | Multiprogramming and Multitasking (Time-sharing) | मल्टीप्रोग्रामिंग और मल्टीटास्किंग (टाइम-शेयरिंग)
S multiprocessor | Multiprocessor and Multicore Systems | मल्टीप्रोसेसर और मल्टीकोर सिस्टम
S real_time | Real-time Operating Systems (Hard and Soft) | रियल-टाइम ऑपरेटिंग सिस्टम (हार्ड और सॉफ्ट)
S distributed_network | Distributed and Network Operating Systems | वितरित और नेटवर्क ऑपरेटिंग सिस्टम
S mobile_embedded | Mobile and Embedded Operating Systems | मोबाइल और एम्बेडेड ऑपरेटिंग सिस्टम
T examples | Popular Operating Systems | प्रमुख ऑपरेटिंग सिस्टम
S windows_linux_unix | Windows, Linux and UNIX | विंडोज़, लिनक्स और UNIX
S android_ios | Android and iOS | एंड्रॉइड और iOS

C functions_services | OS Functions and Services | OS के कार्य और सेवाएँ | -
T functions | Functions of an Operating System | ऑपरेटिंग सिस्टम के कार्य
S process_management | Process Management | प्रक्रिया प्रबंधन
S memory_management | Memory Management | मेमोरी प्रबंधन
S file_management | File Management | फ़ाइल प्रबंधन
S device_management | Device (I/O) Management | डिवाइस (I/O) प्रबंधन
S security_accounting | Security, Accounting and Error Detection | सुरक्षा, लेखांकन और त्रुटि पहचान
T services | OS Services | OS सेवाएँ
S user_services | Services for Users (UI, Program Execution, I/O, File System) | उपयोगकर्ताओं के लिए सेवाएँ (UI, प्रोग्राम निष्पादन, I/O, फ़ाइल सिस्टम)
S system_services | Services for the System (Resource Allocation, Protection) | सिस्टम के लिए सेवाएँ (संसाधन आवंटन, सुरक्षा)
S system_programs | System Programs and Utilities | सिस्टम प्रोग्राम और यूटिलिटी
T modes | Dual-mode Operation | द्वि-मोड संचालन
S user_kernel_mode | User Mode and Kernel Mode | उपयोगकर्ता मोड और कर्नेल मोड
S privileged_instructions | Privileged Instructions and Timer | विशेषाधिकार प्राप्त निर्देश और टाइमर
S interrupts_traps | Interrupts and Traps | इंटरप्ट और ट्रैप

C structures | OS Structures | OS संरचनाएँ | -
T architectures | OS Architectures | OS आर्किटेक्चर
S monolithic | Monolithic Structure | मोनोलिथिक संरचना
S layered | Layered Structure | परतदार संरचना
S microkernel | Microkernel | माइक्रोकर्नेल
S modular | Modular (Loadable Kernel Modules) | मॉड्यूलर (लोड करने योग्य कर्नेल मॉड्यूल)
S hybrid | Hybrid Systems | हाइब्रिड सिस्टम
T virtualisation | Virtual Machines | वर्चुअल मशीन
S vm_concept | Virtual Machine Concept | वर्चुअल मशीन की अवधारणा
S hypervisors | Hypervisors (Type 1 and Type 2) | हाइपरवाइज़र (टाइप 1 और टाइप 2)
S containers | Containers vs Virtual Machines | कंटेनर बनाम वर्चुअल मशीन

C system_calls | System Calls | सिस्टम कॉल | -
T basics | System Call Basics | सिस्टम कॉल की मूल बातें
S definition | What a System Call Is | सिस्टम कॉल क्या है
S mechanism | System Call Mechanism and Parameter Passing | सिस्टम कॉल की क्रियाविधि और पैरामीटर पासिंग
S api_vs_syscall | APIs vs System Calls | API बनाम सिस्टम कॉल
T types | Types of System Calls | सिस्टम कॉल के प्रकार
S process_control | Process Control (fork, exec, wait, exit) | प्रक्रिया नियंत्रण (fork, exec, wait, exit)
S file_manipulation | File Manipulation (open, read, write, close) | फ़ाइल संचालन (open, read, write, close)
S device_info | Device Manipulation and Information Maintenance | डिवाइस संचालन और सूचना रखरखाव
S communication | Communication System Calls | संचार सिस्टम कॉल
T fork | fork() Behaviour | fork() का व्यवहार
S fork_semantics | Parent and Child Processes after fork() | fork() के बाद पैरेंट और चाइल्ड प्रक्रियाएँ
S fork_counting | Counting Processes Created by fork() | fork() द्वारा बनी प्रक्रियाओं की गणना

C processes | Processes | प्रक्रियाएँ | -
T concept | Process Concept | प्रक्रिया की अवधारणा
S program_vs_process | Program vs Process | प्रोग्राम बनाम प्रक्रिया
S memory_layout | Process Memory Layout (Text, Data, Heap, Stack) | प्रक्रिया की मेमोरी संरचना (टेक्स्ट, डेटा, हीप, स्टैक)
S process_states | Process States and Transitions | प्रक्रिया की अवस्थाएँ और संक्रमण
S pcb | Process Control Block (PCB) | प्रोसेस कंट्रोल ब्लॉक (PCB)
T operations | Process Operations | प्रक्रिया संचालन
S creation_termination | Process Creation and Termination | प्रक्रिया निर्माण और समापन
S context_switch | Context Switching | कॉन्टेक्स्ट स्विचिंग
S zombie_orphan | Zombie and Orphan Processes | ज़ॉम्बी और ऑर्फ़न प्रक्रियाएँ
T schedulers | Schedulers and Queues | शेड्यूलर और कतारें
S queues | Job, Ready and Device Queues | जॉब, रेडी और डिवाइस कतारें
S scheduler_types | Long-term, Short-term and Medium-term Schedulers | दीर्घकालिक, अल्पकालिक और मध्यकालिक शेड्यूलर
S dispatcher | Dispatcher and Dispatch Latency | डिस्पैचर और डिस्पैच विलंबता
T ipc | Inter-process Communication | अंतर-प्रक्रिया संचार
S shared_memory | Shared Memory | साझा मेमोरी
S message_passing | Message Passing | संदेश पारण
S pipes_sockets | Pipes, Sockets and Signals | पाइप, सॉकेट और सिग्नल

C threads | Threads | थ्रेड | -
T basics | Thread Basics | थ्रेड की मूल बातें
S thread_concept | Thread Concept and Benefits | थ्रेड की अवधारणा और लाभ
S process_vs_thread | Process vs Thread | प्रक्रिया बनाम थ्रेड
S thread_resources | Shared and Private Thread Resources | थ्रेड के साझा और निजी संसाधन
T types | User-level and Kernel-level Threads | उपयोगकर्ता-स्तरीय और कर्नेल-स्तरीय थ्रेड
S ult_klt | User-level vs Kernel-level Threads | उपयोगकर्ता-स्तरीय बनाम कर्नेल-स्तरीय थ्रेड
S models | Many-to-One, One-to-One and Many-to-Many Models | मेनी-टू-वन, वन-टू-वन और मेनी-टू-मेनी मॉडल
T threading_issues | Multithreading Issues | मल्टीथ्रेडिंग से जुड़े मुद्दे
S thread_libraries | Thread Libraries (Pthreads, Java Threads) | थ्रेड लाइब्रेरी (Pthreads, Java थ्रेड)
S cancellation_signals | Thread Cancellation and Signal Handling | थ्रेड रद्दीकरण और सिग्नल हैंडलिंग
S thread_pools | Thread Pools | थ्रेड पूल

C cpu_scheduling | CPU Scheduling | CPU शेड्यूलिंग | -
T basics | Scheduling Basics | शेड्यूलिंग की मूल बातें
S cpu_io_burst | CPU–I/O Burst Cycle | CPU–I/O बर्स्ट चक्र
S preemptive | Preemptive vs Non-preemptive Scheduling | प्रीएम्प्टिव बनाम नॉन-प्रीएम्प्टिव शेड्यूलिंग
S criteria | Scheduling Criteria (Waiting, Turnaround, Response Time, Throughput) | शेड्यूलिंग मानदंड (प्रतीक्षा, टर्नअराउंड, प्रतिक्रिया समय, थ्रूपुट)
T algorithms | Scheduling Algorithms | शेड्यूलिंग एल्गोरिद्म
S fcfs | First Come First Served (FCFS) | फर्स्ट कम फर्स्ट सर्व्ड (FCFS)
S sjf_srtf | Shortest Job First and SRTF | शॉर्टेस्ट जॉब फर्स्ट और SRTF
S priority | Priority Scheduling, Starvation and Aging | प्राथमिकता शेड्यूलिंग, स्टार्वेशन और एजिंग
S round_robin | Round Robin and Time Quantum | राउंड रॉबिन और टाइम क्वांटम
S multilevel | Multilevel Queue and Multilevel Feedback Queue | मल्टीलेवल कतार और मल्टीलेवल फीडबैक कतार
S hrrn | Highest Response Ratio Next (HRRN) | हाइएस्ट रिस्पॉन्स रेशियो नेक्स्ट (HRRN)
T numericals | Scheduling Numericals | शेड्यूलिंग संख्यात्मक प्रश्न
S gantt_charts | Gantt Charts | गैंट चार्ट
S average_times | Average Waiting and Turnaround Time Calculations | औसत प्रतीक्षा और टर्नअराउंड समय की गणना
T advanced | Advanced Scheduling | उन्नत शेड्यूलिंग
S multiprocessor_scheduling | Multiprocessor Scheduling | मल्टीप्रोसेसर शेड्यूलिंग
S real_time_scheduling | Real-time Scheduling (Rate Monotonic, EDF) | रियल-टाइम शेड्यूलिंग (रेट मोनोटोनिक, EDF)

C synchronization | Process Synchronization | प्रक्रिया समकालन | -
T basics | Synchronization Basics | समकालन की मूल बातें
S race_condition | Race Condition | रेस कंडीशन
S critical_section | Critical Section Problem and Its Requirements | क्रिटिकल सेक्शन समस्या और उसकी आवश्यकताएँ
S peterson | Peterson's Solution | पीटरसन का समाधान
T hardware | Hardware Support | हार्डवेयर समर्थन
S test_and_set | Test-and-Set and Compare-and-Swap | टेस्ट-एंड-सेट और कम्पेयर-एंड-स्वैप
S interrupt_disable | Disabling Interrupts | इंटरप्ट को निष्क्रिय करना
T tools | Synchronization Tools | समकालन उपकरण
S mutex | Mutex Locks and Spinlocks | म्यूटेक्स लॉक और स्पिनलॉक
S semaphores | Counting and Binary Semaphores | काउंटिंग और बाइनरी सेमाफ़ोर
S monitors | Monitors and Condition Variables | मॉनिटर और कंडीशन वेरिएबल
T classic_problems | Classic Synchronization Problems | प्रमुख समकालन समस्याएँ
S producer_consumer | Producer–Consumer (Bounded Buffer) | उत्पादक–उपभोक्ता (सीमित बफ़र)
S readers_writers | Readers–Writers Problem | रीडर्स–राइटर्स समस्या
S dining_philosophers | Dining Philosophers Problem | डाइनिंग फ़िलॉसफ़र्स समस्या
S semaphore_numericals | Semaphore Value Numericals | सेमाफ़ोर मान संख्यात्मक प्रश्न

C deadlocks | Deadlocks | गतिरोध (डेडलॉक) | -
T characterisation | Deadlock Characterisation | गतिरोध का लक्षण वर्णन
S definition | Deadlock and System Model | गतिरोध और सिस्टम मॉडल
S conditions | Four Necessary Conditions | चार आवश्यक शर्तें
S rag | Resource Allocation Graph | संसाधन आवंटन ग्राफ
T handling | Deadlock Handling | गतिरोध से निपटना
S prevention | Deadlock Prevention | गतिरोध निवारण
S avoidance_safe_state | Deadlock Avoidance and Safe State | गतिरोध परिहार और सुरक्षित अवस्था
S bankers | Banker's Algorithm | बैंकर का एल्गोरिद्म
S detection | Deadlock Detection | गतिरोध पहचान
S recovery | Recovery from Deadlock | गतिरोध से पुनर्प्राप्ति
S ostrich | Ignoring Deadlock (Ostrich Approach) | गतिरोध की अनदेखी (ऑस्ट्रिच दृष्टिकोण)
T numericals | Deadlock Numericals | गतिरोध संख्यात्मक प्रश्न
S min_resources | Minimum Resources to Avoid Deadlock | गतिरोध से बचने के लिए न्यूनतम संसाधन
S bankers_numericals | Banker's Algorithm Numericals | बैंकर एल्गोरिद्म संख्यात्मक प्रश्न
S starvation_livelock | Starvation vs Deadlock vs Livelock | स्टार्वेशन बनाम गतिरोध बनाम लाइवलॉक

C memory_management | Memory Management | मेमोरी प्रबंधन | -
T basics | Memory Management Basics | मेमोरी प्रबंधन की मूल बातें
S memory_hierarchy | Memory Hierarchy | मेमोरी पदानुक्रम
S address_binding | Address Binding (Compile, Load, Execution Time) | एड्रेस बाइंडिंग (कंपाइल, लोड, निष्पादन समय)
S logical_physical | Logical vs Physical Address and MMU | तार्किक बनाम भौतिक पता और MMU
S loading_linking | Dynamic Loading and Dynamic Linking | डायनेमिक लोडिंग और डायनेमिक लिंकिंग
S swapping | Swapping | स्वैपिंग
T allocation | Contiguous Memory Allocation | सन्निहित मेमोरी आवंटन
S fixed_partition | Fixed Partitioning | निश्चित विभाजन
S variable_partition | Variable (Dynamic) Partitioning | परिवर्तनीय (गतिशील) विभाजन
S placement | First Fit, Best Fit and Worst Fit | फर्स्ट फिट, बेस्ट फिट और वर्स्ट फिट
S fragmentation | Internal and External Fragmentation | आंतरिक और बाहरी विखंडन
S compaction | Compaction | संहनन (कॉम्पैक्शन)

C virtual_memory | Virtual Memory | वर्चुअल मेमोरी | -
T concept | Virtual Memory Concept | वर्चुअल मेमोरी की अवधारणा
S need_benefits | Need and Benefits of Virtual Memory | वर्चुअल मेमोरी की आवश्यकता और लाभ
S demand_paging | Demand Paging | डिमांड पेजिंग
S page_fault | Page Fault and Its Handling | पेज फ़ॉल्ट और उसका निपटान
S effective_access_time | Effective Access Time with Page Faults | पेज फ़ॉल्ट सहित प्रभावी एक्सेस समय
T page_replacement | Page Replacement | पेज प्रतिस्थापन
S fifo | FIFO and Belady's Anomaly | FIFO और बेलाडी की विसंगति
S optimal | Optimal Page Replacement | इष्टतम पेज प्रतिस्थापन
S lru | LRU and LRU Approximations | LRU और LRU सन्निकटन
S counting_algorithms | LFU and MFU | LFU और MFU
S replacement_numericals | Page Fault Counting Numericals | पेज फ़ॉल्ट गणना संख्यात्मक प्रश्न
T frames_thrashing | Frame Allocation and Thrashing | फ्रेम आवंटन और थ्रैशिंग
S frame_allocation | Equal and Proportional Frame Allocation | समान और आनुपातिक फ्रेम आवंटन
S thrashing | Thrashing | थ्रैशिंग
S working_set | Working-set Model and Page-fault Frequency | वर्किंग-सेट मॉडल और पेज-फ़ॉल्ट आवृत्ति
S copy_on_write | Copy-on-Write and Memory-mapped Files | कॉपी-ऑन-राइट और मेमोरी-मैप्ड फ़ाइलें

C paging_segmentation | Paging and Segmentation | पेजिंग और सेगमेंटेशन | -
T paging | Paging | पेजिंग
S pages_frames | Pages, Frames and Address Translation | पेज, फ्रेम और पता अनुवाद
S page_table | Page Table and Page Table Entry | पेज टेबल और पेज टेबल एंट्री
S paging_numericals | Paging Numericals (Address Bits, Page Table Size) | पेजिंग संख्यात्मक प्रश्न (पता बिट, पेज टेबल आकार)
T tlb | Translation Lookaside Buffer | ट्रांसलेशन लुकअसाइड बफ़र
S tlb_concept | TLB Concept, Hit and Miss | TLB अवधारणा, हिट और मिस
S tlb_eat | Effective Access Time with TLB | TLB सहित प्रभावी एक्सेस समय
T page_table_structures | Page Table Structures | पेज टेबल संरचनाएँ
S multilevel_paging | Hierarchical (Multilevel) Paging | पदानुक्रमित (मल्टीलेवल) पेजिंग
S hashed_inverted | Hashed and Inverted Page Tables | हैश्ड और इनवर्टेड पेज टेबल
T segmentation | Segmentation | सेगमेंटेशन
S segments | Segments and Segment Table | सेगमेंट और सेगमेंट टेबल
S segmentation_translation | Address Translation in Segmentation | सेगमेंटेशन में पता अनुवाद
S paging_vs_segmentation | Paging vs Segmentation | पेजिंग बनाम सेगमेंटेशन
S segmented_paging | Segmented Paging | सेगमेंटेड पेजिंग

C file_systems | File Systems | फ़ाइल सिस्टम | -
T file_concept | File Concept | फ़ाइल की अवधारणा
S attributes_operations | File Attributes and Operations | फ़ाइल गुण और संचालन
S access_methods | Access Methods (Sequential, Direct, Indexed) | एक्सेस विधियाँ (क्रमिक, प्रत्यक्ष, अनुक्रमित)
S file_types | File Types and Extensions | फ़ाइल प्रकार और एक्सटेंशन
T directories | Directory Structure | डायरेक्टरी संरचना
S directory_types | Single-level, Two-level and Tree Directories | एकल-स्तर, द्वि-स्तर और ट्री डायरेक्टरी
S acyclic_graph | Acyclic-graph Directories and Links | एसाइक्लिक-ग्राफ डायरेक्टरी और लिंक
S mounting | File System Mounting | फ़ाइल सिस्टम माउंटिंग
T implementation | File System Implementation | फ़ाइल सिस्टम का कार्यान्वयन
S allocation_methods | Contiguous, Linked and Indexed Allocation | सन्निहित, लिंक्ड और अनुक्रमित आवंटन
S inode | Inodes and Multi-level Index (UNIX) | आइनोड और बहु-स्तरीय इंडेक्स (UNIX)
S fat_ntfs | FAT, NTFS and ext File Systems | FAT, NTFS और ext फ़ाइल सिस्टम
S free_space | Free-space Management (Bitmap, Linked List) | रिक्त स्थान प्रबंधन (बिटमैप, लिंक्ड लिस्ट)
S file_size_numericals | Maximum File Size Numericals | अधिकतम फ़ाइल आकार संख्यात्मक प्रश्न

C disk_scheduling | Disk Scheduling | डिस्क शेड्यूलिंग | -
T disk_structure | Disk Structure | डिस्क संरचना
S platters_tracks | Platters, Tracks, Sectors and Cylinders | प्लैटर, ट्रैक, सेक्टर और सिलिंडर
S access_time | Seek Time, Rotational Latency and Transfer Time | सीक समय, घूर्णी विलंबता और स्थानांतरण समय
S ssd_vs_hdd | SSD vs HDD | SSD बनाम HDD
T algorithms | Disk Scheduling Algorithms | डिस्क शेड्यूलिंग एल्गोरिद्म
S fcfs | FCFS | FCFS डिस्क शेड्यूलिंग
S sstf | Shortest Seek Time First (SSTF) | शॉर्टेस्ट सीक टाइम फर्स्ट (SSTF)
S scan_cscan | SCAN and C-SCAN | SCAN और C-SCAN
S look_clook | LOOK and C-LOOK | LOOK और C-LOOK
S head_movement | Total Head Movement Numericals | कुल हेड मूवमेंट संख्यात्मक प्रश्न
T disk_management | Disk Management | डिस्क प्रबंधन
S formatting | Disk Formatting and Boot Block | डिस्क फ़ॉर्मेटिंग और बूट ब्लॉक
S raid | RAID Levels | RAID स्तर

C io_management | I/O Management | I/O प्रबंधन | -
T io_hardware | I/O Hardware | I/O हार्डवेयर
S devices_controllers | I/O Devices, Ports and Controllers | I/O डिवाइस, पोर्ट और कंट्रोलर
S polling_interrupts | Polling and Interrupt-driven I/O | पोलिंग और इंटरप्ट-चालित I/O
S dma | Direct Memory Access (DMA) | डायरेक्ट मेमोरी एक्सेस (DMA)
T io_software | I/O Software | I/O सॉफ़्टवेयर
S io_layers | Layers of I/O Software | I/O सॉफ़्टवेयर की परतें
S device_drivers | Device Drivers | डिवाइस ड्राइवर
S blocking_nonblocking | Blocking, Non-blocking and Asynchronous I/O | ब्लॉकिंग, नॉन-ब्लॉकिंग और एसिंक्रोनस I/O
T kernel_io | Kernel I/O Subsystem | कर्नेल I/O उपप्रणाली
S buffering | Buffering | बफ़रिंग
S caching | Caching | कैशिंग
S spooling | Spooling | स्पूलिंग

C protection_security | Protection and Security | सुरक्षा और संरक्षण | -
T protection | Protection | संरक्षण
S goals_principles | Goals and Principles (Least Privilege) | लक्ष्य और सिद्धांत (न्यूनतम विशेषाधिकार)
S domains | Domain of Protection | संरक्षण का डोमेन
S access_matrix | Access Matrix | एक्सेस मैट्रिक्स
S acl_capabilities | Access Control Lists and Capability Lists | एक्सेस कंट्रोल लिस्ट और कैपेबिलिटी लिस्ट
T security | Security | सुरक्षा
S threats | Security Threats (Malware, Trojan, Trap Door, Buffer Overflow) | सुरक्षा खतरे (मैलवेयर, ट्रोजन, ट्रैप डोर, बफ़र ओवरफ़्लो)
S authentication | User Authentication (Passwords, Biometrics) | उपयोगकर्ता प्रमाणीकरण (पासवर्ड, बायोमेट्रिक्स)
S os_security_measures | OS Security Measures (Firewalls, Encryption, Auditing) | OS सुरक्षा उपाय (फ़ायरवॉल, एन्क्रिप्शन, ऑडिटिंग)

C distributed_os | Distributed Operating Systems | वितरित ऑपरेटिंग सिस्टम | -
T basics | Distributed System Basics | वितरित प्रणाली की मूल बातें
S definition_goals | Definition, Goals and Transparency | परिभाषा, लक्ष्य और पारदर्शिता
S nos_vs_dos | Network OS vs Distributed OS | नेटवर्क OS बनाम वितरित OS
S architectures | Client-Server and Peer-to-Peer Models | क्लाइंट-सर्वर और पीयर-टू-पीयर मॉडल
T communication | Communication and Coordination | संचार और समन्वय
S rpc | Remote Procedure Call (RPC) | रिमोट प्रोसीजर कॉल (RPC)
S clock_sync | Clock Synchronization (Lamport Clocks) | घड़ी समकालन (लैम्पोर्ट घड़ियाँ)
S mutual_exclusion | Distributed Mutual Exclusion | वितरित पारस्परिक अपवर्जन
T resources | Distributed Resources | वितरित संसाधन
S dfs | Distributed File Systems (NFS) | वितरित फ़ाइल सिस्टम (NFS)
S load_balancing | Load Balancing and Process Migration | लोड बैलेंसिंग और प्रक्रिया स्थानांतरण
`;

export const DBMS = `
C introduction | Introduction to DBMS | DBMS का परिचय | -
T basics | Database Basics | डेटाबेस की मूल बातें
S data_information | Data, Information and Database | डेटा, सूचना और डेटाबेस
S dbms_definition | DBMS and Its Applications | DBMS और उसके अनुप्रयोग
S file_vs_dbms | File System vs DBMS | फ़ाइल सिस्टम बनाम DBMS
S advantages | Advantages and Disadvantages of DBMS | DBMS के लाभ और हानियाँ
T users_roles | Database Users and Languages | डेटाबेस उपयोगकर्ता और भाषाएँ
S users | DBA, Designers and End Users | DBA, डिज़ाइनर और अंतिम उपयोगकर्ता
S languages | DDL, DML, DCL and TCL | DDL, DML, DCL और TCL
S dbms_components | DBMS Components (Query Processor, Storage Manager) | DBMS घटक (क्वेरी प्रोसेसर, स्टोरेज मैनेजर)

C data_models | Data Models and Architecture | डेटा मॉडल और आर्किटेक्चर | -
T architecture | DBMS Architecture | DBMS आर्किटेक्चर
S three_schema | Three-schema Architecture | त्रि-स्कीमा आर्किटेक्चर
S data_independence | Logical and Physical Data Independence | तार्किक और भौतिक डेटा स्वतंत्रता
S schema_instance | Schema and Instance | स्कीमा और इंस्टेंस
S tier_architecture | One-tier, Two-tier and Three-tier Architecture | एक-स्तरीय, द्वि-स्तरीय और त्रि-स्तरीय आर्किटेक्चर
T models | Data Models | डेटा मॉडल
S hierarchical_network | Hierarchical and Network Models | पदानुक्रमित और नेटवर्क मॉडल
S relational | Relational Model (Overview) | रिलेशनल मॉडल (अवलोकन)
S object_models | Object-oriented and Object-relational Models | ऑब्जेक्ट-ओरिएंटेड और ऑब्जेक्ट-रिलेशनल मॉडल

C er_model | ER Model | ER मॉडल | -
T components | ER Model Components | ER मॉडल के घटक
S entities | Entities and Entity Sets | एंटिटी और एंटिटी सेट
S attributes | Attribute Types (Simple, Composite, Multivalued, Derived) | एट्रिब्यूट के प्रकार (सरल, संयुक्त, बहुमान, व्युत्पन्न)
S relationships | Relationships and Relationship Sets | रिलेशनशिप और रिलेशनशिप सेट
S weak_entities | Strong and Weak Entities | सशक्त और दुर्बल एंटिटी
T constraints | ER Constraints | ER बाधाएँ
S cardinality | Cardinality (1:1, 1:N, M:N) | कार्डिनैलिटी (1:1, 1:N, M:N)
S participation | Total and Partial Participation | पूर्ण और आंशिक सहभागिता
T extended_er | Extended ER Features | विस्तारित ER विशेषताएँ
S generalisation | Generalisation and Specialisation | सामान्यीकरण और विशेषीकरण
S aggregation | Aggregation | एकत्रीकरण
T er_to_relational | ER to Relational Mapping | ER से रिलेशनल मैपिंग
S mapping_rules | Mapping Rules | मैपिंग नियम
S table_count | Minimum Number of Tables Numericals | न्यूनतम तालिकाओं की संख्या संख्यात्मक प्रश्न

C relational_model | Relational Model | रिलेशनल मॉडल | -
T concepts | Relational Concepts | रिलेशनल अवधारणाएँ
S relation_tuple | Relation, Tuple, Attribute and Domain | संबंध, टपल, एट्रिब्यूट और डोमेन
S degree_cardinality | Degree and Cardinality of a Relation | संबंध की डिग्री और कार्डिनैलिटी
T keys | Keys | कुंजियाँ
S super_candidate | Super Key and Candidate Key | सुपर कुंजी और कैंडिडेट कुंजी
S primary_alternate | Primary and Alternate Keys | प्राथमिक और वैकल्पिक कुंजियाँ
S foreign_key | Foreign Key and Referential Integrity | फ़ॉरेन कुंजी और संदर्भात्मक अखंडता
S composite_surrogate | Composite and Surrogate Keys | संयुक्त और सरोगेट कुंजियाँ
S key_numericals | Counting Super Keys Numericals | सुपर कुंजी गणना संख्यात्मक प्रश्न
T integrity | Integrity Constraints | अखंडता बाधाएँ
S domain_constraints | Domain and Not-null Constraints | डोमेन और नॉट-नल बाधाएँ
S entity_integrity | Entity Integrity | एंटिटी अखंडता
S codd_rules | Codd's Rules | कॉड के नियम

C relational_algebra | Relational Algebra and Calculus | रिलेशनल बीजगणित और कलन | -
T basic_operations | Basic Operations | मूल संक्रियाएँ
S select_project | Selection and Projection | चयन और प्रक्षेपण
S union_difference | Union, Set Difference and Intersection | संघ, समुच्चय अंतर और प्रतिच्छेदन
S cartesian_rename | Cartesian Product and Rename | कार्तीय गुणनफल और नाम परिवर्तन
T joins_division | Joins and Division | जॉइन और विभाजन
S natural_theta | Natural Join, Theta Join and Equijoin | नेचुरल जॉइन, थीटा जॉइन और इक्विजॉइन
S outer_joins | Outer Joins | आउटर जॉइन
S division | Division Operation | विभाजन संक्रिया
S tuple_counts | Result Size (Tuple Count) Numericals | परिणाम आकार (टपल संख्या) संख्यात्मक प्रश्न
T calculus | Relational Calculus | रिलेशनल कलन
S tuple_calculus | Tuple Relational Calculus | टपल रिलेशनल कलन
S domain_calculus | Domain Relational Calculus | डोमेन रिलेशनल कलन
S safe_expressions | Safe Expressions and Expressive Power | सुरक्षित व्यंजक और अभिव्यक्ति क्षमता

C sql | SQL | SQL (संरचित क्वेरी भाषा) | -
T ddl | Data Definition Language | डेटा परिभाषा भाषा
S create_alter_drop | CREATE, ALTER, DROP and TRUNCATE | CREATE, ALTER, DROP और TRUNCATE
S data_types | SQL Data Types | SQL डेटा प्रकार
S constraints | Constraints (PRIMARY KEY, FOREIGN KEY, UNIQUE, CHECK) | बाधाएँ (PRIMARY KEY, FOREIGN KEY, UNIQUE, CHECK)
T dml | Data Manipulation Language | डेटा हेरफेर भाषा
S select_where | SELECT, WHERE and ORDER BY | SELECT, WHERE और ORDER BY
S insert_update_delete | INSERT, UPDATE and DELETE | INSERT, UPDATE और DELETE
S operators | LIKE, IN, BETWEEN and NULL Handling | LIKE, IN, BETWEEN और NULL का निपटान
T aggregation | Aggregation and Grouping | एकत्रीकरण और समूहन
S aggregate_functions | Aggregate Functions (COUNT, SUM, AVG, MIN, MAX) | एकत्रीकरण फ़ंक्शन (COUNT, SUM, AVG, MIN, MAX)
S group_having | GROUP BY and HAVING | GROUP BY और HAVING
T joins | SQL Joins | SQL जॉइन
S inner_join | Inner Join | इनर जॉइन
S outer_join | Left, Right and Full Outer Join | लेफ्ट, राइट और फुल आउटर जॉइन
S self_cross | Self Join and Cross Join | सेल्फ़ जॉइन और क्रॉस जॉइन
T subqueries | Subqueries and Set Operations | सबक्वेरी और समुच्चय संक्रियाएँ
S nested | Nested Subqueries | नेस्टेड सबक्वेरी
S correlated | Correlated Subqueries, EXISTS and ANY/ALL | सहसंबद्ध सबक्वेरी, EXISTS और ANY/ALL
S set_operations | UNION, INTERSECT and EXCEPT | UNION, INTERSECT और EXCEPT
T advanced | Views, Triggers and Procedures | व्यू, ट्रिगर और प्रोसीजर
S views | Views and Updatable Views | व्यू और अद्यतन योग्य व्यू
S triggers | Triggers | ट्रिगर
S procedures_functions | Stored Procedures and Functions | संग्रहीत प्रोसीजर और फ़ंक्शन
S dcl_tcl | GRANT, REVOKE, COMMIT and ROLLBACK | GRANT, REVOKE, COMMIT और ROLLBACK

C normalization | Normalization | सामान्यीकरण (नॉर्मलाइज़ेशन) | -
T dependencies | Functional Dependencies | फलनात्मक निर्भरताएँ
S fd_basics | Functional Dependency Basics | फलनात्मक निर्भरता की मूल बातें
S armstrong | Armstrong's Axioms | आर्मस्ट्रांग के अभिगृहीत
S closure | Attribute Closure and Finding Candidate Keys | एट्रिब्यूट क्लोज़र और कैंडिडेट कुंजी ज्ञात करना
S canonical_cover | Canonical (Minimal) Cover | कैनोनिकल (न्यूनतम) कवर
T anomalies | Redundancy and Anomalies | अतिरेकता और विसंगतियाँ
S anomaly_types | Insertion, Update and Deletion Anomalies | इंसर्शन, अपडेट और डिलीशन विसंगतियाँ
T normal_forms | Normal Forms | सामान्य रूप
S first_nf | First Normal Form (1NF) | प्रथम सामान्य रूप (1NF)
S second_nf | Second Normal Form (2NF) | द्वितीय सामान्य रूप (2NF)
S third_nf | Third Normal Form (3NF) | तृतीय सामान्य रूप (3NF)
S bcnf | Boyce-Codd Normal Form (BCNF) | बॉयस-कॉड सामान्य रूप (BCNF)
S higher_nf | 4NF, 5NF and Multivalued Dependencies | 4NF, 5NF और बहुमान निर्भरताएँ
S highest_nf_numericals | Identifying the Highest Normal Form | उच्चतम सामान्य रूप की पहचान
T decomposition | Decomposition | विघटन
S lossless | Lossless-join Decomposition | लॉसलेस-जॉइन विघटन
S dependency_preserving | Dependency-preserving Decomposition | निर्भरता-संरक्षक विघटन
S denormalisation | Denormalisation | विसामान्यीकरण

C indexing | File Organization and Indexing | फ़ाइल संगठन और इंडेक्सिंग | -
T file_organisation | File Organization | फ़ाइल संगठन
S heap_sequential | Heap and Sequential Files | हीप और क्रमिक फ़ाइलें
S hashed_files | Hashed File Organization | हैश्ड फ़ाइल संगठन
S records_blocks | Records, Blocks and Blocking Factor | रिकॉर्ड, ब्लॉक और ब्लॉकिंग फ़ैक्टर
T indexes | Index Types | इंडेक्स के प्रकार
S primary_clustered | Primary and Clustered Indexes | प्राथमिक और क्लस्टर्ड इंडेक्स
S secondary | Secondary Indexes | द्वितीयक इंडेक्स
S dense_sparse | Dense and Sparse Indexes | सघन और विरल इंडेक्स
S multilevel_index | Multilevel Indexes | बहु-स्तरीय इंडेक्स
T tree_indexes | Tree-structured Indexes | ट्री-संरचित इंडेक्स
S b_tree | B-Trees | B-ट्री
S bplus_tree | B+ Trees | B+ ट्री
S order_numericals | Order and Height Numericals for B/B+ Trees | B/B+ ट्री के ऑर्डर और ऊँचाई संख्यात्मक प्रश्न
T hashing | Hash Indexes | हैश इंडेक्स
S static_hashing | Static Hashing | स्थैतिक हैशिंग
S dynamic_hashing | Extendible and Linear Hashing | एक्सटेंडिबल और लीनियर हैशिंग

C transactions | Transaction Management | लेनदेन प्रबंधन | -
T basics | Transaction Basics | लेनदेन की मूल बातें
S transaction_concept | Transaction Concept | लेनदेन की अवधारणा
S acid | ACID Properties | ACID गुण
S transaction_states | Transaction States | लेनदेन की अवस्थाएँ
T schedules | Schedules | शेड्यूल
S serial_nonserial | Serial and Non-serial Schedules | क्रमिक और गैर-क्रमिक शेड्यूल
S conflict_serialisability | Conflict Serializability and Precedence Graph | कॉन्फ्लिक्ट सीरियलाइज़ेबिलिटी और प्रिसिडेंस ग्राफ
S view_serialisability | View Serializability | व्यू सीरियलाइज़ेबिलिटी
S recoverability | Recoverable, Cascadeless and Strict Schedules | पुनर्प्राप्ति-योग्य, कैस्केडलेस और स्ट्रिक्ट शेड्यूल
S anomalies | Dirty Read, Lost Update and Unrepeatable Read | डर्टी रीड, लॉस्ट अपडेट और अनरिपीटेबल रीड
S isolation_levels | SQL Isolation Levels | SQL आइसोलेशन स्तर

C concurrency_control | Concurrency Control | समवर्तिता नियंत्रण | -
T locking | Lock-based Protocols | लॉक-आधारित प्रोटोकॉल
S shared_exclusive | Shared and Exclusive Locks | साझा और अनन्य लॉक
S two_phase | Two-phase Locking (Basic, Strict, Rigorous) | द्वि-चरण लॉकिंग (बेसिक, स्ट्रिक्ट, रिगोरस)
S deadlock_handling | Deadlocks in DBMS (Wait-Die, Wound-Wait) | DBMS में गतिरोध (वेट-डाई, वूंड-वेट)
S granularity | Multiple Granularity Locking | बहु-सूक्ष्मता लॉकिंग
T timestamp | Timestamp-based Protocols | टाइमस्टैम्प-आधारित प्रोटोकॉल
S timestamp_ordering | Timestamp Ordering Protocol | टाइमस्टैम्प क्रम प्रोटोकॉल
S thomas_write | Thomas' Write Rule | थॉमस का राइट नियम
T optimistic | Validation and Multiversion Protocols | सत्यापन और बहुसंस्करण प्रोटोकॉल
S validation | Validation-based (Optimistic) Protocol | सत्यापन-आधारित (आशावादी) प्रोटोकॉल
S mvcc | Multiversion Concurrency Control | बहुसंस्करण समवर्तिता नियंत्रण

C recovery | Recovery | पुनर्प्राप्ति | -
T failures | Failure Types | विफलता के प्रकार
S failure_classification | Transaction, System and Media Failures | लेनदेन, सिस्टम और मीडिया विफलताएँ
S storage_types | Volatile, Non-volatile and Stable Storage | अस्थिर, अनस्थिर और स्थिर भंडारण
T log_recovery | Log-based Recovery | लॉग-आधारित पुनर्प्राप्ति
S write_ahead_log | Write-ahead Logging | राइट-अहेड लॉगिंग
S deferred_immediate | Deferred and Immediate Update | विलंबित और तत्काल अद्यतन
S undo_redo | Undo and Redo | अनडू और रीडू
S checkpoints | Checkpoints | चेकपॉइंट
T other_recovery | Other Recovery Techniques | अन्य पुनर्प्राप्ति तकनीकें
S shadow_paging | Shadow Paging | शैडो पेजिंग
S aries | ARIES (basic) | ARIES (मूल)
S backup | Backup and Restore | बैकअप और पुनर्स्थापन

C query_processing | Query Processing and Optimization | क्वेरी प्रसंस्करण और अनुकूलन | -
T processing | Query Processing | क्वेरी प्रसंस्करण
S steps | Parsing, Translation, Optimization and Evaluation | पार्सिंग, अनुवाद, अनुकूलन और मूल्यांकन
S join_algorithms | Join Algorithms (Nested Loop, Sort-Merge, Hash) | जॉइन एल्गोरिद्म (नेस्टेड लूप, सॉर्ट-मर्ज, हैश)
T optimization | Query Optimization | क्वेरी अनुकूलन
S heuristic | Heuristic Optimization and Equivalence Rules | ह्यूरिस्टिक अनुकूलन और तुल्यता नियम
S cost_based | Cost-based Optimization | लागत-आधारित अनुकूलन
S query_trees | Query Trees and Evaluation Plans | क्वेरी ट्री और मूल्यांकन योजनाएँ

C advanced_databases | Distributed, NoSQL and Data Warehouse Basics | वितरित, NoSQL और डेटा वेयरहाउस की मूल बातें | -
T distributed | Distributed Databases | वितरित डेटाबेस
S fragmentation_replication | Fragmentation and Replication | विखंडन और प्रतिकृति
S two_phase_commit | Two-phase Commit | द्वि-चरण कमिट
S cap_theorem | CAP Theorem | CAP प्रमेय
T nosql | NoSQL Databases | NoSQL डेटाबेस
S nosql_types | Key-value, Document, Column and Graph Stores | की-वैल्यू, डॉक्यूमेंट, कॉलम और ग्राफ स्टोर
S sql_vs_nosql | SQL vs NoSQL and BASE | SQL बनाम NoSQL और BASE
T warehouse_basics | Data Warehouse Basics | डेटा वेयरहाउस की मूल बातें
S oltp_olap | OLTP vs OLAP | OLTP बनाम OLAP

C database_security | Database Security | डेटाबेस सुरक्षा | -
T access_control | Access Control | एक्सेस नियंत्रण
S authorisation | Authorization and Privileges | प्राधिकरण और विशेषाधिकार
S dac_mac_rbac | DAC, MAC and RBAC | DAC, MAC और RBAC
T threats | Threats and Protection | खतरे और संरक्षण
S sql_injection | SQL Injection | SQL इंजेक्शन
S encryption_auditing | Encryption and Auditing | एन्क्रिप्शन और ऑडिटिंग
S statistical_db | Statistical Database Security (basic) | सांख्यिकीय डेटाबेस सुरक्षा (मूल)
`;

export const DATA_STRUCTURES = `
C introduction | Introduction to Data Structures | डेटा संरचनाओं का परिचय | -
T basics | Data Structure Basics | डेटा संरचना की मूल बातें
S definition_need | Definition and Need for Data Structures | डेटा संरचनाओं की परिभाषा और आवश्यकता
S classification | Linear vs Non-linear; Static vs Dynamic | रैखिक बनाम अरैखिक; स्थैतिक बनाम गतिशील
S adt | Abstract Data Types (ADT) | सार डेटा प्रकार (ADT)
S operations | Basic Operations (Traversal, Insertion, Deletion, Search) | मूल संक्रियाएँ (ट्रैवर्सल, इंसर्शन, डिलीशन, सर्च)
T complexity | Complexity Basics | जटिलता की मूल बातें
S time_space | Time and Space Complexity | समय और स्थान जटिलता
S complexity_of_operations | Complexity of Common Operations | सामान्य संक्रियाओं की जटिलता

C arrays_strings | Arrays and Strings | ऐरे और स्ट्रिंग | -
T arrays | Arrays | ऐरे
S one_dimensional | One-dimensional Arrays | एक-विमीय ऐरे
S multi_dimensional | Multi-dimensional Arrays | बहु-विमीय ऐरे
S address_calculation | Row-major and Column-major Address Calculation | रो-मेजर और कॉलम-मेजर पता गणना
S array_operations | Insertion, Deletion and Searching in Arrays | ऐरे में इंसर्शन, डिलीशन और खोज
T special_matrices | Special Matrices | विशेष मैट्रिक्स
S sparse | Sparse Matrices and Their Representation | विरल मैट्रिक्स और उनका निरूपण
S triangular | Triangular and Tridiagonal Matrices | त्रिकोणीय और त्रि-विकर्ण मैट्रिक्स
T strings | Strings | स्ट्रिंग
S string_representation | String Representation and Operations | स्ट्रिंग निरूपण और संक्रियाएँ
S pattern_matching | Pattern Matching (Naive, KMP basic) | पैटर्न मिलान (नेव, KMP मूल)

C linked_lists | Linked Lists | लिंक्ड लिस्ट | -
T singly | Singly Linked List | एकल लिंक्ड लिस्ट
S node_structure | Node Structure and Creation | नोड संरचना और निर्माण
S sll_operations | Insertion, Deletion and Traversal | इंसर्शन, डिलीशन और ट्रैवर्सल
S reversal_search | Reversal, Searching and Middle Element | रिवर्सल, खोज और मध्य तत्व
T doubly_circular | Doubly and Circular Linked Lists | द्वि-लिंक्ड और वृत्तीय लिंक्ड लिस्ट
S doubly | Doubly Linked List | द्वि-लिंक्ड लिस्ट
S circular | Circular Linked List | वृत्तीय लिंक्ड लिस्ट
S header_lists | Header Linked Lists | हेडर लिंक्ड लिस्ट
T applications | Applications | अनुप्रयोग
S polynomial | Polynomial Representation | बहुपद निरूपण
S array_vs_list | Arrays vs Linked Lists | ऐरे बनाम लिंक्ड लिस्ट
S cycle_detection | Cycle Detection (Floyd's Algorithm) | चक्र पहचान (फ़्लॉयड का एल्गोरिद्म)

C stacks | Stacks | स्टैक | -
T basics | Stack Basics | स्टैक की मूल बातें
S lifo | LIFO Principle and Stack Operations (Push, Pop, Peek) | LIFO सिद्धांत और स्टैक संक्रियाएँ (पुश, पॉप, पीक)
S implementation | Array and Linked-list Implementation | ऐरे और लिंक्ड-लिस्ट कार्यान्वयन
S overflow_underflow | Overflow and Underflow | ओवरफ़्लो और अंडरफ़्लो
T applications | Stack Applications | स्टैक के अनुप्रयोग
S notations | Infix, Prefix and Postfix Notation | इन्फ़िक्स, प्रीफ़िक्स और पोस्टफ़िक्स संकेतन
S conversion | Infix to Postfix / Prefix Conversion | इन्फ़िक्स से पोस्टफ़िक्स / प्रीफ़िक्स रूपांतरण
S evaluation | Postfix Expression Evaluation | पोस्टफ़िक्स व्यंजक का मूल्यांकन
S parentheses | Balanced Parentheses | संतुलित कोष्ठक
S recursion_stack | Recursion and the Call Stack | पुनरावर्तन और कॉल स्टैक
S tower_of_hanoi | Tower of Hanoi | टावर ऑफ़ हनोई

C queues | Queues | कतार (क्यू) | -
T basics | Queue Basics | कतार की मूल बातें
S fifo | FIFO Principle and Queue Operations | FIFO सिद्धांत और कतार संक्रियाएँ
S implementation | Array and Linked-list Implementation | ऐरे और लिंक्ड-लिस्ट कार्यान्वयन
T types | Types of Queues | कतार के प्रकार
S circular_queue | Circular Queue | वृत्तीय कतार
S deque | Double-ended Queue (Deque) | द्वि-सिरा कतार (डेक)
S priority_queue | Priority Queue | प्राथमिकता कतार
S queue_using_stacks | Queue Using Stacks and Stack Using Queues | स्टैक से कतार और कतार से स्टैक
T applications | Queue Applications | कतार के अनुप्रयोग
S scheduling_bfs | CPU Scheduling, Buffers and BFS | CPU शेड्यूलिंग, बफ़र और BFS

C trees | Trees | ट्री | -
T basics | Tree Terminology | ट्री शब्दावली
S terms | Root, Node, Degree, Level, Height and Depth | रूट, नोड, डिग्री, स्तर, ऊँचाई और गहराई
S tree_types | General, Binary, Full, Complete and Skewed Trees | सामान्य, बाइनरी, पूर्ण, कंप्लीट और स्क्यूड ट्री
T binary_trees | Binary Trees | बाइनरी ट्री
S properties | Properties of Binary Trees (Node and Height Formulas) | बाइनरी ट्री के गुण (नोड और ऊँचाई सूत्र)
S representation | Array and Linked Representation | ऐरे और लिंक्ड निरूपण
S traversals | Inorder, Preorder, Postorder and Level-order Traversal | इनऑर्डर, प्रीऑर्डर, पोस्टऑर्डर और लेवल-ऑर्डर ट्रैवर्सल
S construction | Constructing a Tree from Traversals | ट्रैवर्सल से ट्री का निर्माण
S threaded | Threaded Binary Trees | थ्रेडेड बाइनरी ट्री
S expression_tree | Expression Trees | व्यंजक ट्री
T counting | Counting Problems | गणना संबंधी प्रश्न
S catalan | Number of Binary Trees (Catalan Number) | बाइनरी ट्री की संख्या (कैटलन संख्या)

C search_trees | Search Trees | सर्च ट्री | -
T bst | Binary Search Trees | बाइनरी सर्च ट्री
S bst_property | BST Property and Search | BST गुण और खोज
S bst_insert_delete | Insertion and Deletion in BST | BST में इंसर्शन और डिलीशन
S bst_complexity | Complexity and Skewed BST | जटिलता और स्क्यूड BST
T avl | AVL Trees | AVL ट्री
S balance_factor | Balance Factor | संतुलन गुणक
S rotations | LL, RR, LR and RL Rotations | LL, RR, LR और RL घूर्णन
S avl_height | Minimum Nodes and Height of AVL Trees | AVL ट्री के न्यूनतम नोड और ऊँचाई
T other_balanced | Other Balanced Trees | अन्य संतुलित ट्री
S red_black | Red-Black Trees (basic) | रेड-ब्लैक ट्री (मूल)
S b_trees | B-Trees and B+ Trees (Data Structure View) | B-ट्री और B+ ट्री (डेटा संरचना दृष्टिकोण)
S splay_trie | Splay Trees and Tries | स्प्ले ट्री और ट्राई

C heaps | Heaps | हीप | -
T binary_heap | Binary Heap | बाइनरी हीप
S min_max_heap | Min-heap and Max-heap | मिन-हीप और मैक्स-हीप
S heap_operations | Insertion, Deletion and Heapify | इंसर्शन, डिलीशन और हीपिफ़ाई
S build_heap | Building a Heap in O(n) | O(n) में हीप बनाना
T heap_applications | Heap Applications | हीप के अनुप्रयोग
S heap_priority_queue | Priority Queue using Heap | हीप से प्राथमिकता कतार
S heap_sort | Heap Sort | हीप सॉर्ट
S k_th_element | k-th Smallest / Largest Element | k-वाँ सबसे छोटा / बड़ा तत्व

C graphs | Graphs | ग्राफ | -
T basics | Graph Terminology | ग्राफ शब्दावली
S terms | Vertices, Edges, Degree, Path and Cycle | शीर्ष, किनारे, डिग्री, पथ और चक्र
S graph_types | Directed, Undirected, Weighted and Complete Graphs | निर्देशित, अनिर्देशित, भारित और पूर्ण ग्राफ
S connectivity | Connected Components and Strongly Connected Graphs | संबद्ध घटक और दृढ़तापूर्वक संबद्ध ग्राफ
T representation | Graph Representation | ग्राफ निरूपण
S adjacency_matrix | Adjacency Matrix | आसन्नता मैट्रिक्स
S adjacency_list | Adjacency List | आसन्नता सूची
S incidence | Incidence Matrix and Edge List | आपतन मैट्रिक्स और किनारा सूची
T traversal_basics | Graph Traversal (Data Structure View) | ग्राफ ट्रैवर्सल (डेटा संरचना दृष्टिकोण)
S bfs_queue | BFS Using a Queue | कतार से BFS
S dfs_stack | DFS Using a Stack | स्टैक से DFS

C hashing | Hashing | हैशिंग | -
T basics | Hashing Basics | हैशिंग की मूल बातें
S hash_table | Hash Table and Load Factor | हैश टेबल और लोड फ़ैक्टर
S hash_functions | Hash Functions (Division, Mid-square, Folding) | हैश फ़ंक्शन (विभाजन, मिड-स्क्वेयर, फ़ोल्डिंग)
T collisions | Collision Resolution | टकराव समाधान
S chaining | Separate Chaining | पृथक श्रृंखलन
S linear_probing | Linear Probing and Primary Clustering | रैखिक प्रोबिंग और प्राथमिक क्लस्टरिंग
S quadratic_double | Quadratic Probing and Double Hashing | द्विघात प्रोबिंग और डबल हैशिंग
S probe_numericals | Probe Count and Final Table Numericals | प्रोब गणना और अंतिम तालिका संख्यात्मक प्रश्न
T advanced | Advanced Hashing | उन्नत हैशिंग
S rehashing | Rehashing | रीहैशिंग
S applications | Applications of Hashing | हैशिंग के अनुप्रयोग

C advanced | Advanced Data Structures | उन्नत डेटा संरचनाएँ | -
T sets_union_find | Disjoint Sets | असंयुक्त समुच्चय
S union_find | Union-Find with Path Compression | पाथ कंप्रेशन सहित यूनियन-फ़ाइंड
T range_structures | Range Query Structures | रेंज क्वेरी संरचनाएँ
S segment_tree | Segment Trees (basic) | सेगमेंट ट्री (मूल)
S fenwick | Fenwick (Binary Indexed) Trees (basic) | फ़ेनविक (बाइनरी इंडेक्स्ड) ट्री (मूल)
T others | Other Structures | अन्य संरचनाएँ
S skip_list | Skip Lists | स्किप लिस्ट
S suffix_structures | Suffix Trees and Suffix Arrays (basic) | सफ़िक्स ट्री और सफ़िक्स ऐरे (मूल)
`;

export const ALGORITHMS = `
C introduction | Introduction to Algorithms | एल्गोरिद्म का परिचय | -
T basics | Algorithm Basics | एल्गोरिद्म की मूल बातें
S definition_properties | Definition and Properties of an Algorithm | एल्गोरिद्म की परिभाषा और गुण
S pseudocode_flowchart | Pseudocode and Flowcharts | स्यूडोकोड और फ़्लोचार्ट
S correctness | Correctness and Loop Invariants | शुद्धता और लूप इनवेरिएंट
T paradigms | Algorithm Design Paradigms (Overview) | एल्गोरिद्म डिज़ाइन प्रतिमान (अवलोकन)
S paradigm_overview | Brute Force, Divide and Conquer, Greedy, DP, Backtracking | ब्रूट फ़ोर्स, डिवाइड एंड कॉन्कर, ग्रीडी, DP, बैकट्रैकिंग

C analysis | Analysis of Algorithms | एल्गोरिद्म का विश्लेषण | -
T asymptotic | Asymptotic Notation | अनंतस्पर्शी संकेतन
S big_o | Big-O, Big-Omega and Big-Theta | बिग-O, बिग-ओमेगा और बिग-थीटा
S small_o | Little-o and Little-omega | लिटिल-o और लिटिल-ओमेगा
S growth_order | Order of Growth Comparisons | वृद्धि क्रम की तुलना
T cases | Case Analysis | स्थिति विश्लेषण
S worst_average_best | Worst, Average and Best Case | सबसे खराब, औसत और सबसे अच्छी स्थिति
S amortised | Amortized Analysis (basic) | परिशोधित विश्लेषण (मूल)
S loop_complexity | Complexity of Loops and Nested Loops | लूप और नेस्टेड लूप की जटिलता
T recurrences | Recurrence Relations | पुनरावृत्ति संबंध
S substitution | Substitution Method | प्रतिस्थापन विधि
S recursion_tree | Recursion Tree Method | पुनरावर्तन ट्री विधि
S master_theorem | Master Theorem | मास्टर प्रमेय
S recurrence_numericals | Recurrence Numericals | पुनरावृत्ति संख्यात्मक प्रश्न

C searching | Searching | खोज (सर्चिंग) | -
T searching | Searching Algorithms | खोज एल्गोरिद्म
S linear_search | Linear Search | रैखिक खोज
S binary_search | Binary Search | द्विआधारी खोज
S interpolation_exponential | Interpolation and Exponential Search | इंटरपोलेशन और एक्सपोनेंशियल खोज
S search_comparison | Comparisons in Binary Search Numericals | द्विआधारी खोज में तुलना संख्यात्मक प्रश्न

C sorting | Sorting | छँटाई (सॉर्टिंग) | -
T simple_sorts | Simple Sorts | सरल सॉर्ट
S bubble | Bubble Sort | बबल सॉर्ट
S selection | Selection Sort | सेलेक्शन सॉर्ट
S insertion | Insertion Sort | इंसर्शन सॉर्ट
T efficient_sorts | Efficient Comparison Sorts | कुशल तुलना सॉर्ट
S merge | Merge Sort | मर्ज सॉर्ट
S quick | Quick Sort and Partitioning | क्विक सॉर्ट और विभाजन
S heap_sort | Heap Sort | हीप सॉर्ट
S shell | Shell Sort | शेल सॉर्ट
T linear_sorts | Non-comparison Sorts | गैर-तुलना सॉर्ट
S counting | Counting Sort | काउंटिंग सॉर्ट
S radix | Radix Sort | रेडिक्स सॉर्ट
S bucket | Bucket Sort | बकेट सॉर्ट
T properties | Sorting Properties | सॉर्टिंग के गुण
S stable_inplace | Stable and In-place Sorting | स्थिर और इन-प्लेस सॉर्टिंग
S comparison_table | Complexity Comparison Table | जटिलता तुलना तालिका
S lower_bound | Lower Bound for Comparison Sorting | तुलना सॉर्टिंग की निम्न सीमा

C divide_conquer | Divide and Conquer | विभाजन और विजय (डिवाइड एंड कॉन्कर) | -
T technique | The Technique | तकनीक
S steps | Divide, Conquer and Combine | विभाजन, विजय और संयोजन
T problems | Classic Problems | प्रमुख समस्याएँ
S max_min | Finding Maximum and Minimum | अधिकतम और न्यूनतम ज्ञात करना
S strassen | Strassen's Matrix Multiplication | स्ट्रासेन का मैट्रिक्स गुणन
S closest_pair | Closest Pair of Points (basic) | निकटतम बिंदु युग्म (मूल)
S power_karatsuba | Fast Exponentiation and Karatsuba Multiplication | तीव्र घातांकन और कराट्सुबा गुणन

C greedy | Greedy Algorithms | ग्रीडी एल्गोरिद्म | -
T technique | Greedy Technique | ग्रीडी तकनीक
S greedy_choice | Greedy Choice Property and Optimal Substructure | ग्रीडी चयन गुण और इष्टतम उपसंरचना
T problems | Greedy Problems | ग्रीडी समस्याएँ
S activity_selection | Activity Selection | गतिविधि चयन
S fractional_knapsack | Fractional Knapsack | भिन्नात्मक नैपसैक
S huffman | Huffman Coding | हफ़मैन कोडिंग
S job_sequencing | Job Sequencing with Deadlines | समय-सीमा सहित जॉब अनुक्रमण
S optimal_merge | Optimal Merge Pattern | इष्टतम मर्ज पैटर्न

C dynamic_programming | Dynamic Programming | डायनेमिक प्रोग्रामिंग | -
T technique | DP Technique | DP तकनीक
S overlapping | Overlapping Subproblems and Optimal Substructure | अतिव्यापी उपसमस्याएँ और इष्टतम उपसंरचना
S memo_tabulation | Memoization vs Tabulation | मेमोइज़ेशन बनाम टेबुलेशन
T problems | Classic DP Problems | प्रमुख DP समस्याएँ
S fibonacci | Fibonacci and Counting Problems | फ़िबोनाची और गणना समस्याएँ
S knapsack_01 | 0/1 Knapsack | 0/1 नैपसैक
S lcs | Longest Common Subsequence | सबसे लंबा उभयनिष्ठ उपअनुक्रम
S matrix_chain | Matrix Chain Multiplication | मैट्रिक्स श्रृंखला गुणन
S edit_distance | Edit Distance and LIS | एडिट दूरी और LIS
S coin_change | Coin Change and Subset Sum | सिक्का परिवर्तन और उपसमुच्चय योग
S obst | Optimal Binary Search Tree | इष्टतम बाइनरी सर्च ट्री

C graph_algorithms | Graph Algorithms | ग्राफ एल्गोरिद्म | -
T traversals | Graph Traversals | ग्राफ ट्रैवर्सल
S bfs | Breadth-first Search | ब्रेड्थ-फर्स्ट सर्च
S dfs | Depth-first Search and Edge Classification | डेप्थ-फर्स्ट सर्च और किनारा वर्गीकरण
S topological | Topological Sort | टोपोलॉजिकल सॉर्ट
S components | Connected and Strongly Connected Components | संबद्ध और दृढ़तापूर्वक संबद्ध घटक
T mst | Minimum Spanning Trees | न्यूनतम स्पैनिंग ट्री
S prim | Prim's Algorithm | प्रिम का एल्गोरिद्म
S kruskal | Kruskal's Algorithm | क्रुस्कल का एल्गोरिद्म
S mst_properties | MST Properties and Numericals | MST के गुण और संख्यात्मक प्रश्न
T shortest_paths | Shortest Paths | लघुतम पथ
S dijkstra | Dijkstra's Algorithm | डाइक्स्ट्रा का एल्गोरिद्म
S bellman_ford | Bellman-Ford Algorithm | बेलमैन-फोर्ड एल्गोरिद्म
S floyd_warshall | Floyd-Warshall Algorithm | फ़्लॉयड-वॉर्शल एल्गोरिद्म
T flows | Network Flow (basic) | नेटवर्क प्रवाह (मूल)
S max_flow | Maximum Flow (Ford-Fulkerson) | अधिकतम प्रवाह (फ़ोर्ड-फ़ुलकर्सन)

C backtracking | Backtracking and Branch and Bound | बैकट्रैकिंग और ब्रांच एंड बाउंड | -
T backtracking | Backtracking | बैकट्रैकिंग
S n_queens | N-Queens Problem | N-क्वीन्स समस्या
S subset_sum | Sum of Subsets | उपसमुच्चयों का योग
S graph_colouring | Graph Colouring and Hamiltonian Cycle | ग्राफ रंगाई और हैमिल्टोनियन चक्र
T branch_bound | Branch and Bound | ब्रांच एंड बाउंड
S bb_knapsack | 0/1 Knapsack by Branch and Bound | ब्रांच एंड बाउंड द्वारा 0/1 नैपसैक
S tsp | Travelling Salesman Problem | ट्रैवलिंग सेल्समैन समस्या

C string_algorithms | String Algorithms | स्ट्रिंग एल्गोरिद्म | -
T matching | String Matching | स्ट्रिंग मिलान
S naive | Naive String Matching | नेव स्ट्रिंग मिलान
S rabin_karp | Rabin-Karp Algorithm | रैबिन-कार्प एल्गोरिद्म
S kmp | Knuth-Morris-Pratt (KMP) Algorithm | नूथ-मॉरिस-प्रैट (KMP) एल्गोरिद्म

C complexity_classes | Complexity Classes | जटिलता वर्ग | -
T classes | P, NP and Beyond | P, NP और उससे आगे
S p_np | P and NP | P और NP
S np_complete_hard | NP-complete and NP-hard | NP-पूर्ण और NP-कठिन
S reductions | Reductions and Classic NP-complete Problems | रिडक्शन और प्रमुख NP-पूर्ण समस्याएँ
S approximation | Approximation Algorithms (basic) | सन्निकटन एल्गोरिद्म (मूल)
`;

// Old pk.* → new node. exact = same scope; partial = new node covers more.
const e = (to) => ({ to: [to], match: 'exact' });
const p = (...to) => ({ to, match: 'partial' });
export const IT_LEGACY = {
  // Operating Systems
  'pk.operating_systems': p('os'),
  'pk.operating_systems.processes': p('os.processes', 'os.threads', 'os.system_calls'),
  'pk.operating_systems.processes.system_calls': p('os.system_calls'),
  'pk.operating_systems.processes.process_states': p('os.processes.concept'),
  'pk.operating_systems.processes.threads': p('os.threads', 'os.processes.operations.context_switch'),
  'pk.operating_systems.processes.ipc': e('os.processes.ipc'),
  'pk.operating_systems.scheduling': e('os.cpu_scheduling'),
  'pk.operating_systems.scheduling.fcfs_sjf': p('os.cpu_scheduling.algorithms.fcfs', 'os.cpu_scheduling.algorithms.sjf_srtf'),
  'pk.operating_systems.scheduling.rr_priority': p('os.cpu_scheduling.algorithms.round_robin', 'os.cpu_scheduling.algorithms.priority'),
  'pk.operating_systems.scheduling.scheduling_metrics': e('os.cpu_scheduling.basics.criteria'),
  'pk.operating_systems.synchronisation': e('os.synchronization'),
  'pk.operating_systems.synchronisation.critical_section': e('os.synchronization.basics.critical_section'),
  'pk.operating_systems.synchronisation.semaphores': p('os.synchronization.tools'),
  'pk.operating_systems.synchronisation.classic_problems': e('os.synchronization.classic_problems'),
  'pk.operating_systems.deadlock': e('os.deadlocks'),
  'pk.operating_systems.deadlock.conditions': p('os.deadlocks.characterisation'),
  'pk.operating_systems.deadlock.bankers': e('os.deadlocks.handling.bankers'),
  'pk.operating_systems.deadlock.detection_recovery': p('os.deadlocks.handling.detection', 'os.deadlocks.handling.recovery'),
  'pk.operating_systems.memory_management': p('os.memory_management', 'os.virtual_memory', 'os.paging_segmentation'),
  'pk.operating_systems.memory_management.paging': p('os.paging_segmentation.paging'),
  'pk.operating_systems.memory_management.segmentation': p('os.paging_segmentation.segmentation'),
  'pk.operating_systems.memory_management.tlb': e('os.paging_segmentation.tlb'),
  'pk.operating_systems.memory_management.page_replacement': e('os.virtual_memory.page_replacement'),
  'pk.operating_systems.memory_management.thrashing': p('os.virtual_memory.frames_thrashing'),
  'pk.operating_systems.file_systems': p('os.file_systems', 'os.disk_scheduling'),
  'pk.operating_systems.file_systems.allocation': e('os.file_systems.implementation.allocation_methods'),
  'pk.operating_systems.file_systems.disk_scheduling': e('os.disk_scheduling.algorithms'),
  // DBMS
  'pk.dbms': p('db'),
  'pk.dbms.er_model': e('db.er_model'),
  'pk.dbms.er_model.entities': p('db.er_model.components'),
  'pk.dbms.er_model.cardinality': e('db.er_model.constraints'),
  'pk.dbms.er_model.er_to_relational': e('db.er_model.er_to_relational'),
  'pk.dbms.relational_model': p('db.relational_model', 'db.relational_algebra'),
  'pk.dbms.relational_model.keys': e('db.relational_model.keys'),
  'pk.dbms.relational_model.relational_algebra': p('db.relational_algebra'),
  'pk.dbms.relational_model.tuple_calculus': e('db.relational_algebra.calculus.tuple_calculus'),
  'pk.dbms.sql': e('db.sql'),
  'pk.dbms.sql.ddl_dml': p('db.sql.ddl', 'db.sql.dml'),
  'pk.dbms.sql.joins': e('db.sql.joins'),
  'pk.dbms.sql.aggregates': e('db.sql.aggregation'),
  'pk.dbms.sql.subqueries': p('db.sql.subqueries'),
  'pk.dbms.sql.views_constraints': p('db.sql.advanced', 'db.sql.ddl.constraints'),
  'pk.dbms.normalisation': p('db.normalization', 'db.relational_model.integrity'),
  'pk.dbms.normalisation.fd': p('db.normalization.dependencies'),
  'pk.dbms.normalisation.normal_forms': p('db.normalization.normal_forms'),
  'pk.dbms.normalisation.decomposition': p('db.normalization.decomposition'),
  'pk.dbms.indexing': e('db.indexing'),
  'pk.dbms.indexing.bplus_trees': p('db.indexing.tree_indexes'),
  'pk.dbms.indexing.index_types': p('db.indexing.indexes'),
  'pk.dbms.transactions': p('db.transactions', 'db.concurrency_control', 'db.recovery'),
  'pk.dbms.transactions.acid': e('db.transactions.basics.acid'),
  'pk.dbms.transactions.serialisability': p('db.transactions.schedules.conflict_serialisability', 'db.transactions.schedules.view_serialisability'),
  'pk.dbms.transactions.locking': p('db.concurrency_control.locking', 'db.concurrency_control.timestamp'),
  'pk.dbms.transactions.recovery': p('db.transactions.schedules.recoverability', 'db.recovery'),
  // Data Structures (C programming part of programming_ds → Programming Languages, batch 3a-2)
  'pk.programming_ds.linear_ds': p('ds.arrays_strings', 'ds.stacks', 'ds.queues', 'ds.linked_lists'),
  'pk.programming_ds.linear_ds.arrays': p('ds.arrays_strings.arrays'),
  'pk.programming_ds.linear_ds.stacks': p('ds.stacks'),
  'pk.programming_ds.linear_ds.queues': p('ds.queues.types'),
  'pk.programming_ds.linear_ds.linked_lists': p('ds.linked_lists'),
  'pk.programming_ds.trees': p('ds.trees', 'ds.search_trees', 'ds.heaps'),
  'pk.programming_ds.trees.binary_trees': p('ds.trees.binary_trees'),
  'pk.programming_ds.trees.bst': e('ds.search_trees.bst'),
  'pk.programming_ds.trees.avl': e('ds.search_trees.avl'),
  'pk.programming_ds.trees.heaps': e('ds.heaps.binary_heap'),
  'pk.programming_ds.graphs_ds': p('ds.graphs'),
  'pk.programming_ds.graphs_ds.representation': e('ds.graphs.representation'),
  'pk.programming_ds.hashing': e('ds.hashing'),
  'pk.programming_ds.hashing.hash_functions': e('ds.hashing.basics.hash_functions'),
  'pk.programming_ds.hashing.collisions': e('ds.hashing.collisions'),
  // Algorithms
  'pk.algorithms': p('al'),
  'pk.algorithms.analysis': e('al.analysis'),
  'pk.algorithms.analysis.asymptotic': e('al.analysis.asymptotic'),
  'pk.algorithms.analysis.worst_average': e('al.analysis.cases.worst_average_best'),
  'pk.algorithms.analysis.recurrences': p('al.analysis.recurrences'),
  'pk.algorithms.searching_sorting': p('al.searching', 'al.sorting'),
  'pk.algorithms.searching_sorting.binary_search': p('al.searching.searching'),
  'pk.algorithms.searching_sorting.comparison_sorts': e('al.sorting.simple_sorts'),
  'pk.algorithms.searching_sorting.merge_quick_heap': p('al.sorting.efficient_sorts'),
  'pk.algorithms.searching_sorting.linear_sorts': p('al.sorting.linear_sorts'),
  'pk.algorithms.design_techniques': p('al.greedy', 'al.dynamic_programming', 'al.divide_conquer'),
  'pk.algorithms.design_techniques.greedy': p('al.greedy.problems'),
  'pk.algorithms.design_techniques.dynamic_programming': p('al.dynamic_programming.problems'),
  'pk.algorithms.design_techniques.divide_conquer': p('al.divide_conquer'),
  'pk.algorithms.graph_algorithms': e('al.graph_algorithms'),
  'pk.algorithms.graph_algorithms.traversals': p('al.graph_algorithms.traversals.bfs', 'al.graph_algorithms.traversals.dfs'),
  'pk.algorithms.graph_algorithms.mst': e('al.graph_algorithms.mst'),
  'pk.algorithms.graph_algorithms.shortest_paths': e('al.graph_algorithms.shortest_paths'),
  'pk.algorithms.graph_algorithms.topological': p('al.graph_algorithms.traversals.topological', 'al.graph_algorithms.traversals.components'),
};
/** Old nodes deliberately left for a later batch (C programming → Programming Languages, 3a-2). */
/**
 * Data Structures (ds) is superseded by pk.programming_ds (2026-12-11): old ds
 * node → its place in pk, so notes and progress made on ds ids link up.
 * Kept apart from IT_LEGACY (whose keys are old pk nodes).
 */
const pds = (...ids) => ids.map((id) => `pk.programming_ds.${id}`);
const pe = (id) => ({ to: pds(id), match: 'exact' });
const pp = (...ids) => ({ to: pds(...ids), match: 'partial' });
export const DS_LEGACY = {
  'ds.introduction': pp('ds_fundamentals', 'complexity'),
  'ds.introduction.basics': pp('ds_fundamentals'),
  'ds.introduction.complexity': pp('complexity'),
  'ds.arrays_strings': pp('arrays_strings'),
  'ds.arrays_strings.arrays': pp('arrays_strings.one_d', 'arrays_strings.two_d', 'arrays_strings.multi_d'),
  'ds.arrays_strings.special_matrices': pp('arrays_strings.matrix_operations'),
  'ds.arrays_strings.strings': pp('arrays_strings.string_basics', 'arrays_strings.string_operations'),
  'ds.linked_lists': pe('linked_lists'),
  'ds.linked_lists.singly': pe('linked_lists.singly'),
  'ds.linked_lists.doubly_circular': pp('linked_lists.doubly', 'linked_lists.circular', 'linked_lists.circular_doubly'),
  'ds.linked_lists.applications': pe('linked_lists.applications'),
  'ds.stacks': pe('stacks'),
  'ds.stacks.basics': pp('stacks.stack_basics', 'stacks.operations', 'stacks.array_impl', 'stacks.list_impl'),
  'ds.stacks.applications': pp('stacks.notations', 'stacks.conversion', 'stacks.evaluation', 'stacks.call_stack'),
  'ds.queues': pe('queues'),
  'ds.queues.basics': pp('queues.queue_basics', 'queues.enqueue_dequeue', 'queues.implementation'),
  'ds.queues.types': pp('queues.linear_queue', 'queues.circular_queue', 'queues.priority_queue', 'queues.deque'),
  'ds.queues.applications': pe('queues.applications'),
  'ds.trees': pp('trees'),
  'ds.trees.basics': pe('trees.terminology'),
  'ds.trees.binary_trees': pp('trees.binary_trees', 'trees.full_complete_perfect', 'trees.dfs_traversals', 'trees.level_order'),
  'ds.trees.counting': pp('trees.binary_trees'),
  'ds.search_trees': pp('trees.bst', 'trees.bst_operations', 'advanced_trees'),
  'ds.search_trees.bst': pp('trees.bst', 'trees.bst_operations'),
  'ds.search_trees.avl': pp('advanced_trees.avl', 'advanced_trees.rotations'),
  'ds.search_trees.other_balanced': pp('advanced_trees.red_black', 'advanced_trees.b_trees'),
  'ds.heaps': pp('advanced_trees.heap', 'advanced_trees.min_max_heap', 'advanced_trees.heap_operations', 'advanced_trees.heapify', 'advanced_trees.heap_priority_queue'),
  'ds.heaps.binary_heap': pp('advanced_trees.heap', 'advanced_trees.min_max_heap', 'advanced_trees.heap_operations', 'advanced_trees.heapify'),
  'ds.heaps.heap_applications': pp('advanced_trees.heap_priority_queue', 'sorting.heap_sort'),
  'ds.graphs': pp('graphs_ds'),
  'ds.graphs.basics': pp('graphs_ds.terminology', 'graphs_ds.directed_undirected', 'graphs_ds.weighted'),
  'ds.graphs.representation': pp('graphs_ds.adjacency_matrix', 'graphs_ds.adjacency_list'),
  'ds.graphs.traversal_basics': pp('graphs_ds.traversal', 'graphs_ds.bfs'),
  'ds.hashing': pe('hashing_techniques'),
  'ds.hashing.basics': pp('hashing_techniques.load_factor', 'hashing_techniques.hash_function_methods'),
  'ds.hashing.collisions': pp('hashing_techniques.separate_chaining', 'hashing_techniques.linear_probing', 'hashing_techniques.quadratic_double', 'hashing_techniques.probe_numericals'),
  'ds.hashing.advanced': pp('hashing_techniques.rehashing', 'hashing_techniques.hashing_applications'),
  'ds.advanced': pp('advanced_trees.trie'),
};

export const IT_DEFERRED = ['pk.programming_ds', 'pk.programming_ds.c_programming'];
/** pk chapters superseded once batch 1 ships (programming_ds waits for 3a-2). */
// Empty since 2026-12-09: pk.algorithms, pk.operating_systems and pk.dbms are full
// subjects again, and the dedicated `al` / `os` / `db` subjects are superseded by them
// instead (see bankExams.js).
export const IT_SUPERSEDES = {};

const chaptersOf = (text) => [...text.matchAll(/^C ([a-z0-9_]+) \|/gm)].map((m) => m[1]);
/** The dedicated IT subjects: subject id, prefix, tree text, chapter slugs. */
export const IT_SUBJECTS = [
  { id: 'operating_systems', name: 'Operating Systems', prefix: 'os', text: OPERATING_SYSTEMS },
  { id: 'dbms', name: 'DBMS', prefix: 'db', text: DBMS },
  { id: 'data_structures', name: 'Data Structures', prefix: 'ds', text: DATA_STRUCTURES },
  { id: 'algorithms', name: 'Algorithms', prefix: 'al', text: ALGORITHMS },
].map((s) => ({ ...s, chapters: chaptersOf(s.text) }));
