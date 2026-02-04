/**
 * WikidataClient - Main client class for interacting with Wikidata via ParqueDB
 * @module client
 */

import type { WikidataEntity } from '@wiki.org.ai/types';
import { LRUCache, CacheKeys, type CacheOptions } from './cache.js';
import {
  WikidataApiError,
  WikidataTimeoutError,
  WikidataNetworkError,
  WikidataValidationError,
} from './errors.js';

/**
 * Maximum allowed batch size for batch operations.
 * Requests exceeding this limit will be rejected to prevent DoS attacks.
 */
export const MAX_BATCH_SIZE = 100;

/**
 * Client configuration options
 */
export interface WikidataClientOptions {
  /** Base URL of the API (e.g., 'https://wiki.org.ai') */
  baseUrl: string;
  /** API key for authentication (optional) */
  apiKey?: string;
  /** Default language for labels and descriptions (default: 'en') */
  defaultLanguage?: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Custom fetch implementation for environments without native fetch */
  fetch?: typeof globalThis.fetch;
  /** Cache configuration */
  cache?: CacheOptions | false;
  /** Maximum batch size for entity lookups (default: 50) */
  maxBatchSize?: number;
  /** Whether to use local ParqueDB storage instead of remote API */
  useLocalStorage?: boolean;
  /** Path to local ParqueDB data directory (for local mode) */
  localStoragePath?: string;
  /** Retry configuration */
  retry?: {
    /** Maximum number of retry attempts (default: 3) */
    maxRetries?: number;
    /** Base delay between retries in ms (default: 1000) */
    baseDelay?: number;
    /** Maximum delay between retries in ms (default: 10000) */
    maxDelay?: number;
  };
  /** Custom headers to include in all requests */
  headers?: Record<string, string>;
  /** User agent string */
  userAgent?: string;
}

/**
 * Request options for API calls
 */
export interface RequestOptions {
  /** Override default language */
  language?: string;
  /** Additional headers */
  headers?: Record<string, string>;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
  /** Override default timeout */
  timeout?: number;
  /** Skip cache for this request */
  skipCache?: boolean;
  /** Custom cache TTL for this request */
  cacheTtl?: number;
}

/**
 * API response wrapper
 */
export interface ApiResponse<T> {
  /** Response data */
  data: T;
  /** Response headers */
  headers: Headers;
  /** HTTP status code */
  status: number;
  /** Whether the response was served from cache */
  fromCache: boolean;
}

/**
 * Batch request configuration
 */
interface BatchRequest<T> {
  ids: string[];
  resolve: (value: Map<string, T>) => void;
  reject: (error: Error) => void;
  options?: RequestOptions;
}

/**
 * WikidataClient class - The main entry point for interacting with the Wikidata API
 *
 * @example
 * ```typescript
 * const client = new WikidataClient({
 *   baseUrl: 'https://wiki.org.ai',
 *   defaultLanguage: 'en',
 *   cache: { maxSize: 1000, defaultTtl: 60000 }
 * });
 *
 * const entity = await client.getEntity('Q42');
 * console.log(entity?.labels.en.value); // Douglas Adams
 * ```
 */
export class WikidataClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private _defaultLanguage: string;
  private readonly timeout: number;
  private readonly fetch: typeof globalThis.fetch;
  private readonly cache: LRUCache<unknown> | null;
  private readonly maxBatchSize: number;
  private readonly useLocalStorage: boolean;
  private readonly localStoragePath?: string;
  private readonly retryConfig: Required<NonNullable<WikidataClientOptions['retry']>>;
  private readonly customHeaders: Record<string, string>;
  private readonly userAgent: string;

  // Batch request queue for automatic batching
  private batchQueue: BatchRequest<WikidataEntity>[] = [];
  private batchTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly batchDelay = 10; // ms to wait before executing batch

  constructor(options: WikidataClientOptions) {
    // Validate required options
    if (!options.baseUrl) {
      throw new WikidataValidationError('baseUrl is required', 'baseUrl');
    }

    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.apiKey = options.apiKey;
    this._defaultLanguage = options.defaultLanguage ?? 'en';
    this.timeout = options.timeout ?? 30000;
    this.fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.maxBatchSize = options.maxBatchSize ?? 50;
    this.useLocalStorage = options.useLocalStorage ?? false;
    this.localStoragePath = options.localStoragePath;
    this.customHeaders = options.headers ?? {};
    this.userAgent = options.userAgent ?? 'WikidataClient/1.0';

    // Initialize cache
    if (options.cache === false) {
      this.cache = null;
    } else {
      this.cache = new LRUCache(options.cache);
    }

    // Set retry configuration with defaults
    this.retryConfig = {
      maxRetries: options.retry?.maxRetries ?? 3,
      baseDelay: options.retry?.baseDelay ?? 1000,
      maxDelay: options.retry?.maxDelay ?? 10000,
    };
  }

  /**
   * Make an API request with retry logic and caching
   *
   * @param path - API endpoint path
   * @param options - Request options
   * @returns API response
   * @internal
   */
  async request<T>(
    path: string,
    options: RequestOptions & { method?: string; body?: unknown; cacheKey?: string } = {}
  ): Promise<ApiResponse<T>> {
    const { method = 'GET', body, cacheKey, skipCache, cacheTtl, headers = {}, signal } = options;

    // Check cache for GET requests
    if (method === 'GET' && cacheKey && this.cache && !skipCache) {
      const cached = this.cache.get(cacheKey) as T | undefined;
      if (cached !== undefined) {
        return {
          data: cached,
          headers: new Headers(),
          status: 200,
          fromCache: true,
        };
      }
    }

    const url = `${this.baseUrl}${path}`;
    const timeoutMs = options.timeout ?? this.timeout;

    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': this.userAgent,
      ...this.customHeaders,
      ...headers,
    };

    if (this.apiKey) {
      requestHeaders['Authorization'] = `Bearer ${this.apiKey}`;
    }

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await this.fetch(url, {
          method,
          headers: requestHeaders,
          body: body ? JSON.stringify(body) : undefined,
          signal: signal ?? controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          let errorBody: unknown;
          let errorMessage = response.statusText;
          let errorCode: string | undefined;

          try {
            errorBody = await response.json();
            if (typeof errorBody === 'object' && errorBody !== null) {
              const eb = errorBody as Record<string, unknown>;
              errorMessage = (eb.message as string) ?? errorMessage;
              errorCode = eb.code as string | undefined;
            }
          } catch {
            // Ignore JSON parse errors
          }

          // Retry on 5xx errors and 429 (rate limit)
          if (
            (response.status >= 500 || response.status === 429) &&
            attempt < this.retryConfig.maxRetries
          ) {
            lastError = new WikidataApiError(
              errorMessage,
              response.status,
              errorCode,
              errorBody
            );
            await this.delay(this.calculateBackoff(attempt));
            continue;
          }

          throw new WikidataApiError(errorMessage, response.status, errorCode, errorBody);
        }

        const data = (await response.json()) as T;

        // Cache successful GET responses
        if (method === 'GET' && cacheKey && this.cache && !skipCache) {
          this.cache.set(cacheKey, data, cacheTtl);
        }

        return {
          data,
          headers: response.headers,
          status: response.status,
          fromCache: false,
        };
      } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof WikidataApiError) {
          throw error;
        }

        if (error instanceof Error) {
          if (error.name === 'AbortError') {
            throw new WikidataTimeoutError(timeoutMs);
          }

          // Retry on network errors
          if (attempt < this.retryConfig.maxRetries) {
            lastError = new WikidataNetworkError(error.message, error);
            await this.delay(this.calculateBackoff(attempt));
            continue;
          }

          throw new WikidataNetworkError(error.message, error);
        }

        throw new WikidataNetworkError('Unknown network error');
      }
    }

    // Should not reach here, but throw last error if we do
    throw lastError ?? new WikidataNetworkError('Request failed after retries');
  }

  /**
   * Get a single entity by ID
   *
   * @param id - Entity ID (e.g., 'Q42')
   * @param options - Request options
   * @returns The entity or null if not found
   *
   * @example
   * ```typescript
   * const entity = await client.getEntity('Q42');
   * if (entity) {
   *   console.log(entity.labels.en.value); // Douglas Adams
   * }
   * ```
   */
  async getEntity(id: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    if (!id) {
      throw new WikidataValidationError('Entity ID is required', 'id');
    }

    const cacheKey = CacheKeys.entity(id);

    try {
      const response = await this.request<WikidataEntity>(`/entity/${id}`, {
        ...options,
        cacheKey,
      });
      return response.data;
    } catch (error) {
      if (error instanceof WikidataApiError && error.isNotFound()) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Get multiple entities by IDs with automatic batching
   *
   * @param ids - Array of entity IDs
   * @param options - Request options
   * @returns Map of entity ID to entity
   * @throws WikidataValidationError if batch size exceeds MAX_BATCH_SIZE
   *
   * @example
   * ```typescript
   * const entities = await client.getEntities(['Q42', 'Q76', 'Q5']);
   * entities.forEach((entity, id) => {
   *   console.log(`${id}: ${entity.labels.en.value}`);
   * });
   * ```
   */
  async getEntities(
    ids: string[],
    options?: RequestOptions
  ): Promise<Map<string, WikidataEntity>> {
    if (!ids.length) {
      return new Map();
    }

    // Validate batch size to prevent DoS attacks
    if (ids.length > MAX_BATCH_SIZE) {
      throw new WikidataValidationError(
        `Batch size exceeds maximum of ${MAX_BATCH_SIZE}`,
        'ids',
        ids.length
      );
    }

    // Deduplicate IDs
    const uniqueIds = [...new Set(ids)];

    // Check cache first
    const result = new Map<string, WikidataEntity>();
    const uncachedIds: string[] = [];

    if (this.cache && !options?.skipCache) {
      for (const id of uniqueIds) {
        const cached = this.cache.get(CacheKeys.entity(id)) as WikidataEntity | undefined;
        if (cached) {
          result.set(id, cached);
        } else {
          uncachedIds.push(id);
        }
      }
    } else {
      uncachedIds.push(...uniqueIds);
    }

    // All found in cache
    if (uncachedIds.length === 0) {
      return result;
    }

    // Batch the uncached IDs
    const batches: string[][] = [];
    for (let i = 0; i < uncachedIds.length; i += this.maxBatchSize) {
      batches.push(uncachedIds.slice(i, i + this.maxBatchSize));
    }

    // Fetch batches in parallel
    const batchResults = await Promise.all(
      batches.map(async (batchIds) => {
        const params = new URLSearchParams();
        params.set('ids', batchIds.join(','));

        const response = await this.request<{ entities: Record<string, WikidataEntity> }>(
          `/entities?${params}`,
          options
        );

        return response.data.entities;
      })
    );

    // Merge results and cache
    for (const batchResult of batchResults) {
      for (const [id, entity] of Object.entries(batchResult)) {
        result.set(id, entity);
        if (this.cache && !options?.skipCache) {
          this.cache.set(CacheKeys.entity(id), entity, options?.cacheTtl);
        }
      }
    }

    return result;
  }

  /**
   * Queue entity lookup for automatic batching
   * This is useful when making many individual entity lookups that can be batched
   *
   * @param id - Entity ID
   * @param options - Request options
   * @returns Promise that resolves to the entity or null
   * @internal
   */
  queueEntityLookup(id: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    // Check cache first
    if (this.cache && !options?.skipCache) {
      const cached = this.cache.get(CacheKeys.entity(id)) as WikidataEntity | undefined;
      if (cached) {
        return Promise.resolve(cached);
      }
    }

    return new Promise((resolve, reject) => {
      this.batchQueue.push({
        ids: [id],
        resolve: (map) => resolve(map.get(id) ?? null),
        reject,
        options,
      });

      // Schedule batch execution
      if (!this.batchTimer) {
        this.batchTimer = setTimeout(() => this.executeBatch(), this.batchDelay);
      }
    });
  }

  /**
   * Execute queued batch requests
   * @internal
   */
  private async executeBatch(): Promise<void> {
    this.batchTimer = null;

    if (this.batchQueue.length === 0) {
      return;
    }

    const queue = this.batchQueue;
    this.batchQueue = [];

    // Collect all IDs
    const allIds = new Set<string>();
    for (const request of queue) {
      for (const id of request.ids) {
        allIds.add(id);
      }
    }

    try {
      const entities = await this.getEntities(Array.from(allIds));

      // Resolve all pending requests
      for (const request of queue) {
        const result = new Map<string, WikidataEntity>();
        for (const id of request.ids) {
          const entity = entities.get(id);
          if (entity) {
            result.set(id, entity);
          }
        }
        request.resolve(result);
      }
    } catch (error) {
      // Reject all pending requests
      for (const request of queue) {
        request.reject(error as Error);
      }
    }
  }

  /**
   * Get the API base URL
   */
  getBaseUrl(): string {
    return this.baseUrl;
  }

  /**
   * Get the default language
   */
  getDefaultLanguage(): string {
    return this._defaultLanguage;
  }

  /**
   * Set the default language
   */
  setDefaultLanguage(language: string): void {
    this._defaultLanguage = language;
  }

  /**
   * Check if the client is authenticated
   */
  isAuthenticated(): boolean {
    return !!this.apiKey;
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return this.cache?.getStats() ?? null;
  }

  /**
   * Clear the cache
   */
  clearCache(): void {
    this.cache?.clear();
  }

  /**
   * Prune expired cache entries
   */
  pruneCache(): number {
    return this.cache?.prune() ?? 0;
  }

  /**
   * Health check
   *
   * @returns Health status and version
   */
  async healthCheck(): Promise<{ status: string; version: string }> {
    const response = await this.request<{ status: string; version: string }>('/health');
    return response.data;
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoff(attempt: number): number {
    const delay = Math.min(
      this.retryConfig.baseDelay * Math.pow(2, attempt),
      this.retryConfig.maxDelay
    );
    // Add jitter to prevent thundering herd
    return delay + Math.random() * 1000;
  }

  /**
   * Delay for a specified duration
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/**
 * Create a client instance with default options
 *
 * @param baseUrl - API base URL
 * @param options - Additional client options
 * @returns WikidataClient instance
 *
 * @example
 * ```typescript
 * const client = createClient('https://wiki.org.ai', {
 *   defaultLanguage: 'de',
 *   timeout: 60000
 * });
 * ```
 */
export function createClient(
  baseUrl: string,
  options?: Omit<WikidataClientOptions, 'baseUrl'>
): WikidataClient {
  return new WikidataClient({ baseUrl, ...options });
}

// Re-export error classes for convenience
export { WikidataApiError, WikidataTimeoutError, WikidataNetworkError, WikidataValidationError };
