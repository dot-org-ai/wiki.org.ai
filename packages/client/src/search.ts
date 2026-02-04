/**
 * Search and autocomplete operations for the Wikidata client
 * @module search
 */

import type { WikidataClient, RequestOptions, ApiResponse } from './client.js';
import { CacheKeys } from './cache.js';
import { WikidataValidationError } from './errors.js';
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

/**
 * Search operations class
 *
 * @example
 * ```typescript
 * const search = new SearchOperations(client);
 *
 * // Basic search
 * const results = await search.search('albert einstein');
 *
 * // Search with filters
 * const humans = await search.search('einstein', {
 *   language: 'en',
 *   types: ['Q5'], // humans only
 *   limit: 10
 * });
 *
 * // Autocomplete
 * const suggestions = await search.autocomplete('einst', {
 *   language: 'en',
 *   limit: 5
 * });
 * ```
 */
// Type for internal client with request method
interface InternalClient extends WikidataClient {
  request<T>(
    path: string,
    options?: RequestOptions & { method?: string; body?: unknown; cacheKey?: string }
  ): Promise<ApiResponse<T>>;
}

export class SearchOperations {
  private readonly internalClient: InternalClient;

  constructor(private client: WikidataClient) {
    this.internalClient = client as unknown as InternalClient;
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
  async search(query: string, options?: SearchOptions): Promise<SearchResponse> {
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

    const response = await this.internalClient.request<{
      results: SearchResult[];
      total: number;
      continuation?: string;
      suggestion?: string;
    }>(`/search?${params}`, {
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
  async autocomplete(
    prefix: string,
    options?: AutocompleteOptions
  ): Promise<AutocompleteSuggestion[]> {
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

    const response = await this.internalClient.request<{
      suggestions: AutocompleteSuggestion[];
    }>(`/autocomplete?${params}`, {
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
  async findByLabel(
    label: string,
    options?: { language?: string; type?: EntityType; types?: string[] }
  ): Promise<WikidataEntity[]> {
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
    const exactMatches = response.results.filter(
      (r) => r.label.toLowerCase() === label.toLowerCase()
    );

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
  async searchWithCorrection(
    query: string,
    options?: SearchOptions
  ): Promise<{
    results: SearchResponse;
    correction?: { original: string; corrected: string };
  }> {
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
  async searchInCategory(
    query: string,
    categoryId: string,
    options?: Omit<SearchOptions, 'types'>
  ): Promise<SearchResponse> {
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
  async getPopular(options?: {
    type?: EntityType;
    types?: string[];
    limit?: number;
    language?: string;
  }): Promise<WikidataEntity[]> {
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

    const response = await this.internalClient.request<{
      entities: WikidataEntity[];
    }>(`/popular?${params}`);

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
  async searchWithFacets(
    query: string,
    facets: Record<string, string[]>,
    options?: SearchOptions
  ): Promise<SearchResponse & { facetCounts?: Record<string, Record<string, number>> }> {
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

    const response = await this.internalClient.request<{
      results: SearchResult[];
      total: number;
      continuation?: string;
      facetCounts?: Record<string, Record<string, number>>;
    }>(`/search/faceted?${params}`, options);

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
  async getQuerySuggestions(prefix: string, limit = 5): Promise<string[]> {
    if (!prefix || prefix.length < 2) {
      return [];
    }

    const params = new URLSearchParams();
    params.set('prefix', prefix.trim());
    params.set('limit', String(Math.min(limit, 10)));

    const response = await this.internalClient.request<{
      suggestions: string[];
    }>(`/search/suggestions?${params}`);

    return response.data.suggestions;
  }
}

/**
 * Create search operations for a client
 *
 * @param client - WikidataClient instance
 * @returns SearchOperations instance
 */
export function createSearchOperations(client: WikidataClient): SearchOperations {
  return new SearchOperations(client);
}
