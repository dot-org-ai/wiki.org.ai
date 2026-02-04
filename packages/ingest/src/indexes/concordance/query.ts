/**
 * Concordance Query Utilities
 *
 * Provides lookup functions for querying concordance indexes.
 * Supports bidirectional lookups between all linked systems.
 */

import { readFile, readdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

import type {
  ConcordanceQueryOptions,
  ConcordanceQueryResult,
  ConcordanceManifest,
  WikidataGeoNamesConcordance,
  WikidataOvertureConcordance,
  WikidataOSMConcordance,
  GeoNamesOvertureConcordance,
} from './types.js'

/**
 * LRU Cache for concordance lookups
 */
class LRUCache<K, V> {
  private cache = new Map<K, V>()
  private maxSize: number

  constructor(maxSize: number = 10000) {
    this.maxSize = maxSize
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key)
    if (value !== undefined) {
      // Move to end (most recently used)
      this.cache.delete(key)
      this.cache.set(key, value)
    }
    return value
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key)
    } else if (this.cache.size >= this.maxSize) {
      // Remove oldest (first) entry
      const firstKey = this.cache.keys().next().value
      if (firstKey !== undefined) {
        this.cache.delete(firstKey)
      }
    }
    this.cache.set(key, value)
  }

  has(key: K): boolean {
    return this.cache.has(key)
  }

  clear(): void {
    this.cache.clear()
  }
}

/**
 * Concordance Query Client
 *
 * Provides methods for looking up concordances between different systems.
 */
export class ConcordanceQueryClient {
  private manifest: ConcordanceManifest | null = null
  private cache: LRUCache<string, unknown[]>
  private indexCache: Map<string, Map<string, unknown[]>> = new Map()

  constructor(private options: ConcordanceQueryOptions) {
    this.cache = new LRUCache(options.cacheSize ?? 10000)
  }

  /**
   * Initialize client by loading manifest
   */
  async init(): Promise<void> {
    const manifestPath = join(this.options.concordanceDir, 'manifest.json')
    if (!existsSync(manifestPath)) {
      throw new Error(`Concordance manifest not found: ${manifestPath}`)
    }
    const content = await readFile(manifestPath, 'utf-8')
    this.manifest = JSON.parse(content)
  }

  /**
   * Get manifest (loads if not already loaded)
   */
  async getManifest(): Promise<ConcordanceManifest> {
    if (!this.manifest) {
      await this.init()
    }
    return this.manifest!
  }

  /**
   * Lookup GeoNames ID for a Wikidata QID
   */
  async qidToGeoNames(qid: string): Promise<ConcordanceQueryResult<WikidataGeoNamesConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `qid-geonames:${qid}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as WikidataGeoNamesConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // Load index if needed
    const index = await this.loadIndex<WikidataGeoNamesConcordance>(
      'wikidata-geonames',
      (r) => r.qid
    )

    const records = index.get(qid) ?? []

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup Wikidata QID for a GeoNames ID
   */
  async geoNamesToQid(geonamesId: number): Promise<ConcordanceQueryResult<WikidataGeoNamesConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `geonames-qid:${geonamesId}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as WikidataGeoNamesConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // Load index keyed by geonames ID
    const index = await this.loadIndex<WikidataGeoNamesConcordance>(
      'wikidata-geonames-reverse',
      (r) => r.geonamesId.toString(),
      'wikidata-geonames'
    )

    const records = index.get(geonamesId.toString()) ?? []

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup Overture ID for a Wikidata QID
   */
  async qidToOverture(qid: string): Promise<ConcordanceQueryResult<WikidataOvertureConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `qid-overture:${qid}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as WikidataOvertureConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // For partitioned data, find the right partition
    const partitionKey = (parseInt(qid.replace(/^Q/, ''), 10) % 100).toString().padStart(4, '0')
    const partitionPath = join(
      this.options.concordanceDir,
      'wikidata-overture',
      'by-qid',
      partitionKey
    )

    const records: WikidataOvertureConcordance[] = []

    if (existsSync(partitionPath)) {
      const files = await readdir(partitionPath)
      for (const file of files) {
        if (!file.endsWith('.ndjson')) continue
        const filePath = join(partitionPath, file)
        const fileRecords = await this.readNDJSON<WikidataOvertureConcordance>(filePath)
        records.push(...fileRecords.filter(r => r.qid === qid))
      }
    }

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup Wikidata QID for an Overture ID
   */
  async overtureToQid(overtureId: string): Promise<ConcordanceQueryResult<WikidataOvertureConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `overture-qid:${overtureId}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as WikidataOvertureConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // For partitioned data, find the right partition (first 2 chars of overture ID)
    const partitionKey = overtureId.slice(0, 2).toLowerCase()
    const partitionPath = join(
      this.options.concordanceDir,
      'wikidata-overture',
      'by-overture',
      partitionKey
    )

    const records: WikidataOvertureConcordance[] = []

    if (existsSync(partitionPath)) {
      const files = await readdir(partitionPath)
      for (const file of files) {
        if (!file.endsWith('.ndjson')) continue
        const filePath = join(partitionPath, file)
        const fileRecords = await this.readNDJSON<WikidataOvertureConcordance>(filePath)
        records.push(...fileRecords.filter(r => r.overtureId === overtureId))
      }
    }

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup OSM IDs for a Wikidata QID
   */
  async qidToOsm(qid: string): Promise<ConcordanceQueryResult<WikidataOSMConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `qid-osm:${qid}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as WikidataOSMConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // Load index
    const index = await this.loadIndex<WikidataOSMConcordance>(
      'wikidata-osm',
      (r) => r.qid
    )

    const records = index.get(qid) ?? []

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup Wikidata QID for an OSM ID
   */
  async osmToQid(osmId: number, osmType?: 'node' | 'relation'): Promise<ConcordanceQueryResult<WikidataOSMConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `osm-qid:${osmId}:${osmType ?? 'any'}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as WikidataOSMConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // Load index keyed by OSM ID
    const index = await this.loadIndex<WikidataOSMConcordance>(
      'wikidata-osm-reverse',
      (r) => r.osmId.toString(),
      'wikidata-osm'
    )

    let records = index.get(osmId.toString()) ?? []

    // Filter by type if specified
    if (osmType) {
      records = records.filter(r => r.osmType === osmType)
    }

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup Overture ID for a GeoNames ID
   */
  async geoNamesToOverture(geonamesId: number): Promise<ConcordanceQueryResult<GeoNamesOvertureConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `geonames-overture:${geonamesId}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as GeoNamesOvertureConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // Load index
    const index = await this.loadIndex<GeoNamesOvertureConcordance>(
      'geonames-overture',
      (r) => r.geonamesId.toString()
    )

    const records = index.get(geonamesId.toString()) ?? []

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Lookup GeoNames ID for an Overture ID
   */
  async overtureToGeoNames(overtureId: string): Promise<ConcordanceQueryResult<GeoNamesOvertureConcordance>> {
    const startTime = Date.now()

    // Check cache
    const cacheKey = `overture-geonames:${overtureId}`
    if (this.options.useCache) {
      const cached = this.cache.get(cacheKey) as GeoNamesOvertureConcordance[] | undefined
      if (cached) {
        return {
          records: cached,
          queryTimeMs: Date.now() - startTime,
          cached: true,
        }
      }
    }

    // Load index keyed by Overture ID
    const index = await this.loadIndex<GeoNamesOvertureConcordance>(
      'geonames-overture-reverse',
      (r) => r.overtureId,
      'geonames-overture'
    )

    const records = index.get(overtureId) ?? []

    if (this.options.useCache) {
      this.cache.set(cacheKey, records)
    }

    return {
      records,
      queryTimeMs: Date.now() - startTime,
      cached: false,
    }
  }

  /**
   * Get all concordances for a Wikidata QID
   */
  async getAllForQid(qid: string): Promise<{
    geonames: WikidataGeoNamesConcordance[]
    overture: WikidataOvertureConcordance[]
    osm: WikidataOSMConcordance[]
  }> {
    const [geonames, overture, osm] = await Promise.all([
      this.qidToGeoNames(qid),
      this.qidToOverture(qid),
      this.qidToOsm(qid),
    ])

    return {
      geonames: geonames.records,
      overture: overture.records,
      osm: osm.records,
    }
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.cache.clear()
    this.indexCache.clear()
  }

  /**
   * Load and index a concordance file
   */
  private async loadIndex<T>(
    indexName: string,
    keyFn: (record: T) => string,
    sourceFile?: string
  ): Promise<Map<string, T[]>> {
    // Check index cache
    if (this.indexCache.has(indexName)) {
      return this.indexCache.get(indexName) as Map<string, T[]>
    }

    // Find the file
    const filename = (sourceFile ?? indexName) + '.ndjson'
    const filePath = join(this.options.concordanceDir, filename)

    if (!existsSync(filePath)) {
      // Try with _0000 suffix
      const altPath = join(this.options.concordanceDir, filename.replace('.ndjson', '_0000.ndjson'))
      if (!existsSync(altPath)) {
        return new Map()
      }
    }

    // Load all matching files
    const dir = this.options.concordanceDir
    const files = await readdir(dir)
    const matchingFiles = files.filter(f =>
      f.startsWith(sourceFile ?? indexName) && f.endsWith('.ndjson')
    )

    const index = new Map<string, T[]>()

    for (const file of matchingFiles) {
      const records = await this.readNDJSON<T>(join(dir, file))
      for (const record of records) {
        const key = keyFn(record)
        const existing = index.get(key)
        if (existing) {
          existing.push(record)
        } else {
          index.set(key, [record])
        }
      }
    }

    // Cache the index
    this.indexCache.set(indexName, index as Map<string, unknown[]>)

    return index
  }

  /**
   * Read NDJSON file
   */
  private async readNDJSON<T>(filePath: string): Promise<T[]> {
    const records: T[] = []

    const fileStream = createReadStream(filePath)
    const rl = createInterface({
      input: fileStream,
      crlfDelay: Infinity,
    })

    for await (const line of rl) {
      if (line.trim()) {
        try {
          records.push(JSON.parse(line))
        } catch (e) {
          // Skip malformed lines
        }
      }
    }

    return records
  }
}

/**
 * Create a concordance query client
 */
export function createConcordanceClient(options: ConcordanceQueryOptions): ConcordanceQueryClient {
  return new ConcordanceQueryClient(options)
}

/**
 * Convenience function for one-off lookups
 */
export async function lookupQidFromGeoNames(
  geonamesId: number,
  concordanceDir: string
): Promise<string | null> {
  const client = createConcordanceClient({ concordanceDir, useCache: false })
  const result = await client.geoNamesToQid(geonamesId)
  return result.records[0]?.qid ?? null
}

/**
 * Convenience function for one-off lookups
 */
export async function lookupGeoNamesFromQid(
  qid: string,
  concordanceDir: string
): Promise<number | null> {
  const client = createConcordanceClient({ concordanceDir, useCache: false })
  const result = await client.qidToGeoNames(qid)
  return result.records[0]?.geonamesId ?? null
}

/**
 * Convenience function for one-off lookups
 */
export async function lookupOvertureFromQid(
  qid: string,
  concordanceDir: string
): Promise<string | null> {
  const client = createConcordanceClient({ concordanceDir, useCache: false })
  const result = await client.qidToOverture(qid)
  return result.records[0]?.overtureId ?? null
}

/**
 * Convenience function for one-off lookups
 */
export async function lookupQidFromOverture(
  overtureId: string,
  concordanceDir: string
): Promise<string | null> {
  const client = createConcordanceClient({ concordanceDir, useCache: false })
  const result = await client.overtureToQid(overtureId)
  return result.records[0]?.qid ?? null
}
