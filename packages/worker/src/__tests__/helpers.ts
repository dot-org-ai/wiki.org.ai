import { env } from 'cloudflare:test';

/**
 * Test helper utilities for wiki.org.ai worker tests
 */

/**
 * Create a mock manifest for testing
 */
export function createMockManifest() {
  return {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    totalEntities: 1000,
    totalSizeBytes: 1024 * 1024 * 10,
    totalFiles: 50,
    partitions: {
      scholarly: { files: [], count: 0, sizeBytes: 0 },
      humans: { files: [], count: 200, sizeBytes: 1024 * 1024 * 2 },
      taxons: { files: [], count: 100, sizeBytes: 1024 * 1024 * 1 },
      places: { files: [], count: 150, sizeBytes: 1024 * 1024 * 1.5 },
      astronomical: { files: [], count: 50, sizeBytes: 1024 * 1024 * 0.5 },
      organizations: { files: [], count: 100, sizeBytes: 1024 * 1024 * 1 },
      works: { files: [], count: 150, sizeBytes: 1024 * 1024 * 1.5 },
      general: { files: [], count: 250, sizeBytes: 1024 * 1024 * 2.5 },
    },
    properties: {
      file: 'properties.parquet',
      count: 100,
      sizeBytes: 1024 * 1024,
    },
  };
}

/**
 * Create a mock entity for testing
 */
export function createMockEntity(qid: string, label: string = 'Test Entity') {
  return {
    type: 'item',
    id: qid,
    labels: {
      en: { language: 'en', value: label },
    },
    descriptions: {
      en: { language: 'en', value: `Description for ${label}` },
    },
    aliases: {
      en: [{ language: 'en', value: `Alias for ${label}` }],
    },
    claims: {
      P31: [{
        mainsnak: {
          snaktype: 'value',
          property: 'P31',
          datavalue: {
            type: 'wikibase-entityid',
            value: { 'entity-type': 'item', 'numeric-id': 5, id: 'Q5' },
          },
        },
        type: 'statement',
        rank: 'normal',
      }],
    },
    sitelinks: {
      enwiki: {
        site: 'enwiki',
        title: label.replace(/ /g, '_'),
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(label.replace(/ /g, '_'))}`,
      },
    },
    modified: new Date().toISOString(),
  };
}

/**
 * Create a mock property for testing
 */
export function createMockProperty(pid: string, label: string = 'Test Property') {
  return {
    type: 'property',
    id: pid,
    labels: {
      en: { language: 'en', value: label },
    },
    descriptions: {
      en: { language: 'en', value: `Description for ${label}` },
    },
    aliases: {},
    claims: {},
    datatype: 'wikibase-item',
    modified: new Date().toISOString(),
  };
}

/**
 * Create a cache entry with proper structure
 */
function createCacheEntry<T>(data: T) {
  return {
    data,
    timestamp: Date.now(),
    ttl: 3600,
  };
}

/**
 * Seed cache with test data
 */
export async function seedCache(key: string, value: unknown, ttl: number = 3600) {
  const entry = createCacheEntry(value);
  await env.CACHE.put(key, JSON.stringify(entry), { expirationTtl: ttl });
}

/**
 * Clear all cache entries (for test cleanup)
 */
export async function clearCache() {
  const list = await env.CACHE.list();
  await Promise.all(list.keys.map((key) => env.CACHE.delete(key.name)));
}

/**
 * Extract JSON from response with type safety
 */
export async function getJsonResponse<T>(response: Response): Promise<{
  success: boolean;
  data?: T;
  error?: { code: string; message: string; details?: Record<string, unknown> };
  meta: { timestamp: string; cached: boolean; took?: number; cacheAge?: number };
}> {
  return response.json();
}

/**
 * Create a mock search result for testing
 */
export function createMockSearchResult(id: string, label: string, description: string | null = null) {
  return {
    id,
    label,
    description,
    type: 'item' as const,
    score: Math.random() * 100,
    match: {
      type: 'label' as const,
      language: 'en',
      text: label,
    },
  };
}

/**
 * Create a mock geo result for testing
 */
export function createMockGeoResult(id: string, label: string, lat: number, lng: number) {
  return {
    id,
    label,
    description: null,
    latitude: lat,
    longitude: lng,
    distance: Math.random() * 10000,
    instanceOf: ['Q515'],
  };
}

/**
 * Wait for a specified number of milliseconds
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
