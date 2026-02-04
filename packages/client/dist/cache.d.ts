/**
 * Cache utilities for the WikidataClient SDK
 *
 * Re-exports LRUCache from @org.ai/cache and provides Wikidata-specific cache keys.
 *
 * @module cache
 */
export { LRUCache, createCache } from '@org.ai/cache';
export type { CacheOptions, CacheStats, CacheEntry } from '@org.ai/cache';
/**
 * Wikidata-specific cache key builders for consistent key generation
 */
export declare const CacheKeys: {
    /**
     * Build a cache key for an entity
     */
    readonly entity: (id: string) => string;
    /**
     * Build a cache key for entity labels
     */
    readonly entityLabel: (id: string, language: string) => string;
    /**
     * Build a cache key for a search query
     */
    readonly search: (query: string, language: string, options?: object) => string;
    /**
     * Build a cache key for autocomplete
     */
    readonly autocomplete: (prefix: string, language: string) => string;
    /**
     * Build a cache key for external ID lookup
     */
    readonly externalId: (propertyId: string, externalId: string) => string;
    /**
     * Build a cache key for geo queries
     */
    readonly geoNearby: (lat: number, lng: number, radius: number) => string;
    /**
     * Build a cache key for geo bounding box queries
     */
    readonly geoBounds: (bounds: [number, number, number, number]) => string;
    /**
     * Build a cache key for related entities
     */
    readonly related: (entityId: string, propertyId: string, reverse: boolean) => string;
    /**
     * Build a cache key for instances of a type
     */
    readonly instancesOf: (typeId: string, limit: number, offset: number) => string;
    /**
     * Build a cache key for subclasses of a type
     */
    readonly subclassesOf: (typeId: string) => string;
};
//# sourceMappingURL=cache.d.ts.map