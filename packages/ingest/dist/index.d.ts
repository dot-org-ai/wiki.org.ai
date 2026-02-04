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
export type { PartitionName, FlatEntity, FlatProperty, PartitionManifest, FileManifest, ProgressCallback, ProcessingProgress, ProcessingStats, LoaderConfig, } from './types.js';
export { PARTITION_CONFIG, TYPE_TO_PARTITION, getPartitionForEntity, DEFAULT_LOADER_CONFIG, } from './types.js';
export { WIKIDATA_DUMPS, downloadDump, formatBytes, formatDuration, getAvailableDumps, getDumpUrl, type DownloadOptions, type DownloadResult, } from './download.js';
export { streamEntities, processWithBackpressure, countEntitiesByType, createTypeFilter, createInstanceOfFilter, createGeoFilter, combineFilters, type StreamOptions, type StreamProgress, type StreamResult, } from './stream.js';
export { PartitionManager, PropertyBuffer, flattenItem, flattenProperty, saveCheckpoint, loadCheckpoint, deleteCheckpoint, EntityPartitioner, partitionEntities, mergePartitions, type PartitionBuffer, type Checkpoint, type PartitionStrategy, type PartitionConfig, type PartitionResult, } from './partition.js';
export { flattenEntity, toNDJSON, writeParquet, writeFlatEntities, writeParquetChunked, chunkBySize, estimateFlatEntitySize, generateDuckDBConversionSQL, generateConversionScript, calculateGeohash, extractGeoEntities, getFileStats, ITEM_PARQUET_SCHEMA, PROPERTY_PARQUET_SCHEMA, type FlattenedEntity, type GeoEntity, type ParquetWriterOptions, type ParquetWriteResult, } from './parquet.js';
export { generateManifest, writeManifest, loadManifest, formatManifestReport, validateManifest, getPartitionFiles, getFilesForIdRange, getPartitionCount, getLargestPartition, } from './manifest.js';
//# sourceMappingURL=index.d.ts.map