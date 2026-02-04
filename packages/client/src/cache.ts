/**
 * Cache utilities for the WikidataClient SDK
 *
 * Re-exports LRUCache from @dotdo/cache and provides Wikidata-specific cache keys.
 *
 * @module cache
 */

// Re-export LRUCache, cache key utilities, and types from @dotdo/cache
export { LRUCache, createCache, cacheKeyHelpers, CacheKeyBuilder, createCacheKeyBuilder } from '@dotdo/cache'
export type { CacheOptions, CacheStats, CacheEntry, SearchKeyOptions, GeoKeyOptions } from '@dotdo/cache'

import { cacheKeyHelpers } from '@dotdo/cache'

/**
 * Wikidata-specific cache key builders for consistent key generation
 *
 * Re-exports from @dotdo/cache with Wikidata-specific aliases for backward compatibility.
 */
export const CacheKeys = {
  /**
   * Build a cache key for an entity
   */
  entity: cacheKeyHelpers.entity,

  /**
   * Build a cache key for entity labels
   */
  entityLabel: cacheKeyHelpers.label,

  /**
   * Build a cache key for a search query
   */
  search: cacheKeyHelpers.search,

  /**
   * Build a cache key for autocomplete
   */
  autocomplete: (prefix: string, language: string): string =>
    cacheKeyHelpers.autocomplete(prefix, language),

  /**
   * Build a cache key for external ID lookup
   */
  externalId: cacheKeyHelpers.externalId,

  /**
   * Build a cache key for geo queries
   */
  geoNearby: (lat: number, lng: number, radius: number): string =>
    cacheKeyHelpers.geo(lat, lng, radius),

  /**
   * Build a cache key for geo bounding box queries
   */
  geoBounds: (bounds: [number, number, number, number]): string =>
    cacheKeyHelpers.geoBounds(bounds[0], bounds[2], bounds[1], bounds[3]),

  /**
   * Build a cache key for related entities
   */
  related: (entityId: string, propertyId: string, reverse: boolean): string =>
    cacheKeyHelpers.related(entityId, propertyId, reverse ? 'reverse' : 'forward'),

  /**
   * Build a cache key for instances of a type
   */
  instancesOf: (typeId: string, limit: number, offset: number): string =>
    cacheKeyHelpers.instances(typeId, limit, offset),

  /**
   * Build a cache key for subclasses of a type
   */
  subclassesOf: cacheKeyHelpers.subclasses,
} as const
