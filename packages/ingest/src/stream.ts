/**
 * Streaming JSON parser for Wikidata dumps
 * Memory-efficient processing with backpressure support
 */

import { createReadStream, statSync } from 'node:fs';
import { createGunzip, createBrotliDecompress } from 'node:zlib';
import { Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { WikidataEntity } from '@wiki.org.ai/types';

/**
 * Stream options
 */
export interface StreamOptions {
  /** Path to the dump file (can be .json, .json.gz, or .json.br) */
  filePath: string;
  /** Start from entity number (0-indexed) for resume */
  offset?: number;
  /** Maximum number of entities to process */
  limit?: number;
  /** Filter function to skip entities */
  filter?: (entity: WikidataEntity) => boolean;
  /** Progress callback (called every progressInterval entities) */
  onProgress?: (progress: StreamProgress) => void;
  /** Progress callback interval (default: 10000) */
  progressInterval?: number;
  /** Error callback for individual entity parse errors */
  onError?: (error: Error, line: string, lineNumber: number) => void;
  /** High water mark for read buffer (default: 64MB) */
  highWaterMark?: number;
}

/**
 * Stream progress
 */
export interface StreamProgress {
  /** Total entities processed */
  processed: number;
  /** Entities that passed the filter */
  matched: number;
  /** Parse errors encountered */
  errors: number;
  /** Bytes read from input */
  bytesRead: number;
  /** Total bytes in file (if known) */
  totalBytes: number | null;
  /** Percentage complete */
  percentComplete: number | null;
  /** Current entity ID */
  currentId: string | null;
  /** Processing rate (entities/second) */
  rate: number;
  /** Duration so far in milliseconds */
  duration: number;
}

/**
 * Stream result
 */
export interface StreamResult {
  /** Total entities processed */
  processed: number;
  /** Entities that passed the filter */
  matched: number;
  /** Parse errors encountered */
  errors: number;
  /** Duration in milliseconds */
  duration: number;
  /** Total bytes read */
  bytesRead: number;
}

/**
 * Streaming JSON line parser transform
 * Handles the Wikidata JSON array format efficiently
 */
class JsonLineParser extends Transform {
  private buffer = '';
  private lineNumber = 0;
  private entityCount = 0;
  private maxItems: number | null;
  private offset: number;
  private entityFilter?: (entity: WikidataEntity) => boolean;
  private onError?: (error: Error, line: string, lineNumber: number) => void;

  constructor(options: {
    maxItems?: number | null;
    offset?: number;
    filter?: (entity: WikidataEntity) => boolean;
    onError?: (error: Error, line: string, lineNumber: number) => void;
  } = {}) {
    super({ objectMode: true, highWaterMark: 1000 }); // Limit queued objects
    this.maxItems = options.maxItems ?? null;
    this.offset = options.offset ?? 0;
    this.entityFilter = options.filter;
    this.onError = options.onError;
  }

  _transform(chunk: Buffer, _encoding: string, callback: (error?: Error | null) => void): void {
    this.buffer += chunk.toString('utf8');

    // Process complete lines
    let newlineIndex: number;
    while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, newlineIndex).trim();
      this.buffer = this.buffer.slice(newlineIndex + 1);
      this.lineNumber++;

      // Skip array brackets and empty lines
      if (line === '[' || line === ']' || line === '') {
        continue;
      }

      // Check max items limit
      if (this.maxItems !== null && this.entityCount >= this.maxItems + this.offset) {
        // Signal end of stream
        callback();
        this.push(null);
        return;
      }

      // Skip if before offset
      if (this.entityCount < this.offset) {
        this.entityCount++;
        continue;
      }

      // Remove trailing comma if present
      const json = line.endsWith(',') ? line.slice(0, -1) : line;

      try {
        const entity = JSON.parse(json) as WikidataEntity;

        // Apply filter
        if (this.entityFilter && !this.entityFilter(entity)) {
          this.entityCount++;
          continue;
        }

        this.entityCount++;
        this.push(entity);
      } catch (error) {
        // Log parse error but continue processing
        this.onError?.(error as Error, json, this.lineNumber);
      }
    }

    callback();
  }

  _flush(callback: (error?: Error | null) => void): void {
    // Process any remaining buffer content
    const line = this.buffer.trim();
    if (line && line !== '[' && line !== ']') {
      const json = line.endsWith(',') ? line.slice(0, -1) : line;
      try {
        const entity = JSON.parse(json) as WikidataEntity;
        if (!this.entityFilter || this.entityFilter(entity)) {
          this.push(entity);
        }
      } catch {
        // Ignore final parse errors
      }
    }
    callback();
  }

  getEntityCount(): number {
    return this.entityCount;
  }
}

/**
 * Stream entities from a Wikidata dump file
 * Yields entities one at a time for memory-efficient processing
 */
export async function* streamEntities(
  options: StreamOptions
): AsyncGenerator<WikidataEntity, StreamResult, undefined> {
  const {
    filePath,
    offset = 0,
    limit,
    filter,
    onProgress,
    progressInterval = 10000,
    onError,
    highWaterMark = 64 * 1024 * 1024,
  } = options;

  const startTime = Date.now();
  let processed = 0;
  let matched = 0;
  let errors = 0;
  let bytesRead = 0;

  // Get file size for progress tracking
  let totalBytes: number | null = null;
  try {
    const stats = statSync(filePath);
    totalBytes = stats.size;
  } catch {
    // File size not available
  }

  // Create read stream with large buffer
  const readStream = createReadStream(filePath, {
    highWaterMark,
  });

  // Track bytes read
  readStream.on('data', (chunk: string | Buffer) => {
    bytesRead += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
  });

  // Get decompression stream based on extension
  let decompressor: Transform | null = null;
  if (filePath.endsWith('.gz')) {
    decompressor = createGunzip();
  } else if (filePath.endsWith('.br')) {
    decompressor = createBrotliDecompress();
  }

  // Create JSON parser
  const parser = new JsonLineParser({
    maxItems: limit,
    offset,
    filter,
    onError: (error, line, lineNumber) => {
      errors++;
      onError?.(error, line, lineNumber);
    },
  });

  // Pipe through decompressor if needed
  if (decompressor) {
    readStream.pipe(decompressor).pipe(parser);
  } else {
    readStream.pipe(parser);
  }

  // Async iterator over parsed entities
  let currentId: string | null = null;

  for await (const entity of parser) {
    processed++;
    matched++;
    currentId = entity.id;

    // Report progress
    if (onProgress && processed % progressInterval === 0) {
      const duration = Date.now() - startTime;
      const rate = processed / (duration / 1000);
      onProgress({
        processed,
        matched,
        errors,
        bytesRead,
        totalBytes,
        percentComplete: totalBytes ? (bytesRead / totalBytes) * 100 : null,
        currentId,
        rate,
        duration,
      });
    }

    yield entity as WikidataEntity;
  }

  const duration = Date.now() - startTime;

  return {
    processed,
    matched,
    errors,
    duration,
    bytesRead,
  };
}

/**
 * Process entities with backpressure-aware batching
 */
export async function processWithBackpressure<T>(
  options: StreamOptions,
  batchSize: number,
  processor: (batch: WikidataEntity[]) => Promise<T>,
  onBatch?: (result: T, batchNumber: number) => void
): Promise<{ results: T[]; stats: StreamResult }> {
  const results: T[] = [];
  let batch: WikidataEntity[] = [];
  let batchNumber = 0;
  let finalStats: StreamResult | undefined;

  const generator = streamEntities(options);

  while (true) {
    const { value, done } = await generator.next();

    if (done) {
      finalStats = value;
      break;
    }

    batch.push(value);

    if (batch.length >= batchSize) {
      // Process batch - this provides natural backpressure
      // since we wait for processing before continuing
      const result = await processor(batch);
      results.push(result);
      batchNumber++;
      onBatch?.(result, batchNumber);
      batch = [];

      // Allow GC to collect batch
      if (global.gc) {
        global.gc();
      }
    }
  }

  // Process remaining entities
  if (batch.length > 0) {
    const result = await processor(batch);
    results.push(result);
    batchNumber++;
    onBatch?.(result, batchNumber);
  }

  return {
    results,
    stats: finalStats ?? {
      processed: 0,
      matched: 0,
      errors: 0,
      duration: 0,
      bytesRead: 0,
    },
  };
}

/**
 * Count entities by type (fast scan)
 */
export async function countEntitiesByType(
  filePath: string,
  onProgress?: (count: number) => void
): Promise<{ items: number; properties: number; lexemes: number }> {
  const counts = { items: 0, properties: 0, lexemes: 0 };
  let total = 0;

  const generator = streamEntities({
    filePath,
    onProgress: (progress) => {
      if (progress.processed % 100000 === 0) {
        onProgress?.(progress.processed);
      }
    },
  });

  for await (const entity of generator) {
    total++;
    if (entity.type === 'item') counts.items++;
    else if (entity.type === 'property') counts.properties++;
    else if (entity.type === 'lexeme') counts.lexemes++;
  }

  return counts;
}

/**
 * Create a filter for specific entity types
 */
export function createTypeFilter(types: Array<'item' | 'property' | 'lexeme'>) {
  const typeSet = new Set(types);
  return (entity: WikidataEntity) => typeSet.has(entity.type);
}

/**
 * Create a filter for entities with specific P31 (instance of) values
 */
export function createInstanceOfFilter(typeIds: string[]) {
  const typeSet = new Set(typeIds);
  return (entity: WikidataEntity) => {
    if (entity.type !== 'item') return false;
    const p31Claims = entity.claims['P31'];
    if (!p31Claims) return false;

    return p31Claims.some((claim: any) => {
      const datavalue = claim.mainsnak.datavalue;
      if (!datavalue || datavalue.type !== 'wikibase-entityid') return false;
      return typeSet.has((datavalue.value as { id: string }).id);
    });
  };
}

/**
 * Create a filter for entities with coordinates
 */
export function createGeoFilter() {
  return (entity: WikidataEntity) => {
    if (entity.type !== 'item') return false;
    const coords = entity.claims['P625'];
    return coords !== undefined && coords.length > 0;
  };
}

/**
 * Create a filter that combines multiple filters with AND logic
 */
export function combineFilters(
  ...filters: Array<(entity: WikidataEntity) => boolean>
): (entity: WikidataEntity) => boolean {
  return (entity) => filters.every((f) => f(entity));
}
