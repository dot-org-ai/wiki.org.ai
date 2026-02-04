/**
 * Entity partitioning for Cloudflare Workers
 * Partitions by entity type (P31) with ID-range sub-partitions
 */
import type { WikidataEntity, Item, Property } from '@wiki.org.ai/types';
import { type PartitionName, type FlatEntity, type FlatProperty } from './types.js';
/**
 * Buffer for accumulating entities before writing to Parquet
 */
export interface PartitionBuffer {
    /** Partition name */
    partition: PartitionName;
    /** Sub-partition index (for large partitions) */
    subIndex: number;
    /** Accumulated entities */
    entities: FlatEntity[];
    /** Estimated size in bytes */
    estimatedBytes: number;
    /** ID range for this sub-partition */
    minId: number;
    maxId: number;
}
/**
 * Multi-partition buffer manager
 * Manages buffers for all partitions with automatic flushing
 */
export declare class PartitionManager {
    private buffers;
    private outputDir;
    private maxFileSizeBytes;
    private onFlush?;
    private partitionCounts;
    private partitionFiles;
    private partitionBytes;
    private totalFilesWritten;
    constructor(options: {
        outputDir: string;
        maxFileSizeBytes: number;
        onFlush?: (partition: PartitionName, subIndex: number, count: number, bytes: number) => void;
    });
    /**
     * Get buffer key for partition and sub-index
     */
    private getBufferKey;
    /**
     * Get or create buffer for partition
     */
    private getBuffer;
    /**
     * Add an item entity to the appropriate partition
     */
    addItem(entity: WikidataEntity): Promise<void>;
    /**
     * Flush a buffer to disk
     */
    private flushBuffer;
    /**
     * Flush all remaining buffers
     */
    flushAll(): Promise<void>;
    /**
     * Get partition statistics
     */
    getStats(): {
        partitions: Record<PartitionName, {
            count: number;
            files: number;
            bytes: number;
        }>;
        totalFiles: number;
    };
    /**
     * Get list of files for a partition
     */
    getPartitionFiles(partition: PartitionName): string[];
}
/**
 * Buffer for properties (single file, small count)
 */
export declare class PropertyBuffer {
    private properties;
    private outputDir;
    constructor(outputDir: string);
    /**
     * Add a property entity
     */
    add(entity: WikidataEntity): void;
    /**
     * Flush properties to disk
     */
    flush(): Promise<{
        count: number;
        bytes: number;
        filePath: string;
    }>;
}
/**
 * Flatten an Item entity for Parquet storage
 */
export declare function flattenItem(entity: Item): FlatEntity;
/**
 * Flatten a Property entity for Parquet storage
 */
export declare function flattenProperty(entity: Property): FlatProperty;
/**
 * Checkpoint data for resume support
 */
export interface Checkpoint {
    /** Last processed entity ID */
    lastEntityId: string;
    /** Number of entities processed */
    entitiesProcessed: number;
    /** Timestamp */
    timestamp: string;
    /** Partition counts at checkpoint */
    partitionCounts: Record<PartitionName, number>;
}
/**
 * Save checkpoint for resume
 */
export declare function saveCheckpoint(outputDir: string, checkpoint: Checkpoint): Promise<void>;
/**
 * Load checkpoint if exists
 */
export declare function loadCheckpoint(outputDir: string): Promise<Checkpoint | null>;
/**
 * Delete checkpoint after successful completion
 */
export declare function deleteCheckpoint(outputDir: string): Promise<void>;
/**
 * Partition strategy (for compatibility)
 */
export type PartitionStrategy = 'type' | 'id-range' | 'instance-of' | 'cloudflare';
/**
 * Partition configuration
 */
export interface PartitionConfig {
    /** Output directory */
    outputDir: string;
    /** Partition strategy */
    strategy: PartitionStrategy;
    /** ID range size (for id-range strategy) */
    rangeSize?: number;
    /** Language for label-based partitioning */
    language?: string;
}
/**
 * Partition result
 */
export interface PartitionResult {
    /** Partition key */
    key: string;
    /** Number of entities */
    count: number;
    /** File path */
    filePath: string;
}
/**
 * Legacy EntityPartitioner for backward compatibility
 */
export declare class EntityPartitioner {
    private config;
    private partitions;
    private counts;
    constructor(config: PartitionConfig);
    getPartitionKey(entity: WikidataEntity): string;
    add(entity: WikidataEntity): string;
    getPartition(key: string): WikidataEntity[];
    getPartitionKeys(): string[];
    getCounts(): Map<string, number>;
    flushPartition(key: string): Promise<PartitionResult>;
    flushAll(): Promise<PartitionResult[]>;
    reset(): void;
}
/**
 * Partition entities from a stream
 */
export declare function partitionEntities(entities: AsyncIterable<WikidataEntity>, config: PartitionConfig, options?: {
    flushThreshold?: number;
    onFlush?: (result: PartitionResult) => void;
    onProgress?: (count: number, entity: WikidataEntity) => void;
}): Promise<{
    results: PartitionResult[];
    totalCount: number;
}>;
/**
 * Merge partition files
 */
export declare function mergePartitions(partitionPaths: string[], outputPath: string): Promise<{
    count: number;
}>;
//# sourceMappingURL=partition.d.ts.map