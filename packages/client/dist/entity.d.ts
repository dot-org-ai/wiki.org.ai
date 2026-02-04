/**
 * Entity operations for the Wikidata client
 * @module entity
 */
import type { WikidataClient, RequestOptions } from './client.js';
import type { WikidataEntity, DataValue } from '@wiki.org.ai/types';
/**
 * Entity query options
 */
export interface EntityQueryOptions extends RequestOptions {
    /** Properties to include in the response */
    props?: Array<'labels' | 'descriptions' | 'aliases' | 'claims' | 'sitelinks'>;
    /** Languages to include */
    languages?: string[];
    /** Claim properties to include */
    claims?: string[];
}
/**
 * Related entities query result
 */
export interface RelatedEntitiesResult {
    /** The entity ID */
    entityId: string;
    /** Instance of (P31) values */
    instanceOf: string[];
    /** Subclass of (P279) values */
    subclassOf: string[];
    /** Part of (P361) values */
    partOf: string[];
    /** Has parts (P527) */
    hasParts: string[];
    /** Country (P17) */
    country: string | null;
    /** Located in (P131) */
    locatedIn: string[];
}
/**
 * Entity with resolved labels
 */
export interface EntityWithLabels {
    /** The entity */
    entity: WikidataEntity;
    /** Map of entity ID to label */
    resolvedLabels: Map<string, string>;
}
/**
 * Instances of type result
 */
export interface InstancesOfResult {
    /** Entities that are instances of the type */
    entities: WikidataEntity[];
    /** Total count of instances */
    total: number;
    /** Whether there are more results */
    hasMore: boolean;
    /** Continuation token for pagination */
    continuation?: string;
}
export declare class EntityOperations {
    private client;
    private readonly internalClient;
    constructor(client: WikidataClient);
    /**
     * Get an entity by ID
     *
     * @param id - Entity ID (e.g., 'Q42')
     * @param options - Query options
     * @returns The entity or null if not found
     *
     * @example
     * ```typescript
     * const entity = await ops.get('Q42');
     * if (entity) {
     *   console.log(getLabel(entity, 'en')); // Douglas Adams
     * }
     * ```
     */
    get(id: string, options?: EntityQueryOptions): Promise<WikidataEntity | null>;
    /**
     * Get multiple entities by IDs
     *
     * @param ids - Array of entity IDs
     * @param options - Query options
     * @returns Map of entity ID to entity
     *
     * @example
     * ```typescript
     * const entities = await ops.getMany(['Q42', 'Q76', 'Q5']);
     * entities.forEach((entity, id) => {
     *   console.log(`${id}: ${getLabel(entity, 'en')}`);
     * });
     * ```
     */
    getMany(ids: string[], options?: EntityQueryOptions): Promise<Map<string, WikidataEntity>>;
    /**
     * Get entity label in a specific language
     *
     * @param id - Entity ID
     * @param language - Language code (uses client default if not specified)
     * @returns The label or null if not found
     *
     * @example
     * ```typescript
     * const label = await ops.getLabel('Q42', 'de');
     * console.log(label); // Douglas Adams
     * ```
     */
    getLabel(id: string, language?: string): Promise<string | null>;
    /**
     * Get entity description in a specific language
     *
     * @param id - Entity ID
     * @param language - Language code (uses client default if not specified)
     * @returns The description or null if not found
     */
    getDescription(id: string, language?: string): Promise<string | null>;
    /**
     * Get entity aliases in a specific language
     *
     * @param id - Entity ID
     * @param language - Language code
     * @returns Array of aliases
     */
    getAliases(id: string, language?: string): Promise<string[]>;
    /**
     * Get entity with all referenced entities' labels resolved
     *
     * @param id - Entity ID
     * @param language - Language code
     * @returns Entity with resolved labels or null if not found
     *
     * @example
     * ```typescript
     * const result = await ops.getWithLabels('Q42', 'en');
     * if (result) {
     *   const { entity, resolvedLabels } = result;
     *   // resolvedLabels contains labels for all referenced entities
     * }
     * ```
     */
    getWithLabels(id: string, language?: string): Promise<EntityWithLabels | null>;
    /**
     * Get related entities (instance of, subclass of, etc.)
     *
     * @param id - Entity ID
     * @returns Related entities result or null if entity not found
     */
    getRelated(id: string): Promise<RelatedEntitiesResult | null>;
    /**
     * Check if an entity is an instance of a specific type
     *
     * @param id - Entity ID to check
     * @param typeId - Type entity ID (e.g., 'Q5' for human)
     * @returns True if the entity is an instance of the type
     *
     * @example
     * ```typescript
     * const isHuman = await ops.isInstanceOf('Q42', 'Q5');
     * console.log(isHuman); // true (Douglas Adams is a human)
     * ```
     */
    isInstanceOf(id: string, typeId: string): Promise<boolean>;
    /**
     * Check if an entity is a subclass of a specific type
     *
     * @param id - Entity ID to check
     * @param typeId - Type entity ID
     * @returns True if the entity is a subclass of the type
     */
    isSubclassOf(id: string, typeId: string): Promise<boolean>;
    /**
     * Get all instances of a type (paginated)
     *
     * @param typeId - Type entity ID (e.g., 'Q5' for human)
     * @param options - Pagination options
     * @returns Instances result with pagination info
     *
     * @example
     * ```typescript
     * const result = await ops.getInstancesOf('Q5', { limit: 100 });
     * console.log(`Found ${result.total} humans`);
     * ```
     */
    getInstancesOf(typeId: string, options?: {
        limit?: number;
        offset?: number;
        continuation?: string;
    }): Promise<InstancesOfResult>;
    /**
     * Get all subclasses of a type
     *
     * @param typeId - Type entity ID
     * @param options - Query options
     * @returns Array of subclass entities
     *
     * @example
     * ```typescript
     * const subclasses = await ops.getSubclassesOf('Q5');
     * // Returns subclasses of human (e.g., adult, child, etc.)
     * ```
     */
    getSubclassesOf(typeId: string, options?: {
        limit?: number;
        recursive?: boolean;
    }): Promise<WikidataEntity[]>;
    /**
     * Get a property value from an entity
     *
     * @param id - Entity ID
     * @param property - Property ID
     * @returns The property value or null if not found
     *
     * @example
     * ```typescript
     * const birthDate = await ops.getPropertyValue('Q42', 'P569');
     * ```
     */
    getPropertyValue(id: string, property: string): Promise<DataValue | null>;
    /**
     * Get all values for a property from an entity
     *
     * @param id - Entity ID
     * @param property - Property ID
     * @returns Array of property values
     */
    getPropertyValues(id: string, property: string): Promise<DataValue[]>;
    /**
     * Get the Wikipedia URL for an item
     *
     * @param id - Item ID
     * @param language - Language code for Wikipedia (default: 'en')
     * @returns Wikipedia URL or null if no sitelink exists
     */
    getWikipediaUrl(id: string, language?: string): Promise<string | null>;
    /**
     * Get the image URL for an entity
     *
     * @param id - Entity ID
     * @param width - Desired image width in pixels
     * @returns Image URL or null if no image exists
     */
    getImageUrl(id: string, width?: number): Promise<string | null>;
    /**
     * Build query parameters from options
     * @internal
     */
    private buildQueryParams;
}
/**
 * Create entity operations for a client
 *
 * @param client - WikidataClient instance
 * @returns EntityOperations instance
 */
export declare function createEntityOperations(client: WikidataClient): EntityOperations;
//# sourceMappingURL=entity.d.ts.map