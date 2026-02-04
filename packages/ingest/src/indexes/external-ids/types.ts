/**
 * Type definitions for external ID lookup indexes
 * Reverse index from external identifiers to Wikidata QIDs
 */

// =============================================================================
// Property Definitions
// =============================================================================

/**
 * External ID property configuration
 */
export interface ExternalIdProperty {
  /** Property ID (e.g., "P345") */
  id: string;
  /** Human-readable name */
  name: string;
  /** URL formatter pattern (use $1 for the ID) */
  urlPattern?: string;
  /** Estimated item count */
  estimatedCount: number;
  /** Priority level for indexing */
  priority: 'high' | 'medium' | 'low';
  /** Category */
  category: 'identifier' | 'social' | 'academic' | 'media' | 'geographic';
  /** Whether to partition by prefix (for large indexes) */
  partitioned: boolean;
  /** Partition prefix length (if partitioned) */
  prefixLength?: number;
  /** Custom prefix extractor for partitioning */
  prefixExtractor?: (id: string) => string;
}

/**
 * High priority external ID properties (~70M items)
 */
export const HIGH_PRIORITY_PROPERTIES: ExternalIdProperty[] = [
  {
    id: 'P345',
    name: 'IMDb ID',
    urlPattern: 'https://www.imdb.com/title/$1',
    estimatedCount: 2_000_000,
    priority: 'high',
    category: 'media',
    partitioned: false,
  },
  {
    id: 'P356',
    name: 'DOI',
    urlPattern: 'https://doi.org/$1',
    estimatedCount: 40_000_000,
    priority: 'high',
    category: 'academic',
    partitioned: true,
    prefixLength: 7, // e.g., "10.1000", "10.1001"
    prefixExtractor: (id: string) => {
      // DOI format: 10.prefix/suffix
      const match = id.match(/^(10\.\d+)\//);
      return match ? match[1] : '10.other';
    },
  },
  {
    id: 'P212',
    name: 'ISBN-13',
    urlPattern: 'https://www.worldcat.org/isbn/$1',
    estimatedCount: 3_000_000,
    priority: 'high',
    category: 'identifier',
    partitioned: true,
    prefixLength: 3, // e.g., "978", "979"
    prefixExtractor: (id: string) => {
      // ISBN-13: starts with 978 or 979
      const clean = id.replace(/-/g, '');
      return clean.substring(0, 3);
    },
  },
  {
    id: 'P957',
    name: 'ISBN-10',
    urlPattern: 'https://www.worldcat.org/isbn/$1',
    estimatedCount: 2_000_000,
    priority: 'high',
    category: 'identifier',
    partitioned: false,
  },
  {
    id: 'P1566',
    name: 'GeoNames ID',
    urlPattern: 'https://www.geonames.org/$1',
    estimatedCount: 10_000_000,
    priority: 'high',
    category: 'geographic',
    partitioned: true,
    prefixLength: 2,
    prefixExtractor: (id: string) => {
      // GeoNames IDs are numeric, partition by first 2 digits
      return id.substring(0, 2).padStart(2, '0');
    },
  },
  {
    id: 'P646',
    name: 'Freebase ID',
    urlPattern: 'https://www.google.com/search?kgmid=$1',
    estimatedCount: 5_000_000,
    priority: 'high',
    category: 'identifier',
    partitioned: false,
  },
  {
    id: 'P214',
    name: 'VIAF ID',
    urlPattern: 'https://viaf.org/viaf/$1',
    estimatedCount: 3_000_000,
    priority: 'high',
    category: 'identifier',
    partitioned: false,
  },
  {
    id: 'P227',
    name: 'GND ID',
    urlPattern: 'https://d-nb.info/gnd/$1',
    estimatedCount: 2_000_000,
    priority: 'high',
    category: 'identifier',
    partitioned: false,
  },
];

/**
 * Social media external ID properties (~2.7M items)
 */
export const SOCIAL_MEDIA_PROPERTIES: ExternalIdProperty[] = [
  {
    id: 'P2002',
    name: 'Twitter/X username',
    urlPattern: 'https://twitter.com/$1',
    estimatedCount: 1_000_000,
    priority: 'medium',
    category: 'social',
    partitioned: false,
  },
  {
    id: 'P2013',
    name: 'Facebook ID',
    urlPattern: 'https://www.facebook.com/$1',
    estimatedCount: 500_000,
    priority: 'medium',
    category: 'social',
    partitioned: false,
  },
  {
    id: 'P2003',
    name: 'Instagram username',
    urlPattern: 'https://www.instagram.com/$1',
    estimatedCount: 500_000,
    priority: 'medium',
    category: 'social',
    partitioned: false,
  },
  {
    id: 'P2397',
    name: 'YouTube channel ID',
    urlPattern: 'https://www.youtube.com/channel/$1',
    estimatedCount: 500_000,
    priority: 'medium',
    category: 'social',
    partitioned: false,
  },
  {
    id: 'P2037',
    name: 'GitHub username',
    urlPattern: 'https://github.com/$1',
    estimatedCount: 200_000,
    priority: 'medium',
    category: 'social',
    partitioned: false,
  },
];

/**
 * Other identifier properties (~17M items)
 */
export const OTHER_PROPERTIES: ExternalIdProperty[] = [
  {
    id: 'P496',
    name: 'ORCID iD',
    urlPattern: 'https://orcid.org/$1',
    estimatedCount: 1_000_000,
    priority: 'medium',
    category: 'academic',
    partitioned: false,
  },
  {
    id: 'P698',
    name: 'PubMed ID',
    urlPattern: 'https://pubmed.ncbi.nlm.nih.gov/$1',
    estimatedCount: 10_000_000,
    priority: 'medium',
    category: 'academic',
    partitioned: true,
    prefixLength: 2,
    prefixExtractor: (id: string) => {
      // PubMed IDs are numeric, partition by first 2 digits
      return id.substring(0, 2).padStart(2, '0');
    },
  },
  {
    id: 'P932',
    name: 'PubMed Central ID',
    urlPattern: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC$1',
    estimatedCount: 5_000_000,
    priority: 'medium',
    category: 'academic',
    partitioned: true,
    prefixLength: 2,
    prefixExtractor: (id: string) => {
      // PMC IDs are numeric (without "PMC" prefix in value)
      const numericPart = id.replace(/^PMC/i, '');
      return numericPart.substring(0, 2).padStart(2, '0');
    },
  },
  {
    id: 'P434',
    name: 'MusicBrainz artist ID',
    urlPattern: 'https://musicbrainz.org/artist/$1',
    estimatedCount: 500_000,
    priority: 'low',
    category: 'media',
    partitioned: false,
  },
];

/**
 * All external ID properties
 */
export const ALL_EXTERNAL_ID_PROPERTIES: ExternalIdProperty[] = [
  ...HIGH_PRIORITY_PROPERTIES,
  ...SOCIAL_MEDIA_PROPERTIES,
  ...OTHER_PROPERTIES,
];

/**
 * Property lookup map
 */
export const PROPERTY_MAP: Map<string, ExternalIdProperty> = new Map(
  ALL_EXTERNAL_ID_PROPERTIES.map((p) => [p.id, p])
);

// =============================================================================
// Index Types
// =============================================================================

/**
 * External ID index entry (stored in Parquet)
 */
export interface ExternalIdEntry {
  /** External identifier value */
  id: string;
  /** Wikidata Q-ID */
  qid: string;
}

/**
 * External ID index file info
 */
export interface IndexFileInfo {
  /** Property ID */
  property: string;
  /** File name (relative path) */
  file: string;
  /** Partition prefix (if partitioned) */
  prefix?: string;
  /** Number of entries */
  count: number;
  /** File size in bytes */
  sizeBytes: number;
}

/**
 * Partition statistics
 */
export interface PartitionStats {
  /** Partition prefix */
  prefix: string;
  /** Number of entries */
  count: number;
  /** Estimated size in bytes */
  estimatedBytes: number;
}

/**
 * Property index statistics
 */
export interface PropertyIndexStats {
  /** Property ID */
  property: string;
  /** Property name */
  name: string;
  /** Total entries */
  totalEntries: number;
  /** Total files */
  totalFiles: number;
  /** Total size in bytes */
  totalSizeBytes: number;
  /** Is partitioned */
  partitioned: boolean;
  /** Partition stats (if partitioned) */
  partitions?: PartitionStats[];
}

/**
 * Index manifest
 */
export interface ExternalIdManifest {
  /** Version identifier */
  version: string;
  /** Generation timestamp */
  generatedAt: string;
  /** Wikidata dump date used */
  dumpDate: string;
  /** Total entries across all properties */
  totalEntries: number;
  /** Total files */
  totalFiles: number;
  /** Total size in bytes */
  totalSizeBytes: number;
  /** Per-property statistics */
  properties: PropertyIndexStats[];
  /** File index for quick lookup */
  files: IndexFileInfo[];
}

// =============================================================================
// Builder Types
// =============================================================================

/**
 * Buffer for accumulating entries before writing
 */
export interface IndexBuffer {
  /** Property ID */
  property: string;
  /** Partition prefix (if partitioned) */
  prefix?: string;
  /** Accumulated entries */
  entries: ExternalIdEntry[];
  /** Estimated size in bytes */
  estimatedBytes: number;
}

/**
 * Builder configuration
 */
export interface BuilderConfig {
  /** Input dump file path */
  inputPath: string;
  /** Output directory for indexes */
  outputDir: string;
  /** Properties to index (default: all) */
  properties?: string[];
  /** Maximum file size in bytes (default: 25MB) */
  maxFileSizeBytes: number;
  /** Batch size for processing */
  batchSize: number;
  /** Progress callback */
  onProgress?: (progress: BuilderProgress) => void;
  /** Verbose logging */
  verbose: boolean;
}

/**
 * Builder progress
 */
export interface BuilderProgress {
  /** Entities processed */
  entitiesProcessed: number;
  /** External IDs extracted */
  idsExtracted: number;
  /** Current entity ID */
  currentEntityId: string;
  /** Processing rate (entities/second) */
  rate: number;
  /** Files written */
  filesWritten: number;
  /** Per-property counts */
  propertyCounts: Record<string, number>;
}

/**
 * Builder result
 */
export interface BuilderResult {
  /** Duration in milliseconds */
  duration: number;
  /** Total entities processed */
  entitiesProcessed: number;
  /** Total external IDs indexed */
  idsIndexed: number;
  /** Files written */
  filesWritten: number;
  /** Total bytes written */
  bytesWritten: number;
  /** Generated manifest */
  manifest: ExternalIdManifest;
}

// =============================================================================
// Query Types
// =============================================================================

/**
 * Lookup result
 */
export interface LookupResult {
  /** External ID that was looked up */
  externalId: string;
  /** Property ID */
  property: string;
  /** Matched Wikidata Q-IDs (may be multiple if ID is shared) */
  qids: string[];
  /** Whether the lookup was successful */
  found: boolean;
}

/**
 * Batch lookup result
 */
export interface BatchLookupResult {
  /** Results keyed by external ID */
  results: Map<string, LookupResult>;
  /** IDs that were not found */
  notFound: string[];
  /** Total lookup time in ms */
  durationMs: number;
}

/**
 * Query options
 */
export interface QueryOptions {
  /** Property to query */
  property: string;
  /** Case-insensitive matching (for usernames) */
  caseInsensitive?: boolean;
}
