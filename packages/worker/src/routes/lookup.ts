/**
 * External ID lookup routes
 * GET /lookup/:property/:value - Look up entity by external ID
 */

import type { WikidataEntity } from '@wiki.org.ai/types';
import { isValidEntityId } from '@wiki.org.ai/types';
import type {
  Env,
  LookupResponse,
  ApiResponse,
  ApiError,
} from '../types.js';
import { loadManifest, getExternalIdFile, getFilesForEntityId } from '../lib/manifest.js';
import { readExternalIdIndex, findEntityInParquet, flatEntityToWikidata } from '../lib/parquet.js';
import {
  cacheGet,
  cacheSet,
  lookupCacheKey,
  entityCacheKey,
  DEFAULT_CACHE_TTLS,
} from '../lib/cache.js';

// =============================================================================
// Common External ID Properties
// =============================================================================

/**
 * Well-known external ID properties
 */
export const EXTERNAL_ID_PROPERTIES: Record<string, string> = {
  // Media & Entertainment
  imdb: 'P345',      // IMDb ID
  spotify: 'P1902',  // Spotify artist ID
  musicbrainz: 'P434', // MusicBrainz artist ID
  discogs: 'P1953',  // Discogs artist ID
  rottentomatoes: 'P1258', // Rotten Tomatoes ID
  tmdb: 'P4947',     // TMDB movie ID
  tvdb: 'P4835',     // TheTVDB series ID

  // Social Media
  twitter: 'P2002',  // Twitter/X username
  instagram: 'P2003', // Instagram username
  facebook: 'P2013', // Facebook page ID
  youtube: 'P2397',  // YouTube channel ID
  tiktok: 'P7085',   // TikTok username

  // Academic
  orcid: 'P496',     // ORCID iD
  doi: 'P356',       // DOI
  pubmed: 'P698',    // PubMed ID
  arxiv: 'P818',     // arXiv ID

  // Business & Organizations
  lei: 'P1278',      // Legal Entity Identifier
  duns: 'P2771',     // D-U-N-S number
  sec: 'P5531',      // SEC CIK number

  // Geographic
  geonames: 'P1566', // GeoNames ID
  osm: 'P402',       // OpenStreetMap relation ID
  fips: 'P774',      // FIPS code

  // Other
  isbn: 'P212',      // ISBN-13
  issn: 'P236',      // ISSN
  viaf: 'P214',      // VIAF ID
  isni: 'P213',      // ISNI
  gnd: 'P227',       // GND ID
  loc: 'P244',       // Library of Congress authority ID
};

// =============================================================================
// GET /lookup/:property/:value
// =============================================================================

/**
 * Look up an entity by external ID
 */
export async function handleLookup(
  property: string,
  value: string,
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);
  const includeEntity = url.searchParams.get('include') === 'entity';

  // Resolve property alias to P-ID
  const propertyId = resolvePropertyId(property);

  if (!propertyId) {
    return errorResponse({
      code: 'INVALID_PROPERTY',
      message: `Invalid property: ${property}. Use a P-number (e.g., P345) or known alias (e.g., imdb)`,
      details: {
        knownAliases: Object.keys(EXTERNAL_ID_PROPERTIES),
      },
    }, 400);
  }

  // Validate value
  if (!value || value.trim().length === 0) {
    return errorResponse({
      code: 'MISSING_VALUE',
      message: 'Missing required parameter: value',
    }, 400);
  }

  // Check cache
  const cacheKey = lookupCacheKey(propertyId, value);
  const cached = await cacheGet<LookupResponse>(env, cacheKey);

  if (cached) {
    // If entity was requested but not in cache, fetch it
    if (includeEntity && cached.data.entityId && !cached.data.entity) {
      const entity = await fetchEntityById(cached.data.entityId, env, ctx);
      if (entity) {
        const response: LookupResponse = { ...cached.data, entity };
        return jsonResponse(response, {
          cached: true,
          cacheAge: cached.age,
          took: Date.now() - startTime,
        });
      }
    }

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

  // Look up the external ID
  const entityId = await lookupExternalId(propertyId, value.trim(), env, manifest);

  const response: LookupResponse = {
    property: propertyId,
    value: value.trim(),
    entityId,
  };

  // Fetch entity if requested and found
  if (includeEntity && entityId) {
    const entity = await fetchEntityById(entityId, env, ctx);
    if (entity) {
      response.entity = entity;
    }
  }

  // Cache the lookup result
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
 * Resolve a property alias or P-ID to a canonical P-ID
 */
function resolvePropertyId(property: string): string | null {
  // If it's already a valid P-ID
  if (/^P\d+$/.test(property)) {
    return property;
  }

  // Check aliases (case-insensitive)
  const alias = property.toLowerCase();
  return EXTERNAL_ID_PROPERTIES[alias] ?? null;
}

/**
 * Look up an entity ID by external ID
 */
async function lookupExternalId(
  propertyId: string,
  value: string,
  env: Env,
  manifest: import('../types.js').FileManifest
): Promise<string | null> {
  // Get the external ID index file for this property
  const indexFile = getExternalIdFile(manifest, propertyId);

  if (!indexFile) {
    console.warn(`No external ID index for property ${propertyId}`);
    return null;
  }

  try {
    const record = await readExternalIdIndex(env, indexFile, propertyId, value);
    return record?.entityId ?? null;
  } catch (error) {
    console.error(`Error looking up external ID ${propertyId}:${value}:`, error);
    return null;
  }
}

/**
 * Fetch an entity by ID
 */
async function fetchEntityById(
  entityId: string,
  env: Env,
  ctx: ExecutionContext
): Promise<WikidataEntity | null> {
  // Check entity cache first
  const cacheKey = entityCacheKey(entityId);
  const cached = await cacheGet<WikidataEntity>(env, cacheKey);

  if (cached) {
    return cached.data;
  }

  // Load manifest and fetch entity
  const manifest = await loadManifest(env);
  if (!manifest) return null;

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
