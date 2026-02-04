/**
 * Entity partitioning for Cloudflare Workers
 * Partitions by entity type (P31) with ID-range sub-partitions
 */
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { getNumericId, isItem, isProperty, getLabel, getDescription } from '@wiki.org.ai/types';
import { PARTITION_CONFIG, getPartitionForEntity, } from './types.js';
/**
 * Multi-partition buffer manager
 * Manages buffers for all partitions with automatic flushing
 */
export class PartitionManager {
    buffers = new Map();
    outputDir;
    maxFileSizeBytes;
    onFlush;
    // Statistics
    partitionCounts = new Map();
    partitionFiles = new Map();
    partitionBytes = new Map();
    totalFilesWritten = 0;
    constructor(options) {
        this.outputDir = options.outputDir;
        this.maxFileSizeBytes = options.maxFileSizeBytes;
        this.onFlush = options.onFlush;
        // Initialize partition stats
        for (const partition of Object.keys(PARTITION_CONFIG)) {
            this.partitionCounts.set(partition, 0);
            this.partitionFiles.set(partition, []);
            this.partitionBytes.set(partition, 0);
        }
    }
    /**
     * Get buffer key for partition and sub-index
     */
    getBufferKey(partition, subIndex) {
        return `${partition}/${subIndex.toString().padStart(4, '0')}`;
    }
    /**
     * Get or create buffer for partition
     */
    getBuffer(partition, entityId) {
        // Calculate sub-index based on entity ID
        const config = PARTITION_CONFIG[partition];
        const subIndex = Math.floor(entityId / config.subPartitionSize);
        const key = this.getBufferKey(partition, subIndex);
        let buffer = this.buffers.get(key);
        if (!buffer) {
            buffer = {
                partition,
                subIndex,
                entities: [],
                estimatedBytes: 0,
                minId: Infinity,
                maxId: -Infinity,
            };
            this.buffers.set(key, buffer);
        }
        return buffer;
    }
    /**
     * Add an item entity to the appropriate partition
     */
    async addItem(entity) {
        if (!isItem(entity))
            return;
        const partition = getPartitionForEntity(entity);
        const numericId = getNumericId(entity.id) ?? 0;
        const buffer = this.getBuffer(partition, numericId);
        // Flatten entity for storage
        const flat = flattenItem(entity);
        const estimatedSize = estimateRecordSize(flat);
        buffer.entities.push(flat);
        buffer.estimatedBytes += estimatedSize;
        buffer.minId = Math.min(buffer.minId, numericId);
        buffer.maxId = Math.max(buffer.maxId, numericId);
        // Update partition count
        this.partitionCounts.set(partition, (this.partitionCounts.get(partition) ?? 0) + 1);
        // Check if buffer should be flushed
        if (buffer.estimatedBytes >= this.maxFileSizeBytes) {
            await this.flushBuffer(buffer);
        }
    }
    /**
     * Flush a buffer to disk
     */
    async flushBuffer(buffer) {
        if (buffer.entities.length === 0)
            return;
        const key = this.getBufferKey(buffer.partition, buffer.subIndex);
        const filePath = join(this.outputDir, `${key}.ndjson`);
        // Ensure directory exists
        await mkdir(dirname(filePath), { recursive: true });
        // Write as NDJSON (Parquet conversion done separately)
        const ndjson = buffer.entities.map((e) => JSON.stringify(e)).join('\n');
        await writeFile(filePath, ndjson);
        // Update statistics
        const bytes = Buffer.byteLength(ndjson);
        this.partitionFiles.get(buffer.partition)?.push(`${key}.parquet`);
        this.partitionBytes.set(buffer.partition, (this.partitionBytes.get(buffer.partition) ?? 0) + bytes);
        this.totalFilesWritten++;
        // Notify callback
        this.onFlush?.(buffer.partition, buffer.subIndex, buffer.entities.length, bytes);
        // Clear buffer
        buffer.entities = [];
        buffer.estimatedBytes = 0;
        buffer.minId = Infinity;
        buffer.maxId = -Infinity;
    }
    /**
     * Flush all remaining buffers
     */
    async flushAll() {
        for (const buffer of this.buffers.values()) {
            await this.flushBuffer(buffer);
        }
    }
    /**
     * Get partition statistics
     */
    getStats() {
        const partitions = {};
        for (const partition of Object.keys(PARTITION_CONFIG)) {
            partitions[partition] = {
                count: this.partitionCounts.get(partition) ?? 0,
                files: this.partitionFiles.get(partition)?.length ?? 0,
                bytes: this.partitionBytes.get(partition) ?? 0,
            };
        }
        return {
            partitions,
            totalFiles: this.totalFilesWritten,
        };
    }
    /**
     * Get list of files for a partition
     */
    getPartitionFiles(partition) {
        return this.partitionFiles.get(partition) ?? [];
    }
}
// =============================================================================
// Property Buffer (single partition)
// =============================================================================
/**
 * Buffer for properties (single file, small count)
 */
export class PropertyBuffer {
    properties = [];
    outputDir;
    constructor(outputDir) {
        this.outputDir = outputDir;
    }
    /**
     * Add a property entity
     */
    add(entity) {
        if (!isProperty(entity))
            return;
        this.properties.push(flattenProperty(entity));
    }
    /**
     * Flush properties to disk
     */
    async flush() {
        if (this.properties.length === 0) {
            return { count: 0, bytes: 0, filePath: '' };
        }
        const filePath = join(this.outputDir, 'properties.ndjson');
        await mkdir(dirname(filePath), { recursive: true });
        const ndjson = this.properties.map((p) => JSON.stringify(p)).join('\n');
        await writeFile(filePath, ndjson);
        const bytes = Buffer.byteLength(ndjson);
        const count = this.properties.length;
        this.properties = [];
        return { count, bytes, filePath: 'properties.parquet' };
    }
}
// =============================================================================
// Entity Flattening
// =============================================================================
/**
 * Flatten an Item entity for Parquet storage
 */
export function flattenItem(entity) {
    // Extract P31 types
    const p31Claims = entity.claims['P31'] ?? [];
    const types = p31Claims
        .map((c) => {
        const dv = c.mainsnak.datavalue;
        if (dv?.type === 'wikibase-entityid') {
            return dv.value.id;
        }
        return null;
    })
        .filter(Boolean);
    // Compact claims - remove large nested structures
    const compactClaims = compactClaimsForStorage(entity.claims);
    return {
        id: entity.id,
        label: getLabel(entity, 'en'),
        description: getDescription(entity, 'en'),
        types: JSON.stringify(types),
        labels: JSON.stringify(entity.labels),
        descriptions: JSON.stringify(entity.descriptions),
        aliases: JSON.stringify(entity.aliases),
        sitelinks: JSON.stringify(entity.sitelinks),
        claims: JSON.stringify(compactClaims),
        modified: entity.modified ?? null,
    };
}
/**
 * Flatten a Property entity for Parquet storage
 */
export function flattenProperty(entity) {
    return {
        id: entity.id,
        label: getLabel(entity, 'en'),
        description: getDescription(entity, 'en'),
        datatype: entity.datatype,
        labels: JSON.stringify(entity.labels),
        descriptions: JSON.stringify(entity.descriptions),
        modified: entity.modified ?? null,
    };
}
/**
 * Compact claims for storage
 * Removes qualifiers and references to reduce size
 */
function compactClaimsForStorage(claims) {
    const compact = {};
    for (const [prop, statements] of Object.entries(claims)) {
        compact[prop] = statements.map((s) => ({
            v: s.mainsnak.datavalue ?? null,
            r: s.rank[0], // 'p', 'n', 'd' for preferred/normal/deprecated
        }));
    }
    return compact;
}
/**
 * Estimate the size of a record in bytes
 */
function estimateRecordSize(record) {
    // Rough estimation based on JSON string length
    let size = 0;
    for (const value of Object.values(record)) {
        if (typeof value === 'string') {
            size += value.length;
        }
        else if (value !== null) {
            size += 8; // rough estimate for numbers/dates
        }
    }
    return size;
}
/**
 * Save checkpoint for resume
 */
export async function saveCheckpoint(outputDir, checkpoint) {
    const checkpointPath = join(outputDir, '.checkpoint.json');
    await writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2));
}
/**
 * Load checkpoint if exists
 */
export async function loadCheckpoint(outputDir) {
    const checkpointPath = join(outputDir, '.checkpoint.json');
    if (!existsSync(checkpointPath)) {
        return null;
    }
    try {
        const content = await readFile(checkpointPath, 'utf-8');
        return JSON.parse(content);
    }
    catch {
        return null;
    }
}
/**
 * Delete checkpoint after successful completion
 */
export async function deleteCheckpoint(outputDir) {
    const checkpointPath = join(outputDir, '.checkpoint.json');
    if (existsSync(checkpointPath)) {
        const { unlink } = await import('node:fs/promises');
        await unlink(checkpointPath);
    }
}
/**
 * Legacy EntityPartitioner for backward compatibility
 */
export class EntityPartitioner {
    config;
    partitions = new Map();
    counts = new Map();
    constructor(config) {
        this.config = {
            rangeSize: 1_000_000,
            language: 'en',
            ...config,
        };
    }
    getPartitionKey(entity) {
        switch (this.config.strategy) {
            case 'type':
                return entity.type;
            case 'id-range': {
                const numericId = getNumericId(entity.id);
                if (numericId === null)
                    return 'unknown';
                const rangeStart = Math.floor(numericId / this.config.rangeSize) * this.config.rangeSize;
                const rangeEnd = rangeStart + this.config.rangeSize - 1;
                const prefix = entity.id[0];
                return `${prefix}${rangeStart}-${rangeEnd}`;
            }
            case 'instance-of':
            case 'cloudflare': {
                return getPartitionForEntity(entity);
            }
            default:
                return 'default';
        }
    }
    add(entity) {
        const key = this.getPartitionKey(entity);
        if (!this.partitions.has(key)) {
            this.partitions.set(key, []);
            this.counts.set(key, 0);
        }
        this.partitions.get(key).push(entity);
        this.counts.set(key, this.counts.get(key) + 1);
        return key;
    }
    getPartition(key) {
        return this.partitions.get(key) ?? [];
    }
    getPartitionKeys() {
        return Array.from(this.partitions.keys()).sort();
    }
    getCounts() {
        return new Map(this.counts);
    }
    async flushPartition(key) {
        const entities = this.partitions.get(key);
        if (!entities || entities.length === 0) {
            throw new Error(`Partition ${key} is empty or does not exist`);
        }
        await mkdir(this.config.outputDir, { recursive: true });
        const filePath = join(this.config.outputDir, `${key}.json`);
        await writeFile(filePath, JSON.stringify(entities, null, 2));
        const count = entities.length;
        this.partitions.set(key, []);
        return { key, count, filePath };
    }
    async flushAll() {
        const results = [];
        for (const key of this.getPartitionKeys()) {
            if (this.partitions.get(key).length > 0) {
                const result = await this.flushPartition(key);
                results.push(result);
            }
        }
        return results;
    }
    reset() {
        this.partitions.clear();
        this.counts.clear();
    }
}
/**
 * Partition entities from a stream
 */
export async function partitionEntities(entities, config, options = {}) {
    const { flushThreshold = 100_000, onFlush, onProgress } = options;
    const partitioner = new EntityPartitioner(config);
    const results = [];
    let totalCount = 0;
    for await (const entity of entities) {
        partitioner.add(entity);
        totalCount++;
        onProgress?.(totalCount, entity);
        for (const key of partitioner.getPartitionKeys()) {
            const partition = partitioner.getPartition(key);
            if (partition.length >= flushThreshold) {
                const result = await partitioner.flushPartition(key);
                results.push(result);
                onFlush?.(result);
            }
        }
    }
    const finalResults = await partitioner.flushAll();
    for (const result of finalResults) {
        results.push(result);
        onFlush?.(result);
    }
    return { results, totalCount };
}
/**
 * Merge partition files
 */
export async function mergePartitions(partitionPaths, outputPath) {
    const allEntities = [];
    for (const path of partitionPaths) {
        const content = await readFile(path, 'utf-8');
        const entities = JSON.parse(content);
        allEntities.push(...entities);
    }
    await writeFile(outputPath, JSON.stringify(allEntities, null, 2));
    return { count: allEntities.length };
}
//# sourceMappingURL=partition.js.map