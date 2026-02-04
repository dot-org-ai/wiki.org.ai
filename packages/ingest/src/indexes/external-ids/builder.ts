/**
 * External ID Index Builder
 * Extracts external identifiers from Wikidata entities and builds reverse lookup indexes
 */

import { mkdir, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type { WikidataEntity, Statement, DataValue } from '@wiki.org.ai/types';
import { isItem, isExternalIdValue } from '@wiki.org.ai/types';
import { streamEntities } from '../../stream.js';
import { formatBytes, formatDuration } from '../../download.js';
import type {
  ExternalIdProperty,
  ExternalIdEntry,
  IndexBuffer,
  BuilderConfig,
  BuilderProgress,
  BuilderResult,
  ExternalIdManifest,
  PropertyIndexStats,
  IndexFileInfo,
  PartitionStats,
} from './types.js';
import {
  ALL_EXTERNAL_ID_PROPERTIES,
  PROPERTY_MAP,
} from './types.js';

// =============================================================================
// Constants
// =============================================================================

/** Default max file size (25MB for Cloudflare Workers) */
const DEFAULT_MAX_FILE_SIZE = 25 * 1024 * 1024;

/** Default batch size */
const DEFAULT_BATCH_SIZE = 100_000;

/** Estimated bytes per entry (for buffer management) */
const BYTES_PER_ENTRY = 50; // Average: ~15 chars ID + ~10 chars QID + overhead

// =============================================================================
// Index Builder Class
// =============================================================================

/**
 * Builds external ID lookup indexes from Wikidata dump
 */
export class ExternalIdIndexBuilder {
  private config: BuilderConfig;
  private properties: Map<string, ExternalIdProperty>;
  private buffers: Map<string, IndexBuffer> = new Map();
  private fileInfos: IndexFileInfo[] = [];
  private propertyCounts: Record<string, number> = {};
  private totalFilesWritten = 0;
  private totalBytesWritten = 0;

  constructor(config: Partial<BuilderConfig> & { inputPath: string; outputDir: string }) {
    this.config = {
      maxFileSizeBytes: DEFAULT_MAX_FILE_SIZE,
      batchSize: DEFAULT_BATCH_SIZE,
      verbose: false,
      ...config,
    };

    // Initialize properties to index
    const propertiesToIndex = config.properties
      ? ALL_EXTERNAL_ID_PROPERTIES.filter((p) => config.properties!.includes(p.id))
      : ALL_EXTERNAL_ID_PROPERTIES;

    this.properties = new Map(propertiesToIndex.map((p) => [p.id, p]));

    // Initialize property counts
    for (const propId of Array.from(this.properties.keys())) {
      this.propertyCounts[propId] = 0;
    }
  }

  /**
   * Get or create a buffer for a property (and partition)
   */
  private getBuffer(property: ExternalIdProperty, externalId: string): IndexBuffer {
    let prefix: string | undefined;

    if (property.partitioned && property.prefixExtractor) {
      prefix = property.prefixExtractor(externalId);
    }

    const key = prefix ? `${property.id}/${prefix}` : property.id;

    let buffer = this.buffers.get(key);
    if (!buffer) {
      buffer = {
        property: property.id,
        prefix,
        entries: [],
        estimatedBytes: 0,
      };
      this.buffers.set(key, buffer);
    }

    return buffer;
  }

  /**
   * Add an entry to the appropriate buffer
   */
  private addEntry(property: ExternalIdProperty, externalId: string, qid: string): void {
    const buffer = this.getBuffer(property, externalId);

    buffer.entries.push({ id: externalId, qid });
    buffer.estimatedBytes += BYTES_PER_ENTRY;
    this.propertyCounts[property.id]++;
  }

  /**
   * Flush a buffer to disk
   */
  private async flushBuffer(buffer: IndexBuffer): Promise<void> {
    if (buffer.entries.length === 0) return;

    const property = this.properties.get(buffer.property)!;

    // Determine output path
    let relativePath: string;
    if (buffer.prefix) {
      relativePath = `${buffer.property}/${buffer.prefix}.parquet`;
    } else {
      relativePath = `${buffer.property}.parquet`;
    }

    const outputPath = join(this.config.outputDir, relativePath);
    const ndjsonPath = outputPath.replace('.parquet', '.ndjson');

    // Ensure directory exists
    await mkdir(dirname(ndjsonPath), { recursive: true });

    // Sort entries by ID for efficient lookups
    buffer.entries.sort((a, b) => a.id.localeCompare(b.id));

    // Write as NDJSON (Parquet conversion done separately)
    const ndjson = buffer.entries.map((e) => JSON.stringify(e)).join('\n');
    await writeFile(ndjsonPath, ndjson);

    const bytes = Buffer.byteLength(ndjson);

    // Record file info
    this.fileInfos.push({
      property: buffer.property,
      file: relativePath,
      prefix: buffer.prefix,
      count: buffer.entries.length,
      sizeBytes: bytes,
    });

    this.totalFilesWritten++;
    this.totalBytesWritten += bytes;

    if (this.config.verbose) {
      console.log(
        `  Wrote ${relativePath}: ${buffer.entries.length.toLocaleString()} entries (${formatBytes(bytes)})`
      );
    }

    // Clear buffer
    buffer.entries = [];
    buffer.estimatedBytes = 0;
  }

  /**
   * Check if buffer should be flushed
   */
  private shouldFlushBuffer(buffer: IndexBuffer): boolean {
    return buffer.estimatedBytes >= this.config.maxFileSizeBytes;
  }

  /**
   * Extract external IDs from an entity
   */
  private extractExternalIds(entity: WikidataEntity): Array<{ property: ExternalIdProperty; id: string }> {
    if (!isItem(entity)) return [];

    const results: Array<{ property: ExternalIdProperty; id: string }> = [];

    for (const [propId, property] of Array.from(this.properties.entries())) {
      const statements = entity.claims[propId];
      if (!statements) continue;

      for (const statement of statements) {
        const value = extractExternalIdValue(statement);
        if (value) {
          results.push({ property, id: value });
        }
      }
    }

    return results;
  }

  /**
   * Process a single entity
   */
  private async processEntity(entity: WikidataEntity): Promise<number> {
    const externalIds = this.extractExternalIds(entity);

    for (const { property, id } of externalIds) {
      this.addEntry(property, id, entity.id);

      const buffer = this.getBuffer(property, id);
      if (this.shouldFlushBuffer(buffer)) {
        await this.flushBuffer(buffer);
      }
    }

    return externalIds.length;
  }

  /**
   * Flush all remaining buffers
   */
  private async flushAll(): Promise<void> {
    for (const buffer of Array.from(this.buffers.values())) {
      await this.flushBuffer(buffer);
    }
  }

  /**
   * Generate manifest
   */
  private generateManifest(
    dumpDate: string,
    entitiesProcessed: number
  ): ExternalIdManifest {
    // Calculate per-property stats
    const propertyStatsMap = new Map<string, PropertyIndexStats>();

    for (const [propId, property] of Array.from(this.properties.entries())) {
      propertyStatsMap.set(propId, {
        property: propId,
        name: property.name,
        totalEntries: 0,
        totalFiles: 0,
        totalSizeBytes: 0,
        partitioned: property.partitioned,
        partitions: property.partitioned ? [] : undefined,
      });
    }

    // Aggregate file info
    for (const fileInfo of this.fileInfos) {
      const stats = propertyStatsMap.get(fileInfo.property)!;
      stats.totalEntries += fileInfo.count;
      stats.totalFiles++;
      stats.totalSizeBytes += fileInfo.sizeBytes;

      if (stats.partitions && fileInfo.prefix) {
        stats.partitions.push({
          prefix: fileInfo.prefix,
          count: fileInfo.count,
          estimatedBytes: fileInfo.sizeBytes,
        });
      }
    }

    // Sort partitions by prefix
    for (const stats of Array.from(propertyStatsMap.values())) {
      if (stats.partitions) {
        stats.partitions.sort((a, b) => a.prefix.localeCompare(b.prefix));
      }
    }

    // Calculate totals
    let totalEntries = 0;
    for (const count of Object.values(this.propertyCounts)) {
      totalEntries += count;
    }

    return {
      version: '1.0.0',
      generatedAt: new Date().toISOString(),
      dumpDate,
      totalEntries,
      totalFiles: this.totalFilesWritten,
      totalSizeBytes: this.totalBytesWritten,
      properties: Array.from(propertyStatsMap.values()).filter((s) => s.totalEntries > 0),
      files: this.fileInfos,
    };
  }

  /**
   * Build the indexes
   */
  async build(dumpDate: string): Promise<BuilderResult> {
    const startTime = Date.now();
    let entitiesProcessed = 0;
    let idsExtracted = 0;
    let lastProgressTime = startTime;

    // Create output directory
    await mkdir(this.config.outputDir, { recursive: true });

    console.log('='.repeat(60));
    console.log('External ID Index Builder');
    console.log('='.repeat(60));
    console.log(`Input:          ${this.config.inputPath}`);
    console.log(`Output:         ${this.config.outputDir}`);
    console.log(`Properties:     ${this.properties.size}`);
    console.log(`Max File Size:  ${formatBytes(this.config.maxFileSizeBytes)}`);
    console.log('='.repeat(60));
    console.log('');

    // Stream through entities
    const entityStream = streamEntities({
      filePath: this.config.inputPath,
      onProgress: (progress) => {
        const now = Date.now();
        if (now - lastProgressTime >= 5000) {
          const elapsed = now - startTime;
          const rate = entitiesProcessed / (elapsed / 1000);

          console.log(
            `Progress: ${entitiesProcessed.toLocaleString()} entities | ` +
            `${idsExtracted.toLocaleString()} IDs | ` +
            `${Math.round(rate).toLocaleString()}/s | ` +
            `${progress.percentComplete?.toFixed(1) ?? '?'}%`
          );

          if (this.config.onProgress) {
            this.config.onProgress({
              entitiesProcessed,
              idsExtracted,
              currentEntityId: progress.currentId ?? '',
              rate,
              filesWritten: this.totalFilesWritten,
              propertyCounts: { ...this.propertyCounts },
            });
          }

          lastProgressTime = now;
        }
      },
      progressInterval: 100000,
    });

    try {
      for await (const entity of entityStream) {
        const extracted = await this.processEntity(entity);
        entitiesProcessed++;
        idsExtracted += extracted;
      }

      // Flush remaining buffers
      console.log('\nFlushing remaining buffers...');
      await this.flushAll();

      // Generate and write manifest
      console.log('Generating manifest...');
      const manifest = this.generateManifest(dumpDate, entitiesProcessed);
      const manifestPath = join(this.config.outputDir, 'manifest.json');
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      const duration = Date.now() - startTime;

      // Print summary
      console.log('\n' + '='.repeat(60));
      console.log('Build Complete');
      console.log('='.repeat(60));
      console.log(`Duration:       ${formatDuration(duration)}`);
      console.log(`Entities:       ${entitiesProcessed.toLocaleString()}`);
      console.log(`IDs Indexed:    ${idsExtracted.toLocaleString()}`);
      console.log(`Files Written:  ${this.totalFilesWritten}`);
      console.log(`Total Size:     ${formatBytes(this.totalBytesWritten)}`);
      console.log('');
      console.log('Per-Property Counts:');

      for (const [propId, count] of Object.entries(this.propertyCounts).sort((a, b) => b[1] - a[1])) {
        if (count > 0) {
          const property = this.properties.get(propId)!;
          console.log(`  ${propId.padEnd(6)} ${property.name.padEnd(25)} ${count.toLocaleString().padStart(12)}`);
        }
      }

      console.log('='.repeat(60));
      console.log(`\nManifest: ${manifestPath}`);

      return {
        duration,
        entitiesProcessed,
        idsIndexed: idsExtracted,
        filesWritten: this.totalFilesWritten,
        bytesWritten: this.totalBytesWritten,
        manifest,
      };
    } catch (error) {
      console.error('\nError during build:', error);
      throw error;
    }
  }
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Extract external ID value from a statement
 */
function extractExternalIdValue(statement: Statement): string | null {
  const { mainsnak } = statement;

  // Skip non-value snaks
  if (mainsnak.snaktype !== 'value' || !mainsnak.datavalue) {
    return null;
  }

  const datavalue = mainsnak.datavalue;

  // Handle external-id type
  if (datavalue.type === 'external-id') {
    return datavalue.value;
  }

  // Some external IDs may be stored as strings
  if (datavalue.type === 'string') {
    return datavalue.value;
  }

  return null;
}

/**
 * Create and run the builder
 */
export async function buildExternalIdIndexes(
  inputPath: string,
  outputDir: string,
  options: {
    properties?: string[];
    dumpDate?: string;
    maxFileSizeBytes?: number;
    verbose?: boolean;
    onProgress?: (progress: BuilderProgress) => void;
  } = {}
): Promise<BuilderResult> {
  const builder = new ExternalIdIndexBuilder({
    inputPath,
    outputDir,
    properties: options.properties,
    maxFileSizeBytes: options.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE,
    batchSize: DEFAULT_BATCH_SIZE,
    verbose: options.verbose ?? false,
    onProgress: options.onProgress,
  });

  const dumpDate = options.dumpDate ?? new Date().toISOString().slice(0, 10);
  return builder.build(dumpDate);
}

// =============================================================================
// Incremental Building
// =============================================================================

/**
 * Build indexes for specific properties only
 */
export async function buildPropertyIndexes(
  inputPath: string,
  outputDir: string,
  propertyIds: string[],
  options: {
    dumpDate?: string;
    maxFileSizeBytes?: number;
    verbose?: boolean;
  } = {}
): Promise<BuilderResult> {
  return buildExternalIdIndexes(inputPath, outputDir, {
    ...options,
    properties: propertyIds,
  });
}

/**
 * Build high-priority indexes only
 */
export async function buildHighPriorityIndexes(
  inputPath: string,
  outputDir: string,
  options: {
    dumpDate?: string;
    maxFileSizeBytes?: number;
    verbose?: boolean;
  } = {}
): Promise<BuilderResult> {
  const highPriorityIds = ALL_EXTERNAL_ID_PROPERTIES
    .filter((p) => p.priority === 'high')
    .map((p) => p.id);

  return buildExternalIdIndexes(inputPath, outputDir, {
    ...options,
    properties: highPriorityIds,
  });
}

/**
 * Build social media indexes only
 */
export async function buildSocialMediaIndexes(
  inputPath: string,
  outputDir: string,
  options: {
    dumpDate?: string;
    maxFileSizeBytes?: number;
    verbose?: boolean;
  } = {}
): Promise<BuilderResult> {
  const socialMediaIds = ALL_EXTERNAL_ID_PROPERTIES
    .filter((p) => p.category === 'social')
    .map((p) => p.id);

  return buildExternalIdIndexes(inputPath, outputDir, {
    ...options,
    properties: socialMediaIds,
  });
}
