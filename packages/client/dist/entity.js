/**
 * Entity operations for the Wikidata client
 * @module entity
 */
import { CacheKeys } from './cache.js';
import { WikidataValidationError } from './errors.js';
import { getLabel, getDescription, getAliases, getStatements, getBestStatements, getStatementValue, CommonProperties, isValidEntityId, } from '@wiki.org.ai/types';
export class EntityOperations {
    client;
    internalClient;
    constructor(client) {
        this.client = client;
        this.internalClient = client;
    }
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
    async get(id, options) {
        if (!id) {
            throw new WikidataValidationError('Entity ID is required', 'id');
        }
        if (!isValidEntityId(id)) {
            throw new WikidataValidationError(`Invalid entity ID format: ${id}`, 'id', id);
        }
        const params = this.buildQueryParams(options);
        const path = params ? `/entity/${id}?${params}` : `/entity/${id}`;
        const response = await this.internalClient.request(path, {
            ...options,
            cacheKey: CacheKeys.entity(id),
        });
        return response.data;
    }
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
    async getMany(ids, options) {
        if (!ids.length) {
            return new Map();
        }
        // Validate all IDs
        for (const id of ids) {
            if (!isValidEntityId(id)) {
                throw new WikidataValidationError(`Invalid entity ID format: ${id}`, 'ids', id);
            }
        }
        return this.client.getEntities(ids, options);
    }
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
    async getLabel(id, language) {
        const lang = language ?? this.client.getDefaultLanguage();
        // Try to get from cache with label-specific key
        const cacheKey = CacheKeys.entityLabel(id, lang);
        const entity = await this.get(id, { props: ['labels'] });
        if (!entity)
            return null;
        return getLabel(entity, lang);
    }
    /**
     * Get entity description in a specific language
     *
     * @param id - Entity ID
     * @param language - Language code (uses client default if not specified)
     * @returns The description or null if not found
     */
    async getDescription(id, language) {
        const entity = await this.get(id, { props: ['descriptions'] });
        if (!entity)
            return null;
        return getDescription(entity, language ?? this.client.getDefaultLanguage());
    }
    /**
     * Get entity aliases in a specific language
     *
     * @param id - Entity ID
     * @param language - Language code
     * @returns Array of aliases
     */
    async getAliases(id, language) {
        const entity = await this.get(id, { props: ['aliases'] });
        if (!entity)
            return [];
        return getAliases(entity, language ?? this.client.getDefaultLanguage());
    }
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
    async getWithLabels(id, language) {
        const entity = await this.get(id);
        if (!entity)
            return null;
        const lang = language ?? this.client.getDefaultLanguage();
        // Collect all referenced entity IDs from claims
        const referencedIds = new Set();
        for (const statements of Object.values(entity.claims)) {
            for (const statement of statements) {
                // Main value
                const mainDv = statement.mainsnak.datavalue;
                if (mainDv?.type === 'wikibase-entityid') {
                    referencedIds.add(mainDv.value.id);
                }
                // Qualifiers
                if (statement.qualifiers) {
                    for (const snaks of Object.values(statement.qualifiers)) {
                        for (const snak of snaks) {
                            if (snak.datavalue?.type === 'wikibase-entityid') {
                                referencedIds.add(snak.datavalue.value.id);
                            }
                        }
                    }
                }
            }
        }
        // Fetch labels for all referenced entities
        const referencedEntities = await this.getMany(Array.from(referencedIds), {
            props: ['labels'],
            languages: [lang],
        });
        const resolvedLabels = new Map();
        for (const [refId, refEntity] of referencedEntities) {
            const label = getLabel(refEntity, lang);
            if (label) {
                resolvedLabels.set(refId, label);
            }
        }
        return { entity, resolvedLabels };
    }
    /**
     * Get related entities (instance of, subclass of, etc.)
     *
     * @param id - Entity ID
     * @returns Related entities result or null if entity not found
     */
    async getRelated(id) {
        const entity = await this.get(id, { props: ['claims'] });
        if (!entity)
            return null;
        const extractIds = (property) => {
            const statements = getStatements(entity.claims, property);
            return statements
                .map((s) => s.mainsnak.datavalue)
                .filter((dv) => dv !== undefined)
                .filter((dv) => dv.type === 'wikibase-entityid')
                .map((dv) => dv.value.id);
        };
        const countryValue = getStatementValue(entity.claims, CommonProperties.country);
        const country = countryValue?.type === 'wikibase-entityid' ? countryValue.value.id : null;
        return {
            entityId: id,
            instanceOf: extractIds(CommonProperties.instanceOf),
            subclassOf: extractIds(CommonProperties.subclassOf),
            partOf: extractIds(CommonProperties.partOf),
            hasParts: extractIds(CommonProperties.hasPart),
            country,
            locatedIn: extractIds(CommonProperties.locatedIn),
        };
    }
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
    async isInstanceOf(id, typeId) {
        const entity = await this.get(id, {
            props: ['claims'],
            claims: [CommonProperties.instanceOf],
        });
        if (!entity)
            return false;
        const statements = getStatements(entity.claims, CommonProperties.instanceOf);
        return statements.some((s) => {
            const dv = s.mainsnak.datavalue;
            return dv?.type === 'wikibase-entityid' && dv.value.id === typeId;
        });
    }
    /**
     * Check if an entity is a subclass of a specific type
     *
     * @param id - Entity ID to check
     * @param typeId - Type entity ID
     * @returns True if the entity is a subclass of the type
     */
    async isSubclassOf(id, typeId) {
        const entity = await this.get(id, {
            props: ['claims'],
            claims: [CommonProperties.subclassOf],
        });
        if (!entity)
            return false;
        const statements = getStatements(entity.claims, CommonProperties.subclassOf);
        return statements.some((s) => {
            const dv = s.mainsnak.datavalue;
            return dv?.type === 'wikibase-entityid' && dv.value.id === typeId;
        });
    }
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
    async getInstancesOf(typeId, options) {
        if (!isValidEntityId(typeId)) {
            throw new WikidataValidationError(`Invalid type ID format: ${typeId}`, 'typeId', typeId);
        }
        const limit = options?.limit ?? 100;
        const offset = options?.offset ?? 0;
        const params = new URLSearchParams();
        params.set('type', typeId);
        params.set('limit', String(limit));
        params.set('offset', String(offset));
        if (options?.continuation) {
            params.set('continuation', options.continuation);
        }
        const cacheKey = CacheKeys.instancesOf(typeId, limit, offset);
        const response = await this.internalClient.request(`/instances?${params}`, { cacheKey });
        return {
            entities: response.data.entities,
            total: response.data.total,
            hasMore: response.data.entities.length === limit,
            continuation: response.data.continuation,
        };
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
     * const subclasses = await ops.getSubclassesOf('Q5');
     * // Returns subclasses of human (e.g., adult, child, etc.)
     * ```
     */
    async getSubclassesOf(typeId, options) {
        if (!isValidEntityId(typeId)) {
            throw new WikidataValidationError(`Invalid type ID format: ${typeId}`, 'typeId', typeId);
        }
        const params = new URLSearchParams();
        params.set('type', typeId);
        if (options?.limit) {
            params.set('limit', String(options.limit));
        }
        if (options?.recursive) {
            params.set('recursive', 'true');
        }
        const cacheKey = CacheKeys.subclassesOf(typeId);
        const response = await this.internalClient.request(`/subclasses?${params}`, { cacheKey });
        return response.data.entities;
    }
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
    async getPropertyValue(id, property) {
        const entity = await this.get(id, { props: ['claims'], claims: [property] });
        if (!entity)
            return null;
        return getStatementValue(entity.claims, property);
    }
    /**
     * Get all values for a property from an entity
     *
     * @param id - Entity ID
     * @param property - Property ID
     * @returns Array of property values
     */
    async getPropertyValues(id, property) {
        const entity = await this.get(id, { props: ['claims'], claims: [property] });
        if (!entity)
            return [];
        const statements = getBestStatements(entity.claims, property);
        return statements
            .map((s) => s.mainsnak.datavalue)
            .filter((dv) => dv !== undefined);
    }
    /**
     * Get the Wikipedia URL for an item
     *
     * @param id - Item ID
     * @param language - Language code for Wikipedia (default: 'en')
     * @returns Wikipedia URL or null if no sitelink exists
     */
    async getWikipediaUrl(id, language) {
        const entity = await this.get(id, { props: ['sitelinks'] });
        if (!entity || entity.type !== 'item')
            return null;
        const item = entity;
        const lang = language ?? this.client.getDefaultLanguage();
        const siteId = `${lang}wiki`;
        const sitelink = item.sitelinks?.[siteId];
        if (!sitelink)
            return null;
        const title = encodeURIComponent(sitelink.title.replace(/ /g, '_'));
        return `https://${lang}.wikipedia.org/wiki/${title}`;
    }
    /**
     * Get the image URL for an entity
     *
     * @param id - Entity ID
     * @param width - Desired image width in pixels
     * @returns Image URL or null if no image exists
     */
    async getImageUrl(id, width) {
        const entity = await this.get(id, { props: ['claims'], claims: [CommonProperties.image] });
        if (!entity)
            return null;
        const imageValue = getStatementValue(entity.claims, CommonProperties.image);
        if (!imageValue || imageValue.type !== 'commonsMedia')
            return null;
        const filename = imageValue.value;
        const encodedFilename = encodeURIComponent(filename.replace(/ /g, '_'));
        if (width) {
            return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodedFilename}?width=${width}`;
        }
        return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodedFilename}`;
    }
    /**
     * Build query parameters from options
     * @internal
     */
    buildQueryParams(options) {
        if (!options)
            return '';
        const params = new URLSearchParams();
        if (options.props?.length) {
            params.set('props', options.props.join(','));
        }
        if (options.languages?.length) {
            params.set('languages', options.languages.join(','));
        }
        if (options.claims?.length) {
            params.set('claims', options.claims.join(','));
        }
        return params.toString();
    }
}
/**
 * Create entity operations for a client
 *
 * @param client - WikidataClient instance
 * @returns EntityOperations instance
 */
export function createEntityOperations(client) {
    return new EntityOperations(client);
}
//# sourceMappingURL=entity.js.map