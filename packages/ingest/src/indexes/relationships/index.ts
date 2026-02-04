/**
 * Relationship Traversal Indexes
 *
 * Provides efficient forward and reverse indexes for Wikidata relationship queries.
 *
 * Forward queries: "What is Q42 an instance of?" (subject -> objects)
 * Reverse queries: "What items are instances of Q5?" (object -> subjects)
 *
 * @example
 * ```typescript
 * import { RelationshipIndexBuilder, RelationshipQuery } from './indexes/relationships';
 *
 * // Build indexes
 * const builder = new RelationshipIndexBuilder({
 *   inputPath: './latest-all.json.gz',
 *   outputDir: './indexes/relationships',
 *   version: '2026-02-03',
 * });
 * await builder.build();
 *
 * // Query indexes
 * const query = new RelationshipQuery('./indexes/relationships');
 * await query.init();
 *
 * // Forward: What is Douglas Adams (Q42) an instance of?
 * const types = await query.queryForward({ subject: 'Q42', property: 'P31' });
 * // Result: ['Q5', 'Q36180', ...] (Human, Writer, ...)
 *
 * // Reverse: What are instances of Human (Q5)?
 * const humans = await query.queryReverse({ object: 'Q5', property: 'P31', limit: 100 });
 * // Result: ['Q42', 'Q76', ...] (Douglas Adams, Barack Obama, ...)
 * ```
 */

// Types
export type {
  PropertyCategory,
  RelationshipPropertyConfig,
  ForwardRelation,
  ReverseRelation,
  PropertyIndexManifest,
  RelationshipManifest,
  ForwardQueryOptions,
  ReverseQueryOptions,
  RelationQueryResult,
  BuildProgress,
  BuilderConfig,
  BuilderCheckpoint,
} from './types.js';

export {
  RELATIONSHIP_PROPERTIES,
  PROPERTY_CONFIG_MAP,
  DEFAULT_BUILDER_CONFIG,
  getPropertyConfig,
  encodeRank,
  decodeRank,
} from './types.js';

// Builder
export { RelationshipIndexBuilder, applyIncrementalUpdates } from './builder.js';

// Query
export {
  RelationshipQuery,
  createQuery,
  quickForward,
  quickReverse,
  // Convenience functions
  getInstanceOf,
  getInstancesOf,
  getSubclassOf,
  getSubclassesOf,
  getCountry,
  getEntitiesInCountry,
  getLocatedIn,
  getPartOf,
  getHasParts,
  getFamilyRelations,
  getSequence,
} from './query.js';
