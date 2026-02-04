/**
 * Trigram Index Builder
 * Generates 3-character trigrams from Wikidata labels for fuzzy matching
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import type {
  SupportedLanguage,
  TrigramRecord,
  TrigramPartition,
  IndexableEntity,
} from './types.js';
import { normalizeText } from './normalized.js';

// =============================================================================
// Trigram Generation
// =============================================================================

/**
 * Generate trigrams from a string
 * Pads with spaces at start and end for better prefix/suffix matching
 */
export function generateTrigrams(text: string): string[] {
  if (!text || text.length < 1) {
    return [];
  }

  // Normalize the text
  const normalized = normalizeText(text);
  if (normalized.length < 3) {
    // For very short strings, generate partial trigrams
    if (normalized.length === 1) {
      return [`  ${normalized}`, ` ${normalized} `, `${normalized}  `];
    }
    if (normalized.length === 2) {
      return [` ${normalized}`, `${normalized} `];
    }
    return [];
  }

  // Pad with spaces for start/end matching
  const padded = `  ${normalized}  `;
  const trigrams: string[] = [];
  const seen = new Set<string>();

  for (let i = 0; i <= padded.length - 3; i++) {
    const trigram = padded.slice(i, i + 3);
    if (!seen.has(trigram)) {
      seen.add(trigram);
      trigrams.push(trigram);
    }
  }

  return trigrams;
}

/**
 * Generate trigrams without padding (for internal word matching)
 */
export function generateInternalTrigrams(text: string): string[] {
  if (!text || text.length < 3) {
    return [];
  }

  const normalized = normalizeText(text);
  if (normalized.length < 3) {
    return [];
  }

  const trigrams: string[] = [];
  const seen = new Set<string>();

  for (let i = 0; i <= normalized.length - 3; i++) {
    const trigram = normalized.slice(i, i + 3);
    if (!seen.has(trigram)) {
      seen.add(trigram);
      trigrams.push(trigram);
    }
  }

  return trigrams;
}

/**
 * Calculate partition key for a trigram
 * Uses first 3 characters to distribute evenly
 */
export function getTrigramPartition(trigram: string): string {
  // Replace spaces with underscores for filesystem compatibility
  return trigram.replace(/ /g, '_');
}

/**
 * Calculate relevance score for an entity
 * Based on sitelink count and other factors
 */
export function calculateEntityScore(entity: IndexableEntity): number {
  let score = 0;

  // Sitelinks: major factor (0-800)
  // Max sitelinks is ~300, scale to 800
  score += Math.min(entity.sitelinkCount * 3, 800);

  // Disambiguation penalty
  if (entity.isDisambiguation) {
    score = Math.max(0, score - 200);
  }

  // Small bonus for having labels in multiple languages
  const labelCount = Object.keys(entity.labels).length;
  score += Math.min(labelCount * 2, 100);

  // Small bonus for having descriptions
  const descCount = Object.keys(entity.descriptions).length;
  score += Math.min(descCount, 50);

  // Normalize to 0-1000 range
  return Math.min(Math.round(score), 1000);
}

// =============================================================================
// Trigram Buffer Management
// =============================================================================

/**
 * Buffer for accumulating trigram entries
 */
export class TrigramBuffer {
  private buffers: Map<string, TrigramRecord[]> = new Map();
  private estimatedSizes: Map<string, number> = new Map();
  private outputDir: string;
  private language: SupportedLanguage;
  private maxFileSizeBytes: number;
  private onFlush?: (partition: string, count: number, bytes: number) => void;

  // Statistics
  private totalEntries = 0;
  private filesWritten = 0;
  private bytesWritten = 0;
  private partitionInfo: TrigramPartition[] = [];

  constructor(options: {
    outputDir: string;
    language: SupportedLanguage;
    maxFileSizeBytes: number;
    onFlush?: (partition: string, count: number, bytes: number) => void;
  }) {
    this.outputDir = options.outputDir;
    this.language = options.language;
    this.maxFileSizeBytes = options.maxFileSizeBytes;
    this.onFlush = options.onFlush;
  }

  /**
   * Add trigrams for an entity
   */
  async addEntity(entity: IndexableEntity): Promise<void> {
    const label = entity.labels[this.language];
    if (!label) return;

    const score = calculateEntityScore(entity);
    const trigrams = generateTrigrams(label);

    // Also add trigrams from aliases
    const aliases = entity.aliases[this.language] ?? [];
    for (const alias of aliases) {
      const aliasTrigrams = generateTrigrams(alias);
      for (const t of aliasTrigrams) {
        if (!trigrams.includes(t)) {
          trigrams.push(t);
        }
      }
    }

    for (const trigram of trigrams) {
      const partition = getTrigramPartition(trigram);
      const record: TrigramRecord = {
        trigram,
        qid: entity.qid,
        score,
      };

      if (!this.buffers.has(partition)) {
        this.buffers.set(partition, []);
        this.estimatedSizes.set(partition, 0);
      }

      const buffer = this.buffers.get(partition)!;
      buffer.push(record);
      this.totalEntries++;

      // Estimate size: ~50 bytes per record
      const newSize = (this.estimatedSizes.get(partition) ?? 0) + 50;
      this.estimatedSizes.set(partition, newSize);

      // Flush if partition exceeds size limit
      if (newSize >= this.maxFileSizeBytes) {
        await this.flushPartition(partition);
      }
    }
  }

  /**
   * Flush a single partition to disk
   */
  private async flushPartition(partition: string): Promise<void> {
    const buffer = this.buffers.get(partition);
    if (!buffer || buffer.length === 0) return;

    // Sort by score descending for better search performance
    buffer.sort((a, b) => b.score - a.score);

    const filePath = join(
      this.outputDir,
      this.language,
      'trigrams',
      `${partition}.ndjson`
    );

    await mkdir(dirname(filePath), { recursive: true });

    const ndjson = buffer.map((r) => JSON.stringify(r)).join('\n');
    await writeFile(filePath, ndjson);

    const bytes = Buffer.byteLength(ndjson);
    const uniqueTrigrams = new Set(buffer.map((r) => r.trigram)).size;

    this.partitionInfo.push({
      partition,
      filePath: `${this.language}/trigrams/${partition}.parquet`,
      count: buffer.length,
      sizeBytes: bytes,
      uniqueTrigrams,
    });

    this.filesWritten++;
    this.bytesWritten += bytes;

    this.onFlush?.(partition, buffer.length, bytes);

    // Clear buffer
    this.buffers.set(partition, []);
    this.estimatedSizes.set(partition, 0);
  }

  /**
   * Flush all remaining buffers
   */
  async flushAll(): Promise<void> {
    const partitions = Array.from(this.buffers.keys());
    for (const partition of partitions) {
      await this.flushPartition(partition);
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalEntries: number;
    filesWritten: number;
    bytesWritten: number;
    uniqueTrigrams: number;
    partitions: TrigramPartition[];
  } {
    const uniqueTrigrams = this.partitionInfo.reduce(
      (sum, p) => sum + p.uniqueTrigrams,
      0
    );

    return {
      totalEntries: this.totalEntries,
      filesWritten: this.filesWritten,
      bytesWritten: this.bytesWritten,
      uniqueTrigrams,
      partitions: this.partitionInfo,
    };
  }
}

// =============================================================================
// Trigram Search Utilities
// =============================================================================

/**
 * Calculate trigram similarity between two strings
 * Returns a score between 0 and 1
 */
export function trigramSimilarity(a: string, b: string): number {
  const trigramsA = new Set(generateInternalTrigrams(a));
  const trigramsB = new Set(generateInternalTrigrams(b));

  if (trigramsA.size === 0 || trigramsB.size === 0) {
    return 0;
  }

  // Calculate Jaccard similarity
  let intersection = 0;
  for (const t of trigramsA) {
    if (trigramsB.has(t)) {
      intersection++;
    }
  }

  const union = trigramsA.size + trigramsB.size - intersection;
  return intersection / union;
}

/**
 * Find trigrams to search for a query
 */
export function getSearchTrigrams(query: string): string[] {
  // Get trigrams with and without padding
  const paddedTrigrams = generateTrigrams(query);
  const internalTrigrams = generateInternalTrigrams(query);

  // Combine and dedupe
  const all = new Set([...paddedTrigrams, ...internalTrigrams]);
  return Array.from(all);
}

/**
 * Calculate search score based on matching trigrams
 */
export function calculateTrigramScore(
  query: string,
  matchingTrigrams: number,
  totalQueryTrigrams: number,
  entityScore: number
): number {
  // Trigram coverage (0-1)
  const coverage = totalQueryTrigrams > 0
    ? matchingTrigrams / totalQueryTrigrams
    : 0;

  // Combine coverage with entity score
  // Coverage is weighted more heavily
  const combinedScore = coverage * 0.7 + (entityScore / 1000) * 0.3;

  return Math.min(combinedScore, 1);
}

// =============================================================================
// Batch Processing
// =============================================================================

/**
 * Process entities in batches for trigram indexing
 */
export async function buildTrigramIndex(
  entities: AsyncIterable<IndexableEntity>,
  options: {
    outputDir: string;
    language: SupportedLanguage;
    maxFileSizeBytes: number;
    onProgress?: (processed: number) => void;
    onFlush?: (partition: string, count: number, bytes: number) => void;
  }
): Promise<{
  totalEntries: number;
  filesWritten: number;
  bytesWritten: number;
  uniqueTrigrams: number;
}> {
  const buffer = new TrigramBuffer({
    outputDir: options.outputDir,
    language: options.language,
    maxFileSizeBytes: options.maxFileSizeBytes,
    onFlush: options.onFlush,
  });

  let processed = 0;

  for await (const entity of entities) {
    await buffer.addEntity(entity);
    processed++;

    if (processed % 10000 === 0) {
      options.onProgress?.(processed);
    }
  }

  // Flush remaining
  await buffer.flushAll();

  const stats = buffer.getStats();
  return {
    totalEntries: stats.totalEntries,
    filesWritten: stats.filesWritten,
    bytesWritten: stats.bytesWritten,
    uniqueTrigrams: stats.uniqueTrigrams,
  };
}
