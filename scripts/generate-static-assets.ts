#!/usr/bin/env npx tsx
/**
 * Generate static assets for wiki.org.ai
 *
 * Fetches entities from Wikidata API and writes directly to packages/worker/public
 * for use with Cloudflare Workers static assets (up to 100k files, 25MB each, free).
 */

import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// =============================================================================
// Configuration
// =============================================================================

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const OUTPUT_DIR = join(process.cwd(), 'packages/worker/public');

// Sample entities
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
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  aliases?: Record<string, Array<{ value: string }>>;
  claims?: Record<string, WikidataClaim[]>;
}

interface WikidataClaim {
  mainsnak: { datavalue?: { type: string; value: unknown } };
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
// Fetch & Transform
// =============================================================================

async function fetchEntities(ids: string[]): Promise<Map<string, WikidataEntity>> {
  const results = new Map<string, WikidataEntity>();
  const batchSize = 50;

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const url = `${WIKIDATA_API}?action=wbgetentities&format=json&ids=${batch.join('|')}&languages=en`;

    const response = await fetch(url, {
      headers: { 'User-Agent': 'wiki.org.ai/1.0' },
    });

    if (response.ok) {
      const data = (await response.json()) as { entities?: Record<string, WikidataEntity> };
      if (data.entities) {
        for (const [id, entity] of Object.entries(data.entities)) {
          if (!('missing' in entity)) results.set(id, entity);
        }
      }
    }

    console.log(`  Batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(ids.length / batchSize)}`);
    await new Promise((r) => setTimeout(r, 100));
  }

  return results;
}

function determineType(entity: WikidataEntity): string {
  const instanceOf = entity.claims?.['P31'];
  if (!instanceOf?.length) return 'other';

  const value = instanceOf[0]?.mainsnak.datavalue;
  if (value?.type === 'wikibase-entityid') {
    const typeId = (value.value as { id: string }).id;
    const typeMap: Record<string, string> = {
      Q5: 'human', Q515: 'city', Q6256: 'country', Q11424: 'film',
      Q571: 'book', Q7889: 'video_game', Q43229: 'organization',
      Q4830453: 'company', Q3918: 'university', Q3624078: 'sovereign_state',
    };
    return typeMap[typeId] ?? 'other';
  }
  return 'other';
}

function transformEntity(w: WikidataEntity): Entity {
  return {
    id: `wikidata:${w.id}`,
    qid: w.id,
    label: w.labels?.en?.value ?? w.id,
    description: w.descriptions?.en?.value ?? '',
    type: determineType(w),
    aliases: w.aliases?.en?.map((a) => a.value),
  };
}

// =============================================================================
// Main
// =============================================================================

async function main() {
  console.log('Generating static assets for wiki.org.ai\n');

  // Ensure output directory exists
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Collect and dedupe IDs
  const allIds = [
    ...SAMPLE_ENTITIES.humans,
    ...SAMPLE_ENTITIES.countries,
    ...SAMPLE_ENTITIES.cities,
    ...SAMPLE_ENTITIES.types,
    ...SAMPLE_ENTITIES.creativeWorks,
  ];
  const uniqueIds = [...new Set(allIds)];

  console.log(`Fetching ${uniqueIds.length} entities from Wikidata...`);
  const wikiEntities = await fetchEntities(uniqueIds);
  console.log(`\nReceived ${wikiEntities.size} entities`);

  // Transform
  const entities: Entity[] = [];
  const index: Record<string, number> = {};

  for (const w of wikiEntities.values()) {
    index[w.id] = entities.length;
    entities.push(transformEntity(w));
  }

  // Sort by label
  entities.sort((a, b) => a.label.localeCompare(b.label));
  entities.forEach((e, i) => { index[e.qid] = i; });

  // Type distribution
  const typeDistribution: Record<string, number> = {};
  for (const e of entities) {
    typeDistribution[e.type] = (typeDistribution[e.type] ?? 0) + 1;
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

  // Write files
  console.log('\nWriting static assets...');

  writeFileSync(join(OUTPUT_DIR, 'entities.json'), entitiesJson);
  console.log(`  entities.json: ${(entitiesJson.length / 1024).toFixed(2)} KB`);

  writeFileSync(join(OUTPUT_DIR, 'index.json'), indexJson);
  console.log(`  index.json: ${(indexJson.length / 1024).toFixed(2)} KB`);

  writeFileSync(join(OUTPUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`  manifest.json`);

  console.log(`\nDone! Assets written to ${OUTPUT_DIR}`);
}

main().catch(console.error);
