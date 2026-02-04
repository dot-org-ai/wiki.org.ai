/**
 * External ID lookup operations for the Wikidata client
 * @module external-id
 */
import type { WikidataClient, RequestOptions } from './client.js';
import type { WikidataEntity } from '@wiki.org.ai/types';
/**
 * External ID lookup result
 */
export interface ExternalIdResult {
    /** Entity that matches the external ID */
    entity: WikidataEntity;
    /** The property ID used for lookup */
    propertyId: string;
    /** The external ID value */
    externalId: string;
}
/**
 * Batch external ID lookup result
 */
export interface BatchExternalIdResult {
    /** Map of external ID to entity */
    found: Map<string, WikidataEntity>;
    /** External IDs that were not found */
    notFound: string[];
}
/**
 * Common external ID properties
 */
export declare const ExternalIdProperties: {
    /** IMDb ID (movies, TV shows, actors) */
    readonly imdb: "P345";
    /** Digital Object Identifier (academic papers) */
    readonly doi: "P356";
    /** ISBN-13 (books) */
    readonly isbn13: "P212";
    /** ISBN-10 (books) */
    readonly isbn10: "P957";
    /** ORCID (researchers) */
    readonly orcid: "P496";
    /** Twitter/X username */
    readonly twitter: "P2002";
    /** Facebook ID */
    readonly facebook: "P2013";
    /** Instagram username */
    readonly instagram: "P2003";
    /** YouTube channel ID */
    readonly youtube: "P2397";
    /** GitHub username */
    readonly github: "P2037";
    /** Spotify artist ID */
    readonly spotifyArtist: "P1902";
    /** Apple Music artist ID */
    readonly appleMusicArtist: "P2850";
    /** MusicBrainz artist ID */
    readonly musicBrainzArtist: "P434";
    /** VIAF ID (libraries) */
    readonly viaf: "P214";
    /** GND ID (German National Library) */
    readonly gnd: "P227";
    /** Library of Congress authority ID */
    readonly lccn: "P244";
    /** ISNI (names) */
    readonly isni: "P213";
    /** Freebase ID */
    readonly freebase: "P646";
    /** Google Knowledge Graph ID */
    readonly googleKg: "P2671";
    /** Wikidata QID (for external systems) */
    readonly wikidataQid: "P12";
    /** OpenStreetMap relation ID */
    readonly osmRelation: "P402";
    /** GeoNames ID */
    readonly geonames: "P1566";
    /** IATA airport code */
    readonly iataAirport: "P238";
    /** ICAO airport code */
    readonly icaoAirport: "P239";
    /** ISO 3166-1 alpha-2 country code */
    readonly countryCode2: "P297";
    /** ISO 3166-1 alpha-3 country code */
    readonly countryCode3: "P298";
    /** UN/LOCODE */
    readonly unLocode: "P1937";
    /** ISIN (securities) */
    readonly isin: "P946";
    /** LEI (Legal Entity Identifier) */
    readonly lei: "P1278";
    /** OpenCorporates ID */
    readonly openCorporates: "P1320";
    /** CrunchBase organization ID */
    readonly crunchbase: "P2538";
};
export declare class ExternalIdOperations {
    private client;
    private readonly internalClient;
    constructor(client: WikidataClient);
    /**
     * Look up an entity by external ID
     *
     * @param propertyId - Property ID for the external identifier (e.g., 'P345' for IMDb)
     * @param externalId - The external identifier value
     * @param options - Request options
     * @returns The matching entity or null if not found
     *
     * @example
     * ```typescript
     * // Find a movie by IMDb ID
     * const entity = await extId.lookup('P345', 'tt0111161');
     * if (entity) {
     *   console.log(entity.labels.en.value); // The Shawshank Redemption
     * }
     *
     * // Find a paper by DOI
     * const paper = await extId.lookup('P356', '10.1038/nature12373');
     * ```
     */
    lookup(propertyId: string, externalId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up multiple entities by external IDs (same property)
     *
     * @param propertyId - Property ID for the external identifier
     * @param externalIds - Array of external identifier values
     * @param options - Request options
     * @returns Batch result with found entities and not found IDs
     *
     * @example
     * ```typescript
     * const results = await extId.lookupMany('P345', [
     *   'tt0111161', // The Shawshank Redemption
     *   'tt0068646', // The Godfather
     *   'tt9999999', // Does not exist
     * ]);
     *
     * for (const [imdbId, entity] of results.found) {
     *   console.log(`${imdbId}: ${entity.labels.en.value}`);
     * }
     *
     * console.log('Not found:', results.notFound);
     * ```
     */
    lookupMany(propertyId: string, externalIds: string[], options?: RequestOptions): Promise<BatchExternalIdResult>;
    /**
     * Look up by IMDb ID
     *
     * @param imdbId - IMDb ID (e.g., 'tt0111161')
     * @param options - Request options
     * @returns The matching entity or null
     */
    byImdb(imdbId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by DOI (Digital Object Identifier)
     *
     * @param doi - DOI (e.g., '10.1038/nature12373')
     * @param options - Request options
     * @returns The matching entity or null
     */
    byDoi(doi: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by ISBN
     *
     * @param isbn - ISBN-10 or ISBN-13
     * @param options - Request options
     * @returns The matching entity or null
     */
    byIsbn(isbn: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by ORCID (researcher identifier)
     *
     * @param orcid - ORCID (e.g., '0000-0002-1825-0097')
     * @param options - Request options
     * @returns The matching entity or null
     */
    byOrcid(orcid: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by Twitter/X username
     *
     * @param username - Twitter username (without @)
     * @param options - Request options
     * @returns The matching entity or null
     */
    byTwitter(username: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by GitHub username
     *
     * @param username - GitHub username
     * @param options - Request options
     * @returns The matching entity or null
     */
    byGitHub(username: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by GeoNames ID
     *
     * @param geonamesId - GeoNames ID
     * @param options - Request options
     * @returns The matching entity or null
     */
    byGeoNames(geonamesId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by IATA airport code
     *
     * @param iataCode - IATA airport code (e.g., 'LAX')
     * @param options - Request options
     * @returns The matching entity or null
     */
    byIataAirport(iataCode: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by ISO country code
     *
     * @param countryCode - ISO 3166-1 alpha-2 or alpha-3 code
     * @param options - Request options
     * @returns The matching entity or null
     */
    byCountryCode(countryCode: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by MusicBrainz artist ID
     *
     * @param mbid - MusicBrainz artist ID (UUID)
     * @param options - Request options
     * @returns The matching entity or null
     */
    byMusicBrainzArtist(mbid: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by VIAF ID
     *
     * @param viafId - VIAF ID
     * @param options - Request options
     * @returns The matching entity or null
     */
    byViaf(viafId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by Google Knowledge Graph ID
     *
     * @param kgId - Google Knowledge Graph ID (e.g., '/m/0d6lp')
     * @param options - Request options
     * @returns The matching entity or null
     */
    byGoogleKg(kgId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by Freebase ID
     *
     * @param freebaseId - Freebase ID (e.g., '/m/0d6lp')
     * @param options - Request options
     * @returns The matching entity or null
     */
    byFreebase(freebaseId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Look up by OpenStreetMap relation ID
     *
     * @param osmId - OpenStreetMap relation ID
     * @param options - Request options
     * @returns The matching entity or null
     */
    byOsmRelation(osmId: string, options?: RequestOptions): Promise<WikidataEntity | null>;
    /**
     * Reverse lookup: Find the external ID for an entity
     *
     * @param entityId - Wikidata entity ID
     * @param propertyId - Property ID for the external identifier
     * @param options - Request options
     * @returns The external ID value or null
     *
     * @example
     * ```typescript
     * // Get the IMDb ID for an entity
     * const imdbId = await extId.getExternalId('Q25188', 'P345');
     * console.log(imdbId); // tt0111161
     * ```
     */
    getExternalId(entityId: string, propertyId: string, options?: RequestOptions): Promise<string | null>;
    /**
     * Get all external IDs for an entity
     *
     * @param entityId - Wikidata entity ID
     * @param propertyIds - Optional list of property IDs to retrieve (retrieves all if not specified)
     * @param options - Request options
     * @returns Map of property ID to external ID value
     *
     * @example
     * ```typescript
     * // Get all external IDs for an entity
     * const ids = await extId.getAllExternalIds('Q25188');
     *
     * // Get specific external IDs
     * const ids = await extId.getAllExternalIds('Q25188', ['P345', 'P434']);
     * ```
     */
    getAllExternalIds(entityId: string, propertyIds?: string[], options?: RequestOptions): Promise<Map<string, string>>;
}
/**
 * Create external ID operations for a client
 *
 * @param client - WikidataClient instance
 * @returns ExternalIdOperations instance
 */
export declare function createExternalIdOperations(client: WikidataClient): ExternalIdOperations;
//# sourceMappingURL=external-id.d.ts.map