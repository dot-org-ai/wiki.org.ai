#!/usr/bin/env npx tsx
/**
 * Stream Wikidata N-Triples to R2 as Parquet
 *
 * Streams from dumps.wikimedia.org N-Triples dump, parses RDF triples,
 * transforms into parquedb graph structure, and uploads Parquet files to R2.
 *
 * NO local downloads - pure streaming pipeline.
 *
 * Source: https://dumps.wikimedia.org/wikidatawiki/entities/latest-truthy.nt.bz2
 * Format: N-Triples (subject predicate object .)
 */

import { execSync, spawn } from 'node:child_process';
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { createBrotliDecompress, createGunzip } from 'node:zlib';

// =============================================================================
// Configuration
// =============================================================================

// Use truthy dump - smaller and contains only best-rank statements
const WIKIDATA_NT_URL = 'https://dumps.wikimedia.org/wikidatawiki/entities/latest-truthy.nt.bz2';
const R2_BUCKET = 'cdn';
const R2_PREFIX = 'wiki';
const BATCH_SIZE = 50000; // Entities per Parquet file
const MAX_FILE_SIZE_MB = 20; // Stay under 25MB R2 limit
const TEMP_DIR = '/tmp/wiki-triples-stream';

// Key RDF predicates we care about
const PREDICATES = {
  // Labels and descriptions
  label: 'http://www.w3.org/2000/01/rdf-schema#label',
  description: 'http://schema.org/description',
  altLabel: 'http://www.w3.org/2004/02/skos/core#altLabel',

  // Classification
  instanceOf: 'http://www.wikidata.org/prop/direct/P31',
  subclassOf: 'http://www.wikidata.org/prop/direct/P279',

  // Geography
  country: 'http://www.wikidata.org/prop/direct/P17',
  locatedIn: 'http://www.wikidata.org/prop/direct/P131',
  coordinate: 'http://www.wikidata.org/prop/direct/P625',

  // Hierarchy
  partOf: 'http://www.wikidata.org/prop/direct/P361',
  hasParts: 'http://www.wikidata.org/prop/direct/P527',

  // Identity
  type: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type',
};

// =============================================================================
// Types
// =============================================================================

interface Triple {
  subject: string;
  predicate: string;
  object: string;
  objectType: 'uri' | 'literal' | 'blank';
  language?: string;
  datatype?: string;
}

interface Entity {
  $id: string;
  $type: string;
  qid: string;
  labels: Record<string, string>;
  descriptions: Record<string, string>;
  aliases: Record<string, string[]>;
  instanceOf: string[];
  subclassOf: string[];
  country?: string;
  locatedIn?: string;
  partOf?: string;
  hasParts: string[];
  relationships: Record<string, string[]>;
}

interface Stats {
  triplesProcessed: number;
  entitiesProcessed: number;
  batchesUploaded: number;
  bytesProcessed: number;
  startTime: number;
  byPredicate: Record<string, number>;
}

// =============================================================================
// N-Triples Parser
// =============================================================================

class NTriplesParser extends Transform {
  private buffer = '';
  private tripleCount = 0;

  constructor() {
    super({ objectMode: true, highWaterMark: 10000 });
  }

  _transform(chunk: Buffer, _encoding: string, callback: (error?: Error | null) => void): void {
    this.buffer += chunk.toString('utf8');

    let newlineIndex: number;
    while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, newlineIndex).trim();
      this.buffer = this.buffer.slice(newlineIndex + 1);

      if (!line || line.startsWith('#')) continue;

      const triple = this.parseLine(line);
      if (triple) {
        this.tripleCount++;
        this.push(triple);
      }
    }

    callback();
  }

  _flush(callback: (error?: Error | null) => void): void {
    const line = this.buffer.trim();
    if (line && !line.startsWith('#')) {
      const triple = this.parseLine(line);
      if (triple) {
        this.push(triple);
      }
    }
    callback();
  }

  private parseLine(line: string): Triple | null {
    // N-Triples format: <subject> <predicate> <object> .
    // or: <subject> <predicate> "literal"@lang .
    // or: <subject> <predicate> "literal"^^<datatype> .

    const match = line.match(/^<([^>]+)>\s+<([^>]+)>\s+(.+)\s+\.$/);
    if (!match) return null;

    const [, subject, predicate, objectPart] = match;

    // Parse object
    let object: string;
    let objectType: 'uri' | 'literal' | 'blank' = 'uri';
    let language: string | undefined;
    let datatype: string | undefined;

    if (objectPart.startsWith('<') && objectPart.endsWith('>')) {
      // URI
      object = objectPart.slice(1, -1);
      objectType = 'uri';
    } else if (objectPart.startsWith('"')) {
      // Literal
      objectType = 'literal';

      // Check for language tag
      const langMatch = objectPart.match(/^"(.+)"@(\w+)$/);
      if (langMatch) {
        object = this.unescapeLiteral(langMatch[1]);
        language = langMatch[2];
      } else {
        // Check for datatype
        const dtMatch = objectPart.match(/^"(.+)"\^\^<([^>]+)>$/);
        if (dtMatch) {
          object = this.unescapeLiteral(dtMatch[1]);
          datatype = dtMatch[2];
        } else {
          // Plain literal
          const plainMatch = objectPart.match(/^"(.+)"$/);
          object = plainMatch ? this.unescapeLiteral(plainMatch[1]) : objectPart;
        }
      }
    } else if (objectPart.startsWith('_:')) {
      // Blank node
      object = objectPart;
      objectType = 'blank';
    } else {
      return null;
    }

    return { subject, predicate, object, objectType, language, datatype };
  }

  private unescapeLiteral(str: string): string {
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }

  getCount(): number {
    return this.tripleCount;
  }
}

// =============================================================================
// Entity Aggregator (collects triples into entities)
// =============================================================================

class EntityAggregator {
  private entities = new Map<string, Entity>();
  private currentSubject: string | null = null;
  private pendingEntities: Entity[] = [];

  addTriple(triple: Triple): Entity | null {
    const qid = this.extractQID(triple.subject);
    if (!qid) return null;

    // Check if we've moved to a new entity (triples are usually sorted by subject)
    if (this.currentSubject && this.currentSubject !== triple.subject) {
      const completed = this.entities.get(this.currentSubject);
      if (completed) {
        this.entities.delete(this.currentSubject);
        this.currentSubject = triple.subject;
        this.addTripleToEntity(triple);
        return completed;
      }
    }

    this.currentSubject = triple.subject;
    this.addTripleToEntity(triple);
    return null;
  }

  flush(): Entity[] {
    return Array.from(this.entities.values());
  }

  private addTripleToEntity(triple: Triple): void {
    const qid = this.extractQID(triple.subject);
    if (!qid) return;

    let entity = this.entities.get(triple.subject);
    if (!entity) {
      entity = {
        $id: `wikidata:${qid}`,
        $type: 'WikidataEntity',
        qid,
        labels: {},
        descriptions: {},
        aliases: {},
        instanceOf: [],
        subclassOf: [],
        hasParts: [],
        relationships: {},
      };
      this.entities.set(triple.subject, entity);
    }

    // Process based on predicate
    switch (triple.predicate) {
      case PREDICATES.label:
        if (triple.language) {
          entity.labels[triple.language] = triple.object;
        }
        break;

      case PREDICATES.description:
        if (triple.language) {
          entity.descriptions[triple.language] = triple.object;
        }
        break;

      case PREDICATES.altLabel:
        if (triple.language) {
          if (!entity.aliases[triple.language]) {
            entity.aliases[triple.language] = [];
          }
          entity.aliases[triple.language].push(triple.object);
        }
        break;

      case PREDICATES.instanceOf:
        const typeQid = this.extractQID(triple.object);
        if (typeQid) entity.instanceOf.push(typeQid);
        break;

      case PREDICATES.subclassOf:
        const parentQid = this.extractQID(triple.object);
        if (parentQid) entity.subclassOf.push(parentQid);
        break;

      case PREDICATES.country:
        entity.country = this.extractQID(triple.object) ?? undefined;
        break;

      case PREDICATES.locatedIn:
        entity.locatedIn = this.extractQID(triple.object) ?? undefined;
        break;

      case PREDICATES.partOf:
        entity.partOf = this.extractQID(triple.object) ?? undefined;
        break;

      case PREDICATES.hasParts:
        const partQid = this.extractQID(triple.object);
        if (partQid) entity.hasParts.push(partQid);
        break;

      default:
        // Store other direct properties as relationships
        if (triple.predicate.startsWith('http://www.wikidata.org/prop/direct/P')) {
          const propId = triple.predicate.replace('http://www.wikidata.org/prop/direct/', '');
          const targetQid = this.extractQID(triple.object);
          if (targetQid) {
            if (!entity.relationships[propId]) {
              entity.relationships[propId] = [];
            }
            entity.relationships[propId].push(targetQid);
          }
        }
        break;
    }
  }

  private extractQID(uri: string): string | null {
    const match = uri.match(/http:\/\/www\.wikidata\.org\/entity\/(Q\d+)/);
    return match ? match[1] : null;
  }
}

// =============================================================================
// Parquet Writer (using hyparquet-writer format)
// =============================================================================

async function writeParquetBuffer(entities: Entity[]): Promise<Uint8Array> {
  // Use hyparquet-writer for Parquet output
  const { parquetWriteBuffer } = await import('hyparquet-writer');

  // Build column data
  const columnData = [
    { name: '$id', data: entities.map(e => e.$id) },
    { name: '$type', data: entities.map(e => e.$type) },
    { name: 'qid', data: entities.map(e => e.qid) },
    { name: 'label_en', data: entities.map(e => e.labels['en'] ?? null) },
    { name: 'label_de', data: entities.map(e => e.labels['de'] ?? null) },
    { name: 'label_fr', data: entities.map(e => e.labels['fr'] ?? null) },
    { name: 'label_es', data: entities.map(e => e.labels['es'] ?? null) },
    { name: 'label_zh', data: entities.map(e => e.labels['zh'] ?? null) },
    { name: 'description_en', data: entities.map(e => e.descriptions['en'] ?? null) },
    { name: 'instance_of', data: entities.map(e => e.instanceOf.length > 0 ? JSON.stringify(e.instanceOf) : null) },
    { name: 'subclass_of', data: entities.map(e => e.subclassOf.length > 0 ? JSON.stringify(e.subclassOf) : null) },
    { name: 'country', data: entities.map(e => e.country ?? null) },
    { name: 'located_in', data: entities.map(e => e.locatedIn ?? null) },
    { name: 'part_of', data: entities.map(e => e.partOf ?? null) },
    { name: 'has_parts', data: entities.map(e => e.hasParts.length > 0 ? JSON.stringify(e.hasParts) : null) },
    { name: 'aliases_en', data: entities.map(e => e.aliases['en']?.length > 0 ? JSON.stringify(e.aliases['en']) : null) },
    { name: 'relationships', data: entities.map(e => Object.keys(e.relationships).length > 0 ? JSON.stringify(e.relationships) : null) },
  ];

  const result = parquetWriteBuffer({
    columnData,
    rowGroupSize: 10000,
  });

  return new Uint8Array(result);
}

// =============================================================================
// R2 Upload
// =============================================================================

function uploadToR2(localPath: string, r2Key: string): void {
  try {
    execSync(
      `npx wrangler r2 object put ${R2_BUCKET}/${r2Key} --file="${localPath}" --content-type="application/vnd.apache.parquet" --remote`,
      { stdio: 'pipe', timeout: 120000 }
    );
  } catch (error) {
    console.error(`Failed to upload ${r2Key}:`, (error as Error).message);
    throw error;
  }
}

// =============================================================================
// bzip2 Decompressor (using external tool since Node doesn't have native bz2)
// =============================================================================

function createBzip2Decompressor(): Transform {
  // Use bunzip2 command-line tool via spawn
  const bunzip2 = spawn('bunzip2', ['-c'], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const transform = new Transform({
    transform(chunk, encoding, callback) {
      bunzip2.stdin.write(chunk, callback);
    },
    flush(callback) {
      bunzip2.stdin.end();
      bunzip2.on('close', () => callback());
    },
  });

  bunzip2.stdout.on('data', (data: Buffer) => {
    transform.push(data);
  });

  bunzip2.stderr.on('data', (data: Buffer) => {
    console.error('bunzip2 stderr:', data.toString());
  });

  return transform;
}

// =============================================================================
// Main Pipeline
// =============================================================================

async function main() {
  console.log('='.repeat(70));
  console.log('Streaming Wikidata N-Triples to R2 (Triples -> Graph -> Parquet)');
  console.log('='.repeat(70));
  console.log(`Source: ${WIKIDATA_NT_URL}`);
  console.log(`Target: ${R2_BUCKET}/${R2_PREFIX}/`);
  console.log(`Batch Size: ${BATCH_SIZE.toLocaleString()} entities per file`);
  console.log('='.repeat(70));
  console.log('');

  // Create temp directory
  if (!existsSync(TEMP_DIR)) {
    mkdirSync(TEMP_DIR, { recursive: true });
  }

  const stats: Stats = {
    triplesProcessed: 0,
    entitiesProcessed: 0,
    batchesUploaded: 0,
    bytesProcessed: 0,
    startTime: Date.now(),
    byPredicate: {},
  };

  // Start streaming from Wikidata
  console.log('Starting stream from Wikidata N-Triples dump...');
  const response = await fetch(WIKIDATA_NT_URL, {
    headers: { 'User-Agent': 'wiki.org.ai/1.0 (streaming-triples-ingest)' },
  });

  if (!response.ok || !response.body) {
    throw new Error(`Failed to fetch dump: ${response.status} ${response.statusText}`);
  }

  const contentLength = response.headers.get('content-length');
  console.log(`Compressed size: ${contentLength ? (parseInt(contentLength) / 1024 / 1024 / 1024).toFixed(2) + ' GB' : 'unknown'}`);
  console.log('');

  // Convert web stream to Node stream
  const webStream = response.body;
  const nodeReadable = Readable.fromWeb(webStream as any);

  // Create decompressor and parser
  const decompressor = createBzip2Decompressor();
  const parser = new NTriplesParser();
  const aggregator = new EntityAggregator();

  // Set up pipeline
  nodeReadable.pipe(decompressor).pipe(parser);

  // Track decompressed bytes
  decompressor.on('data', (chunk: Buffer) => {
    stats.bytesProcessed += chunk.length;
  });

  // Batch buffer
  let batch: Entity[] = [];

  const processBatch = async () => {
    if (batch.length === 0) return;

    stats.batchesUploaded++;
    const batchNum = stats.batchesUploaded.toString().padStart(6, '0');
    const tempFile = join(TEMP_DIR, `batch-${batchNum}.parquet`);
    const r2Key = `${R2_PREFIX}/entities/batch-${batchNum}.parquet`;

    // Write Parquet
    const parquetBuffer = await writeParquetBuffer(batch);
    writeFileSync(tempFile, parquetBuffer);

    // Upload to R2
    console.log(`  Uploading batch ${stats.batchesUploaded}: ${batch.length} entities (${(parquetBuffer.length / 1024).toFixed(1)} KB) -> ${r2Key}`);
    uploadToR2(tempFile, r2Key);

    // Clean up
    unlinkSync(tempFile);

    batch = [];
  };

  // Progress reporting
  const reportProgress = () => {
    const elapsed = (Date.now() - stats.startTime) / 1000;
    const tripleRate = stats.triplesProcessed / elapsed;
    const entityRate = stats.entitiesProcessed / elapsed;
    console.log(
      `Progress: ${stats.triplesProcessed.toLocaleString()} triples | ` +
      `${stats.entitiesProcessed.toLocaleString()} entities | ` +
      `${Math.round(tripleRate).toLocaleString()}/s | ` +
      `Batches: ${stats.batchesUploaded}`
    );
  };

  // Process triples
  for await (const triple of parser) {
    stats.triplesProcessed++;

    // Track predicate distribution
    const shortPred = triple.predicate.split('/').pop() || triple.predicate;
    stats.byPredicate[shortPred] = (stats.byPredicate[shortPred] ?? 0) + 1;

    // Aggregate into entities
    const completedEntity = aggregator.addTriple(triple);
    if (completedEntity) {
      stats.entitiesProcessed++;
      batch.push(completedEntity);

      if (batch.length >= BATCH_SIZE) {
        await processBatch();
      }
    }

    // Progress every 1M triples
    if (stats.triplesProcessed % 1000000 === 0) {
      reportProgress();
    }
  }

  // Flush remaining entities from aggregator
  const remaining = aggregator.flush();
  for (const entity of remaining) {
    stats.entitiesProcessed++;
    batch.push(entity);
  }

  // Flush final batch
  await processBatch();

  // Upload manifest
  const manifest = {
    version: '1.0.0',
    format: 'parquet',
    source: 'wikidata-ntriples',
    sourceUrl: WIKIDATA_NT_URL,
    generatedAt: new Date().toISOString(),
    totalTriples: stats.triplesProcessed,
    totalEntities: stats.entitiesProcessed,
    totalBatches: stats.batchesUploaded,
    decompressedBytes: stats.bytesProcessed,
    topPredicates: Object.entries(stats.byPredicate)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .reduce((acc, [k, v]) => ({ ...acc, [k]: v }), {}),
  };

  const manifestFile = join(TEMP_DIR, 'manifest.json');
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  execSync(
    `npx wrangler r2 object put ${R2_BUCKET}/${R2_PREFIX}/manifest.json --file="${manifestFile}" --content-type="application/json" --remote`,
    { stdio: 'pipe' }
  );
  unlinkSync(manifestFile);

  // Final stats
  const duration = (Date.now() - stats.startTime) / 1000;

  console.log('');
  console.log('='.repeat(70));
  console.log('Streaming Complete');
  console.log('='.repeat(70));
  console.log(`Duration: ${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m ${Math.floor(duration % 60)}s`);
  console.log(`Triples: ${stats.triplesProcessed.toLocaleString()}`);
  console.log(`Entities: ${stats.entitiesProcessed.toLocaleString()}`);
  console.log(`Batches: ${stats.batchesUploaded}`);
  console.log(`Triple Rate: ${Math.round(stats.triplesProcessed / duration).toLocaleString()}/s`);
  console.log(`Entity Rate: ${Math.round(stats.entitiesProcessed / duration).toLocaleString()}/s`);
  console.log(`Decompressed: ${(stats.bytesProcessed / 1024 / 1024 / 1024).toFixed(2)} GB`);
  console.log('');
  console.log('Top Predicates:');
  for (const [pred, count] of Object.entries(stats.byPredicate).sort((a, b) => b[1] - a[1]).slice(0, 10)) {
    console.log(`  ${pred.padEnd(30)} ${count.toLocaleString()}`);
  }
  console.log('='.repeat(70));
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
