/**
 * Manifest loader and file routing utilities
 * Handles loading the manifest and routing requests to correct partition files
 */

import type { Env, FileManifest, PartitionName, PartitionRange } from '../types.js';
import { cacheGet, cacheSet, CACHE_PREFIXES, DEFAULT_CACHE_TTLS } from './cache.js';
import { getNumericId, getEntityType } from '@wiki.org.ai/types';

// =============================================================================
// Manifest Loading
// =============================================================================

/** Cached manifest for in-memory use within a request */
let cachedManifest: FileManifest | null = null;
let manifestLoadTime = 0;
const MANIFEST_MEMORY_TTL = 60000; // 1 minute in-memory cache

/**
 * Load the manifest file
 * Uses KV cache with fallback to ASSETS
 */
export async function loadManifest(env: Env): Promise<FileManifest | null> {
  // Check in-memory cache first (within same request/worker instance)
  if (cachedManifest && Date.now() - manifestLoadTime < MANIFEST_MEMORY_TTL) {
    return cachedManifest;
  }

  // Check KV cache
  const kvCached = await cacheGet<FileManifest>(env, CACHE_PREFIXES.manifest);
  if (kvCached) {
    cachedManifest = kvCached.data;
    manifestLoadTime = Date.now();
    return kvCached.data;
  }

  // Load from static assets
  try {
    const response = await fetchAsset(env, 'manifest.json');
    if (!response.ok) {
      console.error(`Failed to load manifest: ${response.status}`);
      return null;
    }

    const manifest = await response.json() as FileManifest;

    // Cache in KV
    await cacheSet(env, CACHE_PREFIXES.manifest, manifest, DEFAULT_CACHE_TTLS.manifest);

    // Cache in memory
    cachedManifest = manifest;
    manifestLoadTime = Date.now();

    return manifest;
  } catch (error) {
    console.error('Error loading manifest:', error);
    return null;
  }
}

/**
 * Clear cached manifest (for testing/debugging)
 */
export function clearManifestCache(): void {
  cachedManifest = null;
  manifestLoadTime = 0;
}

// =============================================================================
// File Routing
// =============================================================================

/**
 * Partition configuration with type mappings
 * Must match the ingest package configuration
 */
const PARTITION_TYPE_MAP: Record<string, PartitionName> = {
  Q13442814: 'scholarly',
  Q5: 'humans',
  Q16521: 'taxons',
  Q515: 'places',
  Q6256: 'places',
  Q7275: 'places',
  Q3624078: 'places',
  Q5107: 'places',
  Q8502: 'places',
  Q4022: 'places',
  Q23397: 'places',
  Q23442: 'places',
  Q486972: 'places',
  Q532: 'places',
  Q3957: 'places',
  Q15284: 'places',
  Q35657: 'places',
  Q10864048: 'places',
  Q523: 'astronomical',
  Q3863: 'astronomical',
  Q634: 'astronomical',
  Q2247863: 'astronomical',
  Q318: 'astronomical',
  Q67206691: 'astronomical',
  Q17444909: 'astronomical',
  Q43229: 'organizations',
  Q4830453: 'organizations',
  Q3918: 'organizations',
  Q327333: 'organizations',
  Q163740: 'organizations',
  Q7278: 'organizations',
  Q476028: 'organizations',
  Q11424: 'works',
  Q571: 'works',
  Q482994: 'works',
  Q7366: 'works',
  Q7889: 'works',
  Q5398426: 'works',
  Q7725634: 'works',
  Q47461344: 'works',
  Q215380: 'works',
  Q483394: 'works',
};

/**
 * Sub-partition size configuration
 */
const PARTITION_SIZES: Record<PartitionName, number> = {
  scholarly: 1_000_000,
  humans: 500_000,
  taxons: 500_000,
  places: 500_000,
  astronomical: 500_000,
  organizations: 500_000,
  works: 500_000,
  general: 500_000,
};

/**
 * Get the partition name for an entity type Q-ID
 */
export function getPartitionForType(typeId: string): PartitionName {
  return PARTITION_TYPE_MAP[typeId] ?? 'general';
}

/**
 * Get all files that might contain an entity by ID
 * Without knowing the type, we return possible files based on ID range
 */
export function getFilesForEntityId(
  manifest: FileManifest,
  entityId: string
): string[] {
  const entityType = getEntityType(entityId);

  // Properties have their own file
  if (entityType === 'property') {
    return manifest.properties.file ? [manifest.properties.file] : [];
  }

  // Lexemes are not currently indexed
  if (entityType === 'lexeme') {
    return [];
  }

  // For items, we need to check all partitions that might contain this ID
  const numericId = getNumericId(entityId);
  if (numericId === null) return [];

  const files: string[] = [];

  // Check each partition's ranges to find matching files
  for (const [partitionName, partition] of Object.entries(manifest.partitions)) {
    if (!partition.ranges) continue;

    for (const range of partition.ranges) {
      if (numericId >= range.startId && numericId <= range.endId) {
        files.push(range.file);
      }
    }

    // If no ranges, fall back to calculating expected file
    if (!partition.ranges || partition.ranges.length === 0) {
      const subPartitionSize = PARTITION_SIZES[partitionName as PartitionName];
      const fileIndex = Math.floor(numericId / subPartitionSize);
      const fileName = `${partitionName}/${String(fileIndex).padStart(4, '0')}.parquet`;
      if (partition.files.includes(fileName)) {
        files.push(fileName);
      }
    }
  }

  return files;
}

/**
 * Get the specific file for an entity if we know its partition
 */
export function getFileForEntity(
  manifest: FileManifest,
  entityId: string,
  partition: PartitionName
): string | null {
  const numericId = getNumericId(entityId);
  if (numericId === null) return null;

  const partitionManifest = manifest.partitions[partition];
  if (!partitionManifest) return null;

  // Check ranges first
  if (partitionManifest.ranges) {
    for (const range of partitionManifest.ranges) {
      if (numericId >= range.startId && numericId <= range.endId) {
        return range.file;
      }
    }
  }

  // Fall back to calculation
  const subPartitionSize = PARTITION_SIZES[partition];
  const fileIndex = Math.floor(numericId / subPartitionSize);
  const fileName = `${partition}/${String(fileIndex).padStart(4, '0')}.parquet`;

  return partitionManifest.files.includes(fileName) ? fileName : null;
}

/**
 * Get files for a range of entity IDs
 */
export function getFilesForIdRange(
  manifest: FileManifest,
  partition: PartitionName,
  minId: number,
  maxId: number
): string[] {
  const partitionManifest = manifest.partitions[partition];
  if (!partitionManifest) return [];

  if (partitionManifest.ranges) {
    return partitionManifest.ranges
      .filter(range => range.startId <= maxId && range.endId >= minId)
      .map(range => range.file);
  }

  // Fall back to calculating all possible files
  const files: string[] = [];
  const subPartitionSize = PARTITION_SIZES[partition];
  const minFileIndex = Math.floor(minId / subPartitionSize);
  const maxFileIndex = Math.floor(maxId / subPartitionSize);

  for (let i = minFileIndex; i <= maxFileIndex; i++) {
    const fileName = `${partition}/${String(i).padStart(4, '0')}.parquet`;
    if (partitionManifest.files.includes(fileName)) {
      files.push(fileName);
    }
  }

  return files;
}

/**
 * Get external ID index file for a property
 */
export function getExternalIdFile(
  manifest: FileManifest,
  propertyId: string
): string | null {
  if (!manifest.externalIds?.properties[propertyId]) {
    return null;
  }

  const files = manifest.externalIds.properties[propertyId].files;
  return files.length > 0 ? files[0] : null;
}

/**
 * Get geo index file for coordinates
 */
export function getGeoIndexFile(
  manifest: FileManifest,
  geohash: string
): string | null {
  if (!manifest.geo?.cells) return null;

  // Find the cell that matches this geohash prefix
  for (const [prefix, cell] of Object.entries(manifest.geo.cells)) {
    if (geohash.startsWith(prefix)) {
      return cell.file;
    }
  }

  return null;
}

/**
 * Get search index files for a language
 */
export function getSearchIndexFiles(
  manifest: FileManifest,
  language: string
): string[] {
  if (!manifest.search?.languages[language]) {
    // Fall back to English
    return manifest.search?.languages['en']?.files ?? [];
  }

  return manifest.search.languages[language].files;
}

/**
 * Get type instance index files
 */
export function getTypeInstanceFiles(
  manifest: FileManifest,
  typeId: string
): string[] {
  return manifest.typeInstances?.[typeId]?.files ?? [];
}

// =============================================================================
// Asset Fetching
// =============================================================================

/**
 * Fetch a static asset
 */
export async function fetchAsset(
  env: Env,
  path: string
): Promise<Response> {
  // Use ASSETS binding for static assets
  const url = env.ASSETS_BASE_URL
    ? `${env.ASSETS_BASE_URL}/${path}`
    : `https://wiki.org.ai/data/${path}`;

  return env.ASSETS.fetch(new Request(url));
}

/**
 * Fetch asset with byte range support
 */
export async function fetchAssetRange(
  env: Env,
  path: string,
  start: number,
  end: number
): Promise<Response> {
  const url = env.ASSETS_BASE_URL
    ? `${env.ASSETS_BASE_URL}/${path}`
    : `https://wiki.org.ai/data/${path}`;

  return env.ASSETS.fetch(new Request(url, {
    headers: {
      'Range': `bytes=${start}-${end - 1}`,
    },
  }));
}

/**
 * Check if an asset exists
 */
export async function assetExists(
  env: Env,
  path: string
): Promise<boolean> {
  try {
    const response = await fetchAsset(env, path);
    return response.ok;
  } catch {
    return false;
  }
}

// =============================================================================
// Manifest Utilities
// =============================================================================

/**
 * Get total entity count from manifest
 */
export function getTotalEntityCount(manifest: FileManifest): number {
  return manifest.totalEntities;
}

/**
 * Get partition stats
 */
export function getPartitionStats(
  manifest: FileManifest
): Record<PartitionName, { count: number; files: number }> {
  const stats: Record<string, { count: number; files: number }> = {};

  for (const [name, partition] of Object.entries(manifest.partitions)) {
    stats[name] = {
      count: partition.count,
      files: partition.files.length,
    };
  }

  return stats as Record<PartitionName, { count: number; files: number }>;
}

/**
 * Get data version from manifest
 */
export function getDataVersion(manifest: FileManifest): string {
  return manifest.version;
}

/**
 * Check manifest health
 */
export async function checkManifestHealth(env: Env): Promise<boolean> {
  const manifest = await loadManifest(env);
  return manifest !== null && manifest.totalFiles > 0;
}
