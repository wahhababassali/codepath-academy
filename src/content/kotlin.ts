import type { LevelInfo, Question, Section, Topic } from '../types';

export const KOTLIN_LEVELS: LevelInfo[] = [
  { level: 1, title: 'Kotlin Foundations', blurb: 'Set up a Kotlin project, use values and types, and write expressions, decisions, loops, and functions.', topicCount: 3 },
  { level: 2, title: 'Kotlin Application Design', blurb: 'Build classes and data models, work with collections, and organize reusable application logic.', topicCount: 3 },
  { level: 3, title: 'Kotlin Intermediate', blurb: 'Explore idiomatic APIs, asynchronous work, testing, and a small application design.', topicCount: 3 },
];

export const KOTLIN_OUTLINE: Record<string, string> = {
  'kt1-t1': 'Kotlin setup, program structure, and first output',
  'kt1-t2': 'Values, types, strings, and null safety',
  'kt1-t3': 'Conditions, when expressions, ranges, and loops',
  'kt2-t1': 'Functions, parameters, lambdas, and scope',
  'kt2-t2': 'Classes, properties, data classes, and interfaces',
  'kt2-t3': 'Collections, transformations, and error handling',
  'kt3-t1': 'Extensions, sealed types, and Kotlin idioms',
  'kt3-t2': 'Coroutines, suspension, cancellation, and Flow',
  'kt3-t3': 'Testing, Gradle workflow, and a Kotlin project',
};

interface SectionPlan {
  heading: string;
  explanation: string;
  application: string;
  caution: string;
  code: string;
}

interface LessonPlan {
  id: string;
  level: 1 | 2 | 3;
  order: 1 | 2 | 3;
  title: string;
  summary: string;
  nextStep: string;
  subject: string;
  reason: string;
  syntax: string;
  caution: string;
  facts: [string, string, string, string];
  sections: [SectionPlan, SectionPlan, SectionPlan];
}

const plans: LessonPlan[] = [
  {
    id: 'kt1-t1', level: 1, order: 1, title: 'Kotlin setup, program structure, and first output',
    summary: 'Learn where Kotlin runs, how a small program is structured, and how to inspect output locally.',
    nextStep: 'Practice values and types, then use Kotlin expressions to transform input.',
    subject: 'a Kotlin/JVM command-line program', reason: 'a project needs a compiler and an explicit target such as the JVM or Android',
    syntax: 'a top-level main function can serve as the command-line entry point',
    caution: 'a Kotlin source snippet is not automatically a complete project or a browser-executable program',
    facts: [
      'Kotlin is a statically typed language that can target the JVM, JavaScript, and native platforms.',
      'A Kotlin/JVM project needs a compatible JDK and a Kotlin compiler or build tool.',
      'A top-level fun main() function is a common entry point for a command-line application.',
      'The Academy displays Kotlin examples for local practice and does not execute them in the browser.',
    ],
    sections: [
      { heading: 'Choose a target and toolchain', explanation: 'Kotlin source is compiled or otherwise translated for a selected platform. The JVM target interoperates with Java libraries, while Kotlin/JS and Kotlin/Native have different build outputs and platform APIs.', application: 'For a first command-line exercise, use a small Kotlin/JVM project and record the JDK and Kotlin versions. This makes examples reproducible and helps explain why a source file alone may not contain every build setting.', caution: 'Do not assume that a library available on Android or the JVM also exists in Kotlin/JS or Kotlin/Native. Check target compatibility before copying dependency instructions.', code: 'kotlinc Main.kt -include-runtime -d app.jar\njava -jar app.jar' },
      { heading: 'Read a minimal program', explanation: 'Kotlin permits declarations at the top level, so a simple program does not need a class wrapper. A main function is called by the launcher, and println writes a line to standard output.', application: 'Names and capitalization remain significant. A function declaration uses fun, parameters have a name followed by a type, and the return type can be inferred when the function body is a single expression.', caution: 'The compiler and launch command depend on the project setup. Treat a short example as source code, then compile it locally rather than assuming this learning page ran it.', code: 'fun main() {\n    val learner = "Mina"\n    println("Welcome, $learner")\n}' },
      { heading: 'Use a repeatable local workflow', explanation: 'A dependable practice loop is to edit, compile, run, and compare actual output with the expected behavior. Small changes make compiler messages easier to connect to the code that caused them.', application: 'Keep source files in a project directory, use the same command or Gradle task each time, and save any input needed to reproduce a result. Read the first diagnostic before addressing follow-up errors.', caution: 'A successful build proves that the code passed compilation, not that every behavior is correct. Add examples with meaningful inputs and verify output separately.', code: 'fun main() {\n    val course = "Kotlin"\n    println("Studying $course")\n}' },
    ],
  },
  {
    id: 'kt1-t2', level: 1, order: 2, title: 'Values, types, strings, and null safety',
    summary: 'Choose immutable or mutable bindings, read inferred types, format strings, and represent missing values safely.',
    nextStep: 'Use Boolean expressions to make decisions and repeat work with loops.',
    subject: 'Kotlin values and their declared or inferred types', reason: 'clear types and nullability make invalid states easier to detect before a program runs',
    syntax: 'val declares a read-only binding, var allows reassignment, and a nullable type is written with ?',
    caution: 'val prevents reassignment of a binding but does not make every referenced object deeply immutable',
    facts: [
      'Use val by default and use var only when a binding must be reassigned.',
      'Kotlin can infer a variable type from its initializer while retaining static type checking.',
      'A nullable type such as String? explicitly allows a null value.',
      'Safe calls and the Elvis operator handle null without forcing a non-null assertion.',
    ],
    sections: [
      { heading: 'Prefer stable bindings', explanation: 'A binding connects a name to a value. Kotlin distinguishes val, which cannot be reassigned, from var, which can; using val by default reduces the number of possible state changes a reader must track.', application: 'Type inference keeps declarations concise when an initializer communicates the type. Add an explicit type when it clarifies a public API, a boundary, or a value whose role is not obvious.', caution: 'A val reference to a mutable collection still permits changes to that collection. Immutability is about the value and its API, not merely whether the variable name can be assigned again.', code: 'val course = "Kotlin"\nvar completedLessons = 0\ncompletedLessons += 1' },
      { heading: 'Make nullable states visible', explanation: 'Kotlin separates nullable and non-null types in its type system. A String cannot normally contain null, while String? represents a value that may be absent and requires deliberate handling.', application: 'Use a safe call when an operation should be skipped for an absent value. Use the Elvis operator to select a clear fallback, or branch explicitly when the missing case changes program behavior.', caution: 'The not-null assertion operator !! converts uncertainty into a possible runtime exception. Avoid it as a shortcut when validation or a safe call can describe the intended behavior.', code: 'val nickname: String? = null\nval displayName = nickname ?: "Learner"\nprintln(displayName)' },
      { heading: 'Format and validate data', explanation: 'String templates insert expressions into text, and ordinary expressions can be used to calculate intermediate values. Input still needs validation because a declared type does not guarantee that external text is valid.', application: 'At input boundaries, parse text into the desired type and represent failure explicitly. Keep default values visible so a reader can distinguish a genuine value from a fallback chosen by the program.', caution: 'Do not hide invalid input by silently converting it to a plausible value. Report or model failure so the caller can decide whether to retry, reject, or recover.', code: 'val name = "Mina"\nval score = 8\nprintln("$name scored $score points")' },
    ],
  },
  {
    id: 'kt1-t3', level: 1, order: 3, title: 'Conditions, when expressions, ranges, and loops',
    summary: 'Use Boolean expressions, if and when results, ranges, and loops to express branching and repetition.',
    nextStep: 'Move repeated logic into named functions with clear inputs and outputs.',
    subject: 'control flow in Kotlin expressions and loops', reason: 'choosing explicit branches makes program behavior easier to trace and test',
    syntax: 'if and when can produce values, while for iterates over ranges and collections',
    caution: 'a range boundary and an empty collection can change how many loop iterations occur',
    facts: [
      'Kotlin if can be used as an expression whose branches produce a value.',
      'A when expression selects a matching branch and can replace long chains of conditions.',
      'The .. range includes its end value, while until excludes the upper bound.',
      'A for loop iterates over elements or ranges without manually updating an index.',
    ],
    sections: [
      { heading: 'Choose conditions that read clearly', explanation: 'A condition evaluates to Boolean and selects which branch runs. Kotlin if is an expression, which means both branches can produce a value that is assigned to a val or returned from a function.', application: 'Use braces for multi-step branches and keep the condition focused on one meaningful decision. When a branch computes a value, make each possible result explicit rather than mutating distant state.', caution: 'An if expression needs a value on every path when its result is used. Missing or misleading branches are easier to notice when the expression is formatted consistently.', code: 'val label = if (score >= 60) "pass" else "retry"' },
      { heading: 'Use when for alternatives', explanation: 'A when expression can compare a value with constants, ranges, or predicates. It keeps a group of related cases together and can require an else branch when the compiler cannot prove that all cases are covered.', application: 'Use a sealed type or enum when the alternatives form a known set. An exhaustive when can then document how each state is handled and help the compiler reveal a newly added case.', caution: 'An else branch can conceal a missing case when a domain is intended to be exhaustive. Prefer explicit branches for finite state models when that improves maintenance.', code: 'val message = when (status) {\n    "ready" -> "Start"\n    "paused" -> "Resume"\n    else -> "Check status"\n}' },
      { heading: 'Make loop bounds deliberate', explanation: 'Kotlin ranges and collection iteration express repeated work without requiring a manually managed counter in common cases. The .. operator includes its end, while until stops before its end.', application: 'Iterate over items directly when the index is not part of the task. Use withIndex when both an index and item are needed, and select a range operator whose boundary matches the requirement.', caution: 'Off-by-one errors often come from confusing an inclusive range with an exclusive upper bound. Test zero, one, and boundary-sized inputs when a loop affects a result.', code: 'for (index in 0 until 3) {\n    println(index)\n}' },
    ],
  },
  {
    id: 'kt2-t1', level: 2, order: 1, title: 'Functions, parameters, lambdas, and scope',
    summary: 'Design functions with explicit contracts, use defaults and named arguments, and recognize lambda syntax.',
    nextStep: 'Encapsulate related state and behavior in classes and data models.',
    subject: 'functions as named units of behavior with inputs and results', reason: 'a small, clear contract lets code reuse behavior without duplicating decisions',
    syntax: 'fun declares a function, parameters use name: Type, and a single expression can use =',
    caution: 'a concise function should still make side effects and failure behavior clear to its callers',
    facts: [
      'Kotlin function parameters are immutable within the function body.',
      'A function return type follows a colon, and expression bodies can infer or state the result type.',
      'Default parameter values and named arguments can make call sites clearer.',
      'A lambda is an anonymous function value commonly passed to collection operations.',
    ],
    sections: [
      { heading: 'Define a useful function contract', explanation: 'A function names a behavior and declares the inputs required to perform it. A return type communicates the result, while Unit indicates that callers should not expect a meaningful returned value.', application: 'Prefer functions that do one coherent task and make required information visible as parameters. Expression bodies work well for short calculations; block bodies help when validation or several steps need names.', caution: 'Do not let a short function hide network, file, or database effects. Document the contract through names and types, and keep effects clear at the call site.', code: 'fun double(value: Int): Int = value * 2' },
      { heading: 'Improve call sites with arguments', explanation: 'Kotlin supports default values for parameters and named arguments at a call site. These features can reduce overloads and make configuration intent easier to read when a function has several related options.', application: 'Keep required arguments explicit and use defaults only when the default is genuinely safe. Named arguments can help at call sites with Boolean options or multiple values of the same type.', caution: 'Changing a public function signature can affect callers and binary compatibility. Review API usage and build configuration before relying on parameter-name changes across modules.', code: 'fun greet(name: String, prefix: String = "Hi") = "$prefix, $name"\nval text = greet(name = "Mina")' },
      { heading: 'Use lambdas where behavior varies', explanation: 'A lambda is a function value that can be stored or passed to another function. Collection operations such as map and filter accept lambdas to describe a transformation or selection rule.', application: 'Use a named function when the behavior is reused or complex, and a short lambda when the operation is local and easy to understand. This balance keeps pipelines readable and testable.', caution: 'Long chains of transformations can be harder to debug than a few named steps. Break up a pipeline when intermediate results or validation need explanation.', code: 'val doubled = listOf(1, 2, 3).map { value -> value * 2 }' },
    ],
  },
  {
    id: 'kt2-t2', level: 2, order: 2, title: 'Classes, properties, data classes, and interfaces',
    summary: 'Model domain concepts with constructors, properties, data classes, and small behavioral contracts.',
    nextStep: 'Use collection operations to transform groups of domain objects.',
    subject: 'Kotlin types that combine data and behavior', reason: 'a clear model makes valid state and supported operations visible to other code',
    syntax: 'a class can declare constructor properties, while data class generates value-oriented methods',
    caution: 'generated copy creates a shallow copy, so nested mutable objects may remain shared',
    facts: [
      'A primary constructor can declare properties using val or var.',
      'A data class generates methods such as equals, hashCode, toString, and copy.',
      'An interface describes a contract that implementing types provide.',
      'Visibility modifiers control which callers can access declarations.',
    ],
    sections: [
      { heading: 'Model data with properties', explanation: 'A class defines a type and can own properties and functions. Kotlin primary constructors make required state visible at the declaration, and a property can expose controlled access rather than a public mutable field.', application: 'Use val properties for stable identifiers and values that should not be reassigned. Choose var only where mutation is part of the model, and keep setters private when updates need validation.', caution: 'A mutable model can become inconsistent if callers can change related fields independently. Group invariants behind functions or construct objects only after required validation.', code: 'class Student(val id: String, var displayName: String)' },
      { heading: 'Use data classes for value models', explanation: 'A data class is designed primarily to hold values. Kotlin generates useful methods from primary-constructor properties, making equality comparisons and readable output convenient for simple domain records.', application: 'Use copy to create a revised value without changing the original binding. Keep the primary constructor focused on fields that participate in the value identity and generated behavior.', caution: 'copy is shallow: a mutable list inside the copied value can still refer to the same list. Prefer immutable collections or copy nested mutable data deliberately.', code: 'data class LessonProgress(val topicId: String, val done: Boolean)\nval next = current.copy(done = true)' },
      { heading: 'Depend on small interfaces', explanation: 'An interface names behavior that different implementations can provide. Code that accepts an interface can be tested with a small substitute and can avoid depending directly on a concrete storage or network class.', application: 'Keep interfaces small and tied to a real boundary, such as loading a lesson or saving progress. Implementations should preserve the contract so callers do not need implementation-specific checks.', caution: 'An interface for every class adds ceremony without necessarily improving design. Introduce abstraction when it clarifies change, collaboration, or testing rather than as an automatic rule.', code: 'interface ProgressStore {\n    fun save(topicId: String, done: Boolean)\n}' },
    ],
  },
  {
    id: 'kt2-t3', level: 2, order: 3, title: 'Collections, transformations, and error handling',
    summary: 'Choose collection types, transform data with standard operations, and handle expected failures explicitly.',
    nextStep: 'Apply Kotlin idioms to APIs, state models, and reusable operations.',
    subject: 'collections and failure paths in application code', reason: 'collections express groups of data while explicit errors keep invalid outcomes visible',
    syntax: 'List and Set describe common read-only collection interfaces, and map/filter transform values',
    caution: 'a read-only collection interface does not guarantee that no other reference can mutate the backing collection',
    facts: [
      'List preserves element order and allows repeated values.',
      'Set represents distinct elements, while Map associates keys with values.',
      'map transforms each element and filter keeps elements that meet a predicate.',
      'Expected failure can be represented as a result value or a documented exception.',
    ],
    sections: [
      { heading: 'Select the collection by meaning', explanation: 'A List represents ordered elements, a Set represents distinct elements, and a Map associates keys with values. Choosing by the domain meaning helps readers understand the operations that should be valid.', application: 'Use the read-only collection interfaces for APIs that should not expose mutation. Create mutable implementations inside a component only when updates are required, and avoid leaking mutable references across boundaries.', caution: 'Read-only in Kotlin means that this reference does not offer mutating methods; it does not prove that no other reference can alter the same underlying collection.', code: 'val lessons: List<String> = listOf("Values", "Functions")\nval byId: Map<String, Int> = mapOf("kt1-t1" to 1)' },
      { heading: 'Transform data with intent', explanation: 'Operations such as map and filter create a readable transformation from one collection to another. Other operations like any, all, and find answer questions without requiring a manual loop for common cases.', application: 'Use a pipeline when each stage has a clear purpose and the intermediate data remains understandable. Choose names for lambda parameters when it improves clarity, especially with nested transformations.', caution: 'Repeated transformations can allocate additional collections and obscure performance costs for large inputs. Measure only when performance matters, and prefer a clear sequence before optimizing.', code: 'val completedTitles = lessons\n    .filter { it.completed }\n    .map { it.title }' },
      { heading: 'Represent failure deliberately', explanation: 'Parsing, file access, and remote operations can fail for reasons outside a function’s control. Decide whether callers should handle an exception or inspect a result that makes success and failure explicit.', application: 'Catch only errors you can meaningfully handle, and preserve useful context when reporting a failure. Validate input close to the boundary where it enters the program, then keep internal assumptions simple.', caution: 'A broad catch that returns a success-shaped default makes failures difficult to diagnose. Do not ignore exceptions or replace invalid data with a plausible value without an explicit product rule.', code: 'val parsed = input.toIntOrNull()\nif (parsed == null) {\n    println("Enter a whole number")\n}' },
    ],
  },
  {
    id: 'kt3-t1', level: 3, order: 1, title: 'Extensions, sealed types, and Kotlin idioms',
    summary: 'Add focused extension syntax and model finite outcomes with sealed hierarchies and exhaustive when expressions.',
    nextStep: 'Use structured concurrency to coordinate work that may suspend.',
    subject: 'Kotlin language features that make APIs expressive', reason: 'idiomatic syntax is valuable when it makes behavior more explicit rather than merely shorter',
    syntax: 'extension functions use a receiver before the function name and sealed types describe restricted alternatives',
    caution: 'an extension does not alter the target class or override a real member with the same signature',
    facts: [
      'An extension function adds call-site syntax but does not modify the extended class.',
      'Extension resolution is static and is based on the declared type at the call site.',
      'A sealed hierarchy restricts its direct subtypes and supports exhaustive when handling.',
      'Scope functions differ in receiver style and in the value returned from the lambda.',
    ],
    sections: [
      { heading: 'Keep extensions small and discoverable', explanation: 'An extension function is declared outside a class but can be called with receiver syntax. It improves call-site readability for a focused operation without changing the original type or its source code.', application: 'Place extensions near the feature or type they support and use names that describe behavior. A small string formatter or domain-specific predicate can be easier to reuse than a utility call with an unrelated receiver.', caution: 'Extensions are resolved statically, so a member function takes precedence and an extension cannot access private internals. Avoid assuming that extension syntax changes runtime dispatch.', code: 'fun String.initials(): String =\n    trim().split(Regex("\\\\s+")).mapNotNull { it.firstOrNull()?.uppercase() }.joinToString("")' },
      { heading: 'Represent finite outcomes', explanation: 'A sealed class or sealed interface can describe a restricted set of result types. This is useful for states such as loading, success, and failure when each case carries different information.', application: 'Handle the alternatives with a when expression and let the compiler report an unhandled case where the hierarchy is exhaustive. Give each state enough data for a caller to respond without hidden lookups.', caution: 'Do not turn every open-ended domain into a sealed hierarchy. It is most useful when the set of alternatives is intentionally controlled and when callers benefit from exhaustive handling.', code: 'sealed interface LoadState\ndata object Loading : LoadState\ndata class Loaded(val count: Int) : LoadState\ndata class Failed(val message: String) : LoadState' },
      { heading: 'Choose scope functions deliberately', explanation: 'Kotlin scope functions such as let, run, with, apply, and also execute a block with an object as context. They differ in whether the object is an argument or receiver and what the block returns.', application: 'Select a function based on the value needed afterward and the desired receiver name. One clear scope function can reduce temporary variables, while ordinary local variables are often clearer for multi-step logic.', caution: 'Nested scope functions can make it unclear which object a lambda refers to. Avoid excessive chaining and use explicit names or a normal block when context is not obvious.', code: 'val normalized = input.trim().lowercase()\nval result = normalized.takeIf { it.isNotEmpty() }' },
    ],
  },
  {
    id: 'kt3-t2', level: 3, order: 2, title: 'Coroutines, suspension, cancellation, and Flow',
    summary: 'Understand suspending functions, structured coroutine scopes, cancellation, and asynchronous streams.',
    nextStep: 'Build a small feature and verify its behavior with tests and a reproducible build.',
    subject: 'asynchronous Kotlin work using coroutines and Flow', reason: 'non-blocking work should remain cancellable and owned by a clear lifecycle',
    syntax: 'suspend marks a function that may suspend, while coroutine builders launch work in a scope',
    caution: 'suspending does not automatically mean background-thread execution or safe blocking behavior',
    facts: [
      'A suspend function can suspend and resume without necessarily blocking its thread.',
      'A coroutine should be launched in a scope tied to the lifetime of the work.',
      'Cancellation is cooperative and should be allowed to propagate through child work.',
      'Flow is a stream abstraction that is cold by default and runs when collected.',
    ],
    sections: [
      { heading: 'Understand suspension versus blocking', explanation: 'A suspend function can pause at a suspension point and later resume without blocking a thread while it waits. It must be called from another suspend function or a coroutine builder.', application: 'Use suspend APIs for operations designed to cooperate with coroutines, such as repository calls backed by a supported client. Keep dispatcher choices and blocking operations explicit in the layer that owns execution policy.', caution: 'The suspend modifier does not move work to another thread. CPU-heavy or blocking calls may still occupy a thread unless the library and dispatcher are chosen correctly.', code: 'suspend fun loadTitle(id: String): String {\n    return repository.fetchTitle(id)\n}' },
      { heading: 'Give work a lifecycle', explanation: 'Structured concurrency ties child coroutines to a parent scope. When the scope is cancelled, its children are expected to stop cooperatively, which prevents work from outliving the feature that started it.', application: 'Use a lifecycle-aware scope provided by the application framework or explicitly manage a scope in a component with a clear close operation. Await or observe failures instead of launching detached work without ownership.', caution: 'Global or untracked scopes make cancellation, error reporting, and tests harder. Do not launch work in a scope whose lifetime is longer than the data or screen it serves.', code: 'suspend fun refresh() {\n    val latest = repository.fetchLatest()\n    repository.store(latest)\n}' },
      { heading: 'Collect streams responsibly', explanation: 'Flow represents a sequence of values that can be collected asynchronously. A cold flow generally starts its upstream work for each collection, and cancellation follows the collector unless operators change the behavior.', application: 'Use flow operators to express transformations and error handling near the stream. In UI code, collect from a lifecycle-aware API so work stops when the consumer is no longer active.', caution: 'A Flow is not automatically shared or cached. Multiple collectors may repeat upstream work, so choose a sharing strategy only when the application requires it and define its scope.', code: 'fun observeTitles(): Flow<List<String>> =\n    repository.observeLessons().map { lessons -> lessons.map { it.title } }' },
    ],
  },
  {
    id: 'kt3-t3', level: 3, order: 3, title: 'Testing, Gradle workflow, and a Kotlin project',
    summary: 'Organize a small Kotlin project, write focused tests, and review build and dependency behavior.',
    nextStep: 'Apply the course concepts in a local project and document the target and setup steps.',
    subject: 'a Kotlin project built and verified with local tools', reason: 'repeatable tests and build instructions make behavior easier to review and reproduce',
    syntax: 'Gradle tasks compile project sources and tests, while assertions compare actual behavior with expectations',
    caution: 'a passing unit test does not prove correctness for every platform, integration, or production environment',
    facts: [
      'A Gradle build describes source sets, dependencies, plugins, and repeatable tasks.',
      'A unit test should check observable behavior with clear inputs and expected results.',
      'A fake or test double can isolate a unit from an external dependency.',
      'A browser display of code is not a substitute for compiling and testing a local project.',
    ],
    sections: [
      { heading: 'Make the build reproducible', explanation: 'A Gradle project records plugins, dependencies, and tasks in build configuration. The wrapper helps a team use the project’s declared Gradle version instead of relying on an arbitrary global installation.', application: 'Keep the JDK, Kotlin plugin, and target versions compatible, and use dependency versions intentionally. Review build output and commit configuration rather than generated build directories.', caution: 'An online dependency repository or plugin may be unavailable in an offline environment. Avoid claiming a clean build unless the required tools and dependencies were actually resolved.', code: './gradlew tasks\n./gradlew build' },
      { heading: 'Test behavior at useful boundaries', explanation: 'A focused unit test supplies an input and checks an observable outcome. Tests should describe behavior rather than duplicate implementation details, so internal refactoring can preserve the same contract.', application: 'Cover normal cases, boundary values, and invalid input where it affects the contract. Use a test double for external dependencies when the purpose is to verify one unit independently.', caution: 'A test can pass while production integration is broken if it mocks every boundary. Add integration checks for important adapters and keep the scope of each test clear.', code: 'class ScoreTest {\n    @Test\n    fun passingScoreHasPassLabel() {\n        assertEquals("pass", labelFor(75))\n    }\n}' },
      { heading: 'Finish with a small project', explanation: 'A small project brings modeling, functions, collections, errors, and tests together. Define a narrow user goal, represent its data, and build one path end to end before adding optional features.', application: 'Write setup instructions that name the target, JDK, build command, and test command. Check that another learner can follow the steps and understand which results were verified locally.', caution: 'Do not confuse a visible interface with a completed feature. A project is ready for review only when its key paths work, its limitations are stated, and failures are surfaced clearly.', code: 'data class PracticeItem(val title: String, val completed: Boolean)\nfun completedCount(items: List<PracticeItem>) = items.count { it.completed }' },
    ],
  },
];

function makeSection(plan: LessonPlan, section: SectionPlan, index: number): Section {
  const context = `For ${plan.subject}, begin with the requirement and identify the data or behavior that must be represented. ${section.explanation}`;
  const design = `${section.application} A helpful way to review this design is to ask what a caller can observe, what assumptions the code makes, and how those assumptions can be checked with a small example.`;
  const practice = `When practicing ${plan.title.toLowerCase()}, change one input at a time and compare the result with the intended behavior. ${section.caution} Keep the example small enough that the relationship between the source and its result remains visible.`;
  return {
    heading: section.heading,
    body: [
      { type: 'p', text: context },
      { type: 'code', code: section.code, caption: `${plan.title}: local Kotlin example ${index + 1}` },
      { type: 'p', text: design },
      { type: 'list', items: [
        `State the expected behavior for ${plan.subject}.`,
        'Use names and types that communicate the role of each value.',
        'Check normal, boundary, and invalid cases where they apply.',
      ] },
      { type: 'note', kind: 'tip', text: practice },
    ],
  };
}

const questionPrompts = [
  (title: string, fact: string) => `Which statement about ${title} is accurate: ${fact}`,
  (title: string, fact: string) => `A learner is reviewing ${title}. Which choice correctly explains this point: ${fact}`,
  (title: string, fact: string) => `Which practice matches this Kotlin guidance for ${title}: ${fact}`,
  (title: string, fact: string) => `What should a Kotlin developer expect in ${title}, given this rule: ${fact}`,
  (title: string, fact: string) => `Which explanation would help someone apply this point from ${title}: ${fact}`,
];

const distractors = [
  'It makes every value mutable and removes static type checking.',
  'It automatically executes Kotlin source code inside this browser page.',
  'It removes the need to validate inputs or test program behavior.',
];

function makeQuiz(plan: LessonPlan): Question[] {
  return plan.facts.flatMap((fact, factIndex) => questionPrompts.map((prompt, promptIndex) => {
    const number = factIndex * questionPrompts.length + promptIndex + 1;
    const answer = ([0, 1, 2, 3] as const)[(number - 1) % 4];
    const options: [string, string, string, string] = answer === 0
      ? [fact, distractors[0], distractors[1], distractors[2]]
      : answer === 1
        ? [distractors[0], fact, distractors[1], distractors[2]]
        : answer === 2
          ? [distractors[0], distractors[1], fact, distractors[2]]
          : [distractors[0], distractors[1], distractors[2], fact];
    return {
      id: `${plan.id}-q${String(number).padStart(2, '0')}`,
      kind: (['concept', 'trace', 'debug', 'practical'] as const)[(number - 1) % 4],
      difficulty: ([1, 2, 3] as const)[(number - 1) % 3],
      question: prompt(plan.title, fact),
      options,
      answer,
      explanation: fact,
    };
  }));
}

export const KOTLIN_TOPICS: Topic[] = plans.map((plan) => ({
  id: plan.id,
  language: 'kotlin',
  level: plan.level,
  order: plan.order,
  title: plan.title,
  summary: plan.summary,
  minutes: 35,
  objectives: [
    `Explain the main ideas behind ${plan.subject}.`,
    `Use Kotlin syntax to practice ${plan.title.toLowerCase()}.`,
    `Identify common assumptions and failure cases in a local Kotlin project.`,
    'Describe how to verify the example without assuming browser execution.',
  ],
  intro: [
    `${plan.title} introduces a practical part of Kotlin programming. ${plan.reason[0].toUpperCase()}${plan.reason.slice(1)}. A good implementation begins by understanding the requirement, choosing a clear representation, and checking the behavior with representative inputs.`,
    `Kotlin combines concise syntax with static types and platform-specific tooling. ${plan.caution[0].toUpperCase()}${plan.caution.slice(1)}. The examples in this course are study material: this application does not provide a Kotlin compiler, so use a local Kotlin/JVM or other suitable project to compile and run them.`,
  ],
  sections: plan.sections.map((section, index) => makeSection(plan, section, index + 1)),
  examples: plan.sections.slice(0, 2).map((section, index) => ({
    id: `${plan.id}-e${index + 1}`,
    title: index === 0 ? 'Read the core idea' : 'Apply the idea locally',
    description: `Review a Kotlin example related to ${plan.title.toLowerCase()}, then explain its behavior before compiling it.`,
    code: section.code,
    runnable: false,
    requires: 'A local Kotlin project with a compatible JDK and Kotlin compiler; this app only displays the example.',
  })),
  mistakes: [
    {
      title: 'Assuming the example runs in this page',
      wrong: 'Treating displayed Kotlin source as output verified by the browser.',
      fix: 'Compile and run the example in a local Kotlin project with the correct target.',
      explanation: 'This course presents manual practice and does not include an in-browser Kotlin runtime.',
    },
    {
      title: 'Skipping edge cases',
      wrong: 'Checking only one typical input and assuming every other case behaves the same.',
      fix: 'Test a normal case, a boundary case, and an invalid or absent value when relevant.',
      explanation: 'Explicit edge-case checks help reveal assumptions in control flow, types, and external inputs.',
    },
    {
      title: 'Choosing syntax before understanding behavior',
      wrong: 'Adding a language feature because it is concise without confirming the contract.',
      fix: 'Describe the expected behavior first, then select the simplest Kotlin construct that expresses it.',
      explanation: 'Readable code is code whose assumptions and effects are clear to its callers.',
    },
  ],
  exercises: [
    {
      id: `${plan.id}-ex1`,
      title: `Practice ${plan.title.toLowerCase()}`,
      prompt: `Create a small local Kotlin program that demonstrates this lesson's main idea: ${plan.facts[0]}`,
      starterCode: `fun main() {\n    // Practice: ${plan.title}\n}`,
      interactive: false,
      expectedOutput: 'A result that demonstrates the lesson objective.',
      hint: `Start with a simple example of ${plan.subject}, then test one boundary case.`,
      solution: `fun main() {\n    println("${plan.title}")\n}`,
    },
    {
      id: `${plan.id}-ex2`,
      title: 'Explain and test a boundary case',
      prompt: `Write a local test or short example for ${plan.subject}. Explain what should happen for an ordinary input and one boundary or invalid input.`,
      starterCode: `fun main() {\n    // Add a normal case and a boundary case.\n}`,
      interactive: false,
      expectedOutput: 'The example should make both expected cases clear.',
      hint: `Use the caution from this lesson: ${plan.caution}`,
      solution: `fun main() {\n    println("Check the expected behavior for ${plan.subject}.")\n}`,
    },
  ],
  summaryPoints: [
    plan.facts[0],
    plan.facts[1],
    plan.facts[2],
    'Compile and verify Kotlin examples locally; the Academy does not run them in the browser.',
  ],
  nextStep: plan.nextStep,
  quiz: makeQuiz(plan),
  glossary: [
    { term: 'Kotlin', definition: 'A statically typed programming language with JVM, JavaScript, and native targets.', category: 'Language features' },
    { term: 'Compiler', definition: 'A tool that translates source code for a selected target and reports diagnostics.', category: 'Tooling' },
    { term: 'Type inference', definition: 'The compiler determines a value type from its context or initializer.', category: 'Types' },
    { term: 'Null safety', definition: 'Language and type-system features that make nullable values explicit.', category: 'Types' },
    { term: 'Coroutine', definition: 'A unit of asynchronous work that can suspend and resume within a managed scope.', category: 'Concurrency' },
  ],
}));

export const KOTLIN_ALL_IDS = Object.keys(KOTLIN_OUTLINE);
export const kotlinTopicIdsForLevel = (level: number): string[] =>
  KOTLIN_ALL_IDS.filter((id) => id.startsWith(`kt${level}-`));
