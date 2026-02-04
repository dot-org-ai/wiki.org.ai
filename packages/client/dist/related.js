/**
 * Relationship traversal operations for the Wikidata client
 * @module related
 */
import { CacheKeys } from './cache.js';
import { WikidataValidationError } from './errors.js';
import { isValidEntityId, isPropertyId, getStatements, CommonProperties, } from '@wiki.org.ai/types';
/**
 * Common relationship properties
 */
export const RelationshipProperties = {
    /** Parent (P40 reverse) */
    parent: 'P40',
    /** Child (P40 forward) */
    child: 'P40',
    /** Spouse (P26) */
    spouse: 'P26',
    /** Sibling (P3373) */
    sibling: 'P3373',
    /** Employer (P108) */
    employer: 'P108',
    /** Educated at (P69) */
    educatedAt: 'P69',
    /** Member of (P463) */
    memberOf: 'P463',
    /** Award received (P166) */
    awardReceived: 'P166',
    /** Place of birth (P19) */
    placeOfBirth: 'P19',
    /** Place of death (P20) */
    placeOfDeath: 'P20',
    /** Citizenship (P27) */
    citizenship: 'P27',
    /** Author (P50) */
    author: 'P50',
    /** Director (P57) */
    director: 'P57',
    /** Cast member (P161) */
    castMember: 'P161',
    /** Producer (P162) */
    producer: 'P162',
    /** Composer (P86) */
    composer: 'P86',
    /** Part of (P361) */
    partOf: 'P361',
    /** Has part (P527) */
    hasPart: 'P527',
    /** Follows (P155) */
    follows: 'P155',
    /** Followed by (P156) */
    followedBy: 'P156',
    /** Located in (P131) */
    locatedIn: 'P131',
    /** Headquarters location (P159) */
    headquarters: 'P159',
    /** Founded by (P112) */
    foundedBy: 'P112',
    /** CEO (P169) */
    ceo: 'P169',
    /** Parent organization (P749) */
    parentOrganization: 'P749',
    /** Subsidiary (P355) */
    subsidiary: 'P355',
};
export class RelatedOperations {
    client;
    internalClient;
    constructor(client) {
        this.client = client;
        this.internalClient = client;
    }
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
    async get(entityId, propertyId, options) {
        if (!entityId) {
            throw new WikidataValidationError('Entity ID is required', 'entityId');
        }
        if (!isValidEntityId(entityId)) {
            throw new WikidataValidationError(`Invalid entity ID format: ${entityId}`, 'entityId', entityId);
        }
        if (!propertyId) {
            throw new WikidataValidationError('Property ID is required', 'propertyId');
        }
        if (!isPropertyId(propertyId)) {
            throw new WikidataValidationError(`Invalid property ID format: ${propertyId}`, 'propertyId', propertyId);
        }
        const reverse = options?.reverse ?? false;
        const limit = Math.min(options?.limit ?? 100, 1000);
        const language = options?.language ?? this.client.getDefaultLanguage();
        const params = new URLSearchParams();
        params.set('entity', entityId);
        params.set('property', propertyId);
        params.set('reverse', String(reverse));
        params.set('limit', String(limit));
        params.set('language', language);
        if (options?.includeEntity) {
            params.set('includeEntity', 'true');
        }
        if (options?.continuation) {
            params.set('continuation', options.continuation);
        }
        const cacheKey = CacheKeys.related(entityId, propertyId, reverse);
        const response = await this.internalClient.request(`/related?${params}`, {
            ...options,
            cacheKey,
        });
        return response.data;
    }
    /**
     * Get related entities from local entity data (no API call)
     *
     * @param entity - Entity to extract relationships from
     * @param propertyId - Property ID
     * @returns Array of related entity IDs
     */
    extractRelatedIds(entity, propertyId) {
        const statements = getStatements(entity.claims, propertyId);
        const ids = [];
        for (const statement of statements) {
            const { datavalue } = statement.mainsnak;
            if (datavalue?.type === 'wikibase-entityid') {
                ids.push(datavalue.value.id);
            }
        }
        return ids;
    }
    /**
     * Get children of an entity (P40 forward)
     *
     * @param entityId - Parent entity ID
     * @param options - Query options
     */
    async getChildren(entityId, options) {
        return this.get(entityId, RelationshipProperties.child, { ...options, reverse: false });
    }
    /**
     * Get parents of an entity (P40 reverse)
     *
     * @param entityId - Child entity ID
     * @param options - Query options
     */
    async getParents(entityId, options) {
        return this.get(entityId, RelationshipProperties.parent, { ...options, reverse: true });
    }
    /**
     * Get spouse(s) of an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    async getSpouses(entityId, options) {
        return this.get(entityId, RelationshipProperties.spouse, options);
    }
    /**
     * Get siblings of an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    async getSiblings(entityId, options) {
        return this.get(entityId, RelationshipProperties.sibling, options);
    }
    /**
     * Get employers of an entity
     *
     * @param entityId - Person entity ID
     * @param options - Query options
     */
    async getEmployers(entityId, options) {
        return this.get(entityId, RelationshipProperties.employer, options);
    }
    /**
     * Get employees of an organization
     *
     * @param entityId - Organization entity ID
     * @param options - Query options
     */
    async getEmployees(entityId, options) {
        return this.get(entityId, RelationshipProperties.employer, { ...options, reverse: true });
    }
    /**
     * Get awards received by an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    async getAwards(entityId, options) {
        return this.get(entityId, RelationshipProperties.awardReceived, options);
    }
    /**
     * Get works authored by an entity
     *
     * @param entityId - Author entity ID
     * @param options - Query options
     */
    async getWorksBy(entityId, options) {
        return this.get(entityId, RelationshipProperties.author, { ...options, reverse: true });
    }
    /**
     * Get authors of a work
     *
     * @param entityId - Work entity ID
     * @param options - Query options
     */
    async getAuthors(entityId, options) {
        return this.get(entityId, RelationshipProperties.author, options);
    }
    /**
     * Get films directed by an entity
     *
     * @param entityId - Director entity ID
     * @param options - Query options
     */
    async getFilmsDirectedBy(entityId, options) {
        return this.get(entityId, RelationshipProperties.director, { ...options, reverse: true });
    }
    /**
     * Get cast members of a film
     *
     * @param entityId - Film entity ID
     * @param options - Query options
     */
    async getCastMembers(entityId, options) {
        return this.get(entityId, RelationshipProperties.castMember, options);
    }
    /**
     * Get films featuring an actor
     *
     * @param entityId - Actor entity ID
     * @param options - Query options
     */
    async getFilmography(entityId, options) {
        return this.get(entityId, RelationshipProperties.castMember, { ...options, reverse: true });
    }
    /**
     * Get parts of an entity
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    async getParts(entityId, options) {
        return this.get(entityId, RelationshipProperties.hasPart, options);
    }
    /**
     * Get what an entity is part of
     *
     * @param entityId - Entity ID
     * @param options - Query options
     */
    async getPartOf(entityId, options) {
        return this.get(entityId, RelationshipProperties.partOf, options);
    }
    /**
     * Get subsidiaries of an organization
     *
     * @param entityId - Parent organization ID
     * @param options - Query options
     */
    async getSubsidiaries(entityId, options) {
        return this.get(entityId, RelationshipProperties.subsidiary, options);
    }
    /**
     * Get parent organization
     *
     * @param entityId - Subsidiary organization ID
     * @param options - Query options
     */
    async getParentOrganization(entityId, options) {
        return this.get(entityId, RelationshipProperties.parentOrganization, options);
    }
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
    async traverse(startId, options) {
        if (!isValidEntityId(startId)) {
            throw new WikidataValidationError(`Invalid entity ID format: ${startId}`, 'startId', startId);
        }
        const maxDepth = options?.maxDepth ?? 2;
        const maxEntities = options?.maxEntities ?? 100;
        const properties = options?.properties ?? [
            CommonProperties.instanceOf,
            CommonProperties.subclassOf,
        ];
        const direction = options?.direction ?? 'forward';
        const params = new URLSearchParams();
        params.set('start', startId);
        params.set('maxDepth', String(maxDepth));
        params.set('maxEntities', String(maxEntities));
        params.set('properties', properties.join(','));
        params.set('direction', direction);
        if (options?.language) {
            params.set('language', options.language);
        }
        const response = await this.internalClient.request(`/traverse?${params}`, options);
        return new Map(Object.entries(response.data.entities));
    }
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
    async findPath(sourceId, targetId, options) {
        if (!isValidEntityId(sourceId)) {
            throw new WikidataValidationError(`Invalid source ID format: ${sourceId}`, 'sourceId', sourceId);
        }
        if (!isValidEntityId(targetId)) {
            throw new WikidataValidationError(`Invalid target ID format: ${targetId}`, 'targetId', targetId);
        }
        const params = new URLSearchParams();
        params.set('source', sourceId);
        params.set('target', targetId);
        params.set('maxDepth', String(options?.maxDepth ?? 6));
        if (options?.properties?.length) {
            params.set('properties', options.properties.join(','));
        }
        if (options?.language) {
            params.set('language', options.language);
        }
        try {
            const response = await this.internalClient.request(`/path?${params}`);
            return response.data.path;
        }
        catch {
            return null;
        }
    }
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
    async getAll(entityId, options) {
        const entity = await this.client.getEntity(entityId);
        if (!entity) {
            return new Map();
        }
        const result = new Map();
        // Forward relationships (from claims)
        if (options?.direction !== 'reverse') {
            for (const [propId, statements] of Object.entries(entity.claims)) {
                const ids = [];
                for (const statement of statements) {
                    const { datavalue } = statement.mainsnak;
                    if (datavalue?.type === 'wikibase-entityid') {
                        ids.push(datavalue.value.id);
                    }
                }
                if (ids.length > 0) {
                    result.set(propId, ids);
                }
            }
        }
        // Reverse relationships would require an API call
        if (options?.direction === 'reverse' || options?.direction === 'both') {
            const params = new URLSearchParams();
            params.set('entity', entityId);
            params.set('direction', 'reverse');
            if (options?.language) {
                params.set('language', options.language);
            }
            const response = await this.internalClient.request(`/relationships?${params}`);
            for (const [propId, ids] of Object.entries(response.data.relationships)) {
                const existing = result.get(propId) ?? [];
                result.set(propId, [...existing, ...ids]);
            }
        }
        return result;
    }
}
/**
 * Create related operations for a client
 *
 * @param client - WikidataClient instance
 * @returns RelatedOperations instance
 */
export function createRelatedOperations(client) {
    return new RelatedOperations(client);
}
//# sourceMappingURL=related.js.map