/**
 * Index Query Utilities
 * Search functions for querying the generated indexes
 */

import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  SupportedLanguage,
  SearchResult,
  SearchOptions,
  TrigramRecord,
  PrefixRecord,
  NormalizedRecord,
  IndexManifest,
} from './types.js';
import { DEFAULT_SEARCH_OPTIONS } from './types.js';
import { normalizeText, getNormalizedKey } from './normalized.js';
import { getSearchTrigrams, getTrigramPartition, calculateTrigramScore } from './trigram.js';
import { getPrefixPartition, rankPrefixMatches } from './prefix.js';

// =============================================================================
// Index Loader
// =============================================================================

/**
 * Index data loader with caching
 */
export class IndexLoader {
  private indexDir: string;
  private cache: Map<string, any[]> = new Map();
  private maxCacheSize: number;

  constructor(indexDir: string, maxCacheSize: number = 100) {
    this.indexDir = indexDir;
    this.maxCacheSize = maxCacheSize;
  }

  /**
   * Load a single index file
   */
  async loadFile<T>(relativePath: string): Promise<T[]> {
    // Check cache
    if (this.cache.has(relativePath)) {
      return this.cache.get(relativePath) as T[];
    }

    const filePath = join(this.indexDir, relativePath);

    // Try NDJSON first, then Parquet
    let actualPath = filePath;
    if (!existsSync(filePath)) {
      actualPath = filePath.replace('.parquet', '.ndjson');
    }
    if (!existsSync(actualPath)) {
      return [];
    }

    const content = await readFile(actualPath, 'utf-8');
    const records = content
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as T);

    // Add to cache with LRU eviction
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }
    this.cache.set(relativePath, records);

    return records;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Load manifest
   */
  async loadManifest(): Promise<IndexManifest | null> {
    const manifestPath = join(this.indexDir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      return null;
    }

    const content = await readFile(manifestPath, 'utf-8');
    return JSON.parse(content) as IndexManifest;
  }
}

// =============================================================================
// Exact Search (Normalized Index)
// =============================================================================

/**
 * Search for exact matches using normalized index
 */
export async function searchExact(
  loader: IndexLoader,
  query: string,
  language: SupportedLanguage,
  limit: number = 10
): Promise<SearchResult[]> {
  const normalizedQuery = getNormalizedKey(query);
  if (!normalizedQuery) return [];

  // Load all normalized index files for the language
  const results: SearchResult[] = [];

  // Try to find the file with this normalized key
  // In practice, we'd need to search through the files or use a more sophisticated lookup
  let fileIndex = 0;
  while (results.length < limit) {
    const fileNum = fileIndex.toString().padStart(4, '0');
    const records = await loader.loadFile<NormalizedRecord>(
      `${language}/normalized_${fileNum}.ndjson`
    );

    if (records.length === 0) break;

    for (const record of records) {
      if (record.normalized === normalizedQuery) {
        results.push({
          qid: record.qid,
          label: record.original,
          description: null,
          score: record.score / 1000,
          matchType: 'exact',
        });

        if (results.length >= limit) break;
      }
    }

    fileIndex++;
    if (fileIndex > 100) break; // Safety limit
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

// =============================================================================
// Prefix Search (Autocomplete)
// =============================================================================

/**
 * Search for prefix matches (autocomplete)
 */
export async function searchPrefix(
  loader: IndexLoader,
  query: string,
  language: SupportedLanguage,
  limit: number = 10
): Promise<SearchResult[]> {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return [];

  const partition = getPrefixPartition(normalizedQuery);
  const records = await loader.loadFile<PrefixRecord>(
    `${language}/prefixes/${partition}.parquet`
  );

  // Filter records that match the prefix
  const matching = records.filter((r) =>
    r.prefix === normalizedQuery || r.prefix.startsWith(normalizedQuery)
  );

  // Rank and limit results
  const ranked = rankPrefixMatches(matching, query, limit);

  return ranked.map((r) => ({
    qid: r.qid,
    label: r.label,
    description: r.description,
    score: r.score / 1000,
    matchType: 'prefix' as const,
  }));
}

// =============================================================================
// Trigram Search (Fuzzy)
// =============================================================================

/**
 * Search using trigrams for fuzzy matching
 */
export async function searchTrigram(
  loader: IndexLoader,
  query: string,
  language: SupportedLanguage,
  limit: number = 10
): Promise<SearchResult[]> {
  const searchTrigrams = getSearchTrigrams(query);
  if (searchTrigrams.length === 0) return [];

  // Group trigrams by partition to minimize file loads
  const partitionTrigrams = new Map<string, string[]>();
  for (const trigram of searchTrigrams) {
    const partition = getTrigramPartition(trigram);
    if (!partitionTrigrams.has(partition)) {
      partitionTrigrams.set(partition, []);
    }
    partitionTrigrams.get(partition)!.push(trigram);
  }

  // Load relevant partitions and collect matches
  const matchCounts = new Map<string, { count: number; score: number; label?: string }>();

  for (const [partition, trigrams] of partitionTrigrams) {
    const records = await loader.loadFile<TrigramRecord>(
      `${language}/trigrams/${partition}.parquet`
    );

    const trigramSet = new Set(trigrams);

    for (const record of records) {
      if (trigramSet.has(record.trigram)) {
        const existing = matchCounts.get(record.qid);
        if (existing) {
          existing.count++;
          existing.score = Math.max(existing.score, record.score);
        } else {
          matchCounts.set(record.qid, { count: 1, score: record.score });
        }
      }
    }
  }

  // Calculate final scores
  const results: SearchResult[] = [];
  const totalTrigrams = searchTrigrams.length;

  for (const [qid, data] of matchCounts) {
    const score = calculateTrigramScore(query, data.count, totalTrigrams, data.score);
    results.push({
      qid,
      label: '', // Would need to look up from entity data
      description: null,
      score,
      matchType: 'trigram',
    });
  }

  // Sort by score descending and limit
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

// =============================================================================
// Combined Search
// =============================================================================

/**
 * Perform a combined search across all index types
 */
export async function search(
  loader: IndexLoader,
  query: string,
  options: Partial<SearchOptions> = {}
): Promise<SearchResult[]> {
  const opts: SearchOptions = {
    language: options.language ?? 'en',
    limit: options.limit ?? DEFAULT_SEARCH_OPTIONS.limit!,
    minScore: options.minScore ?? DEFAULT_SEARCH_OPTIONS.minScore,
    searchDescriptions: options.searchDescriptions ?? DEFAULT_SEARCH_OPTIONS.searchDescriptions,
    searchTypes: options.searchTypes ?? DEFAULT_SEARCH_OPTIONS.searchTypes,
  };

  const results: SearchResult[] = [];
  const seenQids = new Set<string>();

  // Search in priority order: exact -> prefix -> trigram
  if (opts.searchTypes?.includes('exact')) {
    const exactResults = await searchExact(loader, query, opts.language, opts.limit);
    for (const result of exactResults) {
      if (!seenQids.has(result.qid)) {
        seenQids.add(result.qid);
        results.push(result);
      }
    }
  }

  if (opts.searchTypes?.includes('prefix') && results.length < opts.limit) {
    const prefixResults = await searchPrefix(
      loader,
      query,
      opts.language,
      opts.limit - results.length
    );
    for (const result of prefixResults) {
      if (!seenQids.has(result.qid)) {
        seenQids.add(result.qid);
        results.push(result);
      }
    }
  }

  if (opts.searchTypes?.includes('trigram') && results.length < opts.limit) {
    const trigramResults = await searchTrigram(
      loader,
      query,
      opts.language,
      opts.limit - results.length
    );
    for (const result of trigramResults) {
      if (!seenQids.has(result.qid)) {
        seenQids.add(result.qid);
        results.push(result);
      }
    }
  }

  // Filter by minimum score
  const filtered = results.filter((r) => r.score >= (opts.minScore ?? 0));

  // Sort by score descending
  filtered.sort((a, b) => b.score - a.score);

  return filtered.slice(0, opts.limit);
}

// =============================================================================
// Utilities
// =============================================================================

/**
 * Get all available languages in an index directory
 */
export async function getAvailableLanguages(indexDir: string): Promise<SupportedLanguage[]> {
  if (!existsSync(indexDir)) return [];

  const entries = await readdir(indexDir, { withFileTypes: true });
  const languages: SupportedLanguage[] = [];

  for (const entry of entries) {
    if (entry.isDirectory() && entry.name.length === 2) {
      // Assume 2-letter directories are language codes
      languages.push(entry.name as SupportedLanguage);
    }
  }

  return languages;
}

/**
 * Get index statistics for a language
 */
export async function getIndexStats(
  loader: IndexLoader,
  language: SupportedLanguage
): Promise<{
  trigramFiles: number;
  prefixFiles: number;
  normalizedFiles: number;
}> {
  const stats = {
    trigramFiles: 0,
    prefixFiles: 0,
    normalizedFiles: 0,
  };

  const manifest = await loader.loadManifest();
  if (manifest && manifest.languages[language]) {
    const langStats = manifest.languages[language];
    stats.trigramFiles = langStats.trigrams.files;
    stats.prefixFiles = langStats.prefixes.files;
    stats.normalizedFiles = langStats.normalized.files;
  }

  return stats;
}

/**
 * Validate that an index is complete and usable
 */
export async function validateIndex(indexDir: string): Promise<{
  valid: boolean;
  errors: string[];
}> {
  const errors: string[] = [];

  // Check manifest exists
  const manifestPath = join(indexDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    errors.push('Missing manifest.json');
    return { valid: false, errors };
  }

  // Load and validate manifest
  try {
    const content = await readFile(manifestPath, 'utf-8');
    const manifest = JSON.parse(content) as IndexManifest;

    // Check each language
    for (const [lang, stats] of Object.entries(manifest.languages)) {
      const langDir = join(indexDir, lang);
      if (!existsSync(langDir)) {
        errors.push(`Missing language directory: ${lang}`);
        continue;
      }

      // Check trigrams directory
      const trigramsDir = join(langDir, 'trigrams');
      if (stats.trigrams.files > 0 && !existsSync(trigramsDir)) {
        errors.push(`Missing trigrams directory for ${lang}`);
      }

      // Check prefixes directory
      const prefixesDir = join(langDir, 'prefixes');
      if (stats.prefixes.files > 0 && !existsSync(prefixesDir)) {
        errors.push(`Missing prefixes directory for ${lang}`);
      }
    }
  } catch (error) {
    errors.push(`Error parsing manifest: ${error}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
