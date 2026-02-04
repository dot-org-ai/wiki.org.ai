/**
 * Concordance Types
 *
 * Type definitions for cross-reference concordance indexes
 * linking Wikidata, GeoNames, Overture, and OSM.
 */

/**
 * Wikidata properties used for concordance lookups
 */
export const CONCORDANCE_PROPERTIES = {
  /** GeoNames ID (P1566) - links ~10M Wikidata entities */
  geonamesId: 'P1566',
  /** OSM relation ID (P402) - ~500K items */
  osmRelationId: 'P402',
  /** OSM node ID (P11693) - ~1M items */
  osmNodeId: 'P11693',
  /** Coordinate location (P625) - used for spatial matching */
  coordinate: 'P625',
} as const

/**
 * Source system identifiers
 */
export type ConcordanceSource = 'wikidata' | 'geonames' | 'overture' | 'osm'

/**
 * OSM element types
 */
export type OSMElementType = 'node' | 'way' | 'relation'

/**
 * Match confidence levels
 */
export type MatchConfidence = 'exact' | 'high' | 'medium' | 'low'

/**
 * Match method used to establish concordance
 */
export type MatchMethod =
  | 'property'       // Direct property link (e.g., P1566 for GeoNames)
  | 'coordinate'     // Coordinate proximity match
  | 'name'           // Name similarity match
  | 'combined'       // Coordinate + name combined match

/**
 * Base concordance record
 */
export interface ConcordanceRecord {
  /** Source system */
  source: ConcordanceSource
  /** Target system */
  target: ConcordanceSource
  /** Source ID */
  sourceId: string
  /** Target ID */
  targetId: string
  /** How the match was established */
  method: MatchMethod
  /** Confidence score (0-1) */
  confidence: number
  /** Confidence level category */
  confidenceLevel: MatchConfidence
}

/**
 * Wikidata to GeoNames concordance record
 */
export interface WikidataGeoNamesConcordance {
  /** Wikidata QID (e.g., "Q60") */
  qid: string
  /** GeoNames ID (e.g., 5128581) */
  geonamesId: number
  /** Match method (always 'property' for this concordance) */
  method: 'property'
  /** Confidence (always 1.0 for property-based matches) */
  confidence: 1.0
}

/**
 * Wikidata to Overture concordance record
 */
export interface WikidataOvertureConcordance {
  /** Wikidata QID */
  qid: string
  /** Overture GERS ID */
  overtureId: string
  /** Match method */
  method: MatchMethod
  /** Confidence score (0-1) */
  confidence: number
  /** Distance in meters (if coordinate matched) */
  distanceMeters?: number
  /** Name similarity score (0-1) */
  nameSimilarity?: number
  /** Wikidata label used for matching */
  wikidataLabel?: string
  /** Overture name used for matching */
  overtureName?: string
}

/**
 * GeoNames to Overture concordance record
 */
export interface GeoNamesOvertureConcordance {
  /** GeoNames ID */
  geonamesId: number
  /** Overture GERS ID */
  overtureId: string
  /** Match method */
  method: MatchMethod
  /** Confidence score (0-1) */
  confidence: number
  /** Distance in meters */
  distanceMeters?: number
  /** Name similarity score (0-1) */
  nameSimilarity?: number
}

/**
 * Wikidata to OSM concordance record
 */
export interface WikidataOSMConcordance {
  /** Wikidata QID */
  qid: string
  /** OSM ID (relation or node) */
  osmId: number
  /** OSM element type */
  osmType: OSMElementType
  /** Property used (P402 for relation, P11693 for node) */
  property: 'P402' | 'P11693'
  /** Match method (always 'property') */
  method: 'property'
  /** Confidence (always 1.0 for property-based matches) */
  confidence: 1.0
}

/**
 * Concordance index manifest
 */
export interface ConcordanceManifest {
  /** Generation timestamp */
  generatedAt: string
  /** Version identifier */
  version: string
  /** Total concordance count by type */
  counts: {
    wikidataGeonames: number
    wikidataOverture: number
    geonamesOverture: number
    wikidataOsm: number
  }
  /** File information */
  files: {
    /** Wikidata <-> GeoNames (single file, ~10M rows) */
    wikidataGeonames: {
      path: string
      count: number
      sizeBytes: number
    }
    /** Wikidata <-> Overture (partitioned) */
    wikidataOverture: {
      byQid: ConcordancePartitionInfo[]
      byOverture: ConcordancePartitionInfo[]
      totalCount: number
      totalSizeBytes: number
    }
    /** GeoNames <-> Overture */
    geonamesOverture: {
      path: string
      count: number
      sizeBytes: number
    }
    /** Wikidata <-> OSM */
    wikidataOsm: {
      path: string
      count: number
      sizeBytes: number
    }
  }
}

/**
 * Partition information for large concordance files
 */
export interface ConcordancePartitionInfo {
  /** File path relative to concordances directory */
  path: string
  /** Number of records */
  count: number
  /** File size in bytes */
  sizeBytes: number
  /** ID range (for QID partitions) */
  range?: {
    start: string
    end: string
  }
  /** Prefix (for Overture ID partitions) */
  prefix?: string
}

/**
 * Builder configuration
 */
export interface ConcordanceBuilderConfig {
  /** Output directory for concordance files */
  outputDir: string
  /** Wikidata dump path or directory */
  wikidataPath: string
  /** GeoNames data directory */
  geonamesDir?: string
  /** Overture data directory */
  overtureDir?: string
  /** Maximum file size for partitions (default: 25MB) */
  maxFileSizeBytes?: number
  /** Minimum confidence score for fuzzy matches (default: 0.8) */
  minConfidence?: number
  /** Maximum distance for coordinate matching in meters (default: 100) */
  maxDistanceMeters?: number
  /** Progress callback */
  onProgress?: (progress: ConcordanceBuildProgress) => void
  /** Resume from checkpoint */
  resume?: boolean
}

/**
 * Build progress information
 */
export interface ConcordanceBuildProgress {
  /** Current phase */
  phase: 'wikidata-geonames' | 'wikidata-overture' | 'geonames-overture' | 'wikidata-osm' | 'manifest'
  /** Records processed */
  processed: number
  /** Matches found */
  matched: number
  /** Processing rate (records/second) */
  rate: number
  /** Estimated time remaining (seconds) */
  etaSeconds?: number
  /** Current entity ID being processed */
  currentId?: string
  /** Files written so far */
  filesWritten: number
}

/**
 * Query options for concordance lookups
 */
export interface ConcordanceQueryOptions {
  /** Concordance directory path */
  concordanceDir: string
  /** Use memory cache for repeated lookups */
  useCache?: boolean
  /** Cache size limit (number of entries) */
  cacheSize?: number
}

/**
 * Query result with metadata
 */
export interface ConcordanceQueryResult<T> {
  /** Matched records */
  records: T[]
  /** Query time in milliseconds */
  queryTimeMs: number
  /** Whether result was from cache */
  cached: boolean
}

/**
 * Matching configuration for fuzzy concordance
 */
export interface MatchingConfig {
  /** Maximum distance in meters for coordinate matching */
  maxDistanceMeters: number
  /** Minimum name similarity score (0-1) */
  minNameSimilarity: number
  /** Minimum combined confidence score (0-1) */
  minConfidence: number
  /** Weight for distance score in combined scoring */
  distanceWeight: number
  /** Weight for name score in combined scoring */
  nameWeight: number
}

/**
 * Default matching configuration
 */
export const DEFAULT_MATCHING_CONFIG: MatchingConfig = {
  maxDistanceMeters: 100,
  minNameSimilarity: 0.6,
  minConfidence: 0.8,
  distanceWeight: 0.4,
  nameWeight: 0.6,
}

/**
 * Coordinate for matching
 */
export interface Coordinate {
  latitude: number
  longitude: number
}

/**
 * Candidate for fuzzy matching
 */
export interface MatchCandidate {
  /** Candidate ID */
  id: string
  /** Primary name */
  name: string
  /** Coordinate */
  coordinate: Coordinate
  /** Additional names (aliases) */
  aliases?: string[]
}

/**
 * Match result from fuzzy matching
 */
export interface FuzzyMatchResult {
  /** Candidate ID */
  candidateId: string
  /** Distance score (0-1, higher is closer) */
  distanceScore: number
  /** Name similarity score (0-1) */
  nameScore: number
  /** Combined confidence score */
  confidence: number
  /** Distance in meters */
  distanceMeters: number
  /** Best matching name */
  matchedName: string
}

/**
 * Parquet schema for Wikidata-GeoNames concordance
 */
export const WIKIDATA_GEONAMES_SCHEMA = {
  qid: 'STRING',
  geonamesId: 'INT64',
  method: 'STRING',
  confidence: 'FLOAT',
} as const

/**
 * Parquet schema for Wikidata-Overture concordance
 */
export const WIKIDATA_OVERTURE_SCHEMA = {
  qid: 'STRING',
  overtureId: 'STRING',
  method: 'STRING',
  confidence: 'FLOAT',
  distanceMeters: 'FLOAT',
  nameSimilarity: 'FLOAT',
} as const

/**
 * Parquet schema for GeoNames-Overture concordance
 */
export const GEONAMES_OVERTURE_SCHEMA = {
  geonamesId: 'INT64',
  overtureId: 'STRING',
  method: 'STRING',
  confidence: 'FLOAT',
  distanceMeters: 'FLOAT',
  nameSimilarity: 'FLOAT',
} as const

/**
 * Parquet schema for Wikidata-OSM concordance
 */
export const WIKIDATA_OSM_SCHEMA = {
  qid: 'STRING',
  osmId: 'INT64',
  osmType: 'STRING',
  property: 'STRING',
  method: 'STRING',
  confidence: 'FLOAT',
} as const
