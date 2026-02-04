/**
 * Related entities and type instance routes
 * GET /types/:qid/instances?limit= - Get instances of a type
 * GET /related/:qid/:property - Get related entities
 */

import type { WikidataEntity } from '@wiki.org.ai/types';
import { isValidEntityId, getLabel } from '@wiki.org.ai/types';
import type {
  Env,
  TypeInstancesResponse,
  RelatedResponse,
  ApiResponse,
  ApiError,
  FlatEntity,
} from '../types.js';
import { loadManifest, getTypeInstanceFiles, getFilesForEntityId } from '../lib/manifest.js';
import { readParquetRows, findEntityInParquet, flatEntityToWikidata } from '../lib/parquet.js';
import {
  cacheGet,
  cacheSet,
  typesCacheKey,
  relatedCacheKey,
  entityCacheKey,
  DEFAULT_CACHE_TTLS,
} from '../lib/cache.js';

// =============================================================================
// GET /types/:qid/instances
// =============================================================================

/**
 * Get instances of a type (P31 = :qid)
 */
export async function handleTypeInstances(
  typeId: string,
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Validate type ID
  if (!isValidEntityId(typeId)) {
    return errorResponse({
      code: 'INVALID_TYPE_ID',
      message: `Invalid type ID: ${typeId}. Expected format: Q[number]`,
    }, 400);
  }

  // Parse pagination
  const limitParam = url.searchParams.get('limit');
  const offsetParam = url.searchParams.get('offset');
  const limit = Math.min(Math.max(parseInt(limitParam ?? '50', 10), 1), 100);
  const offset = Math.max(parseInt(offsetParam ?? '0', 10), 0);

  // Check cache
  const cacheKey = typesCacheKey(typeId, limit, offset);
  const cached = await cacheGet<TypeInstancesResponse>(env, cacheKey);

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

  // Get the type label
  let typeLabel: string | undefined;
  const typeEntityCacheKey = entityCacheKey(typeId);
  const typeCached = await cacheGet<WikidataEntity>(env, typeEntityCacheKey);

  if (typeCached) {
    typeLabel = getLabel(typeCached.data, 'en') ?? undefined;
  }

  // Get type instance files
  const instanceFiles = getTypeInstanceFiles(manifest, typeId);

  if (instanceFiles.length === 0) {
    // No pre-computed index, return empty
    const response: TypeInstancesResponse = {
      typeId,
      typeLabel,
      instances: [],
      total: 0,
      offset,
      limit,
    };
    return jsonResponse(response, { cached: false, took: Date.now() - startTime });
  }

  // Read instances from index files
  const instances: Array<{ id: string; label: string | null; description: string | null }> = [];
  let total = 0;

  for (const file of instanceFiles) {
    try {
      const rows = await readParquetRows<FlatEntity>(env, file, {
        columns: ['id', 'label', 'description'],
        limit: limit + offset, // Fetch enough for pagination
      });

      for (const row of rows) {
        total++;

        // Skip until offset
        if (total <= offset) continue;

        // Stop at limit
        if (instances.length >= limit) break;

        instances.push({
          id: row.id,
          label: row.label,
          description: row.description,
        });
      }

      if (instances.length >= limit) break;
    } catch (error) {
      console.error(`Error reading type instances from ${file}:`, error);
    }
  }

  const response: TypeInstancesResponse = {
    typeId,
    typeLabel,
    instances,
    total,
    offset,
    limit,
  };

  // Cache results
  ctx.waitUntil(
    cacheSet(env, cacheKey, response, DEFAULT_CACHE_TTLS.types)
  );

  return jsonResponse(response, {
    cached: false,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// GET /related/:qid/:property
// =============================================================================

/**
 * Get entities related to an entity via a property
 */
export async function handleRelated(
  entityId: string,
  property: string,
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Validate entity ID
  if (!isValidEntityId(entityId)) {
    return errorResponse({
      code: 'INVALID_ENTITY_ID',
      message: `Invalid entity ID: ${entityId}`,
    }, 400);
  }

  // Validate property ID
  if (!property.match(/^P\d+$/)) {
    return errorResponse({
      code: 'INVALID_PROPERTY_ID',
      message: `Invalid property ID: ${property}. Expected format: P[number]`,
    }, 400);
  }

  // Parse options
  const directionParam = url.searchParams.get('direction') ?? 'forward';
  const limitParam = url.searchParams.get('limit');

  if (directionParam !== 'forward' && directionParam !== 'reverse') {
    return errorResponse({
      code: 'INVALID_DIRECTION',
      message: `Invalid direction: ${directionParam}. Must be 'forward' or 'reverse'`,
    }, 400);
  }

  const direction = directionParam as 'forward' | 'reverse';
  const limit = Math.min(Math.max(parseInt(limitParam ?? '20', 10), 1), 100);

  // Check cache
  const cacheKey = relatedCacheKey(entityId, property, direction, limit);
  const cached = await cacheGet<RelatedResponse>(env, cacheKey);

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

  // Get the source entity
  const entity = await getEntity(entityId, env, ctx, manifest);

  if (!entity) {
    return errorResponse({
      code: 'ENTITY_NOT_FOUND',
      message: `Entity ${entityId} not found`,
    }, 404);
  }

  // Get property label
  let propertyLabel: string | undefined;
  const propEntity = await getEntity(property, env, ctx, manifest);
  if (propEntity) {
    propertyLabel = getLabel(propEntity, 'en') ?? undefined;
  }

  // Find related entities
  const related: Array<{ id: string; label: string | null; description: string | null }> = [];

  if (direction === 'forward') {
    // Get entities that this entity points to via the property
    const claims = entity.claims[property] ?? [];

    for (const claim of claims) {
      if (related.length >= limit) break;

      const datavalue = claim.mainsnak.datavalue;
      if (!datavalue || datavalue.type !== 'wikibase-entityid') continue;

      const relatedId = (datavalue.value as { id: string }).id;
      const relatedEntity = await getEntity(relatedId, env, ctx, manifest);

      related.push({
        id: relatedId,
        label: relatedEntity ? getLabel(relatedEntity, 'en') : null,
        description: relatedEntity?.descriptions?.en?.value ?? null,
      });
    }
  } else {
    // Reverse lookup: find entities that point to this entity via the property
    // This requires a reverse index which may not be available
    // For now, return empty for reverse lookups without index
    console.warn(`Reverse lookup for ${entityId} via ${property} not implemented without index`);
  }

  const response: RelatedResponse = {
    entityId,
    property,
    propertyLabel,
    direction,
    related,
    total: related.length,
  };

  // Cache results
  ctx.waitUntil(
    cacheSet(env, cacheKey, response, DEFAULT_CACHE_TTLS.entity)
  );

  return jsonResponse(response, {
    cached: false,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Get an entity by ID (with caching)
 */
async function getEntity(
  entityId: string,
  env: Env,
  ctx: ExecutionContext,
  manifest: import('../types.js').FileManifest
): Promise<WikidataEntity | null> {
  // Check cache
  const cacheKey = entityCacheKey(entityId);
  const cached = await cacheGet<WikidataEntity>(env, cacheKey);

  if (cached) {
    return cached.data;
  }

  // Find in Parquet files
  const files = getFilesForEntityId(manifest, entityId);

  for (const file of files) {
    try {
      const flat = await findEntityInParquet(env, file, entityId);
      if (flat) {
        const entity = flatEntityToWikidata(flat);

        // Cache for future requests
        ctx.waitUntil(
          cacheSet(env, cacheKey, entity, DEFAULT_CACHE_TTLS.entity)
        );

        return entity;
      }
    } catch (error) {
      console.error(`Error fetching entity ${entityId} from ${file}:`, error);
    }
  }

  return null;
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
      'Cache-Control': `public, max-age=${DEFAULT_CACHE_TTLS.types}`,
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
