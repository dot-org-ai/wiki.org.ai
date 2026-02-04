/**
 * Search API routes
 * GET /search?q=&lang=&type=&limit= - Search by label
 * GET /autocomplete?q=&lang=&limit= - Autocomplete suggestions
 */

import type { EntityType } from '@wiki.org.ai/types';
import type {
  Env,
  SearchResponse,
  SearchResultItem,
  AutocompleteResponse,
  AutocompleteSuggestion,
  ApiResponse,
  ApiError,
  SearchRecord,
} from '../types.js';
import { loadManifest, getSearchIndexFiles } from '../lib/manifest.js';
import { readSearchIndex } from '../lib/parquet.js';
import {
  cacheGet,
  cacheSet,
  searchCacheKey,
  autocompleteCacheKey,
  DEFAULT_CACHE_TTLS,
} from '../lib/cache.js';

// =============================================================================
// GET /search
// =============================================================================

/**
 * Search for entities by label
 */
export async function handleSearch(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Parse query parameters
  const query = url.searchParams.get('q') ?? url.searchParams.get('query');
  const language = url.searchParams.get('lang') ?? url.searchParams.get('language') ?? 'en';
  const typeParam = url.searchParams.get('type');
  const limitParam = url.searchParams.get('limit');
  const offsetParam = url.searchParams.get('offset');

  // Validate query
  if (!query || query.trim().length === 0) {
    return errorResponse({
      code: 'MISSING_QUERY',
      message: 'Missing required parameter: q (query)',
    }, 400);
  }

  if (query.length > 200) {
    return errorResponse({
      code: 'QUERY_TOO_LONG',
      message: 'Query exceeds maximum length of 200 characters',
    }, 400);
  }

  // Validate type
  const validTypes: EntityType[] = ['item', 'property', 'lexeme'];
  const entityType = typeParam as EntityType | null;
  if (entityType && !validTypes.includes(entityType)) {
    return errorResponse({
      code: 'INVALID_TYPE',
      message: `Invalid type: ${typeParam}. Valid types: ${validTypes.join(', ')}`,
    }, 400);
  }

  // Parse pagination
  const limit = Math.min(Math.max(parseInt(limitParam ?? '10', 10), 1), 100);
  const offset = Math.max(parseInt(offsetParam ?? '0', 10), 0);

  // Check cache
  const cacheKey = searchCacheKey(query, language, typeParam ?? undefined, limit, offset);
  const cached = await cacheGet<SearchResponse>(env, cacheKey);

  if (cached) {
    return jsonResponse(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime,
    });
  }

  // Load manifest
  const manifest = await loadManifest(env);
  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  // Get search index files for the language
  const indexFiles = getSearchIndexFiles(manifest, language);

  if (indexFiles.length === 0) {
    // No index for this language, return empty results
    const response: SearchResponse = {
      query: query.trim(),
      language,
      results: [],
      total: 0,
      offset,
      limit,
    };
    return jsonResponse(response, { cached: false, took: Date.now() - startTime });
  }

  // Search across index files
  const allResults: SearchResultItem[] = [];

  for (const file of indexFiles) {
    try {
      const records = await readSearchIndex(env, file, {
        query: query.trim(),
        language,
        limit: limit + offset, // Fetch enough for pagination
      });

      for (const record of records) {
        // Filter by type if specified
        if (entityType && record.type !== entityType) {
          continue;
        }

        allResults.push({
          id: record.id,
          label: record.label,
          description: record.description,
          type: record.type,
          score: record.popularity ?? 1,
          match: {
            type: 'label',
            language: record.language,
            text: record.label,
          },
        });
      }
    } catch (error) {
      console.error(`Error searching index ${file}:`, error);
    }
  }

  // Sort by score and apply pagination
  allResults.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const paginatedResults = allResults.slice(offset, offset + limit);

  const response: SearchResponse = {
    query: query.trim(),
    language,
    results: paginatedResults,
    total: allResults.length,
    offset,
    limit,
  };

  // Cache results
  ctx.waitUntil(
    cacheSet(env, cacheKey, response, DEFAULT_CACHE_TTLS.search)
  );

  return jsonResponse(response, {
    cached: false,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// GET /autocomplete
// =============================================================================

/**
 * Autocomplete suggestions for entity labels
 */
export async function handleAutocomplete(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Parse query parameters
  const query = url.searchParams.get('q') ?? url.searchParams.get('query');
  const language = url.searchParams.get('lang') ?? url.searchParams.get('language') ?? 'en';
  const limitParam = url.searchParams.get('limit');

  // Validate query
  if (!query || query.trim().length === 0) {
    return errorResponse({
      code: 'MISSING_QUERY',
      message: 'Missing required parameter: q (query)',
    }, 400);
  }

  // Autocomplete works best with short prefixes
  const limit = Math.min(Math.max(parseInt(limitParam ?? '10', 10), 1), 20);

  // Check cache
  const cacheKey = autocompleteCacheKey(query, language, limit);
  const cached = await cacheGet<AutocompleteResponse>(env, cacheKey);

  if (cached) {
    return jsonResponse(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime,
    });
  }

  // Load manifest
  const manifest = await loadManifest(env);
  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  // Get search index files
  const indexFiles = getSearchIndexFiles(manifest, language);

  if (indexFiles.length === 0) {
    const response: AutocompleteResponse = {
      query: query.trim(),
      language,
      suggestions: [],
    };
    return jsonResponse(response, { cached: false, took: Date.now() - startTime });
  }

  // Search for prefix matches
  const suggestions: AutocompleteSuggestion[] = [];
  const queryLower = query.trim().toLowerCase();

  for (const file of indexFiles) {
    if (suggestions.length >= limit) break;

    try {
      const records = await readSearchIndex(env, file, {
        query: queryLower,
        language,
        limit: limit * 2, // Fetch extra for better selection
      });

      for (const record of records) {
        if (suggestions.length >= limit) break;

        // Prefer prefix matches
        const labelLower = record.labelNormalized?.toLowerCase() ?? record.label.toLowerCase();
        if (labelLower.startsWith(queryLower)) {
          suggestions.push({
            id: record.id,
            label: record.label,
            description: record.description,
          });
        }
      }
    } catch (error) {
      console.error(`Error searching index ${file}:`, error);
    }
  }

  const response: AutocompleteResponse = {
    query: query.trim(),
    language,
    suggestions,
  };

  // Cache results (short TTL for autocomplete)
  ctx.waitUntil(
    cacheSet(env, cacheKey, response, 60) // 1 minute cache
  );

  return jsonResponse(response, {
    cached: false,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// Response Helpers
// =============================================================================

/**
 * Create a JSON response
 */
function jsonResponse<T>(
  data: T,
  meta?: {
    cached?: boolean;
    cacheAge?: number;
    took?: number;
  }
): Response {
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      cached: meta?.cached ?? false,
      cacheAge: meta?.cacheAge,
      took: meta?.took,
    },
  };

  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${DEFAULT_CACHE_TTLS.search}`,
    },
  });
}

/**
 * Create an error response
 */
function errorResponse(
  error: ApiError,
  status: number
): Response {
  const response: ApiResponse<never> = {
    success: false,
    error,
    meta: {
      timestamp: new Date().toISOString(),
      cached: false,
    },
  };

  return new Response(JSON.stringify(response), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
  });
}
