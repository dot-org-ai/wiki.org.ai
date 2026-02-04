/**
 * Fuzzy Matching for Concordance Building
 *
 * Provides coordinate + name matching for establishing concordances
 * between Wikidata, GeoNames, and Overture.
 */

import type {
  Coordinate,
  MatchCandidate,
  FuzzyMatchResult,
  MatchingConfig,
} from './types.js'
import { DEFAULT_MATCHING_CONFIG } from './types.js'

/**
 * Earth radius in meters for Haversine calculation
 */
const EARTH_RADIUS_METERS = 6_371_000

/**
 * Calculate Haversine distance between two coordinates
 *
 * @param coord1 - First coordinate
 * @param coord2 - Second coordinate
 * @returns Distance in meters
 */
export function haversineDistance(coord1: Coordinate, coord2: Coordinate): number {
  const lat1Rad = toRadians(coord1.latitude)
  const lat2Rad = toRadians(coord2.latitude)
  const deltaLat = toRadians(coord2.latitude - coord1.latitude)
  const deltaLon = toRadians(coord2.longitude - coord1.longitude)

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) *
    Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return EARTH_RADIUS_METERS * c
}

/**
 * Convert degrees to radians
 */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180)
}

/**
 * Calculate distance score from meters
 * Returns 1.0 for exact match, approaches 0 as distance increases
 *
 * @param distanceMeters - Distance in meters
 * @param maxDistance - Maximum distance for matching (default: 100m)
 * @returns Score between 0 and 1
 */
export function distanceToScore(distanceMeters: number, maxDistance: number = 100): number {
  if (distanceMeters <= 0) return 1.0
  if (distanceMeters >= maxDistance) return 0.0
  // Inverse linear scaling
  return 1.0 - (distanceMeters / maxDistance)
}

/**
 * Normalize a string for comparison
 * - Lowercase
 * - Remove diacritics
 * - Normalize whitespace
 * - Remove common suffixes
 */
export function normalizeString(str: string): string {
  return str
    .toLowerCase()
    // Remove diacritics using Unicode normalization
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim()
    // Remove common suffixes that vary between sources
    .replace(/\s+(city|town|village|municipality|county|district|province|state)$/i, '')
}

/**
 * Calculate Levenshtein distance between two strings
 *
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Edit distance
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length
  const n = str2.length

  // Handle empty strings
  if (m === 0) return n
  if (n === 0) return m

  // Create distance matrix
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  // Initialize first row and column
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j

  // Fill in the rest of the matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // substitution
      )
    }
  }

  return dp[m][n]
}

/**
 * Calculate normalized Levenshtein similarity
 *
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Similarity score between 0 and 1
 */
export function levenshteinSimilarity(str1: string, str2: string): number {
  const norm1 = normalizeString(str1)
  const norm2 = normalizeString(str2)

  if (norm1 === norm2) return 1.0
  if (norm1.length === 0 || norm2.length === 0) return 0.0

  const distance = levenshteinDistance(norm1, norm2)
  const maxLength = Math.max(norm1.length, norm2.length)

  return 1.0 - (distance / maxLength)
}

/**
 * Calculate Jaro-Winkler similarity
 * Better than Levenshtein for short strings like place names
 *
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Similarity score between 0 and 1
 */
export function jaroWinklerSimilarity(str1: string, str2: string): number {
  const s1 = normalizeString(str1)
  const s2 = normalizeString(str2)

  if (s1 === s2) return 1.0
  if (s1.length === 0 || s2.length === 0) return 0.0

  const matchDistance = Math.floor(Math.max(s1.length, s2.length) / 2) - 1
  const s1Matches = new Array(s1.length).fill(false)
  const s2Matches = new Array(s2.length).fill(false)

  let matches = 0
  let transpositions = 0

  // Find matches
  for (let i = 0; i < s1.length; i++) {
    const start = Math.max(0, i - matchDistance)
    const end = Math.min(i + matchDistance + 1, s2.length)

    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue
      s1Matches[i] = true
      s2Matches[j] = true
      matches++
      break
    }
  }

  if (matches === 0) return 0.0

  // Count transpositions
  let k = 0
  for (let i = 0; i < s1.length; i++) {
    if (!s1Matches[i]) continue
    while (!s2Matches[k]) k++
    if (s1[i] !== s2[k]) transpositions++
    k++
  }

  // Jaro similarity
  const jaro =
    (matches / s1.length +
      matches / s2.length +
      (matches - transpositions / 2) / matches) /
    3

  // Winkler modification: boost for common prefix
  let prefix = 0
  for (let i = 0; i < Math.min(4, s1.length, s2.length); i++) {
    if (s1[i] === s2[i]) prefix++
    else break
  }

  return jaro + prefix * 0.1 * (1 - jaro)
}

/**
 * Calculate best name similarity across multiple name variants
 *
 * @param name1 - Primary name from first source
 * @param aliases1 - Additional names from first source
 * @param name2 - Primary name from second source
 * @param aliases2 - Additional names from second source
 * @returns Object with best similarity score and matched names
 */
export function bestNameSimilarity(
  name1: string,
  aliases1: string[],
  name2: string,
  aliases2: string[]
): { score: number; matchedName1: string; matchedName2: string } {
  const allNames1 = [name1, ...aliases1].filter(Boolean)
  const allNames2 = [name2, ...aliases2].filter(Boolean)

  let bestScore = 0
  let matchedName1 = name1
  let matchedName2 = name2

  for (const n1 of allNames1) {
    for (const n2 of allNames2) {
      // Use Jaro-Winkler for place names
      const score = jaroWinklerSimilarity(n1, n2)
      if (score > bestScore) {
        bestScore = score
        matchedName1 = n1
        matchedName2 = n2
      }
    }
  }

  return { score: bestScore, matchedName1, matchedName2 }
}

/**
 * Calculate combined confidence score
 *
 * @param distanceScore - Distance score (0-1)
 * @param nameScore - Name similarity score (0-1)
 * @param config - Matching configuration
 * @returns Combined confidence score (0-1)
 */
export function combinedScore(
  distanceScore: number,
  nameScore: number,
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG
): number {
  return (
    distanceScore * config.distanceWeight +
    nameScore * config.nameWeight
  )
}

/**
 * Find best matching candidates for a source entity
 *
 * @param source - Source entity to match
 * @param candidates - Array of candidates to match against
 * @param config - Matching configuration
 * @returns Array of match results sorted by confidence (descending)
 */
export function findBestMatches(
  source: {
    name: string
    coordinate: Coordinate
    aliases?: string[]
  },
  candidates: MatchCandidate[],
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG
): FuzzyMatchResult[] {
  const results: FuzzyMatchResult[] = []

  for (const candidate of candidates) {
    // Calculate distance
    const distanceMeters = haversineDistance(source.coordinate, candidate.coordinate)

    // Skip if too far
    if (distanceMeters > config.maxDistanceMeters) continue

    // Calculate distance score
    const distScore = distanceToScore(distanceMeters, config.maxDistanceMeters)

    // Calculate name similarity
    const { score: nameScore, matchedName2 } = bestNameSimilarity(
      source.name,
      source.aliases ?? [],
      candidate.name,
      candidate.aliases ?? []
    )

    // Skip if name similarity too low
    if (nameScore < config.minNameSimilarity) continue

    // Calculate combined score
    const confidence = combinedScore(distScore, nameScore, config)

    // Skip if below threshold
    if (confidence < config.minConfidence) continue

    results.push({
      candidateId: candidate.id,
      distanceScore: distScore,
      nameScore,
      confidence,
      distanceMeters,
      matchedName: matchedName2,
    })
  }

  // Sort by confidence descending
  results.sort((a, b) => b.confidence - a.confidence)

  return results
}

/**
 * Find candidates within a bounding box around a coordinate
 *
 * @param center - Center coordinate
 * @param radiusMeters - Search radius in meters
 * @returns Bounding box [minLon, minLat, maxLon, maxLat]
 */
export function boundingBox(
  center: Coordinate,
  radiusMeters: number
): [number, number, number, number] {
  // Approximate degrees per meter at this latitude
  const latDelta = radiusMeters / 111_320 // ~111.32 km per degree latitude
  const lonDelta = radiusMeters / (111_320 * Math.cos(toRadians(center.latitude)))

  return [
    center.longitude - lonDelta, // minLon
    center.latitude - latDelta,  // minLat
    center.longitude + lonDelta, // maxLon
    center.latitude + latDelta,  // maxLat
  ]
}

/**
 * Check if a coordinate is within a bounding box
 */
export function isInBoundingBox(
  coord: Coordinate,
  bbox: [number, number, number, number]
): boolean {
  const [minLon, minLat, maxLon, maxLat] = bbox
  return (
    coord.longitude >= minLon &&
    coord.longitude <= maxLon &&
    coord.latitude >= minLat &&
    coord.latitude <= maxLat
  )
}

/**
 * Calculate geohash for a coordinate (for spatial indexing)
 *
 * @param coord - Coordinate
 * @param precision - Geohash precision (characters)
 * @returns Geohash string
 */
export function encodeGeohash(coord: Coordinate, precision: number = 8): string {
  const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz'

  let minLat = -90
  let maxLat = 90
  let minLng = -180
  let maxLng = 180

  let hash = ''
  let bit = 0
  let ch = 0
  let isLng = true

  while (hash.length < precision) {
    if (isLng) {
      const mid = (minLng + maxLng) / 2
      if (coord.longitude >= mid) {
        ch |= 1 << (4 - bit)
        minLng = mid
      } else {
        maxLng = mid
      }
    } else {
      const mid = (minLat + maxLat) / 2
      if (coord.latitude >= mid) {
        ch |= 1 << (4 - bit)
        minLat = mid
      } else {
        maxLat = mid
      }
    }

    isLng = !isLng
    bit++

    if (bit === 5) {
      hash += BASE32[ch]
      bit = 0
      ch = 0
    }
  }

  return hash
}

/**
 * Get neighboring geohashes for a given geohash
 * Useful for spatial queries that might span cell boundaries
 */
export function geohashNeighbors(geohash: string): string[] {
  // This is a simplified implementation
  // For production, use a proper geohash library
  const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz'
  const lastChar = geohash[geohash.length - 1]
  const prefix = geohash.slice(0, -1)
  const idx = BASE32.indexOf(lastChar)

  const neighbors: string[] = []

  // Add adjacent characters in base32
  if (idx > 0) neighbors.push(prefix + BASE32[idx - 1])
  if (idx < 31) neighbors.push(prefix + BASE32[idx + 1])

  // For a complete implementation, we'd need to handle
  // the 2D nature of geohashes and edge cases
  return neighbors
}

/**
 * Build a spatial index from candidates for efficient lookup
 * Groups candidates by geohash prefix
 */
export function buildSpatialIndex(
  candidates: MatchCandidate[],
  precision: number = 6
): Map<string, MatchCandidate[]> {
  const index = new Map<string, MatchCandidate[]>()

  for (const candidate of candidates) {
    const geohash = encodeGeohash(candidate.coordinate, precision)

    const existing = index.get(geohash)
    if (existing) {
      existing.push(candidate)
    } else {
      index.set(geohash, [candidate])
    }
  }

  return index
}

/**
 * Find candidates near a coordinate using spatial index
 */
export function findNearbyCandidates(
  coord: Coordinate,
  spatialIndex: Map<string, MatchCandidate[]>,
  precision: number = 6,
  includeNeighbors: boolean = true
): MatchCandidate[] {
  const geohash = encodeGeohash(coord, precision)
  const candidates: MatchCandidate[] = []

  // Get candidates from this cell
  const cell = spatialIndex.get(geohash)
  if (cell) {
    candidates.push(...cell)
  }

  // Get candidates from neighboring cells
  if (includeNeighbors) {
    for (const neighbor of geohashNeighbors(geohash)) {
      const neighborCell = spatialIndex.get(neighbor)
      if (neighborCell) {
        candidates.push(...neighborCell)
      }
    }
  }

  return candidates
}
