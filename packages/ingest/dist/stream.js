/**
 * Streaming JSON parser for Wikidata dumps
 * Memory-efficient processing with backpressure support
 */
import { createReadStream, statSync } from 'node:fs';
import { createGunzip, createBrotliDecompress } from 'node:zlib';
import { Transform } from 'node:stream';
/**
 * Streaming JSON line parser transform
 * Handles the Wikidata JSON array format efficiently
 */
class JsonLineParser extends Transform {
    buffer = '';
    lineNumber = 0;
    entityCount = 0;
    maxItems;
    offset;
    entityFilter;
    onError;
    constructor(options = {}) {
        super({ objectMode: true, highWaterMark: 1000 }); // Limit queued objects
        this.maxItems = options.maxItems ?? null;
        this.offset = options.offset ?? 0;
        this.entityFilter = options.filter;
        this.onError = options.onError;
    }
    _transform(chunk, _encoding, callback) {
        this.buffer += chunk.toString('utf8');
        // Process complete lines
        let newlineIndex;
        while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
            const line = this.buffer.slice(0, newlineIndex).trim();
            this.buffer = this.buffer.slice(newlineIndex + 1);
            this.lineNumber++;
            // Skip array brackets and empty lines
            if (line === '[' || line === ']' || line === '') {
                continue;
            }
            // Check max items limit
            if (this.maxItems !== null && this.entityCount >= this.maxItems + this.offset) {
                // Signal end of stream
                callback();
                this.push(null);
                return;
            }
            // Skip if before offset
            if (this.entityCount < this.offset) {
                this.entityCount++;
                continue;
            }
            // Remove trailing comma if present
            const json = line.endsWith(',') ? line.slice(0, -1) : line;
            try {
                const entity = JSON.parse(json);
                // Apply filter
                if (this.entityFilter && !this.entityFilter(entity)) {
                    this.entityCount++;
                    continue;
                }
                this.entityCount++;
                this.push(entity);
            }
            catch (error) {
                // Log parse error but continue processing
                this.onError?.(error, json, this.lineNumber);
            }
        }
        callback();
    }
    _flush(callback) {
        // Process any remaining buffer content
        const line = this.buffer.trim();
        if (line && line !== '[' && line !== ']') {
            const json = line.endsWith(',') ? line.slice(0, -1) : line;
            try {
                const entity = JSON.parse(json);
                if (!this.entityFilter || this.entityFilter(entity)) {
                    this.push(entity);
                }
            }
            catch {
                // Ignore final parse errors
            }
        }
        callback();
    }
    getEntityCount() {
        return this.entityCount;
    }
}
/**
 * Stream entities from a Wikidata dump file
 * Yields entities one at a time for memory-efficient processing
 */
export async function* streamEntities(options) {
    const { filePath, offset = 0, limit, filter, onProgress, progressInterval = 10000, onError, highWaterMark = 64 * 1024 * 1024, } = options;
    const startTime = Date.now();
    let processed = 0;
    let matched = 0;
    let errors = 0;
    let bytesRead = 0;
    // Get file size for progress tracking
    let totalBytes = null;
    try {
        const stats = statSync(filePath);
        totalBytes = stats.size;
    }
    catch {
        // File size not available
    }
    // Create read stream with large buffer
    const readStream = createReadStream(filePath, {
        highWaterMark,
    });
    // Track bytes read
    readStream.on('data', (chunk) => {
        bytesRead += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
    });
    // Get decompression stream based on extension
    let decompressor = null;
    if (filePath.endsWith('.gz')) {
        decompressor = createGunzip();
    }
    else if (filePath.endsWith('.br')) {
        decompressor = createBrotliDecompress();
    }
    // Create JSON parser
    const parser = new JsonLineParser({
        maxItems: limit,
        offset,
        filter,
        onError: (error, line, lineNumber) => {
            errors++;
            onError?.(error, line, lineNumber);
        },
    });
    // Pipe through decompressor if needed
    if (decompressor) {
        readStream.pipe(decompressor).pipe(parser);
    }
    else {
        readStream.pipe(parser);
    }
    // Async iterator over parsed entities
    let currentId = null;
    for await (const entity of parser) {
        processed++;
        matched++;
        currentId = entity.id;
        // Report progress
        if (onProgress && processed % progressInterval === 0) {
            const duration = Date.now() - startTime;
            const rate = processed / (duration / 1000);
            onProgress({
                processed,
                matched,
                errors,
                bytesRead,
                totalBytes,
                percentComplete: totalBytes ? (bytesRead / totalBytes) * 100 : null,
                currentId,
                rate,
                duration,
            });
        }
        yield entity;
    }
    const duration = Date.now() - startTime;
    return {
        processed,
        matched,
        errors,
        duration,
        bytesRead,
    };
}
/**
 * Process entities with backpressure-aware batching
 */
export async function processWithBackpressure(options, batchSize, processor, onBatch) {
    const results = [];
    let batch = [];
    let batchNumber = 0;
    let finalStats;
    const generator = streamEntities(options);
    while (true) {
        const { value, done } = await generator.next();
        if (done) {
            finalStats = value;
            break;
        }
        batch.push(value);
        if (batch.length >= batchSize) {
            // Process batch - this provides natural backpressure
            // since we wait for processing before continuing
            const result = await processor(batch);
            results.push(result);
            batchNumber++;
            onBatch?.(result, batchNumber);
            batch = [];
            // Allow GC to collect batch
            if (global.gc) {
                global.gc();
            }
        }
    }
    // Process remaining entities
    if (batch.length > 0) {
        const result = await processor(batch);
        results.push(result);
        batchNumber++;
        onBatch?.(result, batchNumber);
    }
    return {
        results,
        stats: finalStats ?? {
            processed: 0,
            matched: 0,
            errors: 0,
            duration: 0,
            bytesRead: 0,
        },
    };
}
/**
 * Count entities by type (fast scan)
 */
export async function countEntitiesByType(filePath, onProgress) {
    const counts = { items: 0, properties: 0, lexemes: 0 };
    let total = 0;
    const generator = streamEntities({
        filePath,
        onProgress: (progress) => {
            if (progress.processed % 100000 === 0) {
                onProgress?.(progress.processed);
            }
        },
    });
    for await (const entity of generator) {
        total++;
        if (entity.type === 'item')
            counts.items++;
        else if (entity.type === 'property')
            counts.properties++;
        else if (entity.type === 'lexeme')
            counts.lexemes++;
    }
    return counts;
}
/**
 * Create a filter for specific entity types
 */
export function createTypeFilter(types) {
    const typeSet = new Set(types);
    return (entity) => typeSet.has(entity.type);
}
/**
 * Create a filter for entities with specific P31 (instance of) values
 */
export function createInstanceOfFilter(typeIds) {
    const typeSet = new Set(typeIds);
    return (entity) => {
        if (entity.type !== 'item')
            return false;
        const p31Claims = entity.claims['P31'];
        if (!p31Claims)
            return false;
        return p31Claims.some((claim) => {
            const datavalue = claim.mainsnak.datavalue;
            if (!datavalue || datavalue.type !== 'wikibase-entityid')
                return false;
            return typeSet.has(datavalue.value.id);
        });
    };
}
/**
 * Create a filter for entities with coordinates
 */
export function createGeoFilter() {
    return (entity) => {
        if (entity.type !== 'item')
            return false;
        const coords = entity.claims['P625'];
        return coords !== undefined && coords.length > 0;
    };
}
/**
 * Create a filter that combines multiple filters with AND logic
 */
export function combineFilters(...filters) {
    return (entity) => filters.every((f) => f(entity));
}
//# sourceMappingURL=stream.js.map