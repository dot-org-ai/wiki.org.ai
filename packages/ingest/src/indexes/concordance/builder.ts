/**
 * Concordance Builder
 *
 * Builds cross-reference concordance indexes linking Wikidata entities
 * to GeoNames, Overture, and OSM identifiers.
 */

import { mkdir, writeFile, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { WikidataEntity, Claims, DataValue } from '@wiki.org.ai/types'
import { getLabel } from '@wiki.org.ai/types'

import type {
  ConcordanceBuilderConfig,
  ConcordanceBuildProgress,
  ConcordanceManifest,
  WikidataGeoNamesConcordance,
  WikidataOvertureConcordance,
  WikidataOSMConcordance,
  GeoNamesOvertureConcordance,
  MatchCandidate,
  Coordinate,
  MatchingConfig,
  ConcordancePartitionInfo,
} from './types.js'
import {
  CONCORDANCE_PROPERTIES,
  DEFAULT_MATCHING_CONFIG,
} from './types.js'
import {
  findBestMatches,
  buildSpatialIndex,
  findNearbyCandidates,
} from './matcher.js'

/**
 * Default builder configuration
 */
const DEFAULT_CONFIG: Partial<ConcordanceBuilderConfig> = {
  maxFileSizeBytes: 25 * 1024 * 1024, // 25MB
  minConfidence: 0.8,
  maxDistanceMeters: 100,
  resume: true,
}

/**
 * Extract numeric ID from a Wikidata QID
 */
function qidToNumber(qid: string): number {
  return parseInt(qid.replace(/^Q/, ''), 10)
}

/**
 * Get partition index for a QID (for sharding large files)
 */
function getQidPartition(qid: string, numPartitions: number = 100): number {
  return qidToNumber(qid) % numPartitions
}

/**
 * Get partition index for Overture ID (first 2 hex chars)
 */
function getOverturePartition(overtureId: string): string {
  return overtureId.slice(0, 2).toLowerCase()
}

/**
 * Extract GeoNames ID from entity claims
 */
function extractGeoNamesId(claims: Claims): number | null {
  const geonameClaims = claims[CONCORDANCE_PROPERTIES.geonamesId]
  if (!geonameClaims || geonameClaims.length === 0) return null

  const datavalue = geonameClaims[0].mainsnak.datavalue
  if (!datavalue || datavalue.type !== 'string') return null

  const id = parseInt(datavalue.value as string, 10)
  return isNaN(id) ? null : id
}

/**
 * Extract OSM relation ID from entity claims
 */
function extractOsmRelationId(claims: Claims): number | null {
  const osmClaims = claims[CONCORDANCE_PROPERTIES.osmRelationId]
  if (!osmClaims || osmClaims.length === 0) return null

  const datavalue = osmClaims[0].mainsnak.datavalue
  if (!datavalue || datavalue.type !== 'string') return null

  const id = parseInt(datavalue.value as string, 10)
  return isNaN(id) ? null : id
}

/**
 * Extract OSM node ID from entity claims
 */
function extractOsmNodeId(claims: Claims): number | null {
  const osmClaims = claims[CONCORDANCE_PROPERTIES.osmNodeId]
  if (!osmClaims || osmClaims.length === 0) return null

  const datavalue = osmClaims[0].mainsnak.datavalue
  if (!datavalue || datavalue.type !== 'string') return null

  const id = parseInt(datavalue.value as string, 10)
  return isNaN(id) ? null : id
}

/**
 * Extract coordinate from entity claims
 */
function extractCoordinate(claims: Claims): Coordinate | null {
  const coordClaims = claims[CONCORDANCE_PROPERTIES.coordinate]
  if (!coordClaims || coordClaims.length === 0) return null

  const datavalue = coordClaims[0].mainsnak.datavalue
  if (!datavalue || datavalue.type !== 'globecoordinate') return null

  const value = datavalue.value as { latitude: number; longitude: number }
  return {
    latitude: value.latitude,
    longitude: value.longitude,
  }
}

/**
 * Convert records to NDJSON
 */
function toNDJSON(records: object[]): string {
  return records.map(r => JSON.stringify(r)).join('\n')
}

/**
 * Estimate size of record in bytes
 */
function estimateRecordSize(record: object): number {
  return Buffer.byteLength(JSON.stringify(record))
}

/**
 * Partitioned writer for large concordance files
 */
class PartitionedWriter<T extends object> {
  private partitions: Map<string, T[]> = new Map()
  private partitionSizes: Map<string, number> = new Map()
  private fileIndex: Map<string, number> = new Map()
  private writtenFiles: ConcordancePartitionInfo[] = []

  constructor(
    private outputDir: string,
    private baseFilename: string,
    private getPartitionKey: (record: T) => string,
    private maxFileSizeBytes: number
  ) {}

  async add(record: T): Promise<void> {
    const key = this.getPartitionKey(record)
    const size = estimateRecordSize(record)

    const currentSize = this.partitionSizes.get(key) ?? 0

    // Flush if adding this record would exceed limit
    if (currentSize + size > this.maxFileSizeBytes) {
      await this.flushPartition(key)
    }

    const partition = this.partitions.get(key) ?? []
    partition.push(record)
    this.partitions.set(key, partition)
    this.partitionSizes.set(key, (currentSize % this.maxFileSizeBytes) + size)
  }

  private async flushPartition(key: string): Promise<void> {
    const partition = this.partitions.get(key)
    if (!partition || partition.length === 0) return

    const fileIdx = (this.fileIndex.get(key) ?? 0)
    const filename = `${this.baseFilename}/${key}/${fileIdx.toString().padStart(4, '0')}.ndjson`
    const filepath = join(this.outputDir, filename)

    await mkdir(dirname(filepath), { recursive: true })
    const content = toNDJSON(partition)
    await writeFile(filepath, content)

    const stats = await stat(filepath)

    this.writtenFiles.push({
      path: filename,
      count: partition.length,
      sizeBytes: stats.size,
      prefix: key,
    })

    this.fileIndex.set(key, fileIdx + 1)
    this.partitions.set(key, [])
    this.partitionSizes.set(key, 0)
  }

  async flush(): Promise<ConcordancePartitionInfo[]> {
    for (const key of this.partitions.keys()) {
      await this.flushPartition(key)
    }
    return this.writtenFiles
  }

  getStats(): { totalCount: number; totalFiles: number; totalSizeBytes: number } {
    let totalCount = 0
    let totalSizeBytes = 0
    for (const info of this.writtenFiles) {
      totalCount += info.count
      totalSizeBytes += info.sizeBytes
    }
    return {
      totalCount,
      totalFiles: this.writtenFiles.length,
      totalSizeBytes,
    }
  }
}

/**
 * Simple buffer writer for smaller concordance files
 */
class BufferedWriter<T extends object> {
  private buffer: T[] = []
  private bufferSize = 0
  private fileIndex = 0
  private writtenFiles: ConcordancePartitionInfo[] = []

  constructor(
    private outputDir: string,
    private filename: string,
    private maxFileSizeBytes: number
  ) {}

  async add(record: T): Promise<void> {
    const size = estimateRecordSize(record)

    if (this.bufferSize + size > this.maxFileSizeBytes && this.buffer.length > 0) {
      await this.flush()
    }

    this.buffer.push(record)
    this.bufferSize += size
  }

  async flush(): Promise<ConcordancePartitionInfo[]> {
    if (this.buffer.length === 0) return this.writtenFiles

    const suffix = this.fileIndex > 0 ? `_${this.fileIndex.toString().padStart(4, '0')}` : ''
    const filepath = join(this.outputDir, this.filename.replace('.ndjson', `${suffix}.ndjson`))

    await mkdir(dirname(filepath), { recursive: true })
    const content = toNDJSON(this.buffer)
    await writeFile(filepath, content)

    const stats = await stat(filepath)

    this.writtenFiles.push({
      path: this.filename.replace('.ndjson', `${suffix}.ndjson`),
      count: this.buffer.length,
      sizeBytes: stats.size,
    })

    this.buffer = []
    this.bufferSize = 0
    this.fileIndex++

    return this.writtenFiles
  }

  getStats(): { totalCount: number; totalFiles: number; totalSizeBytes: number } {
    let totalCount = 0
    let totalSizeBytes = 0
    for (const info of this.writtenFiles) {
      totalCount += info.count
      totalSizeBytes += info.sizeBytes
    }
    // Include unflushed buffer
    totalCount += this.buffer.length
    return {
      totalCount,
      totalFiles: this.writtenFiles.length + (this.buffer.length > 0 ? 1 : 0),
      totalSizeBytes,
    }
  }
}

/**
 * Concordance Builder
 *
 * Builds concordance indexes from Wikidata entities and other data sources.
 */
export class ConcordanceBuilder {
  private config: ConcordanceBuilderConfig & typeof DEFAULT_CONFIG
  private matchingConfig: MatchingConfig

  // Writers for each concordance type
  private wikidataGeonamesWriter: BufferedWriter<WikidataGeoNamesConcordance> | null = null
  private wikidataOsmWriter: BufferedWriter<WikidataOSMConcordance> | null = null
  private wikidataOvertureByQidWriter: PartitionedWriter<WikidataOvertureConcordance> | null = null
  private wikidataOvertureByOvertureWriter: PartitionedWriter<WikidataOvertureConcordance> | null = null

  // Statistics
  private stats = {
    wikidataGeonames: 0,
    wikidataOsm: 0,
    wikidataOverture: 0,
    entitiesProcessed: 0,
    startTime: Date.now(),
  }

  constructor(config: ConcordanceBuilderConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config } as ConcordanceBuilderConfig & typeof DEFAULT_CONFIG
    this.matchingConfig = {
      ...DEFAULT_MATCHING_CONFIG,
      maxDistanceMeters: this.config.maxDistanceMeters!,
      minConfidence: this.config.minConfidence!,
    }
  }

  /**
   * Initialize writers
   */
  async init(): Promise<void> {
    const concordanceDir = join(this.config.outputDir, 'concordances')
    await mkdir(concordanceDir, { recursive: true })

    const maxSize = this.config.maxFileSizeBytes!

    this.wikidataGeonamesWriter = new BufferedWriter(
      concordanceDir,
      'wikidata-geonames.ndjson',
      maxSize
    )

    this.wikidataOsmWriter = new BufferedWriter(
      concordanceDir,
      'wikidata-osm.ndjson',
      maxSize
    )

    this.wikidataOvertureByQidWriter = new PartitionedWriter(
      concordanceDir,
      'wikidata-overture/by-qid',
      (r) => getQidPartition(r.qid, 100).toString().padStart(4, '0'),
      maxSize
    )

    this.wikidataOvertureByOvertureWriter = new PartitionedWriter(
      concordanceDir,
      'wikidata-overture/by-overture',
      (r) => getOverturePartition(r.overtureId),
      maxSize
    )
  }

  /**
   * Process a Wikidata entity for concordances
   */
  async processEntity(entity: WikidataEntity): Promise<void> {
    if (entity.type !== 'item') return

    this.stats.entitiesProcessed++

    // Extract GeoNames concordance (P1566)
    const geonamesId = extractGeoNamesId(entity.claims)
    if (geonamesId !== null) {
      const record: WikidataGeoNamesConcordance = {
        qid: entity.id,
        geonamesId,
        method: 'property',
        confidence: 1.0,
      }
      await this.wikidataGeonamesWriter!.add(record)
      this.stats.wikidataGeonames++
    }

    // Extract OSM relation concordance (P402)
    const osmRelationId = extractOsmRelationId(entity.claims)
    if (osmRelationId !== null) {
      const record: WikidataOSMConcordance = {
        qid: entity.id,
        osmId: osmRelationId,
        osmType: 'relation',
        property: 'P402',
        method: 'property',
        confidence: 1.0,
      }
      await this.wikidataOsmWriter!.add(record)
      this.stats.wikidataOsm++
    }

    // Extract OSM node concordance (P11693)
    const osmNodeId = extractOsmNodeId(entity.claims)
    if (osmNodeId !== null) {
      const record: WikidataOSMConcordance = {
        qid: entity.id,
        osmId: osmNodeId,
        osmType: 'node',
        property: 'P11693',
        method: 'property',
        confidence: 1.0,
      }
      await this.wikidataOsmWriter!.add(record)
      this.stats.wikidataOsm++
    }

    // Report progress periodically
    if (this.stats.entitiesProcessed % 100_000 === 0) {
      this.reportProgress()
    }
  }

  /**
   * Process entity for Overture concordance (requires spatial index)
   */
  async processEntityWithOverture(
    entity: WikidataEntity,
    overtureSpatialIndex: Map<string, MatchCandidate[]>
  ): Promise<void> {
    if (entity.type !== 'item') return

    const coordinate = extractCoordinate(entity.claims)
    if (!coordinate) return

    const label = getLabel(entity, 'en')
    if (!label) return

    // Get aliases for better matching
    const aliases = entity.aliases['en']?.map(a => a.value) ?? []

    // Find nearby Overture candidates
    const candidates = findNearbyCandidates(
      coordinate,
      overtureSpatialIndex,
      6,
      true
    )

    if (candidates.length === 0) return

    // Find best matches
    const matches = findBestMatches(
      { name: label, coordinate, aliases },
      candidates,
      this.matchingConfig
    )

    // Record best match if above threshold
    if (matches.length > 0 && matches[0].confidence >= this.config.minConfidence!) {
      const best = matches[0]
      const record: WikidataOvertureConcordance = {
        qid: entity.id,
        overtureId: best.candidateId,
        method: 'combined',
        confidence: best.confidence,
        distanceMeters: best.distanceMeters,
        nameSimilarity: best.nameScore,
        wikidataLabel: label,
        overtureName: best.matchedName,
      }

      await this.wikidataOvertureByQidWriter!.add(record)
      await this.wikidataOvertureByOvertureWriter!.add(record)
      this.stats.wikidataOverture++
    }
  }

  /**
   * Report current progress
   */
  private reportProgress(): void {
    if (!this.config.onProgress) return

    const elapsed = (Date.now() - this.stats.startTime) / 1000
    const rate = this.stats.entitiesProcessed / elapsed

    this.config.onProgress({
      phase: 'wikidata-geonames',
      processed: this.stats.entitiesProcessed,
      matched: this.stats.wikidataGeonames + this.stats.wikidataOsm,
      rate,
      filesWritten: 0,
    })
  }

  /**
   * Finalize and write manifest
   */
  async finalize(): Promise<ConcordanceManifest> {
    // Flush all writers
    const geonamesFiles = await this.wikidataGeonamesWriter!.flush()
    const osmFiles = await this.wikidataOsmWriter!.flush()
    const overtureByQidFiles = await this.wikidataOvertureByQidWriter!.flush()
    const overtureByOvertureFiles = await this.wikidataOvertureByOvertureWriter!.flush()

    const geonamesStats = this.wikidataGeonamesWriter!.getStats()
    const osmStats = this.wikidataOsmWriter!.getStats()
    const overtureByQidStats = this.wikidataOvertureByQidWriter!.getStats()

    // Create manifest
    const manifest: ConcordanceManifest = {
      generatedAt: new Date().toISOString(),
      version: new Date().toISOString().split('T')[0],
      counts: {
        wikidataGeonames: this.stats.wikidataGeonames,
        wikidataOverture: this.stats.wikidataOverture,
        geonamesOverture: 0, // Built separately
        wikidataOsm: this.stats.wikidataOsm,
      },
      files: {
        wikidataGeonames: {
          path: geonamesFiles[0]?.path ?? 'wikidata-geonames.ndjson',
          count: geonamesStats.totalCount,
          sizeBytes: geonamesStats.totalSizeBytes,
        },
        wikidataOverture: {
          byQid: overtureByQidFiles,
          byOverture: overtureByOvertureFiles,
          totalCount: overtureByQidStats.totalCount,
          totalSizeBytes: overtureByQidStats.totalSizeBytes,
        },
        geonamesOverture: {
          path: 'geonames-overture.ndjson',
          count: 0,
          sizeBytes: 0,
        },
        wikidataOsm: {
          path: osmFiles[0]?.path ?? 'wikidata-osm.ndjson',
          count: osmStats.totalCount,
          sizeBytes: osmStats.totalSizeBytes,
        },
      },
    }

    // Write manifest
    const manifestPath = join(this.config.outputDir, 'concordances', 'manifest.json')
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2))

    return manifest
  }

  /**
   * Get current statistics
   */
  getStats() {
    return { ...this.stats }
  }
}

/**
 * Build GeoNames to Overture concordance
 *
 * This is a separate function because it requires different input sources.
 */
export async function buildGeoNamesOvertureConcordance(
  geonamesRecords: AsyncIterable<{
    geonameid: number
    name: string
    latitude: number
    longitude: number
    alternatenames?: string[]
  }>,
  overtureSpatialIndex: Map<string, MatchCandidate[]>,
  outputDir: string,
  config: Partial<ConcordanceBuilderConfig> = {}
): Promise<ConcordancePartitionInfo[]> {
  const mergedConfig = { ...DEFAULT_CONFIG, ...config }
  const matchingConfig: MatchingConfig = {
    ...DEFAULT_MATCHING_CONFIG,
    maxDistanceMeters: mergedConfig.maxDistanceMeters!,
    minConfidence: mergedConfig.minConfidence!,
  }

  const concordanceDir = join(outputDir, 'concordances')
  await mkdir(concordanceDir, { recursive: true })

  const writer = new BufferedWriter<GeoNamesOvertureConcordance>(
    concordanceDir,
    'geonames-overture.ndjson',
    mergedConfig.maxFileSizeBytes!
  )

  let processed = 0
  let matched = 0

  for await (const record of geonamesRecords) {
    processed++

    const coordinate: Coordinate = {
      latitude: record.latitude,
      longitude: record.longitude,
    }

    // Find nearby Overture candidates
    const candidates = findNearbyCandidates(
      coordinate,
      overtureSpatialIndex,
      6,
      true
    )

    if (candidates.length === 0) continue

    // Find best matches
    const matches = findBestMatches(
      {
        name: record.name,
        coordinate,
        aliases: record.alternatenames ?? [],
      },
      candidates,
      matchingConfig
    )

    // Record best match if above threshold
    if (matches.length > 0 && matches[0].confidence >= mergedConfig.minConfidence!) {
      const best = matches[0]
      const concordance: GeoNamesOvertureConcordance = {
        geonamesId: record.geonameid,
        overtureId: best.candidateId,
        method: 'combined',
        confidence: best.confidence,
        distanceMeters: best.distanceMeters,
        nameSimilarity: best.nameScore,
      }

      await writer.add(concordance)
      matched++
    }

    // Report progress
    if (processed % 100_000 === 0 && config.onProgress) {
      config.onProgress({
        phase: 'geonames-overture',
        processed,
        matched,
        rate: 0,
        filesWritten: 0,
      })
    }
  }

  return writer.flush()
}

/**
 * Load Overture data into spatial index
 */
export async function loadOvertureSpatialIndex(
  overtureRecords: AsyncIterable<{
    id: string
    primary_name: string
    latitude: number
    longitude: number
    names?: {
      common?: Record<string, string>
      alternate?: Record<string, string>
    }
  }>,
  precision: number = 6
): Promise<Map<string, MatchCandidate[]>> {
  const candidates: MatchCandidate[] = []

  for await (const record of overtureRecords) {
    // Collect all name variants
    const aliases: string[] = []
    if (record.names?.common) {
      aliases.push(...Object.values(record.names.common))
    }
    if (record.names?.alternate) {
      aliases.push(...Object.values(record.names.alternate))
    }

    candidates.push({
      id: record.id,
      name: record.primary_name,
      coordinate: {
        latitude: record.latitude,
        longitude: record.longitude,
      },
      aliases,
    })
  }

  return buildSpatialIndex(candidates, precision)
}
