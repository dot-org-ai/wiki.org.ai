/**
 * Complex query endpoint
 * POST /query - Execute a complex query with filters, sorting, and pagination
 */

import type { WikidataEntity, EntityType } from '@wiki.org.ai/types';
import { isValidEntityId } from '@wiki.org.ai/types';
import type {
  Env,
  QueryRequest,
  QueryResponse,
  QueryFilter,
  QuerySort,
  ApiResponse,
  ApiError,
  FlatEntity,
  PartitionName,
} from '../types.js';
import { loadManifest, getPartitionForType, getFilesForIdRange } from '../lib/manifest.js';
import { readParquetRows, flatEntityToWikidata } from '../lib/parquet.js';
import { DEFAULT_CACHE_TTLS } from '../lib/cache.js';

// =============================================================================
// POST /query
// =============================================================================

/**
 * Execute a complex query
 */
export async function handleQuery(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();

  // Parse request body
  let queryRequest: QueryRequest;
  try {
    queryRequest = await request.json() as QueryRequest;
  } catch {
    return errorResponse({
      code: 'INVALID_JSON',
      message: 'Request body must be valid JSON',
    }, 400);
  }

  // Validate and set defaults
  const limit = Math.min(Math.max(queryRequest.limit ?? 20, 1), 100);
  const offset = Math.max(queryRequest.offset ?? 0, 0);
  const language = queryRequest.language ?? 'en';

  // Load manifest
  const manifest = await loadManifest(env);
  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  // Determine which partition(s) to search
  const partitions = determinePartitions(queryRequest.filter);

  // Execute query across partitions
  const allResults: WikidataEntity[] = [];
  let totalScanned = 0;

  for (const partition of partitions) {
    const partitionManifest = manifest.partitions[partition];
    if (!partitionManifest) continue;

    // Get files to scan (limit for performance)
    const files = partitionManifest.files.slice(0, 5); // Limit to first 5 files per partition

    for (const file of files) {
      try {
        const rows = await readParquetRows<FlatEntity>(env, file, {
          columns: queryRequest.select ?? undefined,
          limit: (limit + offset) * 2, // Fetch extra for filtering
        });

        for (const row of rows) {
          totalScanned++;

          // Apply filter
          if (queryRequest.filter && !matchesFilter(row, queryRequest.filter)) {
            continue;
          }

          const entity = flatEntityToWikidata(row);
          allResults.push(entity);

          // Early exit if we have enough results
          if (allResults.length >= (limit + offset) * 3) {
            break;
          }
        }

        if (allResults.length >= (limit + offset) * 3) {
          break;
        }
      } catch (error) {
        console.error(`Error querying ${file}:`, error);
      }
    }

    if (allResults.length >= (limit + offset) * 3) {
      break;
    }
  }

  // Apply sorting
  if (queryRequest.sort && queryRequest.sort.length > 0) {
    sortResults(allResults, queryRequest.sort, language);
  }

  // Apply pagination
  const paginatedResults = allResults.slice(offset, offset + limit);

  const response: QueryResponse = {
    results: paginatedResults,
    total: allResults.length,
    offset,
    limit,
  };

  return jsonResponse(response, {
    cached: false,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// Filter Matching
// =============================================================================

/**
 * Determine which partitions to search based on filter
 */
function determinePartitions(filter?: QueryFilter): PartitionName[] {
  if (!filter) {
    // Search all partitions
    return ['humans', 'places', 'organizations', 'works', 'general'];
  }

  // If filtering by instanceOf, route to specific partition
  if (filter.instanceOf) {
    const types = Array.isArray(filter.instanceOf) ? filter.instanceOf : [filter.instanceOf];
    const partitions = new Set<PartitionName>();

    for (const typeId of types) {
      const partition = getPartitionForType(typeId);
      partitions.add(partition);
    }

    return Array.from(partitions);
  }

  // Default to common partitions
  return ['humans', 'places', 'organizations', 'works', 'general'];
}

/**
 * Check if a flat entity matches the filter
 */
function matchesFilter(row: FlatEntity, filter: QueryFilter): boolean {
  // Type filter
  if (filter.type) {
    const rowType = row.id.startsWith('P') ? 'property' : row.id.startsWith('L') ? 'lexeme' : 'item';
    if (rowType !== filter.type) {
      return false;
    }
  }

  // Instance of filter
  if (filter.instanceOf) {
    const types = safeJsonParse<string[]>(row.types, []);
    const requiredTypes = Array.isArray(filter.instanceOf) ? filter.instanceOf : [filter.instanceOf];

    if (!requiredTypes.some(t => types.includes(t))) {
      return false;
    }
  }

  // Has property filter
  if (filter.hasProperty) {
    const claims = safeJsonParse<Record<string, unknown>>(row.claims, {});
    const requiredProps = Array.isArray(filter.hasProperty) ? filter.hasProperty : [filter.hasProperty];

    for (const prop of requiredProps) {
      if (!claims[prop]) {
        return false;
      }
    }
  }

  // Claims value filter
  if (filter.claims) {
    const claims = safeJsonParse<Record<string, unknown[]>>(row.claims, {});

    for (const [property, expectedValue] of Object.entries(filter.claims)) {
      const propertyClaims = claims[property];
      if (!propertyClaims) {
        return false;
      }

      // Simple value matching (could be enhanced)
      const hasMatchingValue = propertyClaims.some(claim => {
        const claimObj = claim as Record<string, unknown>;
        const mainsnak = claimObj?.mainsnak as Record<string, unknown>;
        const datavalue = mainsnak?.datavalue as Record<string, unknown>;

        if (!datavalue) return false;

        // For entity references
        if (datavalue.type === 'wikibase-entityid') {
          const value = datavalue.value as { id?: string };
          return value?.id === expectedValue;
        }

        // For string values
        if (datavalue.type === 'string') {
          return datavalue.value === expectedValue;
        }

        return false;
      });

      if (!hasMatchingValue) {
        return false;
      }
    }
  }

  // Search filter (simple label matching)
  if (filter.search) {
    const searchLower = filter.search.toLowerCase();
    const label = row.label?.toLowerCase() ?? '';
    const description = row.description?.toLowerCase() ?? '';

    if (!label.includes(searchLower) && !description.includes(searchLower)) {
      return false;
    }
  }

  return true;
}

// =============================================================================
// Sorting
// =============================================================================

/**
 * Sort results by specified fields
 */
function sortResults(
  results: WikidataEntity[],
  sort: QuerySort[],
  language: string
): void {
  results.sort((a, b) => {
    for (const sortSpec of sort) {
      const comparison = compareEntities(a, b, sortSpec.field, language);
      if (comparison !== 0) {
        return sortSpec.order === 'desc' ? -comparison : comparison;
      }
    }
    return 0;
  });
}

/**
 * Compare two entities by a field
 */
function compareEntities(
  a: WikidataEntity,
  b: WikidataEntity,
  field: string,
  language: string
): number {
  let valueA: string | number | null = null;
  let valueB: string | number | null = null;

  switch (field) {
    case 'id':
      valueA = a.id;
      valueB = b.id;
      break;
    case 'label':
      valueA = a.labels?.[language]?.value ?? a.labels?.en?.value ?? null;
      valueB = b.labels?.[language]?.value ?? b.labels?.en?.value ?? null;
      break;
    case 'description':
      valueA = a.descriptions?.[language]?.value ?? a.descriptions?.en?.value ?? null;
      valueB = b.descriptions?.[language]?.value ?? b.descriptions?.en?.value ?? null;
      break;
    case 'modified':
      valueA = a.modified ?? null;
      valueB = b.modified ?? null;
      break;
    default:
      // Try to get a property value
      if (field.startsWith('P')) {
        const claimsA = a.claims[field];
        const claimsB = b.claims[field];
        valueA = claimsA?.[0]?.mainsnak?.datavalue?.value?.toString() ?? null;
        valueB = claimsB?.[0]?.mainsnak?.datavalue?.value?.toString() ?? null;
      }
  }

  // Handle nulls
  if (valueA === null && valueB === null) return 0;
  if (valueA === null) return 1;
  if (valueB === null) return -1;

  // Compare
  if (typeof valueA === 'number' && typeof valueB === 'number') {
    return valueA - valueB;
  }

  return String(valueA).localeCompare(String(valueB));
}

// =============================================================================
// Utilities
// =============================================================================

/**
 * Safe JSON parse with fallback
 */
function safeJsonParse<T>(json: string | null | undefined, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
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
      'Cache-Control': 'no-cache', // Complex queries shouldn't be cached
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
