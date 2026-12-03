class CurriculumModule {
  final String slug;
  final int year;
  final String trackTitle;
  final String title;
  final String desc;
  final int lessonsCount;
  final String duration;
  final String language;
  final String markdownContent;
  final String codeSnippet;

  const CurriculumModule({
    required this.slug,
    required this.year,
    required this.trackTitle,
    required this.title,
    required this.desc,
    required this.lessonsCount,
    required this.duration,
    required this.language,
    required this.markdownContent,
    required this.codeSnippet,
  });
}

class CurriculumData {
  static const List<CurriculumModule> allModules = [
    // ── YEAR 1: FRESHMAN ───────────────────────────────────────────────────────
    CurriculumModule(
      slug: 'programming-fundamentals',
      year: 1,
      trackTitle: 'C Programming & Systems Foundations',
      title: 'C Language Architecture & Syntax',
      desc: 'Compilers, preprocessing, memory layout, and the Input-Process-Output model.',
      lessonsCount: 4,
      duration: '45m',
      language: 'c',
      codeSnippet: '''#include <stdio.h>

int main() {
    int credits = 24;
    float cgpa = 9.15f;
    printf("CampusGrow Year 1 Systems Check\\n");
    printf("Credits: %d | Target CGPA: %.2f\\n", credits, cgpa);
    return 0;
}''',
      markdownContent: '''
# C Language Architecture & Syntax

Every computer program follows the **Input → Process → Output** pipeline, translated by a compiler (`gcc` or `clang`) into native CPU machine code.

### 1. Anatomy of a C Program
* `#include <stdio.h>` pulls in standard I/O declarations during preprocessing.
* `int main()` is the OS entry point; returning `0` signals clean termination.
* Statements terminate with `;` and blocks live inside `{ ... }`.

### 2. Why C Matters First
Understanding stack frames, format specifiers (`%d`, `%f`, `%p`), and compilation errors early gives you superpowers in **C++, Rust, Java, and Systems Design**.
''',
    ),
    CurriculumModule(
      slug: 'variables-data-types',
      year: 1,
      trackTitle: 'C Programming & Systems Foundations',
      title: 'Variables, Constants & Memory Types',
      desc: 'Primitives, byte sizes, signed/unsigned bounds, and type casting rules.',
      lessonsCount: 5,
      duration: '50m',
      language: 'c',
      codeSnippet: '''#include <stdio.h>

int main() {
    int count = 42;
    double precision = 3.14159265;
    char grade = 'A';
    printf("sizeof(int)=%zu, sizeof(double)=%zu, sizeof(char)=%zu\\n",
           sizeof(count), sizeof(precision), sizeof(grade));
    return 0;
}''',
      markdownContent: '''
# Variables, Constants & Memory Types

Think of every variable as a **labeled storage box in RAM** with a fixed byte width:

| Type | Typical Size | Format | Use Case |
| :--- | :--- | :--- | :--- |
| `char` | 1 byte | `%c` | ASCII characters / raw bytes |
| `int` | 4 bytes | `%d` | Whole counters & indices |
| `double` | 8 bytes | `%lf` | High-precision scientific math |

### Overflow Warning
A signed 32-bit `int` maxes out at `2,147,483,647`. Always use `long long` (`%lld`) in competitive programming and placement tests when multiplying numbers up to `10^9`.
''',
    ),
    CurriculumModule(
      slug: 'pointers-mini-project',
      year: 1,
      trackTitle: 'C Programming & Systems Foundations',
      title: 'Pointers & Dynamic Memory Architecture',
      desc: 'Stack vs Heap, malloc/calloc/free, pointer arithmetic, and leak prevention.',
      lessonsCount: 7,
      duration: '75m',
      language: 'c',
      codeSnippet: '''#include <stdio.h>
#include <stdlib.h>

int main() {
    int n = 5;
    int *buffer = (int*)malloc(n * sizeof(int));
    if (!buffer) return 1;

    for (int i = 0; i < n; i++) {
        *(buffer + i) = (i + 1) * 10;
        printf("addr=%p val=%d\\n", (void*)(buffer + i), buffer[i]);
    }
    free(buffer);
    buffer = NULL;
    return 0;
}''',
      markdownContent: '''
# Pointers & Dynamic Memory Architecture

Understanding memory addresses separates coders from real systems engineers.

### 1. Virtual Address Segments
* **Text:** Read-only compiled machine instructions.
* **Stack:** Fast, automatic LIFO frames for local variables.
* **Heap:** Dynamic runtime memory controlled via `malloc()`, `realloc()`, and `free()`.

### 2. Three Golden Pointer Rules
1. Always check `ptr != NULL` after `malloc()`.
2. Pair every `malloc()` with exactly one `free()`.
3. Set `ptr = NULL;` after freeing to eliminate **dangling pointers**.
''',
    ),
    CurriculumModule(
      slug: 'py-basics-logic',
      year: 1,
      trackTitle: 'Python & Computational Thinking',
      title: 'Python Basics, Lists & Dictionaries',
      desc: 'Readable syntax, O(1) hash maps, list comprehensions, and rapid prototyping.',
      lessonsCount: 6,
      duration: '55m',
      language: 'python',
      codeSnippet: '''# Fast frequency counting with Python dictionaries
logs = ["auth", "ide", "auth", "quiz", "ide", "auth"]
counts = {}
for item in logs:
    counts[item] = counts.get(item, 0) + 1

top = sorted(counts.items(), key=lambda x: x[1], reverse=True)
print("Feature usage:", top)
''',
      markdownContent: '''
# Python Basics, Lists & Dictionaries

Python lets you turn algorithmic ideas into clean, readable scripts in seconds.

### Key Patterns for Placements
* **Lists** (`list`): Dynamic arrays with `O(1)` amortized `.append()`.
* **Dictionaries** (`dict`): Hash tables with `O(1)` average key lookup.
* **Sets** (`set`): Fast deduplication and membership checks (`if x in seen:`).
''',
    ),
    CurriculumModule(
      slug: 'git-github-foundations',
      year: 1,
      trackTitle: 'Engineering Essentials & Developer Tools',
      title: 'Git, GitHub & Terminal CLI Mastery',
      desc: '3-tree Git model, branching, merge conflicts, pipes, and clean PR workflows.',
      lessonsCount: 7,
      duration: '60m',
      language: 'javascript',
      codeSnippet: '''// Simulated Git Commit Graph Inspector
const commits = [
  { hash: "a1f9c2", branch: "main", msg: "init: project setup" },
  { hash: "b4d8e1", branch: "feat/auth", msg: "feat: add oauth callback" },
  { hash: "c9e0a3", branch: "main", msg: "merge: feat/auth into main" }
];
commits.forEach(c => console.log(`[\${c.hash}] (\${c.branch}) \${c.msg}`));
''',
      markdownContent: '''
# Git, GitHub & Terminal CLI Mastery

Every engineering team collaborates through **Git** and **Pull Requests**.

### The 3-Tree Architecture
1. **Working Directory:** Your edited files on disk.
2. **Staging Area (`git add`):** Snapshot prepared for the next commit.
3. **Repository (`git commit`):** Permanent immutable history.

```bash
git checkout -b feat/mobile-ui
git status
git add .
git commit -m "feat: implement responsive quiz screen"
git push -u origin feat/mobile-ui
```
''',
    ),

    // ── YEAR 2: SOPHOMORE ──────────────────────────────────────────────────────
    CurriculumModule(
      slug: 'dsa-arrays-complexity',
      year: 2,
      trackTitle: 'Data Structures & Algorithms',
      title: 'Big-O Analysis, Arrays & Two Pointers',
      desc: 'Time/space asymptotics, sliding windows, prefix sums, and in-place mutations.',
      lessonsCount: 8,
      duration: '80m',
      language: 'python',
      codeSnippet: '''# Classic Two-Sum on Sorted Array in O(N) time, O(1) space
def two_sum_sorted(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        s = nums[left] + nums[right]
        if s == target:
            return [left + 1, right + 1]
        elif s < target:
            left += 1
        else:
            right -= 1
    return []

print("Indices (1-based):", two_sum_sorted([2, 7, 11, 15], 9))
''',
      markdownContent: '''
# Big-O Analysis, Arrays & Two Pointers

Online Coding Assessments (OAs) expect **`O(N)` or `O(N log N)`** solutions for `N <= 10^5`.

### Why Two Pointers Works
When an array is sorted (or you optimize a contiguous subarray):
* Moving `left++` strictly increases the sum.
* Moving `right--` strictly decreases the sum.
* Each pointer crosses the array at most once → **`O(N)` time, `O(1)` extra space**.
''',
    ),
    CurriculumModule(
      slug: 'oop-classes-objects',
      year: 2,
      trackTitle: 'Object-Oriented Programming (OOP)',
      title: 'OOP Pillars, SOLID & Design Patterns',
      desc: 'Encapsulation, runtime polymorphism, interfaces, and Strategy/Factory patterns.',
      lessonsCount: 6,
      duration: '65m',
      language: 'javascript',
      codeSnippet: '''class PaymentProcessor {
  pay(amount) { throw new Error("Implement pay()"); }
}
class UpiProcessor extends PaymentProcessor {
  pay(amount) { return `Paid INR \${amount} via instant UPI`; }
}
class CardProcessor extends PaymentProcessor {
  pay(amount) { return `Paid INR \${amount} via Visa/Mastercard`; }
}

const gateways = [new UpiProcessor(), new CardProcessor()];
gateways.forEach(g => console.log(g.pay(499)));
''',
      markdownContent: '''
# OOP Pillars, SOLID & Design Patterns

Clean object-oriented design keeps large codebases modular and testable.

### The 4 Pillars
* **Encapsulation:** Hide internal mutable state behind safe public methods.
* **Abstraction:** Expose clean contracts/interfaces without leaking implementation details.
* **Inheritance:** Share common behavior carefully (prefer composition when possible).
* **Polymorphism:** Swap concrete implementations (e.g., `UpiProcessor` vs `CardProcessor`) without changing callers.
''',
    ),
    CurriculumModule(
      slug: 'dbms-sql-foundations',
      year: 2,
      trackTitle: 'Database Management Systems & SQL',
      title: 'SQL Queries, JOINs, Indexing & ACID',
      desc: 'Relational normalization (3NF), B-Tree indexes, transactions, and isolation levels.',
      lessonsCount: 6,
      duration: '60m',
      language: 'python',
      codeSnippet: '''# Simulated SQL JOIN & Index Lookup comparison
users = {1: "Aarav", 2: "Diya", 3: "Kabir"}
enrollments = [(1, "Systems C"), (1, "DSA"), (2, "System Design")]

for uid, course in enrollments:
    print(f"Student: {users.get(uid)} -> Course: {course}")
''',
      markdownContent: '''
# SQL Queries, JOINs, Indexing & ACID

Relational databases power PostgreSQL, Supabase, MySQL, and financial ledgers.

### ACID Guarantees
* **Atomicity:** All operations in a transaction succeed or all roll back.
* **Consistency:** Constraints & foreign keys remain valid.
* **Isolation:** Concurrent transactions don't corrupt each other (`READ COMMITTED`, `SERIALIZABLE`).
* **Durability:** Committed writes survive crashes via Write-Ahead Logging (WAL).
''',
    ),
    CurriculumModule(
      slug: 'os-processes-threads',
      year: 2,
      trackTitle: 'Operating Systems & Computer Networks',
      title: 'OS Concurrency, Paging & TCP/IP',
      desc: 'Processes vs threads, deadlocks, virtual memory, DNS, and HTTP/TLS handshakes.',
      lessonsCount: 7,
      duration: '70m',
      language: 'c',
      codeSnippet: '''#include <stdio.h>

int main() {
    printf("TCP 3-Way Handshake:\\n");
    printf("1. Client --[SYN]--> Server\\n");
    printf("2. Server --[SYN-ACK]--> Client\\n");
    printf("3. Client --[ACK]--> Server (Connection Established)\\n");
    return 0;
}''',
      markdownContent: '''
# OS Concurrency, Paging & TCP/IP

Core systems interviews always ask: **What happens when you type a URL or spawn a thread?**

### Process vs Thread
* **Process:** Isolated virtual address space, heavy context switch.
* **Thread:** Shares heap & code with sibling threads in the same process; lightweight context switch, needs mutexes/locks to avoid race conditions.
''',
    ),

    // ── YEAR 3: JUNIOR ─────────────────────────────────────────────────────────
    CurriculumModule(
      slug: 'web-react-nextjs',
      year: 3,
      trackTitle: 'Full-Stack Web & Mobile Engineering',
      title: 'Modern APIs, Auth & State Architecture',
      desc: 'RESTful JSON APIs, JWT/OAuth flows, optimistic updates, and Supabase RLS.',
      lessonsCount: 7,
      duration: '75m',
      language: 'javascript',
      codeSnippet: '''// Simulated REST API Response & JWT Validation Flow
function handleRequest(token) {
  if (!token) return { status: 401, error: "Unauthorized" };
  return {
    status: 200,
    data: { role: "student", tier: "pro", synced: true }
  };
}
console.log(handleRequest("jwt_valid_token"));
''',
      markdownContent: '''
# Modern APIs, Auth & State Architecture

Production client apps (Flutter mobile or React web) talk to stateless backend services over HTTPS.

### Key Architectural Habits
* Enforce **Row-Level Security (RLS)** in Postgres/Supabase so users can only read/modify their own rows.
* Separate local optimistic UI state from authoritative server responses.
''',
    ),
    CurriculumModule(
      slug: 'aiml-python-numpy',
      year: 3,
      trackTitle: 'AI & Machine Learning Specialization',
      title: 'Linear Algebra, Gradient Descent & Neural Nets',
      desc: 'Vectorized matrix ops, loss functions, backpropagation, and LLM API integration.',
      lessonsCount: 6,
      duration: '70m',
      language: 'python',
      codeSnippet: '''# 1-Neuron Gradient Descent step from scratch
x, y_true = 2.0, 10.0
w, lr = 1.5, 0.1

for epoch in range(1, 6):
    y_pred = w * x
    loss = (y_pred - y_true) ** 2
    grad = 2 * (y_pred - y_true) * x
    w -= lr * grad
    print(f"Epoch {epoch}: w={w:.3f}, pred={y_pred:.2f}, loss={loss:.3f}")
''',
      markdownContent: '''
# Linear Algebra, Gradient Descent & Neural Nets

Every deep learning model optimizes a differentiable loss function step-by-step:

```text
w_new = w_old - learning_rate * (dLoss / dw)
```

### Practical AI Engineering
Modern AI apps combine **vector embeddings**, **RAG retrieval**, and **structured LLM tool calls** with strict latency budgets.
''',
    ),
    CurriculumModule(
      slug: 'cloud-docker-containers',
      year: 3,
      trackTitle: 'Cloud Computing & DevOps',
      title: 'Docker Containers & CI/CD Pipelines',
      desc: 'Multi-stage Dockerfiles, container networking, GitHub Actions, and zero-downtime deploys.',
      lessonsCount: 5,
      duration: '55m',
      language: 'javascript',
      codeSnippet: '''// CI/CD Pipeline Stage Simulator
const stages = ["Install Deps", "Run Static Analyzer", "Unit Tests", "Build APK/Docker", "Deploy"];
stages.forEach((s, i) => console.log(`[Stage \${i + 1}/\${stages.length}] \${s}: PASSED`));
''',
      markdownContent: '''
# Docker Containers & CI/CD Pipelines

Containers package your runtime, OS libraries, and compiled app into a single reproducible artifact.

### Automated CI/CD Checklist
1. Lint & static analysis (`flutter analyze`, `eslint`).
2. Automated test suite.
3. Build release artifact (`.apk` / `.aab` or Docker image).
''',
    ),

    // ── YEAR 4: SENIOR ─────────────────────────────────────────────────────────
    CurriculumModule(
      slug: 'placement-two-pointers-sliding-window',
      year: 4,
      trackTitle: 'Campus Placement Sprints & Tech OA',
      title: 'High-Yield Coding Patterns (FAANG OA)',
      desc: 'Sliding window, monotonic stacks, binary search on answer, and DP state transitions.',
      lessonsCount: 8,
      duration: '90m',
      language: 'python',
      codeSnippet: '''# Longest Substring Without Repeating Characters - O(N) Sliding Window
def length_of_longest_substring(s: str) -> int:
    last_seen = {}
    left = best = 0
    for right, ch in enumerate(s):
        if ch in last_seen and last_seen[ch] >= left:
            left = last_seen[ch] + 1
        last_seen[ch] = right
        best = max(best, right - left + 1)
    return best

print("Max unique window for 'abcabcbb':", length_of_longest_substring("abcabcbb"))
''',
      markdownContent: '''
# High-Yield Coding Patterns (FAANG OA)

Stop memorizing 500 random problems — master the **12 core patterns** that solve 90% of Online Assessments:

1. **Sliding Window:** Subarrays/substrings with monotonic constraints.
2. **Binary Search on Answer:** Minimize max / maximize min problems.
3. **Monotonic Stack:** Next greater element, histogram area.
4. **Top-Down / Bottom-Up DP:** Define state + recurrence + base case clearly.
''',
    ),
    CurriculumModule(
      slug: 'system-design-scalability',
      year: 4,
      trackTitle: 'High-Level System Design & Architecture',
      title: 'Distributed Rate Limiter, Caching & Sharding',
      desc: 'Consistent hashing, Redis cache stampede protection, Kafka queues & CAP theorem.',
      lessonsCount: 7,
      duration: '85m',
      language: 'python',
      codeSnippet: '''# Token Bucket Rate Limiter simulation
import time

class TokenBucket:
    def __init__(self, capacity, refill_per_sec):
        self.capacity = capacity
        self.tokens = capacity
        self.refill = refill_per_sec
        self.last = time.time()

    def allow(self):
        now = time.time()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.refill)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False

limiter = TokenBucket(3, 1)
print([limiter.allow() for _ in range(5)])
''',
      markdownContent: '''
# Distributed Rate Limiter, Caching & Sharding

Senior placement and SDE interviews evaluate how you scale from **1,000 to 10,000,000 users**.

### Key Building Blocks
* **Load Balancing + Stateless App Tier:** Horizontal auto-scaling behind L7 proxies.
* **Read Replicas + Redis Cache-Aside:** Keep p99 read latency under 10ms.
* **Consistent Hashing:** Minimize key movement when shard nodes scale up or fail.
''',
    ),
    CurriculumModule(
      slug: 'production-capstone-resume',
      year: 4,
      trackTitle: 'Production Capstone & Portfolio Sprint',
      title: 'Quantified Engineering Resume & Open Source',
      desc: 'Writing Google XYZ impact bullets, architectural diagrams, and Play Store / Cloud launches.',
      lessonsCount: 5,
      duration: '50m',
      language: 'javascript',
      codeSnippet: '''// Resume Bullet Impact Validator
const bullet = "Built multi-threaded cache in C reducing p99 API latency by 42% at 12k RPS";
const hasMetric = /\\d+%?|ms|RPS|QPS/i.test(bullet);
console.log("Strong ATS Impact Bullet:", hasMetric, "->", bullet);
''',
      markdownContent: '''
# Quantified Engineering Resume & Open Source

Recruiters spend **6–8 seconds** scanning a resume. Use the **Google XYZ Formula**:

> *Accomplished **[X]** as measured by **[Y]**, by doing **[Z]**.*

* ❌ *"Worked on a mobile app in Flutter."*
* ✅ *"Engineered a cross-platform Flutter app with Supabase RLS & offline caching, cutting cold-start latency by 38%."*
''',
    ),
  ];

  static List<CurriculumModule> byYear(int year) {
    return allModules.where((m) => m.year == year).toList();
  }

  static CurriculumModule? bySlug(String slug) {
    for (final m in allModules) {
      if (m.slug == slug) return m;
    }
    return null;
  }
}
