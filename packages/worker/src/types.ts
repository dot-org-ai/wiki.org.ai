/**
 * @wiki.org.ai/worker
 * Request/response types for Wikidata API
 */

import type { WikidataEntity, EntityType, Statement, DataValue } from '@wiki.org.ai/types';

// =============================================================================
// Environment Types
// =============================================================================

/**
 * Cloudflare Worker environment bindings
 */
export interface Env {
  /** Cloudflare Static Assets binding for Parquet files */
  ASSETS: Fetcher;
  /** Rate limiting binding */
  RATE_LIMITER?: RateLimit;
  /** Environment name */
  ENVIRONMENT: string;
  /** Base URL for assets (CDN URL) */
  ASSETS_BASE_URL?: string;
}

/**
 * Rate limit binding interface
 */
export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

// =============================================================================
// Manifest Types
// =============================================================================

/**
 * Partition names for entity type-based partitioning
 */
export type PartitionName =
  | 'scholarly'
  | 'humans'
  | 'taxons'
  | 'places'
  | 'astronomical'
  | 'organizations'
  | 'works'
  | 'general';

/**
 * Range information for a partition file
 */
export interface PartitionRange {
  file: string;
  startId: number;
  endId: number;
  count: number;
  sizeBytes: number;
}

/**
 * Partition manifest
 */
export interface PartitionManifest {
  files: string[];
  count: number;
  sizeBytes: number;
  ranges?: PartitionRange[];
}

/**
 * External ID index entry
 */
export interface ExternalIdIndex {
  /** Property ID -> file mapping */
  properties: Record<string, {
    files: string[];
    count: number;
  }>;
}

/**
 * Geo index entry
 */
export interface GeoIndex {
  /** Geohash prefix -> file mapping */
  cells: Record<string, {
    file: string;
    count: number;
    bounds: {
      minLat: number;
      maxLat: number;
      minLon: number;
      maxLon: number;
    };
  }>;
}

/**
 * Search index entry
 */
export interface SearchIndex {
  /** Language -> index files */
  languages: Record<string, {
    files: string[];
    count: number;
  }>;
}

/**
 * Complete file manifest
 */
export interface FileManifest {
  version: string;
  generatedAt: string;
  totalEntities: number;
  totalSizeBytes: number;
  totalFiles: number;
  partitions: Record<PartitionName, PartitionManifest>;
  properties: {
    file: string;
    count: number;
    sizeBytes: number;
  };
  /** External ID lookup indexes */
  externalIds?: ExternalIdIndex;
  /** Geo indexes */
  geo?: GeoIndex;
  /** Search indexes */
  search?: SearchIndex;
  /** Type instance indexes */
  typeInstances?: Record<string, {
    files: string[];
    count: number;
  }>;
}

// =============================================================================
// API Request Types
// =============================================================================

/**
 * Entity lookup request
 */
export interface EntityRequest {
  id: string;
  language?: string;
  props?: string[];
}

/**
 * Batch entity request
 */
export interface BatchEntityRequest {
  ids: string[];
  language?: string;
  props?: string[];
}

/**
 * Search request
 */
export interface SearchRequest {
  query: string;
  language?: string;
  type?: EntityType;
  limit?: number;
  offset?: number;
}

/**
 * Autocomplete request
 */
export interface AutocompleteRequest {
  query: string;
  language?: string;
  limit?: number;
}

/**
 * External ID lookup request
 */
export interface LookupRequest {
  property: string;
  value: string;
}

/**
 * Geo nearby request
 */
export interface GeoNearbyRequest {
  lat: number;
  lng: number;
  radius?: number; // meters, default 10000
  limit?: number;
  type?: string; // Q-ID to filter by instance of
}

/**
 * Geo bounding box request
 */
export interface GeoBoundsRequest {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  limit?: number;
  type?: string;
}

/**
 * Type instances request
 */
export interface TypeInstancesRequest {
  typeId: string;
  limit?: number;
  offset?: number;
}

/**
 * Related entities request
 */
export interface RelatedRequest {
  entityId: string;
  property: string;
  direction?: 'forward' | 'reverse';
  limit?: number;
}

/**
 * Complex query request (POST /query)
 */
export interface QueryRequest {
  /** Filter conditions */
  filter?: QueryFilter;
  /** Fields to return */
  select?: string[];
  /** Sort order */
  sort?: QuerySort[];
  /** Pagination */
  limit?: number;
  offset?: number;
  /** Language for labels */
  language?: string;
}

/**
 * Query filter
 */
export interface QueryFilter {
  /** Entity type filter */
  type?: EntityType;
  /** Instance of (P31) filter */
  instanceOf?: string | string[];
  /** Property existence filter */
  hasProperty?: string | string[];
  /** Property value filter */
  claims?: Record<string, unknown>;
  /** Full-text search */
  search?: string;
  /** Geo filter */
  geo?: {
    near?: { lat: number; lng: number; radius: number };
    within?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  };
}

/**
 * Query sort specification
 */
export interface QuerySort {
  field: string;
  order: 'asc' | 'desc';
}

// =============================================================================
// API Response Types
// =============================================================================

/**
 * Base API response
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ResponseMeta;
}

/**
 * API error
 */
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Response metadata
 */
export interface ResponseMeta {
  timestamp: string;
  cached: boolean;
  cacheAge?: number;
  took?: number;
  version?: string;
}

/**
 * Entity response
 */
export interface EntityResponse {
  entity: WikidataEntity;
}

/**
 * Batch entity response
 */
export interface BatchEntityResponse {
  entities: Record<string, WikidataEntity>;
  missing: string[];
}

/**
 * Search result item
 */
export interface SearchResultItem {
  id: string;
  label: string | null;
  description: string | null;
  type: EntityType;
  score?: number;
  match?: {
    type: 'label' | 'alias' | 'description';
    language: string;
    text: string;
  };
}

/**
 * Search response
 */
export interface SearchResponse {
  query: string;
  language: string;
  results: SearchResultItem[];
  total: number;
  offset: number;
  limit: number;
}

/**
 * Autocomplete suggestion
 */
export interface AutocompleteSuggestion {
  id: string;
  label: string;
  description: string | null;
}

/**
 * Autocomplete response
 */
export interface AutocompleteResponse {
  query: string;
  language: string;
  suggestions: AutocompleteSuggestion[];
}

/**
 * Lookup response
 */
export interface LookupResponse {
  property: string;
  value: string;
  entityId: string | null;
  entity?: WikidataEntity;
}

/**
 * Geo result item
 */
export interface GeoResultItem {
  id: string;
  label: string | null;
  description: string | null;
  latitude: number;
  longitude: number;
  distance?: number; // meters from search point
  instanceOf?: string[];
}

/**
 * Geo response
 */
export interface GeoResponse {
  results: GeoResultItem[];
  total: number;
  bounds?: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
}

/**
 * Type instances response
 */
export interface TypeInstancesResponse {
  typeId: string;
  typeLabel?: string;
  instances: Array<{
    id: string;
    label: string | null;
    description: string | null;
  }>;
  total: number;
  offset: number;
  limit: number;
}

/**
 * Related entities response
 */
export interface RelatedResponse {
  entityId: string;
  property: string;
  propertyLabel?: string;
  direction: 'forward' | 'reverse';
  related: Array<{
    id: string;
    label: string | null;
    description: string | null;
  }>;
  total: number;
}

/**
 * Complex query response
 */
export interface QueryResponse {
  results: WikidataEntity[];
  total: number;
  offset: number;
  limit: number;
}

/**
 * Health check response
 */
export interface HealthResponse {
  status: 'ok' | 'degraded' | 'error';
  version: string;
  environment: string;
  timestamp: string;
  checks: {
    assets: boolean;
    cache: boolean;
    manifest: boolean;
  };
}

/**
 * Manifest info response
 */
export interface ManifestResponse {
  version: string;
  generatedAt: string;
  totalEntities: number;
  totalSizeBytes: number;
  totalFiles: number;
  partitions: Record<PartitionName, {
    count: number;
    files: number;
  }>;
}

// =============================================================================
// Cache Types
// =============================================================================

/**
 * Cache entry metadata
 */
export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

/**
 * Cache TTL configuration
 */
export interface CacheTTLConfig {
  /** Entity lookups (default: 1 hour) */
  entity: number;
  /** Search results (default: 5 minutes) */
  search: number;
  /** Manifest (default: 24 hours) */
  manifest: number;
  /** Type instances (default: 24 hours) */
  types: number;
  /** Geo results (default: 1 hour) */
  geo: number;
}

// =============================================================================
// Parquet Types
// =============================================================================

/**
 * Flattened entity record from Parquet
 */
export interface FlatEntity {
  id: string;
  label: string | null;
  description: string | null;
  types: string; // JSON array
  labels: string; // JSON object
  descriptions: string; // JSON object
  aliases: string; // JSON object
  sitelinks: string; // JSON object
  claims: string; // JSON object
  modified: string | null;
}

/**
 * Flattened property record from Parquet
 */
export interface FlatProperty {
  id: string;
  label: string | null;
  description: string | null;
  datatype: string;
  labels: string;
  descriptions: string;
  modified: string | null;
}

/**
 * Geo index record from Parquet
 */
export interface GeoRecord {
  id: string;
  label: string | null;
  latitude: number;
  longitude: number;
  geohash: string;
  instanceOf: string; // JSON array
}

/**
 * Search index record from Parquet
 */
export interface SearchRecord {
  id: string;
  label: string;
  labelNormalized: string;
  description: string | null;
  language: string;
  type: EntityType;
  popularity?: number;
}

/**
 * External ID index record from Parquet
 */
export interface ExternalIdRecord {
  entityId: string;
  propertyId: string;
  value: string;
}
