/**
 * External ID Lookup Indexes
 *
 * Build and query reverse lookup indexes from external identifiers
 * (IMDb, DOI, ISBN, GeoNames, social media usernames, etc.) to Wikidata QIDs.
 *
 * @example
 * ```typescript
 * import {
 *   buildExternalIdIndexes,
 *   lookupExternalId,
 *   batchLookup,
 *   ALL_EXTERNAL_ID_PROPERTIES,
 * } from '@wiki.org.ai/ingest/indexes/external-ids';
 *
 * // Build indexes
 * await buildExternalIdIndexes('./wikidata-dump.json.gz', './indexes/external-ids');
 *
 * // Look up IMDb ID
 * const result = await lookupExternalId('./indexes/external-ids', 'P345', 'tt0111161');
 * console.log(result.qids); // ['Q172241'] (The Shawshank Redemption)
 *
 * // Batch lookup
 * const batch = await batchLookup('./indexes/external-ids', 'P2002', ['elonmusk', 'BillGates']);
 * ```
 */

// Types
export type {
  // Property definitions
  ExternalIdProperty,
  // Index types
  ExternalIdEntry,
  IndexFileInfo,
  PartitionStats,
  PropertyIndexStats,
  ExternalIdManifest,
  // Builder types
  IndexBuffer,
  BuilderConfig,
  BuilderProgress,
  BuilderResult,
  // Query types
  LookupResult,
  BatchLookupResult,
  QueryOptions,
} from './types.js';

// Property configurations
export {
  HIGH_PRIORITY_PROPERTIES,
  SOCIAL_MEDIA_PROPERTIES,
  OTHER_PROPERTIES,
  ALL_EXTERNAL_ID_PROPERTIES,
  PROPERTY_MAP,
} from './types.js';

// Builder
export {
  ExternalIdIndexBuilder,
  buildExternalIdIndexes,
  buildPropertyIndexes,
  buildHighPriorityIndexes,
  buildSocialMediaIndexes,
} from './builder.js';

// Lookup utilities
export {
  // Manifest
  loadManifest,
  getAvailableProperties,
  getPropertyStats,
  // File resolution
  getIndexFilePath,
  getPropertyIndexFiles,
  // Index loading
  loadIndexFile,
  loadIndexFileAsMap,
  // Lookups
  lookupExternalId,
  batchLookup,
  lookupAcrossProperties,
  // Concordance
  buildConcordance,
  lookupByQid,
  // Statistics
  getIndexStats,
  validateIndex,
  // URLs
  getExternalUrl,
  getExternalUrls,
  // Streaming
  streamPropertyEntries,
  countPropertyEntries,
} from './lookup.js';
