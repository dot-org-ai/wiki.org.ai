/**
 * Parquet file generation utilities
 * Optimized for Cloudflare Workers with 25MB file size limit
 */

import { mkdir, writeFile, readFile, readdir, stat, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import type {
  WikidataEntity,
  Item,
  Property,
  Claims,
  DataValue,
  GlobeCoordinateValue,
} from '@wiki.org.ai/types';
import {
  isItem,
  isProperty,
  getLabel,
  getDescription,
  CommonProperties,
} from '@wiki.org.ai/types';
import type { FlatEntity, FlatProperty, PartitionName } from './types.js';

// =============================================================================
// Parquet Schema Definitions
// =============================================================================

/**
 * Parquet schema for items (for documentation)
 * Actual schema depends on the Parquet library used
 */
export const ITEM_PARQUET_SCHEMA = {
  id: 'STRING',          // Q-number
  label: 'STRING',       // English label (nullable)
  description: 'STRING', // English description (nullable)
  types: 'STRING',       // JSON array of P31 type IDs
  labels: 'STRING',      // JSON object of all labels
  descriptions: 'STRING', // JSON object of all descriptions
  aliases: 'STRING',     // JSON object of all aliases
  sitelinks: 'STRING',   // JSON object of sitelinks
  claims: 'STRING',      // Compact JSON of claims
  modified: 'STRING',    // ISO timestamp (nullable)
} as const;

/**
 * Parquet schema for properties
 */
export const PROPERTY_PARQUET_SCHEMA = {
  id: 'STRING',          // P-number
  label: 'STRING',       // English label
  description: 'STRING', // English description
  datatype: 'STRING',    // Property data type
  labels: 'STRING',      // JSON object of all labels
  descriptions: 'STRING', // JSON object of all descriptions
  modified: 'STRING',    // ISO timestamp
} as const;

// =============================================================================
// Flattening Functions (legacy interface)
// =============================================================================

/**
 * Flattened entity record for Parquet storage (legacy interface)
 */
export interface FlattenedEntity {
  id: string;
  type: 'item' | 'property' | 'lexeme';
  label_en: string | null;
  label_de: string | null;
  label_fr: string | null;
  label_es: string | null;
  label_ja: string | null;
  label_zh: string | null;
  description_en: string | null;
  aliases_en: string | null;
  instance_of: string | null;
  subclass_of: string | null;
  part_of: string | null;
  country: string | null;
  coordinate_lat: number | null;
  coordinate_lon: number | null;
  image: string | null;
  website: string | null;
  wikipedia_en: string | null;
  claims_json: string;
  modified: string | null;
}

/**
 * Extract entity IDs from a claim property
 */
function extractEntityIds(claims: Claims, property: string): string | null {
  const statements = claims[property];
  if (!statements || statements.length === 0) return null;

  const ids = statements
    .map((s: any) => s.mainsnak.datavalue)
    .filter((dv: any): dv is DataValue => dv !== undefined)
    .filter((dv: any) => dv.type === 'wikibase-entityid')
    .map((dv: any) => dv.value.id);

  return ids.length > 0 ? ids.join(',') : null;
}

/**
 * Extract coordinate from claims
 */
function extractCoordinate(claims: Claims): { lat: number; lon: number } | null {
  const coords = claims[CommonProperties.coordinate];
  if (!coords || coords.length === 0) return null;

  const datavalue = coords[0].mainsnak.datavalue;
  if (!datavalue || datavalue.type !== 'globecoordinate') return null;

  const value = datavalue.value as GlobeCoordinateValue['value'];
  return { lat: value.latitude, lon: value.longitude };
}

/**
 * Extract string value from claims
 */
function extractStringValue(claims: Claims, property: string): string | null {
  const statements = claims[property];
  if (!statements || statements.length === 0) return null;

  const datavalue = statements[0].mainsnak.datavalue;
  if (!datavalue) return null;

  if (datavalue.type === 'string') {
    return datavalue.value;
  }

  return null;
}

/**
 * Flatten a Wikidata entity for Parquet storage (legacy interface)
 */
export function flattenEntity(entity: WikidataEntity): FlattenedEntity {
  const coord = extractCoordinate(entity.claims);

  const flattened: FlattenedEntity = {
    id: entity.id,
    type: entity.type,
    label_en: getLabel(entity, 'en'),
    label_de: getLabel(entity, 'de'),
    label_fr: getLabel(entity, 'fr'),
    label_es: getLabel(entity, 'es'),
    label_ja: getLabel(entity, 'ja'),
    label_zh: getLabel(entity, 'zh'),
    description_en: getDescription(entity, 'en'),
    aliases_en: entity.aliases['en']
      ? JSON.stringify(entity.aliases['en'].map((a: any) => a.value))
      : null,
    instance_of: extractEntityIds(entity.claims, CommonProperties.instanceOf),
    subclass_of: extractEntityIds(entity.claims, CommonProperties.subclassOf),
    part_of: extractEntityIds(entity.claims, CommonProperties.partOf),
    country: extractEntityIds(entity.claims, CommonProperties.country),
    coordinate_lat: coord?.lat ?? null,
    coordinate_lon: coord?.lon ?? null,
    image: extractStringValue(entity.claims, CommonProperties.image),
    website: extractStringValue(entity.claims, CommonProperties.website),
    wikipedia_en: isItem(entity) ? entity.sitelinks['enwiki']?.title ?? null : null,
    claims_json: JSON.stringify(entity.claims),
    modified: entity.modified ?? null,
  };

  return flattened;
}

/**
 * Convert flattened entities to NDJSON format
 */
export function toNDJSON(entities: FlattenedEntity[] | FlatEntity[] | FlatProperty[]): string {
  return entities.map((e) => JSON.stringify(e)).join('\n');
}

// =============================================================================
// Parquet Writer (placeholder - needs actual Parquet library)
// =============================================================================

/**
 * Parquet writer options
 */
export interface ParquetWriterOptions {
  /** Output file path */
  outputPath: string;
  /** Row group size */
  rowGroupSize?: number;
  /** Compression codec */
  compression?: 'snappy' | 'gzip' | 'zstd' | 'none';
  /** Maximum file size in bytes */
  maxSizeBytes?: number;
}

/**
 * Parquet write result
 */
export interface ParquetWriteResult {
  /** Number of rows written */
  rowCount: number;
  /** Output file path */
  filePath: string;
  /** File size in bytes */
  sizeBytes: number;
}

/**
 * Write entities to a Parquet file
 * Note: This writes NDJSON as a placeholder - Parquet conversion should be done
 * with a dedicated tool like DuckDB or parquet-wasm
 */
export async function writeParquet(
  entities: WikidataEntity[],
  options: ParquetWriterOptions
): Promise<ParquetWriteResult> {
  const { outputPath, rowGroupSize = 10000, compression = 'snappy' } = options;

  // Flatten all entities
  const flattened = entities.map(flattenEntity);

  // Write as NDJSON (Parquet library integration TBD)
  const ndjsonPath = outputPath.replace('.parquet', '.ndjson');
  await mkdir(dirname(ndjsonPath), { recursive: true });
  const content = toNDJSON(flattened);
  await writeFile(ndjsonPath, content);

  return {
    rowCount: flattened.length,
    filePath: ndjsonPath,
    sizeBytes: Buffer.byteLength(content),
  };
}

/**
 * Write flat entities to NDJSON (ready for Parquet conversion)
 */
export async function writeFlatEntities(
  entities: FlatEntity[] | FlatProperty[],
  outputPath: string
): Promise<ParquetWriteResult> {
  await mkdir(dirname(outputPath), { recursive: true });
  const content = toNDJSON(entities);
  await writeFile(outputPath, content);

  return {
    rowCount: entities.length,
    filePath: outputPath,
    sizeBytes: Buffer.byteLength(content),
  };
}

// =============================================================================
// Size-Limited Parquet Writing
// =============================================================================

/**
 * Split entities into chunks that fit within size limit
 */
export function* chunkBySize<T>(
  entities: T[],
  estimateSizeFn: (entity: T) => number,
  maxSizeBytes: number
): Generator<T[]> {
  let chunk: T[] = [];
  let chunkSize = 0;

  for (const entity of entities) {
    const entitySize = estimateSizeFn(entity);

    if (chunkSize + entitySize > maxSizeBytes && chunk.length > 0) {
      yield chunk;
      chunk = [];
      chunkSize = 0;
    }

    chunk.push(entity);
    chunkSize += entitySize;
  }

  if (chunk.length > 0) {
    yield chunk;
  }
}

/**
 * Estimate size of a flat entity in bytes
 */
export function estimateFlatEntitySize(entity: FlatEntity): number {
  let size = 0;
  for (const value of Object.values(entity)) {
    if (typeof value === 'string') {
      size += value.length;
    } else if (value !== null) {
      size += 8;
    }
  }
  // Add overhead for Parquet encoding (~20%)
  return Math.ceil(size * 1.2);
}

/**
 * Write entities to multiple Parquet files with size limit
 */
export async function writeParquetChunked(
  entities: FlatEntity[],
  baseOutputPath: string,
  maxSizeBytes: number = 25 * 1024 * 1024
): Promise<ParquetWriteResult[]> {
  const results: ParquetWriteResult[] = [];
  let chunkIndex = 0;

  for (const chunk of chunkBySize(entities, estimateFlatEntitySize, maxSizeBytes)) {
    const outputPath = baseOutputPath.replace(
      '.parquet',
      `_${chunkIndex.toString().padStart(4, '0')}.ndjson`
    );
    const result = await writeFlatEntities(chunk, outputPath);
    results.push(result);
    chunkIndex++;
  }

  return results;
}

// =============================================================================
// NDJSON to Parquet Conversion (via external tool)
// =============================================================================

/**
 * Generate DuckDB SQL for converting NDJSON to Parquet
 */
export function generateDuckDBConversionSQL(
  inputPath: string,
  outputPath: string,
  schema: 'item' | 'property'
): string {
  const columns =
    schema === 'item'
      ? Object.keys(ITEM_PARQUET_SCHEMA).join(', ')
      : Object.keys(PROPERTY_PARQUET_SCHEMA).join(', ');

  return `
COPY (
  SELECT ${columns}
  FROM read_json_auto('${inputPath}')
)
TO '${outputPath}'
(FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 100000);
`.trim();
}

/**
 * Generate conversion script for all NDJSON files in a directory
 */
export async function generateConversionScript(
  inputDir: string,
  outputDir: string
): Promise<string> {
  const statements: string[] = [];
  statements.push('-- DuckDB script to convert NDJSON to Parquet');
  statements.push('-- Run with: duckdb < convert.sql');
  statements.push('');

  // Find all NDJSON files
  const files = await findNDJSONFiles(inputDir);

  for (const file of files) {
    const outputPath = file.replace(inputDir, outputDir).replace('.ndjson', '.parquet');
    const schema = file.includes('properties') ? 'property' : 'item';
    statements.push(generateDuckDBConversionSQL(file, outputPath, schema));
    statements.push('');
  }

  return statements.join('\n');
}

/**
 * Find all NDJSON files in a directory recursively
 */
async function findNDJSONFiles(dir: string): Promise<string[]> {
  const files: string[] = [];

  if (!existsSync(dir)) {
    return files;
  }

  const entries = await readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findNDJSONFiles(fullPath)));
    } else if (entry.name.endsWith('.ndjson')) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

// =============================================================================
// Geo Entity Support
// =============================================================================

/**
 * Geo-specific flattened record
 */
export interface GeoEntity {
  id: string;
  label_en: string | null;
  instance_of: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  geohash: string;
}

/**
 * Calculate geohash for a coordinate
 */
export function calculateGeohash(lat: number, lon: number, precision = 6): string {
  const base32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  let minLat = -90,
    maxLat = 90;
  let minLon = -180,
    maxLon = 180;
  let hash = '';
  let bit = 0;
  let ch = 0;
  let isLon = true;

  while (hash.length < precision) {
    if (isLon) {
      const mid = (minLon + maxLon) / 2;
      if (lon >= mid) {
        ch |= 1 << (4 - bit);
        minLon = mid;
      } else {
        maxLon = mid;
      }
    } else {
      const mid = (minLat + maxLat) / 2;
      if (lat >= mid) {
        ch |= 1 << (4 - bit);
        minLat = mid;
      } else {
        maxLat = mid;
      }
    }

    isLon = !isLon;
    bit++;

    if (bit === 5) {
      hash += base32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

/**
 * Extract geo entities from Wikidata entities
 */
export function extractGeoEntities(entities: WikidataEntity[]): GeoEntity[] {
  const geoEntities: GeoEntity[] = [];

  for (const entity of entities) {
    const coord = extractCoordinate(entity.claims);
    if (!coord) continue;

    geoEntities.push({
      id: entity.id,
      label_en: getLabel(entity, 'en'),
      instance_of: extractEntityIds(entity.claims, CommonProperties.instanceOf),
      country: extractEntityIds(entity.claims, CommonProperties.country),
      latitude: coord.lat,
      longitude: coord.lon,
      geohash: calculateGeohash(coord.lat, coord.lon),
    });
  }

  return geoEntities;
}

// =============================================================================
// File Statistics
// =============================================================================

/**
 * Get statistics for generated files
 */
export async function getFileStats(
  outputDir: string
): Promise<{
  totalFiles: number;
  totalBytes: number;
  filesByPartition: Record<string, { count: number; bytes: number }>;
}> {
  const stats = {
    totalFiles: 0,
    totalBytes: 0,
    filesByPartition: {} as Record<string, { count: number; bytes: number }>,
  };

  const files = await findNDJSONFiles(outputDir);

  for (const file of files) {
    const fileStat = await stat(file);
    stats.totalFiles++;
    stats.totalBytes += fileStat.size;

    // Extract partition name from path
    const relativePath = file.replace(outputDir, '').replace(/^\//, '');
    const partition = relativePath.split('/')[0];

    if (!stats.filesByPartition[partition]) {
      stats.filesByPartition[partition] = { count: 0, bytes: 0 };
    }
    stats.filesByPartition[partition].count++;
    stats.filesByPartition[partition].bytes += fileStat.size;
  }

  return stats;
}
