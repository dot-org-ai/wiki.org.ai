/**
 * @wiki.org.ai/ingest
 * Data ingestion scripts for Wikidata dumps
 *
 * Optimized for Cloudflare Workers with:
 * - Type-based partitioning (P31 instance-of)
 * - 25MB file size limit
 * - Sub-partitioning by ID range
 * - Resume support
 * - Progress reporting
 */

// Types
export type {
  PartitionName,
  FlatEntity,
  FlatProperty,
  PartitionManifest,
  FileManifest,
  ProgressCallback,
  ProcessingProgress,
  ProcessingStats,
  LoaderConfig,
} from './types.js';

export {
  PARTITION_CONFIG,
  TYPE_TO_PARTITION,
  getPartitionForEntity,
  DEFAULT_LOADER_CONFIG,
} from './types.js';

// Download utilities
export {
  WIKIDATA_DUMPS,
  downloadDump,
  formatBytes,
  formatDuration,
  getAvailableDumps,
  getDumpUrl,
  type DownloadOptions,
  type DownloadResult,
} from './download.js';

// Streaming parser
export {
  streamEntities,
  processWithBackpressure,
  countEntitiesByType,
  createTypeFilter,
  createInstanceOfFilter,
  createGeoFilter,
  combineFilters,
  type StreamOptions,
  type StreamProgress,
  type StreamResult,
} from './stream.js';

// Partitioning
export {
  PartitionManager,
  PropertyBuffer,
  flattenItem,
  flattenProperty,
  saveCheckpoint,
  loadCheckpoint,
  deleteCheckpoint,
  // Legacy exports
  EntityPartitioner,
  partitionEntities,
  mergePartitions,
  type PartitionBuffer,
  type Checkpoint,
  type PartitionStrategy,
  type PartitionConfig,
  type PartitionResult,
} from './partition.js';

// Parquet generation
export {
  flattenEntity,
  toNDJSON,
  writeParquet,
  writeFlatEntities,
  writeParquetChunked,
  chunkBySize,
  estimateFlatEntitySize,
  generateDuckDBConversionSQL,
  generateConversionScript,
  calculateGeohash,
  extractGeoEntities,
  getFileStats,
  ITEM_PARQUET_SCHEMA,
  PROPERTY_PARQUET_SCHEMA,
  type FlattenedEntity,
  type GeoEntity,
  type ParquetWriterOptions,
  type ParquetWriteResult,
} from './parquet.js';

// Manifest generation
export {
  generateManifest,
  writeManifest,
  loadManifest,
  formatManifestReport,
  validateManifest,
  getPartitionFiles,
  getFilesForIdRange,
  getPartitionCount,
  getLargestPartition,
} from './manifest.js';

// Search and label indexes
export * as searchIndexes from './indexes/index.js';

// External ID indexes
export * as externalIds from './indexes/external-ids/index.js';

// Concordance indexes
export * as concordance from './indexes/concordance/index.js';
