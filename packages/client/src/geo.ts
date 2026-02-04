/**
 * Geo query operations for the Wikidata client
 * @module geo
 */

import type { WikidataClient, RequestOptions, ApiResponse } from './client.js';
import { CacheKeys } from './cache.js';
import { WikidataValidationError } from './errors.js';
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

/**
 * Geo operations class
 *
 * @example
 * ```typescript
 * const geo = new GeoOperations(client);
 *
 * // Find nearby entities
 * const nearby = await geo.nearby({
 *   lat: 48.8584,
 *   lng: 2.2945,
 *   radius: 1000,
 *   types: ['Q570116'] // tourist attractions
 * });
 *
 * // Find entities within bounds
 * const within = await geo.within({
 *   bounds: [48.8, 2.2, 48.9, 2.4]
 * });
 * ```
 */
// Type for internal client with request method
interface InternalClient extends WikidataClient {
  request<T>(
    path: string,
    options?: RequestOptions & { method?: string; body?: unknown; cacheKey?: string }
  ): Promise<ApiResponse<T>>;
}

export class GeoOperations {
  /** Earth radius in meters */
  private static readonly EARTH_RADIUS_METERS = 6371000;
  private readonly internalClient: InternalClient;

  constructor(private client: WikidataClient) {
    this.internalClient = client as unknown as InternalClient;
  }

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
  async nearby(options: {
    lat: number;
    lng: number;
    radius?: number;
    types?: string[];
    limit?: number;
    language?: string;
    includeEntity?: boolean;
  }): Promise<GeoQueryResponse> {
    this.validateCoordinate(options.lat, options.lng);

    const radius = Math.min(options.radius ?? 1000, 100000);
    const limit = Math.min(options.limit ?? 100, 1000);
    const language = options.language ?? this.client.getDefaultLanguage();

    const params = new URLSearchParams();
    params.set('lat', String(options.lat));
    params.set('lng', String(options.lng));
    params.set('radius', String(radius));
    params.set('limit', String(limit));
    params.set('language', language);
    params.set('includeDistance', 'true');

    if (options.types?.length) {
      params.set('types', options.types.join(','));
    }

    if (options.includeEntity) {
      params.set('includeEntity', 'true');
    }

    const cacheKey = CacheKeys.geoNearby(options.lat, options.lng, radius);

    const response = await this.internalClient.request<{
      entities: GeoEntity[];
      total: number;
      continuation?: string;
    }>(`/geo/nearby?${params}`, {
      cacheKey,
      cacheTtl: 300000, // 5 minutes for geo queries
    });

    // Calculate bounding box from center and radius
    const boundingBox = this.calculateBoundingBox(
      { latitude: options.lat, longitude: options.lng },
      radius
    );

    return {
      entities: response.data.entities,
      total: response.data.total,
      boundingBox,
      continuation: response.data.continuation,
    };
  }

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
  async within(options: WithinBoundsOptions): Promise<GeoQueryResponse> {
    const [minLat, minLon, maxLat, maxLon] = options.bounds;

    // Validate bounds
    this.validateCoordinate(minLat, minLon);
    this.validateCoordinate(maxLat, maxLon);

    if (minLat >= maxLat) {
      throw new WikidataValidationError(
        'minLat must be less than maxLat',
        'bounds',
        options.bounds
      );
    }

    if (minLon >= maxLon) {
      throw new WikidataValidationError(
        'minLon must be less than maxLon',
        'bounds',
        options.bounds
      );
    }

    const limit = Math.min(options.limit ?? 100, 1000);
    const language = options.language ?? this.client.getDefaultLanguage();

    const params = new URLSearchParams();
    params.set('minLat', String(minLat));
    params.set('minLon', String(minLon));
    params.set('maxLat', String(maxLat));
    params.set('maxLon', String(maxLon));
    params.set('limit', String(limit));
    params.set('language', language);

    if (options.types?.length) {
      params.set('types', options.types.join(','));
    }

    if (options.includeDistance) {
      params.set('includeDistance', 'true');
    }

    if (options.includeEntity) {
      params.set('includeEntity', 'true');
    }

    if (options.continuation) {
      params.set('continuation', options.continuation);
    }

    const cacheKey = CacheKeys.geoBounds(options.bounds);

    const response = await this.internalClient.request<{
      entities: GeoEntity[];
      total: number;
      continuation?: string;
    }>(`/geo/within?${params}`, {
      cacheKey,
      cacheTtl: 300000,
    });

    return {
      entities: response.data.entities,
      total: response.data.total,
      boundingBox: { minLat, minLon, maxLat, maxLon },
      continuation: response.data.continuation,
    };
  }

  /**
   * Find entities within a bounding box (alias for backward compatibility)
   * @deprecated Use within() instead
   */
  async findInBoundingBox(
    box: BoundingBox,
    options?: GeoQueryOptions
  ): Promise<GeoQueryResponse> {
    return this.within({
      ...options,
      bounds: [box.minLat, box.minLon, box.maxLat, box.maxLon],
    });
  }

  /**
   * Find entities near a point (alias for backward compatibility)
   * @deprecated Use nearby() instead
   */
  async findNearby(
    point: GeoPoint,
    options: NearbyQueryOptions
  ): Promise<GeoQueryResponse> {
    return this.nearby({
      lat: point.latitude,
      lng: point.longitude,
      radius: options.radius,
      types: options.types,
      limit: options.limit,
      language: options.language,
      includeEntity: options.includeEntity,
    });
  }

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
  async findNearest(
    point: GeoPoint,
    options?: GeoQueryOptions
  ): Promise<GeoEntity | null> {
    const response = await this.nearby({
      lat: point.latitude,
      lng: point.longitude,
      radius: 100000, // 100km initial search
      limit: 1,
      types: options?.types,
      language: options?.language,
      includeEntity: options?.includeEntity,
    });

    return response.entities[0] ?? null;
  }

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
  async findKNearest(
    point: GeoPoint,
    k: number,
    options?: Omit<GeoQueryOptions, 'limit'>
  ): Promise<GeoEntity[]> {
    const response = await this.nearby({
      lat: point.latitude,
      lng: point.longitude,
      radius: 100000, // 100km initial search
      limit: k,
      types: options?.types,
      language: options?.language,
      includeEntity: options?.includeEntity,
    });

    return response.entities;
  }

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
  async findAlongRoute(
    start: GeoPoint,
    end: GeoPoint,
    options?: GeoQueryOptions & { bufferMeters?: number }
  ): Promise<GeoEntity[]> {
    const bufferMeters = options?.bufferMeters ?? 1000;

    // Calculate bounding box that contains the route
    const box: BoundingBox = {
      minLat: Math.min(start.latitude, end.latitude),
      maxLat: Math.max(start.latitude, end.latitude),
      minLon: Math.min(start.longitude, end.longitude),
      maxLon: Math.max(start.longitude, end.longitude),
    };

    // Add buffer
    const latBuffer = bufferMeters / 111000; // Rough conversion
    const lonBuffer = bufferMeters / (111000 * Math.cos((box.minLat * Math.PI) / 180));

    box.minLat -= latBuffer;
    box.maxLat += latBuffer;
    box.minLon -= lonBuffer;
    box.maxLon += lonBuffer;

    const response = await this.within({
      bounds: [box.minLat, box.minLon, box.maxLat, box.maxLon],
      types: options?.types,
      limit: options?.limit,
      language: options?.language,
      includeEntity: options?.includeEntity,
    });

    // Filter to entities near the line
    return response.entities.filter((entity) =>
      this.isNearLine(entity.coordinate, start, end, bufferMeters)
    );
  }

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
  calculateDistance(point1: GeoPoint, point2: GeoPoint): number {
    const R = GeoOperations.EARTH_RADIUS_METERS;
    const lat1 = (point1.latitude * Math.PI) / 180;
    const lat2 = (point2.latitude * Math.PI) / 180;
    const deltaLat = ((point2.latitude - point1.latitude) * Math.PI) / 180;
    const deltaLon = ((point2.longitude - point1.longitude) * Math.PI) / 180;

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Calculate a bounding box from a center point and radius
   *
   * @param center - Center point
   * @param radiusMeters - Radius in meters
   * @returns Bounding box
   */
  calculateBoundingBox(center: GeoPoint, radiusMeters: number): BoundingBox {
    const latDelta = radiusMeters / 111000;
    const lonDelta = radiusMeters / (111000 * Math.cos((center.latitude * Math.PI) / 180));

    return {
      minLat: center.latitude - latDelta,
      maxLat: center.latitude + latDelta,
      minLon: center.longitude - lonDelta,
      maxLon: center.longitude + lonDelta,
    };
  }

  /**
   * Calculate the center point of a bounding box
   *
   * @param box - Bounding box
   * @returns Center point
   */
  calculateCenter(box: BoundingBox): GeoPoint {
    return {
      latitude: (box.minLat + box.maxLat) / 2,
      longitude: (box.minLon + box.maxLon) / 2,
    };
  }

  /**
   * Check if a point is within a bounding box
   *
   * @param point - Point to check
   * @param box - Bounding box
   * @returns True if point is within box
   */
  isWithinBounds(point: GeoPoint, box: BoundingBox): boolean {
    return (
      point.latitude >= box.minLat &&
      point.latitude <= box.maxLat &&
      point.longitude >= box.minLon &&
      point.longitude <= box.maxLon
    );
  }

  /**
   * Validate that coordinates are valid
   * @internal
   */
  private validateCoordinate(lat: number, lng: number): void {
    if (typeof lat !== 'number' || isNaN(lat) || lat < -90 || lat > 90) {
      throw new WikidataValidationError(
        `Invalid latitude: ${lat}. Must be between -90 and 90.`,
        'latitude',
        lat
      );
    }

    if (typeof lng !== 'number' || isNaN(lng) || lng < -180 || lng > 180) {
      throw new WikidataValidationError(
        `Invalid longitude: ${lng}. Must be between -180 and 180.`,
        'longitude',
        lng
      );
    }
  }

  /**
   * Check if a point is near a line segment
   * @internal
   */
  private isNearLine(
    point: GeoPoint,
    lineStart: GeoPoint,
    lineEnd: GeoPoint,
    maxDistance: number
  ): boolean {
    const d1 = this.calculateDistance(point, lineStart);
    const d2 = this.calculateDistance(point, lineEnd);
    const lineLength = this.calculateDistance(lineStart, lineEnd);

    // If point is beyond the line segment, check distance to endpoints
    if (d1 > lineLength || d2 > lineLength) {
      return Math.min(d1, d2) <= maxDistance;
    }

    // Calculate perpendicular distance using Heron's formula
    const s = (d1 + d2 + lineLength) / 2;
    const area = Math.sqrt(Math.max(0, s * (s - d1) * (s - d2) * (s - lineLength)));
    const perpDistance = (2 * area) / lineLength;

    return perpDistance <= maxDistance;
  }
}

/**
 * Create geo operations for a client
 *
 * @param client - WikidataClient instance
 * @returns GeoOperations instance
 */
export function createGeoOperations(client: WikidataClient): GeoOperations {
  return new GeoOperations(client);
}
