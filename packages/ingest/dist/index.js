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
export { PARTITION_CONFIG, TYPE_TO_PARTITION, getPartitionForEntity, DEFAULT_LOADER_CONFIG, } from './types.js';
// Download utilities
export { WIKIDATA_DUMPS, downloadDump, formatBytes, formatDuration, getAvailableDumps, getDumpUrl, } from './download.js';
// Streaming parser
export { streamEntities, processWithBackpressure, countEntitiesByType, createTypeFilter, createInstanceOfFilter, createGeoFilter, combineFilters, } from './stream.js';
// Partitioning
export { PartitionManager, PropertyBuffer, flattenItem, flattenProperty, saveCheckpoint, loadCheckpoint, deleteCheckpoint, 
// Legacy exports
EntityPartitioner, partitionEntities, mergePartitions, } from './partition.js';
// Parquet generation
export { flattenEntity, toNDJSON, writeParquet, writeFlatEntities, writeParquetChunked, chunkBySize, estimateFlatEntitySize, generateDuckDBConversionSQL, generateConversionScript, calculateGeohash, extractGeoEntities, getFileStats, ITEM_PARQUET_SCHEMA, PROPERTY_PARQUET_SCHEMA, } from './parquet.js';
// Manifest generation
export { generateManifest, writeManifest, loadManifest, formatManifestReport, validateManifest, getPartitionFiles, getFilesForIdRange, getPartitionCount, getLargestPartition, } from './manifest.js';
//# sourceMappingURL=index.js.map