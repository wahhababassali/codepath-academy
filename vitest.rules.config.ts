import { defineConfig } from 'vitest/config';

// Only for the Firestore rules tests. They need the Firestore emulator, so they are NOT part of `npm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['rules-tests/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
