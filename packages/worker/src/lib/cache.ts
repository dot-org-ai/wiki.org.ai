/**
 * Edge caching utilities using Cache API
 * Zero-cost caching with Cloudflare's built-in Cache API
 */

import type { Env, CacheTTLConfig } from '../types.js'

// Cache instance
const CACHE_NAME = 'wiki-org-ai-v1'

/**
 * Default cache TTLs in seconds for Wikidata entities
 */
export const DEFAULT_CACHE_TTLS: CacheTTLConfig = {
  entity: 3600,      // 1 hour
  search: 300,       // 5 minutes
  manifest: 86400,   // 24 hours
  types: 86400,      // 24 hours
  geo: 3600,         // 1 hour
}

/**
 * Cache key prefixes
 */
export const CACHE_PREFIXES = {
  entity: 'e:',
  entities: 'es:',
  search: 's:',
  autocomplete: 'ac:',
  lookup: 'lu:',
  geo: 'geo:',
  types: 't:',
  related: 'rel:',
  manifest: 'manifest',
} as const

const PREFIX = 'wiki'

// =============================================================================
// Cache API Operations
// =============================================================================

/**
 * Build a cache URL for a key
 */
function cacheUrl(key: string): string {
  return `https://cache.wiki.org.ai/${key}`
}

/**
 * Get item from Cache API
 */
export async function cacheGet<T>(
  _env: Env,
  key: string
): Promise<{ data: T; age: number } | null> {
  try {
    const cache = await caches.open(CACHE_NAME)
    const response = await cache.match(cacheUrl(key))

    if (!response) return null

    const data = await response.json() as T
    const cachedAt = response.headers.get('x-cached-at')
    const age = cachedAt ? Math.floor((Date.now() - parseInt(cachedAt, 10)) / 1000) : 0

    return { data, age }
  } catch {
    return null
  }
}

/**
 * Set item in Cache API
 */
export async function cacheSet<T>(
  _env: Env,
  key: string,
  data: T,
  ttl: number
): Promise<void> {
  try {
    const cache = await caches.open(CACHE_NAME)
    const response = new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttl}`,
        'x-cached-at': Date.now().toString(),
      },
    })
    await cache.put(cacheUrl(key), response)
  } catch (error) {
    console.error('Cache set error:', error)
  }
}

/**
 * Delete item from cache
 */
export async function cacheDelete(_env: Env, key: string): Promise<void> {
  try {
    const cache = await caches.open(CACHE_NAME)
    await cache.delete(cacheUrl(key))
  } catch {
    // Ignore delete errors
  }
}

/**
 * Delete items matching a prefix (not supported by Cache API, returns 0)
 */
export async function cacheDeletePrefix(_env: Env, _prefix: string): Promise<number> {
  // Cache API doesn't support prefix deletion
  return 0
}

/**
 * Check if cache is healthy (always true for Cache API)
 */
export async function checkCacheHealth(_env: Env): Promise<boolean> {
  return true
}

// =============================================================================
// Cache Key Builders
// =============================================================================

export function entityCacheKey(id: string): string {
  return `${PREFIX}:${CACHE_PREFIXES.entity}${id}`
}

export function entitiesCacheKey(ids: string[]): string {
  return `${PREFIX}:${CACHE_PREFIXES.entities}${ids.sort().join(',')}`
}

export function searchCacheKey(
  query: string,
  language: string,
  type?: string,
  limit?: number,
  offset?: number
): string {
  const parts = [PREFIX, CACHE_PREFIXES.search, query, language]
  if (type) parts.push(`t:${type}`)
  if (limit) parts.push(`l:${limit}`)
  if (offset) parts.push(`o:${offset}`)
  return parts.join(':')
}

export function autocompleteCacheKey(
  query: string,
  language: string,
  limit?: number
): string {
  const parts = [PREFIX, CACHE_PREFIXES.autocomplete, query, language]
  if (limit) parts.push(`l:${limit}`)
  return parts.join(':')
}

export function lookupCacheKey(property: string, value: string): string {
  return `${PREFIX}:${CACHE_PREFIXES.lookup}${property}:${value}`
}

export function geoCacheKey(
  lat: number,
  lng: number,
  radius: number,
  limit?: number,
  type?: string
): string {
  const parts = [PREFIX, CACHE_PREFIXES.geo, lat.toFixed(4), lng.toFixed(4), radius.toString()]
  if (limit) parts.push(`l:${limit}`)
  if (type) parts.push(`t:${type}`)
  return parts.join(':')
}

export function geoBoundsCacheKey(
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number,
  limit?: number,
  type?: string
): string {
  return geoCacheKey((minLat + maxLat) / 2, (minLng + maxLng) / 2, 0, limit, type)
}

export function typesCacheKey(
  typeId: string,
  limit?: number,
  offset?: number
): string {
  return `${PREFIX}:t:${typeId}${limit ? `:l:${limit}` : ''}${offset ? `:o:${offset}` : ''}`
}

export function relatedCacheKey(
  entityId: string,
  property: string,
  direction: 'forward' | 'reverse',
  limit?: number
): string {
  const parts = [PREFIX, 'rel', entityId, property, direction === 'forward' ? 'fwd' : 'rev']
  if (limit) parts.push(`l:${limit}`)
  return parts.join(':')
}

export function manifestCacheKey(): string {
  return `${PREFIX}:${CACHE_PREFIXES.manifest}`
}

// =============================================================================
// HTTP Cache Headers
// =============================================================================

export function getCacheControl(ttl: number, isPublic = true): string {
  return `${isPublic ? 'public' : 'private'}, max-age=${ttl}`
}

export function withCacheHeaders(
  response: Response,
  ttl: number,
  cached: boolean,
  cacheAge?: number
): Response {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', getCacheControl(ttl))
  headers.set('X-Cache', cached ? 'HIT' : 'MISS')
  if (cacheAge !== undefined) {
    headers.set('Age', cacheAge.toString())
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

// Re-export for compatibility
export const httpCache = {
  cacheControl: getCacheControl,
  withHeaders: withCacheHeaders,
}

// =============================================================================
// Cache Warming (placeholder)
// =============================================================================

export async function warmPopularEntities(
  _env: Env,
  _entityIds: string[]
): Promise<void> {
  console.log('Cache warming initiated for popular entities')
}
