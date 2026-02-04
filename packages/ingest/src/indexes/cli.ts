#!/usr/bin/env node
/**
 * Search Index Builder CLI
 *
 * Builds trigram, prefix, and normalized indexes for Wikidata labels
 * to enable full-text search functionality.
 *
 * Usage:
 *   npx tsx indexes/cli.ts build <input-dir> <output-dir> [options]
 *   npx tsx indexes/cli.ts search <index-dir> <query> [options]
 *   npx tsx indexes/cli.ts stats <index-dir> [options]
 *   npx tsx indexes/cli.ts validate <index-dir>
 */

import { existsSync } from 'node:fs';
import { mkdir, writeFile, readFile, readdir, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import type { WikidataEntity } from '@wiki.org.ai/types';
import { isItem, getLabel, getDescription, getAliases } from '@wiki.org.ai/types';

import { streamEntities } from '../stream.js';
import { formatBytes, formatDuration } from '../download.js';
import type {
  SupportedLanguage,
  IndexableEntity,
  IndexManifest,
  LanguageIndexStats,
  IndexBuilderConfig,
  IndexBuildProgress,
  IndexCheckpoint,
} from './types.js';
import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_CONFIG,
  DEFAULT_INDEX_CONFIG,
} from './types.js';
import { TrigramBuffer, buildTrigramIndex } from './trigram.js';
import { PrefixBuffer, buildPrefixIndex } from './prefix.js';
import { NormalizedBuffer, buildNormalizedIndex } from './normalized.js';
import { IndexLoader, search, getAvailableLanguages, validateIndex } from './search.js';

// =============================================================================
// Entity Extraction
// =============================================================================

/**
 * Extract indexable data from a Wikidata entity
 */
function extractIndexableEntity(entity: WikidataEntity): IndexableEntity | null {
  if (!isItem(entity)) return null;

  const labels: Record<string, string> = {};
  const descriptions: Record<string, string> = {};
  const aliases: Record<string, string[]> = {};

  // Extract labels
  for (const [lang, label] of Object.entries(entity.labels)) {
    labels[lang] = label.value;
  }

  // Extract descriptions
  for (const [lang, desc] of Object.entries(entity.descriptions)) {
    descriptions[lang] = desc.value;
  }

  // Extract aliases
  for (const [lang, aliasList] of Object.entries(entity.aliases)) {
    aliases[lang] = aliasList.map((a) => a.value);
  }

  // Count sitelinks
  const sitelinkCount = Object.keys(entity.sitelinks).length;

  // Check if disambiguation page (P31 = Q4167410)
  const p31Claims = entity.claims['P31'] ?? [];
  const isDisambiguation = p31Claims.some((claim: any) => {
    const dv = claim.mainsnak.datavalue;
    return dv?.type === 'wikibase-entityid' && dv.value?.id === 'Q4167410';
  });

  return {
    qid: entity.id,
    labels,
    descriptions,
    aliases,
    sitelinkCount,
    isDisambiguation,
  };
}

/**
 * Stream indexable entities from partitioned data
 */
async function* streamIndexableEntities(
  inputDir: string,
  options: {
    onProgress?: (processed: number) => void;
    limit?: number;
  } = {}
): AsyncGenerator<IndexableEntity, void, undefined> {
  let processed = 0;
  const limit = options.limit;

  // Find all NDJSON files in the input directory
  const ndjsonFiles = await findNDJSONFiles(inputDir);

  for (const filePath of ndjsonFiles) {
    const content = await readFile(filePath, 'utf-8');
    const lines = content.split('\n').filter((line) => line.trim());

    for (const line of lines) {
      if (limit && processed >= limit) return;

      try {
        const record = JSON.parse(line);

        // Handle both raw entities and flattened records
        let entity: IndexableEntity | null = null;

        if (record.type === 'item') {
          // Raw entity
          entity = extractIndexableEntity(record as WikidataEntity);
        } else if (record.id?.startsWith('Q') && record.labels) {
          // Flattened record with JSON labels
          const labels = typeof record.labels === 'string'
            ? JSON.parse(record.labels)
            : record.labels;
          const descriptions = typeof record.descriptions === 'string'
            ? JSON.parse(record.descriptions)
            : record.descriptions;
          const aliases = typeof record.aliases === 'string'
            ? JSON.parse(record.aliases)
            : record.aliases;
          const sitelinks = typeof record.sitelinks === 'string'
            ? JSON.parse(record.sitelinks)
            : record.sitelinks;

          const labelMap: Record<string, string> = {};
          const descMap: Record<string, string> = {};
          const aliasMap: Record<string, string[]> = {};

          for (const [lang, label] of Object.entries(labels || {})) {
            labelMap[lang] = (label as any).value || label;
          }
          for (const [lang, desc] of Object.entries(descriptions || {})) {
            descMap[lang] = (desc as any).value || desc;
          }
          for (const [lang, aliasList] of Object.entries(aliases || {})) {
            aliasMap[lang] = (aliasList as any[]).map((a: any) => a.value || a);
          }

          entity = {
            qid: record.id,
            labels: labelMap,
            descriptions: descMap,
            aliases: aliasMap,
            sitelinkCount: Object.keys(sitelinks || {}).length,
            isDisambiguation: false,
          };
        }

        if (entity && Object.keys(entity.labels).length > 0) {
          yield entity;
          processed++;

          if (processed % 100000 === 0) {
            options.onProgress?.(processed);
          }
        }
      } catch (error) {
        // Skip invalid records
      }
    }
  }
}

/**
 * Find all NDJSON files recursively
 */
async function findNDJSONFiles(dir: string): Promise<string[]> {
  const files: string[] = [];

  if (!existsSync(dir)) return files;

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
// Index Builder
// =============================================================================

/**
 * Build all indexes for specified languages
 */
async function buildIndexes(
  inputDir: string,
  outputDir: string,
  config: Partial<IndexBuilderConfig>
): Promise<IndexManifest> {
  const options: IndexBuilderConfig = {
    outputDir,
    languages: config.languages ?? (DEFAULT_INDEX_CONFIG.languages as SupportedLanguage[]),
    maxFileSizeBytes: config.maxFileSizeBytes ?? DEFAULT_INDEX_CONFIG.maxFileSizeBytes!,
    buildTrigrams: config.buildTrigrams ?? DEFAULT_INDEX_CONFIG.buildTrigrams!,
    buildPrefixes: config.buildPrefixes ?? DEFAULT_INDEX_CONFIG.buildPrefixes!,
    buildNormalized: config.buildNormalized ?? DEFAULT_INDEX_CONFIG.buildNormalized!,
    resumeFrom: config.resumeFrom,
    onProgress: config.onProgress,
    verbose: config.verbose ?? DEFAULT_INDEX_CONFIG.verbose!,
  };

  const startTime = Date.now();
  let totalFilesWritten = 0;
  let totalBytesWritten = 0;

  const languageStats: Record<SupportedLanguage, LanguageIndexStats> = {} as any;

  // Initialize stats for each language
  for (const lang of options.languages) {
    languageStats[lang] = {
      language: lang,
      totalEntities: 0,
      totalLabels: 0,
      totalAliases: 0,
      trigrams: { files: 0, totalEntries: 0, uniqueTrigrams: 0, sizeBytes: 0 },
      prefixes: { files: 0, totalEntries: 0, uniquePrefixes: 0, sizeBytes: 0 },
      normalized: { files: 0, totalEntries: 0, uniqueLabels: 0, sizeBytes: 0 },
    };
  }

  console.log('='.repeat(60));
  console.log('Wikidata Search Index Builder');
  console.log('='.repeat(60));
  console.log(`Input:          ${inputDir}`);
  console.log(`Output:         ${outputDir}`);
  console.log(`Languages:      ${options.languages.join(', ')}`);
  console.log(`Max File Size:  ${formatBytes(options.maxFileSizeBytes)}`);
  console.log(`Build Trigrams: ${options.buildTrigrams}`);
  console.log(`Build Prefixes: ${options.buildPrefixes}`);
  console.log(`Build Normalized: ${options.buildNormalized}`);
  console.log('='.repeat(60));
  console.log('');

  await mkdir(outputDir, { recursive: true });

  // Process each language separately to manage memory
  for (const lang of options.languages) {
    console.log(`\nProcessing ${LANGUAGE_CONFIG[lang].name} (${lang})...`);
    const langStartTime = Date.now();

    // Create buffers for this language
    const trigramBuffer = options.buildTrigrams
      ? new TrigramBuffer({
          outputDir,
          language: lang,
          maxFileSizeBytes: options.maxFileSizeBytes,
          onFlush: (partition, count, bytes) => {
            if (options.verbose) {
              console.log(`  Trigram ${partition}: ${count.toLocaleString()} entries (${formatBytes(bytes)})`);
            }
          },
        })
      : null;

    const prefixBuffer = options.buildPrefixes
      ? new PrefixBuffer({
          outputDir,
          language: lang,
          maxFileSizeBytes: options.maxFileSizeBytes,
          onFlush: (partition, count, bytes) => {
            if (options.verbose) {
              console.log(`  Prefix ${partition}: ${count.toLocaleString()} entries (${formatBytes(bytes)})`);
            }
          },
        })
      : null;

    const normalizedBuffer = options.buildNormalized
      ? new NormalizedBuffer({
          outputDir,
          language: lang,
          maxFileSizeBytes: options.maxFileSizeBytes,
          onFlush: (count, bytes) => {
            if (options.verbose) {
              console.log(`  Normalized: ${count.toLocaleString()} entries (${formatBytes(bytes)})`);
            }
          },
        })
      : null;

    let entitiesProcessed = 0;
    let labelsIndexed = 0;
    let aliasesIndexed = 0;

    // Stream through entities
    const entityStream = streamIndexableEntities(inputDir, {
      onProgress: (processed) => {
        const elapsed = Date.now() - langStartTime;
        const rate = processed / (elapsed / 1000);
        console.log(
          `  Progress: ${processed.toLocaleString()} entities | ` +
          `${Math.round(rate).toLocaleString()}/s`
        );
      },
    });

    for await (const entity of entityStream) {
      // Check if entity has label in this language
      if (!entity.labels[lang]) continue;

      entitiesProcessed++;
      labelsIndexed++;
      aliasesIndexed += (entity.aliases[lang] ?? []).length;

      // Add to buffers
      if (trigramBuffer) {
        await trigramBuffer.addEntity(entity);
      }
      if (prefixBuffer) {
        await prefixBuffer.addEntity(entity);
      }
      if (normalizedBuffer) {
        await normalizedBuffer.addEntity(entity);
      }
    }

    // Flush remaining
    if (trigramBuffer) {
      await trigramBuffer.flushAll();
      const stats = trigramBuffer.getStats();
      languageStats[lang].trigrams = {
        files: stats.filesWritten,
        totalEntries: stats.totalEntries,
        uniqueTrigrams: stats.uniqueTrigrams,
        sizeBytes: stats.bytesWritten,
      };
      totalFilesWritten += stats.filesWritten;
      totalBytesWritten += stats.bytesWritten;
    }

    if (prefixBuffer) {
      await prefixBuffer.flushAll();
      const stats = prefixBuffer.getStats();
      languageStats[lang].prefixes = {
        files: stats.filesWritten,
        totalEntries: stats.totalEntries,
        uniquePrefixes: stats.uniquePrefixes,
        sizeBytes: stats.bytesWritten,
      };
      totalFilesWritten += stats.filesWritten;
      totalBytesWritten += stats.bytesWritten;
    }

    if (normalizedBuffer) {
      await normalizedBuffer.flushAll();
      const stats = normalizedBuffer.getStats();
      languageStats[lang].normalized = {
        files: stats.filesWritten,
        totalEntries: stats.totalEntries,
        uniqueLabels: stats.uniqueLabels,
        sizeBytes: stats.bytesWritten,
      };
      totalFilesWritten += stats.filesWritten;
      totalBytesWritten += stats.bytesWritten;
    }

    languageStats[lang].totalEntities = entitiesProcessed;
    languageStats[lang].totalLabels = labelsIndexed;
    languageStats[lang].totalAliases = aliasesIndexed;

    const langDuration = Date.now() - langStartTime;
    console.log(
      `  Completed ${LANGUAGE_CONFIG[lang].name}: ` +
      `${entitiesProcessed.toLocaleString()} entities, ` +
      `${labelsIndexed.toLocaleString()} labels in ${formatDuration(langDuration)}`
    );
  }

  // Generate manifest
  const manifest: IndexManifest = {
    version: new Date().toISOString().split('T')[0],
    generatedAt: new Date().toISOString(),
    totalSizeBytes: totalBytesWritten,
    totalFiles: totalFilesWritten,
    languages: languageStats,
    config: {
      maxFileSizeBytes: options.maxFileSizeBytes,
      prefixMinLength: 1,
      prefixMaxLength: 10,
      maxEntriesPerPrefix: 100,
    },
  };

  // Write manifest
  const manifestPath = join(outputDir, 'manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  const totalDuration = Date.now() - startTime;

  console.log('\n' + '='.repeat(60));
  console.log('Index Build Complete');
  console.log('='.repeat(60));
  console.log(`Duration:     ${formatDuration(totalDuration)}`);
  console.log(`Total Files:  ${totalFilesWritten.toLocaleString()}`);
  console.log(`Total Size:   ${formatBytes(totalBytesWritten)}`);
  console.log('');
  console.log('By Language:');

  for (const lang of options.languages) {
    const stats = languageStats[lang];
    const langBytes = stats.trigrams.sizeBytes + stats.prefixes.sizeBytes + stats.normalized.sizeBytes;
    console.log(
      `  ${lang.padEnd(4)} ${stats.totalEntities.toLocaleString().padStart(12)} entities  ` +
      `${(stats.trigrams.files + stats.prefixes.files + stats.normalized.files).toString().padStart(5)} files  ` +
      `${formatBytes(langBytes).padStart(10)}`
    );
  }

  console.log('='.repeat(60));
  console.log(`Manifest: ${manifestPath}`);

  return manifest;
}

// =============================================================================
// CLI Argument Parsing
// =============================================================================

interface CLIOptions {
  command: 'build' | 'search' | 'stats' | 'validate' | 'help';
  inputDir?: string;
  outputDir?: string;
  query?: string;
  languages?: SupportedLanguage[];
  limit?: number;
  maxFileSizeMB?: number;
  noTrigrams?: boolean;
  noPrefixes?: boolean;
  noNormalized?: boolean;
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
    maxFileSizeMB: 25,
    languages: ['en'],
    limit: 10,
  };

  switch (command) {
    case 'build':
      if (args.length < 3) {
        console.error('Usage: build <input-dir> <output-dir> [options]');
        process.exit(1);
      }
      options.inputDir = args[1];
      options.outputDir = args[2];
      break;

    case 'search':
      if (args.length < 3) {
        console.error('Usage: search <index-dir> <query> [options]');
        process.exit(1);
      }
      options.inputDir = args[1];
      options.query = args[2];
      break;

    case 'stats':
    case 'validate':
      if (args.length < 2) {
        console.error(`Usage: ${command} <index-dir>`);
        process.exit(1);
      }
      options.inputDir = args[1];
      break;
  }

  // Parse options
  for (let i = command === 'build' ? 3 : 2; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--languages':
      case '-l':
        options.languages = args[++i].split(',') as SupportedLanguage[];
        break;
      case '--limit':
        options.limit = parseInt(args[++i], 10);
        break;
      case '--max-file-size':
        options.maxFileSizeMB = parseInt(args[++i], 10);
        break;
      case '--no-trigrams':
        options.noTrigrams = true;
        break;
      case '--no-prefixes':
        options.noPrefixes = true;
        break;
      case '--no-normalized':
        options.noNormalized = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
    }
  }

  return options;
}

function printHelp(): void {
  console.log(`
Wikidata Search Index Builder

Commands:
  build <input> <output>     Build search indexes from partitioned data
  search <index> <query>     Test search against built indexes
  stats <index>              Show index statistics
  validate <index>           Validate index integrity
  help                       Show this help message

Build Options:
  --languages, -l <list>     Languages to index (comma-separated, default: en)
  --max-file-size <MB>       Maximum file size in MB (default: 25)
  --no-trigrams              Don't build trigram index
  --no-prefixes              Don't build prefix index
  --no-normalized            Don't build normalized index
  --verbose, -v              Enable verbose logging

Search Options:
  --languages, -l <list>     Languages to search (default: en)
  --limit <n>                Maximum results (default: 10)

Available Languages:
  ${SUPPORTED_LANGUAGES.join(', ')}

Examples:
  # Build English index only
  npx tsx indexes/cli.ts build ./partitioned ./indexes

  # Build multi-language index
  npx tsx indexes/cli.ts build ./partitioned ./indexes -l en,de,fr

  # Test search
  npx tsx indexes/cli.ts search ./indexes "Douglas Adams"

  # Show statistics
  npx tsx indexes/cli.ts stats ./indexes
`);
}

// =============================================================================
// Commands
// =============================================================================

async function runBuild(options: CLIOptions): Promise<void> {
  if (!options.inputDir || !options.outputDir) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  if (!existsSync(options.inputDir)) {
    console.error(`Input directory not found: ${options.inputDir}`);
    process.exit(1);
  }

  await buildIndexes(options.inputDir, options.outputDir, {
    languages: options.languages,
    maxFileSizeBytes: (options.maxFileSizeMB ?? 25) * 1024 * 1024,
    buildTrigrams: !options.noTrigrams,
    buildPrefixes: !options.noPrefixes,
    buildNormalized: !options.noNormalized,
    verbose: options.verbose,
  });
}

async function runSearch(options: CLIOptions): Promise<void> {
  if (!options.inputDir || !options.query) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  const loader = new IndexLoader(options.inputDir);
  const lang = options.languages?.[0] ?? 'en';

  console.log(`Searching for "${options.query}" in ${lang}...\n`);

  const results = await search(loader, options.query, {
    language: lang,
    limit: options.limit ?? 10,
  });

  if (results.length === 0) {
    console.log('No results found.');
    return;
  }

  console.log(`Found ${results.length} results:\n`);
  for (const result of results) {
    console.log(`  ${result.qid.padEnd(12)} ${result.label || '(no label)'}`);
    if (result.description) {
      console.log(`  ${''.padEnd(12)} ${result.description}`);
    }
    console.log(`  ${''.padEnd(12)} Score: ${result.score.toFixed(3)} (${result.matchType})`);
    console.log('');
  }
}

async function runStats(options: CLIOptions): Promise<void> {
  if (!options.inputDir) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  const manifestPath = join(options.inputDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    console.error('Manifest not found. Is this a valid index directory?');
    process.exit(1);
  }

  const content = await readFile(manifestPath, 'utf-8');
  const manifest = JSON.parse(content) as IndexManifest;

  console.log('='.repeat(60));
  console.log('Search Index Statistics');
  console.log('='.repeat(60));
  console.log(`Version:      ${manifest.version}`);
  console.log(`Generated:    ${manifest.generatedAt}`);
  console.log(`Total Files:  ${manifest.totalFiles.toLocaleString()}`);
  console.log(`Total Size:   ${formatBytes(manifest.totalSizeBytes)}`);
  console.log('');
  console.log('By Language:');
  console.log('-'.repeat(60));

  for (const [lang, stats] of Object.entries(manifest.languages)) {
    const totalBytes = stats.trigrams.sizeBytes + stats.prefixes.sizeBytes + stats.normalized.sizeBytes;
    const totalFiles = stats.trigrams.files + stats.prefixes.files + stats.normalized.files;

    console.log(`\n  ${LANGUAGE_CONFIG[lang as SupportedLanguage]?.name || lang}:`);
    console.log(`    Entities:   ${stats.totalEntities.toLocaleString()}`);
    console.log(`    Labels:     ${stats.totalLabels.toLocaleString()}`);
    console.log(`    Aliases:    ${stats.totalAliases.toLocaleString()}`);
    console.log(`    Total Size: ${formatBytes(totalBytes)}`);
    console.log('');
    console.log(`    Trigrams:   ${stats.trigrams.files} files, ${stats.trigrams.uniqueTrigrams.toLocaleString()} unique`);
    console.log(`    Prefixes:   ${stats.prefixes.files} files, ${stats.prefixes.uniquePrefixes.toLocaleString()} unique`);
    console.log(`    Normalized: ${stats.normalized.files} files, ${stats.normalized.uniqueLabels.toLocaleString()} unique`);
  }

  console.log('');
  console.log('='.repeat(60));
}

async function runValidate(options: CLIOptions): Promise<void> {
  if (!options.inputDir) {
    console.error('Missing required arguments');
    process.exit(1);
  }

  console.log(`Validating index at ${options.inputDir}...`);

  const result = await validateIndex(options.inputDir);

  if (result.valid) {
    console.log('\nIndex is valid.');
  } else {
    console.log('\nIndex validation failed:');
    for (const error of result.errors) {
      console.log(`  - ${error}`);
    }
    process.exit(1);
  }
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
    case 'search':
      await runSearch(options);
      break;
    case 'stats':
      await runStats(options);
      break;
    case 'validate':
      await runValidate(options);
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
