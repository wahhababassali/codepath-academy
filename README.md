# CodePath Academy

A free Java learning platform: lessons, quizzes, a real Java editor, glossary, starter projects, progress tracking and achievements.
Built by **Wahhab Abdulai Ali**, Computer Science student at Nanjing University of Information Science and Technology (NUIST), China.

> **Status: full curriculum.** All 35 lessons (6 levels) are written, with 702 quiz questions and 860 unique glossary entries. See `TEST_REPORT.md` for exactly what has and has not been tested.

The site opens on a home page (animated globe, previews, learning path). The dashboard is at `#/dashboard` and shows performance analytics (score trend, skills radar, activity heatmap, level progress, weak topics). The Java editor (`#/editor`) has a toolbar, program tabs and a result pane. **Challenges** (`#/challenge`) has two ways to play. **Live match** (needs Firebase): one player schedules a quiz race or coding challenge, picks a start time and up to 10 players, and shares the 8-character match code, a link, or sends an invite to a friend's friend code. Everyone joins a lobby, a countdown starts the same questions for all players at once, and a scoreboard updates live. **Play by codes** works without Firebase: you swap a challenge code and a result code with a friend by hand. The globe uses `d3-geo` and the public-domain `world-atlas` data, all bundled, so it works offline.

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

Firebase Auth does not work from a `file://` page, so the standalone HTML opened by double-click always uses local mode. Host it over https (Firebase Hosting, Netlify, GitHub Pages) to use cloud accounts.

## Java editor

Code runs on the public Wandbox API (https://wandbox.org), which compiles and runs real OpenJDK. Nothing is simulated. Your program must be one file with a class named `Main`. If the service is unreachable the editor says so instead of showing fake output. No API key is needed or stored. Set `VITE_WANDBOX_URL` to use another Wandbox-compatible server.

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

`npm run build:livefake` makes a test-only build in which the live-match database is replaced by a fake that works between browser tabs. It is only used for automated testing.

## Class resources (from your course)
The sidebar item **Class resources** (`#/class`) holds the material from your Java class: chapter 9, 10 and 11 quizzes (113 questions), 10 programming exercises and the ShopV1.0 / V2.0 / V2.1 projects. Content lives in `src/content/classwork/` (`ch9.ts`, `ch10.ts`, `ch11.ts`, `tasks.json`). To add more, add questions to a chapter file or a task to `scripts/authoring/classwork/` and regenerate `tasks.json` (needs a JDK; each solution is compiled and run to produce its expected output).

## Your social links (About page)
Open `src/content/social.ts` and paste your Instagram, LinkedIn and GitHub URLs between the quotes. Until a link is added its icon shows as a disabled button; once added it becomes a real link that opens in a new tab.

## Feedback and star ratings
The sidebar item **Feedback** (`#/feedback`) lets signed-in students give 1-5 stars, pick a topic and write a comment. In the online (Firebase) version each message is saved in the Firestore collection `feedback`; read it in the Firebase console (Firestore Database, `feedback`). The app itself cannot read other people's feedback. In the single-file version feedback stays in the visitor's own browser. **Publish the updated `firestore.rules`** before going live, or sending feedback will be refused.
