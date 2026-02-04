/**
 * Type definitions for search and label indexes
 * Optimized for full-text search on Wikidata labels and descriptions
 */

// =============================================================================
// Language Configuration
// =============================================================================

/**
 * Supported languages for indexing
 * Ordered by approximate entity coverage
 */
export const SUPPORTED_LANGUAGES = [
  'en',  // English (~80M items) - required
  'de',  // German (~15M)
  'fr',  // French (~12M)
  'es',  // Spanish (~10M)
  'zh',  // Chinese (~8M)
  'ja',  // Japanese (~6M)
  'ru',  // Russian (~5M)
  'pt',  // Portuguese (~4M)
  'it',  // Italian (~3.5M)
] as const;

export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];

/**
 * Language configuration with estimated entity counts
 */
export const LANGUAGE_CONFIG: Record<SupportedLanguage, {
  name: string;
  estimatedItems: number;
  priority: number;
}> = {
  en: { name: 'English', estimatedItems: 80_000_000, priority: 1 },
  de: { name: 'German', estimatedItems: 15_000_000, priority: 2 },
  fr: { name: 'French', estimatedItems: 12_000_000, priority: 3 },
  es: { name: 'Spanish', estimatedItems: 10_000_000, priority: 4 },
  zh: { name: 'Chinese', estimatedItems: 8_000_000, priority: 5 },
  ja: { name: 'Japanese', estimatedItems: 6_000_000, priority: 6 },
  ru: { name: 'Russian', estimatedItems: 5_000_000, priority: 7 },
  pt: { name: 'Portuguese', estimatedItems: 4_000_000, priority: 8 },
  it: { name: 'Italian', estimatedItems: 3_500_000, priority: 9 },
};

// =============================================================================
// Trigram Index Types
// =============================================================================

/**
 * Single trigram entry for an entity
 */
export interface TrigramEntry {
  /** Entity QID (e.g., "Q42") */
  qid: string;
  /** Relevance score (based on sitelinks, popularity) */
  score: number;
}

/**
 * Trigram index record stored in Parquet
 */
export interface TrigramRecord {
  /** 3-character trigram (e.g., "dou", "ous", "gla") */
  trigram: string;
  /** Entity ID */
  qid: string;
  /** Relevance score (0-1000) */
  score: number;
}

/**
 * Trigram index partition info
 */
export interface TrigramPartition {
  /** Partition key (first 3 chars, e.g., "aaa", "dou") */
  partition: string;
  /** File path */
  filePath: string;
  /** Number of entries */
  count: number;
  /** File size in bytes */
  sizeBytes: number;
  /** Unique trigrams in this partition */
  uniqueTrigrams: number;
}

// =============================================================================
// Prefix Index Types
// =============================================================================

/**
 * Single prefix entry for autocomplete
 */
export interface PrefixEntry {
  /** Entity QID */
  qid: string;
  /** Full label text */
  label: string;
  /** Entity description */
  description: string | null;
  /** Relevance score for sorting */
  score: number;
}

/**
 * Prefix index record stored in Parquet
 */
export interface PrefixRecord {
  /** Normalized prefix (1-10 chars) */
  prefix: string;
  /** Entity ID */
  qid: string;
  /** Full label */
  label: string;
  /** Description (can be null) */
  description: string | null;
  /** Relevance score (0-1000) */
  score: number;
}

/**
 * Prefix length configuration
 */
export const PREFIX_CONFIG = {
  /** Minimum prefix length to index */
  minLength: 1,
  /** Maximum prefix length to index */
  maxLength: 10,
  /** Maximum entries per prefix */
  maxEntriesPerPrefix: 100,
} as const;

// =============================================================================
// Normalized Index Types
// =============================================================================

/**
 * Normalized label record for exact matching
 */
export interface NormalizedRecord {
  /** Normalized label (ASCII-folded, lowercase, no punctuation) */
  normalized: string;
  /** Entity ID */
  qid: string;
  /** Original label */
  original: string;
  /** Relevance score for disambiguation */
  score: number;
}

/**
 * Normalization options
 */
export interface NormalizationOptions {
  /** Remove diacritics (ASCII-fold) */
  removeDiacritics: boolean;
  /** Convert to lowercase */
  lowercase: boolean;
  /** Remove punctuation */
  removePunctuation: boolean;
  /** Collapse whitespace */
  collapseWhitespace: boolean;
}

export const DEFAULT_NORMALIZATION: NormalizationOptions = {
  removeDiacritics: true,
  lowercase: true,
  removePunctuation: true,
  collapseWhitespace: true,
};

// =============================================================================
// Index Manifest Types
// =============================================================================

/**
 * Statistics for a single language index
 */
export interface LanguageIndexStats {
  /** Language code */
  language: SupportedLanguage;
  /** Total entities indexed */
  totalEntities: number;
  /** Total labels indexed */
  totalLabels: number;
  /** Total aliases indexed */
  totalAliases: number;
  /** Trigram index stats */
  trigrams: {
    files: number;
    totalEntries: number;
    uniqueTrigrams: number;
    sizeBytes: number;
  };
  /** Prefix index stats */
  prefixes: {
    files: number;
    totalEntries: number;
    uniquePrefixes: number;
    sizeBytes: number;
  };
  /** Normalized index stats */
  normalized: {
    files: number;
    totalEntries: number;
    uniqueLabels: number;
    sizeBytes: number;
  };
}

/**
 * Complete index manifest
 */
export interface IndexManifest {
  /** Version identifier (e.g., "2026-01-21") */
  version: string;
  /** Generation timestamp */
  generatedAt: string;
  /** Total index size in bytes */
  totalSizeBytes: number;
  /** Total file count */
  totalFiles: number;
  /** Per-language statistics */
  languages: Record<SupportedLanguage, LanguageIndexStats>;
  /** Build configuration */
  config: {
    maxFileSizeBytes: number;
    prefixMinLength: number;
    prefixMaxLength: number;
    maxEntriesPerPrefix: number;
  };
}

// =============================================================================
// Index Builder Types
// =============================================================================

/**
 * Entity data needed for index building
 */
export interface IndexableEntity {
  /** Entity ID (Q-number) */
  qid: string;
  /** Labels by language */
  labels: Record<string, string>;
  /** Descriptions by language */
  descriptions: Record<string, string>;
  /** Aliases by language */
  aliases: Record<string, string[]>;
  /** Sitelink count (for scoring) */
  sitelinkCount: number;
  /** Is this entity a disambiguation page */
  isDisambiguation: boolean;
}

/**
 * Progress callback for index building
 */
export interface IndexBuildProgress {
  /** Current phase */
  phase: 'scanning' | 'building' | 'writing' | 'finalizing';
  /** Language being processed */
  language: SupportedLanguage | null;
  /** Entities processed */
  entitiesProcessed: number;
  /** Total entities (if known) */
  totalEntities: number | null;
  /** Files written */
  filesWritten: number;
  /** Bytes written */
  bytesWritten: number;
  /** Processing rate (entities/second) */
  rate: number;
  /** Duration so far (ms) */
  duration: number;
}

/**
 * Index builder configuration
 */
export interface IndexBuilderConfig {
  /** Output directory for indexes */
  outputDir: string;
  /** Languages to index */
  languages: SupportedLanguage[];
  /** Maximum file size in bytes */
  maxFileSizeBytes: number;
  /** Build trigram index */
  buildTrigrams: boolean;
  /** Build prefix index */
  buildPrefixes: boolean;
  /** Build normalized index */
  buildNormalized: boolean;
  /** Resume from checkpoint */
  resumeFrom?: string;
  /** Progress callback */
  onProgress?: (progress: IndexBuildProgress) => void;
  /** Verbose logging */
  verbose: boolean;
}

/**
 * Default index builder configuration
 */
export const DEFAULT_INDEX_CONFIG: Partial<IndexBuilderConfig> = {
  languages: ['en'],
  maxFileSizeBytes: 25 * 1024 * 1024, // 25MB
  buildTrigrams: true,
  buildPrefixes: true,
  buildNormalized: true,
  verbose: false,
};

// =============================================================================
// Search Types
// =============================================================================

/**
 * Search result from any index type
 */
export interface SearchResult {
  /** Entity ID */
  qid: string;
  /** Label text */
  label: string;
  /** Description */
  description: string | null;
  /** Match score (0-1) */
  score: number;
  /** How the match was found */
  matchType: 'exact' | 'prefix' | 'trigram';
}

/**
 * Search options
 */
export interface SearchOptions {
  /** Language to search */
  language: SupportedLanguage;
  /** Maximum results to return */
  limit: number;
  /** Minimum score threshold */
  minScore?: number;
  /** Include descriptions in search */
  searchDescriptions?: boolean;
  /** Search types to use */
  searchTypes?: Array<'exact' | 'prefix' | 'trigram'>;
}

export const DEFAULT_SEARCH_OPTIONS: Partial<SearchOptions> = {
  limit: 10,
  minScore: 0.1,
  searchDescriptions: false,
  searchTypes: ['exact', 'prefix', 'trigram'],
};

// =============================================================================
// Checkpoint Types
// =============================================================================

/**
 * Checkpoint for resumable index building
 */
export interface IndexCheckpoint {
  /** Last processed entity ID */
  lastEntityId: string;
  /** Entities processed */
  entitiesProcessed: number;
  /** Languages completed */
  languagesCompleted: SupportedLanguage[];
  /** Current language being processed */
  currentLanguage: SupportedLanguage | null;
  /** Timestamp */
  timestamp: string;
  /** Partial file paths */
  partialFiles: string[];
}
