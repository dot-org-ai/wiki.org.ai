/**
 * @wiki.org.ai/client
 * ParqueDB client SDK for Wikidata
 *
 * @example
 * ```typescript
 * import { WikidataClient } from '@wiki.org.ai/client';
 *
 * const wiki = new WikidataClient({ baseUrl: 'https://wiki.org.ai' });
 *
 * // Entity lookup
 * const entity = await wiki.entity('Q42');  // Douglas Adams
 * const entities = await wiki.entities(['Q42', 'Q76', 'Q5']);  // Batch lookup
 *
 * // Search by label
 * const results = await wiki.search('albert einstein', {
 *   language: 'en',
 *   limit: 10,
 *   types: ['Q5']  // humans only
 * });
 *
 * // Autocomplete
 * const suggestions = await wiki.autocomplete('einst', { language: 'en', limit: 5 });
 *
 * // External ID lookup
 * const movie = await wiki.byExternalId('P345', 'tt0111161');  // IMDb ID
 *
 * // Geo queries
 * const nearby = await wiki.geo.nearby({
 *   lat: 48.8584,
 *   lng: 2.2945,
 *   radius: 1000,
 *   types: ['Q570116']  // tourist attractions
 * });
 *
 * // Relationship traversal
 * const children = await wiki.related('Q76', 'P40');  // Obama's children
 * const parents = await wiki.related('Q76', 'P40', { reverse: true });  // Obama's parents
 *
 * // Type queries
 * const humans = await wiki.instancesOf('Q5', { limit: 100 });
 * const subclasses = await wiki.subclassesOf('Q5');
 * ```
 *
 * @packageDocumentation
 */

// Client core
export {
  WikidataClient as BaseClient,
  createClient,
  type WikidataClientOptions,
  type RequestOptions,
  type ApiResponse,
} from './client.js';

// Entity operations
export {
  EntityOperations,
  createEntityOperations,
  type EntityQueryOptions,
  type RelatedEntitiesResult,
  type EntityWithLabels,
  type InstancesOfResult,
} from './entity.js';

// Search operations
export {
  SearchOperations,
  createSearchOperations,
  type SearchResult,
  type SearchResponse,
  type SearchOptions,
  type AutocompleteOptions,
  type AutocompleteSuggestion,
} from './search.js';

// External ID operations
export {
  ExternalIdOperations,
  createExternalIdOperations,
  ExternalIdProperties,
  type ExternalIdResult,
  type BatchExternalIdResult,
} from './external-id.js';

// Geo operations
export {
  GeoOperations,
  createGeoOperations,
  type BoundingBox,
  type GeoPoint,
  type GeoEntity,
  type GeoQueryResponse,
  type GeoQueryOptions,
  type NearbyQueryOptions,
  type WithinBoundsOptions,
} from './geo.js';

// Related operations
export {
  RelatedOperations,
  createRelatedOperations,
  RelationshipProperties,
  type RelatedEntity,
  type RelatedQueryOptions,
  type RelatedQueryResponse,
  type TraversalOptions,
  type EntityPath,
} from './related.js';

// Cache
export {
  LRUCache,
  createCache,
  CacheKeys,
  type CacheOptions,
  type CacheStats,
} from './cache.js';

// Errors
export {
  WikidataError,
  WikidataApiError,
  WikidataTimeoutError,
  WikidataNetworkError,
  WikidataValidationError,
  WikidataNotFoundError,
  WikidataCacheError,
  WikidataBatchError,
  isWikidataError,
  isWikidataApiError,
  isWikidataTimeoutError,
  isWikidataNotFoundError,
} from './errors.js';

// Re-export types for convenience
export type {
  WikidataEntity,
  Item,
  Property,
  Lexeme,
  EntityType,
  Claims,
  Statement,
  DataValue,
  DataValueType,
  StringValue,
  WikibaseEntityIdValue,
  GlobeCoordinateValue,
  QuantityValue,
  TimeValue,
} from '@wiki.org.ai/types';

// Re-export helper functions
export {
  getLabel,
  getDescription,
  getAliases,
  getStatements,
  getBestStatements,
  getStatementValue,
  hasClaimValue,
  getReferencedEntityIds,
  isValidEntityId,
  isItemId,
  isPropertyId,
  isLexemeId,
  getEntityType,
  getNumericId,
  isItem,
  isProperty,
  isLexeme,
  getWikipediaUrl,
  CommonProperties,
  CommonItems,
} from '@wiki.org.ai/types';

// Import for the unified client
import { WikidataClient as BaseClient, type WikidataClientOptions, type RequestOptions } from './client.js';
import { EntityOperations, type InstancesOfResult } from './entity.js';
import { SearchOperations, type SearchOptions, type SearchResponse, type AutocompleteOptions, type AutocompleteSuggestion } from './search.js';
import { ExternalIdOperations } from './external-id.js';
import { GeoOperations } from './geo.js';
import { RelatedOperations, type RelatedQueryOptions, type RelatedQueryResponse } from './related.js';
import type { WikidataEntity } from '@wiki.org.ai/types';

/**
 * Full-featured Wikidata client with all operations
 *
 * This is the main entry point for the SDK, providing a unified API
 * for all Wikidata operations.
 *
 * @example
 * ```typescript
 * const wiki = new WikidataClient({ baseUrl: 'https://wiki.org.ai' });
 *
 * // Simple entity lookup
 * const entity = await wiki.entity('Q42');
 *
 * // Search
 * const results = await wiki.search('einstein', { types: ['Q5'] });
 *
 * // Geo queries
 * const nearby = await wiki.geo.nearby({ lat: 48.8584, lng: 2.2945, radius: 1000 });
 *
 * // Relationships
 * const children = await wiki.related('Q76', 'P40');
 * ```
 */
export class WikidataClient {
  /** Base client instance for direct access */
  public readonly client: BaseClient;

  /** Entity operations */
  public readonly entityOps: EntityOperations;

  /** Search operations */
  public readonly searchOps: SearchOperations;

  /** External ID operations */
  public readonly externalIds: ExternalIdOperations;

  /** Geo operations */
  public readonly geo: GeoOperations;

  /** Related operations */
  public readonly relatedOps: RelatedOperations;

  constructor(options: WikidataClientOptions) {
    this.client = new BaseClient(options);
    this.entityOps = new EntityOperations(this.client);
    this.searchOps = new SearchOperations(this.client);
    this.externalIds = new ExternalIdOperations(this.client);
    this.geo = new GeoOperations(this.client);
    this.relatedOps = new RelatedOperations(this.client);
  }

  /**
   * Get a single entity by ID
   *
   * @param id - Entity ID (e.g., 'Q42' for Douglas Adams)
   * @param options - Request options
   * @returns The entity or null if not found
   *
   * @example
   * ```typescript
   * const entity = await wiki.entity('Q42');
   * console.log(entity?.labels.en.value); // Douglas Adams
   * ```
   */
  async entity(id: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.entityOps.get(id, options);
  }

  /**
   * Get multiple entities by IDs (batch lookup)
   *
   * @param ids - Array of entity IDs
   * @param options - Request options
   * @returns Map of entity ID to entity
   *
   * @example
   * ```typescript
   * const entities = await wiki.entities(['Q42', 'Q76', 'Q5']);
   * entities.forEach((entity, id) => {
   *   console.log(`${id}: ${entity.labels.en?.value}`);
   * });
   * ```
   */
  async entities(ids: string[], options?: RequestOptions): Promise<Map<string, WikidataEntity>> {
    return this.client.getEntities(ids, options);
  }

  /**
   * Search for entities by label
   *
   * @param query - Search query
   * @param options - Search options including language, limit, and type filters
   * @returns Search response with results
   *
   * @example
   * ```typescript
   * const results = await wiki.search('albert einstein', {
   *   language: 'en',
   *   limit: 10,
   *   types: ['Q5']  // humans only
   * });
   *
   * for (const result of results.results) {
   *   console.log(`${result.id}: ${result.label}`);
   * }
   * ```
   */
  async search(query: string, options?: SearchOptions): Promise<SearchResponse> {
    return this.searchOps.search(query, options);
  }

  /**
   * Get autocomplete suggestions for a partial query
   *
   * @param prefix - Partial search query
   * @param options - Autocomplete options
   * @returns Array of suggestions
   *
   * @example
   * ```typescript
   * const suggestions = await wiki.autocomplete('einst', {
   *   language: 'en',
   *   limit: 5
   * });
   *
   * for (const s of suggestions) {
   *   console.log(`${s.label} (${s.id})`);
   * }
   * ```
   */
  async autocomplete(prefix: string, options?: AutocompleteOptions): Promise<AutocompleteSuggestion[]> {
    return this.searchOps.autocomplete(prefix, options);
  }

  /**
   * Look up an entity by external ID
   *
   * @param propertyId - Property ID for the external identifier (e.g., 'P345' for IMDb)
   * @param externalId - The external identifier value
   * @param options - Request options
   * @returns The matching entity or null
   *
   * @example
   * ```typescript
   * // Find by IMDb ID
   * const movie = await wiki.byExternalId('P345', 'tt0111161');
   *
   * // Find by DOI
   * const paper = await wiki.byExternalId('P356', '10.1000/xyz');
   * ```
   */
  async byExternalId(
    propertyId: string,
    externalId: string,
    options?: RequestOptions
  ): Promise<WikidataEntity | null> {
    return this.externalIds.lookup(propertyId, externalId, options);
  }

  /**
   * Get related entities via a specific property
   *
   * @param entityId - Source entity ID
   * @param propertyId - Property ID for the relationship
   * @param options - Query options including reverse flag
   * @returns Related entities response
   *
   * @example
   * ```typescript
   * // Get Obama's children (P40 forward)
   * const children = await wiki.related('Q76', 'P40');
   *
   * // Get Obama's parents (P40 reverse)
   * const parents = await wiki.related('Q76', 'P40', { reverse: true });
   * ```
   */
  async related(
    entityId: string,
    propertyId: string,
    options?: RelatedQueryOptions
  ): Promise<RelatedQueryResponse> {
    return this.relatedOps.get(entityId, propertyId, options);
  }

  /**
   * Get all instances of a type
   *
   * @param typeId - Type entity ID (e.g., 'Q5' for human)
   * @param options - Pagination options
   * @returns Instances result with pagination info
   *
   * @example
   * ```typescript
   * const result = await wiki.instancesOf('Q5', { limit: 100 });
   * console.log(`Found ${result.total} humans`);
   * ```
   */
  async instancesOf(
    typeId: string,
    options?: { limit?: number; offset?: number; continuation?: string }
  ): Promise<InstancesOfResult> {
    return this.entityOps.getInstancesOf(typeId, options);
  }

  /**
   * Get all subclasses of a type
   *
   * @param typeId - Type entity ID
   * @param options - Query options
   * @returns Array of subclass entities
   *
   * @example
   * ```typescript
   * const subclasses = await wiki.subclassesOf('Q5');
   * ```
   */
  async subclassesOf(
    typeId: string,
    options?: { limit?: number; recursive?: boolean }
  ): Promise<WikidataEntity[]> {
    return this.entityOps.getSubclassesOf(typeId, options);
  }

  /**
   * Health check
   *
   * @returns Health status and version
   */
  async healthCheck(): Promise<{ status: string; version: string }> {
    return this.client.healthCheck();
  }

  /**
   * Get the default language
   */
  getDefaultLanguage(): string {
    return this.client.getDefaultLanguage();
  }

  /**
   * Set the default language
   */
  setDefaultLanguage(language: string): void {
    this.client.setDefaultLanguage(language);
  }

  /**
   * Clear the cache
   */
  clearCache(): void {
    this.client.clearCache();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return this.client.getCacheStats();
  }
}

/**
 * Create a full-featured Wikidata client
 *
 * @param baseUrl - API base URL
 * @param options - Additional client options
 * @returns WikidataClient instance
 *
 * @example
 * ```typescript
 * const wiki = createWikidata('https://wiki.org.ai', {
 *   defaultLanguage: 'de',
 *   timeout: 60000
 * });
 * ```
 */
export function createWikidata(
  baseUrl: string,
  options?: Omit<WikidataClientOptions, 'baseUrl'>
): WikidataClient {
  return new WikidataClient({ baseUrl, ...options });
}

/**
 * Default export
 */
export default WikidataClient;
