/**
 * Search and autocomplete operations for the Wikidata client
 * @module search
 */
import { CacheKeys } from './cache.js';
import { WikidataValidationError } from './errors.js';
export class SearchOperations {
    client;
    internalClient;
    constructor(client) {
        this.client = client;
        this.internalClient = client;
    }
    /**
     * Search for entities by label
     *
     * @param query - Search query string
     * @param options - Search options
     * @returns Search response with results
     *
     * @example
     * ```typescript
     * // Search for people named Einstein
     * const results = await search.search('einstein', {
     *   types: ['Q5'], // humans only
     *   limit: 10
     * });
     *
     * for (const result of results.results) {
     *   console.log(`${result.id}: ${result.label}`);
     * }
     * ```
     */
    async search(query, options) {
        if (!query || !query.trim()) {
            throw new WikidataValidationError('Search query is required', 'query');
        }
        const trimmedQuery = query.trim();
        const language = options?.language ?? this.client.getDefaultLanguage();
        const limit = Math.min(options?.limit ?? 10, 100);
        const params = new URLSearchParams();
        params.set('q', trimmedQuery);
        params.set('language', language);
        params.set('limit', String(limit));
        if (options?.type) {
            params.set('type', options.type);
        }
        if (options?.types?.length) {
            params.set('types', options.types.join(','));
        }
        if (options?.continuation) {
            params.set('continuation', options.continuation);
        }
        if (options?.searchDescriptions !== undefined) {
            params.set('searchDescriptions', String(options.searchDescriptions));
        }
        if (options?.searchAliases !== undefined) {
            params.set('searchAliases', String(options.searchAliases));
        }
        if (options?.strictMatch !== undefined) {
            params.set('strictMatch', String(options.strictMatch));
        }
        if (options?.includeDeprecated !== undefined) {
            params.set('includeDeprecated', String(options.includeDeprecated));
        }
        const cacheKey = CacheKeys.search(trimmedQuery, language, {
            type: options?.type,
            types: options?.types,
            limit,
            strictMatch: options?.strictMatch,
        });
        const response = await this.internalClient.request(`/search?${params}`, {
            ...options,
            cacheKey,
            // Short TTL for search results
            cacheTtl: 60000,
        });
        return {
            results: response.data.results,
            total: response.data.total,
            query: trimmedQuery,
            language,
            continuation: response.data.continuation,
            suggestion: response.data.suggestion,
        };
    }
    /**
     * Autocomplete suggestions for a partial query
     *
     * @param prefix - Partial search query
     * @param options - Autocomplete options
     * @returns Array of suggestions
     *
     * @example
     * ```typescript
     * // Get autocomplete suggestions for "einst"
     * const suggestions = await search.autocomplete('einst', { limit: 5 });
     *
     * for (const s of suggestions) {
     *   console.log(`${s.label} (${s.id})`);
     * }
     * ```
     */
    async autocomplete(prefix, options) {
        if (!prefix || prefix.length < 2) {
            return [];
        }
        const trimmedPrefix = prefix.trim();
        const language = options?.language ?? this.client.getDefaultLanguage();
        const limit = Math.min(options?.limit ?? 5, 20);
        const params = new URLSearchParams();
        params.set('prefix', trimmedPrefix);
        params.set('language', language);
        params.set('limit', String(limit));
        if (options?.type) {
            params.set('type', options.type);
        }
        if (options?.types?.length) {
            params.set('types', options.types.join(','));
        }
        const cacheKey = CacheKeys.autocomplete(trimmedPrefix, language);
        const response = await this.internalClient.request(`/autocomplete?${params}`, {
            ...options,
            cacheKey,
            // Very short TTL for autocomplete
            cacheTtl: 30000,
        });
        return response.data.suggestions;
    }
    /**
     * Find entities with exact label match
     *
     * @param label - Exact label to match
     * @param options - Search options
     * @returns Array of matching entities
     *
     * @example
     * ```typescript
     * // Find entities with exact label "Albert Einstein"
     * const entities = await search.findByLabel('Albert Einstein', {
     *   language: 'en',
     *   type: 'item'
     * });
     * ```
     */
    async findByLabel(label, options) {
        if (!label || !label.trim()) {
            return [];
        }
        const response = await this.search(label.trim(), {
            language: options?.language,
            type: options?.type,
            types: options?.types,
            strictMatch: true,
            limit: 10,
        });
        // Filter to exact matches (case-insensitive)
        const exactMatches = response.results.filter((r) => r.label.toLowerCase() === label.toLowerCase());
        if (exactMatches.length === 0) {
            return [];
        }
        // Fetch full entities
        const entities = await this.client.getEntities(exactMatches.map((r) => r.id));
        return Array.from(entities.values());
    }
    /**
     * Search with spelling correction
     *
     * @param query - Search query (may contain typos)
     * @param options - Search options
     * @returns Search results and correction info
     *
     * @example
     * ```typescript
     * const { results, correction } = await search.searchWithCorrection('einsetin');
     * if (correction) {
     *   console.log(`Did you mean: ${correction.corrected}?`);
     * }
     * ```
     */
    async searchWithCorrection(query, options) {
        const results = await this.search(query, options);
        if (results.suggestion && results.suggestion !== query) {
            return {
                results,
                correction: {
                    original: query,
                    corrected: results.suggestion,
                },
            };
        }
        return { results };
    }
    /**
     * Search within a specific category/type
     *
     * @param query - Search query
     * @param categoryId - Category/type entity ID (e.g., 'Q5' for humans)
     * @param options - Search options
     * @returns Search results filtered to the category
     *
     * @example
     * ```typescript
     * // Search for physicists named Einstein
     * const results = await search.searchInCategory('einstein', 'Q169470', {
     *   limit: 10
     * });
     * ```
     */
    async searchInCategory(query, categoryId, options) {
        return this.search(query, {
            ...options,
            types: [categoryId],
        });
    }
    /**
     * Get popular/trending entities
     *
     * @param options - Query options
     * @returns Array of popular entities
     *
     * @example
     * ```typescript
     * // Get popular humans
     * const popular = await search.getPopular({
     *   type: 'item',
     *   types: ['Q5'],
     *   limit: 10
     * });
     * ```
     */
    async getPopular(options) {
        const limit = Math.min(options?.limit ?? 10, 100);
        const language = options?.language ?? this.client.getDefaultLanguage();
        const params = new URLSearchParams();
        params.set('limit', String(limit));
        params.set('language', language);
        if (options?.type) {
            params.set('type', options.type);
        }
        if (options?.types?.length) {
            params.set('types', options.types.join(','));
        }
        const response = await this.internalClient.request(`/popular?${params}`);
        return response.data.entities;
    }
    /**
     * Search with faceted filters
     *
     * @param query - Search query
     * @param facets - Facet filters
     * @param options - Search options
     * @returns Search results with facet counts
     *
     * @example
     * ```typescript
     * const results = await search.searchWithFacets('einstein', {
     *   occupation: ['Q169470'], // physicist
     *   nationality: ['Q183'], // Germany
     * });
     * ```
     */
    async searchWithFacets(query, facets, options) {
        const params = new URLSearchParams();
        params.set('q', query.trim());
        params.set('language', options?.language ?? this.client.getDefaultLanguage());
        params.set('limit', String(Math.min(options?.limit ?? 10, 100)));
        // Add facet filters
        for (const [facetName, values] of Object.entries(facets)) {
            if (values.length > 0) {
                params.set(`facet.${facetName}`, values.join(','));
            }
        }
        const response = await this.internalClient.request(`/search/faceted?${params}`, options);
        return {
            results: response.data.results,
            total: response.data.total,
            query: query.trim(),
            language: options?.language ?? this.client.getDefaultLanguage(),
            continuation: response.data.continuation,
            facetCounts: response.data.facetCounts,
        };
    }
    /**
     * Get search suggestions based on popular queries
     *
     * @param prefix - Query prefix
     * @param limit - Maximum suggestions
     * @returns Array of suggested queries
     */
    async getQuerySuggestions(prefix, limit = 5) {
        if (!prefix || prefix.length < 2) {
            return [];
        }
        const params = new URLSearchParams();
        params.set('prefix', prefix.trim());
        params.set('limit', String(Math.min(limit, 10)));
        const response = await this.internalClient.request(`/search/suggestions?${params}`);
        return response.data.suggestions;
    }
}
/**
 * Create search operations for a client
 *
 * @param client - WikidataClient instance
 * @returns SearchOperations instance
 */
export function createSearchOperations(client) {
    return new SearchOperations(client);
}
//# sourceMappingURL=search.js.map