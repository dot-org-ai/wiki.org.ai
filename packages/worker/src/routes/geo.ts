/**
 * Geo API routes
 * GET /geo/nearby?lat=&lng=&radius= - Find entities near a point
 * GET /geo/within?bounds= - Find entities within a bounding box
 */

import type {
  Env,
  GeoResponse,
  GeoResultItem,
  ApiResponse,
  ApiError,
  GeoRecord,
} from '../types.js';
import { loadManifest, getGeoIndexFile } from '../lib/manifest.js';
import { readGeoIndex } from '../lib/parquet.js';
import {
  cacheGet,
  cacheSet,
  geoCacheKey,
  geoBoundsCacheKey,
  DEFAULT_CACHE_TTLS,
} from '../lib/cache.js';

// =============================================================================
// Constants
// =============================================================================

const DEFAULT_RADIUS = 10000; // 10km
const MAX_RADIUS = 100000; // 100km
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;

// =============================================================================
// GET /geo/nearby
// =============================================================================

/**
 * Find entities near a geographic point
 */
export async function handleGeoNearby(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Parse coordinates
  const latParam = url.searchParams.get('lat') ?? url.searchParams.get('latitude');
  const lngParam = url.searchParams.get('lng') ?? url.searchParams.get('lon') ?? url.searchParams.get('longitude');
  const radiusParam = url.searchParams.get('radius');
  const limitParam = url.searchParams.get('limit');
  const typeParam = url.searchParams.get('type') ?? url.searchParams.get('instanceOf');

  // Validate coordinates
  if (!latParam || !lngParam) {
    return errorResponse({
      code: 'MISSING_COORDINATES',
      message: 'Missing required parameters: lat, lng',
    }, 400);
  }

  const lat = parseFloat(latParam);
  const lng = parseFloat(lngParam);

  if (isNaN(lat) || lat < -90 || lat > 90) {
    return errorResponse({
      code: 'INVALID_LATITUDE',
      message: 'Latitude must be a number between -90 and 90',
    }, 400);
  }

  if (isNaN(lng) || lng < -180 || lng > 180) {
    return errorResponse({
      code: 'INVALID_LONGITUDE',
      message: 'Longitude must be a number between -180 and 180',
    }, 400);
  }

  // Parse radius and limit
  const radius = Math.min(
    Math.max(parseFloat(radiusParam ?? String(DEFAULT_RADIUS)), 100),
    MAX_RADIUS
  );
  const limit = Math.min(
    Math.max(parseInt(limitParam ?? String(DEFAULT_LIMIT), 10), 1),
    MAX_LIMIT
  );

  // Check cache
  const cacheKey = geoCacheKey(lat, lng, radius, limit, typeParam ?? undefined);
  const cached = await cacheGet<GeoResponse>(env, cacheKey);

  if (cached) {
    return jsonResponse(cached.data, {
      cached: true,
      cacheAge: cached.age,
      took: Date.now() - startTime,
    });
  }

  // Calculate bounding box
  const bounds = calculateBoundingBox(lat, lng, radius);

  // Load manifest
  const manifest = await loadManifest(env);
  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  // Find entities
  const results = await findGeoEntities(env, manifest, bounds, {
    center: { lat, lng },
    radius,
    limit,
    type: typeParam ?? undefined,
  });

  const response: GeoResponse = {
    results,
    total: results.length,
    bounds,
  };

  // Cache results
  ctx.waitUntil(
    cacheSet(env, cacheKey, response, DEFAULT_CACHE_TTLS.geo)
  );

  return jsonResponse(response, {
    cached: false,
    took: Date.now() - startTime,
  });
}

// =============================================================================
// GET /geo/within
// =============================================================================

/**
 * Find entities within a bounding box
 */
export async function handleGeoWithin(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const startTime = Date.now();
  const url = new URL(request.url);

  // Parse bounds - can be comma-separated or individual params
  const boundsParam = url.searchParams.get('bounds');
  let minLat: number, maxLat: number, minLng: number, maxLng: number;

  if (boundsParam) {
    // Format: minLat,minLng,maxLat,maxLng
    const parts = boundsParam.split(',').map(p => parseFloat(p.trim()));
    if (parts.length !== 4 || parts.some(isNaN)) {
      return errorResponse({
        code: 'INVALID_BOUNDS',
        message: 'Bounds must be in format: minLat,minLng,maxLat,maxLng',
      }, 400);
    }
    [minLat, minLng, maxLat, maxLng] = parts;
  } else {
    // Individual parameters
    const minLatParam = url.searchParams.get('minLat');
    const maxLatParam = url.searchParams.get('maxLat');
    const minLngParam = url.searchParams.get('minLng') ?? url.searchParams.get('minLon');
    const maxLngParam = url.searchParams.get('maxLng') ?? url.searchParams.get('maxLon');

    if (!minLatParam || !maxLatParam || !minLngParam || !maxLngParam) {
      return errorResponse({
        code: 'MISSING_BOUNDS',
        message: 'Missing required parameters: bounds or (minLat, maxLat, minLng, maxLng)',
      }, 400);
    }

    minLat = parseFloat(minLatParam);
    maxLat = parseFloat(maxLatParam);
    minLng = parseFloat(minLngParam);
    maxLng = parseFloat(maxLngParam);
  }

  // Validate bounds
  if (isNaN(minLat) || isNaN(maxLat) || isNaN(minLng) || isNaN(maxLng)) {
    return errorResponse({
      code: 'INVALID_BOUNDS',
      message: 'All bounds values must be valid numbers',
    }, 400);
  }

  if (minLat >= maxLat || minLng >= maxLng) {
    return errorResponse({
      code: 'INVALID_BOUNDS_RANGE',
      message: 'min values must be less than max values',
    }, 400);
  }

  if (minLat < -90 || maxLat > 90 || minLng < -180 || maxLng > 180) {
    return errorResponse({
      code: 'BOUNDS_OUT_OF_RANGE',
      message: 'Coordinates out of valid range',
    }, 400);
  }

  const limitParam = url.searchParams.get('limit');
  const typeParam = url.searchParams.get('type') ?? url.searchParams.get('instanceOf');

  const limit = Math.min(
    Math.max(parseInt(limitParam ?? String(DEFAULT_LIMIT), 10), 1),
    MAX_LIMIT
  );

  // Check cache
  const cacheKey = geoBoundsCacheKey(minLat, maxLat, minLng, maxLng, limit, typeParam ?? undefined);
  const cached = await cacheGet<GeoResponse>(env, cacheKey);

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

  const bounds = { minLat, maxLat, minLng, maxLng };

  // Find entities
  const results = await findGeoEntities(env, manifest, bounds, {
    limit,
    type: typeParam ?? undefined,
  });

  const response: GeoResponse = {
    results,
    total: results.length,
    bounds,
  };

  // Cache results
  ctx.waitUntil(
    cacheSet(env, cacheKey, response, DEFAULT_CACHE_TTLS.geo)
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
 * Calculate bounding box from center point and radius
 */
function calculateBoundingBox(
  lat: number,
  lng: number,
  radiusMeters: number
): { minLat: number; maxLat: number; minLng: number; maxLng: number } {
  // Approximate degrees per meter
  const latDelta = radiusMeters / 111000;
  const lngDelta = radiusMeters / (111000 * Math.cos((lat * Math.PI) / 180));

  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLng: Math.max(-180, lng - lngDelta),
    maxLng: Math.min(180, lng + lngDelta),
  };
}

/**
 * Calculate distance between two points (Haversine formula)
 */
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Encode coordinates to geohash
 */
function encodeGeohash(lat: number, lng: number, precision = 5): string {
  const base32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  let latMin = -90, latMax = 90;
  let lngMin = -180, lngMax = 180;
  let hash = '';
  let bit = 0;
  let ch = 0;
  let isLng = true;

  while (hash.length < precision) {
    if (isLng) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch |= (1 << (4 - bit));
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch |= (1 << (4 - bit));
        latMin = mid;
      } else {
        latMax = mid;
      }
    }
    isLng = !isLng;
    bit++;
    if (bit === 5) {
      hash += base32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

/**
 * Find geo entities from the index
 */
async function findGeoEntities(
  env: Env,
  manifest: import('../types.js').FileManifest,
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number },
  options: {
    center?: { lat: number; lng: number };
    radius?: number;
    limit: number;
    type?: string;
  }
): Promise<GeoResultItem[]> {
  const results: GeoResultItem[] = [];

  // Get geohash for center or bounds center
  const centerLat = options.center?.lat ?? (bounds.minLat + bounds.maxLat) / 2;
  const centerLng = options.center?.lng ?? (bounds.minLng + bounds.maxLng) / 2;
  const geohash = encodeGeohash(centerLat, centerLng, 3);

  // Find the geo index file
  const geoFile = getGeoIndexFile(manifest, geohash);

  if (!geoFile) {
    // Fall back to checking all geo files if manifest doesn't have geo index
    console.warn('No geo index file found for geohash:', geohash);
    return results;
  }

  try {
    const records = await readGeoIndex(env, geoFile, {
      bounds,
      limit: options.limit * 2, // Fetch extra for filtering
    });

    for (const record of records) {
      // Filter by type if specified
      if (options.type) {
        const instanceOf = safeJsonParse<string[]>(record.instanceOf, []);
        if (!instanceOf.includes(options.type)) {
          continue;
        }
      }

      // Calculate distance if center point is provided
      let distance: number | undefined;
      if (options.center && options.radius) {
        distance = calculateDistance(
          options.center.lat,
          options.center.lng,
          record.latitude,
          record.longitude
        );

        // Filter by radius
        if (distance > options.radius) {
          continue;
        }
      }

      results.push({
        id: record.id,
        label: record.label,
        description: null, // Not stored in geo index
        latitude: record.latitude,
        longitude: record.longitude,
        distance,
        instanceOf: safeJsonParse<string[]>(record.instanceOf, []),
      });

      if (results.length >= options.limit) {
        break;
      }
    }
  } catch (error) {
    console.error(`Error reading geo index ${geoFile}:`, error);
  }

  // Sort by distance if available
  if (options.center) {
    results.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  }

  return results.slice(0, options.limit);
}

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
      'Cache-Control': `public, max-age=${DEFAULT_CACHE_TTLS.geo}`,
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
