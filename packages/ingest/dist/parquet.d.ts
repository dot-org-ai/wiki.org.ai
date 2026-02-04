/**
 * Parquet file generation utilities
 * Optimized for Cloudflare Workers with 25MB file size limit
 */
import type { WikidataEntity } from '@wiki.org.ai/types';
import type { FlatEntity, FlatProperty } from './types.js';
/**
 * Parquet schema for items (for documentation)
 * Actual schema depends on the Parquet library used
 */
export declare const ITEM_PARQUET_SCHEMA: {
    readonly id: "STRING";
    readonly label: "STRING";
    readonly description: "STRING";
    readonly types: "STRING";
    readonly labels: "STRING";
    readonly descriptions: "STRING";
    readonly aliases: "STRING";
    readonly sitelinks: "STRING";
    readonly claims: "STRING";
    readonly modified: "STRING";
};
/**
 * Parquet schema for properties
 */
export declare const PROPERTY_PARQUET_SCHEMA: {
    readonly id: "STRING";
    readonly label: "STRING";
    readonly description: "STRING";
    readonly datatype: "STRING";
    readonly labels: "STRING";
    readonly descriptions: "STRING";
    readonly modified: "STRING";
};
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
 * Flatten a Wikidata entity for Parquet storage (legacy interface)
 */
export declare function flattenEntity(entity: WikidataEntity): FlattenedEntity;
/**
 * Convert flattened entities to NDJSON format
 */
export declare function toNDJSON(entities: FlattenedEntity[] | FlatEntity[] | FlatProperty[]): string;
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
export declare function writeParquet(entities: WikidataEntity[], options: ParquetWriterOptions): Promise<ParquetWriteResult>;
/**
 * Write flat entities to NDJSON (ready for Parquet conversion)
 */
export declare function writeFlatEntities(entities: FlatEntity[] | FlatProperty[], outputPath: string): Promise<ParquetWriteResult>;
/**
 * Split entities into chunks that fit within size limit
 */
export declare function chunkBySize<T>(entities: T[], estimateSizeFn: (entity: T) => number, maxSizeBytes: number): Generator<T[]>;
/**
 * Estimate size of a flat entity in bytes
 */
export declare function estimateFlatEntitySize(entity: FlatEntity): number;
/**
 * Write entities to multiple Parquet files with size limit
 */
export declare function writeParquetChunked(entities: FlatEntity[], baseOutputPath: string, maxSizeBytes?: number): Promise<ParquetWriteResult[]>;
/**
 * Generate DuckDB SQL for converting NDJSON to Parquet
 */
export declare function generateDuckDBConversionSQL(inputPath: string, outputPath: string, schema: 'item' | 'property'): string;
/**
 * Generate conversion script for all NDJSON files in a directory
 */
export declare function generateConversionScript(inputDir: string, outputDir: string): Promise<string>;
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
export declare function calculateGeohash(lat: number, lon: number, precision?: number): string;
/**
 * Extract geo entities from Wikidata entities
 */
export declare function extractGeoEntities(entities: WikidataEntity[]): GeoEntity[];
/**
 * Get statistics for generated files
 */
export declare function getFileStats(outputDir: string): Promise<{
    totalFiles: number;
    totalBytes: number;
    filesByPartition: Record<string, {
        count: number;
        bytes: number;
    }>;
}>;
//# sourceMappingURL=parquet.d.ts.map