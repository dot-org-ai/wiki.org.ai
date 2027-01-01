#!/usr/bin/env npx tsx
/**
 * Stream Wikidata to R2
 *
 * Fetches entities from Wikidata API and streams directly to R2 bucket.
 * NO local downloads - data goes straight from source to R2.
 *
 * Prerequisites:
 *   - CLOUDFLARE_ACCOUNT_ID or CF_ACCOUNT_ID
 *   - CLOUDFLARE_API_TOKEN or CF_API_TOKEN (with R2 write permissions)
 *
 * Usage:
 *   npx tsx scripts/stream-to-r2.ts [--sample] [--full]
 */

import { parseArgs } from 'node:util';

// =============================================================================
// Configuration
// =============================================================================

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const R2_BUCKET = 'cdn';
const R2_PREFIX = 'wiki';

// Sample entities for testing
const SAMPLE_ENTITIES = {
  humans: [
    'Q42', 'Q76', 'Q23', 'Q5593', 'Q7251', 'Q1339', 'Q1744', 'Q937',
    'Q9061', 'Q34660', 'Q35332', 'Q254', 'Q392', 'Q41', 'Q11518',
    'Q859', 'Q8023', 'Q9441', 'Q6279', 'Q3435', 'Q7374', 'Q235',
    'Q9353', 'Q6294', 'Q5582', 'Q1035', 'Q296', 'Q7186',
  ],
  countries: [
    'Q30', 'Q145', 'Q142', 'Q183', 'Q148', 'Q17', 'Q668', 'Q159',
    'Q155', 'Q408', 'Q38', 'Q29', 'Q33', 'Q36', 'Q55', 'Q39',
    'Q35', 'Q40', 'Q191', 'Q16',
  ],
  cities: [
    'Q84', 'Q90', 'Q60', 'Q1490', 'Q956', 'Q64', 'Q220', 'Q1218',
    'Q174', 'Q1156', 'Q8652', 'Q1899', 'Q649', 'Q2807', 'Q490',
    'Q65', 'Q62', 'Q1726', 'Q23768', 'Q1754', 'Q1748', 'Q1761',
    'Q270',
  ],
  types: [
    'Q5', 'Q515', 'Q6256', 'Q11424', 'Q571', 'Q482994', 'Q7889',
    'Q43229', 'Q4830453', 'Q3918',
  ],
  creativeWorks: [
    'Q25190', 'Q172241', 'Q47703', 'Q47209', 'Q167726', 'Q223044',
    'Q102438', 'Q24871', 'Q80270', 'Q217182',
  ],
};

// =============================================================================
// Types
// =============================================================================

interface WikidataEntity {
  id: string;
  type: 'item' | 'property';
  labels?: Record<string, { language: string; value: string }>;
  descriptions?: Record<string, { language: string; value: string }>;
  aliases?: Record<string, Array<{ language: string; value: string }>>;
  claims?: Record<string, WikidataClaim[]>;
}

interface WikidataClaim {
  mainsnak: {
    datavalue?: {
      type: string;
      value: unknown;
    };
  };
}

interface Entity {
  id: string;
  qid: string;
  label: string;
  description: string;
  type: string;
  aliases?: string[];
}

// =============================================================================
// R2 Upload via S3 API
// =============================================================================

async function uploadToR2(
  key: string,
  data: string,
  contentType = 'application/json'
): Promise<void> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CF_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN || process.env.CF_API_TOKEN;

  if (!accountId || !apiToken) {
    throw new Error('Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN');
  }

  // Use Cloudflare API to upload to R2
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${R2_BUCKET}/objects/${key}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': contentType,
    },
    body: data,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`R2 upload failed for ${key}: ${response.status} - ${error}`);
  }

  console.log(`  Uploaded: ${key} (${(data.length / 1024).toFixed(2)} KB)`);
}

// =============================================================================
// Wikidata Fetching
// =============================================================================

async function fetchEntities(ids: string[]): Promise<Map<string, WikidataEntity>> {
  const results = new Map<string, WikidataEntity>();
  const batchSize = 50;

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const url = `${WIKIDATA_API}?action=wbgetentities&format=json&ids=${batch.join('|')}&languages=en`;

    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'wiki.org.ai/1.0 (data-loader)' },
      });

      if (!response.ok) {
        console.error(`HTTP ${response.status} for batch ${i / batchSize + 1}`);
        continue;
      }

      const data = (await response.json()) as { entities?: Record<string, WikidataEntity> };

      if (data.entities) {
        for (const [id, entity] of Object.entries(data.entities)) {
          if (!('missing' in entity)) {
            results.set(id, entity);
          }
        }
      }

      console.log(`  Fetched batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(ids.length / batchSize)}`);

      // Rate limiting
      await new Promise((r) => setTimeout(r, 100));
    } catch (error) {
      console.error(`Error fetching batch ${i / batchSize + 1}:`, error);
    }
  }

  return results;
}

// =============================================================================
// Entity Transformation
// =============================================================================

function determineType(entity: WikidataEntity): string {
  const instanceOf = entity.claims?.['P31'];
  if (!instanceOf || instanceOf.length === 0) return 'other';

  const claim = instanceOf[0];
  const value = claim?.mainsnak.datavalue;
  if (value?.type === 'wikibase-entityid') {
    const typeId = (value.value as { id: string }).id;
    const typeMap: Record<string, string> = {
      Q5: 'human',
      Q515: 'city',
      Q6256: 'country',
      Q11424: 'film',
      Q571: 'book',
      Q7889: 'video_game',
      Q43229: 'organization',
      Q4830453: 'company',
      Q3918: 'university',
      Q3624078: 'sovereign_state',
    };
    return typeMap[typeId] ?? 'other';
  }
  return 'other';
}

function transformEntity(wikiEntity: WikidataEntity): Entity {
  const label = wikiEntity.labels?.en?.value ?? wikiEntity.id;
  const description = wikiEntity.descriptions?.en?.value ?? '';
  const aliases = wikiEntity.aliases?.en?.map((a) => a.value) ?? [];

  return {
    id: `wikidata:${wikiEntity.id}`,
    qid: wikiEntity.id,
    label,
    description,
    type: determineType(wikiEntity),
    aliases: aliases.length > 0 ? aliases : undefined,
  };
}

// =============================================================================
// Main
// =============================================================================

async function main() {
  const { values } = parseArgs({
    options: {
      sample: { type: 'boolean', default: true },
      full: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help) {
    console.log(`
Stream Wikidata to R2

Usage:
  npx tsx scripts/stream-to-r2.ts [options]

Options:
  --sample    Load sample dataset (~100 entities) [default]
  --full      Load full dataset (requires SPARQL queries)
  -h, --help  Show this help

Environment:
  CLOUDFLARE_ACCOUNT_ID   Cloudflare account ID
  CLOUDFLARE_API_TOKEN    API token with R2 write permission
`);
    return;
  }

  console.log('='.repeat(60));
  console.log('Streaming Wikidata to R2');
  console.log('='.repeat(60));

  const startTime = Date.now();

  // Collect all entity IDs
  const allIds = [
    ...SAMPLE_ENTITIES.humans,
    ...SAMPLE_ENTITIES.countries,
    ...SAMPLE_ENTITIES.cities,
    ...SAMPLE_ENTITIES.types,
    ...SAMPLE_ENTITIES.creativeWorks,
  ];
  const uniqueIds = [...new Set(allIds)];

  console.log(`\nFetching ${uniqueIds.length} entities from Wikidata...`);

  // Fetch from Wikidata
  const wikiEntities = await fetchEntities(uniqueIds);
  console.log(`\nReceived ${wikiEntities.size} entities`);

  // Transform to our format
  console.log('\nTransforming entities...');
  const entities: Entity[] = [];
  const index: Record<string, number> = {};

  for (const wikiEntity of wikiEntities.values()) {
    const entity = transformEntity(wikiEntity);
    index[entity.qid] = entities.length;
    entities.push(entity);
  }

  // Sort by label for better user experience
  entities.sort((a, b) => a.label.localeCompare(b.label));

  // Rebuild index after sorting
  entities.forEach((e, i) => {
    index[e.qid] = i;
  });

  console.log(`  Transformed ${entities.length} entities`);

  // Type distribution
  const typeDistribution: Record<string, number> = {};
  for (const entity of entities) {
    typeDistribution[entity.type] = (typeDistribution[entity.type] ?? 0) + 1;
  }

  console.log('\nType distribution:');
  for (const [type, count] of Object.entries(typeDistribution).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${type.padEnd(20)} ${count}`);
  }

  // Create manifest
  const entitiesJson = JSON.stringify(entities);
  const indexJson = JSON.stringify(index);

  const manifest = {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    totalEntities: entities.length,
    totalSizeBytes: entitiesJson.length + indexJson.length,
    typeDistribution,
    source: 'wikidata',
  };

  const manifestJson = JSON.stringify(manifest, null, 2);

  // Upload to R2
  console.log('\nStreaming to R2...');

  await uploadToR2(`${R2_PREFIX}/entities.json`, entitiesJson);
  await uploadToR2(`${R2_PREFIX}/index.json`, indexJson);
  await uploadToR2(`${R2_PREFIX}/manifest.json`, manifestJson);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('\n' + '='.repeat(60));
  console.log('Stream Complete');
  console.log('='.repeat(60));
  console.log(`Duration: ${elapsed}s`);
  console.log(`Entities: ${entities.length}`);
  console.log(`Data size: ${(entitiesJson.length / 1024).toFixed(2)} KB`);
  console.log(`Uploaded to: cdn.workers.do/${R2_PREFIX}/`);
  console.log('='.repeat(60));
}

main().catch(console.error);
