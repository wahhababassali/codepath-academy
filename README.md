# CodePath Academy

YA free multi-course learning platform: Java, Python, JavaScript, C++, MySQL, C#, Kotlin and Go learning paths, quizzes, course glossaries, progress tracking and achievements.
Built by **Wahhab Abdulai Ali**, Computer Science student at Nanjing University of Information Science and Technology (NUIST), China.

> **Java curriculum:** all 35 lessons (6 levels) are written, with 702 quiz questions and 860 unique glossary entries. Five additional courses provide three levels of manual-practice lessons. See `TEST_REPORT.md` for exactly what has and has not been tested.

The site opens on a home page (animated globe, previews, learning path). The dashboard is at `#/dashboard` and shows performance analytics (score trend, skills radar, activity heatmap, level progress, weak topics). The code editor (`#/editor`) supports all eight course languages, with language-specific files, starter code and syntax highlighting; runtime availability varies by language. **Challenges** (`#/challenge`) supports course-specific quiz races. **Live match** (needs Firebase): one player schedules a quiz race or coding challenge, picks a start time and up to 10 players, and shares the 8-character match code, a link, or sends an invite to a friend's friend code. Everyone joins a lobby, a countdown starts the same questions for all players at once, and a scoreboard updates live. **Play by codes** works without Firebase: you swap a challenge code and a result code with a friend by hand. The globe uses `d3-geo` and the public-domain `world-atlas` data, all bundled, so it works offline.

The site defaults to dark mode. Use the sun/moon control in the header to switch to the white-and-green light theme; your choice is saved in this browser.

## Run it on Windows (PowerShell + VS Code)

1. Install Node.js 20 or newer from nodejs.org.
2. Open the project folder in VS Code, then open a terminal (Terminal > New Terminal, PowerShell).
3. ```powershell
   npm install
   Copy-Item .env.example .env.local
   npm run dev
   ```
4. Open the address it prints (normally http://localhost:5173).

Other commands: `npm run build` (production build into `dist/`), `npm run build:standalone` (one self-contained `dist-standalone/index.html`), `npm test`, `npm run typecheck`, `npm run validate:content` (compiles and runs every Java example and answer with a real JDK; needs `javac` on your machine, or use `--no-java`).

## Firebase (accounts and cloud progress)

Without configuration the app runs in **local mode**: progress lives only in your browser, and new account creation is disabled because local mode cannot verify email addresses. To use real cloud accounts:

1. In the Firebase console open your project, then Build > Authentication > Sign-in method, and enable **Email/Password**.
2. Build > Firestore Database > Create database.
3. In Authentication > Templates, review the **Email address verification** email template.
4. Deploy the rules in `firestore.rules` (Firestore > Rules, paste and publish, or `firebase deploy --only firestore:rules`). They allow only verified users to read and write cloud data.
5. Authentication > Settings > Authorized domains: add the domain you host on.
6. Put your web config in `.env.local` (see `.env.example` for the variable names). These web config values are public identifiers, not secrets; the security comes from the rules above.
7. Authentication > Sign-in method: enable **Google** and **GitHub** for the matching sign-in buttons. GitHub requires an OAuth app; paste its client ID and secret into Firebase.

New Firebase sign-ups receive a verification email and cannot access the app or create a Firestore profile until verified and signed in. Firebase Auth does create a pending, unverified identity during sign-up; deferring even that identity until verification would require a trusted backend registration flow. Existing unverified accounts are sent a verification email when they attempt to sign in. The **Forgot password?** link sends a Firebase password-reset email.

Firebase Auth does not work from a `file://` page, so the standalone HTML opened by double-click always uses local mode. Deploy the site over HTTPS on the existing Vercel free tier to use cloud accounts.

## Code editor

Java and Python run through the public Wandbox API (https://wandbox.org); Java source must use a class named `Main`. JavaScript runs in a time-limited browser Web Worker. C++, C#, Kotlin, and Go select a stable compiler from Wandbox's public compiler list at runtime, when one is available. These Wandbox languages require internet access; the service may change or limit compiler availability. No API key is needed or stored. Set `VITE_WANDBOX_URL` to use another Wandbox-compatible server.

MySQL has syntax highlighting and SQL starter code, but this project has no SQL engine or MySQL server; the editor does not run queries. Do not treat its SQL editor as an execution environment.

## Project layout

- `src/content/topics/*.json` lessons, quizzes and glossary (schema in `src/types.ts`)
- `src/pages`, `src/components`, `src/lib` the React app
- `scripts/validate-content.mjs` content validator, `scripts/authoring/` authoring guide and helpers
- `firestore.rules` security rules

**Accounts are required:** visitors can see the home page and About page, but must register or sign in before lessons, quizzes, the editor and the rest. New accounts require Firebase email verification, so account creation is unavailable in local mode (the standalone file).

## Firebase setup (accounts, progress and live matches)

1. Put your six `VITE_FIREBASE_…` values in `.env.local` (see `.env.example`), then restart `npm run dev`.
2. Firebase console > Authentication > Sign-in method: turn on **Email/Password**.
3. Firebase console > Authentication > Templates: review the **Email address verification** email template.
4. Firebase console > Firestore Database > create a database, then **Rules**: paste the whole of `firestore.rules` and press **Publish**. Publish it again whenever you update the project; the current rules require verified email for cloud data.
5. If the site shows "Your progress could not be synced", the message under it says why. The most common cause is old rules that are not the ones in `firestore.rules`.

## Owner dashboard

The protected owner console is available at `#/owner`. It is not protected by a public password or a selectable registration role. Sign in with a normal verified Firebase account, then assign its UID the Firebase Authentication custom claim from a trusted machine that has the Firebase Admin SDK configured:

```js
await admin.auth().setCustomUserClaims(uid, { owner: true });
```

Never run this code in the browser or commit service-account credentials. The account must sign out and sign in again so Firebase refreshes the token, then open `/#/owner`. Deploy the updated `firestore.rules` before using owner operations.

This project uses the zero-budget architecture: no Firebase Admin SDK server, Cloud Functions, paid email provider or scheduled backup service is required. Student suspensions are application-level Firestore restrictions and do not disable the Firebase Authentication account. Automated email and scheduled physical backups are not enabled.

XP totals are calculated from immutable Firestore transaction records. **Student XP awards are currently paused** because the zero-budget client-only architecture cannot prove that a completion record reflects genuine work. The rules now restrict new XP transaction creation to the platform owner; existing transaction history remains readable. Certificate XP (150) remains disabled, as do student badge and leaderboard-score writes.

Client-writable completion and quiz records are not trusted proof; a trusted backend would be required to safely resume student awards. No such backend is added. XP totals are read from transaction records on the profile page rather than from a separately editable balance. These protections depend on deploying the current `firestore.rules`.

## Community and certificates

The verified-student community is available at `#/community`. Community posts, reports, owner-issued certificates and public certificate verification use Firestore collections in `firestore.rules`. Certificate verification links use `#/verify/<certificate-id>?code=<verification-code>` (see *Secure certificates* at the end of this file). Certificates exist for all eight courses (Java, Python, JavaScript, C++, MySQL, C#, Kotlin, Go). The My certificates page shows each course's eligibility (every lesson complete, every quiz passed at 70% or more, and one project for courses that have projects) and which certificates the platform owner has issued.

Without a `.env.local` Firebase configuration the app runs in local mode: accounts and progress stay in your browser, and XP and certificates show as unavailable.

Firestore rules tests (optional, need Java 11+): `npm i -D @firebase/rules-unit-testing firebase-tools`, then `npm run test:rules`.

`npm run build:livefake` makes a test-only build in which the live-match database is replaced by a fake that works between browser tabs. It is only used for automated testing.

## Class resources (from your course)
The sidebar item **Class resources** (`#/class`) holds the material from your Java class: chapter 9, 10 and 11 quizzes (113 questions), 10 programming exercises and the ShopV1.0 / V2.0 / V2.1 projects. Content lives in `src/content/classwork/` (`ch9.ts`, `ch10.ts`, `ch11.ts`, `tasks.json`). To add more, add questions to a chapter file or a task to `scripts/authoring/classwork/` and regenerate `tasks.json` (needs a JDK; each solution is compiled and run to produce its expected output).

## Your social links (About page)
Open `src/content/social.ts` and paste your Instagram, LinkedIn and GitHub URLs between the quotes. Until a link is added its icon shows as a disabled button; once added it becomes a real link that opens in a new tab.

## Feedback and star ratings
The sidebar item **Feedback** (`#/feedback`) lets signed-in students give 1-5 stars, pick a topic and write a comment. In the online (Firebase) version each message is saved in the Firestore collection `feedback`; read it in the Firebase console (Firestore Database, `feedback`). The app itself cannot read other people's feedback. In the single-file version feedback stays in the visitor's own browser. **Publish the updated `firestore.rules`** before going live, or sending feedback will be refused.

## AI tutor (chat bubble)

The yellow chat bubble answers questions about supported course languages and the site. It receives the selected course and current lesson as context. It uses Google's Gemini API through the existing server function (`api/chat.ts`), so your key is never sent to visitors' browsers; no separate paid infrastructure is added.

1. Get a free key at https://aistudio.google.com/apikey
2. **Online (Vercel):** Project > Settings > Environment Variables, add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, default `gemini-2.5-flash`), then redeploy.
3. **On your computer:** add `GEMINI_API_KEY=your-key` to `.env.local` and run `npm run dev`. The dev server answers `/api/chat` itself, so the bubble works locally too.
4. The single-file HTML (`npm run build:standalone`) has no server, so the bubble there says the assistant is only available on the online version.

Never put the key in a variable that starts with `VITE_`; those are public.

## Easier reading

Every lesson opens with an "In a nutshell" card (plain words and a picture; text lives in `src/content/plain.ts`, pictures in `src/components/Diagrams.tsx`). The reading switch under it has two modes: **Short** (main idea, code and tips; the rest sits behind "Explain it more") and **Full lesson**. The choice is remembered in the browser.

## Preview file demo login

The standalone HTML has no email service, so it ships one demo login (`demo@codepath.test` / `preview123`) to let you look around. The real site is unaffected: it still uses Firebase sign-up with email verification.

## Python course

CodePath now has a second course, **Python**, reached from the language cards (`/learn/python`). It has its own lessons, quizzes and progress.

- 35 lessons in 6 levels, **all written**. Lessons that have no file yet would show as "coming soon" (the outline is `PY_OUTLINE`).
- Lessons are JSON files in `src/content/python/topics/` (ids `py1-t1` …), same shape as the Java lessons. The outline is `PY_OUTLINE` in `src/content/python.ts`.
- The editor runs real Python through the public Wandbox service (`src/lib/runner.ts`, `runPython`). It needs internet.
- Check the lessons with `npm run validate:python`. It runs every example, exercise solution and "verified" quiz question on your local `python3` and compares the real output with the lesson text.
- **Not tested:** a real call to Wandbox for Python (the sandbox cannot reach it). Tested with a stand-in response and with local `python3`.

## JavaScript course

JavaScript is the third course (`/learn/javascript`).

- Plan: 35 lessons in 6 levels. **Levels 1–4 (25 lessons) are written**; the rest show as "coming soon". The outline is `JS_OUTLINE` in `src/content/javascript.ts`; lessons are JSON in `src/content/javascript/topics/` (ids `js1-t1` …).
- The editor runs JavaScript **in the learner's own browser** (a Web Worker, `runJavaScript` in `src/lib/runner.ts`). Nothing is sent to a server, so it works offline. Programs stop after 5 seconds. There is no `document`, and `fetch` is switched off. `prompt("question")` reads a line from the input box.
- Check the lessons with `npm run validate:js`. It runs every example, exercise solution and "verified" quiz question on real Node.js, using the same worker code the editor uses, and compares the real output with the lesson text.
- Language details (names, file names, labels) are in `src/lib/langs.ts`; all courses are registered in `src/content/courses.ts`.

## C++, MySQL, C#, Kotlin and Go courses

The C++, MySQL, C#, Kotlin and Go paths each contain nine lessons across three levels, with quizzes, examples, glossary entries and practical exercises. C++, C#, Kotlin, and Go can use a stable compiler listed by Wandbox; availability and actual execution are not guaranteed by the application. MySQL queries are not executable in the editor because no SQL engine is configured. Course lessons and exercises without a browser runtime remain available for local practice and self-assessment.

## Profile pictures

Profile pictures are resized in the browser to at most 256 × 256 pixels and compressed as JPEG to at most 100 KiB, then stored as a data URL in the user's existing Firestore profile document. Firebase Storage and external image hosts are not used. This increases profile-document read/write size and is intended for small deployments; it is not a substitute for dedicated image storage at scale. Private profile rules prevent showing another student's stored picture on public community surfaces.

## Server-side XP, AI tutor and public profiles (Vercel free tier + Firebase Spark)

### Required Vercel environment variables (server only; never prefix with `VITE_`)
| Variable | Purpose |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | Full JSON of a Firebase service-account key (Firebase Console → Project settings → Service accounts → Generate key). Used only by `api/*` through the Admin SDK. Without it `/api/award-xp` and `/api/chat` answer 503 and give nothing. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI tutor (already used). |
| `VITE_FIREBASE_*`, `VITE_WANDBOX_URL` | Public web config, unchanged. |

### `POST /api/award-xp`
Requires `Authorization: Bearer <Firebase ID token>` of a verified-email user. The uid comes from the verified token, never from the body.
Values are unchanged: Lesson 10, Quiz 20 (≥ 70 %), Exercise 15, Project 100, Streak 50, Certificate 0 (disabled).
Duplicates: the transaction id is deterministic (`uid-activity-course-topic-activity`, same as before) and is checked and created inside one Firestore transaction together with a per-user rate-limit document, so concurrent identical requests produce exactly one award. Limits: 20 requests/min and 400/day per user, 40 KB body.

| Award | How trustworthy |
| --- | --- |
| Quiz | **Server-graded.** The client sends the chosen option text per question; the server scores it against `api/_data/answerKey.json` (regenerate with `npx vite-node scripts/build-answer-key.ts`; a test fails if it is stale). The answer key is derived from public course content, so this stops forged scores, not a learner who looks up answers. |
| Lesson, Exercise, Project | **Not cheat-proof.** The server checks that the learner's own progress document exists and matches (written by the browser). A determined user can write that document. Plausibility only. |
| Streak | **Not cheat-proof.** Based on streak documents written by the browser; plausibility only. |

`firestore.rules` is unchanged for XP: browsers still cannot create `xpTransactions` unless they are the platform owner. The Admin SDK bypasses the rules, which is why this endpoint must stay small and validated.

### AI tutor (`/api/chat`)
Requires a Firebase ID token of a verified user (401 otherwise, 503 if the service account is missing, so it fails closed). Bodies over 12 KB, more than 10 messages, or messages over 500 characters are rejected. Limits are stored in Firestore (`rateLimits/chat-{uid}`: 12/min, 150/day per user) so every server instance shares them, plus a per-instance IP limit as a second layer. `GEMINI_API_KEY` is only read on the server.

### Public profiles
`publicProfiles/{uid}` holds `displayName`, a ≈64 px JPEG `thumb` (≤ 10,000 characters) and `updatedAt` only. Any verified user can read it, only the owner can write it. `users/{uid}` (email, bio, username, full picture) stays private. No Firebase Storage.

### Firebase CLI
`firebase.json` only points at `firestore.rules`. Publish manually with `firebase deploy --only firestore:rules --project <your-project>` (nothing here deploys automatically). **Republish the rules** to enable `publicProfiles` and the challenge `difficulty` field.

### MySQL
Stays quiz-only. All 18 MySQL exercises were run on sql.js (SQLite): 1 of 18 executes, the rest need MySQL-only syntax or tables that do not exist, and their expected output is a sentence, not a result set. Shipping a SQLite runner would mislead learners, so none was added (`src/lib/challengeCourses.test.ts` records this).

## Community upgrade (X-style feed)
- Data (all additive): `communityPosts` gains optional `courseId` and kinds `project`/`text`; comments gain optional `parentId` (one-level replies) and `likeCount`; new `follows/{follower}_{target}` (ids only), `users/{uid}/savedPosts/{postId}` (reference only), `communityReports` gains `category`/`postId`, and community notifications are written to `notifications/{uid}/items/{deterministicId}`.
- Counts: `likeCount` can only move by exactly ±1 in the same batch as the user's own like document (rules use `existsAfter`/`getAfter`). Comment totals and follower counts use `count()` queries. Popular = `likeCount` desc, then newest. Posts that predate counting may show a lower like count than their like documents.
- Share links: `#/community/post/<id>` opens the original post (sign-in required).
- **Manual:** republish `firestore.rules` and create the indexes in `firestore.indexes.json` (`firebase deploy --only firestore:rules,firestore:indexes`). Feeds show an index message until they exist. Nothing deploys automatically.

## Secure certificates (server-verified)

Certificates are issued and verified by one Vercel function, `POST /api/certificates`, using the Firebase Admin SDK. Browsers never read certificate verification data.

**Actions**

- `verify` (public): body `{action:'verify', id, code}`. Returns name, course, issue date, ID and status only when the code matches. A wrong code and an unknown ID give the identical `{status:'invalid'}`. A revoked certificate returns `{status:'revoked'}` only with the correct code. Rate limited (10/min and 60/hour per hashed caller IP, plus 30 wrong guesses/hour per certificate). Submitted codes are never logged.
- `issue` (owner only): body `{action:'issue', uid, courseId}` with a Firebase ID token. The token needs a verified email and the custom claim `owner: true`. The server re-checks eligibility from Firestore (all lessons, server-graded quiz passes, and a project for courses that have them), then writes the certificate, hashed code, one-per-student-per-course slot, owner activity log and student notification in one transaction. Duplicate or concurrent requests produce one certificate.
- `code` (certificate holder): creates a fresh verification code for printing. Only its scrypt hash (random salt) is stored, and the 5 most recent codes stay valid. The QR code and printed URL carry the code, never a hash.

**Firestore**

- `certificates/{id}`: `uid, studentName, courseName, issuedAt, issuedBy, revoked[, revokedAt]`. The ID is `CPA-` plus 24 random characters (120 bits). No code or hash is stored here.
- `certificateSecrets/{id}` and `certificateSlots/{uid}__{courseId}`: server only, denied to every browser.
- Rules: no anonymous reads, no unfiltered listing, students read only their own, nobody creates from a browser, owners may only revoke.

**Environment variables (Vercel, server only, never `VITE_`)**

- `FIREBASE_SERVICE_ACCOUNT`: the full service-account JSON, marked sensitive. If it is missing, the API answers 503 `unavailable` and does nothing else; it never falls back to weaker behaviour.
- The existing `VITE_FIREBASE_*` client variables are unchanged.

**Manual setup**

1. Give each platform owner the custom claim `owner: true` (they must sign out and in again).
2. Publish the updated `firestore.rules` yourself when you are ready. Nothing is deployed automatically.
3. Delete the old test certificates (predictable IDs, plain-text code field; the new API cannot verify them), then re-issue from the Owner dashboard.
4. To re-issue a revoked course certificate, delete both the certificate and its `certificateSlots/{uid}__{courseId}` document in Firebase.

`npm run dev` serves only the front end. To exercise `/api/*` locally use `vercel dev`; otherwise it works after deployment. `npm run test:rules` needs the Firebase emulator, and `npm test` uses an in-memory fake store, so neither proves the real Firebase integration.
