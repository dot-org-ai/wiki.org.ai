/**
 * WikidataClient - Main client class for interacting with Wikidata via ParqueDB
 * @module client
 */
import { LRUCache, CacheKeys } from './cache.js';
import { WikidataApiError, WikidataTimeoutError, WikidataNetworkError, WikidataValidationError, } from './errors.js';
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
    baseUrl;
    apiKey;
    _defaultLanguage;
    timeout;
    fetch;
    cache;
    maxBatchSize;
    useLocalStorage;
    localStoragePath;
    retryConfig;
    customHeaders;
    userAgent;
    // Batch request queue for automatic batching
    batchQueue = [];
    batchTimer = null;
    batchDelay = 10; // ms to wait before executing batch
    constructor(options) {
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
        }
        else {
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
    async request(path, options = {}) {
        const { method = 'GET', body, cacheKey, skipCache, cacheTtl, headers = {}, signal } = options;
        // Check cache for GET requests
        if (method === 'GET' && cacheKey && this.cache && !skipCache) {
            const cached = this.cache.get(cacheKey);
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
        const requestHeaders = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': this.userAgent,
            ...this.customHeaders,
            ...headers,
        };
        if (this.apiKey) {
            requestHeaders['Authorization'] = `Bearer ${this.apiKey}`;
        }
        let lastError;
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
                    let errorBody;
                    let errorMessage = response.statusText;
                    let errorCode;
                    try {
                        errorBody = await response.json();
                        if (typeof errorBody === 'object' && errorBody !== null) {
                            const eb = errorBody;
                            errorMessage = eb.message ?? errorMessage;
                            errorCode = eb.code;
                        }
                    }
                    catch {
                        // Ignore JSON parse errors
                    }
                    // Retry on 5xx errors and 429 (rate limit)
                    if ((response.status >= 500 || response.status === 429) &&
                        attempt < this.retryConfig.maxRetries) {
                        lastError = new WikidataApiError(errorMessage, response.status, errorCode, errorBody);
                        await this.delay(this.calculateBackoff(attempt));
                        continue;
                    }
                    throw new WikidataApiError(errorMessage, response.status, errorCode, errorBody);
                }
                const data = (await response.json());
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
            }
            catch (error) {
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
    async getEntity(id, options) {
        if (!id) {
            throw new WikidataValidationError('Entity ID is required', 'id');
        }
        const cacheKey = CacheKeys.entity(id);
        try {
            const response = await this.request(`/entity/${id}`, {
                ...options,
                cacheKey,
            });
            return response.data;
        }
        catch (error) {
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
     *
     * @example
     * ```typescript
     * const entities = await client.getEntities(['Q42', 'Q76', 'Q5']);
     * entities.forEach((entity, id) => {
     *   console.log(`${id}: ${entity.labels.en.value}`);
     * });
     * ```
     */
    async getEntities(ids, options) {
        if (!ids.length) {
            return new Map();
        }
        // Deduplicate IDs
        const uniqueIds = [...new Set(ids)];
        // Check cache first
        const result = new Map();
        const uncachedIds = [];
        if (this.cache && !options?.skipCache) {
            for (const id of uniqueIds) {
                const cached = this.cache.get(CacheKeys.entity(id));
                if (cached) {
                    result.set(id, cached);
                }
                else {
                    uncachedIds.push(id);
                }
            }
        }
        else {
            uncachedIds.push(...uniqueIds);
        }
        // All found in cache
        if (uncachedIds.length === 0) {
            return result;
        }
        // Batch the uncached IDs
        const batches = [];
        for (let i = 0; i < uncachedIds.length; i += this.maxBatchSize) {
            batches.push(uncachedIds.slice(i, i + this.maxBatchSize));
        }
        // Fetch batches in parallel
        const batchResults = await Promise.all(batches.map(async (batchIds) => {
            const params = new URLSearchParams();
            params.set('ids', batchIds.join(','));
            const response = await this.request(`/entities?${params}`, options);
            return response.data.entities;
        }));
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
    queueEntityLookup(id, options) {
        // Check cache first
        if (this.cache && !options?.skipCache) {
            const cached = this.cache.get(CacheKeys.entity(id));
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
    async executeBatch() {
        this.batchTimer = null;
        if (this.batchQueue.length === 0) {
            return;
        }
        const queue = this.batchQueue;
        this.batchQueue = [];
        // Collect all IDs
        const allIds = new Set();
        for (const request of queue) {
            for (const id of request.ids) {
                allIds.add(id);
            }
        }
        try {
            const entities = await this.getEntities(Array.from(allIds));
            // Resolve all pending requests
            for (const request of queue) {
                const result = new Map();
                for (const id of request.ids) {
                    const entity = entities.get(id);
                    if (entity) {
                        result.set(id, entity);
                    }
                }
                request.resolve(result);
            }
        }
        catch (error) {
            // Reject all pending requests
            for (const request of queue) {
                request.reject(error);
            }
        }
    }
    /**
     * Get the API base URL
     */
    getBaseUrl() {
        return this.baseUrl;
    }
    /**
     * Get the default language
     */
    getDefaultLanguage() {
        return this._defaultLanguage;
    }
    /**
     * Set the default language
     */
    setDefaultLanguage(language) {
        this._defaultLanguage = language;
    }
    /**
     * Check if the client is authenticated
     */
    isAuthenticated() {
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
    clearCache() {
        this.cache?.clear();
    }
    /**
     * Prune expired cache entries
     */
    pruneCache() {
        return this.cache?.prune() ?? 0;
    }
    /**
     * Health check
     *
     * @returns Health status and version
     */
    async healthCheck() {
        const response = await this.request('/health');
        return response.data;
    }
    /**
     * Calculate exponential backoff delay
     */
    calculateBackoff(attempt) {
        const delay = Math.min(this.retryConfig.baseDelay * Math.pow(2, attempt), this.retryConfig.maxDelay);
        // Add jitter to prevent thundering herd
        return delay + Math.random() * 1000;
    }
    /**
     * Delay for a specified duration
     */
    delay(ms) {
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
export function createClient(baseUrl, options) {
    return new WikidataClient({ baseUrl, ...options });
}
// Re-export error classes for convenience
export { WikidataApiError, WikidataTimeoutError, WikidataNetworkError, WikidataValidationError };
//# sourceMappingURL=client.js.map