/**
 * Entity API routes
 * GET /entity/:qid - Get entity by QID
 * GET /entity/:qid/claims/:property - Get specific claims
 * GET /entities?ids=Q1,Q2,Q3 - Batch entity lookup
 */

import type { WikidataEntity } from '@wiki.org.ai/types';
import { isValidEntityId, getEntityType, getStatements } from '@wiki.org.ai/types';
import type {
  Env,
  EntityResponse,
  BatchEntityResponse,
  ApiResponse,
  ApiError,
  FlatEntity,
} from '../types.js';
import {
  loadManifest,
  getFilesForEntityId,
  fetchAsset,
} from '../lib/manifest.js';
import {
  findEntityInParquet,
  findEntitiesInParquet,
  flatEntityToWikidata,
} from '../lib/parquet.js';
import {
  cacheGet,
  cacheSet,
  entityCacheKey,
  DEFAULT_CACHE_TTLS,
} from '../lib/cache.js';

// =============================================================================
// GET /entity/:qid
// =============================================================================

/**
 * Get a single entity by QID
 */
export async function handleGetEntity(
  qid: string,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();

  // Validate entity ID
  if (!isValidEntityId(qid)) {
    return errorResponse({
      code: 'INVALID_ENTITY_ID',
      message: `Invalid entity ID: ${qid}. Expected format: Q[number], P[number], or L[number]`,
    }, 400);
  }

  // Check cache first
  const cacheKey = entityCacheKey(qid);
  const cached = await cacheGet<WikidataEntity>(env, cacheKey);

  if (cached) {
    return jsonResponse<EntityResponse>(
      { entity: cached.data },
      {
        cached: true,
        cacheAge: cached.age,
        took: Date.now() - startTime,
      }
    );
  }

  // Load manifest
  const manifest = await loadManifest(env);
  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  // Find the entity
  const entity = await findEntity(qid, env, manifest);

  if (!entity) {
    return errorResponse({
      code: 'ENTITY_NOT_FOUND',
      message: `Entity ${qid} not found`,
    }, 404);
  }

  // Cache the result (non-blocking)
  ctx.waitUntil(
    cacheSet(env, cacheKey, entity, DEFAULT_CACHE_TTLS.entity)
  );

  return jsonResponse<EntityResponse>(
    { entity },
    {
      cached: false,
      took: Date.now() - startTime,
    }
  );
}

// =============================================================================
// GET /entity/:qid/claims/:property
// =============================================================================

/**
 * Get specific claims for an entity
 */
export async function handleGetEntityClaims(
  qid: string,
  property: string,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();

  // Validate entity ID
  if (!isValidEntityId(qid)) {
    return errorResponse({
      code: 'INVALID_ENTITY_ID',
      message: `Invalid entity ID: ${qid}`,
    }, 400);
  }

  // Validate property ID
  if (!property.match(/^P\d+$/)) {
    return errorResponse({
      code: 'INVALID_PROPERTY_ID',
      message: `Invalid property ID: ${property}. Expected format: P[number]`,
    }, 400);
  }

  // Get the entity (use cache if available)
  const cacheKey = entityCacheKey(qid);
  let entity: WikidataEntity | null = null;

  const cached = await cacheGet<WikidataEntity>(env, cacheKey);
  if (cached) {
    entity = cached.data;
  } else {
    const manifest = await loadManifest(env);
    if (!manifest) {
      return errorResponse({
        code: 'MANIFEST_UNAVAILABLE',
        message: 'Data manifest is not available',
      }, 503);
    }
    entity = await findEntity(qid, env, manifest);
  }

  if (!entity) {
    return errorResponse({
      code: 'ENTITY_NOT_FOUND',
      message: `Entity ${qid} not found`,
    }, 404);
  }

  // Get the specific claims
  const claims = entity.claims[property] ?? [];

  return jsonResponse({
    entityId: qid,
    property,
    claims,
    count: claims.length,
  }, {
    cached: !!cached,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// GET /entities?ids=Q1,Q2,Q3
// =============================================================================

/**
 * Batch lookup multiple entities
 */
export async function handleGetEntities(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Parse IDs
  const idsParam = url.searchParams.get('ids');
  if (idsParam === null) {
    return errorResponse({
      code: 'MISSING_IDS',
      message: 'Missing required parameter: ids',
    }, 400);
  }

  const ids = idsParam.split(',').map(id => id.trim()).filter(Boolean);

  // Validate IDs
  if (ids.length === 0) {
    return errorResponse({
      code: 'EMPTY_IDS',
      message: 'No valid entity IDs provided',
    }, 400);
  }

  if (ids.length > 50) {
    return errorResponse({
      code: 'TOO_MANY_IDS',
      message: `Too many IDs requested. Maximum is 50, got ${ids.length}`,
    }, 400);
  }

  const invalidIds = ids.filter(id => !isValidEntityId(id));
  if (invalidIds.length > 0) {
    return errorResponse({
      code: 'INVALID_IDS',
      message: `Invalid entity IDs: ${invalidIds.join(', ')}`,
      details: { invalidIds },
    }, 400);
  }

  // Load manifest
  const manifest = await loadManifest(env);
  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  // Fetch entities
  const entities: Record<string, WikidataEntity> = {};
  const missing: string[] = [];
  const cachePromises: Promise<void>[] = [];

  // Check cache first
  const uncachedIds: string[] = [];
  await Promise.all(ids.map(async (id) => {
    const cacheKey = entityCacheKey(id);
    const cached = await cacheGet<WikidataEntity>(env, cacheKey);
    if (cached) {
      entities[id] = cached.data;
    } else {
      uncachedIds.push(id);
    }
  }));

  // Fetch uncached entities
  if (uncachedIds.length > 0) {
    // Group by partition files
    const fileToIds = new Map<string, Set<string>>();

    for (const id of uncachedIds) {
      const files = getFilesForEntityId(manifest, id);
      for (const file of files) {
        if (!fileToIds.has(file)) {
          fileToIds.set(file, new Set());
        }
        fileToIds.get(file)!.add(id);
      }
    }

    // Fetch from each file
    const remainingIds = new Set(uncachedIds);

    await Promise.all(
      Array.from(fileToIds.entries()).map(async ([file, idsInFile]) => {
        try {
          const foundEntities = await findEntitiesInParquet(env, file, idsInFile);
          for (const flat of foundEntities) {
            const entity = flatEntityToWikidata(flat);
            entities[flat.id] = entity;
            remainingIds.delete(flat.id);

            // Cache (non-blocking)
            cachePromises.push(
              cacheSet(env, entityCacheKey(flat.id), entity, DEFAULT_CACHE_TTLS.entity)
            );
          }
        } catch (error) {
          console.error(`Error fetching from ${file}:`, error);
        }
      })
    );

    // Record missing IDs
    missing.push(...remainingIds);
  }

  // Wait for cache writes in background
  ctx.waitUntil(Promise.all(cachePromises));

  return jsonResponse<BatchEntityResponse>(
    { entities, missing },
    {
      cached: uncachedIds.length === 0,
      took: Date.now() - startTime,
    }
  );
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Find an entity by ID using the manifest to locate the correct file
 */
async function findEntity(
  entityId: string,
  env: Env,
  manifest: import('../types.js').FileManifest
): Promise<WikidataEntity | null> {
  const entityType = getEntityType(entityId);

  // Handle properties separately
  if (entityType === 'property' && manifest.properties.file) {
    try {
      const flat = await findEntityInParquet(env, manifest.properties.file, entityId);
      return flat ? flatEntityToWikidata(flat) : null;
    } catch (error) {
      console.error(`Error fetching property ${entityId}:`, error);
      return null;
    }
  }

  // Get possible files for this entity
  const files = getFilesForEntityId(manifest, entityId);

  if (files.length === 0) {
    console.warn(`No files found for entity ${entityId}`);
    return null;
  }

  // Try each file until we find the entity
  for (const file of files) {
    try {
      const flat = await findEntityInParquet(env, file, entityId);
      if (flat) {
        return flatEntityToWikidata(flat);
      }
    } catch (error) {
      console.error(`Error fetching ${entityId} from ${file}:`, error);
      // Continue to next file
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
      'Cache-Control': `public, max-age=${DEFAULT_CACHE_TTLS.entity}`,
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
