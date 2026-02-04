/**
 * Type definitions for Wikidata partitioned loader
 * Optimized for Cloudflare Workers with ~25MB file size limit
 */

import type { WikidataEntity } from '@wiki.org.ai/types';

// =============================================================================
// Partition Types
// =============================================================================

/**
 * Partition names for entity type-based partitioning
 * Based on P31 (instance of) values
 */
export type PartitionName =
  | 'scholarly'      // Q13442814 - scientific articles (~45M)
  | 'humans'         // Q5 - humans (~12.5M)
  | 'taxons'         // Q16521 - biological taxa (~3.8M)
  | 'places'         // Q515, Q6256, etc. - geographic entities (~10M)
  | 'astronomical'   // Q523, Q3863, etc. - celestial objects (~8.4M)
  | 'organizations'  // Q43229, Q4830453 - organizations (~5M)
  | 'works'          // Q11424, Q571, etc. - creative works (~8M)
  | 'general';       // Everything else

/**
 * Partition configuration with Q-IDs that belong to each partition
 */
export const PARTITION_CONFIG: Record<PartitionName, {
  types: string[];
  estimatedCount: number;
  subPartitionSize: number;
}> = {
  scholarly: {
    types: ['Q13442814'], // Scientific article
    estimatedCount: 45_000_000,
    subPartitionSize: 1_000_000, // 1M items per sub-partition
  },
  humans: {
    types: ['Q5'], // Human
    estimatedCount: 12_500_000,
    subPartitionSize: 500_000, // 500K items per sub-partition
  },
  taxons: {
    types: ['Q16521'], // Taxon
    estimatedCount: 3_800_000,
    subPartitionSize: 500_000,
  },
  places: {
    types: [
      'Q515',     // City
      'Q6256',    // Country
      'Q7275',    // State
      'Q3624078', // Sovereign state
      'Q5107',    // Continent
      'Q8502',    // Mountain
      'Q4022',    // River
      'Q23397',   // Lake
      'Q23442',   // Island
      'Q486972',  // Human settlement
      'Q532',     // Village
      'Q3957',    // Town
      'Q15284',   // Municipality
      'Q35657',   // U.S. state
      'Q10864048', // First-level administrative division
    ],
    estimatedCount: 10_000_000,
    subPartitionSize: 500_000,
  },
  astronomical: {
    types: [
      'Q523',     // Star
      'Q3863',    // Asteroid
      'Q634',     // Planet
      'Q2247863', // Astronomical object
      'Q318',     // Galaxy
      'Q67206691', // Asteroid
      'Q17444909', // Minor planet
    ],
    estimatedCount: 8_400_000,
    subPartitionSize: 500_000,
  },
  organizations: {
    types: [
      'Q43229',    // Organization
      'Q4830453',  // Business
      'Q3918',     // University
      'Q327333',   // Government agency
      'Q163740',   // Non-profit organization
      'Q7278',     // Political party
      'Q476028',   // Company
    ],
    estimatedCount: 5_000_000,
    subPartitionSize: 500_000,
  },
  works: {
    types: [
      'Q11424',    // Film
      'Q571',      // Book
      'Q482994',   // Album
      'Q7366',     // Song
      'Q7889',     // Video game
      'Q5398426',  // TV series
      'Q7725634',  // Literary work
      'Q47461344', // Written work
      'Q215380',   // Musical group (close to works)
      'Q483394',   // Genre
    ],
    estimatedCount: 8_000_000,
    subPartitionSize: 500_000,
  },
  general: {
    types: [], // Catch-all
    estimatedCount: 30_000_000,
    subPartitionSize: 500_000,
  },
};

/**
 * Reverse lookup: Q-ID to partition name
 */
export const TYPE_TO_PARTITION: Map<string, PartitionName> = new Map();

for (const [partition, config] of Object.entries(PARTITION_CONFIG) as [PartitionName, typeof PARTITION_CONFIG[PartitionName]][]) {
  for (const typeId of config.types) {
    TYPE_TO_PARTITION.set(typeId, partition);
  }
}

/**
 * Get partition name for an entity based on its P31 (instance of) values
 */
export function getPartitionForEntity(entity: WikidataEntity): PartitionName {
  if (entity.type !== 'item') {
    return 'general';
  }

  const p31Claims = entity.claims['P31'];
  if (!p31Claims || p31Claims.length === 0) {
    return 'general';
  }

  // Check each P31 value
  for (const claim of p31Claims) {
    const datavalue = claim.mainsnak.datavalue;
    if (!datavalue || datavalue.type !== 'wikibase-entityid') {
      continue;
    }
    const typeId = (datavalue.value as { id: string }).id;
    const partition = TYPE_TO_PARTITION.get(typeId);
    if (partition) {
      return partition;
    }
  }

  return 'general';
}

// =============================================================================
// File Manifest Types
// =============================================================================

/**
 * Manifest for a single partition
 */
export interface PartitionManifest {
  /** List of file paths relative to output directory */
  files: string[];
  /** Total number of entities in this partition */
  count: number;
  /** Total size in bytes */
  sizeBytes: number;
  /** Sub-partition ranges (for large partitions) */
  ranges?: Array<{
    file: string;
    startId: number;
    endId: number;
    count: number;
    sizeBytes: number;
  }>;
}

/**
 * Complete file manifest
 */
export interface FileManifest {
  /** Dump version (date) */
  version: string;
  /** Generation timestamp */
  generatedAt: string;
  /** Total entity count */
  totalEntities: number;
  /** Total size in bytes */
  totalSizeBytes: number;
  /** Total file count */
  totalFiles: number;
  /** Partition details */
  partitions: Record<PartitionName, PartitionManifest>;
  /** Properties file info */
  properties: {
    file: string;
    count: number;
    sizeBytes: number;
  };
}

// =============================================================================
// Processing Types
// =============================================================================

/**
 * Flattened entity record for Parquet storage
 * Optimized for Cloudflare Workers queries
 */
export interface FlatEntity {
  /** Entity ID (Q-number) */
  id: string;
  /** English label */
  label: string | null;
  /** English description */
  description: string | null;
  /** Entity types (P31 values) as JSON array */
  types: string;
  /** All labels as JSON object */
  labels: string;
  /** All descriptions as JSON object */
  descriptions: string;
  /** All aliases as JSON object */
  aliases: string;
  /** Sitelinks as JSON object */
  sitelinks: string;
  /** Claims as JSON object (compact format) */
  claims: string;
  /** Last modification timestamp */
  modified: string | null;
}

/**
 * Property record for Parquet storage
 */
export interface FlatProperty {
  /** Property ID (P-number) */
  id: string;
  /** English label */
  label: string | null;
  /** English description */
  description: string | null;
  /** Data type */
  datatype: string;
  /** All labels as JSON */
  labels: string;
  /** All descriptions as JSON */
  descriptions: string;
  /** Last modification timestamp */
  modified: string | null;
}

/**
 * Progress callback signature
 */
export type ProgressCallback = (progress: ProcessingProgress) => void;

/**
 * Processing progress information
 */
export interface ProcessingProgress {
  /** Total entities processed */
  processed: number;
  /** Current entity ID being processed */
  currentId: string;
  /** Processing rate (entities/second) */
  rate: number;
  /** Estimated time remaining (seconds) */
  etaSeconds: number | null;
  /** Bytes processed from input */
  bytesProcessed: number;
  /** Files written */
  filesWritten: number;
  /** Current memory usage (MB) */
  memoryUsageMB: number;
  /** Per-partition counts */
  partitionCounts: Record<PartitionName, number>;
}

/**
 * Processing statistics
 */
export interface ProcessingStats {
  /** Start timestamp */
  startTime: number;
  /** End timestamp */
  endTime: number;
  /** Duration in milliseconds */
  duration: number;
  /** Total entities processed */
  totalEntities: number;
  /** Items processed */
  itemsProcessed: number;
  /** Properties processed */
  propertiesProcessed: number;
  /** Lexemes skipped */
  lexemesSkipped: number;
  /** Parse errors */
  parseErrors: number;
  /** Files written */
  filesWritten: number;
  /** Total bytes written */
  bytesWritten: number;
  /** Peak memory usage (MB) */
  peakMemoryMB: number;
  /** Average processing rate (entities/second) */
  avgRate: number;
  /** Per-partition stats */
  partitions: Record<PartitionName, {
    count: number;
    files: number;
    bytes: number;
  }>;
}

/**
 * Loader configuration
 */
export interface LoaderConfig {
  /** Input dump file path */
  inputPath: string;
  /** Output directory */
  outputDir: string;
  /** Dump version (e.g., "2026-01-21") */
  version: string;
  /** Maximum file size in bytes (default: 25MB) */
  maxFileSizeBytes: number;
  /** Batch size for processing */
  batchSize: number;
  /** Skip lexemes */
  skipLexemes: boolean;
  /** Progress callback */
  onProgress?: ProgressCallback;
  /** Resume from checkpoint */
  resumeFrom?: string;
  /** Verbose logging */
  verbose: boolean;
}

/**
 * Default loader configuration
 */
export const DEFAULT_LOADER_CONFIG: Partial<LoaderConfig> = {
  maxFileSizeBytes: 25 * 1024 * 1024, // 25MB
  batchSize: 10_000,
  skipLexemes: true,
  verbose: false,
};
