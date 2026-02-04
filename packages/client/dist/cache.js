/**
 * Cache utilities for the WikidataClient SDK
 *
 * Re-exports LRUCache from @org.ai/cache and provides Wikidata-specific cache keys.
 *
 * @module cache
 */
// Re-export LRUCache and types from @org.ai/cache
export { LRUCache, createCache } from '@org.ai/cache';
/**
 * Wikidata-specific cache key builders for consistent key generation
 */
export const CacheKeys = {
    /**
     * Build a cache key for an entity
     */
    entity(id) {
        return `entity:${id}`;
    },
    /**
     * Build a cache key for entity labels
     */
    entityLabel(id, language) {
        return `label:${id}:${language}`;
    },
    /**
     * Build a cache key for a search query
     */
    search(query, language, options) {
        const optionsHash = options ? `:${JSON.stringify(options)}` : '';
        return `search:${language}:${query}${optionsHash}`;
    },
    /**
     * Build a cache key for autocomplete
     */
    autocomplete(prefix, language) {
        return `autocomplete:${language}:${prefix}`;
    },
    /**
     * Build a cache key for external ID lookup
     */
    externalId(propertyId, externalId) {
        return `extid:${propertyId}:${externalId}`;
    },
    /**
     * Build a cache key for geo queries
     */
    geoNearby(lat, lng, radius) {
        const latRounded = Math.round(lat * 1000) / 1000;
        const lngRounded = Math.round(lng * 1000) / 1000;
        return `geo:nearby:${latRounded}:${lngRounded}:${radius}`;
    },
    /**
     * Build a cache key for geo bounding box queries
     */
    geoBounds(bounds) {
        const rounded = bounds.map((b) => Math.round(b * 1000) / 1000);
        return `geo:bounds:${rounded.join(':')}`;
    },
    /**
     * Build a cache key for related entities
     */
    related(entityId, propertyId, reverse) {
        return `related:${entityId}:${propertyId}:${reverse ? 'rev' : 'fwd'}`;
    },
    /**
     * Build a cache key for instances of a type
     */
    instancesOf(typeId, limit, offset) {
        return `instances:${typeId}:${limit}:${offset}`;
    },
    /**
     * Build a cache key for subclasses of a type
     */
    subclassesOf(typeId) {
        return `subclasses:${typeId}`;
    },
};
//# sourceMappingURL=cache.js.map