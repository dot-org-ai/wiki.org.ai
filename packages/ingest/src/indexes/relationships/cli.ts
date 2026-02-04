#!/usr/bin/env node
/**
 * Relationship Index CLI
 *
 * Build and query relationship traversal indexes for Wikidata entities.
 *
 * Usage:
 *   npx tsx cli.ts build <dump-file> <output-dir> [options]
 *   npx tsx cli.ts query <index-dir> <command> [args...]
 *   npx tsx cli.ts stats <index-dir>
 *   npx tsx cli.ts help
 */

import { existsSync } from 'node:fs';
import { RelationshipIndexBuilder } from './builder.js';
import {
  RelationshipQuery,
  getInstanceOf,
  getInstancesOf,
  getSubclassOf,
  getSubclassesOf,
  getCountry,
  getEntitiesInCountry,
  getPartOf,
  getHasParts,
  getFamilyRelations,
  getSequence,
} from './query.js';
import {
  RELATIONSHIP_PROPERTIES,
  type BuildProgress,
  type RelationshipManifest,
} from './types.js';

// =============================================================================
// CLI Argument Parsing
// =============================================================================

interface CLIOptions {
  command: 'build' | 'query' | 'stats' | 'help';
  inputPath?: string;
  outputDir?: string;
  indexDir?: string;
  version?: string;
  properties?: string[];
  verbose?: boolean;
  noResume?: boolean;
  // Query options
  queryCommand?: string;
  queryArgs?: string[];
}

function parseArgs(): CLIOptions {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    return { command: 'help' };
  }

  const command = args[0] as CLIOptions['command'];
  const options: CLIOptions = {
    command,
    verbose: false,
    noResume: false,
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

    case 'query':
      if (args.length < 4) {
        console.error('Usage: query <index-dir> <command> [args...]');
        console.error('Commands: forward, reverse, count, has, types, instances, family, sequence');
        process.exit(1);
      }
      options.indexDir = args[1];
      options.queryCommand = args[2];
      options.queryArgs = args.slice(3);
      break;

    case 'stats':
      if (args.length < 2) {
        console.error('Usage: stats <index-dir>');
        process.exit(1);
      }
      options.indexDir = args[1];
      break;
  }

  // Parse options
  for (let i = command === 'build' ? 3 : 2; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--version':
      case '-v':
        options.version = args[++i];
        break;
      case '--properties':
      case '-p':
        options.properties = args[++i].split(',');
        break;
      case '--verbose':
        options.verbose = true;
        break;
      case '--no-resume':
        options.noResume = true;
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
Relationship Index CLI

Build and query relationship traversal indexes for efficient Wikidata entity lookups.

Commands:
  build <dump> <output>     Build relationship indexes from a Wikidata dump
  query <dir> <cmd> [args]  Query the relationship indexes
  stats <dir>               Show statistics for the indexes
  help                      Show this help message

Build Options:
  --version <date>          Version string for manifest (default: today's date)
  --properties <list>       Comma-separated list of property IDs to index
  --verbose                 Enable verbose logging
  --no-resume               Don't resume from checkpoint

Indexed Properties:
  Classification:
    P31  - instance of     (113M rows) - "What type is X?"
    P279 - subclass of     (10M rows)  - "What are the parent classes?"

  Geography:
    P17  - country         (30M rows)  - "What country is X in?"
    P131 - located in      (50M rows)  - "What admin area is X in?"

  Hierarchy:
    P361 - part of         (20M rows)
    P527 - has part(s)     (15M rows)

  Temporal:
    P155 - follows         (5M rows)
    P156 - followed by     (5M rows)

  Family:
    P22  - father          (2.5M rows)
    P25  - mother          (2.5M rows)
    P40  - child           (5M rows)
    P26  - spouse          (2M rows)

Query Commands:
  forward <subject> <property>     Get objects for a subject
                                   Example: forward Q42 P31
  reverse <object> <property>      Get subjects for an object
                                   Example: reverse Q5 P31
  count <property> <qid>           Count relations
                                   Example: count P31 Q5
  has <subject> <property> <object> Check if relation exists
                                   Example: has Q42 P31 Q5
  types <qid>                      Get types (P31) of entity
                                   Example: types Q42
  instances <type-qid> [limit]     Get instances of a type
                                   Example: instances Q5 100
  family <qid>                     Get family relations
                                   Example: family Q42
  sequence <qid>                   Get follows/followed-by
                                   Example: sequence Q42

Examples:
  # Build indexes from dump
  npx tsx cli.ts build ./latest-all.json.gz ./indexes/relationships --verbose

  # Build only P31 and P279 indexes
  npx tsx cli.ts build ./dump.json.gz ./output --properties P31,P279

  # Query: What is Douglas Adams an instance of?
  npx tsx cli.ts query ./indexes/relationships forward Q42 P31

  # Query: Get 50 humans (instances of Q5)
  npx tsx cli.ts query ./indexes/relationships instances Q5 50

  # Query: Get family relations for Douglas Adams
  npx tsx cli.ts query ./indexes/relationships family Q42

  # Show index statistics
  npx tsx cli.ts stats ./indexes/relationships
`);
}

// =============================================================================
// Build Command
// =============================================================================

async function runBuild(options: CLIOptions): Promise<void> {
  const { inputPath, outputDir, version, verbose, noResume, properties } = options;

  if (!inputPath || !outputDir || !version) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  // Validate input file
  if (!existsSync(inputPath)) {
    console.error(`Error: Input file not found: ${inputPath}`);
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log('Relationship Index Builder');
  console.log('='.repeat(60));
  console.log(`Input:      ${inputPath}`);
  console.log(`Output:     ${outputDir}`);
  console.log(`Version:    ${version}`);
  if (properties) {
    console.log(`Properties: ${properties.join(', ')}`);
  } else {
    console.log(`Properties: All (${RELATIONSHIP_PROPERTIES.map(p => p.id).join(', ')})`);
  }
  console.log('='.repeat(60));
  console.log('');

  const builder = new RelationshipIndexBuilder({
    inputPath,
    outputDir,
    version,
    properties,
    verbose,
    resume: !noResume,
    onProgress: (progress: BuildProgress) => {
      if (!verbose && progress.entitiesProcessed % 1_000_000 === 0) {
        const elapsed = progress.elapsedMs / 1000;
        const rate = Math.round(progress.entitiesProcessed / elapsed);
        console.log(
          `[${progress.phase}] ` +
          `Entities: ${progress.entitiesProcessed.toLocaleString()} | ` +
          `Relations: ${progress.relationsExtracted.toLocaleString()} | ` +
          `${rate.toLocaleString()}/s | ` +
          `Memory: ${progress.memoryUsageMB}MB`
        );
      }
    },
  });

  const startTime = Date.now();

  try {
    const manifest = await builder.build();
    const duration = Date.now() - startTime;

    console.log('');
    console.log('='.repeat(60));
    console.log('Build Complete');
    console.log('='.repeat(60));
    console.log(`Duration:        ${formatDuration(duration)}`);
    console.log(`Entities:        ${manifest.buildStats.entitiesProcessed.toLocaleString()}`);
    console.log(`Relations:       ${manifest.totalRelations.toLocaleString()}`);
    console.log(`Files:           ${manifest.totalFiles.toLocaleString()}`);
    console.log(`Total Size:      ${formatBytes(manifest.totalSizeBytes)}`);
    console.log(`Peak Memory:     ${manifest.buildStats.peakMemoryMB}MB`);
    console.log('');
    console.log('Per Property:');

    for (const [propId, propManifest] of Object.entries(manifest.properties)) {
      console.log(
        `  ${propId.padEnd(5)} ${propManifest.propertyName.padEnd(40)} ` +
        `${propManifest.totalRelations.toLocaleString().padStart(12)} relations  ` +
        `${(propManifest.forward.totalFiles + propManifest.reverse.totalFiles).toString().padStart(5)} files`
      );
    }

    console.log('='.repeat(60));

  } catch (error) {
    console.error('\nBuild failed:', error);
    process.exit(1);
  }
}

// =============================================================================
// Query Command
// =============================================================================

async function runQuery(options: CLIOptions): Promise<void> {
  const { indexDir, queryCommand, queryArgs } = options;

  if (!indexDir || !queryCommand) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  if (!existsSync(indexDir)) {
    console.error(`Error: Index directory not found: ${indexDir}`);
    process.exit(1);
  }

  try {
    switch (queryCommand) {
      case 'forward': {
        if (!queryArgs || queryArgs.length < 2) {
          console.error('Usage: forward <subject> <property>');
          process.exit(1);
        }
        const [subject, property] = queryArgs;
        const query = new RelationshipQuery(indexDir);
        await query.init();
        const result = await query.queryForward({ subject, property });
        console.log(`Objects for ${subject} via ${property}:`);
        console.log(`Total: ${result.totalCount}`);
        for (const entity of result.entities) {
          console.log(`  ${entity}`);
        }
        break;
      }

      case 'reverse': {
        if (!queryArgs || queryArgs.length < 2) {
          console.error('Usage: reverse <object> <property> [limit]');
          process.exit(1);
        }
        const [object, property, limitStr] = queryArgs;
        const limit = limitStr ? parseInt(limitStr, 10) : 100;
        const query = new RelationshipQuery(indexDir);
        await query.init();
        const result = await query.queryReverse({ object, property, limit });
        console.log(`Subjects with ${property} = ${object}:`);
        console.log(`Showing: ${result.entities.length} of ${result.totalCount} (hasMore: ${result.hasMore})`);
        for (const entity of result.entities) {
          console.log(`  ${entity}`);
        }
        break;
      }

      case 'count': {
        if (!queryArgs || queryArgs.length < 2) {
          console.error('Usage: count <property> <qid>');
          process.exit(1);
        }
        const [property, qid] = queryArgs;
        const query = new RelationshipQuery(indexDir);
        await query.init();
        const count = await query.countSubjects(property, qid);
        console.log(`Count of subjects with ${property} = ${qid}: ${count.toLocaleString()}`);
        break;
      }

      case 'has': {
        if (!queryArgs || queryArgs.length < 3) {
          console.error('Usage: has <subject> <property> <object>');
          process.exit(1);
        }
        const [subject, property, object] = queryArgs;
        const query = new RelationshipQuery(indexDir);
        await query.init();
        const exists = await query.hasRelation(subject, property, object);
        console.log(`${subject} ${property} ${object}: ${exists ? 'YES' : 'NO'}`);
        break;
      }

      case 'types': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: types <qid>');
          process.exit(1);
        }
        const [qid] = queryArgs;
        const types = await getInstanceOf(indexDir, qid);
        console.log(`Types of ${qid}:`);
        for (const type of types) {
          console.log(`  ${type}`);
        }
        break;
      }

      case 'instances': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: instances <type-qid> [limit]');
          process.exit(1);
        }
        const [typeQid, limitStr] = queryArgs;
        const limit = limitStr ? parseInt(limitStr, 10) : 100;
        const instances = await getInstancesOf(indexDir, typeQid, limit);
        console.log(`Instances of ${typeQid} (showing ${instances.length}):`);
        for (const instance of instances) {
          console.log(`  ${instance}`);
        }
        break;
      }

      case 'subclasses': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: subclasses <class-qid> [limit]');
          process.exit(1);
        }
        const [classQid, limitStr] = queryArgs;
        const limit = limitStr ? parseInt(limitStr, 10) : 100;
        const subclasses = await getSubclassesOf(indexDir, classQid, limit);
        console.log(`Subclasses of ${classQid} (showing ${subclasses.length}):`);
        for (const subclass of subclasses) {
          console.log(`  ${subclass}`);
        }
        break;
      }

      case 'country': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: country <qid>');
          process.exit(1);
        }
        const [qid] = queryArgs;
        const country = await getCountry(indexDir, qid);
        console.log(`Country of ${qid}: ${country ?? 'None'}`);
        break;
      }

      case 'family': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: family <qid>');
          process.exit(1);
        }
        const [qid] = queryArgs;
        const family = await getFamilyRelations(indexDir, qid);
        console.log(`Family relations for ${qid}:`);
        console.log(`  Father:   ${family.father ?? 'Unknown'}`);
        console.log(`  Mother:   ${family.mother ?? 'Unknown'}`);
        console.log(`  Children: ${family.children.length > 0 ? family.children.join(', ') : 'None'}`);
        console.log(`  Spouses:  ${family.spouses.length > 0 ? family.spouses.join(', ') : 'None'}`);
        break;
      }

      case 'sequence': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: sequence <qid>');
          process.exit(1);
        }
        const [qid] = queryArgs;
        const seq = await getSequence(indexDir, qid);
        console.log(`Sequence for ${qid}:`);
        console.log(`  Follows:     ${seq.follows ?? 'None'}`);
        console.log(`  Followed by: ${seq.followedBy ?? 'None'}`);
        break;
      }

      case 'parts': {
        if (!queryArgs || queryArgs.length < 1) {
          console.error('Usage: parts <qid>');
          process.exit(1);
        }
        const [qid] = queryArgs;
        const partOf = await getPartOf(indexDir, qid);
        const hasParts = await getHasParts(indexDir, qid);
        console.log(`Part relations for ${qid}:`);
        console.log(`  Part of: ${partOf.length > 0 ? partOf.join(', ') : 'None'}`);
        console.log(`  Has parts: ${hasParts.length > 0 ? hasParts.join(', ') : 'None'}`);
        break;
      }

      default:
        console.error(`Unknown query command: ${queryCommand}`);
        console.error('Commands: forward, reverse, count, has, types, instances, family, sequence, parts');
        process.exit(1);
    }
  } catch (error) {
    console.error('Query failed:', error);
    process.exit(1);
  }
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

  try {
    const query = new RelationshipQuery(indexDir);
    await query.init();

    const stats = query.getStatistics();

    console.log('='.repeat(60));
    console.log('Relationship Index Statistics');
    console.log('='.repeat(60));
    console.log(`Total Relations: ${stats.totalRelations.toLocaleString()}`);
    console.log(`Total Files:     ${stats.totalFiles.toLocaleString()}`);
    console.log(`Total Size:      ${formatBytes(stats.totalSizeBytes)}`);
    console.log('');
    console.log('Per Property:');
    console.log('-'.repeat(60));

    const propEntries = Object.entries(stats.propertyCounts)
      .sort((a, b) => b[1] - a[1]);

    for (const [propId, count] of propEntries) {
      const propManifest = query.getPropertyManifest(propId);
      const propName = propManifest?.propertyName ?? 'Unknown';
      const popularObjects = query.getPopularObjects(propId);

      console.log(`${propId.padEnd(5)} ${propName.padEnd(45)} ${count.toLocaleString().padStart(12)}`);

      if (popularObjects.length > 0) {
        const top5 = popularObjects.slice(0, 5);
        console.log(`       Popular objects: ${top5.map(o => `${o.qid}(${o.count.toLocaleString()})`).join(', ')}`);
      }
    }

    console.log('='.repeat(60));

  } catch (error) {
    console.error('Stats failed:', error);
    process.exit(1);
  }
}

// =============================================================================
// Utility Functions
// =============================================================================

function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let unitIndex = 0;
  let value = bytes;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }

  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000) % 60;
  const minutes = Math.floor(ms / 60000) % 60;
  const hours = Math.floor(ms / 3600000);

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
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
    case 'query':
      await runQuery(options);
      break;
    case 'stats':
      await runStats(options);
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
