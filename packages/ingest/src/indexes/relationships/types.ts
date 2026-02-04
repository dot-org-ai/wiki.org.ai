/**
 * Type definitions for relationship traversal indexes
 * Enables efficient forward and reverse relationship queries
 */

import type { StatementRank } from '@wiki.org.ai/types';

// =============================================================================
// Property Configuration
// =============================================================================

/**
 * Property categories for relationship indexing
 */
export type PropertyCategory =
  | 'classification'  // Type/class relationships
  | 'geography'       // Location relationships
  | 'hierarchy'       // Part-of relationships
  | 'temporal'        // Sequence relationships
  | 'family';         // Family relationships

/**
 * Configuration for a relationship property
 */
export interface RelationshipPropertyConfig {
  /** Property ID (e.g., "P31") */
  id: string;
  /** Human-readable name */
  name: string;
  /** Category */
  category: PropertyCategory;
  /** Estimated row count */
  estimatedCount: number;
  /** Whether this property has a symmetric inverse (e.g., P155/P156) */
  inverseProperty?: string;
  /** Popular object QIDs to create dedicated reverse index files for */
  popularObjects?: string[];
  /** Forward index partition size (QIDs per file) */
  forwardPartitionSize: number;
  /** Minimum count for dedicated reverse index file */
  reverseFileThreshold: number;
}

/**
 * Relationship properties to index
 */
export const RELATIONSHIP_PROPERTIES: RelationshipPropertyConfig[] = [
  // Classification
  {
    id: 'P31',
    name: 'instance of',
    category: 'classification',
    estimatedCount: 113_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 10_000,
    popularObjects: [
      'Q5',        // Human (12.5M)
      'Q13442814', // Scholarly article (45M)
      'Q16521',    // Taxon (3.8M)
      'Q515',      // City (200K)
      'Q6256',     // Country (200)
      'Q11424',    // Film (500K)
      'Q571',      // Book (2M)
      'Q7889',     // Video game (50K)
      'Q523',      // Star (500K)
      'Q3863',     // Asteroid (1.2M)
      'Q4830453',  // Business (500K)
      'Q43229',    // Organization (1M)
      'Q482994',   // Album (1M)
      'Q7366',     // Song (2M)
      'Q5398426',  // Television series (200K)
      'Q486972',   // Human settlement (1M)
    ],
  },
  {
    id: 'P279',
    name: 'subclass of',
    category: 'classification',
    estimatedCount: 10_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 1_000,
    popularObjects: [
      'Q35120',    // Entity (top-level)
      'Q488383',   // Object
      'Q16889133', // Class
      'Q28877',    // Goods
    ],
  },

  // Geography
  {
    id: 'P17',
    name: 'country',
    category: 'geography',
    estimatedCount: 30_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 5_000,
    popularObjects: [
      'Q30',    // United States
      'Q145',   // United Kingdom
      'Q148',   // China
      'Q142',   // France
      'Q183',   // Germany
      'Q17',    // Japan
      'Q159',   // Russia
      'Q668',   // India
      'Q155',   // Brazil
      'Q38',    // Italy
      'Q29',    // Spain
      'Q16',    // Canada
      'Q408',   // Australia
    ],
  },
  {
    id: 'P131',
    name: 'located in administrative territorial entity',
    category: 'geography',
    estimatedCount: 50_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 1_000,
  },

  // Hierarchy
  {
    id: 'P361',
    name: 'part of',
    category: 'hierarchy',
    estimatedCount: 20_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 1_000,
  },
  {
    id: 'P527',
    name: 'has part(s)',
    category: 'hierarchy',
    estimatedCount: 15_000_000,
    inverseProperty: 'P361',
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 1_000,
  },

  // Temporal
  {
    id: 'P155',
    name: 'follows',
    category: 'temporal',
    estimatedCount: 5_000_000,
    inverseProperty: 'P156',
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 100,
  },
  {
    id: 'P156',
    name: 'followed by',
    category: 'temporal',
    estimatedCount: 5_000_000,
    inverseProperty: 'P155',
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 100,
  },

  // Family
  {
    id: 'P22',
    name: 'father',
    category: 'family',
    estimatedCount: 2_500_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 10,
  },
  {
    id: 'P25',
    name: 'mother',
    category: 'family',
    estimatedCount: 2_500_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 10,
  },
  {
    id: 'P40',
    name: 'child',
    category: 'family',
    estimatedCount: 5_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 10,
  },
  {
    id: 'P26',
    name: 'spouse',
    category: 'family',
    estimatedCount: 2_000_000,
    forwardPartitionSize: 500_000,
    reverseFileThreshold: 10,
  },
];

/**
 * Property config lookup by ID
 */
export const PROPERTY_CONFIG_MAP: Map<string, RelationshipPropertyConfig> = new Map(
  RELATIONSHIP_PROPERTIES.map(p => [p.id, p])
);

/**
 * Get property config by ID
 */
export function getPropertyConfig(propertyId: string): RelationshipPropertyConfig | undefined {
  return PROPERTY_CONFIG_MAP.get(propertyId);
}

// =============================================================================
// Index Record Types
// =============================================================================

/**
 * Forward index record: subject -> object(s)
 * "What is Q42 an instance of?"
 */
export interface ForwardRelation {
  /** Subject QID (numeric part only for efficiency) */
  subject: number;
  /** Object QID (numeric part only) */
  object: number;
  /** Rank: 'p' = preferred, 'n' = normal, 'd' = deprecated */
  rank: 'p' | 'n' | 'd';
}

/**
 * Reverse index record: object -> subject(s)
 * "What items are instances of Q5?"
 */
export interface ReverseRelation {
  /** Subject QID (numeric part only) */
  subject: number;
  /** Rank */
  rank: 'p' | 'n' | 'd';
}

/**
 * Compact rank encoding
 */
export function encodeRank(rank: StatementRank): 'p' | 'n' | 'd' {
  switch (rank) {
    case 'preferred': return 'p';
    case 'normal': return 'n';
    case 'deprecated': return 'd';
    default: return 'n';
  }
}

/**
 * Decode rank
 */
export function decodeRank(rank: 'p' | 'n' | 'd'): StatementRank {
  switch (rank) {
    case 'p': return 'preferred';
    case 'n': return 'normal';
    case 'd': return 'deprecated';
    default: return 'normal';
  }
}

// =============================================================================
// Manifest Types
// =============================================================================

/**
 * Manifest for a single property's indexes
 */
export interface PropertyIndexManifest {
  /** Property ID */
  propertyId: string;
  /** Property name */
  propertyName: string;
  /** Total relation count */
  totalRelations: number;
  /** Forward index info */
  forward: {
    /** List of partition files */
    files: Array<{
      /** File name (e.g., "0000.parquet") */
      file: string;
      /** Start QID range (inclusive) */
      startQid: number;
      /** End QID range (inclusive) */
      endQid: number;
      /** Relation count in this file */
      count: number;
      /** File size in bytes */
      sizeBytes: number;
    }>;
    /** Total file count */
    totalFiles: number;
    /** Total size in bytes */
    totalSizeBytes: number;
  };
  /** Reverse index info */
  reverse: {
    /** Object-specific files (for popular types) */
    objectFiles: Array<{
      /** Object QID (full, e.g., "Q5") */
      objectQid: string;
      /** File name */
      file: string;
      /** Subject count */
      count: number;
      /** File size in bytes */
      sizeBytes: number;
    }>;
    /** Overflow file for less common objects */
    overflowFile?: {
      file: string;
      objectCount: number;
      relationCount: number;
      sizeBytes: number;
    };
    /** Total file count */
    totalFiles: number;
    /** Total size in bytes */
    totalSizeBytes: number;
  };
}

/**
 * Complete relationship index manifest
 */
export interface RelationshipManifest {
  /** Version string */
  version: string;
  /** Generation timestamp */
  generatedAt: string;
  /** Total relations indexed */
  totalRelations: number;
  /** Total file count */
  totalFiles: number;
  /** Total size in bytes */
  totalSizeBytes: number;
  /** Property indexes */
  properties: Record<string, PropertyIndexManifest>;
  /** Build statistics */
  buildStats: {
    /** Duration in milliseconds */
    durationMs: number;
    /** Entities processed */
    entitiesProcessed: number;
    /** Relations extracted */
    relationsExtracted: number;
    /** Peak memory usage in MB */
    peakMemoryMB: number;
  };
}

// =============================================================================
// Query Types
// =============================================================================

/**
 * Forward query options
 */
export interface ForwardQueryOptions {
  /** Subject QID (e.g., "Q42") */
  subject: string;
  /** Property ID (e.g., "P31") */
  property: string;
  /** Include deprecated statements */
  includeDeprecated?: boolean;
  /** Only return preferred statements (if any exist) */
  preferredOnly?: boolean;
}

/**
 * Reverse query options
 */
export interface ReverseQueryOptions {
  /** Object QID (e.g., "Q5") */
  object: string;
  /** Property ID (e.g., "P31") */
  property: string;
  /** Maximum results to return */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
  /** Include deprecated statements */
  includeDeprecated?: boolean;
}

/**
 * Query result
 */
export interface RelationQueryResult {
  /** Related entity QIDs */
  entities: string[];
  /** Total count (may be greater than entities.length if paginated) */
  totalCount: number;
  /** Whether more results are available */
  hasMore: boolean;
}

// =============================================================================
// Builder Types
// =============================================================================

/**
 * Builder progress callback data
 */
export interface BuildProgress {
  /** Phase: 'extract' | 'sort' | 'write' */
  phase: 'extract' | 'sort' | 'write';
  /** Current property being processed */
  currentProperty?: string;
  /** Entities processed */
  entitiesProcessed: number;
  /** Relations extracted */
  relationsExtracted: number;
  /** Files written */
  filesWritten: number;
  /** Current memory usage in MB */
  memoryUsageMB: number;
  /** Elapsed time in milliseconds */
  elapsedMs: number;
  /** Estimated time remaining in milliseconds */
  etaMs?: number;
}

/**
 * Builder configuration
 */
export interface BuilderConfig {
  /** Input dump file path */
  inputPath: string;
  /** Output directory for indexes */
  outputDir: string;
  /** Version string for manifest */
  version: string;
  /** Properties to index (default: all) */
  properties?: string[];
  /** Maximum file size in bytes (default: 25MB) */
  maxFileSizeBytes?: number;
  /** Progress callback */
  onProgress?: (progress: BuildProgress) => void;
  /** Verbose logging */
  verbose?: boolean;
  /** Resume from checkpoint */
  resume?: boolean;
}

/**
 * Default builder configuration
 */
export const DEFAULT_BUILDER_CONFIG: Partial<BuilderConfig> = {
  maxFileSizeBytes: 25 * 1024 * 1024,
  verbose: false,
  resume: true,
};

// =============================================================================
// Checkpoint Types
// =============================================================================

/**
 * Builder checkpoint for resume support
 */
export interface BuilderCheckpoint {
  /** Last processed entity ID */
  lastEntityId: string;
  /** Entities processed count */
  entitiesProcessed: number;
  /** Relations extracted per property */
  relationsPerProperty: Record<string, number>;
  /** Timestamp */
  timestamp: string;
  /** Phase */
  phase: 'extract' | 'sort' | 'write';
}
