/**
 * Normalized Label Index Builder
 * Creates ASCII-folded, lowercase, punctuation-free index for exact matching
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import type {
  SupportedLanguage,
  NormalizedRecord,
  NormalizationOptions,
  IndexableEntity,
} from './types.js';
import { DEFAULT_NORMALIZATION } from './types.js';
import { calculateEntityScore } from './trigram.js';

// =============================================================================
// Text Normalization
// =============================================================================

/**
 * Unicode to ASCII character mappings for common diacritics
 */
const DIACRITIC_MAP: Record<string, string> = {
  // Latin Extended-A
  '\u00C0': 'A', '\u00C1': 'A', '\u00C2': 'A', '\u00C3': 'A', '\u00C4': 'A', '\u00C5': 'A',
  '\u00C6': 'AE', '\u00C7': 'C', '\u00C8': 'E', '\u00C9': 'E', '\u00CA': 'E', '\u00CB': 'E',
  '\u00CC': 'I', '\u00CD': 'I', '\u00CE': 'I', '\u00CF': 'I', '\u00D0': 'D', '\u00D1': 'N',
  '\u00D2': 'O', '\u00D3': 'O', '\u00D4': 'O', '\u00D5': 'O', '\u00D6': 'O', '\u00D8': 'O',
  '\u00D9': 'U', '\u00DA': 'U', '\u00DB': 'U', '\u00DC': 'U', '\u00DD': 'Y', '\u00DE': 'TH',
  '\u00DF': 'ss',
  '\u00E0': 'a', '\u00E1': 'a', '\u00E2': 'a', '\u00E3': 'a', '\u00E4': 'a', '\u00E5': 'a',
  '\u00E6': 'ae', '\u00E7': 'c', '\u00E8': 'e', '\u00E9': 'e', '\u00EA': 'e', '\u00EB': 'e',
  '\u00EC': 'i', '\u00ED': 'i', '\u00EE': 'i', '\u00EF': 'i', '\u00F0': 'd', '\u00F1': 'n',
  '\u00F2': 'o', '\u00F3': 'o', '\u00F4': 'o', '\u00F5': 'o', '\u00F6': 'o', '\u00F8': 'o',
  '\u00F9': 'u', '\u00FA': 'u', '\u00FB': 'u', '\u00FC': 'u', '\u00FD': 'y', '\u00FE': 'th',
  '\u00FF': 'y',
  // Latin Extended-B
  '\u0100': 'A', '\u0101': 'a', '\u0102': 'A', '\u0103': 'a', '\u0104': 'A', '\u0105': 'a',
  '\u0106': 'C', '\u0107': 'c', '\u0108': 'C', '\u0109': 'c', '\u010A': 'C', '\u010B': 'c',
  '\u010C': 'C', '\u010D': 'c', '\u010E': 'D', '\u010F': 'd', '\u0110': 'D', '\u0111': 'd',
  '\u0112': 'E', '\u0113': 'e', '\u0114': 'E', '\u0115': 'e', '\u0116': 'E', '\u0117': 'e',
  '\u0118': 'E', '\u0119': 'e', '\u011A': 'E', '\u011B': 'e', '\u011C': 'G', '\u011D': 'g',
  '\u011E': 'G', '\u011F': 'g', '\u0120': 'G', '\u0121': 'g', '\u0122': 'G', '\u0123': 'g',
  '\u0124': 'H', '\u0125': 'h', '\u0126': 'H', '\u0127': 'h', '\u0128': 'I', '\u0129': 'i',
  '\u012A': 'I', '\u012B': 'i', '\u012C': 'I', '\u012D': 'i', '\u012E': 'I', '\u012F': 'i',
  '\u0130': 'I', '\u0131': 'i', '\u0132': 'IJ', '\u0133': 'ij', '\u0134': 'J', '\u0135': 'j',
  '\u0136': 'K', '\u0137': 'k', '\u0138': 'k', '\u0139': 'L', '\u013A': 'l', '\u013B': 'L',
  '\u013C': 'l', '\u013D': 'L', '\u013E': 'l', '\u013F': 'L', '\u0140': 'l', '\u0141': 'L',
  '\u0142': 'l', '\u0143': 'N', '\u0144': 'n', '\u0145': 'N', '\u0146': 'n', '\u0147': 'N',
  '\u0148': 'n', '\u0149': 'n', '\u014A': 'N', '\u014B': 'n', '\u014C': 'O', '\u014D': 'o',
  '\u014E': 'O', '\u014F': 'o', '\u0150': 'O', '\u0151': 'o', '\u0152': 'OE', '\u0153': 'oe',
  '\u0154': 'R', '\u0155': 'r', '\u0156': 'R', '\u0157': 'r', '\u0158': 'R', '\u0159': 'r',
  '\u015A': 'S', '\u015B': 's', '\u015C': 'S', '\u015D': 's', '\u015E': 'S', '\u015F': 's',
  '\u0160': 'S', '\u0161': 's', '\u0162': 'T', '\u0163': 't', '\u0164': 'T', '\u0165': 't',
  '\u0166': 'T', '\u0167': 't', '\u0168': 'U', '\u0169': 'u', '\u016A': 'U', '\u016B': 'u',
  '\u016C': 'U', '\u016D': 'u', '\u016E': 'U', '\u016F': 'u', '\u0170': 'U', '\u0171': 'u',
  '\u0172': 'U', '\u0173': 'u', '\u0174': 'W', '\u0175': 'w', '\u0176': 'Y', '\u0177': 'y',
  '\u0178': 'Y', '\u0179': 'Z', '\u017A': 'z', '\u017B': 'Z', '\u017C': 'z', '\u017D': 'Z',
  '\u017E': 'z',
  // Cyrillic (basic transliteration)
  '\u0410': 'A', '\u0430': 'a', '\u0411': 'B', '\u0431': 'b', '\u0412': 'V', '\u0432': 'v',
  '\u0413': 'G', '\u0433': 'g', '\u0414': 'D', '\u0434': 'd', '\u0415': 'E', '\u0435': 'e',
  '\u0416': 'Zh', '\u0436': 'zh', '\u0417': 'Z', '\u0437': 'z', '\u0418': 'I', '\u0438': 'i',
  '\u0419': 'Y', '\u0439': 'y', '\u041A': 'K', '\u043A': 'k', '\u041B': 'L', '\u043B': 'l',
  '\u041C': 'M', '\u043C': 'm', '\u041D': 'N', '\u043D': 'n', '\u041E': 'O', '\u043E': 'o',
  '\u041F': 'P', '\u043F': 'p', '\u0420': 'R', '\u0440': 'r', '\u0421': 'S', '\u0441': 's',
  '\u0422': 'T', '\u0442': 't', '\u0423': 'U', '\u0443': 'u', '\u0424': 'F', '\u0444': 'f',
  '\u0425': 'Kh', '\u0445': 'kh', '\u0426': 'Ts', '\u0446': 'ts', '\u0427': 'Ch', '\u0447': 'ch',
  '\u0428': 'Sh', '\u0448': 'sh', '\u0429': 'Shch', '\u0449': 'shch', '\u042A': '', '\u044A': '',
  '\u042B': 'Y', '\u044B': 'y', '\u042C': '', '\u044C': '', '\u042D': 'E', '\u044D': 'e',
  '\u042E': 'Yu', '\u044E': 'yu', '\u042F': 'Ya', '\u044F': 'ya', '\u0401': 'E', '\u0451': 'e',
};

/**
 * Remove diacritics (ASCII-fold)
 */
export function removeDiacritics(text: string): string {
  let result = '';
  for (const char of text) {
    result += DIACRITIC_MAP[char] ?? char;
  }
  // Use NFD normalization and remove combining marks for remaining diacritics
  return result.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Remove punctuation
 */
export function removePunctuation(text: string): string {
  // Keep letters, numbers, and spaces
  // Also keep CJK characters, Cyrillic, etc.
  return text.replace(/[^\p{L}\p{N}\s]/gu, ' ');
}

/**
 * Collapse whitespace to single spaces and trim
 */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Normalize text for exact matching
 */
export function normalizeText(
  text: string,
  options: NormalizationOptions = DEFAULT_NORMALIZATION
): string {
  let normalized = text;

  if (options.removeDiacritics) {
    normalized = removeDiacritics(normalized);
  }

  if (options.lowercase) {
    normalized = normalized.toLowerCase();
  }

  if (options.removePunctuation) {
    normalized = removePunctuation(normalized);
  }

  if (options.collapseWhitespace) {
    normalized = collapseWhitespace(normalized);
  }

  return normalized;
}

/**
 * Get normalized key for index lookup
 * More aggressive normalization for exact matching
 */
export function getNormalizedKey(text: string): string {
  // Normalize and remove all spaces for exact match key
  const normalized = normalizeText(text);
  return normalized.replace(/\s/g, '');
}

// =============================================================================
// Normalized Index Buffer
// =============================================================================

/**
 * Buffer for accumulating normalized label entries
 */
export class NormalizedBuffer {
  private entries: Map<string, NormalizedRecord[]> = new Map();
  private outputDir: string;
  private language: SupportedLanguage;
  private maxFileSizeBytes: number;
  private onFlush?: (count: number, bytes: number) => void;

  // Statistics
  private totalEntries = 0;
  private filesWritten = 0;
  private bytesWritten = 0;
  private uniqueLabels = 0;
  private estimatedSize = 0;

  constructor(options: {
    outputDir: string;
    language: SupportedLanguage;
    maxFileSizeBytes: number;
    onFlush?: (count: number, bytes: number) => void;
  }) {
    this.outputDir = options.outputDir;
    this.language = options.language;
    this.maxFileSizeBytes = options.maxFileSizeBytes;
    this.onFlush = options.onFlush;
  }

  /**
   * Add an entity to the normalized index
   */
  async addEntity(entity: IndexableEntity): Promise<void> {
    const label = entity.labels[this.language];
    if (!label) return;

    const score = calculateEntityScore(entity);

    // Add the main label
    await this.addLabel(label, entity.qid, label, score);

    // Add aliases
    const aliases = entity.aliases[this.language] ?? [];
    for (const alias of aliases) {
      await this.addLabel(alias, entity.qid, alias, score);
    }
  }

  /**
   * Add a single label to the index
   */
  private async addLabel(
    text: string,
    qid: string,
    original: string,
    score: number
  ): Promise<void> {
    const normalized = getNormalizedKey(text);
    if (!normalized) return;

    const record: NormalizedRecord = {
      normalized,
      qid,
      original,
      score,
    };

    if (!this.entries.has(normalized)) {
      this.entries.set(normalized, []);
      this.uniqueLabels++;
    }

    this.entries.get(normalized)!.push(record);
    this.totalEntries++;

    // Estimate size: ~80 bytes per record
    this.estimatedSize += 80;

    // Flush if exceeds size limit
    if (this.estimatedSize >= this.maxFileSizeBytes) {
      await this.flush();
    }
  }

  /**
   * Flush to disk
   */
  async flush(): Promise<void> {
    if (this.entries.size === 0) return;

    // Sort by normalized label, then by score descending
    const sortedEntries: NormalizedRecord[] = [];
    const sortedKeys = Array.from(this.entries.keys()).sort();

    for (const key of sortedKeys) {
      const records = this.entries.get(key)!;
      // Sort by score descending within each key
      records.sort((a, b) => b.score - a.score);
      sortedEntries.push(...records);
    }

    const fileIndex = this.filesWritten.toString().padStart(4, '0');
    const filePath = join(
      this.outputDir,
      this.language,
      `normalized_${fileIndex}.ndjson`
    );

    await mkdir(dirname(filePath), { recursive: true });

    const ndjson = sortedEntries.map((r) => JSON.stringify(r)).join('\n');
    await writeFile(filePath, ndjson);

    const bytes = Buffer.byteLength(ndjson);
    this.filesWritten++;
    this.bytesWritten += bytes;

    this.onFlush?.(sortedEntries.length, bytes);

    // Clear buffer
    this.entries.clear();
    this.estimatedSize = 0;
  }

  /**
   * Flush all remaining entries
   */
  async flushAll(): Promise<void> {
    await this.flush();
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalEntries: number;
    filesWritten: number;
    bytesWritten: number;
    uniqueLabels: number;
  } {
    return {
      totalEntries: this.totalEntries,
      filesWritten: this.filesWritten,
      bytesWritten: this.bytesWritten,
      uniqueLabels: this.uniqueLabels,
    };
  }
}

// =============================================================================
// Search Utilities
// =============================================================================

/**
 * Check if two normalized strings are equal
 */
export function normalizedEquals(a: string, b: string): boolean {
  return getNormalizedKey(a) === getNormalizedKey(b);
}

/**
 * Calculate similarity between normalized strings
 * Returns 1 for exact match, 0.9+ for near matches
 */
export function normalizedSimilarity(a: string, b: string): number {
  const normalizedA = getNormalizedKey(a);
  const normalizedB = getNormalizedKey(b);

  if (normalizedA === normalizedB) {
    return 1.0;
  }

  // Check if one contains the other
  if (normalizedA.includes(normalizedB) || normalizedB.includes(normalizedA)) {
    const lengthRatio = Math.min(normalizedA.length, normalizedB.length) /
      Math.max(normalizedA.length, normalizedB.length);
    return 0.9 * lengthRatio;
  }

  return 0;
}

// =============================================================================
// Batch Processing
// =============================================================================

/**
 * Build normalized index from entities
 */
export async function buildNormalizedIndex(
  entities: AsyncIterable<IndexableEntity>,
  options: {
    outputDir: string;
    language: SupportedLanguage;
    maxFileSizeBytes: number;
    onProgress?: (processed: number) => void;
    onFlush?: (count: number, bytes: number) => void;
  }
): Promise<{
  totalEntries: number;
  filesWritten: number;
  bytesWritten: number;
  uniqueLabels: number;
}> {
  const buffer = new NormalizedBuffer({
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

  return buffer.getStats();
}
