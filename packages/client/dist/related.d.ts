/**
 * Relationship traversal operations for the Wikidata client
 * @module related
 */
import type { WikidataClient, RequestOptions } from './client.js';
import type { WikidataEntity } from '@wiki.org.ai/types';
/**
 * Related entity result
 */
export interface RelatedEntity {
    /** Entity ID */
    id: string;
    /** Label in the requested language */
    label: string | null;
    /** Description in the requested language */
    description: string | null;
    /** Relationship property ID */
    propertyId: string;
    /** Whether this is a reverse relationship */
    reverse: boolean;
    /** Full entity (if requested) */
    entity?: WikidataEntity;
}
/**
 * Relationship query options
 */
export interface RelatedQueryOptions extends RequestOptions {
    /** Return reverse relationships (entity is the object, not subject) */
    reverse?: boolean;
    /** Language for labels */
    language?: string;
    /** Maximum number of results */
    limit?: number;
    /** Include full entity data */
    includeEntity?: boolean;
    /** Continuation token */
    continuation?: string;
}
/**
 * Relationship query response
 */
export interface RelatedQueryResponse {
    /** Related entities */
    entities: RelatedEntity[];
    /** Total count */
    total: number;
    /** Continuation token */
    continuation?: string;
}
/**
 * Graph traversal options
 */
export interface TraversalOptions extends RequestOptions {
    /** Maximum depth to traverse */
    maxDepth?: number;
    /** Maximum total entities to return */
    maxEntities?: number;
    /** Properties to traverse */
    properties?: string[];
    /** Direction: 'forward', 'reverse', or 'both' */
    direction?: 'forward' | 'reverse' | 'both';
    /** Language for labels */
    language?: string;
}
/**
 * Path between entities
 */
export interface EntityPath {
    /** Source entity ID */
    source: string;
    /** Target entity ID */
    target: string;
    /** Path of entity IDs from source to target */
    path: string[];
    /** Properties connecting each hop */
    properties: string[];
    /** Length of the path (number of hops) */
    length: number;
}
/**
 * Common relationship properties
 */
export declare const RelationshipProperties: {
    /** Parent (P40 reverse) */
    readonly parent: "P40";
    /** Child (P40 forward) */
    readonly child: "P40";
    /** Spouse (P26) */
    readonly spouse: "P26";
    /** Sibling (P3373) */
    readonly sibling: "P3373";
    /** Employer (P108) */
    readonly employer: "P108";
    /** Educated at (P69) */
    readonly educatedAt: "P69";
    /** Member of (P463) */
    readonly memberOf: "P463";
    /** Award received (P166) */
    readonly awardReceived: "P166";
    /** Place of birth (P19) */
    readonly placeOfBirth: "P19";
    /** Place of death (P20) */
    readonly placeOfDeath: "P20";
    /** Citizenship (P27) */
    readonly citizenship: "P27";
    /** Author (P50) */
    readonly author: "P50";
    /** Director (P57) */
    readonly director: "P57";
    /** Cast member (P161) */
    readonly castMember: "P161";
    /** Producer (P162) */
    readonly producer: "P162";
    /** Composer (P86) */
    readonly composer: "P86";
    /** Part of (P361) */
    readonly partOf: "P361";
    /** Has part (P527) */
    readonly hasPart: "P527";
    /** Follows (P155) */
    readonly follows: "P155";
    /** Followed by (P156) */
    readonly followedBy: "P156";
    /** Located in (P131) */
    readonly locatedIn: "P131";
    /** Headquarters location (P159) */
    readonly headquarters: "P159";
    /** Founded by (P112) */
    readonly foundedBy: "P112";
    /** CEO (P169) */
    readonly ceo: "P169";
    /** Parent organization (P749) */
    readonly parentOrganization: "P749";
    /** Subsidiary (P355) */
    readonly subsidiary: "P355";
};
export declare class RelatedOperations {
    private client;
    private readonly internalClient;
    constructor(client: WikidataClient);
    /**
     * Get related entities via a specific property
     *
     * @param entityId - Source entity ID
     * @param propertyId - Property ID for the relationship
     * @param options - Query options
     * @returns Related entities
     *
     * @example
     * ```typescript
     * // Get Barack Obama's children
     * const children = await related.get('Q76', 'P40');
     *
     * // Get Barack Obama's parents (reverse)
     * const parents = await related.get('Q76', 'P40', { reverse: true });
     *
     * // Get films directed by someone
     * const films = await related.get('Q25191', 'P57', { reverse: true });
     * ```
     */
    get(entityId: string, propertyId: string, options?: RelatedQueryOptions): Promise<RelatedQueryResponse>;
    /**
     * Get related entities from local entity data (no API call)
     *
     * @param entity - Entity to extract relationships from
     * @param propertyId - Property ID
     * @returns Array of related entity IDs
     */
    extractRelatedIds(entity: WikidataEntity, propertyId: string): string[];
    /**
     * Get children of an entity (P40 forward)
     *
     * @param entityId - Parent entity ID
     * @param options - Query options
     */
    getChildren(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get parents of an entity (P40 reverse)
     *
     * @param entityId - Child entity ID
     * @param options - Query options
     */
    getParents(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get spouse(s) of an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    getSpouses(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get siblings of an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    getSiblings(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get employers of an entity
     *
     * @param entityId - Person entity ID
     * @param options - Query options
     */
    getEmployers(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get employees of an organization
     *
     * @param entityId - Organization entity ID
     * @param options - Query options
     */
    getEmployees(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get awards received by an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    getAwards(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get works authored by an entity
     *
     * @param entityId - Author entity ID
     * @param options - Query options
     */
    getWorksBy(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get authors of a work
     *
     * @param entityId - Work entity ID
     * @param options - Query options
     */
    getAuthors(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get films directed by an entity
     *
     * @param entityId - Director entity ID
     * @param options - Query options
     */
    getFilmsDirectedBy(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get cast members of a film
     *
     * @param entityId - Film entity ID
     * @param options - Query options
     */
    getCastMembers(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get films featuring an actor
     *
     * @param entityId - Actor entity ID
     * @param options - Query options
     */
    getFilmography(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get parts of an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    getParts(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get what an entity is part of
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    getPartOf(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get subsidiaries of an organization
     *
     * @param entityId - Parent organization ID
     * @param options - Query options
     */
    getSubsidiaries(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Get parent organization
     *
     * @param entityId - Subsidiary organization ID
     * @param options - Query options
     */
    getParentOrganization(entityId: string, options?: Omit<RelatedQueryOptions, 'reverse'>): Promise<RelatedQueryResponse>;
    /**
     * Traverse relationships to a specified depth
     *
     * @param startId - Starting entity ID
     * @param options - Traversal options
     * @returns Map of entity ID to entity
     *
     * @example
     * ```typescript
     * // Get all entities within 2 hops via family relationships
     * const graph = await related.traverse('Q76', {
     *   maxDepth: 2,
     *   properties: ['P40', 'P26', 'P3373'], // children, spouse, siblings
     *   direction: 'both'
     * });
     * ```
     */
    traverse(startId: string, options?: TraversalOptions): Promise<Map<string, WikidataEntity>>;
    /**
     * Find the shortest path between two entities
     *
     * @param sourceId - Source entity ID
     * @param targetId - Target entity ID
     * @param options - Path finding options
     * @returns The shortest path or null if no path exists
     *
     * @example
     * ```typescript
     * // Find connection between Douglas Adams and Barack Obama
     * const path = await related.findPath('Q42', 'Q76', {
     *   maxDepth: 6,
     *   properties: ['P40', 'P26', 'P69', 'P108'] // family, education, work
     * });
     *
     * if (path) {
     *   console.log(`Found path of length ${path.length}:`, path.path);
     * }
     * ```
     */
    findPath(sourceId: string, targetId: string, options?: {
        maxDepth?: number;
        properties?: string[];
        language?: string;
    }): Promise<EntityPath | null>;
    /**
     * Get all relationships for an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     * @returns Map of property ID to related entity IDs
     *
     * @example
     * ```typescript
     * const relationships = await related.getAll('Q42');
     * for (const [propId, entityIds] of relationships) {
     *   console.log(`${propId}: ${entityIds.length} related entities`);
     * }
     * ```
     */
    getAll(entityId: string, options?: {
        direction?: 'forward' | 'reverse' | 'both';
        language?: string;
    }): Promise<Map<string, string[]>>;
}
/**
 * Create related operations for a client
 *
 * @param client - WikidataClient instance
 * @returns RelatedOperations instance
 */
export declare function createRelatedOperations(client: WikidataClient): RelatedOperations;
//# sourceMappingURL=related.d.ts.map