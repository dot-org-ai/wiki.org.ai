import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
  test: {
    globals: true,
    // Run tests sequentially to avoid parallel worker isolation issues
    fileParallelism: false,
    poolOptions: {
      workers: {
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: {
          // KV namespace bindings for tests
          kvNamespaces: ['CACHE'],
          // Environment variables
          bindings: {
            ENVIRONMENT: 'test',
            ASSETS_BASE_URL: 'https://wiki.org.ai/data',
          },
          // Compatibility settings matching wrangler.jsonc
          compatibilityDate: '2025-09-01',
          compatibilityFlags: ['nodejs_compat'],
        },
      },
    },
    include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.spec.ts', 'src/__tests__/**'],
    },
  },
});
