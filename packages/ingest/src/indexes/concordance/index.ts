/**
 * Concordance Index Module
 *
 * Cross-reference concordance indexes linking Wikidata, GeoNames, Overture, and OSM.
 *
 * @packageDocumentation
 */

// Types
export type {
  ConcordanceSource,
  OSMElementType,
  MatchConfidence,
  MatchMethod,
  ConcordanceRecord,
  WikidataGeoNamesConcordance,
  WikidataOvertureConcordance,
  GeoNamesOvertureConcordance,
  WikidataOSMConcordance,
  ConcordanceManifest,
  ConcordancePartitionInfo,
  ConcordanceBuilderConfig,
  ConcordanceBuildProgress,
  ConcordanceQueryOptions,
  ConcordanceQueryResult,
  MatchingConfig,
  Coordinate,
  MatchCandidate,
  FuzzyMatchResult,
} from './types.js'

export {
  CONCORDANCE_PROPERTIES,
  DEFAULT_MATCHING_CONFIG,
  WIKIDATA_GEONAMES_SCHEMA,
  WIKIDATA_OVERTURE_SCHEMA,
  GEONAMES_OVERTURE_SCHEMA,
  WIKIDATA_OSM_SCHEMA,
} from './types.js'

// Matcher
export {
  haversineDistance,
  distanceToScore,
  normalizeString,
  levenshteinDistance,
  levenshteinSimilarity,
  jaroWinklerSimilarity,
  bestNameSimilarity,
  combinedScore,
  findBestMatches,
  boundingBox,
  isInBoundingBox,
  encodeGeohash,
  geohashNeighbors,
  buildSpatialIndex,
  findNearbyCandidates,
} from './matcher.js'

// Builder
export {
  ConcordanceBuilder,
  buildGeoNamesOvertureConcordance,
  loadOvertureSpatialIndex,
} from './builder.js'

// Query
export {
  ConcordanceQueryClient,
  createConcordanceClient,
  lookupQidFromGeoNames,
  lookupGeoNamesFromQid,
  lookupOvertureFromQid,
  lookupQidFromOverture,
} from './query.js'
