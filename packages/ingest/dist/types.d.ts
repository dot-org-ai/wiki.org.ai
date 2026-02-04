/**
 * Type definitions for Wikidata partitioned loader
 * Optimized for Cloudflare Workers with ~25MB file size limit
 */
import type { WikidataEntity } from '@wiki.org.ai/types';
/**
 * Partition names for entity type-based partitioning
 * Based on P31 (instance of) values
 */
export type PartitionName = 'scholarly' | 'humans' | 'taxons' | 'places' | 'astronomical' | 'organizations' | 'works' | 'general';
/**
 * Partition configuration with Q-IDs that belong to each partition
 */
export declare const PARTITION_CONFIG: Record<PartitionName, {
    types: string[];
    estimatedCount: number;
    subPartitionSize: number;
}>;
/**
 * Reverse lookup: Q-ID to partition name
 */
export declare const TYPE_TO_PARTITION: Map<string, PartitionName>;
/**
 * Get partition name for an entity based on its P31 (instance of) values
 */
export declare function getPartitionForEntity(entity: WikidataEntity): PartitionName;
/**
 * Manifest for a single partition
 */
export interface PartitionManifest {
    /** List of file paths relative to output directory */
    files: string[];
    /** Total number of entities in this partition */
    count: number;
    /** Total size in bytes */
    sizeBytes: number;
    /** Sub-partition ranges (for large partitions) */
    ranges?: Array<{
        file: string;
        startId: number;
        endId: number;
        count: number;
        sizeBytes: number;
    }>;
}
/**
 * Complete file manifest
 */
export interface FileManifest {
    /** Dump version (date) */
    version: string;
    /** Generation timestamp */
    generatedAt: string;
    /** Total entity count */
    totalEntities: number;
    /** Total size in bytes */
    totalSizeBytes: number;
    /** Total file count */
    totalFiles: number;
    /** Partition details */
    partitions: Record<PartitionName, PartitionManifest>;
    /** Properties file info */
    properties: {
        file: string;
        count: number;
        sizeBytes: number;
    };
}
/**
 * Flattened entity record for Parquet storage
 * Optimized for Cloudflare Workers queries
 */
export interface FlatEntity {
    /** Entity ID (Q-number) */
    id: string;
    /** English label */
    label: string | null;
    /** English description */
    description: string | null;
    /** Entity types (P31 values) as JSON array */
    types: string;
    /** All labels as JSON object */
    labels: string;
    /** All descriptions as JSON object */
    descriptions: string;
    /** All aliases as JSON object */
    aliases: string;
    /** Sitelinks as JSON object */
    sitelinks: string;
    /** Claims as JSON object (compact format) */
    claims: string;
    /** Last modification timestamp */
    modified: string | null;
}
/**
 * Property record for Parquet storage
 */
export interface FlatProperty {
    /** Property ID (P-number) */
    id: string;
    /** English label */
    label: string | null;
    /** English description */
    description: string | null;
    /** Data type */
    datatype: string;
    /** All labels as JSON */
    labels: string;
    /** All descriptions as JSON */
    descriptions: string;
    /** Last modification timestamp */
    modified: string | null;
}
/**
 * Progress callback signature
 */
export type ProgressCallback = (progress: ProcessingProgress) => void;
/**
 * Processing progress information
 */
export interface ProcessingProgress {
    /** Total entities processed */
    processed: number;
    /** Current entity ID being processed */
    currentId: string;
    /** Processing rate (entities/second) */
    rate: number;
    /** Estimated time remaining (seconds) */
    etaSeconds: number | null;
    /** Bytes processed from input */
    bytesProcessed: number;
    /** Files written */
    filesWritten: number;
    /** Current memory usage (MB) */
    memoryUsageMB: number;
    /** Per-partition counts */
    partitionCounts: Record<PartitionName, number>;
}
/**
 * Processing statistics
 */
export interface ProcessingStats {
    /** Start timestamp */
    startTime: number;
    /** End timestamp */
    endTime: number;
    /** Duration in milliseconds */
    duration: number;
    /** Total entities processed */
    totalEntities: number;
    /** Items processed */
    itemsProcessed: number;
    /** Properties processed */
    propertiesProcessed: number;
    /** Lexemes skipped */
    lexemesSkipped: number;
    /** Parse errors */
    parseErrors: number;
    /** Files written */
    filesWritten: number;
    /** Total bytes written */
    bytesWritten: number;
    /** Peak memory usage (MB) */
    peakMemoryMB: number;
    /** Average processing rate (entities/second) */
    avgRate: number;
    /** Per-partition stats */
    partitions: Record<PartitionName, {
        count: number;
        files: number;
        bytes: number;
    }>;
}
/**
 * Loader configuration
 */
export interface LoaderConfig {
    /** Input dump file path */
    inputPath: string;
    /** Output directory */
    outputDir: string;
    /** Dump version (e.g., "2026-01-21") */
    version: string;
    /** Maximum file size in bytes (default: 25MB) */
    maxFileSizeBytes: number;
    /** Batch size for processing */
    batchSize: number;
    /** Skip lexemes */
    skipLexemes: boolean;
    /** Progress callback */
    onProgress?: ProgressCallback;
    /** Resume from checkpoint */
    resumeFrom?: string;
    /** Verbose logging */
    verbose: boolean;
}
/**
 * Default loader configuration
 */
export declare const DEFAULT_LOADER_CONFIG: Partial<LoaderConfig>;
//# sourceMappingURL=types.d.ts.map