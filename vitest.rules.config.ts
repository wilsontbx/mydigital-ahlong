import { defineConfig } from 'vitest/config';

/** Security-rule tests: run against the Firestore emulator via `npm run test:rules` (needs Java). */
export default defineConfig({
  test: {
    include: ['rules/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
