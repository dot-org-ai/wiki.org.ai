/// <reference types="@cloudflare/vitest-pool-workers" />

declare module 'cloudflare:test' {
  interface ProvidedEnv {
    CACHE: KVNamespace;
    ASSETS: Fetcher;
    ENVIRONMENT: string;
    ASSETS_BASE_URL: string;
    RATE_LIMITER?: RateLimiter;
  }
}
