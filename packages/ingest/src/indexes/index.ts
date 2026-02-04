/**
 * Wikidata Indexes
 *
 * Specialized indexes for efficient Wikidata queries.
 *
 * Index Types:
 * - Search Indexes: Trigram, Prefix, and Normalized for full-text search
 * - Relationship Indexes: For traversing entity relationships
 */

// =============================================================================
// Search Index Types
// =============================================================================

export type {
  SupportedLanguage,
  TrigramEntry,
  TrigramRecord,
  TrigramPartition,
  PrefixEntry,
  PrefixRecord,
  NormalizedRecord,
  NormalizationOptions,
  LanguageIndexStats,
  IndexManifest,
  IndexableEntity,
  IndexBuildProgress,
  IndexBuilderConfig,
  SearchResult,
  SearchOptions,
  IndexCheckpoint,
} from './types.js';

export {
  SUPPORTED_LANGUAGES,
  LANGUAGE_CONFIG,
  PREFIX_CONFIG,
  DEFAULT_NORMALIZATION,
  DEFAULT_INDEX_CONFIG,
  DEFAULT_SEARCH_OPTIONS,
} from './types.js';

// =============================================================================
// Trigram Index
// =============================================================================

export {
  generateTrigrams,
  generateInternalTrigrams,
  getTrigramPartition,
  calculateEntityScore,
  TrigramBuffer,
  trigramSimilarity,
  getSearchTrigrams,
  calculateTrigramScore,
  buildTrigramIndex,
} from './trigram.js';

// =============================================================================
// Prefix Index
// =============================================================================

export {
  generatePrefixes,
  generateWordPrefixes,
  getPrefixPartition,
  PrefixBuffer,
  getPrefixSearchFiles,
  rankPrefixMatches,
  buildPrefixIndex,
} from './prefix.js';

// =============================================================================
// Normalized Index
// =============================================================================

export {
  removeDiacritics,
  removePunctuation,
  collapseWhitespace,
  normalizeText,
  getNormalizedKey,
  NormalizedBuffer,
  normalizedEquals,
  normalizedSimilarity,
  buildNormalizedIndex,
} from './normalized.js';

// =============================================================================
// Search Utilities
// =============================================================================

export {
  IndexLoader,
  searchExact,
  searchPrefix,
  searchTrigram,
  search,
  getAvailableLanguages,
  getIndexStats,
  validateIndex,
} from './search.js';

// =============================================================================
// Relationship Indexes
// =============================================================================

export * from './relationships/index.js';

// =============================================================================
// Concordance Indexes
// =============================================================================

export * as concordance from './concordance/index.js';
