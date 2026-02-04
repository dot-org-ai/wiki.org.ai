/**
 * Relationship Index Builder
 * Builds forward and reverse indexes for efficient relationship traversal
 */

import { mkdir, writeFile, readFile, stat, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { WikidataEntity, Claims, Statement } from '@wiki.org.ai/types';
import { isItem, getNumericId } from '@wiki.org.ai/types';
import { streamEntities } from '../../stream.js';
import {
  type BuilderConfig,
  type BuilderCheckpoint,
  type BuildProgress,
  type RelationshipManifest,
  type PropertyIndexManifest,
  type ForwardRelation,
  type ReverseRelation,
  type RelationshipPropertyConfig,
  RELATIONSHIP_PROPERTIES,
  PROPERTY_CONFIG_MAP,
  DEFAULT_BUILDER_CONFIG,
  encodeRank,
} from './types.js';

// =============================================================================
// Buffer Management
// =============================================================================

/**
 * Forward index buffer for a property
 */
interface ForwardBuffer {
  /** Property ID */
  propertyId: string;
  /** Relations grouped by partition */
  partitions: Map<number, ForwardRelation[]>;
  /** Total count */
  count: number;
}

/**
 * Reverse index buffer for a property
 */
interface ReverseBuffer {
  /** Property ID */
  propertyId: string;
  /** Relations grouped by object QID */
  objects: Map<number, ReverseRelation[]>;
  /** Total count */
  count: number;
}

/**
 * Relationship Index Builder
 */
export class RelationshipIndexBuilder {
  private config: Required<BuilderConfig>;
  private forwardBuffers: Map<string, ForwardBuffer> = new Map();
  private reverseBuffers: Map<string, ReverseBuffer> = new Map();
  private propertyConfigs: Map<string, RelationshipPropertyConfig> = new Map();

  // Statistics
  private entitiesProcessed = 0;
  private relationsExtracted = 0;
  private filesWritten = 0;
  private startTime = 0;
  private peakMemoryMB = 0;

  // For incremental flushing
  private readonly FLUSH_THRESHOLD = 10_000_000; // Flush after 10M relations

  constructor(config: BuilderConfig) {
    this.config = {
      ...DEFAULT_BUILDER_CONFIG,
      ...config,
    } as Required<BuilderConfig>;

    // Initialize property configs
    const propertiesToIndex = config.properties ?? RELATIONSHIP_PROPERTIES.map(p => p.id);
    for (const propId of propertiesToIndex) {
      const propConfig = PROPERTY_CONFIG_MAP.get(propId);
      if (propConfig) {
        this.propertyConfigs.set(propId, propConfig);
        this.forwardBuffers.set(propId, {
          propertyId: propId,
          partitions: new Map(),
          count: 0,
        });
        this.reverseBuffers.set(propId, {
          propertyId: propId,
          objects: new Map(),
          count: 0,
        });
      }
    }
  }

  /**
   * Build all relationship indexes
   */
  async build(): Promise<RelationshipManifest> {
    this.startTime = Date.now();

    // Create output directories
    await this.createOutputDirectories();

    // Check for checkpoint
    const checkpoint = this.config.resume ? await this.loadCheckpoint() : null;
    if (checkpoint) {
      this.entitiesProcessed = checkpoint.entitiesProcessed;
      this.log(`Resuming from checkpoint: ${checkpoint.entitiesProcessed.toLocaleString()} entities`);
    }

    // Phase 1: Extract relations from entities
    this.reportProgress('extract');
    await this.extractRelations(checkpoint?.lastEntityId);

    // Phase 2: Sort and write forward indexes
    this.reportProgress('sort');
    await this.writeForwardIndexes();

    // Phase 3: Sort and write reverse indexes
    this.reportProgress('write');
    await this.writeReverseIndexes();

    // Generate manifest
    const manifest = await this.generateManifest();
    await this.writeManifest(manifest);

    // Clean up checkpoint
    await this.deleteCheckpoint();

    return manifest;
  }

  /**
   * Create output directory structure
   */
  private async createOutputDirectories(): Promise<void> {
    const { outputDir } = this.config;

    await mkdir(join(outputDir, 'forward'), { recursive: true });
    await mkdir(join(outputDir, 'reverse'), { recursive: true });

    for (const propId of this.propertyConfigs.keys()) {
      await mkdir(join(outputDir, 'forward', propId), { recursive: true });
      await mkdir(join(outputDir, 'reverse', propId), { recursive: true });
    }
  }

  /**
   * Extract relations from entity stream
   */
  private async extractRelations(resumeFromId?: string): Promise<void> {
    const { inputPath } = this.config;

    let skipUntil = resumeFromId;
    let lastCheckpointTime = Date.now();
    const CHECKPOINT_INTERVAL = 5 * 60 * 1000; // 5 minutes

    const entityStream = streamEntities({
      filePath: inputPath,
      onProgress: (progress) => {
        if (progress.processed % 500_000 === 0) {
          this.reportProgress('extract', progress.currentId ?? undefined);
        }
      },
      progressInterval: 500_000,
    });

    for await (const entity of entityStream) {
      // Skip until resume point
      if (skipUntil) {
        if (entity.id === skipUntil) {
          skipUntil = undefined;
        }
        continue;
      }

      if (!isItem(entity)) continue;

      this.processEntity(entity);
      this.entitiesProcessed++;

      // Track memory usage
      const memUsage = process.memoryUsage().heapUsed / 1024 / 1024;
      if (memUsage > this.peakMemoryMB) {
        this.peakMemoryMB = memUsage;
      }

      // Flush if buffers are too large
      if (this.relationsExtracted % this.FLUSH_THRESHOLD === 0 && this.relationsExtracted > 0) {
        await this.flushBuffers();
      }

      // Save checkpoint periodically
      const now = Date.now();
      if (now - lastCheckpointTime > CHECKPOINT_INTERVAL) {
        await this.saveCheckpoint(entity.id);
        lastCheckpointTime = now;
      }
    }

    // Final flush
    await this.flushBuffers();
  }

  /**
   * Process a single entity to extract relations
   */
  private processEntity(entity: WikidataEntity): void {
    const subjectNumeric = getNumericId(entity.id);
    if (subjectNumeric === null) return;

    const claims = entity.claims;

    for (const [propId, propConfig] of this.propertyConfigs) {
      const statements = claims[propId];
      if (!statements || statements.length === 0) continue;

      // Get best statements based on rank
      const bestStatements = this.getBestStatements(statements);

      for (const statement of bestStatements) {
        const objectQid = this.extractEntityId(statement);
        if (objectQid === null) continue;

        const objectNumeric = getNumericId(objectQid);
        if (objectNumeric === null) continue;

        const rank = encodeRank(statement.rank);

        // Add to forward buffer
        this.addForwardRelation(propId, propConfig, subjectNumeric, objectNumeric, rank);

        // Add to reverse buffer
        this.addReverseRelation(propId, objectNumeric, subjectNumeric, rank);

        this.relationsExtracted++;
      }
    }
  }

  /**
   * Get best statements (prefer preferred, then normal, skip deprecated unless only option)
   */
  private getBestStatements(statements: Statement[]): Statement[] {
    const preferred = statements.filter(s => s.rank === 'preferred');
    if (preferred.length > 0) return preferred;

    const normal = statements.filter(s => s.rank === 'normal');
    if (normal.length > 0) return normal;

    // Return deprecated only if no other options
    return statements.filter(s => s.rank === 'deprecated');
  }

  /**
   * Extract entity ID from statement
   */
  private extractEntityId(statement: Statement): string | null {
    const { mainsnak } = statement;
    if (mainsnak.snaktype !== 'value' || !mainsnak.datavalue) {
      return null;
    }
    if (mainsnak.datavalue.type !== 'wikibase-entityid') {
      return null;
    }
    return (mainsnak.datavalue.value as { id: string }).id;
  }

  /**
   * Add relation to forward buffer
   */
  private addForwardRelation(
    propId: string,
    propConfig: RelationshipPropertyConfig,
    subject: number,
    object: number,
    rank: 'p' | 'n' | 'd'
  ): void {
    const buffer = this.forwardBuffers.get(propId)!;
    const partitionIndex = Math.floor(subject / propConfig.forwardPartitionSize);

    if (!buffer.partitions.has(partitionIndex)) {
      buffer.partitions.set(partitionIndex, []);
    }

    buffer.partitions.get(partitionIndex)!.push({ subject, object, rank });
    buffer.count++;
  }

  /**
   * Add relation to reverse buffer
   */
  private addReverseRelation(
    propId: string,
    object: number,
    subject: number,
    rank: 'p' | 'n' | 'd'
  ): void {
    const buffer = this.reverseBuffers.get(propId)!;

    if (!buffer.objects.has(object)) {
      buffer.objects.set(object, []);
    }

    buffer.objects.get(object)!.push({ subject, rank });
    buffer.count++;
  }

  /**
   * Flush large buffers to disk (for memory efficiency during extraction)
   */
  private async flushBuffers(): Promise<void> {
    // For very large datasets, we might need to flush incrementally
    // This is a simplified version - in production you'd want to merge files
    this.log(`Flushing buffers at ${this.relationsExtracted.toLocaleString()} relations`);
  }

  /**
   * Write all forward indexes to disk
   */
  private async writeForwardIndexes(): Promise<void> {
    const { outputDir } = this.config;

    for (const [propId, buffer] of this.forwardBuffers) {
      this.log(`Writing forward index for ${propId} (${buffer.count.toLocaleString()} relations)`);

      const propDir = join(outputDir, 'forward', propId);

      // Sort partitions by key and write each
      const sortedPartitions = Array.from(buffer.partitions.entries()).sort((a, b) => a[0] - b[0]);

      for (const [partitionIndex, relations] of sortedPartitions) {
        // Sort relations by subject within partition
        relations.sort((a, b) => a.subject - b.subject);

        const fileName = `${partitionIndex.toString().padStart(4, '0')}.ndjson`;
        const filePath = join(propDir, fileName);

        // Write as NDJSON
        const content = relations.map(r => JSON.stringify(r)).join('\n');
        await writeFile(filePath, content);
        this.filesWritten++;

        this.log(`  Wrote ${fileName}: ${relations.length.toLocaleString()} relations`);
      }
    }
  }

  /**
   * Write all reverse indexes to disk
   */
  private async writeReverseIndexes(): Promise<void> {
    const { outputDir } = this.config;

    for (const [propId, buffer] of this.reverseBuffers) {
      this.log(`Writing reverse index for ${propId} (${buffer.count.toLocaleString()} relations)`);

      const propConfig = this.propertyConfigs.get(propId)!;
      const propDir = join(outputDir, 'reverse', propId);

      // Collect objects by count
      const objectCounts = new Map<number, number>();
      for (const [objectId, relations] of buffer.objects) {
        objectCounts.set(objectId, relations.length);
      }

      // Sort by count descending to identify popular objects
      const sortedObjects = Array.from(objectCounts.entries())
        .sort((a, b) => b[1] - a[1]);

      // Write dedicated files for popular objects
      const overflowRelations: Array<{ object: number; subjects: ReverseRelation[] }> = [];

      for (const [objectId, count] of sortedObjects) {
        const relations = buffer.objects.get(objectId)!;

        if (count >= propConfig.reverseFileThreshold) {
          // Write dedicated file
          relations.sort((a, b) => a.subject - b.subject);

          const fileName = `Q${objectId}.ndjson`;
          const filePath = join(propDir, fileName);

          const content = relations.map(r => JSON.stringify(r)).join('\n');
          await writeFile(filePath, content);
          this.filesWritten++;

          this.log(`  Wrote ${fileName}: ${count.toLocaleString()} subjects`);
        } else {
          // Add to overflow
          overflowRelations.push({ object: objectId, subjects: relations });
        }
      }

      // Write overflow file if there are remaining objects
      if (overflowRelations.length > 0) {
        // Sort overflow by object ID
        overflowRelations.sort((a, b) => a.object - b.object);

        const overflowPath = join(propDir, '_overflow.ndjson');
        const overflowContent = overflowRelations.map(item =>
          JSON.stringify({
            object: item.object,
            subjects: item.subjects.sort((a, b) => a.subject - b.subject),
          })
        ).join('\n');
        await writeFile(overflowPath, overflowContent);
        this.filesWritten++;

        const totalOverflowSubjects = overflowRelations.reduce(
          (sum, item) => sum + item.subjects.length, 0
        );
        this.log(`  Wrote _overflow.ndjson: ${overflowRelations.length.toLocaleString()} objects, ${totalOverflowSubjects.toLocaleString()} relations`);
      }
    }
  }

  /**
   * Generate manifest file
   */
  private async generateManifest(): Promise<RelationshipManifest> {
    const { outputDir, version } = this.config;
    const properties: Record<string, PropertyIndexManifest> = {};

    let totalRelations = 0;
    let totalFiles = 0;
    let totalSizeBytes = 0;

    for (const [propId, propConfig] of this.propertyConfigs) {
      const forwardBuffer = this.forwardBuffers.get(propId)!;
      const reverseBuffer = this.reverseBuffers.get(propId)!;

      // Collect forward index info
      const forwardDir = join(outputDir, 'forward', propId);
      const forwardFiles: PropertyIndexManifest['forward']['files'] = [];
      let forwardTotalSize = 0;

      for (const [partitionIndex, relations] of forwardBuffer.partitions) {
        const fileName = `${partitionIndex.toString().padStart(4, '0')}.ndjson`;
        const filePath = join(forwardDir, fileName);

        let fileSize = 0;
        if (existsSync(filePath)) {
          const fileStat = await stat(filePath);
          fileSize = fileStat.size;
        }

        const startQid = partitionIndex * propConfig.forwardPartitionSize;
        const endQid = startQid + propConfig.forwardPartitionSize - 1;

        forwardFiles.push({
          file: fileName.replace('.ndjson', '.parquet'),
          startQid,
          endQid,
          count: relations.length,
          sizeBytes: fileSize,
        });

        forwardTotalSize += fileSize;
      }

      // Collect reverse index info
      const reverseDir = join(outputDir, 'reverse', propId);
      const reverseObjectFiles: PropertyIndexManifest['reverse']['objectFiles'] = [];
      let reverseTotalSize = 0;
      let overflowInfo: PropertyIndexManifest['reverse']['overflowFile'] | undefined;

      for (const [objectId, relations] of reverseBuffer.objects) {
        if (relations.length >= propConfig.reverseFileThreshold) {
          const fileName = `Q${objectId}.ndjson`;
          const filePath = join(reverseDir, fileName);

          let fileSize = 0;
          if (existsSync(filePath)) {
            const fileStat = await stat(filePath);
            fileSize = fileStat.size;
          }

          reverseObjectFiles.push({
            objectQid: `Q${objectId}`,
            file: fileName.replace('.ndjson', '.parquet'),
            count: relations.length,
            sizeBytes: fileSize,
          });

          reverseTotalSize += fileSize;
        }
      }

      // Check for overflow file
      const overflowPath = join(reverseDir, '_overflow.ndjson');
      if (existsSync(overflowPath)) {
        const overflowStat = await stat(overflowPath);
        const overflowObjects = new Set<number>();
        let overflowRelationCount = 0;

        for (const [objectId, relations] of reverseBuffer.objects) {
          if (relations.length < propConfig.reverseFileThreshold) {
            overflowObjects.add(objectId);
            overflowRelationCount += relations.length;
          }
        }

        overflowInfo = {
          file: '_overflow.parquet',
          objectCount: overflowObjects.size,
          relationCount: overflowRelationCount,
          sizeBytes: overflowStat.size,
        };

        reverseTotalSize += overflowStat.size;
      }

      const propManifest: PropertyIndexManifest = {
        propertyId: propId,
        propertyName: propConfig.name,
        totalRelations: forwardBuffer.count,
        forward: {
          files: forwardFiles.sort((a, b) => a.startQid - b.startQid),
          totalFiles: forwardFiles.length,
          totalSizeBytes: forwardTotalSize,
        },
        reverse: {
          objectFiles: reverseObjectFiles.sort((a, b) => b.count - a.count),
          overflowFile: overflowInfo,
          totalFiles: reverseObjectFiles.length + (overflowInfo ? 1 : 0),
          totalSizeBytes: reverseTotalSize,
        },
      };

      properties[propId] = propManifest;
      totalRelations += forwardBuffer.count;
      totalFiles += forwardFiles.length + reverseObjectFiles.length + (overflowInfo ? 1 : 0);
      totalSizeBytes += forwardTotalSize + reverseTotalSize;
    }

    const duration = Date.now() - this.startTime;

    return {
      version,
      generatedAt: new Date().toISOString(),
      totalRelations,
      totalFiles,
      totalSizeBytes,
      properties,
      buildStats: {
        durationMs: duration,
        entitiesProcessed: this.entitiesProcessed,
        relationsExtracted: this.relationsExtracted,
        peakMemoryMB: Math.round(this.peakMemoryMB),
      },
    };
  }

  /**
   * Write manifest to disk
   */
  private async writeManifest(manifest: RelationshipManifest): Promise<void> {
    const manifestPath = join(this.config.outputDir, 'manifest.json');
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
    this.log(`Manifest written to ${manifestPath}`);
  }

  /**
   * Save checkpoint for resume
   */
  private async saveCheckpoint(lastEntityId: string): Promise<void> {
    const checkpoint: BuilderCheckpoint = {
      lastEntityId,
      entitiesProcessed: this.entitiesProcessed,
      relationsPerProperty: Object.fromEntries(
        Array.from(this.forwardBuffers.entries()).map(([k, v]) => [k, v.count])
      ),
      timestamp: new Date().toISOString(),
      phase: 'extract',
    };

    const checkpointPath = join(this.config.outputDir, '.checkpoint.json');
    await writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2));
    this.log(`Checkpoint saved at ${lastEntityId}`);
  }

  /**
   * Load checkpoint if exists
   */
  private async loadCheckpoint(): Promise<BuilderCheckpoint | null> {
    const checkpointPath = join(this.config.outputDir, '.checkpoint.json');
    if (!existsSync(checkpointPath)) {
      return null;
    }

    try {
      const content = await readFile(checkpointPath, 'utf-8');
      return JSON.parse(content) as BuilderCheckpoint;
    } catch {
      return null;
    }
  }

  /**
   * Delete checkpoint after successful completion
   */
  private async deleteCheckpoint(): Promise<void> {
    const checkpointPath = join(this.config.outputDir, '.checkpoint.json');
    if (existsSync(checkpointPath)) {
      await unlink(checkpointPath);
    }
  }

  /**
   * Report progress
   */
  private reportProgress(phase: BuildProgress['phase'], currentId?: string): void {
    const progress: BuildProgress = {
      phase,
      currentProperty: undefined,
      entitiesProcessed: this.entitiesProcessed,
      relationsExtracted: this.relationsExtracted,
      filesWritten: this.filesWritten,
      memoryUsageMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      elapsedMs: Date.now() - this.startTime,
    };

    this.config.onProgress?.(progress);

    if (this.config.verbose && currentId) {
      this.log(
        `[${phase}] Entities: ${this.entitiesProcessed.toLocaleString()} | ` +
        `Relations: ${this.relationsExtracted.toLocaleString()} | ` +
        `Memory: ${progress.memoryUsageMB}MB | ` +
        `Current: ${currentId}`
      );
    }
  }

  /**
   * Log message if verbose
   */
  private log(message: string): void {
    if (this.config.verbose) {
      console.log(message);
    }
  }
}

// =============================================================================
// Incremental Update Support
// =============================================================================

/**
 * Incremental update for adding new relations
 */
export interface IncrementalUpdate {
  /** Property ID */
  propertyId: string;
  /** Subject QID */
  subjectQid: string;
  /** Object QID */
  objectQid: string;
  /** Rank */
  rank: 'p' | 'n' | 'd';
  /** Action */
  action: 'add' | 'remove';
}

/**
 * Apply incremental updates to existing indexes
 * Note: This is a placeholder for future implementation
 */
export async function applyIncrementalUpdates(
  indexDir: string,
  updates: IncrementalUpdate[]
): Promise<void> {
  // Group updates by property
  const updatesByProperty = new Map<string, IncrementalUpdate[]>();
  for (const update of updates) {
    if (!updatesByProperty.has(update.propertyId)) {
      updatesByProperty.set(update.propertyId, []);
    }
    updatesByProperty.get(update.propertyId)!.push(update);
  }

  // Apply updates to each property's indexes
  for (const [propId, propUpdates] of updatesByProperty) {
    // Load affected forward index partitions
    // Apply updates
    // Write back

    // Load affected reverse index files
    // Apply updates
    // Write back

    console.log(`Applied ${propUpdates.length} updates to ${propId}`);
  }
}

// =============================================================================
// Export
// =============================================================================

export { RelationshipIndexBuilder as default };
