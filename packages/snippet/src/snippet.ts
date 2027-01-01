/**
 * wiki.org.ai Cloudflare Snippet
 *
 * Lightweight search/lookup snippet for Wikidata entities.
 * Fetches data from cdn.workers.do/wiki/ and performs edge filtering.
 *
 * Endpoints:
 * - GET /                          API documentation
 * - GET /health                    Health check
 * - GET /entity/:qid               Get entity by QID
 * - GET /search?q=&limit=&type=    Search entities
 * - GET /autocomplete?q=&limit=    Autocomplete suggestions
 * - GET /manifest                  Data manifest
 */

// =============================================================================
// Configuration
// =============================================================================

const VERSION = '0.1.0';
const CDN_BASE = 'https://cdn.workers.do/wiki';

// Data URLs
const DATA_URLS = {
  entities: `${CDN_BASE}/entities.json`,
  manifest: `${CDN_BASE}/manifest.json`,
  index: `${CDN_BASE}/index.json`,
};

// Cache for loaded data (persists within snippet instance)
let cachedEntities: Entity[] | null = null;
let cachedIndex: Record<string, number> | null = null;
let cachedManifest: Manifest | null = null;

// =============================================================================
// Types
// =============================================================================

interface Entity {
  id: string;
  qid: string;
  label: string;
  description: string;
  type: string;
  aliases?: string[];
}

interface Manifest {
  version: string;
  generatedAt: string;
  totalEntities: number;
  totalSizeBytes: number;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
  meta: {
    timestamp: string;
    cached: boolean;
    took?: number;
  };
}

// =============================================================================
// CORS
// =============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
} as const;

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

// =============================================================================
// Data Loading
// =============================================================================

async function loadEntities(): Promise<Entity[]> {
  if (cachedEntities) return cachedEntities;

  const response = await fetch(DATA_URLS.entities);
  if (!response.ok) {
    throw new Error(`Failed to fetch entities: ${response.status}`);
  }

  cachedEntities = (await response.json()) as Entity[];
  return cachedEntities;
}

async function loadIndex(): Promise<Record<string, number>> {
  if (cachedIndex) return cachedIndex;

  try {
    const response = await fetch(DATA_URLS.index);
    if (response.ok) {
      cachedIndex = (await response.json()) as Record<string, number>;
      return cachedIndex;
    }
  } catch {
    // Index is optional - fall back to linear search
  }

  cachedIndex = {};
  return cachedIndex;
}

async function loadManifest(): Promise<Manifest | null> {
  if (cachedManifest) return cachedManifest;

  try {
    const response = await fetch(DATA_URLS.manifest);
    if (response.ok) {
      cachedManifest = (await response.json()) as Manifest;
      return cachedManifest;
    }
  } catch {
    // Manifest is optional
  }

  return null;
}

// =============================================================================
// Route Handlers
// =============================================================================

function handleRoot(): Response {
  const apiInfo = {
    name: 'wiki.org.ai',
    version: VERSION,
    description: 'Wikidata API powered by Cloudflare Snippets',
    endpoints: {
      'GET /entity/:qid': 'Get entity by QID (e.g., /entity/Q42)',
      'GET /search?q=': 'Search entities by label',
      'GET /autocomplete?q=': 'Autocomplete suggestions',
      'GET /manifest': 'Data manifest',
      'GET /health': 'Health check',
    },
    examples: {
      entity: '/entity/Q42',
      search: '/search?q=einstein&limit=10',
      autocomplete: '/autocomplete?q=lond',
    },
  };

  return jsonResponse({ success: true, data: apiInfo }, {
    'Cache-Control': 'public, max-age=3600',
  });
}

async function handleHealth(): Promise<Response> {
  const startTime = Date.now();
  let dataOk = false;

  try {
    const entities = await loadEntities();
    dataOk = entities.length > 0;
  } catch {
    dataOk = false;
  }

  const response: ApiResponse<{ status: string; version: string }> = {
    success: true,
    data: {
      status: dataOk ? 'ok' : 'degraded',
      version: VERSION,
    },
    meta: {
      timestamp: new Date().toISOString(),
      cached: false,
      took: Date.now() - startTime,
    },
  };

  return jsonResponse(response, {
    'Cache-Control': 'no-cache',
  });
}

async function handleGetEntity(qid: string): Promise<Response> {
  const startTime = Date.now();

  try {
    // Normalize QID
    const normalizedQid = qid.toUpperCase().startsWith('Q') ? qid.toUpperCase() : `Q${qid}`;

    // Try index lookup first
    const index = await loadIndex();
    const entities = await loadEntities();

    let entity: Entity | undefined;

    if (index[normalizedQid] !== undefined) {
      entity = entities[index[normalizedQid]];
    } else {
      // Fallback to linear search
      entity = entities.find((e) => e.qid === normalizedQid);
    }

    if (!entity) {
      return jsonResponse(
        {
          success: false,
          error: { code: 'NOT_FOUND', message: `Entity ${normalizedQid} not found` },
          meta: { timestamp: new Date().toISOString(), cached: false },
        },
        { 'Cache-Control': 'public, max-age=60' },
        404
      );
    }

    return jsonResponse(
      {
        success: true,
        data: entity,
        meta: {
          timestamp: new Date().toISOString(),
          cached: false,
          took: Date.now() - startTime,
        },
      },
      { 'Cache-Control': 'public, max-age=3600' }
    );
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch entity' },
        meta: { timestamp: new Date().toISOString(), cached: false },
      },
      {},
      500
    );
  }
}

async function handleSearch(params: URLSearchParams): Promise<Response> {
  const startTime = Date.now();

  try {
    const q = params.get('q')?.toLowerCase();
    const type = params.get('type')?.toLowerCase();
    const limit = Math.min(parseInt(params.get('limit') ?? '20', 10), 100);
    const offset = parseInt(params.get('offset') ?? '0', 10);

    if (!q || q.length < 2) {
      return jsonResponse(
        {
          success: false,
          error: { code: 'INVALID_QUERY', message: 'Query must be at least 2 characters' },
          meta: { timestamp: new Date().toISOString(), cached: false },
        },
        {},
        400
      );
    }

    const entities = await loadEntities();

    let filtered = entities.filter((e) => {
      const labelMatch = e.label.toLowerCase().includes(q);
      const descMatch = e.description?.toLowerCase().includes(q);
      const aliasMatch = e.aliases?.some((a) => a.toLowerCase().includes(q));
      return labelMatch || descMatch || aliasMatch;
    });

    // Filter by type if specified
    if (type) {
      filtered = filtered.filter((e) => e.type.toLowerCase() === type);
    }

    const total = filtered.length;
    const paginated = filtered.slice(offset, offset + limit);

    return jsonResponse(
      {
        success: true,
        data: paginated,
        meta: {
          timestamp: new Date().toISOString(),
          cached: false,
          took: Date.now() - startTime,
        },
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + paginated.length < total,
        },
      },
      { 'Cache-Control': 'public, max-age=300' }
    );
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Search failed' },
        meta: { timestamp: new Date().toISOString(), cached: false },
      },
      {},
      500
    );
  }
}

async function handleAutocomplete(params: URLSearchParams): Promise<Response> {
  const startTime = Date.now();

  try {
    const q = params.get('q')?.toLowerCase();
    const limit = Math.min(parseInt(params.get('limit') ?? '10', 10), 50);

    if (!q || q.length < 1) {
      return jsonResponse(
        {
          success: true,
          data: [],
          meta: { timestamp: new Date().toISOString(), cached: false },
        },
        { 'Cache-Control': 'public, max-age=300' }
      );
    }

    const entities = await loadEntities();

    // Prefix match on label for autocomplete
    const matches = entities
      .filter((e) => e.label.toLowerCase().startsWith(q))
      .slice(0, limit)
      .map((e) => ({
        qid: e.qid,
        label: e.label,
        description: e.description,
        type: e.type,
      }));

    return jsonResponse(
      {
        success: true,
        data: matches,
        meta: {
          timestamp: new Date().toISOString(),
          cached: false,
          took: Date.now() - startTime,
        },
      },
      { 'Cache-Control': 'public, max-age=300' }
    );
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Autocomplete failed' },
        meta: { timestamp: new Date().toISOString(), cached: false },
      },
      {},
      500
    );
  }
}

async function handleManifest(): Promise<Response> {
  const startTime = Date.now();

  const manifest = await loadManifest();

  if (!manifest) {
    // Generate basic manifest from entities
    const entities = await loadEntities();
    const basicManifest = {
      version: VERSION,
      generatedAt: new Date().toISOString(),
      totalEntities: entities.length,
    };

    return jsonResponse(
      {
        success: true,
        data: basicManifest,
        meta: {
          timestamp: new Date().toISOString(),
          cached: false,
          took: Date.now() - startTime,
        },
      },
      { 'Cache-Control': 'public, max-age=3600' }
    );
  }

  return jsonResponse(
    {
      success: true,
      data: manifest,
      meta: {
        timestamp: new Date().toISOString(),
        cached: false,
        took: Date.now() - startTime,
      },
    },
    { 'Cache-Control': 'public, max-age=3600' }
  );
}

// =============================================================================
// Helpers
// =============================================================================

function jsonResponse(
  data: unknown,
  headers: Record<string, string> = {},
  status = 200
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

function parseRoute(pathname: string): { route: string; params: Record<string, string> } {
  const parts = pathname.replace(/^\/|\/$/g, '').split('/').filter(Boolean);

  if (parts.length === 0) return { route: 'root', params: {} };
  if (parts[0] === 'health') return { route: 'health', params: {} };
  if (parts[0] === 'manifest') return { route: 'manifest', params: {} };
  if (parts[0] === 'search') return { route: 'search', params: {} };
  if (parts[0] === 'autocomplete') return { route: 'autocomplete', params: {} };

  if (parts[0] === 'entity' && parts.length >= 2) {
    return { route: 'entity', params: { qid: parts[1] } };
  }

  return { route: 'not_found', params: {} };
}

// =============================================================================
// Main Handler
// =============================================================================

export default {
  async fetch(request: Request): Promise<Response> {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const { route, params } = parseRoute(url.pathname);

    let response: Response;

    switch (route) {
      case 'root':
        response = handleRoot();
        break;
      case 'health':
        response = await handleHealth();
        break;
      case 'entity':
        response = await handleGetEntity(params.qid);
        break;
      case 'search':
        response = await handleSearch(url.searchParams);
        break;
      case 'autocomplete':
        response = await handleAutocomplete(url.searchParams);
        break;
      case 'manifest':
        response = await handleManifest();
        break;
      default:
        response = jsonResponse(
          {
            success: false,
            error: { code: 'NOT_FOUND', message: `Endpoint not found: ${url.pathname}` },
            meta: { timestamp: new Date().toISOString(), cached: false },
          },
          {},
          404
        );
    }

    return withCors(response);
  },
};
