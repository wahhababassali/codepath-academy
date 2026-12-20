# Test report (what was actually run)

## Passed here
- TypeScript strict type check: no errors.
- Unit tests (vitest): 16/16 pass (quiz shuffling keeps the right answer for all 702 questions, scoring and weak areas, runner result handling, streaks, achievements, search, sign-up validation).
- Content validator with real JDK 21: 492 Java programs (all runnable examples, exercise solutions, project solutions, "run on your computer" socket and server examples, and every "verified output" quiz answer) for all 35 topics compile and produce the stated output; answer keys balanced; each topic has 20+ questions and 15+ glossary entries, and no glossary term is repeated across topics. Only a style warning remains: in many questions the correct option is also the longest.
- Production build and single-file standalone build succeed (standalone is about 2.3 MB).
- Browser walkthrough (Playwright, Chromium, standalone file): 132/132 checks pass. It covers navigation, curriculum, lesson content, completing a lesson and earning an achievement, the editor's honest error, a full 20-question quiz with deliberate wrong answers (score and missed-question list exactly right), retake, glossary filters and search, global search, projects, About page facts, local-mode account page, and no horizontal scroll at 360px on every page. One real bug was found and fixed (long Java-version label overflowed on phones).

- Home page (landing): opens first, the globe canvas draws and rotates, the 14 country chips update the caption, every home link opens a real page, "Start learning" opens Lesson 1, and there is no horizontal scroll at 390px.

## NOT tested (could not be, from the build environment)
- Library-based reference examples (Spring Boot, JDBC drivers, JPA, SLF4J, JMH) cannot run in the online editor and were reviewed but not executed; they are labelled as reference examples in each lesson.
- Git commands in the Git lesson are shown as text and were not executed here.
- Live Java execution through Wandbox from this build environment (blocked here). The user confirmed on their own phone browser that code runs; the in-app preview pane blocks it.
- Firebase sign-up/sign-in and Firestore reads/writes, and deployment of firestore.rules.
- Google Fonts loading (falls back to system fonts offline).
- Real phones, Safari and Firefox (this includes how smoothly the home-page globe animates on a phone, and the reduced-motion setting).

## Not yet built
- Nothing from the lesson plan: 35 of 35 lessons, 702 questions and 860 glossary entries are in.
- Placeholders: the project file ("nso file") you mentioned has not been received.

## Dashboard, editor and challenge update
- Unit tests (Vitest): 26 pass, including analytics maths, challenge code round-trips and tampering, identical questions for both players from the same seed, verdict rules and win/loss counting.
- Browser checks added: editor tabs (add, switch, keep code, close, survive reload), examples menu, theme toggle, Input/Result tabs; dashboard analytics sections, empty state, charts drawn after a real quiz; challenge create, play, result code, bad-code rejection, verdict, second browser opening the invite link; no horizontal scroll at 390px on the new pages.
- Fixed: class names on the home page leaked into the Learn and Progress pages (level cards tilted on hover and overflowed on phones).
- Not tested: the editor's Run against the real Wandbox service from the test sandbox (no internet there; the error path was tested). A real two-device match was simulated with two browser sessions and a hand-built result code, not two people.
- Limits: challenges are not live, are not verified by a server, and both players need the same version of the site.
- Login/sign-up page (`#/auth`, split layout with a rotating globe): browser checks for the drawn globe, tab switch, show/hide password, caption arrows and no sideways scroll at 390px. Google, Apple and Facebook sign-in are not offered (not implemented); "Continue as a guest" is.
- Registration is required before studying: every study page (dashboard, lessons, quizzes, editor, glossary, projects, challenges, progress, search) sends a signed-out visitor to the login page and returns them to the page they asked for after signing in. Home and About stay public. There is no guest mode any more. Checked in the browser, including a second visitor opening a challenge link and registering first.
- Languages page (`#/courses`, also a section on the home page): Java is available; Python, JavaScript, C++, C#, Kotlin, Go and SQL are shown as "Coming soon" cards that are not links and have no lessons. Checked in the browser (137/137 checks now).

## Live matches rebuild and Firestore fixes (this round)
- Cause of the "progress not saved" banner: the old rule for `users/{uid}/completed/{topicId}` checked the document id for reads as well as writes. The app loads that whole collection in one query, and Firestore refuses such a query when the rule depends on the id, so loading progress failed with `permission-denied`. Reads no longer depend on the id (writes still do). I could not run this against a real Firestore from here: it is a reading of the rules and of Firestore's documented behaviour, so please confirm it on your project.
- Live matches were rebuilt: any number of players (2 to 10) in one room found by a code, a scheduled start with a shared countdown, a live scoreboard, host controls (start now, change time, end match), a calendar file, and invites sent to a friend code that show up as a banner on the friend's pages. The old one-against-one `matches` collection is no longer used or allowed by the rules.
- Smoothness fixes: the old screen re-subscribed to Firestore on every update; the new one keeps one listener for the room and one for the players, keeps the question list stable while scores change, and prevents a finished player from starting the quiz again by mistake.
- Tests run: 34 unit tests (code parsing, friend codes, phases, joining limits, ranking and ties, calendar file); the 140-check browser walkthrough; and a 21-check browser test with four simulated players (create, join, full-match refusal, invite by friend code, start together, live progress, finish, end, scoreboard). The multi-player test used an in-browser fake database, not real Firestore.
- Not tested: anything against your real Firebase project (sign-up, the published rules, real-time sync between two real devices). The new rules were checked for balanced syntax only.

## Visual redesign (Learn, Lesson, Glossary and page banners)
- New shared banner on every page except login and home, level-coloured Learn cards with progress, redesigned lesson pages (hero, checklist objectives, numbered sections, icon callouts, window-style code blocks, example/mistake/exercise bands, outline sidebar on wide screens, reading-progress bar), and a Glossary that shows 40 terms at a time with "Show more".
- Run: typecheck, 34 unit tests, the browser walkthrough (140/140, updated for the new markup and the chunked glossary), the multi-user live test (21/21), and desktop and phone screenshots (no horizontal scroll at 390px on Learn, Lesson, Glossary, Projects, Progress, About). Dark mode was not re-screenshotted after this change.

## Class resources (chapters 9-11, programming tasks, ShopV projects)
- Source: eight scanned PDFs from the class platform. Text was read by OCR and checked against the page images where it was unclear. The scan cut some questions across page breaks; 11 of them were rebuilt from the visible parts and are marked as such in their explanations. Chapter 9 has all 43 questions, chapter 10 all 27, chapter 11 has 43 of 45 (question 29's text is completely cut off in the scan, and one more is still missing); those were left out instead of guessed. Where the scan showed the platform's correct answer it was used; for chapter 10 (no answer key shown) answers were worked out and the code-based ones run on a real JDK.
- Run: every code-based quiz answer (static counters, pass-by-value, equals overload vs override, constructor order, ArrayList behaviour, string/StringBuilder output, compile errors) was run or compiled on a real JDK. All 13 programming tasks: the solution was compiled and run, and its output is the expected output the editor checks. Browser test of the new pages (30/30, desktop and 390px phone). Not run: the online Java compiler from this sandbox.
- Not copied: your own submitted answers. Solutions and the `toString` format of the Shop projects are written for this site, because the assignment does not fix them.

## Feedback page and About page update
- Feedback page (star rating, topic, comment, earlier feedback list): browser test 19/19 at desktop and 390px (star required, rating wording, send, thank-you, list, no sideways scroll, no page errors). The About page's creator card no longer shows a photo; the social icons are disabled buttons until links are added to `src/content/social.ts`.
- Not tested: saving feedback to real Firestore (the sandbox blocks it). The new `feedback` rule has not been run against the real project.

## AI helper, plain-language cards and reading mode (latest round)

- Type check clean; 41 unit tests pass (7 new ones cover `api/chat.ts`: method check, input validation, missing key, request shape sent to Gemini, mapped errors, per-caller rate limit, key never returned).
- Browser test of the chat bubble (35 checks, Playwright, desktop and phone): hidden on home and sign-in, drag with mouse and touch, edge snapping, saved position, clamped after resize, opens/closes, Escape, 500-character limit, typing indicator, code blocks with Copy, HTML in replies shown as plain text, error messages for 429/500/404/offline, error text not sent back to the AI, history kept for the session, bottom sheet on phones, no sideways scroll.
- Smoke test of the single-file build (18 checks, desktop and 390px): all 35 lessons show the nutshell card, picture and reading switch; Short/Full works and is remembered; every main page loads; About wording unchanged; no sideways scroll.
- **Not tested:** a real call to Google's Gemini API (this environment cannot reach it and has no key) and real Firebase sign-in. The server code was tested against a stand-in for Gemini. Please try one question online after adding `GEMINI_API_KEY`.

## Python course, Stage 1 (Level 1)
- `npm run validate:python`: 7 lessons, 130 programs run on real Python 3.13, all outputs match.
- `tsc -b`, 41 unit tests, `build`, `build:standalone`: pass.
- Browser smoke (standalone, Wandbox stubbed): Python path page, lessons 1/4/7, run button, quiz, search, editor Python tab: all pass, no page errors.
- Not tested: real Wandbox Python call (compiler name chosen from the live list, fallback `cpython-3.12.7`).

## Python course, Stage 2 (Level 2)
- `npm run validate:python`: 13 lessons, 267 programs run on real Python 3.13, all outputs match.
- tsc, 41 tests, both builds and the browser smoke test pass again.

## Python course, Stage 3 (Level 3)
- `npm run validate:python`: 19 lessons, 376 programs run on real Python 3.13, all outputs match.
- tsc, 41 tests, both builds and the browser smoke test pass again.

## Python course, Stage 4 (Level 4)
- `npm run validate:python`: 25 lessons, all outputs match real Python 3.13.
- tsc, 41 tests, both builds and the browser smoke test pass again.

## Python course, Stage 5 (Level 5)
- `npm run validate:python`: 31 lessons, 589 programs run on real Python 3.13, all outputs match.
- Network lessons (web requests, pip) use code blocks plus runnable stand-ins (no network in the editor sandbox).
- tsc, 41 tests, both builds and the browser smoke test pass again.

## Python course, Stage 6 (Level 6) — course complete
- `npm run validate:python`: 35 lessons, 644 programs run on real Python 3.13, all outputs match.
- Browser (standalone, 390 px wide): all 35 lessons and 35 quiz pages render, no page errors, no horizontal scroll. Path page, run button (Wandbox stubbed), search and editor tab pass.
- tsc, 41 tests, builds pass.
- Not tested: real Wandbox Python call; real Gemini; real Firebase.

## JavaScript course, Stage 1 (Level 1)
- `npm run validate:js`: 7 lessons, 159 programs run on real Node.js 22, all outputs match.
- Real browser (Chromium, standalone build): all 62 lesson examples and exercise solutions were run in the editor's Web Worker, and every output matched the lesson text. Syntax error, runtime error, timers, network switched off and the 5-second stop were checked by hand.
- 48 unit tests (7 new, for the worker), `tsc -b` and all three builds pass. Java and Python tabs still load.
- Not tested: real Wandbox (Java, Python), real Gemini, real Firebase.

## JavaScript course, Stage 2 (Level 2)
- `npm run validate:js`: 13 lessons, 304 programs on real Node.js 22, all outputs match. Also run with three different time zones (Los Angeles, Kolkata, Auckland): same result, so the date lessons do not depend on the learner's time zone.
- Real browser (Chromium, standalone build): all 116 lesson examples and exercise solutions matched in the editor's worker. All 26 lesson and quiz pages open at 390 px wide with no errors and no sideways scroll.
- 48 unit tests, tsc, builds, Python smoke tests pass.

## JavaScript course, Stage 3 (Level 3)
- `npm run validate:js`: 19 lessons, 408 programs on real Node.js 22, all outputs match (also in a second time zone).
- Real browser (Chromium, standalone build): all 157 lesson examples and exercise solutions matched in the editor's worker. All 38 lesson and quiz pages open at 390 px wide with no errors and no sideways scroll.
- 48 unit tests, tsc, builds, Python smoke tests pass.

## JavaScript course, Stage 4 (Level 4)
- `npm run validate:js`: 25 lessons, 501 programs on real Node.js 22, all outputs match.
- The editor now prints class instances like the browser console (`Point { x: 1 }`); one new unit test covers it (49 tests in all).
- Real browser (Chromium, standalone build): all 194 lesson examples and exercise solutions matched in the editor's worker. All 50 lesson and quiz pages open at 390 px wide with no errors and no sideways scroll.
- tsc, builds, Python smoke tests pass.
