/**
 * Entity partitioning for Cloudflare Workers
 * Partitions by entity type (P31) with ID-range sub-partitions
 */

import { mkdir, writeFile, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type { WikidataEntity, Item, Property } from '@wiki.org.ai/types';
import { getNumericId, isItem, isProperty, getLabel, getDescription } from '@wiki.org.ai/types';
import {
  type PartitionName,
  type FlatEntity,
  type FlatProperty,
  PARTITION_CONFIG,
  getPartitionForEntity,
} from './types.js';

// =============================================================================
// Partition Buffer Management
// =============================================================================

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
export class PartitionManager {
  private buffers: Map<string, PartitionBuffer> = new Map();
  private outputDir: string;
  private maxFileSizeBytes: number;
  private onFlush?: (partition: PartitionName, subIndex: number, count: number, bytes: number) => void;

  // Statistics
  private partitionCounts: Map<PartitionName, number> = new Map();
  private partitionFiles: Map<PartitionName, string[]> = new Map();
  private partitionBytes: Map<PartitionName, number> = new Map();
  private totalFilesWritten = 0;

  constructor(options: {
    outputDir: string;
    maxFileSizeBytes: number;
    onFlush?: (partition: PartitionName, subIndex: number, count: number, bytes: number) => void;
  }) {
    this.outputDir = options.outputDir;
    this.maxFileSizeBytes = options.maxFileSizeBytes;
    this.onFlush = options.onFlush;

    // Initialize partition stats
    for (const partition of Object.keys(PARTITION_CONFIG) as PartitionName[]) {
      this.partitionCounts.set(partition, 0);
      this.partitionFiles.set(partition, []);
      this.partitionBytes.set(partition, 0);
    }
  }

  /**
   * Get buffer key for partition and sub-index
   */
  private getBufferKey(partition: PartitionName, subIndex: number): string {
    return `${partition}/${subIndex.toString().padStart(4, '0')}`;
  }

  /**
   * Get or create buffer for partition
   */
  private getBuffer(partition: PartitionName, entityId: number): PartitionBuffer {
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
  async addItem(entity: WikidataEntity): Promise<void> {
    if (!isItem(entity)) return;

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
  private async flushBuffer(buffer: PartitionBuffer): Promise<void> {
    if (buffer.entities.length === 0) return;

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
    this.partitionBytes.set(
      buffer.partition,
      (this.partitionBytes.get(buffer.partition) ?? 0) + bytes
    );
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
  async flushAll(): Promise<void> {
    for (const buffer of this.buffers.values()) {
      await this.flushBuffer(buffer);
    }
  }

  /**
   * Get partition statistics
   */
  getStats(): {
    partitions: Record<PartitionName, { count: number; files: number; bytes: number }>;
    totalFiles: number;
  } {
    const partitions: Record<PartitionName, { count: number; files: number; bytes: number }> =
      {} as any;

    for (const partition of Object.keys(PARTITION_CONFIG) as PartitionName[]) {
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
  getPartitionFiles(partition: PartitionName): string[] {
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
  private properties: FlatProperty[] = [];
  private outputDir: string;

  constructor(outputDir: string) {
    this.outputDir = outputDir;
  }

  /**
   * Add a property entity
   */
  add(entity: WikidataEntity): void {
    if (!isProperty(entity)) return;
    this.properties.push(flattenProperty(entity));
  }

  /**
   * Flush properties to disk
   */
  async flush(): Promise<{ count: number; bytes: number; filePath: string }> {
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
export function flattenItem(entity: Item): FlatEntity {
  // Extract P31 types
  const p31Claims = entity.claims['P31'] ?? [];
  const types = p31Claims
    .map((c: any) => {
      const dv = c.mainsnak.datavalue;
      if (dv?.type === 'wikibase-entityid') {
        return (dv.value as { id: string }).id;
      }
      return null;
    })
    .filter(Boolean) as string[];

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
export function flattenProperty(entity: Property): FlatProperty {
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
function compactClaimsForStorage(
  claims: Record<string, any[]>
): Record<string, Array<{ v: any; r: string }>> {
  const compact: Record<string, Array<{ v: any; r: string }>> = {};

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
function estimateRecordSize(record: FlatEntity | FlatProperty): number {
  // Rough estimation based on JSON string length
  let size = 0;
  for (const value of Object.values(record)) {
    if (typeof value === 'string') {
      size += value.length;
    } else if (value !== null) {
      size += 8; // rough estimate for numbers/dates
    }
  }
  return size;
}

// =============================================================================
// Checkpoint Support
// =============================================================================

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
export async function saveCheckpoint(
  outputDir: string,
  checkpoint: Checkpoint
): Promise<void> {
  const checkpointPath = join(outputDir, '.checkpoint.json');
  await writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2));
}

/**
 * Load checkpoint if exists
 */
export async function loadCheckpoint(outputDir: string): Promise<Checkpoint | null> {
  const checkpointPath = join(outputDir, '.checkpoint.json');
  if (!existsSync(checkpointPath)) {
    return null;
  }

  try {
    const content = await readFile(checkpointPath, 'utf-8');
    return JSON.parse(content) as Checkpoint;
  } catch {
    return null;
  }
}

/**
 * Delete checkpoint after successful completion
 */
export async function deleteCheckpoint(outputDir: string): Promise<void> {
  const checkpointPath = join(outputDir, '.checkpoint.json');
  if (existsSync(checkpointPath)) {
    const { unlink } = await import('node:fs/promises');
    await unlink(checkpointPath);
  }
}

// =============================================================================
// Legacy Partition Support
// =============================================================================

/**
 * Partition strategy (for compatibility)
 */
export type PartitionStrategy =
  | 'type' // By entity type (items, properties, lexemes)
  | 'id-range' // By ID range
  | 'instance-of' // By P31 (instance of) value
  | 'cloudflare'; // New Cloudflare-optimized partitioning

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
export class EntityPartitioner {
  private config: PartitionConfig;
  private partitions: Map<string, WikidataEntity[]> = new Map();
  private counts: Map<string, number> = new Map();

  constructor(config: PartitionConfig) {
    this.config = {
      rangeSize: 1_000_000,
      language: 'en',
      ...config,
    };
  }

  getPartitionKey(entity: WikidataEntity): string {
    switch (this.config.strategy) {
      case 'type':
        return entity.type;

      case 'id-range': {
        const numericId = getNumericId(entity.id);
        if (numericId === null) return 'unknown';
        const rangeStart =
          Math.floor(numericId / this.config.rangeSize!) * this.config.rangeSize!;
        const rangeEnd = rangeStart + this.config.rangeSize! - 1;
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

  add(entity: WikidataEntity): string {
    const key = this.getPartitionKey(entity);

    if (!this.partitions.has(key)) {
      this.partitions.set(key, []);
      this.counts.set(key, 0);
    }

    this.partitions.get(key)!.push(entity);
    this.counts.set(key, this.counts.get(key)! + 1);

    return key;
  }

  getPartition(key: string): WikidataEntity[] {
    return this.partitions.get(key) ?? [];
  }

  getPartitionKeys(): string[] {
    return Array.from(this.partitions.keys()).sort();
  }

  getCounts(): Map<string, number> {
    return new Map(this.counts);
  }

  async flushPartition(key: string): Promise<PartitionResult> {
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

  async flushAll(): Promise<PartitionResult[]> {
    const results: PartitionResult[] = [];

    for (const key of this.getPartitionKeys()) {
      if (this.partitions.get(key)!.length > 0) {
        const result = await this.flushPartition(key);
        results.push(result);
      }
    }

    return results;
  }

  reset(): void {
    this.partitions.clear();
    this.counts.clear();
  }
}

/**
 * Partition entities from a stream
 */
export async function partitionEntities(
  entities: AsyncIterable<WikidataEntity>,
  config: PartitionConfig,
  options: {
    flushThreshold?: number;
    onFlush?: (result: PartitionResult) => void;
    onProgress?: (count: number, entity: WikidataEntity) => void;
  } = {}
): Promise<{ results: PartitionResult[]; totalCount: number }> {
  const { flushThreshold = 100_000, onFlush, onProgress } = options;
  const partitioner = new EntityPartitioner(config);
  const results: PartitionResult[] = [];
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
export async function mergePartitions(
  partitionPaths: string[],
  outputPath: string
): Promise<{ count: number }> {
  const allEntities: WikidataEntity[] = [];

  for (const path of partitionPaths) {
    const content = await readFile(path, 'utf-8');
    const entities = JSON.parse(content) as WikidataEntity[];
    allEntities.push(...entities);
  }

  await writeFile(outputPath, JSON.stringify(allEntities, null, 2));

  return { count: allEntities.length };
}
