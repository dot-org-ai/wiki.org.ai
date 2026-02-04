#!/usr/bin/env node
/**
 * Wikidata Partitioned Loader CLI
 *
 * Streams the Wikidata JSON dump into partitioned output files
 * optimized for Cloudflare Workers (25MB file size limit).
 *
 * Usage:
 *   npx tsx cli.ts ingest <dump-file> <output-dir> [options]
 *   npx tsx cli.ts download [options]
 *   npx tsx cli.ts manifest <output-dir> [options]
 *   npx tsx cli.ts convert <output-dir> [options]
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { WIKIDATA_DUMPS, downloadDump, formatBytes, formatDuration, getAvailableDumps, } from './download.js';
import { streamEntities } from './stream.js';
import { PartitionManager, PropertyBuffer, saveCheckpoint, loadCheckpoint, deleteCheckpoint, } from './partition.js';
import { generateConversionScript, getFileStats } from './parquet.js';
import { generateManifest, writeManifest, formatManifestReport, } from './manifest.js';
import { PARTITION_CONFIG, } from './types.js';
function parseArgs() {
    const args = process.argv.slice(2);
    if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
        printHelp();
        process.exit(0);
    }
    const command = args[0];
    const options = {
        command,
        verbose: false,
        resume: true,
        maxFileSizeMB: 25,
        batchSize: 10000,
    };
    // Parse positional args based on command
    switch (command) {
        case 'ingest':
            if (args.length < 3) {
                console.error('Usage: ingest <dump-file> <output-dir> [options]');
                process.exit(1);
            }
            options.inputPath = args[1];
            options.outputDir = args[2];
            break;
        case 'download':
            options.outputDir = args[1] || './data';
            break;
        case 'manifest':
        case 'convert':
        case 'stats':
            if (args.length < 2) {
                console.error(`Usage: ${command} <output-dir> [options]`);
                process.exit(1);
            }
            options.outputDir = args[1];
            break;
    }
    // Parse options
    for (let i = command === 'ingest' ? 3 : 2; i < args.length; i++) {
        const arg = args[i];
        switch (arg) {
            case '--version':
            case '-v':
                options.version = args[++i];
                break;
            case '--max-file-size':
                options.maxFileSizeMB = parseInt(args[++i], 10);
                break;
            case '--batch-size':
                options.batchSize = parseInt(args[++i], 10);
                break;
            case '--max-items':
                options.maxItems = parseInt(args[++i], 10);
                break;
            case '--no-resume':
                options.resume = false;
                break;
            case '--verbose':
                options.verbose = true;
                break;
            case '--decompress':
                options.decompress = true;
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
function printHelp() {
    console.log(`
Wikidata Partitioned Loader

Commands:
  ingest <dump> <output>    Process dump file into partitioned output
  download [output-dir]     Download latest Wikidata dump
  manifest <output-dir>     Generate manifest.json for existing files
  convert <output-dir>      Generate DuckDB conversion script
  stats <output-dir>        Show statistics for output files
  help                      Show this help message

Ingest Options:
  --version <date>          Dump version (default: today's date)
  --max-file-size <MB>      Maximum file size in MB (default: 25)
  --batch-size <n>          Entities per batch (default: 10000)
  --max-items <n>           Maximum items to process (for testing)
  --no-resume               Don't resume from checkpoint
  --verbose                 Enable verbose logging

Download Options:
  --decompress              Decompress while downloading

Examples:
  # Process full dump
  npx tsx cli.ts ingest ./latest-all.json.gz ./output --verbose

  # Test with limited items
  npx tsx cli.ts ingest ./latest-all.json.gz ./output --max-items 100000

  # Download latest dump
  npx tsx cli.ts download ./data

  # Generate manifest after processing
  npx tsx cli.ts manifest ./output --version 2026-01-21
`);
}
// =============================================================================
// Ingest Command
// =============================================================================
async function runIngest(options) {
    const { inputPath, outputDir, version, verbose } = options;
    if (!inputPath || !outputDir || !version) {
        console.error('Missing required arguments');
        process.exit(1);
    }
    // Validate input file
    if (!existsSync(inputPath)) {
        console.error(`Error: Input file not found: ${inputPath}`);
        process.exit(1);
    }
    // Create output directory
    await mkdir(outputDir, { recursive: true });
    console.log('='.repeat(60));
    console.log('Wikidata Partitioned Loader');
    console.log('='.repeat(60));
    console.log(`Input:          ${inputPath}`);
    console.log(`Output:         ${outputDir}`);
    console.log(`Version:        ${version}`);
    console.log(`Max File Size:  ${options.maxFileSizeMB} MB`);
    console.log(`Batch Size:     ${options.batchSize?.toLocaleString()}`);
    if (options.maxItems) {
        console.log(`Max Items:      ${options.maxItems.toLocaleString()}`);
    }
    console.log('='.repeat(60));
    console.log('');
    // Check for checkpoint
    let startOffset = 0;
    const checkpoint = options.resume ? await loadCheckpoint(outputDir) : null;
    if (checkpoint) {
        console.log(`Resuming from checkpoint: ${checkpoint.entitiesProcessed.toLocaleString()} entities processed`);
        console.log(`Last entity: ${checkpoint.lastEntityId}`);
        startOffset = checkpoint.entitiesProcessed;
        console.log('');
    }
    // Initialize partition manager
    const maxFileSizeBytes = (options.maxFileSizeMB ?? 25) * 1024 * 1024;
    const partitionManager = new PartitionManager({
        outputDir,
        maxFileSizeBytes,
        onFlush: (partition, subIndex, count, bytes) => {
            if (verbose) {
                console.log(`  Wrote ${partition}/${subIndex.toString().padStart(4, '0')}: ${count.toLocaleString()} items (${formatBytes(bytes)})`);
            }
        },
    });
    // Initialize property buffer
    const propertyBuffer = new PropertyBuffer(outputDir);
    // Statistics
    const startTime = Date.now();
    let entitiesProcessed = startOffset;
    let itemsProcessed = 0;
    let propertiesProcessed = 0;
    let lexemesSkipped = 0;
    let lastCheckpointTime = startTime;
    let lastEntityId = '';
    const partitionCounts = {};
    for (const partition of Object.keys(PARTITION_CONFIG)) {
        partitionCounts[partition] = checkpoint?.partitionCounts[partition] ?? 0;
    }
    // Progress reporting
    const reportProgress = (progress) => {
        const elapsed = Date.now() - startTime;
        const rate = progress.processed / (elapsed / 1000);
        const memoryUsage = process.memoryUsage();
        const memoryMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
        // Estimate remaining time
        let eta = 'unknown';
        if (progress.percentComplete && progress.percentComplete > 0) {
            const remaining = (100 - progress.percentComplete) / progress.percentComplete * elapsed;
            eta = formatDuration(remaining);
        }
        console.log(`Progress: ${(entitiesProcessed + progress.processed).toLocaleString()} entities | ` +
            `${Math.round(rate).toLocaleString()}/s | ` +
            `${progress.percentComplete?.toFixed(1) ?? '?'}% | ` +
            `ETA: ${eta} | ` +
            `Mem: ${memoryMB}MB | ` +
            `Current: ${progress.currentId}`);
    };
    // Checkpoint interval (every 5 minutes)
    const checkpointInterval = 5 * 60 * 1000;
    try {
        console.log('Starting ingestion...\n');
        const entityStream = streamEntities({
            filePath: inputPath,
            offset: startOffset,
            limit: options.maxItems,
            onProgress: reportProgress,
            progressInterval: 100000,
        });
        for await (const entity of entityStream) {
            lastEntityId = entity.id;
            if (entity.type === 'item') {
                await partitionManager.addItem(entity);
                itemsProcessed++;
            }
            else if (entity.type === 'property') {
                propertyBuffer.add(entity);
                propertiesProcessed++;
            }
            else if (entity.type === 'lexeme') {
                lexemesSkipped++;
            }
            entitiesProcessed++;
            // Save checkpoint periodically
            const now = Date.now();
            if (now - lastCheckpointTime > checkpointInterval) {
                await saveCheckpoint(outputDir, {
                    lastEntityId,
                    entitiesProcessed,
                    timestamp: new Date().toISOString(),
                    partitionCounts: { ...partitionCounts },
                });
                lastCheckpointTime = now;
                if (verbose) {
                    console.log(`  Checkpoint saved at ${entitiesProcessed.toLocaleString()} entities`);
                }
            }
        }
        // Flush remaining buffers
        console.log('\nFlushing remaining buffers...');
        await partitionManager.flushAll();
        const propsResult = await propertyBuffer.flush();
        // Generate manifest
        console.log('Generating manifest...');
        const manifest = await generateManifest(outputDir, version);
        await writeManifest(manifest, outputDir);
        // Generate conversion script
        console.log('Generating DuckDB conversion script...');
        const conversionScript = await generateConversionScript(outputDir, outputDir);
        await writeFile(join(outputDir, 'convert.sql'), conversionScript);
        // Delete checkpoint on success
        await deleteCheckpoint(outputDir);
        // Print final statistics
        const endTime = Date.now();
        const duration = endTime - startTime;
        const stats = partitionManager.getStats();
        console.log('\n' + '='.repeat(60));
        console.log('Ingestion Complete');
        console.log('='.repeat(60));
        console.log(`Duration:       ${formatDuration(duration)}`);
        console.log(`Entities:       ${entitiesProcessed.toLocaleString()}`);
        console.log(`  Items:        ${itemsProcessed.toLocaleString()}`);
        console.log(`  Properties:   ${propertiesProcessed.toLocaleString()}`);
        console.log(`  Lexemes:      ${lexemesSkipped.toLocaleString()} (skipped)`);
        console.log(`Files Written:  ${stats.totalFiles + 1}`);
        console.log(`Throughput:     ${Math.round(entitiesProcessed / (duration / 1000)).toLocaleString()} entities/s`);
        console.log('');
        console.log('Partition Distribution:');
        for (const [partition, data] of Object.entries(stats.partitions)) {
            if (data.count > 0) {
                console.log(`  ${partition.padEnd(15)} ${data.count.toLocaleString().padStart(12)} items  ` +
                    `${data.files.toString().padStart(5)} files  ` +
                    `${formatBytes(data.bytes).padStart(10)}`);
            }
        }
        console.log('='.repeat(60));
        console.log(`\nManifest written to: ${join(outputDir, 'manifest.json')}`);
        console.log(`Conversion script: ${join(outputDir, 'convert.sql')}`);
        console.log('\nTo convert NDJSON to Parquet, run:');
        console.log(`  duckdb < ${join(outputDir, 'convert.sql')}`);
    }
    catch (error) {
        // Save checkpoint on error
        await saveCheckpoint(outputDir, {
            lastEntityId,
            entitiesProcessed,
            timestamp: new Date().toISOString(),
            partitionCounts: { ...partitionCounts },
        });
        console.error('\nError during ingestion:', error);
        console.error(`Checkpoint saved. Resume with: npx tsx cli.ts ingest ${inputPath} ${outputDir}`);
        process.exit(1);
    }
}
// =============================================================================
// Download Command
// =============================================================================
async function runDownload(options) {
    const outputDir = options.outputDir ?? './data';
    console.log('Wikidata Dump Downloader');
    console.log('='.repeat(60));
    // Get available dumps
    console.log('Fetching available dumps...');
    const dumps = await getAvailableDumps();
    console.log(`Latest dump: ${dumps[0]}`);
    console.log('');
    // Download latest
    const url = WIKIDATA_DUMPS.latestAll;
    console.log(`Downloading: ${url}`);
    console.log(`Output: ${outputDir}`);
    console.log('');
    let lastProgress = 0;
    const result = await downloadDump(url, {
        outputDir,
        decompress: options.decompress,
        onProgress: (downloaded, total, resumed) => {
            const percent = total ? (downloaded / total) * 100 : 0;
            if (percent - lastProgress >= 1 || percent === 100) {
                const resumeNote = resumed ? ' (resumed)' : '';
                console.log(`Progress: ${formatBytes(downloaded)} / ${total ? formatBytes(total) : 'unknown'} ` +
                    `(${percent.toFixed(1)}%)${resumeNote}`);
                lastProgress = percent;
            }
        },
    });
    console.log('');
    console.log('='.repeat(60));
    console.log('Download Complete');
    console.log('='.repeat(60));
    console.log(`File: ${result.filePath}`);
    console.log(`Size: ${formatBytes(result.bytesDownloaded)}`);
    console.log(`Duration: ${formatDuration(result.duration)}`);
    if (result.resumed) {
        console.log(`Resumed: ${formatBytes(result.resumedBytes)}`);
    }
}
// =============================================================================
// Manifest Command
// =============================================================================
async function runManifest(options) {
    const { outputDir, version } = options;
    if (!outputDir || !version) {
        console.error('Missing required arguments');
        process.exit(1);
    }
    console.log('Generating manifest...');
    const manifest = await generateManifest(outputDir, version);
    const manifestPath = await writeManifest(manifest, outputDir);
    console.log('');
    console.log(formatManifestReport(manifest));
    console.log('');
    console.log(`Manifest written to: ${manifestPath}`);
}
// =============================================================================
// Convert Command
// =============================================================================
async function runConvert(options) {
    const { outputDir } = options;
    if (!outputDir) {
        console.error('Missing required arguments');
        process.exit(1);
    }
    console.log('Generating DuckDB conversion script...');
    const script = await generateConversionScript(outputDir, outputDir);
    const scriptPath = join(outputDir, 'convert.sql');
    await writeFile(scriptPath, script);
    console.log(`Script written to: ${scriptPath}`);
    console.log('');
    console.log('To convert NDJSON to Parquet, run:');
    console.log(`  duckdb < ${scriptPath}`);
}
// =============================================================================
// Stats Command
// =============================================================================
async function runStats(options) {
    const { outputDir } = options;
    if (!outputDir) {
        console.error('Missing required arguments');
        process.exit(1);
    }
    console.log('Scanning output directory...');
    const stats = await getFileStats(outputDir);
    console.log('');
    console.log('='.repeat(60));
    console.log('Output Statistics');
    console.log('='.repeat(60));
    console.log(`Total Files:  ${stats.totalFiles.toLocaleString()}`);
    console.log(`Total Size:   ${formatBytes(stats.totalBytes)}`);
    console.log('');
    console.log('By Partition:');
    for (const [partition, data] of Object.entries(stats.filesByPartition).sort((a, b) => b[1].bytes - a[1].bytes)) {
        console.log(`  ${partition.padEnd(15)} ${data.count.toString().padStart(5)} files  ${formatBytes(data.bytes).padStart(10)}`);
    }
    console.log('='.repeat(60));
}
// =============================================================================
// Main
// =============================================================================
async function main() {
    const options = parseArgs();
    switch (options.command) {
        case 'ingest':
            await runIngest(options);
            break;
        case 'download':
            await runDownload(options);
            break;
        case 'manifest':
            await runManifest(options);
            break;
        case 'convert':
            await runConvert(options);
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
//# sourceMappingURL=cli.js.map