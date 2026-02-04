/**
 * Parquet file reader for Cloudflare static assets
 * Uses hyparquet for reading Parquet files directly from static assets
 */

import { parquetMetadataAsync, parquetReadObjects, snappyUncompress } from 'hyparquet';
import type { FileMetaData, Compressors } from 'hyparquet';
import type { Env, FlatEntity, FlatProperty, GeoRecord, SearchRecord, ExternalIdRecord } from '../types.js';
import type { WikidataEntity, Item, Property } from '@wiki.org.ai/types';
import { fetchAsset, fetchAssetRange } from './manifest.js';

// =============================================================================
// Compression Support
// =============================================================================

/**
 * Custom compressors for Parquet decompression.
 * SNAPPY is implemented using hyparquet's built-in snappyUncompress.
 * Other codecs will use defaults or throw if not supported.
 */
const compressors: Compressors = {
  SNAPPY(input: Uint8Array, outputLength: number): Uint8Array {
    const output = new Uint8Array(outputLength);
    snappyUncompress(input, output);
    return output;
  },
};

// =============================================================================
// Types
// =============================================================================

/**
 * AsyncBuffer interface for hyparquet
 */
interface AsyncBuffer {
  byteLength: number;
  slice(start: number, end?: number): Promise<ArrayBuffer>;
}

/**
 * Parquet read options
 */
interface ReadOptions {
  columns?: string[];
  rowGroups?: number[];
  filter?: (row: Record<string, unknown>) => boolean;
  limit?: number;
  offset?: number;
}

// =============================================================================
// AsyncBuffer for Static Assets
// =============================================================================

/**
 * Create an AsyncBuffer from a static asset
 */
async function createAssetBuffer(
  env: Env,
  path: string
): Promise<AsyncBuffer> {
  // First, get the file size via HEAD request or initial fetch
  const response = await fetchAsset(env, path);
  if (!response.ok) {
    throw new Error(`Failed to fetch asset ${path}: ${response.status}`);
  }

  const contentLength = response.headers.get('Content-Length');
  const byteLength = contentLength ? parseInt(contentLength, 10) : 0;

  // Cache the full response for small files
  let cachedData: ArrayBuffer | null = null;
  const CACHE_THRESHOLD = 10 * 1024 * 1024; // 10MB

  if (byteLength > 0 && byteLength < CACHE_THRESHOLD) {
    cachedData = await response.arrayBuffer();
  }

  return {
    byteLength,

    async slice(start: number, end?: number): Promise<ArrayBuffer> {
      const effectiveEnd = end ?? byteLength;

      // If we have cached data, slice from it
      if (cachedData) {
        return cachedData.slice(start, effectiveEnd);
      }

      // Otherwise, fetch the range
      const rangeResponse = await fetchAssetRange(env, path, start, effectiveEnd);
      if (!rangeResponse.ok && rangeResponse.status !== 206) {
        throw new Error(`Failed to fetch range ${start}-${effectiveEnd} from ${path}`);
      }

      return rangeResponse.arrayBuffer();
    },
  };
}

// =============================================================================
// Parquet Reading
// =============================================================================

/**
 * Read Parquet file metadata
 */
export async function readParquetMetadata(
  env: Env,
  path: string
): Promise<FileMetaData> {
  const buffer = await createAssetBuffer(env, path);
  return parquetMetadataAsync(buffer);
}

/**
 * Read rows from a Parquet file
 */
export async function readParquetRows<T = Record<string, unknown>>(
  env: Env,
  path: string,
  options: ReadOptions = {}
): Promise<T[]> {
  const buffer = await createAssetBuffer(env, path);

  const readOpts: {
    file: AsyncBuffer;
    compressors?: Compressors;
    columns?: string[];
    rowGroups?: number[];
  } = {
    file: buffer,
    compressors,
  };

  if (options.columns) {
    readOpts.columns = options.columns;
  }

  if (options.rowGroups) {
    readOpts.rowGroups = options.rowGroups;
  }

  let rows = await parquetReadObjects(readOpts) as T[];

  // Apply filter if provided
  if (options.filter) {
    rows = rows.filter(options.filter as (row: T) => boolean);
  }

  // Apply offset and limit
  if (options.offset || options.limit) {
    const start = options.offset ?? 0;
    const end = options.limit ? start + options.limit : undefined;
    rows = rows.slice(start, end);
  }

  return rows;
}

/**
 * Find a specific entity by ID in a Parquet file
 */
export async function findEntityInParquet(
  env: Env,
  path: string,
  entityId: string
): Promise<FlatEntity | null> {
  const rows = await readParquetRows<FlatEntity>(env, path, {
    columns: ['id', 'label', 'description', 'types', 'labels', 'descriptions', 'aliases', 'sitelinks', 'claims', 'modified'],
    filter: (row) => row.id === entityId,
    limit: 1,
  });

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Find multiple entities by ID in a Parquet file
 */
export async function findEntitiesInParquet(
  env: Env,
  path: string,
  entityIds: Set<string>
): Promise<FlatEntity[]> {
  const rows = await readParquetRows<FlatEntity>(env, path, {
    columns: ['id', 'label', 'description', 'types', 'labels', 'descriptions', 'aliases', 'sitelinks', 'claims', 'modified'],
    filter: (row) => entityIds.has(row.id as string),
  });

  return rows;
}

// =============================================================================
// Entity Conversion
// =============================================================================

/**
 * Convert a flat entity record to WikidataEntity
 */
export function flatEntityToWikidata(flat: FlatEntity): WikidataEntity {
  const labels = safeJsonParse(flat.labels, {});
  const descriptions = safeJsonParse(flat.descriptions, {});
  const aliases = safeJsonParse(flat.aliases, {});
  const claims = safeJsonParse(flat.claims, {});
  const sitelinks = safeJsonParse(flat.sitelinks, {});
  const types = safeJsonParse(flat.types, []);

  // Determine entity type from ID prefix
  const entityType = flat.id.startsWith('P') ? 'property' : 'item';

  if (entityType === 'property') {
    return {
      type: 'property',
      id: flat.id,
      labels,
      descriptions,
      aliases,
      claims,
      datatype: '', // Would need to be stored separately
      modified: flat.modified ?? undefined,
    } as Property;
  }

  return {
    type: 'item',
    id: flat.id,
    labels,
    descriptions,
    aliases,
    claims,
    sitelinks,
    modified: flat.modified ?? undefined,
  } as Item;
}

/**
 * Convert a flat property record to WikidataEntity (Property)
 */
export function flatPropertyToWikidata(flat: FlatProperty): Property {
  const labels = safeJsonParse(flat.labels, {});
  const descriptions = safeJsonParse(flat.descriptions, {});

  return {
    type: 'property',
    id: flat.id,
    labels,
    descriptions,
    aliases: {},
    claims: {},
    datatype: flat.datatype,
    modified: flat.modified ?? undefined,
  };
}

// =============================================================================
// Search and Index Reading
// =============================================================================

/**
 * Read search index records
 */
export async function readSearchIndex(
  env: Env,
  path: string,
  options: {
    query?: string;
    language?: string;
    limit?: number;
  } = {}
): Promise<SearchRecord[]> {
  const queryLower = options.query?.toLowerCase();

  return readParquetRows<SearchRecord>(env, path, {
    columns: ['id', 'label', 'labelNormalized', 'description', 'language', 'type', 'popularity'],
    filter: queryLower
      ? (row) => {
          const normalized = (row.labelNormalized as string)?.toLowerCase();
          return normalized?.startsWith(queryLower) || normalized?.includes(queryLower);
        }
      : undefined,
    limit: options.limit,
  });
}

/**
 * Read geo index records
 */
export async function readGeoIndex(
  env: Env,
  path: string,
  options: {
    bounds?: {
      minLat: number;
      maxLat: number;
      minLng: number;
      maxLng: number;
    };
    limit?: number;
  } = {}
): Promise<GeoRecord[]> {
  return readParquetRows<GeoRecord>(env, path, {
    columns: ['id', 'label', 'latitude', 'longitude', 'geohash', 'instanceOf'],
    filter: options.bounds
      ? (row) => {
          const lat = row.latitude as number;
          const lng = row.longitude as number;
          return (
            lat >= options.bounds!.minLat &&
            lat <= options.bounds!.maxLat &&
            lng >= options.bounds!.minLng &&
            lng <= options.bounds!.maxLng
          );
        }
      : undefined,
    limit: options.limit,
  });
}

/**
 * Read external ID index records
 */
export async function readExternalIdIndex(
  env: Env,
  path: string,
  propertyId: string,
  value: string
): Promise<ExternalIdRecord | null> {
  const rows = await readParquetRows<ExternalIdRecord>(env, path, {
    columns: ['entityId', 'propertyId', 'value'],
    filter: (row) => row.propertyId === propertyId && row.value === value,
    limit: 1,
  });

  return rows.length > 0 ? rows[0] : null;
}

// =============================================================================
// Utilities
// =============================================================================

/**
 * Safe JSON parse with fallback
 */
function safeJsonParse<T>(json: string | null | undefined, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

/**
 * Get row count from Parquet metadata
 */
export function getParquetRowCount(metadata: FileMetaData): number {
  return Number(metadata.num_rows ?? 0);
}

/**
 * Estimate memory usage for a Parquet file
 */
export function estimateParquetMemoryUsage(metadata: FileMetaData): number {
  // Rough estimate based on row count and average row size
  const rowCount = getParquetRowCount(metadata);
  const avgRowSize = 1024; // Estimate 1KB per row
  return rowCount * avgRowSize;
}
