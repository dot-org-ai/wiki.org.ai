/**
 * Prefix Index Builder
 * Creates prefix index (1-10 chars) for autocomplete functionality
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import type {
  SupportedLanguage,
  PrefixRecord,
  IndexableEntity,
} from './types.js';
import { PREFIX_CONFIG } from './types.js';
import { normalizeText } from './normalized.js';
import { calculateEntityScore } from './trigram.js';

// =============================================================================
// Prefix Generation
// =============================================================================

/**
 * Generate all prefixes for a string (1 to maxLength chars)
 */
export function generatePrefixes(
  text: string,
  minLength: number = PREFIX_CONFIG.minLength,
  maxLength: number = PREFIX_CONFIG.maxLength
): string[] {
  const normalized = normalizeText(text);
  if (!normalized || normalized.length < minLength) {
    return [];
  }

  const prefixes: string[] = [];
  const effectiveMax = Math.min(maxLength, normalized.length);

  for (let len = minLength; len <= effectiveMax; len++) {
    prefixes.push(normalized.slice(0, len));
  }

  return prefixes;
}

/**
 * Generate word-level prefixes
 * Also indexes from the start of each word
 */
export function generateWordPrefixes(
  text: string,
  minLength: number = PREFIX_CONFIG.minLength,
  maxLength: number = PREFIX_CONFIG.maxLength
): string[] {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  const prefixes = new Set<string>();

  // Full string prefixes
  for (const prefix of generatePrefixes(normalized, minLength, maxLength)) {
    prefixes.add(prefix);
  }

  // Word-level prefixes
  const words = normalized.split(' ');
  for (let wordIndex = 1; wordIndex < words.length; wordIndex++) {
    const wordStart = words.slice(wordIndex).join(' ');
    for (const prefix of generatePrefixes(wordStart, minLength, maxLength)) {
      prefixes.add(prefix);
    }
  }

  return Array.from(prefixes);
}

/**
 * Get partition key for a prefix
 * Uses first 2 characters for distribution
 */
export function getPrefixPartition(prefix: string): string {
  if (prefix.length === 0) return '__';
  if (prefix.length === 1) return `${prefix}_`;
  return prefix.slice(0, 2);
}

// =============================================================================
// Prefix Buffer Management
// =============================================================================

/**
 * Single prefix entry with full entity info
 */
interface PrefixBufferEntry {
  qid: string;
  label: string;
  description: string | null;
  score: number;
}

/**
 * Buffer for accumulating prefix entries
 */
export class PrefixBuffer {
  private buffers: Map<string, Map<string, PrefixBufferEntry[]>> = new Map();
  private outputDir: string;
  private language: SupportedLanguage;
  private maxFileSizeBytes: number;
  private maxEntriesPerPrefix: number;
  private onFlush?: (partition: string, count: number, bytes: number) => void;

  // Statistics
  private totalEntries = 0;
  private filesWritten = 0;
  private bytesWritten = 0;
  private uniquePrefixes = 0;
  private estimatedSizes: Map<string, number> = new Map();

  constructor(options: {
    outputDir: string;
    language: SupportedLanguage;
    maxFileSizeBytes: number;
    maxEntriesPerPrefix?: number;
    onFlush?: (partition: string, count: number, bytes: number) => void;
  }) {
    this.outputDir = options.outputDir;
    this.language = options.language;
    this.maxFileSizeBytes = options.maxFileSizeBytes;
    this.maxEntriesPerPrefix = options.maxEntriesPerPrefix ?? PREFIX_CONFIG.maxEntriesPerPrefix;
    this.onFlush = options.onFlush;
  }

  /**
   * Add an entity to the prefix index
   */
  async addEntity(entity: IndexableEntity): Promise<void> {
    const label = entity.labels[this.language];
    if (!label) return;

    const description = entity.descriptions[this.language] ?? null;
    const score = calculateEntityScore(entity);

    const entry: PrefixBufferEntry = {
      qid: entity.qid,
      label,
      description,
      score,
    };

    // Add prefixes from main label
    await this.addPrefixes(label, entry);

    // Add prefixes from aliases (with lower priority)
    const aliases = entity.aliases[this.language] ?? [];
    for (const alias of aliases) {
      const aliasEntry: PrefixBufferEntry = {
        ...entry,
        label: alias,
        score: Math.max(0, score - 50), // Slightly lower score for aliases
      };
      await this.addPrefixes(alias, aliasEntry);
    }
  }

  /**
   * Add prefixes for a single label
   */
  private async addPrefixes(text: string, entry: PrefixBufferEntry): Promise<void> {
    const prefixes = generateWordPrefixes(text);

    for (const prefix of prefixes) {
      const partition = getPrefixPartition(prefix);

      if (!this.buffers.has(partition)) {
        this.buffers.set(partition, new Map());
        this.estimatedSizes.set(partition, 0);
      }

      const partitionBuffer = this.buffers.get(partition)!;

      if (!partitionBuffer.has(prefix)) {
        partitionBuffer.set(prefix, []);
        this.uniquePrefixes++;
      }

      const prefixEntries = partitionBuffer.get(prefix)!;

      // Check if we already have this qid for this prefix
      const existingIndex = prefixEntries.findIndex((e) => e.qid === entry.qid);
      if (existingIndex >= 0) {
        // Keep the one with higher score
        if (entry.score > prefixEntries[existingIndex].score) {
          prefixEntries[existingIndex] = entry;
        }
      } else {
        prefixEntries.push(entry);
        this.totalEntries++;

        // Estimate size: ~100 bytes per entry
        const newSize = (this.estimatedSizes.get(partition) ?? 0) + 100;
        this.estimatedSizes.set(partition, newSize);

        // Trim if too many entries
        if (prefixEntries.length > this.maxEntriesPerPrefix * 2) {
          this.trimPrefixEntries(prefixEntries);
        }
      }

      // Flush if partition exceeds size limit
      const partitionSize = this.estimatedSizes.get(partition) ?? 0;
      if (partitionSize >= this.maxFileSizeBytes) {
        await this.flushPartition(partition);
      }
    }
  }

  /**
   * Trim prefix entries to max allowed, keeping highest scores
   */
  private trimPrefixEntries(entries: PrefixBufferEntry[]): void {
    if (entries.length <= this.maxEntriesPerPrefix) return;

    entries.sort((a, b) => b.score - a.score);
    entries.length = this.maxEntriesPerPrefix;
  }

  /**
   * Flush a single partition to disk
   */
  private async flushPartition(partition: string): Promise<void> {
    const partitionBuffer = this.buffers.get(partition);
    if (!partitionBuffer || partitionBuffer.size === 0) return;

    // Convert to records and sort
    const records: PrefixRecord[] = [];

    for (const [prefix, entries] of partitionBuffer) {
      // Trim and sort entries by score
      this.trimPrefixEntries(entries);
      entries.sort((a, b) => b.score - a.score);

      for (const entry of entries) {
        records.push({
          prefix,
          qid: entry.qid,
          label: entry.label,
          description: entry.description,
          score: entry.score,
        });
      }
    }

    // Sort by prefix, then by score
    records.sort((a, b) => {
      const prefixCmp = a.prefix.localeCompare(b.prefix);
      if (prefixCmp !== 0) return prefixCmp;
      return b.score - a.score;
    });

    const filePath = join(
      this.outputDir,
      this.language,
      'prefixes',
      `${partition}.ndjson`
    );

    await mkdir(dirname(filePath), { recursive: true });

    const ndjson = records.map((r) => JSON.stringify(r)).join('\n');
    await writeFile(filePath, ndjson);

    const bytes = Buffer.byteLength(ndjson);
    this.filesWritten++;
    this.bytesWritten += bytes;

    this.onFlush?.(partition, records.length, bytes);

    // Clear partition buffer
    this.buffers.delete(partition);
    this.estimatedSizes.delete(partition);
  }

  /**
   * Flush all remaining partitions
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
    uniquePrefixes: number;
  } {
    return {
      totalEntries: this.totalEntries,
      filesWritten: this.filesWritten,
      bytesWritten: this.bytesWritten,
      uniquePrefixes: this.uniquePrefixes,
    };
  }
}

// =============================================================================
// Search Utilities
// =============================================================================

/**
 * Get the file(s) to search for a given query
 */
export function getPrefixSearchFiles(query: string): string[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];

  const partition = getPrefixPartition(normalized);
  return [`prefixes/${partition}.parquet`];
}

/**
 * Filter and rank prefix matches
 */
export function rankPrefixMatches(
  matches: PrefixRecord[],
  query: string,
  limit: number = 10
): PrefixRecord[] {
  const normalizedQuery = normalizeText(query);

  // Score each match
  const scored = matches.map((match) => {
    let score = match.score;

    // Bonus for exact prefix match
    const normalizedLabel = normalizeText(match.label);
    if (normalizedLabel.startsWith(normalizedQuery)) {
      // Bonus based on how much of the label is matched
      const coverage = normalizedQuery.length / normalizedLabel.length;
      score += Math.round(coverage * 200);
    }

    // Bonus for exact match
    if (normalizedLabel === normalizedQuery) {
      score += 500;
    }

    return { ...match, score };
  });

  // Sort by score descending and limit
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// =============================================================================
// Batch Processing
// =============================================================================

/**
 * Build prefix index from entities
 */
export async function buildPrefixIndex(
  entities: AsyncIterable<IndexableEntity>,
  options: {
    outputDir: string;
    language: SupportedLanguage;
    maxFileSizeBytes: number;
    maxEntriesPerPrefix?: number;
    onProgress?: (processed: number) => void;
    onFlush?: (partition: string, count: number, bytes: number) => void;
  }
): Promise<{
  totalEntries: number;
  filesWritten: number;
  bytesWritten: number;
  uniquePrefixes: number;
}> {
  const buffer = new PrefixBuffer({
    outputDir: options.outputDir,
    language: options.language,
    maxFileSizeBytes: options.maxFileSizeBytes,
    maxEntriesPerPrefix: options.maxEntriesPerPrefix,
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

  return buffer.getStats();
}
