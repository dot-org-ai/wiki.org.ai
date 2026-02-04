import { defineConfig } from 'vitest/config';
import path from 'path';

/**
 * E2E tests are controlled by the RUN_E2E environment variable:
 * - RUN_E2E=true  - Include E2E tests in the test run
 * - RUN_E2E=false - Exclude E2E tests (default)
 * - Not set       - Exclude E2E tests, but they can still be run explicitly
 *
 * To run only E2E tests: RUN_E2E=true npx vitest --config vitest.e2e.config.ts
 * To include E2E in all tests: RUN_E2E=true npx vitest
 */
const includeE2E = process.env.RUN_E2E?.toLowerCase() === 'true' || process.env.RUN_E2E === '1';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: includeE2E ? [] : ['src/__tests__/e2e.test.ts'],
    testTimeout: includeE2E ? 60000 : 30000, // Longer timeout for E2E
    hookTimeout: includeE2E ? 60000 : 30000,
  },
  resolve: {
    alias: {
      '@dotdo/cache': path.resolve(__dirname, '../../../org-ai-core/packages/cache/dist/index.js'),
      '@dotdo/client': path.resolve(__dirname, '../../../org-ai-core/packages/client/dist/index.js'),
    },
  },
});
