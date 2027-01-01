#!/usr/bin/env npx tsx
/**
 * Stream Wikidata dump directly to R2
 *
 * Streams from dumps.wikimedia.org, decompresses, parses JSON-L,
 * batches entities, and uploads directly to R2 via wrangler.
 *
 * NO local downloads - pure streaming pipeline.
 */

import { execSync } from 'node:child_process';
import { createGunzip } from 'node:zlib';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// =============================================================================
// Configuration
// =============================================================================

const WIKIDATA_DUMP_URL = 'https://dumps.wikimedia.org/wikidatawiki/entities/latest-all.json.gz';
const R2_BUCKET = 'cdn';
const R2_PREFIX = 'wiki';
const BATCH_SIZE = 10000; // Entities per file
const MAX_FILE_SIZE_MB = 20; // Stay under 25MB limit
const TEMP_DIR = '/tmp/wiki-stream';

// =============================================================================
// Types
// =============================================================================

interface WikidataEntity {
  id: string;
  type: 'item' | 'property' | 'lexeme';
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  aliases?: Record<string, Array<{ value: string }>>;
  claims?: Record<string, unknown[]>;
}

interface SimplifiedEntity {
  id: string;
  qid: string;
  label: string;
  description: string;
  type: string;
  aliases?: string[];
}

interface Stats {
  processed: number;
  items: number;
  properties: number;
  lexemes: number;
  batches: number;
  bytesProcessed: number;
  startTime: number;
}

// =============================================================================
// Entity Processing
// =============================================================================

function getEntityType(entity: WikidataEntity): string {
  if (entity.type === 'property') return 'property';
  if (entity.type === 'lexeme') return 'lexeme';

  const claims = entity.claims as Record<string, Array<{ mainsnak: { datavalue?: { value: { id: string } } } }>> | undefined;
  const instanceOf = claims?.['P31'];
  if (!instanceOf?.length) return 'other';

  const typeId = instanceOf[0]?.mainsnak?.datavalue?.value?.id;
  const typeMap: Record<string, string> = {
    Q5: 'human',
    Q515: 'city',
    Q6256: 'country',
    Q3624078: 'sovereign_state',
    Q11424: 'film',
    Q571: 'book',
    Q7889: 'video_game',
    Q43229: 'organization',
    Q4830453: 'company',
    Q3918: 'university',
    Q13442814: 'scholarly_article',
    Q16521: 'taxon',
  };

  return typeMap[typeId] ?? 'other';
}

function simplifyEntity(entity: WikidataEntity): SimplifiedEntity {
  return {
    id: `wikidata:${entity.id}`,
    qid: entity.id,
    label: entity.labels?.en?.value ?? entity.id,
    description: entity.descriptions?.en?.value ?? '',
    type: getEntityType(entity),
    aliases: entity.aliases?.en?.map((a) => a.value),
  };
}

// =============================================================================
// R2 Upload
// =============================================================================

function uploadToR2(localPath: string, r2Key: string): void {
  try {
    execSync(
      `npx wrangler r2 object put ${R2_BUCKET}/${r2Key} --file="${localPath}" --content-type="application/json" --remote`,
      { stdio: 'pipe', timeout: 60000 }
    );
  } catch (error) {
    console.error(`Failed to upload ${r2Key}:`, (error as Error).message);
    throw error;
  }
}

// =============================================================================
// JSON Line Parser Transform
// =============================================================================

class JsonLineParser extends Transform {
  private buffer = '';
  private entityCount = 0;

  constructor() {
    super({ objectMode: true, highWaterMark: 100 });
  }

  _transform(chunk: Buffer, _encoding: string, callback: (error?: Error | null) => void): void {
    this.buffer += chunk.toString('utf8');

    let newlineIndex: number;
    while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, newlineIndex).trim();
      this.buffer = this.buffer.slice(newlineIndex + 1);

      // Skip array brackets and empty lines
      if (line === '[' || line === ']' || line === '') continue;

      // Remove trailing comma
      const json = line.endsWith(',') ? line.slice(0, -1) : line;

      try {
        const entity = JSON.parse(json) as WikidataEntity;
        this.entityCount++;
        this.push(entity);
      } catch {
        // Skip malformed JSON
      }
    }

    callback();
  }

  _flush(callback: (error?: Error | null) => void): void {
    const line = this.buffer.trim();
    if (line && line !== '[' && line !== ']') {
      const json = line.endsWith(',') ? line.slice(0, -1) : line;
      try {
        const entity = JSON.parse(json) as WikidataEntity;
        this.push(entity);
      } catch {
        // Ignore
      }
    }
    callback();
  }

  getCount(): number {
    return this.entityCount;
  }
}

// =============================================================================
// Main Streaming Pipeline
// =============================================================================

async function main() {
  console.log('='.repeat(70));
  console.log('Streaming Wikidata to R2 (Source -> Decompress -> Parse -> Upload)');
  console.log('='.repeat(70));
  console.log(`Source: ${WIKIDATA_DUMP_URL}`);
  console.log(`Target: ${R2_BUCKET}/${R2_PREFIX}/`);
  console.log(`Batch Size: ${BATCH_SIZE.toLocaleString()} entities per file`);
  console.log('='.repeat(70));
  console.log('');

  // Create temp directory
  if (!existsSync(TEMP_DIR)) {
    mkdirSync(TEMP_DIR, { recursive: true });
  }

  const stats: Stats = {
    processed: 0,
    items: 0,
    properties: 0,
    lexemes: 0,
    batches: 0,
    bytesProcessed: 0,
    startTime: Date.now(),
  };

  // Start streaming from Wikidata
  console.log('Starting stream from Wikidata dump...');
  const response = await fetch(WIKIDATA_DUMP_URL, {
    headers: { 'User-Agent': 'wiki.org.ai/1.0 (streaming-ingest)' },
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

  // Create gunzip stream
  const gunzip = createGunzip();

  // Create JSON parser
  const parser = new JsonLineParser();

  // Batch buffer
  let batch: SimplifiedEntity[] = [];
  let batchBytes = 0;
  const typeDistribution: Record<string, number> = {};

  // Process entities
  const processBatch = async () => {
    if (batch.length === 0) return;

    stats.batches++;
    const batchNum = stats.batches.toString().padStart(6, '0');
    const tempFile = join(TEMP_DIR, `batch-${batchNum}.json`);
    const r2Key = `${R2_PREFIX}/entities/batch-${batchNum}.json`;

    // Write to temp file
    const json = JSON.stringify(batch);
    writeFileSync(tempFile, json);

    // Upload to R2
    console.log(`  Uploading batch ${stats.batches}: ${batch.length} entities (${(json.length / 1024).toFixed(1)} KB) -> ${r2Key}`);
    uploadToR2(tempFile, r2Key);

    // Clean up
    unlinkSync(tempFile);

    batch = [];
    batchBytes = 0;
  };

  // Progress reporting
  const reportProgress = () => {
    const elapsed = (Date.now() - stats.startTime) / 1000;
    const rate = stats.processed / elapsed;
    console.log(
      `Progress: ${stats.processed.toLocaleString()} entities | ` +
      `${Math.round(rate).toLocaleString()}/s | ` +
      `Batches: ${stats.batches} | ` +
      `Items: ${stats.items.toLocaleString()} | ` +
      `Props: ${stats.properties}`
    );
  };

  // Set up pipeline
  nodeReadable.pipe(gunzip).pipe(parser);

  // Track decompressed bytes
  gunzip.on('data', (chunk: Buffer) => {
    stats.bytesProcessed += chunk.length;
  });

  // Process entities as they come
  for await (const entity of parser) {
    stats.processed++;

    if (entity.type === 'item') stats.items++;
    else if (entity.type === 'property') stats.properties++;
    else if (entity.type === 'lexeme') {
      stats.lexemes++;
      continue; // Skip lexemes for now
    }

    const simplified = simplifyEntity(entity);
    const entityJson = JSON.stringify(simplified);

    // Track type distribution
    typeDistribution[simplified.type] = (typeDistribution[simplified.type] ?? 0) + 1;

    batch.push(simplified);
    batchBytes += entityJson.length;

    // Flush batch if large enough
    if (batch.length >= BATCH_SIZE || batchBytes >= MAX_FILE_SIZE_MB * 1024 * 1024) {
      await processBatch();
    }

    // Progress every 100k entities
    if (stats.processed % 100000 === 0) {
      reportProgress();
    }
  }

  // Flush remaining
  await processBatch();

  // Upload manifest
  const manifest = {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    totalEntities: stats.processed,
    totalItems: stats.items,
    totalProperties: stats.properties,
    totalLexemes: stats.lexemes,
    totalBatches: stats.batches,
    typeDistribution,
    source: 'wikidata',
    dumpUrl: WIKIDATA_DUMP_URL,
  };

  const manifestFile = join(TEMP_DIR, 'manifest.json');
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  uploadToR2(manifestFile, `${R2_PREFIX}/manifest.json`);
  unlinkSync(manifestFile);

  // Final stats
  const duration = (Date.now() - stats.startTime) / 1000;

  console.log('');
  console.log('='.repeat(70));
  console.log('Streaming Complete');
  console.log('='.repeat(70));
  console.log(`Duration: ${Math.floor(duration / 3600)}h ${Math.floor((duration % 3600) / 60)}m ${Math.floor(duration % 60)}s`);
  console.log(`Entities: ${stats.processed.toLocaleString()}`);
  console.log(`  Items: ${stats.items.toLocaleString()}`);
  console.log(`  Properties: ${stats.properties.toLocaleString()}`);
  console.log(`  Lexemes: ${stats.lexemes.toLocaleString()} (skipped)`);
  console.log(`Batches: ${stats.batches}`);
  console.log(`Rate: ${Math.round(stats.processed / duration).toLocaleString()} entities/s`);
  console.log(`Decompressed: ${(stats.bytesProcessed / 1024 / 1024 / 1024).toFixed(2)} GB`);
  console.log('');
  console.log('Type Distribution:');
  for (const [type, count] of Object.entries(typeDistribution).sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    console.log(`  ${type.padEnd(25)} ${count.toLocaleString()}`);
  }
  console.log('='.repeat(70));
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
