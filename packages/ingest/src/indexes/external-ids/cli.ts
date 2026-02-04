#!/usr/bin/env node
/**
 * External ID Index CLI
 *
 * Build and query external ID lookup indexes for Wikidata entities.
 *
 * Usage:
 *   npx tsx cli.ts build <dump-file> <output-dir> [options]
 *   npx tsx cli.ts lookup <index-dir> <property> <id>
 *   npx tsx cli.ts stats <index-dir>
 *   npx tsx cli.ts validate <index-dir>
 *   npx tsx cli.ts properties
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildExternalIdIndexes,
  buildHighPriorityIndexes,
  buildSocialMediaIndexes,
  buildPropertyIndexes,
} from './builder.js';
import {
  loadManifest,
  lookupExternalId,
  batchLookup,
  lookupAcrossProperties,
  getIndexStats,
  validateIndex,
  getExternalUrl,
  lookupByQid,
  getExternalUrls,
} from './lookup.js';
import {
  ALL_EXTERNAL_ID_PROPERTIES,
  HIGH_PRIORITY_PROPERTIES,
  SOCIAL_MEDIA_PROPERTIES,
  OTHER_PROPERTIES,
  PROPERTY_MAP,
} from './types.js';
import { formatBytes, formatDuration } from '../../download.js';

// =============================================================================
// CLI Argument Parsing
// =============================================================================

interface CLIOptions {
  command: 'build' | 'lookup' | 'reverse' | 'stats' | 'validate' | 'properties' | 'urls' | 'help';
  inputPath?: string;
  outputDir?: string;
  indexDir?: string;
  property?: string;
  externalId?: string;
  qid?: string;
  version?: string;
  properties?: string[];
  preset?: 'all' | 'high' | 'social';
  caseInsensitive?: boolean;
  verbose?: boolean;
}

function parseArgs(): CLIOptions {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    printHelp();
    process.exit(0);
  }

  const command = args[0] as CLIOptions['command'];
  const options: CLIOptions = {
    command,
    verbose: false,
    caseInsensitive: false,
    preset: 'all',
  };

  // Parse positional args based on command
  switch (command) {
    case 'build':
      if (args.length < 3) {
        console.error('Usage: build <dump-file> <output-dir> [options]');
        process.exit(1);
      }
      options.inputPath = args[1];
      options.outputDir = args[2];
      break;

    case 'lookup':
      if (args.length < 4) {
        console.error('Usage: lookup <index-dir> <property> <external-id>');
        process.exit(1);
      }
      options.indexDir = args[1];
      options.property = args[2];
      options.externalId = args[3];
      break;

    case 'reverse':
      if (args.length < 3) {
        console.error('Usage: reverse <index-dir> <qid> [property]');
        process.exit(1);
      }
      options.indexDir = args[1];
      options.qid = args[2];
      options.property = args[3];
      break;

    case 'urls':
      if (args.length < 3) {
        console.error('Usage: urls <index-dir> <qid>');
        process.exit(1);
      }
      options.indexDir = args[1];
      options.qid = args[2];
      break;

    case 'stats':
    case 'validate':
      if (args.length < 2) {
        console.error(`Usage: ${command} <index-dir>`);
        process.exit(1);
      }
      options.indexDir = args[1];
      break;

    case 'properties':
      // No additional args needed
      break;
  }

  // Parse options
  const startIndex = command === 'build' ? 3 : command === 'lookup' ? 4 : 2;
  for (let i = startIndex; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--version':
      case '-v':
        options.version = args[++i];
        break;
      case '--preset':
        options.preset = args[++i] as 'all' | 'high' | 'social';
        break;
      case '--properties':
      case '-p':
        options.properties = args[++i].split(',');
        break;
      case '--case-insensitive':
      case '-i':
        options.caseInsensitive = true;
        break;
      case '--verbose':
        options.verbose = true;
        break;
    }
  }

  // Default version to today's date
  if (!options.version) {
    const now = new Date();
    options.version = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  return options;
}

function printHelp(): void {
  console.log(`
External ID Index CLI

Commands:
  build <dump> <output>         Build external ID indexes from Wikidata dump
  lookup <dir> <prop> <id>      Look up QID by external ID
  reverse <dir> <qid> [prop]    Look up external IDs for a QID
  urls <dir> <qid>              Get all external URLs for a QID
  stats <dir>                   Show index statistics
  validate <dir>                Validate index integrity
  properties                    List available properties

Build Options:
  --version <date>              Dump version (default: today's date)
  --preset <preset>             Property preset: all, high, social (default: all)
  --properties <list>           Comma-separated property IDs (overrides preset)
  --verbose                     Enable verbose logging

Lookup Options:
  --case-insensitive, -i        Case-insensitive matching (for usernames)

Examples:
  # Build all indexes
  npx tsx cli.ts build ./latest-all.json.gz ./indexes/external-ids

  # Build only high-priority indexes
  npx tsx cli.ts build ./latest-all.json.gz ./indexes/external-ids --preset high

  # Build specific properties
  npx tsx cli.ts build ./latest-all.json.gz ./indexes/external-ids --properties P345,P2002

  # Look up IMDb ID
  npx tsx cli.ts lookup ./indexes/external-ids P345 tt0111161

  # Look up Twitter username (case-insensitive)
  npx tsx cli.ts lookup ./indexes/external-ids P2002 elonmusk -i

  # Reverse lookup - find external IDs for a QID
  npx tsx cli.ts reverse ./indexes/external-ids Q42

  # Get all external URLs for an entity
  npx tsx cli.ts urls ./indexes/external-ids Q42

  # Show index statistics
  npx tsx cli.ts stats ./indexes/external-ids

Properties:
`);

  // Print property categories
  console.log('  High Priority:');
  for (const p of HIGH_PRIORITY_PROPERTIES) {
    console.log(`    ${p.id.padEnd(6)} ${p.name.padEnd(25)} ~${formatCount(p.estimatedCount)}`);
  }

  console.log('\n  Social Media:');
  for (const p of SOCIAL_MEDIA_PROPERTIES) {
    console.log(`    ${p.id.padEnd(6)} ${p.name.padEnd(25)} ~${formatCount(p.estimatedCount)}`);
  }

  console.log('\n  Other:');
  for (const p of OTHER_PROPERTIES) {
    console.log(`    ${p.id.padEnd(6)} ${p.name.padEnd(25)} ~${formatCount(p.estimatedCount)}`);
  }
}

function formatCount(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(0)}K`;
  }
  return count.toString();
}

// =============================================================================
// Build Command
// =============================================================================

async function runBuild(options: CLIOptions): Promise<void> {
  const { inputPath, outputDir, version, preset, properties, verbose } = options;

  if (!inputPath || !outputDir || !version) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  // Validate input file
  if (!existsSync(inputPath)) {
    console.error(`Error: Input file not found: ${inputPath}`);
    process.exit(1);
  }

  // Determine which properties to index
  let propertyIds: string[] | undefined;
  if (properties && properties.length > 0) {
    propertyIds = properties;
  } else if (preset === 'high') {
    propertyIds = HIGH_PRIORITY_PROPERTIES.map((p) => p.id);
  } else if (preset === 'social') {
    propertyIds = SOCIAL_MEDIA_PROPERTIES.map((p) => p.id);
  }

  try {
    const result = await buildExternalIdIndexes(inputPath, outputDir, {
      properties: propertyIds,
      dumpDate: version,
      verbose,
    });

    console.log('\nBuild successful!');
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

// =============================================================================
// Lookup Command
// =============================================================================

async function runLookup(options: CLIOptions): Promise<void> {
  const { indexDir, property, externalId, caseInsensitive } = options;

  if (!indexDir || !property || !externalId) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  // Validate index exists
  if (!existsSync(indexDir)) {
    console.error(`Error: Index directory not found: ${indexDir}`);
    process.exit(1);
  }

  // Get property info
  const propConfig = PROPERTY_MAP.get(property);
  if (!propConfig) {
    console.error(`Warning: Unknown property ${property}`);
  }

  const result = await lookupExternalId(indexDir, property, externalId, { caseInsensitive });

  console.log('');
  console.log('Lookup Result');
  console.log('='.repeat(40));
  console.log(`Property:     ${property}${propConfig ? ` (${propConfig.name})` : ''}`);
  console.log(`External ID:  ${externalId}`);
  console.log(`Found:        ${result.found ? 'Yes' : 'No'}`);

  if (result.found) {
    console.log(`QIDs:         ${result.qids.join(', ')}`);

    // Show Wikidata URLs
    console.log('');
    console.log('Wikidata URLs:');
    for (const qid of result.qids) {
      console.log(`  https://www.wikidata.org/wiki/${qid}`);
    }

    // Show external URL
    const externalUrl = getExternalUrl(property, externalId);
    if (externalUrl) {
      console.log('');
      console.log('External URL:');
      console.log(`  ${externalUrl}`);
    }
  }

  console.log('='.repeat(40));
}

// =============================================================================
// Reverse Lookup Command
// =============================================================================

async function runReverse(options: CLIOptions): Promise<void> {
  const { indexDir, qid, property } = options;

  if (!indexDir || !qid) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  if (!existsSync(indexDir)) {
    console.error(`Error: Index directory not found: ${indexDir}`);
    process.exit(1);
  }

  console.log('');
  console.log('Reverse Lookup');
  console.log('='.repeat(60));
  console.log(`QID: ${qid}`);
  console.log('');

  const propertiesToSearch = property
    ? [property]
    : ALL_EXTERNAL_ID_PROPERTIES.map((p) => p.id);

  let foundAny = false;

  for (const prop of propertiesToSearch) {
    const ids = await lookupByQid(indexDir, prop, qid);
    if (ids.length > 0) {
      foundAny = true;
      const propConfig = PROPERTY_MAP.get(prop);
      console.log(`${prop.padEnd(6)} ${(propConfig?.name ?? 'Unknown').padEnd(25)} ${ids.join(', ')}`);
    }
  }

  if (!foundAny) {
    console.log('No external IDs found for this QID');
  }

  console.log('='.repeat(60));
}

// =============================================================================
// URLs Command
// =============================================================================

async function runUrls(options: CLIOptions): Promise<void> {
  const { indexDir, qid } = options;

  if (!indexDir || !qid) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  if (!existsSync(indexDir)) {
    console.error(`Error: Index directory not found: ${indexDir}`);
    process.exit(1);
  }

  const urls = await getExternalUrls(indexDir, qid);

  console.log('');
  console.log('External URLs');
  console.log('='.repeat(80));
  console.log(`QID: ${qid}`);
  console.log(`Wikidata: https://www.wikidata.org/wiki/${qid}`);
  console.log('');

  if (urls.length === 0) {
    console.log('No external URLs found');
  } else {
    for (const { property, name, id, url } of urls) {
      console.log(`${property.padEnd(6)} ${name.padEnd(25)} ${url}`);
    }
  }

  console.log('='.repeat(80));
}

// =============================================================================
// Stats Command
// =============================================================================

async function runStats(options: CLIOptions): Promise<void> {
  const { indexDir } = options;

  if (!indexDir) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  if (!existsSync(indexDir)) {
    console.error(`Error: Index directory not found: ${indexDir}`);
    process.exit(1);
  }

  const stats = await getIndexStats(indexDir);
  const manifest = await loadManifest(indexDir);

  console.log('');
  console.log('='.repeat(60));
  console.log('External ID Index Statistics');
  console.log('='.repeat(60));

  if (manifest) {
    console.log(`Version:        ${manifest.version}`);
    console.log(`Generated:      ${manifest.generatedAt}`);
    console.log(`Dump Date:      ${manifest.dumpDate}`);
  }

  console.log(`Properties:     ${stats.totalProperties}`);
  console.log(`Total Entries:  ${stats.totalEntries.toLocaleString()}`);
  console.log(`Total Files:    ${stats.totalFiles}`);
  console.log(`Total Size:     ${formatBytes(stats.totalSizeBytes)}`);
  console.log('');
  console.log('By Property:');
  console.log('-'.repeat(60));

  // Sort by entry count descending
  const sorted = [...stats.byProperty].sort((a, b) => b.entries - a.entries);

  for (const prop of sorted) {
    console.log(
      `  ${prop.property.padEnd(6)} ${prop.name.padEnd(25)} ` +
      `${prop.entries.toLocaleString().padStart(12)} entries  ` +
      `${prop.files.toString().padStart(4)} files  ` +
      `${formatBytes(prop.sizeBytes).padStart(10)}`
    );
  }

  console.log('='.repeat(60));
}

// =============================================================================
// Validate Command
// =============================================================================

async function runValidate(options: CLIOptions): Promise<void> {
  const { indexDir } = options;

  if (!indexDir) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  if (!existsSync(indexDir)) {
    console.error(`Error: Index directory not found: ${indexDir}`);
    process.exit(1);
  }

  console.log('Validating index...');

  const result = await validateIndex(indexDir);

  console.log('');
  console.log('='.repeat(40));
  console.log('Validation Result');
  console.log('='.repeat(40));
  console.log(`Valid: ${result.valid ? 'Yes' : 'No'}`);

  if (result.errors.length > 0) {
    console.log('');
    console.log('Errors:');
    for (const error of result.errors) {
      console.log(`  - ${error}`);
    }
  }

  if (result.warnings.length > 0) {
    console.log('');
    console.log('Warnings:');
    for (const warning of result.warnings) {
      console.log(`  - ${warning}`);
    }
  }

  console.log('='.repeat(40));

  if (!result.valid) {
    process.exit(1);
  }
}

// =============================================================================
// Properties Command
// =============================================================================

function runProperties(): void {
  console.log('');
  console.log('='.repeat(80));
  console.log('Available External ID Properties');
  console.log('='.repeat(80));
  console.log('');

  console.log('High Priority (~70M items):');
  console.log('-'.repeat(80));
  for (const p of HIGH_PRIORITY_PROPERTIES) {
    const partitioned = p.partitioned ? ' [partitioned]' : '';
    console.log(
      `  ${p.id.padEnd(6)} ${p.name.padEnd(30)} ~${formatCount(p.estimatedCount).padStart(6)}${partitioned}`
    );
  }

  console.log('');
  console.log('Social Media (~2.7M items):');
  console.log('-'.repeat(80));
  for (const p of SOCIAL_MEDIA_PROPERTIES) {
    console.log(
      `  ${p.id.padEnd(6)} ${p.name.padEnd(30)} ~${formatCount(p.estimatedCount).padStart(6)}`
    );
  }

  console.log('');
  console.log('Other (~17M items):');
  console.log('-'.repeat(80));
  for (const p of OTHER_PROPERTIES) {
    const partitioned = p.partitioned ? ' [partitioned]' : '';
    console.log(
      `  ${p.id.padEnd(6)} ${p.name.padEnd(30)} ~${formatCount(p.estimatedCount).padStart(6)}${partitioned}`
    );
  }

  console.log('');
  console.log('='.repeat(80));

  // Summary
  const totalEstimated = ALL_EXTERNAL_ID_PROPERTIES.reduce((sum, p) => sum + p.estimatedCount, 0);
  console.log(`Total: ${ALL_EXTERNAL_ID_PROPERTIES.length} properties, ~${formatCount(totalEstimated)} items`);
}

// =============================================================================
// Main
// =============================================================================

async function main(): Promise<void> {
  const options = parseArgs();

  switch (options.command) {
    case 'build':
      await runBuild(options);
      break;
    case 'lookup':
      await runLookup(options);
      break;
    case 'reverse':
      await runReverse(options);
      break;
    case 'urls':
      await runUrls(options);
      break;
    case 'stats':
      await runStats(options);
      break;
    case 'validate':
      await runValidate(options);
      break;
    case 'properties':
      runProperties();
      break;
    case 'help':
    default:
      printHelp();
      break;
  }
}

main().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
