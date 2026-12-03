// Domain-Specific Technical Question Bank & Augmentation Engine
// Ensures every lesson across CampusGrow delivers 10–15 meaningful, domain-accurate
// questions (Output Prediction, Code Tracing, Debugging, Concept Check, Scenario Reasoning)
// with plausible technical distractors and zero artificial difficulty labels.

export type QuestionFormatType =
  | "Concept Understanding"
  | "Output Prediction"
  | "Code Tracing"
  | "Debugging"
  | "Practical Application"
  | "Scenario Reasoning";

export interface NormalizedQuizQuestion {
  id: number;
  questionType: QuestionFormatType;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

type DomainKey =
  | "c-systems"
  | "python"
  | "dsa"
  | "oop"
  | "dbms-sql"
  | "os-networks"
  | "web-fullstack"
  | "aiml"
  | "cloud-git"
  | "system-design";

const DOMAIN_QUESTION_BANK: Record<DomainKey, Omit<NormalizedQuizQuestion, "id">[]> = {
  "c-systems": [
    {
      questionType: "Output Prediction",
      question:
        "What does this C snippet print?\n```c\nint a = 5, b = 2;\nprintf(\"%.1f\", (float)(a / b));\n```",
      options: ["2.0", "2.5", "2", "Compilation error"],
      correctAnswer: "2.0",
      explanation:
        "`a / b` performs integer division first (`5 / 2 == 2`), and only afterwards is `2` cast to `(float)2` -> `2.0`. To preserve `.5`, cast before dividing: `(float)a / b`.",
    },
    {
      questionType: "Code Tracing",
      question:
        "Trace the pointer updates:\n```c\nint x = 10, y = 20;\nint *p = &x;\n*p += 5;\np = &y;\n*p = x;\n``` What are `x` and `y` afterward?",
      options: [
        "x = 15, y = 15",
        "x = 10, y = 15",
        "x = 15, y = 20",
        "x = 20, y = 20",
      ],
      correctAnswer: "x = 15, y = 15",
      explanation:
        "`*p += 5` mutates `x` to 15. Reassigning `p = &y` points `p` to `y`, so `*p = x` copies 15 into `y`.",
    },
    {
      questionType: "Debugging",
      question:
        "Why does returning the address of a local stack array (`int arr[5]; return arr;`) cause bugs in C?",
      options: [
        "The local array's stack frame is popped on return, leaving a dangling pointer",
        "Arrays in C cannot contain integers",
        "Stack variables are automatically moved to the heap on return",
        "The linker strips all local symbols",
      ],
      correctAnswer:
        "The local array's stack frame is popped on return, leaving a dangling pointer",
      explanation:
        "Stack frames are reclaimed as soon as a function returns. Returning a pointer to stack memory yields a dangling pointer; allocate with `malloc` or pass a caller buffer instead.",
    },
    {
      questionType: "Concept Understanding",
      question: "What is the key difference between `malloc(n * sizeof(int))` and `calloc(n, sizeof(int))`?",
      options: [
        "`calloc` zero-initializes the allocated bytes whereas `malloc` leaves indeterminate values",
        "`malloc` allocates on the stack whereas `calloc` allocates on the heap",
        "`calloc` does not require `free()` after use",
        "`malloc` can resize existing blocks in-place",
      ],
      correctAnswer:
        "`calloc` zero-initializes the allocated bytes whereas `malloc` leaves indeterminate values",
      explanation:
        "`calloc` zeroes out every byte in the allocated region, whereas `malloc` returns uninitialized memory containing whatever bytes were previously there.",
    },
    {
      questionType: "Output Prediction",
      question:
        "What is the output of:\n```c\nchar str[] = \"Grow\";\nprintf(\"%zu %zu\", sizeof(str), strlen(str));\n```",
      options: ["5 4", "4 4", "4 5", "8 4"],
      correctAnswer: "5 4",
      explanation:
        "A C string literal includes the hidden null terminator `\\0`. `sizeof(str)` counts 5 bytes (`G r o w \\0`), while `strlen(str)` counts the 4 characters before `\\0`.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "You inspect a C service whose memory usage climbs steadily over hours until the OS OOM killer terminates it. Running with AddressSanitizer/Valgrind reports 'definitely lost bytes'. What is the cause?",
      options: [
        "Heap blocks allocated via `malloc`/`calloc` are never passed to `free()` along an execution path",
        "Too many `const` variables were declared inside `main()`",
        "Header guards `#ifndef` were omitted in `.h` files",
        "Integer overflow inside `printf` format specifiers",
      ],
      correctAnswer:
        "Heap blocks allocated via `malloc`/`calloc` are never passed to `free()` along an execution path",
      explanation:
        "When dynamically allocated heap pointers go out of scope (often on early `return` error paths) without calling `free()`, memory leaks until the process runs out of RAM.",
    },
    {
      questionType: "Practical Application",
      question:
        "Which defensive habit prevents both double-free crashes and use-after-free bugs immediately after releasing heap memory?",
      options: [
        "Assign `ptr = NULL;` right after `free(ptr);`",
        "Call `free(ptr)` twice to confirm release",
        "Cast `ptr` to `void *` before exiting the function",
        "Declare `ptr` with the `register` keyword",
      ],
      correctAnswer: "Assign `ptr = NULL;` right after `free(ptr);`",
      explanation:
        "Setting a pointer to `NULL` after `free(ptr)` guarantees any accidental future `free(NULL)` is a safe no-op and makes null-checks catch invalid reuse.",
    },
    {
      questionType: "Code Tracing",
      question:
        "What happens during compilation if a `.c` file uses `sqrt(x)` without linking `-lm` on Linux GCC?",
      options: [
        "Compilation succeeds to object code, but linking fails with `undefined reference to sqrt`",
        "The preprocessor emits a syntax error on line 1",
        "The program runs normally and outputs 0",
        "The OS dynamically installs Python math at runtime",
      ],
      correctAnswer:
        "Compilation succeeds to object code, but linking fails with `undefined reference to sqrt`",
      explanation:
        "`<math.h>` provides the function declaration so the compiler accepts the call, while `-lm` supplies the math library machine code during the linker stage.",
    },
  ],
  python: [
    {
      questionType: "Output Prediction",
      question:
        "What does this Python code print?\n```python\na = [1, 2]\nb = a\nb.append(3)\nprint(a)\n```",
      options: ["[1, 2, 3]", "[1, 2]", "[3]", "TypeError"],
      correctAnswer: "[1, 2, 3]",
      explanation:
        "`b = a` binds both names to the same mutable list object in memory, so mutating `b` mutates `a`. Use `a.copy()` for a shallow copy.",
    },
    {
      questionType: "Debugging",
      question:
        "Why is using a mutable list as a default function argument (`def add_item(x, items=[]):`) considered a bug?",
      options: [
        "Default arguments are evaluated once at function definition, so all calls share the same list",
        "Python forbids lists inside function definitions",
        "Default arguments are always converted into tuples",
        "It triggers an automatic recursion depth error",
      ],
      correctAnswer:
        "Default arguments are evaluated once at function definition, so all calls share the same list",
      explanation:
        "The default `[]` object is created once when `def` executes and persists across calls. Use `items=None` and initialize `if items is None: items = []` inside the function.",
    },
    {
      questionType: "Concept Understanding",
      question:
        "Why is checking `if key in my_dict:` far faster on large datasets than `if val in my_list:`?",
      options: [
        "Dictionaries use hash tables (`O(1)` average lookup) while lists perform linear scans (`O(N)`)",
        "Python stores dictionaries inside CPU L1 registers",
        "Lists must be sorted alphabetically before `in` executes",
        "Dictionaries compress keys into integers automatically",
      ],
      correctAnswer:
        "Dictionaries use hash tables (`O(1)` average lookup) while lists perform linear scans (`O(N)`)",
      explanation:
        "Checking membership in a `list` scans elements sequentially in `O(N)` time, whereas `dict` and `set` hash keys for `O(1)` average-case lookups.",
    },
    {
      questionType: "Code Tracing",
      question:
        "What is stored in `res` after running:\n```python\nnums = [1, 2, 3, 4, 5]\nres = [x * x for x in nums if x % 2 == 0]\n```",
      options: ["[4, 16]", "[1, 9, 25]", "[2, 4]", "[1, 4, 9, 16, 25]"],
      correctAnswer: "[4, 16]",
      explanation:
        "The comprehension filters even integers (`2` and `4`) first, then squares each (`2*2=4`, `4*4=16`).",
    },
    {
      questionType: "Practical Application",
      question:
        "Which pattern safely closes files even if an exception occurs mid-read in Python?",
      options: [
        "Use a `with open(path, 'r') as f:` context manager",
        "Import `gc` and rely on garbage collection inside loops",
        "Read only 10 bytes at a time",
        "Use global file handles without `close()`",
      ],
      correctAnswer: "Use a `with open(path, 'r') as f:` context manager",
      explanation:
        "Context managers (`with`) guarantee `__exit__` executes automatically when leaving the block, closing the OS file descriptor even if an error is raised.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "A script raises `KeyError: 'email'` when processing user payloads where `'email'` is optional. Which safe lookup avoids crashing?",
      options: [
        "`user.get('email', 'unknown')`",
        "`user['email'] or crash`",
        "`list(user)[0]`",
        "`del user['email']`",
      ],
      correctAnswer: "`user.get('email', 'unknown')`",
      explanation:
        "`dict.get(key, default)` returns the stored value if present or the fallback default without raising `KeyError`.",
    },
    {
      questionType: "Concept Understanding",
      question: "Why cannot a Python `list` be used directly as a key in a `dict` or element in a `set`?",
      options: [
        "Lists are mutable and therefore unhashable (`TypeError: unhashable type: 'list'`)",
        "Lists can only hold integers",
        "Dict keys must be strictly shorter than 8 characters",
        "Sets only accept strings",
      ],
      correctAnswer:
        "Lists are mutable and therefore unhashable (`TypeError: unhashable type: 'list'`)",
      explanation:
        "Hash table keys must have an unchanging hash throughout their lifetime. Convert a sequence to an immutable `tuple` if you need to use it as a key.",
    },
  ],
  dsa: [
    {
      questionType: "Scenario Reasoning",
      question:
        "A coding challenge gives `N = 200,000` elements and a 1-second time limit (~10^8 ops). Which time complexity safely passes?",
      options: ["`O(N)` or `O(N log N)`", "`O(N^2)`", "`O(2^N)`", "`O(N^3)`"],
      correctAnswer: "`O(N)` or `O(N log N)`",
      explanation:
        "At `N = 2 * 10^5`, `N log2 N` is ~`3.5 * 10^6` operations (well under 1s), whereas `N^2 = 4 * 10^10` far exceeds a 1-second CPU budget.",
    },
    {
      questionType: "Concept Understanding",
      question:
        "Why does Binary Search fail if applied directly to an unsorted array `[9, 2, 7, 1, 5]`?",
      options: [
        "Binary search relies on monotonic order to discard half the search space safely",
        "Binary search only works on strings",
        "Unsorted arrays use linked pointers instead of contiguous memory",
        "Midpoint division causes division by zero",
      ],
      correctAnswer:
        "Binary search relies on monotonic order to discard half the search space safely",
      explanation:
        "Comparing the target with `arr[mid]` only tells you which half can be eliminated when the elements obey a sorted/monotonic invariant.",
    },
    {
      questionType: "Code Tracing",
      question:
        "In a singly linked list `1 -> 2 -> 3 -> NULL`, what breaks if you set `curr.next = prev` before saving `nextTemp = curr.next` during reversal?",
      options: [
        "The pointer to the rest of the list (`2 -> 3`) is lost permanently",
        "The head becomes doubly linked",
        "Time complexity degrades to `O(N^2)`",
        "The compiler deletes the struct",
      ],
      correctAnswer: "The pointer to the rest of the list (`2 -> 3`) is lost permanently",
      explanation:
        "Always save `nextTemp = curr.next` before overwriting `curr.next = prev`, otherwise the remainder of the linked list becomes unreachable.",
    },
    {
      questionType: "Practical Application",
      question:
        "Which data structure checks balanced parentheses `({[]})` in `O(N)` time with simple LIFO semantics?",
      options: ["Stack", "Min-Heap", "Union-Find (DSU)", "Binary Search Tree"],
      correctAnswer: "Stack",
      explanation:
        "Pushing opening brackets onto a stack and popping to match each closing bracket validates nesting in a single `O(N)` pass.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "You need to continuously fetch and remove the smallest element from a stream of 100,000 incoming tasks. Which structure is ideal?",
      options: [
        "Min-Heap (Priority Queue) with `O(log N)` insert and extract-min",
        "Singly Linked List with `O(N)` extract-min",
        "Unordered Hash Set",
        "Stack",
      ],
      correctAnswer: "Min-Heap (Priority Queue) with `O(log N)` insert and extract-min",
      explanation:
        "A Min-Heap provides `O(1)` peek of the minimum element and `O(log N)` push/pop, avoiding the `O(N log N)` cost of re-sorting after every arrival.",
    },
    {
      questionType: "Debugging",
      question:
        "What common bug happens in Binary Search when computing `mid = (left + right) / 2` in 32-bit C/Java with very large indices?",
      options: [
        "`left + right` can overflow `INT_MAX` and turn negative; use `left + (right - left) / 2`",
        "Division by 2 rounds up to infinity",
        "`mid` becomes a floating-point NaN",
        "The array shifts indices by +1",
      ],
      correctAnswer:
        "`left + right` can overflow `INT_MAX` and turn negative; use `left + (right - left) / 2`",
      explanation:
        "If `left` and `right` are both large positive 32-bit integers, `left + right` overflows signed `int`. `left + (right - left) / 2` computes the exact midpoint without overflow.",
    },
    {
      questionType: "Concept Understanding",
      question:
        "When does Memoization (Dynamic Programming) help optimize a recursive algorithm?",
      options: [
        "When the problem exhibits overlapping subproblems and optimal substructure",
        "Only when all inputs are unique prime numbers",
        "Whenever the problem has zero base cases",
        "Only when sorting already-sorted arrays",
      ],
      correctAnswer:
        "When the problem exhibits overlapping subproblems and optimal substructure",
      explanation:
        "DP caches results of repeated subproblems so exponential recursion trees collapse into polynomial time.",
    },
  ],
  oop: [
    {
      questionType: "Concept Understanding",
      question: "What does the 'Open-Closed Principle' (OCP in SOLID) state?",
      options: [
        "Software entities should be open for extension, but closed for modification of tested core logic",
        "All files must be closed after 5 seconds",
        "Classes should avoid using constructors",
        "Databases must reject open connections",
      ],
      correctAnswer:
        "Software entities should be open for extension, but closed for modification of tested core logic",
      explanation:
        "Using interfaces and polymorphism lets you add new behaviors (e.g., new payment processors) without editing existing working dispatch code.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Why do senior engineers often recommend 'Composition over Inheritance' for sharing behavior across unrelated classes?",
      options: [
        "Deep inheritance trees couple subclasses tightly to parent internals, whereas composition delegates cleanly via interfaces",
        "Inheritance uses 10x more RAM per CPU cycle",
        "Composition eliminates the need for functions",
        "Inheritance is unsupported in Java and TypeScript",
      ],
      correctAnswer:
        "Deep inheritance trees couple subclasses tightly to parent internals, whereas composition delegates cleanly via interfaces",
      explanation:
        "Composition ('has-a') lets classes combine modular capabilities dynamically without inheriting unwanted parent methods or brittle base assumptions.",
    },
    {
      questionType: "Debugging",
      question:
        "What bug occurs if an object hides a `List` field as `private`, yet returns the raw mutable `List` reference directly from `getItems()`?",
      options: [
        "External callers can mutate the internal list directly, breaking encapsulation",
        "The compiler deletes the getter method",
        "The list automatically converts into a Set",
        "Exceptions can no longer be thrown",
      ],
      correctAnswer:
        "External callers can mutate the internal list directly, breaking encapsulation",
      explanation:
        "Returning an internal mutable reference allows callers to call `.clear()` or `.add()` bypassing validation; return an unmodifiable view or defensive copy.",
    },
    {
      questionType: "Practical Application",
      question:
        "In backend services, why should you depend on an interface like `NotificationSender` rather than concrete `SmtpEmailClient` everywhere?",
      options: [
        "Tests and callers can swap in a mock or SMS sender without modifying business logic",
        "Interfaces compile directly to SQL tables",
        "Concrete classes cannot accept constructor parameters",
        "It disables garbage collection",
      ],
      correctAnswer:
        "Tests and callers can swap in a mock or SMS sender without modifying business logic",
      explanation:
        "Dependency Inversion decouples high-level domain workflows from low-level delivery mechanisms, simplifying unit tests and provider migrations.",
    },
    {
      questionType: "Concept Understanding",
      question: "How does method overloading differ from method overriding?",
      options: [
        "Overloading shares a name with different parameter signatures (compile-time); overriding redefines a parent method (runtime)",
        "Overloading requires inheritance while overriding happens inside one class",
        "Overriding only works on private static methods",
        "There is no difference in OOP",
      ],
      correctAnswer:
        "Overloading shares a name with different parameter signatures (compile-time); overriding redefines a parent method (runtime)",
      explanation:
        "Overloading resolves at compile time by argument types/count; overriding dispatches at runtime via the object's concrete class.",
    },
    {
      questionType: "Code Tracing",
      question:
        "If `try { connect(); process(); } catch (e) { log(e); } finally { close(); }` throws an error inside `process()`, what runs last?",
      options: ["`close()` inside `finally`", "`connect()` again", "Nothing executes after `catch`", "`process()` retries automatically"],
      correctAnswer: "`close()` inside `finally`",
      explanation:
        "The `finally` block executes unconditionally whether `try` succeeds or throws into `catch`, making it ideal for resource cleanup.",
    },
  ],
  "dbms-sql": [
    {
      questionType: "Concept Understanding",
      question: "How does a database B+ Tree index make `WHERE user_id = 42` fast on a 10-million-row table?",
      options: [
        "It traverses a balanced shallow tree in `O(log N)` disk page reads instead of scanning all 10M rows",
        "It duplicates the entire table across every CPU core",
        "It removes primary key constraints",
        "It stores SQL strings alphabetically inside JSON",
      ],
      correctAnswer:
        "It traverses a balanced shallow tree in `O(log N)` disk page reads instead of scanning all 10M rows",
      explanation:
        "High-fanout B+ Trees stay only 3–4 levels deep even for tens of millions of rows, locating the target leaf page in a handful of reads.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Your analytics table has 12 indexes and suddenly `INSERT` throughput drops significantly. Why?",
      options: [
        "Every write must update all 12 B-Tree index structures on disk and in WAL",
        "Indexes prevent SELECT queries from reading rows",
        "PostgreSQL limits tables to 500 rows once indexed",
        "Indexes disable ACID durability",
      ],
      correctAnswer:
        "Every write must update all 12 B-Tree index structures on disk and in WAL",
      explanation:
        "Indexes accelerate reads at the cost of extra work on inserts, updates, and deletes because every affected index tree must be maintained.",
    },
    {
      questionType: "Debugging",
      question:
        "In SQL, why does `WHERE email = NULL` fail to match rows that actually have a NULL email?",
      options: [
        "In three-valued SQL logic, comparing anything with `= NULL` evaluates to UNKNOWN; use `IS NULL`",
        "NULL equals empty string `''`",
        "`email` must be an integer for `=`",
        "SQL requires `== NULL`",
      ],
      correctAnswer:
        "In three-valued SQL logic, comparing anything with `= NULL` evaluates to UNKNOWN; use `IS NULL`",
      explanation:
        "SQL treats `NULL` as missing/unknown data, so `NULL = NULL` is UNKNOWN (falsy in `WHERE`). Always filter with `IS NULL` or `IS NOT NULL`.",
    },
    {
      questionType: "Practical Application",
      question:
        "What is the critical purpose of Row-Level Security (RLS) in multi-tenant PostgreSQL/Supabase apps?",
      options: [
        "The database itself rejects reads/writes where `auth.uid() != user_id`, preventing cross-user data leaks even if a frontend query omits filters",
        "It increases CSS rendering speed",
        "It automatically translates SQL into Python",
        "It allows anonymous visitors to delete any table",
      ],
      correctAnswer:
        "The database itself rejects reads/writes where `auth.uid() != user_id`, preventing cross-user data leaks even if a frontend query omits filters",
      explanation:
        "RLS enforces authorization directly at the database row layer so one authenticated student can never inspect or tamper with another student's private records.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Two concurrent requests check a user's credit balance (`10`) at the exact same millisecond, both see `>= 8`, and both deduct `8`, leaving balance `-6`. Which DB mechanism prevents this?",
      options: [
        "Transactional row locking (`SELECT ... FOR UPDATE`) or an atomic `UPDATE ... WHERE balance >= cost`",
        "Storing the balance in browser `localStorage`",
        "Removing the `CHECK (balance >= 0)` constraint",
        "Using `LEFT JOIN` instead of `INNER JOIN`",
      ],
      correctAnswer:
        "Transactional row locking (`SELECT ... FOR UPDATE`) or an atomic `UPDATE ... WHERE balance >= cost`",
      explanation:
        "Row-level locks (`FOR UPDATE`) serialize concurrent balance updates inside a transaction, preventing check-then-act race conditions (double-spending).",
    },
    {
      questionType: "Concept Understanding",
      question: "How does `INNER JOIN` differ from `LEFT JOIN`?",
      options: [
        "`INNER JOIN` returns only matching pairs, while `LEFT JOIN` keeps all left-table rows with NULLs when no right match exists",
        "`LEFT JOIN` deletes unmatched rows from the left table",
        "`INNER JOIN` sorts rows automatically",
        "`LEFT JOIN` only works on tables with 1 column",
      ],
      correctAnswer:
        "`INNER JOIN` returns only matching pairs, while `LEFT JOIN` keeps all left-table rows with NULLs when no right match exists",
      explanation:
        "Use `LEFT JOIN` when you still want parent records (e.g., students with 0 completed lessons yet) alongside any related child rows.",
    },
  ],
  "os-networks": [
    {
      questionType: "Concept Understanding",
      question: "What are the 4 Coffman conditions required simultaneously for a Deadlock to occur?",
      options: [
        "Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait",
        "Compilation, Linking, Loading, Caching",
        "DNS, TCP, TLS, HTTP",
        "Read, Write, Execute, Delete",
      ],
      correctAnswer: "Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait",
      explanation:
        "Breaking any single condition (such as acquiring locks in a consistent global order to eliminate Circular Wait) prevents deadlocks.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Two threads both need `Lock A` and `Lock B`. Thread 1 grabs A then waits for B; Thread 2 grabs B then waits for A. How do you eliminate the deadlock permanently?",
      options: [
        "Enforce a strict global lock acquisition order (all threads must acquire A before B)",
        "Add `sleep(10)` inside Thread 1",
        "Remove locks completely and allow data races",
        "Convert threads into HTTP GET requests",
      ],
      correctAnswer:
        "Enforce a strict global lock acquisition order (all threads must acquire A before B)",
      explanation:
        "Strict lock ordering breaks the Circular Wait condition cleanly without sacrificing mutual exclusion.",
    },
    {
      questionType: "Concept Understanding",
      question:
        "Why does Virtual Memory use page tables and a Translation Lookaside Buffer (TLB)?",
      options: [
        "To give each process an isolated address space and translate virtual pages to physical RAM frames at hardware speed",
        "To bypass the motherboard RAM and run directly from USB",
        "To encrypt HTML responses",
        "To double CPU clock frequency",
      ],
      correctAnswer:
        "To give each process an isolated address space and translate virtual pages to physical RAM frames at hardware speed",
      explanation:
        "Virtual memory isolates processes from corrupting each other's RAM, and the TLB caches hot virtual-to-physical page translations inside the MMU.",
    },
    {
      questionType: "Practical Application",
      question:
        "What distinguishes HTTPS from plain HTTP over public Wi-Fi?",
      options: [
        "HTTPS wraps HTTP inside TLS encryption, verifying server identity via certificates and protecting payloads from eavesdropping or tampering",
        "HTTPS skips TCP handshakes entirely",
        "HTTPS sends passwords in Base64 without encryption",
        "HTTPS only works on port 80",
      ],
      correctAnswer:
        "HTTPS wraps HTTP inside TLS encryption, verifying server identity via certificates and protecting payloads from eavesdropping or tampering",
      explanation:
        "TLS provides confidentiality, integrity, and server authentication so session cookies, tokens, and API calls cannot be read in plaintext on the wire.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "A client tries to reach `api.campusgrow.dev`, gets `NXDOMAIN`, and fails before any TCP packet leaves. Which layer failed?",
      options: [
        "DNS resolution failed to map the hostname to an IP address",
        "PostgreSQL rejected the SQL syntax",
        "React failed to hydrate the DOM",
        "TLS certificate expired",
      ],
      correctAnswer: "DNS resolution failed to map the hostname to an IP address",
      explanation:
        "`NXDOMAIN` (Non-Existent Domain) comes from DNS before any TCP/TLS/HTTP connection to a server IP can even begin.",
    },
    {
      questionType: "Concept Understanding",
      question: "How does a Binary Semaphore differ from a Mutex in ownership semantics?",
      options: [
        "A Mutex is owned by the acquiring thread (only it should unlock it), whereas a Semaphore can be signaled by any thread",
        "Mutexes can only be used across separate continents",
        "Semaphores bypass the kernel completely",
        "Mutexes allow 100 threads inside the critical section simultaneously",
      ],
      correctAnswer:
        "A Mutex is owned by the acquiring thread (only it should unlock it), whereas a Semaphore can be signaled by any thread",
      explanation:
        "Mutexes guard mutual exclusion with strict ownership; semaphores are signaling counters ideal for producer-consumer coordination.",
    },
  ],
  "web-fullstack": [
    {
      questionType: "Debugging",
      question:
        "Why must API secret keys (like `OPENAI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY`) NEVER be prefixed with `NEXT_PUBLIC_` or sent to browser code?",
      options: [
        "`NEXT_PUBLIC_` variables are bundled into client JS, allowing any visitor to inspect DevTools and steal full admin/API access",
        "Next.js compresses `NEXT_PUBLIC_` keys into invalid Unicode",
        "Browsers refuse to execute scripts longer than 30 lines",
        "Server routes cannot read `process.env` unless `NEXT_PUBLIC_` is absent",
      ],
      correctAnswer:
        "`NEXT_PUBLIC_` variables are bundled into client JS, allowing any visitor to inspect DevTools and steal full admin/API access",
      explanation:
        "Any code or env var exposed to the browser is public to attackers. Keep provider keys and service role secrets strictly in server-only routes.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "A user logs out of an app, then clicks the browser Back button and briefly sees stale protected dashboard HTML from memory. What prevents this?",
      options: [
        "Setting `Cache-Control: no-store` on authenticated/auth routes combined with server-side middleware session checks",
        "Renaming `index.css` to `app.css`",
        "Using `console.log` inside `useEffect`",
        "Disabling HTTPS in production",
      ],
      correctAnswer:
        "Setting `Cache-Control: no-store` on authenticated/auth routes combined with server-side middleware session checks",
      explanation:
        "`Cache-Control: no-store` stops browsers from serving stale bfcache snapshots, and server middleware validates session cookies on every request.",
    },
    {
      questionType: "Code Tracing",
      question:
        "In React, why does `setCount(count + 1); setCount(count + 1);` inside one click handler normally increment `count` by only `1`?",
      options: [
        "`count` is captured from the current render closure; use updater callbacks `setCount(c => c + 1)` to chain updates",
        "React blocks clicking buttons more than once per minute",
        "`setCount` runs synchronously on every character typed",
        "JavaScript treats `1 + 1` as `1` inside JSX",
      ],
      correctAnswer:
        "`count` is captured from the current render closure; use updater callbacks `setCount(c => c + 1)` to chain updates",
      explanation:
        "Passing an updater function `prev => prev + 1` ensures React computes each queued state transition against the latest pending state.",
    },
    {
      questionType: "Practical Application",
      question:
        "Why should mutation endpoints (like credit deductions or payment webhooks) enforce an idempotency key?",
      options: [
        "Network retries or duplicate webhook deliveries won't charge or grant the same operation twice",
        "It increases font contrast in dark mode",
        "It eliminates the need for database indexes",
        "It automatically translates REST into GraphQL",
      ],
      correctAnswer:
        "Network retries or duplicate webhook deliveries won't charge or grant the same operation twice",
      explanation:
        "Recording a unique `operation_id` lets the server safely recognize retried requests and return the prior result without double-applying side effects.",
    },
    {
      questionType: "Concept Understanding",
      question: "What distinguishes HTTP status `401 Unauthorized` from `403 Forbidden`?",
      options: [
        "`401` means unauthenticated (missing/invalid credentials), whereas `403` means authenticated identity lacks permission",
        "`401` is for databases and `403` is for CSS",
        "`403` means the server crashed",
        "They are identical synonyms",
      ],
      correctAnswer:
        "`401` means unauthenticated (missing/invalid credentials), whereas `403` means authenticated identity lacks permission",
      explanation:
        "Return `401` when the caller isn't signed in (or token expired), and `403` when a signed-in user isn't authorized for that resource.",
    },
    {
      questionType: "Concept Understanding",
      question: "How do React Server Components (RSC) reduce client bundle size in Next.js?",
      options: [
        "Server Components execute and access DB/APIs on the server, shipping only rendered UI output without sending their JS dependencies to the browser",
        "Server Components convert TypeScript into Python",
        "Server Components disable CSS styling",
        "Server Components cache everything in `localStorage`",
      ],
      correctAnswer:
        "Server Components execute and access DB/APIs on the server, shipping only rendered UI output without sending their JS dependencies to the browser",
      explanation:
        "Because RSC code runs only on the server, heavy markdown/SDK libraries used there don't bloat the user's downloaded JavaScript bundle.",
    },
  ],
  aiml: [
    {
      questionType: "Concept Understanding",
      question: "What causes 'Overfitting' when training a Machine Learning model?",
      options: [
        "The model memorizes training noise and idiosyncrasies, scoring high on training data but poorly on unseen validation data",
        "The learning rate is zero",
        "The training dataset is too clean",
        "The GPU has too much VRAM",
      ],
      correctAnswer:
        "The model memorizes training noise and idiosyncrasies, scoring high on training data but poorly on unseen validation data",
      explanation:
        "Overfitting occurs when model capacity exceeds dataset diversity; mitigate with regularization, dropout, more data, or early stopping.",
    },
    {
      questionType: "Practical Application",
      question:
        "In Retrieval-Augmented Generation (RAG), why do we embed chunks into a vector store instead of stuffing a 500-page manual into every prompt?",
      options: [
        "Semantic top-k retrieval fetches only the relevant passages, staying within token limits while reducing cost, latency, and hallucinations",
        "Vector stores replace GPUs during training",
        "LLMs cannot read English text directly",
        "Embeddings encrypt the prompt with AES-256",
      ],
      correctAnswer:
        "Semantic top-k retrieval fetches only the relevant passages, staying within token limits while reducing cost, latency, and hallucinations",
      explanation:
        "RAG pairs vector similarity search with grounded LLM synthesis so answers cite timely domain context cleanly.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Your binary fraud classifier reports 99.5% accuracy on a dataset where 99.5% of transactions are legitimate, because it predicts 'Not Fraud' every time. Which metric reveals the flaw?",
      options: ["Precision, Recall, and F1-Score on the minority Fraud class", "Dataset file size", "Training epoch count", "Learning rate schedule"],
      correctAnswer: "Precision, Recall, and F1-Score on the minority Fraud class",
      explanation:
        "Raw accuracy misleads on imbalanced classes. Tracking Recall (caught frauds) and Precision (avoiding false alarms) measures real model utility.",
    },
    {
      questionType: "Debugging",
      question:
        "During gradient descent training, your loss suddenly explodes to `NaN` after a few iterations. What is the first fix to try?",
      options: [
        "Lower the learning rate (`lr`) and add gradient clipping or feature normalization",
        "Increase the learning rate by 100x",
        "Delete the validation split",
        "Remove the bias terms",
      ],
      correctAnswer: "Lower the learning rate (`lr`) and add gradient clipping or feature normalization",
      explanation:
        "Oversized steps overshoot the minimum valley exponentially; reducing `lr`, scaling inputs, and clipping gradients stabilize updates.",
    },
    {
      questionType: "Concept Understanding",
      question: "Why must train/test feature scaling (fit scaler) ONLY be fit on the training split, not the full dataset?",
      options: [
        "Fitting on test data causes data leakage, giving unrealistically optimistic evaluation scores",
        "Test sets do not contain numbers",
        "Scalers cannot compute standard deviations on >100 rows",
        "Python raises a syntax error otherwise",
      ],
      correctAnswer:
        "Fitting on test data causes data leakage, giving unrealistically optimistic evaluation scores",
      explanation:
        "Compute mean/variance strictly on training data, then apply `.transform()` to validation/test sets to simulate unseen production inputs.",
    },
    {
      questionType: "Concept Understanding",
      question: "In Transformer models, what does the Self-Attention mechanism compute?",
      options: [
        "Contextual relevance weights between every pair of tokens in the sequence using Query, Key, and Value projections",
        "A hash checksum of file names",
        "Disk read speeds for CSV files",
        "Static word frequencies without context",
      ],
      correctAnswer:
        "Contextual relevance weights between every pair of tokens in the sequence using Query, Key, and Value projections",
      explanation:
        "Scaled dot-product attention `softmax(QK^T / sqrt(d_k))V` lets each token dynamically attend to relevant context tokens.",
    },
  ],
  "cloud-git": [
    {
      questionType: "Practical Application",
      question: "Why are multi-stage Dockerfiles preferred for production Node/Go/Rust images?",
      options: [
        "They compile artifacts in a heavy build stage and copy only the minimal runtime binary/bundle into a tiny final image, shrinking attack surface and image size",
        "Docker refuses single-stage files on Linux",
        "Multi-stage builds skip compiling source code",
        "They automatically install every browser extension",
      ],
      correctAnswer:
        "They compile artifacts in a heavy build stage and copy only the minimal runtime binary/bundle into a tiny final image, shrinking attack surface and image size",
      explanation:
        "Leaving compilers, devDependencies, and build caches out of the final production layer yields faster deploys and fewer CVEs.",
    },
    {
      questionType: "Code Tracing",
      question:
        "In a Dockerfile, why should `COPY package*.json ./` and `RUN npm ci` come BEFORE `COPY . .`?",
      options: [
        "So Docker caches the expensive dependency-install layer whenever only application source files change",
        "Because `npm ci` deletes all `.ts` files",
        "`COPY . .` is forbidden at the top of a file",
        "It forces containers to run on port 80",
      ],
      correctAnswer:
        "So Docker caches the expensive dependency-install layer whenever only application source files change",
      explanation:
        "Docker invalidates subsequent layer caches when a layer changes; ordering rarely changing lockfiles first maximizes build cache hits.",
    },
    {
      questionType: "Debugging",
      question:
        "A teammate accidentally committed `.env` containing an API secret into Git history and pushed. Simply deleting `.env` in a new commit leaves it visible in history. What is the real fix?",
      options: [
        "Immediately revoke & rotate the exposed secret key, and purge it from Git history",
        "Rename `.env` to `.env.backup` in the next commit",
        "Add `.env` to `.gitignore` without rotating the key",
        "Run `git status` twice",
      ],
      correctAnswer:
        "Immediately revoke & rotate the exposed secret key, and purge it from Git history",
      explanation:
        "Once pushed, assume a secret is compromised: revoke/rotate it with the provider first, then clean history and add `.env*` to `.gitignore`.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Why do CI/CD pipelines run `tsc --noEmit`, linters, and tests BEFORE deploying to production?",
      options: [
        "To catch type mismatches, broken builds, and regressions automatically before users are affected",
        "To increase server billing",
        "Because browsers run TypeScript directly without bundling",
        "To disable version control",
      ],
      correctAnswer:
        "To catch type mismatches, broken builds, and regressions automatically before users are affected",
      explanation:
        "Automated CI quality gates stop broken commits from shipping to production.",
    },
    {
      questionType: "Concept Understanding",
      question: "What does `git fetch` do differently from `git pull`?",
      options: [
        "`git fetch` downloads remote commits safely without modifying your local working branch; `git pull` also merges/rebases them",
        "`git fetch` deletes local uncommitted edits",
        "`git pull` pushes code to GitHub",
        "There is no difference",
      ],
      correctAnswer:
        "`git fetch` downloads remote commits safely without modifying your local working branch; `git pull` also merges/rebases them",
      explanation:
        "Using `git fetch` lets you inspect incoming remote commits (`git log origin/main`) before deciding how to integrate them.",
    },
    {
      questionType: "Practical Application",
      question: "How should untrusted user code be executed by an online IDE backend?",
      options: [
        "Inside an isolated sandbox with CPU/memory/time limits, minimal env (no secrets), restricted filesystem, and disabled outbound network access",
        "With `eval()` inside the main web server process",
        "With `sudo bash -c` on the production database host",
        "Without timeouts so long loops finish",
      ],
      correctAnswer:
        "Inside an isolated sandbox with CPU/memory/time limits, minimal env (no secrets), restricted filesystem, and disabled outbound network access",
      explanation:
        "Defense-in-depth containment prevents untrusted code from crashing the server, reading environment secrets, or pivoting across the network.",
    },
  ],
  "system-design": [
    {
      questionType: "Scenario Reasoning",
      question:
        "A viral link expires in Redis at 12:00:00 and 50,000 concurrent requests immediately hit PostgreSQL at once ('Cache Stampede'). How do you protect the DB?",
      options: [
        "Single-flight distributed mutex / request coalescing so only 1 worker recomputes the value and repopulates Redis",
        "Turn off Redis permanently",
        "Increase PostgreSQL column character limits",
        "Return HTTP 200 with empty HTML",
      ],
      correctAnswer:
        "Single-flight distributed mutex / request coalescing so only 1 worker recomputes the value and repopulates Redis",
      explanation:
        "Request coalescing (or probabilistic early refresh) prevents thousands of redundant cache-miss queries from hammering the primary database.",
    },
    {
      questionType: "Concept Understanding",
      question:
        "According to the CAP Theorem, during a network partition (P) between distributed database replicas, what two choices remain?",
      options: [
        "Consistency (reject stale reads/writes — CP) or Availability (keep serving potentially stale data — AP)",
        "Compression or Authentication",
        "CPU or Disk Cache",
        "Client or Server Rendering",
      ],
      correctAnswer:
        "Consistency (reject stale reads/writes — CP) or Availability (keep serving potentially stale data — AP)",
      explanation:
        "Real networks always experience partitions eventually; distributed systems choose between strict linearizability (CP) and high availability (AP).",
    },
    {
      questionType: "Practical Application",
      question:
        "Why does Consistent Hashing dramatically improve distributed caches when scaling from 4 nodes to 5 nodes?",
      options: [
        "Only ~1/5th of cached keys move to the new node instead of invalidating nearly every key like `hash % N`",
        "It removes the need for hash functions",
        "It forces all traffic through Node 1",
        "It compresses integers by 90%",
      ],
      correctAnswer:
        "Only ~1/5th of cached keys move to the new node instead of invalidating nearly every key like `hash % N`",
      explanation:
        "With modulo hashing, changing `N` remaps almost every key and triggers massive cache misses; a consistent hash ring keeps existing mappings mostly intact.",
    },
    {
      questionType: "Concept Understanding",
      question: "When should an API push work into a message queue (like Kafka) instead of running synchronously inside the HTTP handler?",
      options: [
        "When tasks are slow or spiky (emails, video transcoding, AI pipelines) so the API responds fast and workers scale independently",
        "When returning a simple 20-byte health check `/health`",
        "Only when the frontend disables CSS",
        "Queues cannot persist messages on disk",
      ],
      correctAnswer:
        "When tasks are slow or spiky (emails, video transcoding, AI pipelines) so the API responds fast and workers scale independently",
      explanation:
        "Asynchronous queues decouple request spikes from slow downstream work, improving p99 latency and fault tolerance.",
    },
    {
      questionType: "Scenario Reasoning",
      question:
        "Why do distributed microservices often replace Two-Phase Commit (2PC) with the Saga Pattern?",
      options: [
        "2PC holds blocking locks across services and stalls if the coordinator crashes; Sagas use local transactions plus compensating actions",
        "Sagas eliminate all network calls",
        "2PC only supports 1 database table",
        "Sagas skip database persistence",
      ],
      correctAnswer:
        "2PC holds blocking locks across services and stalls if the coordinator crashes; Sagas use local transactions plus compensating actions",
      explanation:
        "Sagas preserve availability across independent microservices by executing compensating undo steps when a downstream stage fails.",
    },
    {
      questionType: "Concept Understanding",
      question: "How does Read-Replica scaling help read-heavy platforms (e.g., 95% reads, 5% writes)?",
      options: [
        "Write transactions hit the primary node while multiple read replicas absorb read queries horizontally",
        "Replicas reject all SELECT queries",
        "Primary databases stop persisting data to disk",
        "Read replicas eliminate primary keys",
      ],
      correctAnswer:
        "Write transactions hit the primary node while multiple read replicas absorb read queries horizontally",
      explanation:
        "Routing analytical and catalog reads to replicas frees primary database capacity for critical transactional writes (mindful of replication lag).",
    },
  ],
};

export function inferDomainKey(lessonId: string, lessonTitle: string): DomainKey {
  const s = `${lessonId} ${lessonTitle}`.toLowerCase();
  if (s.includes("system-design") || s.includes("hashing") || s.includes("rate-limiter") || s.includes("kafka") || s.includes("raft") || s.includes("consensus") || s.includes("saga") || s.includes("sharding") || s.includes("tinyurl")) {
    return "system-design";
  }
  if (s.includes("sql") || s.includes("dbms") || s.includes("database") || s.includes("b-plus") || s.includes("lsm") || s.includes("acid") || s.includes("join")) {
    return "dbms-sql";
  }
  if (s.includes("os-") || s.includes("process") || s.includes("thread") || s.includes("network") || s.includes("tcp") || s.includes("paging") || s.includes("mesi") || s.includes("lock-free") || s.includes("security") || s.includes("exploit")) {
    return "os-networks";
  }
  if (s.includes("aiml") || s.includes("machine-learning") || s.includes("neural") || s.includes("numpy") || s.includes("pandas") || s.includes("rag") || s.includes("llm")) {
    return "aiml";
  }
  if (s.includes("web") || s.includes("react") || s.includes("nextjs") || s.includes("rest-api") || s.includes("typescript") || s.includes("javascript")) {
    return "web-fullstack";
  }
  if (s.includes("git") || s.includes("terminal") || s.includes("docker") || s.includes("cloud") || s.includes("ci-cd") || s.includes("vscode") || s.includes("debugging") || s.includes("package") || s.includes("open-source") || s.includes("capstone")) {
    return "cloud-git";
  }
  if (s.includes("oop") || s.includes("class") || s.includes("solid") || s.includes("pattern") || s.includes("java")) {
    return "oop";
  }
  if (s.includes("py-") || s.includes("python")) {
    return "python";
  }
  if (s.includes("dsa") || s.includes("array") || s.includes("tree") || s.includes("graph") || s.includes("dp") || s.includes("sliding-window") || s.includes("two-pointer") || s.includes("segment") || s.includes("placement")) {
    return "dsa";
  }
  return "c-systems";
}

/**
 * Ensures any lesson quiz has between 10 and 15 non-repetitive, domain-relevant questions
 * without artificial difficulty tags.
 */
export function buildTenToFifteenQuestions(
  lessonId: string,
  lessonTitle: string,
  baseQuestions: Array<{
    id?: number;
    questionType?: string;
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>,
  targetCount = 10
): NormalizedQuizQuestion[] {
  const clampedTarget = Math.max(10, Math.min(15, targetCount));
  const domainKey = inferDomainKey(lessonId, lessonTitle);
  const secondaryKey: DomainKey =
    domainKey === "c-systems"
      ? "dsa"
      : domainKey === "web-fullstack"
      ? "cloud-git"
      : domainKey === "dsa"
      ? "c-systems"
      : "system-design";

  const seenQuestions = new Set<string>();
  const result: NormalizedQuizQuestion[] = [];

  const pushUnique = (q: Omit<NormalizedQuizQuestion, "id">) => {
    const sig = q.question.trim().toLowerCase().slice(0, 80);
    if (seenQuestions.has(sig)) return;
    seenQuestions.add(sig);
    result.push({
      id: result.length + 1,
      ...q,
    });
  };

  // 1. Add all curated/base questions first with normalized questionType
  const defaultTypes: QuestionFormatType[] = [
    "Concept Understanding",
    "Practical Application",
    "Code Tracing",
    "Scenario Reasoning",
    "Debugging",
  ];
  baseQuestions.forEach((q, idx) => {
    pushUnique({
      questionType: (q.questionType as QuestionFormatType) || defaultTypes[idx % defaultTypes.length],
      question: q.question,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    });
  });

  // 2. Augment from primary & secondary technical domain banks until >= 10 questions
  const pool = [
    ...DOMAIN_QUESTION_BANK[domainKey],
    ...DOMAIN_QUESTION_BANK[secondaryKey],
    ...DOMAIN_QUESTION_BANK["cloud-git"],
  ];

  for (const item of pool) {
    if (result.length >= clampedTarget) break;
    pushUnique(item);
  }

  return result;
}
