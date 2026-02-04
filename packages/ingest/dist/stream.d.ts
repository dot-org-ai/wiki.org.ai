/**
 * Streaming JSON parser for Wikidata dumps
 * Memory-efficient processing with backpressure support
 */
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
 * Stream entities from a Wikidata dump file
 * Yields entities one at a time for memory-efficient processing
 */
export declare function streamEntities(options: StreamOptions): AsyncGenerator<WikidataEntity, StreamResult, undefined>;
/**
 * Process entities with backpressure-aware batching
 */
export declare function processWithBackpressure<T>(options: StreamOptions, batchSize: number, processor: (batch: WikidataEntity[]) => Promise<T>, onBatch?: (result: T, batchNumber: number) => void): Promise<{
    results: T[];
    stats: StreamResult;
}>;
/**
 * Count entities by type (fast scan)
 */
export declare function countEntitiesByType(filePath: string, onProgress?: (count: number) => void): Promise<{
    items: number;
    properties: number;
    lexemes: number;
}>;
/**
 * Create a filter for specific entity types
 */
export declare function createTypeFilter(types: Array<'item' | 'property' | 'lexeme'>): (entity: WikidataEntity) => boolean;
/**
 * Create a filter for entities with specific P31 (instance of) values
 */
export declare function createInstanceOfFilter(typeIds: string[]): (entity: WikidataEntity) => boolean;
/**
 * Create a filter for entities with coordinates
 */
export declare function createGeoFilter(): (entity: WikidataEntity) => boolean;
/**
 * Create a filter that combines multiple filters with AND logic
 */
export declare function combineFilters(...filters: Array<(entity: WikidataEntity) => boolean>): (entity: WikidataEntity) => boolean;
//# sourceMappingURL=stream.d.ts.map