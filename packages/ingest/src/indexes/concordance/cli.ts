#!/usr/bin/env node
/**
 * Concordance Builder CLI
 *
 * Command-line tool for building and querying cross-reference concordance indexes.
 *
 * Usage:
 *   npx tsx src/indexes/concordance/cli.ts build [options]
 *   npx tsx src/indexes/concordance/cli.ts query <type> <id>
 *   npx tsx src/indexes/concordance/cli.ts stats
 */

import { parseArgs } from 'node:util'
import { resolve, join } from 'node:path'
import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'

import { ConcordanceBuilder, loadOvertureSpatialIndex, buildGeoNamesOvertureConcordance } from './builder.js'
import { ConcordanceQueryClient, createConcordanceClient } from './query.js'
import type { ConcordanceManifest, ConcordanceBuildProgress } from './types.js'

/**
 * Format bytes as human readable string
 */
function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let unitIndex = 0
  let value = bytes

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex++
  }

  return `${value.toFixed(1)} ${units[unitIndex]}`
}

/**
 * Format duration in seconds
 */
function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds.toFixed(0)}s`
  }
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}m ${secs}s`
  }
  const hours = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${mins}m`
}

/**
 * Progress reporter
 */
class ProgressReporter {
  private lastPhase = ''
  private spinnerChars = ['|', '/', '-', '\\']
  private spinnerIndex = 0
  private interval: NodeJS.Timeout | null = null
  private lastMessage = ''

  constructor() {
    this.startSpinner()
  }

  private startSpinner(): void {
    this.interval = setInterval(() => {
      if (this.lastMessage) {
        this.spinnerIndex = (this.spinnerIndex + 1) % this.spinnerChars.length
        this.render()
      }
    }, 100)
  }

  private render(): void {
    const spinner = this.spinnerChars[this.spinnerIndex]
    process.stdout.write(`\r${spinner} ${this.lastMessage}`)
  }

  report(progress: ConcordanceBuildProgress): void {
    if (progress.phase !== this.lastPhase) {
      if (this.lastPhase) {
        process.stdout.write('\n')
      }
      this.lastPhase = progress.phase
    }

    let message = `[${progress.phase}] `
    message += `Processed: ${progress.processed.toLocaleString()} | `
    message += `Matched: ${progress.matched.toLocaleString()} | `
    message += `Rate: ${Math.round(progress.rate).toLocaleString()}/s`

    if (progress.etaSeconds) {
      message += ` | ETA: ${formatDuration(progress.etaSeconds)}`
    }

    if (progress.currentId) {
      message += ` | Current: ${progress.currentId}`
    }

    this.lastMessage = message
    this.render()
  }

  complete(message: string): void {
    process.stdout.write(`\r✓ ${message}\n`)
    this.lastMessage = ''
  }

  error(message: string): void {
    process.stdout.write(`\r✗ ${message}\n`)
    this.lastMessage = ''
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval)
      this.interval = null
    }
    if (this.lastMessage) {
      process.stdout.write('\n')
    }
  }
}

/**
 * Build command - builds concordance indexes
 */
async function buildCommand(options: {
  wikidataPath: string
  outputDir: string
  geonamesDir?: string
  overtureDir?: string
  maxFileSizeMB: number
  minConfidence: number
  maxDistanceMeters: number
  skipOverture: boolean
  resume: boolean
}): Promise<void> {
  const reporter = new ProgressReporter()
  const startTime = Date.now()

  try {
    console.log('='.repeat(60))
    console.log('Concordance Index Builder')
    console.log('='.repeat(60))
    console.log(`Wikidata:     ${options.wikidataPath}`)
    console.log(`Output:       ${options.outputDir}`)
    if (options.geonamesDir) {
      console.log(`GeoNames:     ${options.geonamesDir}`)
    }
    if (options.overtureDir && !options.skipOverture) {
      console.log(`Overture:     ${options.overtureDir}`)
    }
    console.log(`Max File:     ${options.maxFileSizeMB} MB`)
    console.log(`Min Conf:     ${options.minConfidence}`)
    console.log(`Max Dist:     ${options.maxDistanceMeters} m`)
    console.log('='.repeat(60))
    console.log('')

    // Initialize builder
    const builder = new ConcordanceBuilder({
      outputDir: options.outputDir,
      wikidataPath: options.wikidataPath,
      geonamesDir: options.geonamesDir,
      overtureDir: options.overtureDir,
      maxFileSizeBytes: options.maxFileSizeMB * 1024 * 1024,
      minConfidence: options.minConfidence,
      maxDistanceMeters: options.maxDistanceMeters,
      resume: options.resume,
      onProgress: (progress) => reporter.report(progress),
    })

    await builder.init()

    // Note: In a real implementation, we would stream entities from the Wikidata dump
    // For now, this is a placeholder showing the expected usage pattern
    console.log('\nNote: This CLI requires a Wikidata entity stream to be provided.')
    console.log('In production, use the builder programmatically with streamEntities():')
    console.log('')
    console.log('  import { streamEntities } from "@wiki.org.ai/ingest"')
    console.log('  import { ConcordanceBuilder } from "./builder.js"')
    console.log('')
    console.log('  const builder = new ConcordanceBuilder(config)')
    console.log('  await builder.init()')
    console.log('')
    console.log('  for await (const entity of streamEntities({ filePath })) {')
    console.log('    await builder.processEntity(entity)')
    console.log('  }')
    console.log('')
    console.log('  const manifest = await builder.finalize()')
    console.log('')

    // Show what would be built
    console.log('Concordance types that will be built:')
    console.log('  1. Wikidata <-> GeoNames (P1566) - ~10M rows')
    console.log('  2. Wikidata <-> OSM (P402, P11693) - ~1.5M rows')
    if (!options.skipOverture && options.overtureDir) {
      console.log('  3. Wikidata <-> Overture (coordinate + name matching)')
      console.log('  4. GeoNames <-> Overture (coordinate + name matching)')
    }

    reporter.complete('Build setup complete')

  } finally {
    reporter.stop()
  }

  const elapsed = (Date.now() - startTime) / 1000
  console.log(`\nCompleted in ${formatDuration(elapsed)}`)
}

/**
 * Query command - lookup concordances
 */
async function queryCommand(options: {
  concordanceDir: string
  type: string
  id: string
}): Promise<void> {
  const client = createConcordanceClient({
    concordanceDir: options.concordanceDir,
    useCache: true,
  })

  await client.init()

  console.log(`\nQuerying ${options.type} -> ID: ${options.id}\n`)

  let result: any

  switch (options.type) {
    case 'qid-geonames':
      result = await client.qidToGeoNames(options.id)
      break
    case 'geonames-qid':
      result = await client.geoNamesToQid(parseInt(options.id, 10))
      break
    case 'qid-overture':
      result = await client.qidToOverture(options.id)
      break
    case 'overture-qid':
      result = await client.overtureToQid(options.id)
      break
    case 'qid-osm':
      result = await client.qidToOsm(options.id)
      break
    case 'osm-qid':
      result = await client.osmToQid(parseInt(options.id, 10))
      break
    case 'geonames-overture':
      result = await client.geoNamesToOverture(parseInt(options.id, 10))
      break
    case 'overture-geonames':
      result = await client.overtureToGeoNames(options.id)
      break
    case 'qid-all':
      const all = await client.getAllForQid(options.id)
      console.log('GeoNames:', all.geonames)
      console.log('Overture:', all.overture)
      console.log('OSM:', all.osm)
      console.log(`\nQuery time: N/A (multiple queries)`)
      return
    default:
      console.error(`Unknown query type: ${options.type}`)
      console.error('Valid types: qid-geonames, geonames-qid, qid-overture, overture-qid, qid-osm, osm-qid, geonames-overture, overture-geonames, qid-all')
      process.exit(1)
  }

  if (result.records.length === 0) {
    console.log('No matches found.')
  } else {
    console.log('Results:')
    for (const record of result.records) {
      console.log(JSON.stringify(record, null, 2))
    }
  }

  console.log(`\nQuery time: ${result.queryTimeMs}ms (cached: ${result.cached})`)
}

/**
 * Stats command - show concordance statistics
 */
async function statsCommand(options: {
  concordanceDir: string
}): Promise<void> {
  const manifestPath = join(options.concordanceDir, 'manifest.json')

  if (!existsSync(manifestPath)) {
    console.error(`Manifest not found: ${manifestPath}`)
    process.exit(1)
  }

  const content = await readFile(manifestPath, 'utf-8')
  const manifest: ConcordanceManifest = JSON.parse(content)

  console.log('='.repeat(60))
  console.log('Concordance Index Statistics')
  console.log('='.repeat(60))
  console.log(`Generated:    ${manifest.generatedAt}`)
  console.log(`Version:      ${manifest.version}`)
  console.log('')

  console.log('Concordance Counts:')
  console.log(`  Wikidata <-> GeoNames:  ${manifest.counts.wikidataGeonames.toLocaleString()}`)
  console.log(`  Wikidata <-> Overture:  ${manifest.counts.wikidataOverture.toLocaleString()}`)
  console.log(`  GeoNames <-> Overture:  ${manifest.counts.geonamesOverture.toLocaleString()}`)
  console.log(`  Wikidata <-> OSM:       ${manifest.counts.wikidataOsm.toLocaleString()}`)
  console.log('')

  console.log('File Information:')

  // Wikidata-GeoNames
  console.log(`\n  Wikidata <-> GeoNames:`)
  console.log(`    File: ${manifest.files.wikidataGeonames.path}`)
  console.log(`    Count: ${manifest.files.wikidataGeonames.count.toLocaleString()}`)
  console.log(`    Size: ${formatBytes(manifest.files.wikidataGeonames.sizeBytes)}`)

  // Wikidata-Overture
  console.log(`\n  Wikidata <-> Overture:`)
  console.log(`    By QID partitions: ${manifest.files.wikidataOverture.byQid.length}`)
  console.log(`    By Overture partitions: ${manifest.files.wikidataOverture.byOverture.length}`)
  console.log(`    Total count: ${manifest.files.wikidataOverture.totalCount.toLocaleString()}`)
  console.log(`    Total size: ${formatBytes(manifest.files.wikidataOverture.totalSizeBytes)}`)

  // GeoNames-Overture
  console.log(`\n  GeoNames <-> Overture:`)
  console.log(`    File: ${manifest.files.geonamesOverture.path}`)
  console.log(`    Count: ${manifest.files.geonamesOverture.count.toLocaleString()}`)
  console.log(`    Size: ${formatBytes(manifest.files.geonamesOverture.sizeBytes)}`)

  // Wikidata-OSM
  console.log(`\n  Wikidata <-> OSM:`)
  console.log(`    File: ${manifest.files.wikidataOsm.path}`)
  console.log(`    Count: ${manifest.files.wikidataOsm.count.toLocaleString()}`)
  console.log(`    Size: ${formatBytes(manifest.files.wikidataOsm.sizeBytes)}`)

  // Calculate totals
  const totalCount =
    manifest.counts.wikidataGeonames +
    manifest.counts.wikidataOverture +
    manifest.counts.geonamesOverture +
    manifest.counts.wikidataOsm

  const totalSize =
    manifest.files.wikidataGeonames.sizeBytes +
    manifest.files.wikidataOverture.totalSizeBytes +
    manifest.files.geonamesOverture.sizeBytes +
    manifest.files.wikidataOsm.sizeBytes

  console.log('')
  console.log('='.repeat(60))
  console.log(`Total concordances: ${totalCount.toLocaleString()}`)
  console.log(`Total size: ${formatBytes(totalSize)}`)
  console.log('='.repeat(60))
}

/**
 * Print usage
 */
function printUsage(): void {
  console.log(`
Concordance Index Builder & Query Tool

Usage:
  concordance build [options]      Build concordance indexes
  concordance query <type> <id>    Query concordances
  concordance stats                Show index statistics

Build Options:
  --wikidata <path>      Path to Wikidata dump or partition directory (required)
  --output <path>        Output directory (default: ./data/concordances)
  --geonames <path>      GeoNames data directory (optional)
  --overture <path>      Overture data directory (optional)
  --max-file-size <MB>   Maximum file size in MB (default: 25)
  --min-confidence <n>   Minimum confidence for fuzzy matches (default: 0.8)
  --max-distance <m>     Maximum distance for coordinate matching (default: 100)
  --skip-overture        Skip Overture concordance building
  --no-resume            Don't resume from checkpoint

Query Options:
  --concordance <path>   Concordance directory (default: ./data/concordances)

Query Types:
  qid-geonames           Wikidata QID -> GeoNames ID
  geonames-qid           GeoNames ID -> Wikidata QID
  qid-overture           Wikidata QID -> Overture ID
  overture-qid           Overture ID -> Wikidata QID
  qid-osm                Wikidata QID -> OSM IDs
  osm-qid                OSM ID -> Wikidata QID
  geonames-overture      GeoNames ID -> Overture ID
  overture-geonames      Overture ID -> GeoNames ID
  qid-all                All concordances for a QID

Examples:
  # Build concordances from Wikidata dump
  concordance build --wikidata ./data/wikidata/latest-all.json.gz

  # Query GeoNames ID for New York City (Q60)
  concordance query qid-geonames Q60

  # Query all concordances for Q60
  concordance query qid-all Q60

  # Show statistics
  concordance stats
`)
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      wikidata: { type: 'string' },
      output: { type: 'string', default: './data/concordances' },
      geonames: { type: 'string' },
      overture: { type: 'string' },
      concordance: { type: 'string', default: './data/concordances' },
      'max-file-size': { type: 'string', default: '25' },
      'min-confidence': { type: 'string', default: '0.8' },
      'max-distance': { type: 'string', default: '100' },
      'skip-overture': { type: 'boolean', default: false },
      'no-resume': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
    },
  })

  if (values.help || positionals.length === 0) {
    printUsage()
    process.exit(0)
  }

  const command = positionals[0]

  try {
    switch (command) {
      case 'build':
        if (!values.wikidata) {
          console.error('Error: --wikidata path is required for build command')
          process.exit(1)
        }
        await buildCommand({
          wikidataPath: resolve(values.wikidata),
          outputDir: resolve(values.output as string),
          geonamesDir: values.geonames ? resolve(values.geonames) : undefined,
          overtureDir: values.overture ? resolve(values.overture) : undefined,
          maxFileSizeMB: parseInt(values['max-file-size'] as string, 10),
          minConfidence: parseFloat(values['min-confidence'] as string),
          maxDistanceMeters: parseInt(values['max-distance'] as string, 10),
          skipOverture: values['skip-overture'] as boolean,
          resume: !values['no-resume'],
        })
        break

      case 'query':
        if (positionals.length < 3) {
          console.error('Error: query command requires <type> and <id> arguments')
          process.exit(1)
        }
        await queryCommand({
          concordanceDir: resolve(values.concordance as string),
          type: positionals[1],
          id: positionals[2],
        })
        break

      case 'stats':
        await statsCommand({
          concordanceDir: resolve(values.concordance as string),
        })
        break

      default:
        console.error(`Unknown command: ${command}`)
        printUsage()
        process.exit(1)
    }
  } catch (error) {
    console.error('\nError:', error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

main()
