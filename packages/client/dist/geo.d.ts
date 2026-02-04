/**
 * Geo query operations for the Wikidata client
 * @module geo
 */
import type { WikidataClient, RequestOptions } from './client.js';
import type { WikidataEntity } from '@wiki.org.ai/types';
/**
 * Bounding box for geo queries
 */
export interface BoundingBox {
    /** Minimum latitude (south) */
    minLat: number;
    /** Maximum latitude (north) */
    maxLat: number;
    /** Minimum longitude (west) */
    minLon: number;
    /** Maximum longitude (east) */
    maxLon: number;
}
/**
 * Point for geo queries
 */
export interface GeoPoint {
    /** Latitude in degrees (-90 to 90) */
    latitude: number;
    /** Longitude in degrees (-180 to 180) */
    longitude: number;
}
/**
 * Geo entity result
 */
export interface GeoEntity {
    /** Entity ID */
    id: string;
    /** Label in the requested language */
    label: string | null;
    /** Description in the requested language */
    description: string | null;
    /** Geographic coordinate */
    coordinate: GeoPoint;
    /** Distance from query point in meters (if nearby query) */
    distance?: number;
    /** Instance of type IDs */
    instanceOf: string[];
    /** Full entity data (if requested) */
    entity?: WikidataEntity;
}
/**
 * Geo query response
 */
export interface GeoQueryResponse {
    /** Entities within the query area */
    entities: GeoEntity[];
    /** Total count (may be estimated) */
    total: number;
    /** Query bounding box (computed from radius if applicable) */
    boundingBox: BoundingBox;
    /** Continuation token for pagination */
    continuation?: string;
}
/**
 * Base geo query options
 */
export interface GeoQueryOptions extends RequestOptions {
    /** Maximum number of results (default: 100, max: 1000) */
    limit?: number;
    /** Filter by instance of type IDs */
    types?: string[];
    /** Language for labels and descriptions */
    language?: string;
    /** Include distance in results */
    includeDistance?: boolean;
    /** Include full entity data */
    includeEntity?: boolean;
    /** Continuation token for pagination */
    continuation?: string;
}
/**
 * Nearby query options (extends GeoQueryOptions with radius)
 */
export interface NearbyQueryOptions extends GeoQueryOptions {
    /** Radius in meters (default: 1000, max: 100000) */
    radius?: number;
}
/**
 * Within bounds query options
 */
export interface WithinBoundsOptions extends GeoQueryOptions {
    /** Bounding box as [minLat, minLon, maxLat, maxLon] */
    bounds: [number, number, number, number];
}
export declare class GeoOperations {
    private client;
    /** Earth radius in meters */
    private static readonly EARTH_RADIUS_METERS;
    private readonly internalClient;
    constructor(client: WikidataClient);
    /**
     * Find entities near a geographic point
     *
     * @param options - Nearby query options including lat, lng, and radius
     * @returns Geo query response with entities sorted by distance
     *
     * @example
     * ```typescript
     * // Find museums within 5km of the Eiffel Tower
     * const result = await geo.nearby({
     *   lat: 48.8584,
     *   lng: 2.2945,
     *   radius: 5000,
     *   types: ['Q33506'], // museums
     *   limit: 50
     * });
     *
     * for (const entity of result.entities) {
     *   console.log(`${entity.label}: ${entity.distance}m away`);
     * }
     * ```
     */
    nearby(options: {
        lat: number;
        lng: number;
        radius?: number;
        types?: string[];
        limit?: number;
        language?: string;
        includeEntity?: boolean;
    }): Promise<GeoQueryResponse>;
    /**
     * Find entities within a bounding box
     *
     * @param options - Within bounds options
     * @returns Geo query response with entities in the bounds
     *
     * @example
     * ```typescript
     * // Find all entities in central Paris
     * const result = await geo.within({
     *   bounds: [48.84, 2.32, 48.87, 2.36],
     *   types: ['Q41176'], // buildings
     *   limit: 100
     * });
     * ```
     */
    within(options: WithinBoundsOptions): Promise<GeoQueryResponse>;
    /**
     * Find entities within a bounding box (alias for backward compatibility)
     * @deprecated Use within() instead
     */
    findInBoundingBox(box: BoundingBox, options?: GeoQueryOptions): Promise<GeoQueryResponse>;
    /**
     * Find entities near a point (alias for backward compatibility)
     * @deprecated Use nearby() instead
     */
    findNearby(point: GeoPoint, options: NearbyQueryOptions): Promise<GeoQueryResponse>;
    /**
     * Find the nearest entity to a point
     *
     * @param point - Geographic point
     * @param options - Query options
     * @returns The nearest entity or null
     *
     * @example
     * ```typescript
     * const nearest = await geo.findNearest(
     *   { latitude: 48.8584, longitude: 2.2945 },
     *   { types: ['Q33506'] } // museums
     * );
     * ```
     */
    findNearest(point: GeoPoint, options?: GeoQueryOptions): Promise<GeoEntity | null>;
    /**
     * Find the K nearest entities to a point
     *
     * @param point - Geographic point
     * @param k - Number of entities to return
     * @param options - Query options
     * @returns Array of nearest entities
     *
     * @example
     * ```typescript
     * const nearest5 = await geo.findKNearest(
     *   { latitude: 48.8584, longitude: 2.2945 },
     *   5,
     *   { types: ['Q3918'] } // universities
     * );
     * ```
     */
    findKNearest(point: GeoPoint, k: number, options?: Omit<GeoQueryOptions, 'limit'>): Promise<GeoEntity[]>;
    /**
     * Get entities along a route (simplified - line between two points)
     *
     * @param start - Start point
     * @param end - End point
     * @param options - Query options with buffer distance
     * @returns Entities along the route
     *
     * @example
     * ```typescript
     * // Find restaurants along a route
     * const route = await geo.findAlongRoute(
     *   { latitude: 48.8584, longitude: 2.2945 },
     *   { latitude: 48.8606, longitude: 2.3376 },
     *   { bufferMeters: 500, types: ['Q11707'] } // restaurants
     * );
     * ```
     */
    findAlongRoute(start: GeoPoint, end: GeoPoint, options?: GeoQueryOptions & {
        bufferMeters?: number;
    }): Promise<GeoEntity[]>;
    /**
     * Calculate the distance between two points in meters using the Haversine formula
     *
     * @param point1 - First point
     * @param point2 - Second point
     * @returns Distance in meters
     *
     * @example
     * ```typescript
     * const distance = geo.calculateDistance(
     *   { latitude: 48.8584, longitude: 2.2945 },
     *   { latitude: 48.8606, longitude: 2.3376 }
     * );
     * console.log(`${distance}m`);
     * ```
     */
    calculateDistance(point1: GeoPoint, point2: GeoPoint): number;
    /**
     * Calculate a bounding box from a center point and radius
     *
     * @param center - Center point
     * @param radiusMeters - Radius in meters
     * @returns Bounding box
     */
    calculateBoundingBox(center: GeoPoint, radiusMeters: number): BoundingBox;
    /**
     * Calculate the center point of a bounding box
     *
     * @param box - Bounding box
     * @returns Center point
     */
    calculateCenter(box: BoundingBox): GeoPoint;
    /**
     * Check if a point is within a bounding box
     *
     * @param point - Point to check
     * @param box - Bounding box
     * @returns True if point is within box
     */
    isWithinBounds(point: GeoPoint, box: BoundingBox): boolean;
    /**
     * Validate that coordinates are valid
     * @internal
     */
    private validateCoordinate;
    /**
     * Check if a point is near a line segment
     * @internal
     */
    private isNearLine;
}
/**
 * Create geo operations for a client
 *
 * @param client - WikidataClient instance
 * @returns GeoOperations instance
 */
export declare function createGeoOperations(client: WikidataClient): GeoOperations;
//# sourceMappingURL=geo.d.ts.map