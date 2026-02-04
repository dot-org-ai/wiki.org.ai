/**
 * Search and autocomplete operations for the Wikidata client
 * @module search
 */
import type { WikidataClient, RequestOptions } from './client.js';
import type { WikidataEntity, EntityType } from '@wiki.org.ai/types';
/**
 * Search result item
 */
export interface SearchResult {
    /** Entity ID (e.g., 'Q42') */
    id: string;
    /** Label in the search language */
    label: string;
    /** Description in the search language */
    description: string | null;
    /** Aliases that matched the search query */
    matchedAliases: string[];
    /** Entity type ('item', 'property', or 'lexeme') */
    type: EntityType;
    /** Search relevance score (0-1) */
    score: number;
    /** Instance of types (for filtering) */
    instanceOf?: string[];
}
/**
 * Search response with pagination
 */
export interface SearchResponse {
    /** Array of search results */
    results: SearchResult[];
    /** Total number of matches (may be estimated for large result sets) */
    total: number;
    /** The original search query */
    query: string;
    /** Language used for the search */
    language: string;
    /** Continuation token for fetching more results */
    continuation?: string;
    /** Spelling correction suggestion */
    suggestion?: string;
}
/**
 * Search options
 */
export interface SearchOptions extends RequestOptions {
    /** Search language (default: client default language) */
    language?: string;
    /** Filter by entity type */
    type?: EntityType;
    /** Filter by instance of types (e.g., ['Q5'] for humans only) */
    types?: string[];
    /** Maximum number of results (default: 10, max: 100) */
    limit?: number;
    /** Continuation token from previous search */
    continuation?: string;
    /** Search in descriptions as well as labels */
    searchDescriptions?: boolean;
    /** Search in aliases as well as labels */
    searchAliases?: boolean;
    /** Require exact label match */
    strictMatch?: boolean;
    /** Include deprecated entities */
    includeDeprecated?: boolean;
}
/**
 * Autocomplete options
 */
export interface AutocompleteOptions extends RequestOptions {
    /** Search language (default: client default language) */
    language?: string;
    /** Filter by entity type */
    type?: EntityType;
    /** Filter by instance of types */
    types?: string[];
    /** Maximum number of suggestions (default: 5, max: 20) */
    limit?: number;
}
/**
 * Autocomplete suggestion
 */
export interface AutocompleteSuggestion {
    /** Entity ID */
    id: string;
    /** Label */
    label: string;
    /** Short description */
    description: string | null;
    /** Instance of types */
    instanceOf?: string[];
}
export declare class SearchOperations {
    private client;
    private readonly internalClient;
    constructor(client: WikidataClient);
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
    search(query: string, options?: SearchOptions): Promise<SearchResponse>;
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
    autocomplete(prefix: string, options?: AutocompleteOptions): Promise<AutocompleteSuggestion[]>;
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
    findByLabel(label: string, options?: {
        language?: string;
        type?: EntityType;
        types?: string[];
    }): Promise<WikidataEntity[]>;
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
    searchWithCorrection(query: string, options?: SearchOptions): Promise<{
        results: SearchResponse;
        correction?: {
            original: string;
            corrected: string;
        };
    }>;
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
    searchInCategory(query: string, categoryId: string, options?: Omit<SearchOptions, 'types'>): Promise<SearchResponse>;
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
    getPopular(options?: {
        type?: EntityType;
        types?: string[];
        limit?: number;
        language?: string;
    }): Promise<WikidataEntity[]>;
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
    searchWithFacets(query: string, facets: Record<string, string[]>, options?: SearchOptions): Promise<SearchResponse & {
        facetCounts?: Record<string, Record<string, number>>;
    }>;
    /**
     * Get search suggestions based on popular queries
     *
     * @param prefix - Query prefix
     * @param limit - Maximum suggestions
     * @returns Array of suggested queries
     */
    getQuerySuggestions(prefix: string, limit?: number): Promise<string[]>;
}
/**
 * Create search operations for a client
 *
 * @param client - WikidataClient instance
 * @returns SearchOperations instance
 */
export declare function createSearchOperations(client: WikidataClient): SearchOperations;
//# sourceMappingURL=search.d.ts.map