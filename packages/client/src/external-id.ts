/**
 * External ID lookup operations for the Wikidata client
 * @module external-id
 */

import type { WikidataClient, RequestOptions, ApiResponse } from './client.js';
import { LRUCache } from './cache.js';
import { CacheKeys } from './cache.js';
import { WikidataValidationError } from './errors.js';
import type { WikidataEntity } from '@wiki.org.ai/types';
import { isPropertyId } from '@wiki.org.ai/types';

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
export const ExternalIdProperties = {
  /** IMDb ID (movies, TV shows, actors) */
  imdb: 'P345',
  /** Digital Object Identifier (academic papers) */
  doi: 'P356',
  /** ISBN-13 (books) */
  isbn13: 'P212',
  /** ISBN-10 (books) */
  isbn10: 'P957',
  /** ORCID (researchers) */
  orcid: 'P496',
  /** Twitter/X username */
  twitter: 'P2002',
  /** Facebook ID */
  facebook: 'P2013',
  /** Instagram username */
  instagram: 'P2003',
  /** YouTube channel ID */
  youtube: 'P2397',
  /** GitHub username */
  github: 'P2037',
  /** Spotify artist ID */
  spotifyArtist: 'P1902',
  /** Apple Music artist ID */
  appleMusicArtist: 'P2850',
  /** MusicBrainz artist ID */
  musicBrainzArtist: 'P434',
  /** VIAF ID (libraries) */
  viaf: 'P214',
  /** GND ID (German National Library) */
  gnd: 'P227',
  /** Library of Congress authority ID */
  lccn: 'P244',
  /** ISNI (names) */
  isni: 'P213',
  /** Freebase ID */
  freebase: 'P646',
  /** Google Knowledge Graph ID */
  googleKg: 'P2671',
  /** Wikidata QID (for external systems) */
  wikidataQid: 'P12',
  /** OpenStreetMap relation ID */
  osmRelation: 'P402',
  /** GeoNames ID */
  geonames: 'P1566',
  /** IATA airport code */
  iataAirport: 'P238',
  /** ICAO airport code */
  icaoAirport: 'P239',
  /** ISO 3166-1 alpha-2 country code */
  countryCode2: 'P297',
  /** ISO 3166-1 alpha-3 country code */
  countryCode3: 'P298',
  /** UN/LOCODE */
  unLocode: 'P1937',
  /** ISIN (securities) */
  isin: 'P946',
  /** LEI (Legal Entity Identifier) */
  lei: 'P1278',
  /** OpenCorporates ID */
  openCorporates: 'P1320',
  /** CrunchBase organization ID */
  crunchbase: 'P2538',
} as const;

/**
 * External ID operations class
 *
 * @example
 * ```typescript
 * const extId = new ExternalIdOperations(client);
 *
 * // Lookup by IMDb ID
 * const movie = await extId.lookup('P345', 'tt0111161');
 * console.log(movie?.labels.en.value); // The Shawshank Redemption
 *
 * // Lookup by DOI
 * const paper = await extId.lookup(ExternalIdProperties.doi, '10.1000/xyz');
 *
 * // Batch lookup
 * const results = await extId.lookupMany('P345', ['tt0111161', 'tt0068646']);
 * ```
 */
// Type for internal client with request method and cache
interface InternalClient {
  request<T>(
    path: string,
    options?: RequestOptions & { method?: string; body?: unknown; cacheKey?: string }
  ): Promise<ApiResponse<T>>;
  cache?: LRUCache<unknown> | null;
  getEntity(id: string, options?: RequestOptions): Promise<WikidataEntity | null>;
}

export class ExternalIdOperations {
  private readonly internalClient: InternalClient;

  constructor(private client: WikidataClient) {
    this.internalClient = client as unknown as InternalClient;
  }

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
  async lookup(
    propertyId: string,
    externalId: string,
    options?: RequestOptions
  ): Promise<WikidataEntity | null> {
    if (!propertyId) {
      throw new WikidataValidationError('Property ID is required', 'propertyId');
    }

    if (!isPropertyId(propertyId)) {
      throw new WikidataValidationError(
        `Invalid property ID format: ${propertyId}`,
        'propertyId',
        propertyId
      );
    }

    if (!externalId) {
      throw new WikidataValidationError('External ID is required', 'externalId');
    }

    const params = new URLSearchParams();
    params.set('property', propertyId);
    params.set('value', externalId);

    const cacheKey = CacheKeys.externalId(propertyId, externalId);

    try {
      const response = await this.internalClient.request<{
        entity: WikidataEntity | null;
      }>(`/external-id?${params}`, {
        ...options,
        cacheKey,
      });

      return response.data.entity;
    } catch {
      return null;
    }
  }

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
  async lookupMany(
    propertyId: string,
    externalIds: string[],
    options?: RequestOptions
  ): Promise<BatchExternalIdResult> {
    if (!propertyId) {
      throw new WikidataValidationError('Property ID is required', 'propertyId');
    }

    if (!isPropertyId(propertyId)) {
      throw new WikidataValidationError(
        `Invalid property ID format: ${propertyId}`,
        'propertyId',
        propertyId
      );
    }

    if (!externalIds.length) {
      return { found: new Map(), notFound: [] };
    }

    // Deduplicate
    const uniqueIds = [...new Set(externalIds)];

    // Check cache first
    const found = new Map<string, WikidataEntity>();
    const uncachedIds: string[] = [];

    for (const extId of uniqueIds) {
      const cacheKey = CacheKeys.externalId(propertyId, extId);
      const cached = this.internalClient.cache?.get(cacheKey) as WikidataEntity | undefined;
      if (cached) {
        found.set(extId, cached);
      } else {
        uncachedIds.push(extId);
      }
    }

    if (uncachedIds.length === 0) {
      return { found, notFound: [] };
    }

    // Batch lookup
    const params = new URLSearchParams();
    params.set('property', propertyId);
    params.set('values', uncachedIds.join(','));

    const response = await this.internalClient.request<{
      results: Record<string, WikidataEntity | null>;
    }>(`/external-id/batch?${params}`, options);

    const notFound: string[] = [];

    for (const [extId, entity] of Object.entries(response.data.results)) {
      if (entity) {
        found.set(extId, entity);
        // Cache the result
        const cacheKey = CacheKeys.externalId(propertyId, extId);
        this.internalClient.cache?.set(cacheKey, entity);
      } else {
        notFound.push(extId);
      }
    }

    return { found, notFound };
  }

  /**
   * Look up by IMDb ID
   *
   * @param imdbId - IMDb ID (e.g., 'tt0111161')
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byImdb(imdbId: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.imdb, imdbId, options);
  }

  /**
   * Look up by DOI (Digital Object Identifier)
   *
   * @param doi - DOI (e.g., '10.1038/nature12373')
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byDoi(doi: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.doi, doi, options);
  }

  /**
   * Look up by ISBN
   *
   * @param isbn - ISBN-10 or ISBN-13
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byIsbn(isbn: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    // Remove hyphens and spaces
    const cleanIsbn = isbn.replace(/[-\s]/g, '');

    // Determine if ISBN-10 or ISBN-13
    const propertyId = cleanIsbn.length === 13
      ? ExternalIdProperties.isbn13
      : ExternalIdProperties.isbn10;

    return this.lookup(propertyId, cleanIsbn, options);
  }

  /**
   * Look up by ORCID (researcher identifier)
   *
   * @param orcid - ORCID (e.g., '0000-0002-1825-0097')
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byOrcid(orcid: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.orcid, orcid, options);
  }

  /**
   * Look up by Twitter/X username
   *
   * @param username - Twitter username (without @)
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byTwitter(username: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    // Remove @ if present
    const cleanUsername = username.replace(/^@/, '');
    return this.lookup(ExternalIdProperties.twitter, cleanUsername, options);
  }

  /**
   * Look up by GitHub username
   *
   * @param username - GitHub username
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byGitHub(username: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.github, username, options);
  }

  /**
   * Look up by GeoNames ID
   *
   * @param geonamesId - GeoNames ID
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byGeoNames(geonamesId: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.geonames, geonamesId, options);
  }

  /**
   * Look up by IATA airport code
   *
   * @param iataCode - IATA airport code (e.g., 'LAX')
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byIataAirport(iataCode: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.iataAirport, iataCode.toUpperCase(), options);
  }

  /**
   * Look up by ISO country code
   *
   * @param countryCode - ISO 3166-1 alpha-2 or alpha-3 code
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byCountryCode(
    countryCode: string,
    options?: RequestOptions
  ): Promise<WikidataEntity | null> {
    const code = countryCode.toUpperCase();
    const propertyId = code.length === 2
      ? ExternalIdProperties.countryCode2
      : ExternalIdProperties.countryCode3;

    return this.lookup(propertyId, code, options);
  }

  /**
   * Look up by MusicBrainz artist ID
   *
   * @param mbid - MusicBrainz artist ID (UUID)
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byMusicBrainzArtist(
    mbid: string,
    options?: RequestOptions
  ): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.musicBrainzArtist, mbid, options);
  }

  /**
   * Look up by VIAF ID
   *
   * @param viafId - VIAF ID
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byViaf(viafId: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.viaf, viafId, options);
  }

  /**
   * Look up by Google Knowledge Graph ID
   *
   * @param kgId - Google Knowledge Graph ID (e.g., '/m/0d6lp')
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byGoogleKg(kgId: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.googleKg, kgId, options);
  }

  /**
   * Look up by Freebase ID
   *
   * @param freebaseId - Freebase ID (e.g., '/m/0d6lp')
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byFreebase(freebaseId: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.freebase, freebaseId, options);
  }

  /**
   * Look up by OpenStreetMap relation ID
   *
   * @param osmId - OpenStreetMap relation ID
   * @param options - Request options
   * @returns The matching entity or null
   */
  async byOsmRelation(osmId: string, options?: RequestOptions): Promise<WikidataEntity | null> {
    return this.lookup(ExternalIdProperties.osmRelation, osmId, options);
  }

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
  async getExternalId(
    entityId: string,
    propertyId: string,
    options?: RequestOptions
  ): Promise<string | null> {
    const entity = await this.client.getEntity(entityId, options);
    if (!entity) return null;

    const statements = entity.claims[propertyId];
    if (!statements?.length) return null;

    // Get the preferred or first normal statement
    const preferredStatement = statements.find((s) => s.rank === 'preferred');
    const statement = preferredStatement ?? statements.find((s) => s.rank === 'normal');

    if (!statement) return null;

    const { datavalue } = statement.mainsnak;
    if (!datavalue) return null;

    // External IDs are stored as strings
    if (datavalue.type === 'string') {
      return datavalue.value;
    }

    return null;
  }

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
  async getAllExternalIds(
    entityId: string,
    propertyIds?: string[],
    options?: RequestOptions
  ): Promise<Map<string, string>> {
    const entity = await this.client.getEntity(entityId, options);
    if (!entity) return new Map();

    const result = new Map<string, string>();
    const propsToCheck = propertyIds ?? Object.keys(entity.claims);

    for (const propId of propsToCheck) {
      const statements = entity.claims[propId];
      if (!statements?.length) continue;

      // Get the preferred or first normal statement
      const preferredStatement = statements.find((s) => s.rank === 'preferred');
      const statement = preferredStatement ?? statements.find((s) => s.rank === 'normal');

      if (!statement) continue;

      const { datavalue, datatype } = statement.mainsnak;

      // Check if this is an external ID property
      if (datatype === 'external-id' && datavalue?.type === 'string') {
        result.set(propId, datavalue.value);
      }
    }

    return result;
  }
}

/**
 * Create external ID operations for a client
 *
 * @param client - WikidataClient instance
 * @returns ExternalIdOperations instance
 */
export function createExternalIdOperations(client: WikidataClient): ExternalIdOperations {
  return new ExternalIdOperations(client);
}
