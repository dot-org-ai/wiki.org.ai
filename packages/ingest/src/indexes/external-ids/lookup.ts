/**
 * External ID Lookup Utilities
 * Query utilities for looking up Wikidata entities by external identifiers
 */

import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import type {
  ExternalIdManifest,
  ExternalIdEntry,
  LookupResult,
  BatchLookupResult,
  QueryOptions,
  IndexFileInfo,
  ExternalIdProperty,
} from './types.js';
import { PROPERTY_MAP, ALL_EXTERNAL_ID_PROPERTIES } from './types.js';

// =============================================================================
// Manifest Loading
// =============================================================================

/**
 * Load the external ID manifest
 */
export async function loadManifest(indexDir: string): Promise<ExternalIdManifest | null> {
  const manifestPath = join(indexDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    return null;
  }

  try {
    const content = await readFile(manifestPath, 'utf-8');
    return JSON.parse(content) as ExternalIdManifest;
  } catch {
    return null;
  }
}

/**
 * Get available properties from manifest
 */
export function getAvailableProperties(manifest: ExternalIdManifest): string[] {
  return manifest.properties.map((p) => p.property);
}

/**
 * Get property statistics
 */
export function getPropertyStats(
  manifest: ExternalIdManifest,
  property: string
): { totalEntries: number; totalFiles: number; totalSizeBytes: number } | null {
  const propStats = manifest.properties.find((p) => p.property === property);
  if (!propStats) return null;

  return {
    totalEntries: propStats.totalEntries,
    totalFiles: propStats.totalFiles,
    totalSizeBytes: propStats.totalSizeBytes,
  };
}

// =============================================================================
// File Resolution
// =============================================================================

/**
 * Get the file path for an external ID lookup
 */
export function getIndexFilePath(
  indexDir: string,
  property: string,
  externalId: string
): string {
  const propConfig = PROPERTY_MAP.get(property);

  if (propConfig?.partitioned && propConfig.prefixExtractor) {
    const prefix = propConfig.prefixExtractor(externalId);
    return join(indexDir, property, `${prefix}.ndjson`);
  }

  return join(indexDir, `${property}.ndjson`);
}

/**
 * Get all index files for a property
 */
export async function getPropertyIndexFiles(
  indexDir: string,
  property: string
): Promise<string[]> {
  const propConfig = PROPERTY_MAP.get(property);

  if (propConfig?.partitioned) {
    const partitionDir = join(indexDir, property);
    if (!existsSync(partitionDir)) {
      return [];
    }

    const entries = await readdir(partitionDir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && (e.name.endsWith('.ndjson') || e.name.endsWith('.parquet')))
      .map((e) => join(partitionDir, e.name))
      .sort();
  }

  const singleFile = join(indexDir, `${property}.ndjson`);
  const parquetFile = join(indexDir, `${property}.parquet`);

  if (existsSync(parquetFile)) {
    return [parquetFile];
  }
  if (existsSync(singleFile)) {
    return [singleFile];
  }

  return [];
}

// =============================================================================
// Index Loading (NDJSON)
// =============================================================================

/**
 * Load entries from an NDJSON index file
 */
export async function loadIndexFile(filePath: string): Promise<ExternalIdEntry[]> {
  if (!existsSync(filePath)) {
    return [];
  }

  const content = await readFile(filePath, 'utf-8');
  const lines = content.split('\n').filter((line) => line.trim().length > 0);

  return lines.map((line) => JSON.parse(line) as ExternalIdEntry);
}

/**
 * Load entries from an index file as a Map for efficient lookup
 */
export async function loadIndexFileAsMap(
  filePath: string,
  caseInsensitive = false
): Promise<Map<string, string[]>> {
  const entries = await loadIndexFile(filePath);
  const map = new Map<string, string[]>();

  for (const entry of entries) {
    const key = caseInsensitive ? entry.id.toLowerCase() : entry.id;
    const existing = map.get(key);
    if (existing) {
      existing.push(entry.qid);
    } else {
      map.set(key, [entry.qid]);
    }
  }

  return map;
}

// =============================================================================
// Lookup Functions
// =============================================================================

/**
 * Look up a single external ID
 */
export async function lookupExternalId(
  indexDir: string,
  property: string,
  externalId: string,
  options: { caseInsensitive?: boolean } = {}
): Promise<LookupResult> {
  const { caseInsensitive = false } = options;

  const filePath = getIndexFilePath(indexDir, property, externalId);
  const ndjsonPath = filePath.endsWith('.parquet')
    ? filePath.replace('.parquet', '.ndjson')
    : filePath;

  if (!existsSync(ndjsonPath)) {
    return {
      externalId,
      property,
      qids: [],
      found: false,
    };
  }

  const entries = await loadIndexFile(ndjsonPath);
  const searchId = caseInsensitive ? externalId.toLowerCase() : externalId;

  const matches = entries.filter((e) => {
    const entryId = caseInsensitive ? e.id.toLowerCase() : e.id;
    return entryId === searchId;
  });

  return {
    externalId,
    property,
    qids: matches.map((m) => m.qid),
    found: matches.length > 0,
  };
}

/**
 * Look up multiple external IDs from the same property (batch)
 */
export async function batchLookup(
  indexDir: string,
  property: string,
  externalIds: string[],
  options: { caseInsensitive?: boolean } = {}
): Promise<BatchLookupResult> {
  const startTime = Date.now();
  const { caseInsensitive = false } = options;

  const results = new Map<string, LookupResult>();
  const notFound: string[] = [];

  // Group IDs by partition file
  const idsByFile = new Map<string, string[]>();

  for (const id of externalIds) {
    const filePath = getIndexFilePath(indexDir, property, id);
    const ndjsonPath = filePath.endsWith('.parquet')
      ? filePath.replace('.parquet', '.ndjson')
      : filePath;

    const existing = idsByFile.get(ndjsonPath);
    if (existing) {
      existing.push(id);
    } else {
      idsByFile.set(ndjsonPath, [id]);
    }
  }

  // Process each file
  for (const [filePath, ids] of Array.from(idsByFile.entries())) {
    if (!existsSync(filePath)) {
      // All IDs in this file are not found
      for (const id of ids) {
        results.set(id, { externalId: id, property, qids: [], found: false });
        notFound.push(id);
      }
      continue;
    }

    // Load file and build lookup map
    const indexMap = await loadIndexFileAsMap(filePath, caseInsensitive);

    // Look up each ID
    for (const id of ids) {
      const searchId = caseInsensitive ? id.toLowerCase() : id;
      const qids = indexMap.get(searchId) ?? [];

      const result: LookupResult = {
        externalId: id,
        property,
        qids,
        found: qids.length > 0,
      };

      results.set(id, result);
      if (!result.found) {
        notFound.push(id);
      }
    }
  }

  return {
    results,
    notFound,
    durationMs: Date.now() - startTime,
  };
}

/**
 * Look up external IDs across multiple properties
 */
export async function lookupAcrossProperties(
  indexDir: string,
  externalId: string,
  properties?: string[],
  options: { caseInsensitive?: boolean } = {}
): Promise<LookupResult[]> {
  const propsToSearch = properties ?? ALL_EXTERNAL_ID_PROPERTIES.map((p) => p.id);
  const results: LookupResult[] = [];

  for (const property of propsToSearch) {
    const result = await lookupExternalId(indexDir, property, externalId, options);
    if (result.found) {
      results.push(result);
    }
  }

  return results;
}

// =============================================================================
// Concordance Utilities
// =============================================================================

/**
 * Build a concordance between two properties
 * Returns a map of property1 ID -> property2 IDs
 */
export async function buildConcordance(
  indexDir: string,
  property1: string,
  property2: string
): Promise<Map<string, string[]>> {
  const concordance = new Map<string, string[]>();

  // Load all files for property1
  const prop1Files = await getPropertyIndexFiles(indexDir, property1);

  for (const filePath of prop1Files) {
    const entries = await loadIndexFile(filePath);

    for (const entry of entries) {
      // Look up the QID in property2
      const prop2Result = await lookupByQid(indexDir, property2, entry.qid);

      if (prop2Result.length > 0) {
        const existing = concordance.get(entry.id);
        if (existing) {
          existing.push(...prop2Result);
        } else {
          concordance.set(entry.id, prop2Result);
        }
      }
    }
  }

  return concordance;
}

/**
 * Look up external IDs for a given QID
 * Useful for reverse lookups and concordance building
 */
export async function lookupByQid(
  indexDir: string,
  property: string,
  qid: string
): Promise<string[]> {
  const files = await getPropertyIndexFiles(indexDir, property);
  const results: string[] = [];

  for (const filePath of files) {
    const entries = await loadIndexFile(filePath);
    const matches = entries.filter((e) => e.qid === qid);
    results.push(...matches.map((m) => m.id));
  }

  return results;
}

// =============================================================================
// Index Statistics
// =============================================================================

/**
 * Get detailed statistics for an index
 */
export async function getIndexStats(indexDir: string): Promise<{
  totalProperties: number;
  totalEntries: number;
  totalFiles: number;
  totalSizeBytes: number;
  byProperty: Array<{
    property: string;
    name: string;
    entries: number;
    files: number;
    sizeBytes: number;
  }>;
}> {
  const manifest = await loadManifest(indexDir);

  if (!manifest) {
    return {
      totalProperties: 0,
      totalEntries: 0,
      totalFiles: 0,
      totalSizeBytes: 0,
      byProperty: [],
    };
  }

  return {
    totalProperties: manifest.properties.length,
    totalEntries: manifest.totalEntries,
    totalFiles: manifest.totalFiles,
    totalSizeBytes: manifest.totalSizeBytes,
    byProperty: manifest.properties.map((p) => ({
      property: p.property,
      name: p.name,
      entries: p.totalEntries,
      files: p.totalFiles,
      sizeBytes: p.totalSizeBytes,
    })),
  };
}

/**
 * Validate index integrity
 */
export async function validateIndex(indexDir: string): Promise<{
  valid: boolean;
  errors: string[];
  warnings: string[];
}> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const manifest = await loadManifest(indexDir);
  if (!manifest) {
    errors.push('Manifest not found');
    return { valid: false, errors, warnings };
  }

  // Check each file in manifest exists
  for (const fileInfo of manifest.files) {
    const ndjsonPath = join(indexDir, fileInfo.file.replace('.parquet', '.ndjson'));
    const parquetPath = join(indexDir, fileInfo.file);

    if (!existsSync(ndjsonPath) && !existsSync(parquetPath)) {
      errors.push(`Missing file: ${fileInfo.file}`);
    }
  }

  // Check for unexpected files
  const expectedFiles = new Set(manifest.files.map((f) => f.file));
  expectedFiles.add('manifest.json');

  // This would require recursive directory listing
  // For now, just check manifest

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// =============================================================================
// URL Generation
// =============================================================================

/**
 * Get the external URL for an external ID
 */
export function getExternalUrl(property: string, externalId: string): string | null {
  const propConfig = PROPERTY_MAP.get(property);
  if (!propConfig?.urlPattern) {
    return null;
  }

  return propConfig.urlPattern.replace('$1', encodeURIComponent(externalId));
}

/**
 * Get multiple external URLs for a QID
 */
export async function getExternalUrls(
  indexDir: string,
  qid: string,
  properties?: string[]
): Promise<Array<{ property: string; name: string; id: string; url: string }>> {
  const propsToSearch = properties ?? ALL_EXTERNAL_ID_PROPERTIES.map((p) => p.id);
  const results: Array<{ property: string; name: string; id: string; url: string }> = [];

  for (const property of propsToSearch) {
    const ids = await lookupByQid(indexDir, property, qid);
    const propConfig = PROPERTY_MAP.get(property);

    for (const id of ids) {
      const url = getExternalUrl(property, id);
      if (url && propConfig) {
        results.push({
          property,
          name: propConfig.name,
          id,
          url,
        });
      }
    }
  }

  return results;
}

// =============================================================================
// Streaming Lookup (for large batches)
// =============================================================================

/**
 * Stream through all entries for a property
 */
export async function* streamPropertyEntries(
  indexDir: string,
  property: string
): AsyncGenerator<ExternalIdEntry, void, undefined> {
  const files = await getPropertyIndexFiles(indexDir, property);

  for (const filePath of files) {
    const entries = await loadIndexFile(filePath);
    for (const entry of entries) {
      yield entry;
    }
  }
}

/**
 * Count entries for a property (streaming, memory-efficient)
 */
export async function countPropertyEntries(
  indexDir: string,
  property: string
): Promise<number> {
  let count = 0;

  for await (const _entry of streamPropertyEntries(indexDir, property)) {
    count++;
  }

  return count;
}
