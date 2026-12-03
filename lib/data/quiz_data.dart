import '../models/quiz_model.dart';

class QuizRepository {
  static final List<String> topics = [
    'All Topics',
    'Systems & C',
    'Data Structures',
    'OOP & DBMS',
    'OS & Networks',
    'System Design',
  ];

  static final List<QuizQuestion> allQuestions = [
    QuizQuestion(
      id: 'q1',
      question: 'Which memory segment in a C process is dynamically allocated via malloc() and released via free()?',
      options: ['Stack Segment', 'Heap Segment', 'BSS Segment', 'Text Segment'],
      correctOptionIndex: 1,
      explanation: 'The Heap is reserved for runtime dynamic allocations managed manually with malloc/calloc/realloc and free().',
      branch: 'CSE',
      topic: 'Systems & C',
    ),
    QuizQuestion(
      id: 'q2',
      question: 'What happens if you dereference a pointer after calling free(ptr) without setting ptr = NULL?',
      options: [
        'Guaranteed compile-time error',
        'Automatic garbage collection',
        'Undefined behavior via dangling pointer',
        'Stack overflow exception',
      ],
      correctOptionIndex: 2,
      explanation: 'Accessing freed memory is Undefined Behavior (dangling pointer) and a common source of crashes and security vulnerabilities.',
      branch: 'CSE',
      topic: 'Systems & C',
    ),
    QuizQuestion(
      id: 'q3',
      question: 'What is the average-case time complexity of lookup in a Hash Table with uniform hashing?',
      options: ['O(N)', 'O(log N)', 'O(1)', 'O(N log N)'],
      correctOptionIndex: 2,
      explanation: 'Hash tables provide O(1) expected constant-time lookup, insertion, and deletion.',
      branch: 'CSE',
      topic: 'Data Structures',
    ),
    QuizQuestion(
      id: 'q4',
      question: 'Which algorithm pattern finds two elements summing to target in a sorted array using O(1) extra space?',
      options: ['Two Pointers', 'Breadth-First Search', 'Merge Sort', 'Backtracking'],
      correctOptionIndex: 0,
      explanation: 'Two pointers starting at index 0 and n-1 converge in O(N) time and O(1) auxiliary space.',
      branch: 'CSE',
      topic: 'Data Structures',
    ),
    QuizQuestion(
      id: 'q5',
      question: 'Which ACID property ensures committed transactions remain permanent even after a sudden power failure?',
      options: ['Atomicity', 'Consistency', 'Isolation', 'Durability'],
      correctOptionIndex: 3,
      explanation: 'Durability guarantees that once a transaction commits (typically flushed to a Write-Ahead Log), it persists across crashes.',
      branch: 'CSE',
      topic: 'OOP & DBMS',
    ),
    QuizQuestion(
      id: 'q6',
      question: 'In Object-Oriented Programming, which principle enables replacing a subclass behavior seamlessly behind a common interface?',
      options: ['Polymorphism', 'Encapsulation', 'Composition', 'Serialization'],
      correctOptionIndex: 0,
      explanation: 'Polymorphism allows callers to interact with a base/interface type while executing overridden subclass implementations.',
      branch: 'CSE',
      topic: 'OOP & DBMS',
    ),
    QuizQuestion(
      id: 'q7',
      question: 'Which sequence accurately completes a TCP 3-way connection handshake?',
      options: [
        'ACK → SYN → FIN',
        'SYN → SYN-ACK → ACK',
        'GET → OK → CLOSE',
        'SYN → ACK → RST',
      ],
      correctOptionIndex: 1,
      explanation: 'TCP establishes reliable full-duplex connections via Client SYN, Server SYN-ACK, and Client ACK.',
      branch: 'CSE',
      topic: 'OS & Networks',
    ),
    QuizQuestion(
      id: 'q8',
      question: 'Why do threads within the same process share memory faster than separate processes?',
      options: [
        'Threads share the same virtual address space (Heap & Code)',
        'Threads bypass the CPU scheduler completely',
        'Threads store everything in CPU registers only',
        'Processes cannot run on multi-core CPUs',
      ],
      correctOptionIndex: 0,
      explanation: 'Threads inside a process share heap and global memory directly, avoiding expensive IPC and TLB flushes.',
      branch: 'CSE',
      topic: 'OS & Networks',
    ),
    QuizQuestion(
      id: 'q9',
      question: 'Which load distribution strategy minimizes key remapping when cache servers are added or removed?',
      options: [
        'Modulo N hashing (key % N)',
        'Random node assignment',
        'Consistent Hashing on a hash ring',
        'Single master queue',
      ],
      correctOptionIndex: 2,
      explanation: 'Consistent hashing only moves ~K/N keys on average when a node joins or leaves a distributed cluster.',
      branch: 'CSE',
      topic: 'System Design',
    ),
    QuizQuestion(
      id: 'q10',
      question: 'Which rate-limiting algorithm allows controlled bursts up to a bucket capacity while refilling at a steady rate?',
      options: ['Token Bucket', 'Bubble Sort', 'Round Robin DNS', 'Two-Phase Commit'],
      correctOptionIndex: 0,
      explanation: 'Token Bucket accumulates tokens at a fixed refill rate up to a max burst capacity, ideal for API gateways.',
      branch: 'CSE',
      topic: 'System Design',
    ),
  ];

  static List<QuizQuestion> byTopic(String topic) {
    if (topic == 'All Topics') return allQuestions;
    return allQuestions.where((q) => q.topic == topic).toList();
  }
}
