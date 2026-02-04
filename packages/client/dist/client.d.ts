/**
 * WikidataClient - Main client class for interacting with Wikidata via ParqueDB
 * @module client
 */
import type { WikidataEntity } from '@wiki.org.ai/types';
import { type CacheOptions } from './cache.js';
import { WikidataApiError, WikidataTimeoutError, WikidataNetworkError, WikidataValidationError } from './errors.js';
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
export declare class WikidataClient {
    private readonly baseUrl;
    private readonly apiKey?;
    private _defaultLanguage;
    private readonly timeout;
    private readonly fetch;
    private readonly cache;
    private readonly maxBatchSize;
    private readonly useLocalStorage;
    private readonly localStoragePath?;
    private readonly retryConfig;
    private readonly customHeaders;
    private readonly userAgent;
    private batchQueue;
    private batchTimer;
    private readonly batchDelay;
    constructor(options: WikidataClientOptions);
    /**
     * Make an API request with retry logic and caching
     *
     * @param path - API endpoint path
     * @param options - Request options
     * @returns API response
     * @internal
     */
    request<T>(path: string, options?: RequestOptions & {
        method?: string;
        body?: unknown;
        cacheKey?: string;
    }): Promise<ApiResponse<T>>;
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
    getEntity(id: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Get multiple entities by IDs with automatic batching
     *
     * @param ids - Array of entity IDs
     * @param options - Request options
     * @returns Map of entity ID to entity
     *
     * @example
     * ```typescript
     * const entities = await client.getEntities(['Q42', 'Q76', 'Q5']);
     * entities.forEach((entity, id) => {
     *   console.log(`${id}: ${entity.labels.en.value}`);
     * });
     * ```
     */
    getEntities(ids: string[], options?: RequestOptions): Promise<Map<string, WikidataEntity>>;
    /**
     * Queue entity lookup for automatic batching
     * This is useful when making many individual entity lookups that can be batched
     *
     * @param id - Entity ID
     * @param options - Request options
     * @returns Promise that resolves to the entity or null
     * @internal
     */
    queueEntityLookup(id: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Execute queued batch requests
     * @internal
     */
    private executeBatch;
    /**
     * Get the API base URL
     */
    getBaseUrl(): string;
    /**
     * Get the default language
     */
    getDefaultLanguage(): string;
    /**
     * Set the default language
     */
    setDefaultLanguage(language: string): void;
    /**
     * Check if the client is authenticated
     */
    isAuthenticated(): boolean;
    /**
     * Get cache statistics
     */
    getCacheStats(): import("@org.ai/cache").CacheStats | null;
    /**
     * Clear the cache
     */
    clearCache(): void;
    /**
     * Prune expired cache entries
     */
    pruneCache(): number;
    /**
     * Health check
     *
     * @returns Health status and version
     */
    healthCheck(): Promise<{
        status: string;
        version: string;
    }>;
    /**
     * Calculate exponential backoff delay
     */
    private calculateBackoff;
    /**
     * Delay for a specified duration
     */
    private delay;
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
export declare function createClient(baseUrl: string, options?: Omit<WikidataClientOptions, 'baseUrl'>): WikidataClient;
export { WikidataApiError, WikidataTimeoutError, WikidataNetworkError, WikidataValidationError };
//# sourceMappingURL=client.d.ts.map