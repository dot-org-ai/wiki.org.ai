/**
 * @wiki.org.ai/worker
 * Cloudflare Worker entry point for Wikidata API
 *
 * Serves Wikidata from static Parquet assets with edge caching.
 */

import type {
  Env,
  HealthResponse,
  ManifestResponse,
  ApiResponse,
  ApiError,
} from './types.js';
import { handleGetEntity, handleGetEntityClaims, handleGetEntities } from './routes/entity.js';
import { handleSearch, handleAutocomplete } from './routes/search.js';
import { handleGeoNearby, handleGeoWithin } from './routes/geo.js';
import { handleLookup } from './routes/lookup.js';
import { handleTypeInstances, handleRelated } from './routes/related.js';
import { handleQuery } from './routes/query.js';
import { loadManifest, checkManifestHealth, getPartitionStats, getDataVersion } from './lib/manifest.js';
import { checkCacheHealth, DEFAULT_CACHE_TTLS } from './lib/cache.js';

// =============================================================================
// Constants
// =============================================================================

const VERSION = '0.1.0';

/**
 * CORS headers for browser access
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Access-Control-Max-Age': '86400',
} as const;

// =============================================================================
// Request Handling
// =============================================================================

/**
 * Handle CORS preflight requests
 */
function handleOptions(): Response {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

/**
 * Add CORS headers to a response
 */
function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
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

/**
 * Parse route from URL path
 */
function parseRoute(pathname: string): {
  route: string;
  params: Record<string, string>;
} {
  // Remove leading/trailing slashes and split
  const parts = pathname.replace(/^\/|\/$/g, '').split('/').filter(Boolean);

  // Root
  if (parts.length === 0) {
    return { route: 'root', params: {} };
  }

  // Health check
  if (parts[0] === 'health') {
    return { route: 'health', params: {} };
  }

  // Manifest
  if (parts[0] === 'manifest') {
    return { route: 'manifest', params: {} };
  }

  // Entity routes
  if (parts[0] === 'entity' && parts.length >= 2) {
    const qid = parts[1];

    // GET /entity/:qid
    if (parts.length === 2) {
      return { route: 'entity.get', params: { qid } };
    }

    // GET /entity/:qid/claims/:property
    if (parts[2] === 'claims' && parts.length >= 4) {
      return { route: 'entity.claims', params: { qid, property: parts[3] } };
    }
  }

  // Batch entities
  if (parts[0] === 'entities') {
    return { route: 'entities.get', params: {} };
  }

  // Search
  if (parts[0] === 'search') {
    return { route: 'search', params: {} };
  }

  // Autocomplete
  if (parts[0] === 'autocomplete') {
    return { route: 'autocomplete', params: {} };
  }

  // External ID lookup
  if (parts[0] === 'lookup' && parts.length >= 3) {
    return {
      route: 'lookup',
      params: { property: parts[1], value: parts.slice(2).join('/') },
    };
  }

  // Geo routes
  if (parts[0] === 'geo') {
    if (parts[1] === 'nearby') {
      return { route: 'geo.nearby', params: {} };
    }
    if (parts[1] === 'within') {
      return { route: 'geo.within', params: {} };
    }
  }

  // Type instances
  if (parts[0] === 'types' && parts.length >= 3 && parts[2] === 'instances') {
    return { route: 'types.instances', params: { qid: parts[1] } };
  }

  // Related entities
  if (parts[0] === 'related' && parts.length >= 3) {
    return { route: 'related', params: { qid: parts[1], property: parts[2] } };
  }

  // Complex query (POST only)
  if (parts[0] === 'query') {
    return { route: 'query', params: {} };
  }

  return { route: 'not_found', params: {} };
}

// =============================================================================
// Route Handlers
// =============================================================================

/**
 * Handle health check
 */
async function handleHealth(env: Env): Promise<Response> {
  const startTime = Date.now();

  // Check components
  const [manifestOk, cacheOk] = await Promise.all([
    checkManifestHealth(env),
    checkCacheHealth(env),
  ]);

  const allOk = manifestOk && cacheOk;

  const response: HealthResponse = {
    status: allOk ? 'ok' : 'degraded',
    version: VERSION,
    environment: env.ENVIRONMENT,
    timestamp: new Date().toISOString(),
    checks: {
      assets: manifestOk, // If manifest loads, assets are working
      cache: cacheOk,
      manifest: manifestOk,
    },
  };

  const apiResponse: ApiResponse<HealthResponse> = {
    success: true,
    data: response,
    meta: {
      timestamp: response.timestamp,
      cached: false,
      took: Date.now() - startTime,
    },
  };

  return new Response(JSON.stringify(apiResponse), {
    status: allOk ? 200 : 503,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    },
  });
}

/**
 * Handle manifest info
 */
async function handleManifest(env: Env): Promise<Response> {
  const startTime = Date.now();

  const manifest = await loadManifest(env);

  if (!manifest) {
    return errorResponse({
      code: 'MANIFEST_UNAVAILABLE',
      message: 'Data manifest is not available',
    }, 503);
  }

  const partitionStats = getPartitionStats(manifest);

  const response: ManifestResponse = {
    version: manifest.version,
    generatedAt: manifest.generatedAt,
    totalEntities: manifest.totalEntities,
    totalSizeBytes: manifest.totalSizeBytes,
    totalFiles: manifest.totalFiles,
    partitions: partitionStats,
  };

  const apiResponse: ApiResponse<ManifestResponse> = {
    success: true,
    data: response,
    meta: {
      timestamp: new Date().toISOString(),
      cached: false,
      took: Date.now() - startTime,
    },
  };

  return new Response(JSON.stringify(apiResponse), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${DEFAULT_CACHE_TTLS.manifest}`,
    },
  });
}

/**
 * Handle root endpoint - API documentation
 */
function handleRoot(): Response {
  const apiInfo = {
    name: 'wiki.org.ai',
    version: VERSION,
    description: 'Wikidata API powered by ParqueDB and Cloudflare Workers',
    documentation: 'https://wiki.org.ai/docs',
    endpoints: {
      entity: {
        'GET /entity/:qid': 'Get entity by QID',
        'GET /entity/:qid/claims/:property': 'Get specific claims for an entity',
        'GET /entities?ids=Q1,Q2,Q3': 'Batch entity lookup (max 50)',
      },
      search: {
        'GET /search?q=&lang=&type=&limit=': 'Search entities by label',
        'GET /autocomplete?q=&lang=&limit=': 'Autocomplete suggestions',
      },
      lookup: {
        'GET /lookup/:property/:value': 'Lookup by external ID (e.g., /lookup/P345/tt0111161)',
      },
      geo: {
        'GET /geo/nearby?lat=&lng=&radius=': 'Find entities near a point',
        'GET /geo/within?bounds=': 'Find entities in bounding box',
      },
      types: {
        'GET /types/:qid/instances?limit=': 'Get instances of a type',
      },
      related: {
        'GET /related/:qid/:property': 'Get related entities',
      },
      query: {
        'POST /query': 'Execute complex query (JSON body)',
      },
      system: {
        'GET /health': 'Health check',
        'GET /manifest': 'Data manifest and version info',
      },
    },
    externalIdAliases: {
      imdb: 'P345',
      spotify: 'P1902',
      twitter: 'P2002',
      orcid: 'P496',
      geonames: 'P1566',
    },
  };

  const response: ApiResponse<typeof apiInfo> = {
    success: true,
    data: apiInfo,
    meta: {
      timestamp: new Date().toISOString(),
      cached: false,
    },
  };

  return new Response(JSON.stringify(response, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

// =============================================================================
// Rate Limiting
// =============================================================================

/**
 * Check rate limit
 */
async function checkRateLimit(
  env: Env,
  request: Request
): Promise<{ allowed: boolean; remaining?: number }> {
  // If no rate limiter configured, allow all requests
  if (!env.RATE_LIMITER) {
    return { allowed: true };
  }

  // Get client identifier
  const clientIP = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const key = `ratelimit:${clientIP}`;

  try {
    const result = await env.RATE_LIMITER.limit({ key });
    return { allowed: result.success };
  } catch {
    // On error, allow the request
    return { allowed: true };
  }
}

// =============================================================================
// Main Handler
// =============================================================================

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return handleOptions();
    }

    // Check rate limit
    const rateLimit = await checkRateLimit(env, request);
    if (!rateLimit.allowed) {
      return withCors(
        errorResponse({
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
        }, 429)
      );
    }

    const url = new URL(request.url);
    const { route, params } = parseRoute(url.pathname);

    try {
      let response: Response;

      switch (route) {
        // Entity routes
        case 'entity.get':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleGetEntity(params.qid, env, ctx);
          break;

        case 'entity.claims':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleGetEntityClaims(params.qid, params.property, env, ctx);
          break;

        case 'entities.get':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleGetEntities(request, env, ctx);
          break;

        // Search routes
        case 'search':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleSearch(request, env, ctx);
          break;

        case 'autocomplete':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleAutocomplete(request, env, ctx);
          break;

        // Lookup route
        case 'lookup':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleLookup(params.property, params.value, request, env, ctx);
          break;

        // Geo routes
        case 'geo.nearby':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleGeoNearby(request, env, ctx);
          break;

        case 'geo.within':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleGeoWithin(request, env, ctx);
          break;

        // Type instances
        case 'types.instances':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleTypeInstances(params.qid, request, env, ctx);
          break;

        // Related entities
        case 'related':
          if (request.method !== 'GET') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }, 405));
          }
          response = await handleRelated(params.qid, params.property, request, env, ctx);
          break;

        // Complex query
        case 'query':
          if (request.method !== 'POST') {
            return withCors(errorResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed. Use POST.' }, 405));
          }
          response = await handleQuery(request, env, ctx);
          break;

        // System routes
        case 'health':
          response = await handleHealth(env);
          break;

        case 'manifest':
          response = await handleManifest(env);
          break;

        case 'root':
          response = handleRoot();
          break;

        // Not found
        default:
          response = errorResponse({
            code: 'NOT_FOUND',
            message: `Endpoint not found: ${url.pathname}`,
          }, 404);
      }

      return withCors(response);
    } catch (error) {
      console.error('Unhandled error:', error);

      return withCors(
        errorResponse({
          code: 'INTERNAL_ERROR',
          message: 'An internal error occurred',
          details: env.ENVIRONMENT === 'development' ? { error: String(error) } : undefined,
        }, 500)
      );
    }
  },
};

// =============================================================================
// Type Exports
// =============================================================================

export type { Env };
