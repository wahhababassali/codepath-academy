# CodePath Academy content guide

Every topic is one JSON file in `src/content/topics/` named after its id (`l2-t3.json`).
You do not write the JSON by hand. You write a small Python script that uses
`scripts/authoring/helpers.py` and raw-looking Java text, and the script writes the JSON.

Read these first, in this order:

1. `src/types.ts` - the exact shape of a topic.
2. `scripts/authoring/example-l1-t1.py` - a complete, validated topic. Match its depth and tone.
3. `scripts/authoring/helpers.py` - the helper functions.
4. `scripts/validate-content.mjs` - the rules your files must pass.

Keep your own generator scripts OUTSIDE the project (in your scratchpad directory), for example
`<scratchpad>/author/l2_t1.py`, and start them with
`sys.path.insert(0, '/home/claude/codepath-academy/scripts/authoring')`.

## How to work

1. Write one topic script at a time and run it with `python3 -I your_script.py`.
2. Validate it with real Java: `cd /home/claude/codepath-academy && node scripts/validate-content.mjs l2-t1`.
3. Fix every problem the validator prints. The validator compiles and runs every runnable example, every exercise
   solution and every `verified` output question, and the real output must match what you wrote. Do not edit expected
   output to "fit" without understanding why it differed; if your explanation was wrong, fix the explanation.
4. Only write the topic ids you were assigned. Do not edit any other file in the project.
5. When finished, run the validator once for all your topics together and report the result.

## Quality bar (the user will read every lesson)

* Every topic must be specific to its subject. No generic filler, no copy-pasted paragraphs with the title swapped.
* Audience: a beginner who has finished the previous topics. Use simple language but correct Java terminology.
  Explain a new term the first time you use it. Build on earlier topics (the topic list is below).
* Lesson text (`intro` + `sections`) should be 700 to 1500 words for Levels 1-3 and 900 to 1800 for Levels 4-6,
  with 5 to 8 sections, using lists, tables and notes where they help. The validator only enforces a floor.
* 3 to 5 examples. Complete programs, increasing in difficulty. At least one example needs `lineByLine` notes
  (the line numbers refer to lines inside that example's `code`, counted from 1).
* 3 to 4 mistakes, each with wrong code, fixed code and a clear explanation of the compiler or runtime message.
* 3 exercises that a learner can solve in the online editor. Each has `starterCode` (compiles but does not solve it),
  a `solution`, the exact `expectedOutput`, and a hint that does not give the answer away.
* 20 to 24 quiz questions per topic. A mixture of: concept, trace (follow code by hand), output (what does it print),
  debug (why does this fail), practical (which approach / command / API would you use). Difficulty rises from
  easy to hard through the list. Distractors must be plausible mistakes real learners make, not silly filler.
  Each explanation says why the right answer is right AND, where useful, why the tempting wrong one is wrong.
  Do not make the correct option systematically the longest. Use the `pos` argument to balance the answer key.
  At least 4 output/trace questions per topic should be `verified=True` programs, so their answers are machine-checked.
  Questions must not repeat each other and must be about THIS topic.
* 15 to 20 glossary entries per topic: real terms for this topic (keywords, classes, methods, concepts, tools),
  each with a clear definition, a short example where useful, and related terms. No padding, no duplicated definitions.
  Use only the allowed categories listed in `src/types.ts`.
* Be accurate. If you are not sure a Java API or behaviour works the way you describe, write a tiny program and run it.
* Say which Java version a feature needs whenever it is newer than Java 8 (use `javaVersion` and a `note('version', ...)`).
  Useful facts: `var` and `List.of` need Java 10 and 9; text blocks 15; records 16; pattern matching for `instanceof` 16;
  sealed classes 17; switch expressions 14; pattern matching in `switch` 21; virtual threads 21; sequenced collections 21.
  The local JDK is 21. Runnable code must use only final (non-preview) features of Java 21 or older.

## Runnable code rules (so it also works in the online editor)

* One file, `public class Main` with `public static void main(String[] args)`, no `package` line.
  Helper classes go in the same file as non-public classes, records, enums or interfaces, or as nested types.
* Plain JDK only. No third-party libraries.
* Deterministic output: no randomness without a fixed seed, no dates or times from the clock (use fixed dates),
  no timing-dependent thread output (join threads, use `ExecutorService` results in order, use `CountDownLatch`),
  no hash-order dependence (use `LinkedHashMap`, `TreeMap`, or sort before printing).
* Fast: finish in well under 5 seconds. Keep loops small.
* Input comes from `stdin` (the `stdin` field) when a `Scanner` is used.
* Online editors usually block files outside a temp directory and network connections. If an example writes files
  under `java.io.tmpdir` it is fine to mark it runnable; if it opens sockets or servers, use `local_output=` instead
  of `output=` so it is verified here but shown as "run on your computer".
* Examples that need a library or project setup (Maven, Gradle, JUnit, Mockito, JDBC drivers, Hibernate, Spring Boot,
  Git) are written with `example(..., requires="...")` and no output. They must be correct, realistic and complete,
  and say exactly what is needed. For these topics, make the exercises plain-JDK practice of the underlying idea
  (for example, a hand-written test runner, a hand-written stub, an in-memory repository, string-built SQL with
  placeholders) so the learner can still run and check them, and say so honestly in the lesson.
  Never pretend those libraries ran.

## Inline text markup

Inside strings you can use `` `code` `` for inline code and `**bold**` for emphasis. Nothing else (no links, no HTML, no
Markdown headings). Paragraph strings are plain sentences.

## Curriculum (so you know what the learner already knows)

Level 1 Foundations: l1-t1 Introduction, JDK/JVM/JRE, first program; l1-t2 Variables, data types, operators;
l1-t3 Input/output and type casting; l1-t4 if/else/switch; l1-t5 Loops, break, continue; l1-t6 Arrays and Strings;
l1-t7 Methods.
Level 2 Object-Oriented Programming: l2-t1 Classes, objects, constructors; l2-t2 Encapsulation and access modifiers;
l2-t3 Inheritance and super; l2-t4 Polymorphism, overriding, overloading; l2-t5 Abstraction, abstract classes,
interfaces; l2-t6 static, final, this, enums, records; l2-t7 Packages and inner classes.
Level 3 Core Java: l3-t1 Exception handling; l3-t2 Collections Framework; l3-t3 Generics; l3-t4 File I/O and NIO;
l3-t5 Date and Time API; l3-t6 Lambdas, functional interfaces, Streams, Optional.
Level 4 Advanced Java: l4-t1 Multithreading, synchronization, ExecutorService; l4-t2 CompletableFuture and concurrency
utilities; l4-t3 JVM internals, memory, garbage collection; l4-t4 Reflection and annotations; l4-t5 Modules and modern
language features (sealed classes, pattern matching, virtual threads), with the Java version each needs.
Level 5 Real-World Java: l5-t1 Maven and Gradle; l5-t2 Testing with JUnit and Mockito; l5-t3 JDBC, SQL, JPA, Hibernate;
l5-t4 Networking and REST APIs; l5-t5 Spring Boot; l5-t6 Git, logging, debugging.
Level 6 Mastery: l6-t1 Design patterns, SOLID, clean code; l6-t2 Data structures and algorithms in Java;
l6-t3 Performance tuning; l6-t4 Capstone projects (to-do API, chat application, mini banking system).

Do not assume a later topic. For example, do not use generics or streams in Level 1 or 2 examples, and do not use
lambdas before l3-t6 except where the topic itself introduces them.
