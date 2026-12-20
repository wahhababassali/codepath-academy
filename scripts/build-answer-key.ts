// Generates api/_data/answerKey.json, the server-side answer key used to grade quizzes in api/award-xp.ts.
// Run: npx vite-node scripts/build-answer-key.ts   (a test fails if the committed key is out of date)
import { writeFileSync } from 'node:fs';
import { buildAnswerKey } from '../api/_lib/answerKeyBuild';

writeFileSync('api/_data/answerKey.json', `${JSON.stringify(buildAnswerKey())}\n`);
console.log('answer key written');
