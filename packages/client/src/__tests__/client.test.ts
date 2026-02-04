/**
 * Unit tests for @wiki.org.ai/client
 *
 * GREEN PHASE: These tests mock HTTP calls and verify the client behavior.
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

// Mock external modules before importing anything else
vi.mock('@dotdo/cache', () => ({
  LRUCache: class MockLRUCache<T> {
    private cache = new Map<string, { value: T; expiry: number }>();
    private maxSize: number;
    private defaultTtl: number;

    constructor(options?: { maxSize?: number; defaultTtl?: number }) {
      this.maxSize = options?.maxSize ?? 1000;
      this.defaultTtl = options?.defaultTtl ?? 60000;
    }

    get(key: string): T | undefined {
      const entry = this.cache.get(key);
      if (!entry) return undefined;
      if (Date.now() > entry.expiry) {
        this.cache.delete(key);
        return undefined;
      }
      return entry.value;
    }

    set(key: string, value: T, ttl?: number): void {
      if (this.cache.size >= this.maxSize) {
        const firstKey = this.cache.keys().next().value;
        if (firstKey) this.cache.delete(firstKey);
      }
      this.cache.set(key, { value, expiry: Date.now() + (ttl ?? this.defaultTtl) });
    }

    clear(): void {
      this.cache.clear();
    }

    getStats() {
      return { size: this.cache.size, hits: 0, misses: 0 };
    }

    prune(): number {
      let pruned = 0;
      const now = Date.now();
      for (const [key, entry] of this.cache) {
        if (now > entry.expiry) {
          this.cache.delete(key);
          pruned++;
        }
      }
      return pruned;
    }
  },
  createCache: () => new Map(),
  cacheKeyHelpers: {
    entity: (id: string) => `entity:${id}`,
    label: (id: string, lang: string) => `label:${id}:${lang}`,
    search: (query: string, lang: string, opts?: any) => `search:${query}:${lang}`,
    autocomplete: (prefix: string, lang: string) => `autocomplete:${prefix}:${lang}`,
    externalId: (prop: string, id: string) => `extid:${prop}:${id}`,
    geo: (lat: number, lng: number, radius: number) => `geo:${lat}:${lng}:${radius}`,
    geoBounds: (n: number, e: number, s: number, w: number) => `geobounds:${n}:${e}:${s}:${w}`,
    related: (entityId: string, propertyId: string, direction: string) => `related:${entityId}:${propertyId}:${direction}`,
    instances: (typeId: string, limit: number, offset: number) => `instances:${typeId}:${limit}:${offset}`,
    subclasses: (typeId: string) => `subclasses:${typeId}`,
  },
  CacheKeyBuilder: class {},
  createCacheKeyBuilder: () => ({}),
}));

vi.mock('@dotdo/client', () => {
  class MockBaseApiError extends Error {
    code: string;
    statusCode?: number;
    isRetryable: boolean;
    details?: unknown;

    constructor(options: { code: string; message: string; cause?: Error; statusCode?: number; isRetryable?: boolean; details?: unknown }) {
      super(options.message);
      this.name = 'BaseApiError';
      this.code = options.code;
      this.statusCode = options.statusCode;
      this.isRetryable = options.isRetryable ?? false;
      this.details = options.details;
      if (options.cause) this.cause = options.cause;
    }
  }

  class MockNetworkError extends MockBaseApiError {
    constructor(message: string, cause?: Error) {
      super({ code: 'NETWORK_ERROR', message, cause, isRetryable: true });
      this.name = 'NetworkError';
    }
  }

  class MockTimeoutError extends MockBaseApiError {
    timeoutMs: number;
    constructor(timeoutMs: number) {
      super({ code: 'TIMEOUT', message: `Request timed out after ${timeoutMs}ms`, isRetryable: true });
      this.name = 'TimeoutError';
      this.timeoutMs = timeoutMs;
    }
  }

  class MockValidationError extends MockBaseApiError {
    field?: string;
    invalidValue?: unknown;
    constructor(message: string, field?: string, invalidValue?: unknown) {
      super({ code: 'VALIDATION_ERROR', message, isRetryable: false, details: { field, invalidValue } });
      this.name = 'ValidationError';
      this.field = field;
      this.invalidValue = invalidValue;
    }
  }

  class MockNotFoundError extends MockBaseApiError {
    constructor(message: string) {
      super({ code: 'NOT_FOUND', message, statusCode: 404, isRetryable: false });
      this.name = 'NotFoundError';
    }
  }

  class MockRateLimitError extends MockBaseApiError {
    retryAfter?: number;
    constructor(message: string, retryAfter?: number) {
      super({ code: 'RATE_LIMITED', message, statusCode: 429, isRetryable: true });
      this.name = 'RateLimitError';
      this.retryAfter = retryAfter;
    }
  }

  class MockServerError extends MockBaseApiError {
    constructor(message: string, statusCode = 500) {
      super({ code: 'SERVER_ERROR', message, statusCode, isRetryable: true });
      this.name = 'ServerError';
    }
  }

  return {
    BaseApiError: MockBaseApiError,
    NetworkError: MockNetworkError,
    TimeoutError: MockTimeoutError,
    ValidationError: MockValidationError,
    NotFoundError: MockNotFoundError,
    RateLimitError: MockRateLimitError,
    ServerError: MockServerError,
    isApiError: (error: unknown): error is MockBaseApiError => error instanceof MockBaseApiError,
    createErrorFromStatus: (status: number, message: string) => {
      if (status === 404) return new MockNotFoundError(message);
      if (status === 429) return new MockRateLimitError(message);
      if (status >= 500) return new MockServerError(message, status);
      return new MockBaseApiError({ code: 'UNKNOWN_ERROR', message, statusCode: status });
    },
  };
});

vi.mock('@wiki.org.ai/types', () => ({
  getLabel: (entity: any, lang: string) => entity?.labels?.[lang]?.value ?? null,
  getDescription: (entity: any, lang: string) => entity?.descriptions?.[lang]?.value ?? null,
  getAliases: (entity: any, lang: string) => entity?.aliases?.[lang]?.map((a: any) => a.value) ?? [],
  getStatements: (claims: any, property: string) => claims?.[property] ?? [],
  getBestStatements: (claims: any, property: string) => claims?.[property]?.filter((s: any) => s.rank === 'preferred') ?? claims?.[property] ?? [],
  getStatementValue: (claims: any, property: string) => claims?.[property]?.[0]?.mainsnak?.datavalue ?? null,
  hasClaimValue: () => false,
  getReferencedEntityIds: () => [],
  isValidEntityId: (id: string) => /^[QPL]\d+$/.test(id),
  isItemId: (id: string) => /^Q\d+$/.test(id),
  isPropertyId: (id: string) => /^P\d+$/.test(id),
  isLexemeId: (id: string) => /^L\d+$/.test(id),
  getEntityType: (id: string) => id.startsWith('Q') ? 'item' : id.startsWith('P') ? 'property' : 'lexeme',
  getNumericId: (id: string) => parseInt(id.slice(1), 10),
  isItem: (entity: any) => entity?.type === 'item',
  isProperty: (entity: any) => entity?.type === 'property',
  isLexeme: (entity: any) => entity?.type === 'lexeme',
  getWikipediaUrl: () => null,
  CommonProperties: {
    instanceOf: 'P31',
    subclassOf: 'P279',
    partOf: 'P361',
    hasPart: 'P527',
    country: 'P17',
    locatedIn: 'P131',
    image: 'P18',
  },
  CommonItems: {},
}));

// Now import the modules
import {
  WikidataClient,
  BaseClient,
  createClient,
  createWikidata,
  WikidataApiError,
  WikidataNotFoundError,
  WikidataValidationError,
  WikidataTimeoutError,
  WikidataNetworkError,
  isWikidataApiError,
  isWikidataNotFoundError,
  type WikidataClientOptions,
} from '../index.js';
import type { WikidataEntity, Item } from '@wiki.org.ai/types';

// Import MAX_BATCH_SIZE from client.js directly
import { MAX_BATCH_SIZE } from '../client.js';

// Mock fetch implementation
const createMockFetch = () => {
  return vi.fn();
};

// Sample entity data
const mockDouglasAdams: WikidataEntity = {
  type: 'item',
  id: 'Q42',
  labels: {
    en: { language: 'en', value: 'Douglas Adams' },
    de: { language: 'de', value: 'Douglas Adams' },
  },
  descriptions: {
    en: { language: 'en', value: 'English author and screenwriter' },
  },
  aliases: {
    en: [
      { language: 'en', value: 'Douglas Noel Adams' },
    ],
  },
  claims: {
    P31: [
      {
        mainsnak: {
          snaktype: 'value',
          property: 'P31',
          datavalue: {
            type: 'wikibase-entityid',
            value: { 'entity-type': 'item', id: 'Q5', 'numeric-id': 5 },
          },
        },
        type: 'statement',
        rank: 'normal',
      },
    ],
  },
  sitelinks: {
    enwiki: { site: 'enwiki', title: 'Douglas Adams', badges: [] },
  },
} as Item;

const mockBarackObama: WikidataEntity = {
  type: 'item',
  id: 'Q76',
  labels: {
    en: { language: 'en', value: 'Barack Obama' },
  },
  descriptions: {
    en: { language: 'en', value: '44th president of the United States' },
  },
  aliases: {
    en: [],
  },
  claims: {
    P31: [
      {
        mainsnak: {
          snaktype: 'value',
          property: 'P31',
          datavalue: {
            type: 'wikibase-entityid',
            value: { 'entity-type': 'item', id: 'Q5', 'numeric-id': 5 },
          },
        },
        type: 'statement',
        rank: 'normal',
      },
    ],
  },
  sitelinks: {
    enwiki: { site: 'enwiki', title: 'Barack Obama', badges: [] },
  },
} as Item;

const mockAlbertEinstein: WikidataEntity = {
  type: 'item',
  id: 'Q937',
  labels: {
    en: { language: 'en', value: 'Albert Einstein' },
  },
  descriptions: {
    en: { language: 'en', value: 'German-born theoretical physicist' },
  },
  aliases: {
    en: [],
  },
  claims: {
    P31: [
      {
        mainsnak: {
          snaktype: 'value',
          property: 'P31',
          datavalue: {
            type: 'wikibase-entityid',
            value: { 'entity-type': 'item', id: 'Q5', 'numeric-id': 5 },
          },
        },
        type: 'statement',
        rank: 'normal',
      },
    ],
  },
  sitelinks: {},
} as Item;

describe('WikidataClient', () => {
  let mockFetch: ReturnType<typeof createMockFetch>;

  beforeEach(() => {
    mockFetch = createMockFetch();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Instantiation', () => {
    it('should create client with required baseUrl', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
      });

      expect(client).toBeInstanceOf(WikidataClient);
      expect(client.getDefaultLanguage()).toBe('en');
    });

    it('should create client with custom options', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        defaultLanguage: 'de',
        timeout: 60000,
        apiKey: 'test-api-key',
        fetch: mockFetch,
      });

      expect(client.getDefaultLanguage()).toBe('de');
    });

    it('should throw WikidataValidationError when baseUrl is missing', () => {
      expect(() => {
        new WikidataClient({ baseUrl: '' } as WikidataClientOptions);
      }).toThrow(WikidataValidationError);
    });

    it('should strip trailing slash from baseUrl', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai/',
        fetch: mockFetch,
      });

      expect(client.client.getBaseUrl()).toBe('https://wiki.org.ai');
    });

    it('should create client with cache disabled', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        cache: false,
        fetch: mockFetch,
      });

      expect(client.getCacheStats()).toBeNull();
    });

    it('should create client with custom cache options', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        cache: { maxSize: 500, defaultTtl: 30000 },
        fetch: mockFetch,
      });

      const stats = client.getCacheStats();
      expect(stats).not.toBeNull();
    });

    it('should support createClient factory function', () => {
      const client = createClient('https://wiki.org.ai', {
        defaultLanguage: 'fr',
        fetch: mockFetch,
      });

      expect(client).toBeInstanceOf(BaseClient);
      expect(client.getDefaultLanguage()).toBe('fr');
    });

    it('should support createWikidata factory function', () => {
      const client = createWikidata('https://wiki.org.ai', {
        defaultLanguage: 'es',
        fetch: mockFetch,
      });

      expect(client).toBeInstanceOf(WikidataClient);
      expect(client.getDefaultLanguage()).toBe('es');
    });

    it('should set and get default language', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
      });

      expect(client.getDefaultLanguage()).toBe('en');
      client.setDefaultLanguage('fr');
      expect(client.getDefaultLanguage()).toBe('fr');
    });
  });

  describe('getEntity', () => {
    it('should fetch a single entity by ID', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDouglasAdams,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const entity = await client.entity('Q42');

      expect(entity).not.toBeNull();
      expect(entity?.id).toBe('Q42');
      expect(entity?.labels.en.value).toBe('Douglas Adams');
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/entity/Q42'),
        expect.any(Object)
      );
    });

    it('should return null for non-existent entity (404)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({ message: 'Entity not found', code: 'NOT_FOUND' }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const entity = await client.entity('Q999999999999');
      expect(entity).toBeNull();
    });

    it('should throw WikidataValidationError for empty ID', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await expect(client.entity('')).rejects.toThrow(WikidataValidationError);
    });

    it('should throw WikidataValidationError for invalid ID format', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await expect(client.entity('invalid-id')).rejects.toThrow(WikidataValidationError);
    });

    it('should use cached entity on subsequent calls', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDouglasAdams,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: { maxSize: 100, defaultTtl: 60000 },
      });

      // First call - should fetch
      const entity1 = await client.entity('Q42');
      expect(entity1?.id).toBe('Q42');
      expect(mockFetch).toHaveBeenCalledTimes(1);

      // Second call - should use cache
      const entity2 = await client.entity('Q42');
      expect(entity2?.id).toBe('Q42');
      expect(mockFetch).toHaveBeenCalledTimes(1); // Still 1, not 2
    });
  });

  describe('getEntities (batch operations)', () => {
    it('should fetch multiple entities in a single batch', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          entities: {
            Q42: mockDouglasAdams,
            Q76: mockBarackObama,
            Q937: mockAlbertEinstein,
          },
        }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const entities = await client.entities(['Q42', 'Q76', 'Q937']);

      expect(entities).toBeInstanceOf(Map);
      expect(entities.size).toBe(3);
      expect(entities.get('Q42')?.id).toBe('Q42');
      expect(entities.get('Q76')?.id).toBe('Q76');
      expect(entities.get('Q937')?.id).toBe('Q937');
    });

    it('should return empty map for empty IDs array', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const entities = await client.entities([]);
      expect(entities.size).toBe(0);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should deduplicate IDs in batch request', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          entities: {
            Q42: mockDouglasAdams,
          },
        }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const entities = await client.entities(['Q42', 'Q42', 'Q42']);
      expect(entities.size).toBe(1);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('should throw WikidataValidationError when batch exceeds MAX_BATCH_SIZE', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const tooManyIds = Array.from({ length: MAX_BATCH_SIZE + 1 }, (_, i) => `Q${i + 1}`);

      await expect(client.entities(tooManyIds)).rejects.toThrow(WikidataValidationError);
      await expect(client.entities(tooManyIds)).rejects.toThrow(
        `Batch size exceeds maximum of ${MAX_BATCH_SIZE}`
      );
    });

    it('should accept exactly MAX_BATCH_SIZE entities', async () => {
      // Use real timers for this test to avoid timeout issues
      vi.useRealTimers();

      const exactBatchEntities: Record<string, WikidataEntity> = {};
      for (let i = 1; i <= MAX_BATCH_SIZE; i++) {
        exactBatchEntities[`Q${i}`] = {
          type: 'item',
          id: `Q${i}`,
          labels: { en: { language: 'en', value: `Entity ${i}` } },
          descriptions: {},
          aliases: {},
          claims: {},
          sitelinks: {},
        } as Item;
      }

      // Reset the mock to ensure clean state
      mockFetch.mockReset();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ entities: exactBatchEntities }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 0 },
        maxBatchSize: MAX_BATCH_SIZE, // Set batch size to match the test
      });

      const exactIds = Array.from({ length: MAX_BATCH_SIZE }, (_, i) => `Q${i + 1}`);
      const entities = await client.entities(exactIds);

      expect(entities.size).toBe(MAX_BATCH_SIZE);

      // Restore fake timers for subsequent tests
      vi.useFakeTimers();
    });

    it('should chunk requests based on maxBatchSize option', async () => {
      // Create responses for two batches
      const batch1: Record<string, WikidataEntity> = {};
      const batch2: Record<string, WikidataEntity> = {};

      for (let i = 1; i <= 25; i++) {
        batch1[`Q${i}`] = {
          type: 'item',
          id: `Q${i}`,
          labels: { en: { language: 'en', value: `Entity ${i}` } },
          descriptions: {},
          aliases: {},
          claims: {},
          sitelinks: {},
        } as Item;
      }
      for (let i = 26; i <= 50; i++) {
        batch2[`Q${i}`] = {
          type: 'item',
          id: `Q${i}`,
          labels: { en: { language: 'en', value: `Entity ${i}` } },
          descriptions: {},
          aliases: {},
          claims: {},
          sitelinks: {},
        } as Item;
      }

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ entities: batch1 }),
          headers: new Headers(),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ entities: batch2 }),
          headers: new Headers(),
        });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        maxBatchSize: 25, // Override default batch size
      });

      const ids = Array.from({ length: 50 }, (_, i) => `Q${i + 1}`);
      const entities = await client.entities(ids);

      expect(entities.size).toBe(50);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should use cache for already cached entities in batch', async () => {
      // First call fetches Q42
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDouglasAdams,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: { maxSize: 100, defaultTtl: 60000 },
      });

      // Pre-fetch Q42 to cache it
      await client.entity('Q42');
      expect(mockFetch).toHaveBeenCalledTimes(1);

      // Now batch request Q42 and Q76 - only Q76 should be fetched
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          entities: {
            Q76: mockBarackObama,
          },
        }),
        headers: new Headers(),
      });

      const entities = await client.entities(['Q42', 'Q76']);
      expect(entities.size).toBe(2);
      expect(entities.get('Q42')?.id).toBe('Q42');
      expect(entities.get('Q76')?.id).toBe('Q76');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('search', () => {
    it('should search for entities by query', async () => {
      const searchResponse = {
        results: [
          {
            id: 'Q42',
            label: 'Douglas Adams',
            description: 'English author and screenwriter',
            matchedAliases: [],
            type: 'item',
            score: 0.95,
          },
        ],
        total: 1,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => searchResponse,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const response = await client.search('Douglas Adams', { language: 'en', limit: 10 });

      expect(response.results).toHaveLength(1);
      expect(response.results[0].id).toBe('Q42');
      expect(response.results[0].label).toBe('Douglas Adams');
      expect(response.query).toBe('Douglas Adams');
      expect(response.language).toBe('en');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/search'),
        expect.any(Object)
      );
    });

    it('should throw WikidataValidationError for empty search query', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await expect(client.search('')).rejects.toThrow(WikidataValidationError);
    });

    it('should throw WikidataValidationError for whitespace-only query', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await expect(client.search('   ')).rejects.toThrow(WikidataValidationError);
    });

    it('should search with type filters', async () => {
      const searchResponse = {
        results: [
          {
            id: 'Q937',
            label: 'Albert Einstein',
            description: 'German-born theoretical physicist',
            matchedAliases: [],
            type: 'item',
            score: 0.98,
            instanceOf: ['Q5'],
          },
        ],
        total: 1,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => searchResponse,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const response = await client.search('Einstein', {
        language: 'en',
        types: ['Q5'],
        limit: 10,
      });

      expect(response.results).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('types=Q5'),
        expect.any(Object)
      );
    });

    it('should support pagination with continuation token', async () => {
      const firstPage = {
        results: [
          { id: 'Q1', label: 'Universe', description: null, matchedAliases: [], type: 'item', score: 0.9 },
        ],
        total: 100,
        continuation: 'abc123',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => firstPage,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const response = await client.search('test', { limit: 1 });
      expect(response.continuation).toBe('abc123');
    });

    it('should limit results to max 100', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ results: [], total: 0 }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await client.search('test', { limit: 200 });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('limit=100'),
        expect.any(Object)
      );
    });
  });

  describe('autocomplete', () => {
    it('should return autocomplete suggestions', async () => {
      const autocompleteResponse = {
        suggestions: [
          { id: 'Q937', label: 'Albert Einstein', description: 'German-born theoretical physicist' },
          { id: 'Q9036', label: 'Einsteinium', description: 'chemical element' },
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => autocompleteResponse,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const suggestions = await client.autocomplete('einst', { language: 'en', limit: 5 });

      expect(suggestions).toHaveLength(2);
      expect(suggestions[0].label).toContain('Einstein');
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/autocomplete'),
        expect.any(Object)
      );
    });

    it('should return empty array for single character prefix', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const suggestions = await client.autocomplete('a', { language: 'en' });
      expect(suggestions).toHaveLength(0);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return empty array for empty prefix', async () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const suggestions = await client.autocomplete('', { language: 'en' });
      expect(suggestions).toHaveLength(0);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should limit suggestions to max 20', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ suggestions: [] }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await client.autocomplete('test', { limit: 50 });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('limit=20'),
        expect.any(Object)
      );
    });

    it('should filter by type', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ suggestions: [] }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      await client.autocomplete('new york', { types: ['Q515'] });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('types=Q515'),
        expect.any(Object)
      );
    });
  });

  describe('Error Handling', () => {
    it('should throw WikidataApiError for 4xx errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ message: 'Invalid request', code: 'INVALID_REQUEST' }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 0 },
      });

      await expect(client.entity('Q42')).rejects.toThrow(WikidataApiError);
    });

    it('should retry on 5xx errors', async () => {
      // Use real timers for retry tests to avoid fake timer complexity
      vi.useRealTimers();

      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          json: async () => ({ message: 'Server error' }),
          headers: new Headers(),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockDouglasAdams,
          headers: new Headers(),
        });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 3, baseDelay: 10, maxDelay: 100 },
      });

      const entity = await client.entity('Q42');
      expect(entity?.id).toBe('Q42');
      expect(mockFetch).toHaveBeenCalledTimes(2);

      // Restore fake timers for subsequent tests
      vi.useFakeTimers();
    });

    it('should retry on 429 rate limit errors', async () => {
      // Use real timers for retry tests to avoid fake timer complexity
      vi.useRealTimers();

      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          statusText: 'Too Many Requests',
          json: async () => ({ message: 'Rate limit exceeded' }),
          headers: new Headers(),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockDouglasAdams,
          headers: new Headers(),
        });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 3, baseDelay: 10, maxDelay: 100 },
      });

      const entity = await client.entity('Q42');
      expect(entity?.id).toBe('Q42');
      expect(mockFetch).toHaveBeenCalledTimes(2);

      // Restore fake timers for subsequent tests
      vi.useFakeTimers();
    });

    it('should throw WikidataApiError after max retries exhausted', async () => {
      // Use real timers for retry tests to avoid fake timer complexity
      vi.useRealTimers();

      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ message: 'Persistent server error' }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 2, baseDelay: 10, maxDelay: 50 },
      });

      await expect(client.entity('Q42')).rejects.toThrow(WikidataApiError);
      expect(mockFetch).toHaveBeenCalledTimes(3); // Initial + 2 retries

      // Restore fake timers for subsequent tests
      vi.useFakeTimers();
    });

    it('should throw WikidataTimeoutError when request times out', async () => {
      mockFetch.mockImplementation(() => {
        return new Promise((_, reject) => {
          const error = new Error('Aborted');
          error.name = 'AbortError';
          reject(error);
        });
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        timeout: 100,
        retry: { maxRetries: 0 },
      });

      await expect(client.entity('Q42')).rejects.toThrow(WikidataTimeoutError);
    });

    it('should throw WikidataNetworkError on network failures', async () => {
      mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 0 },
      });

      await expect(client.entity('Q42')).rejects.toThrow(WikidataNetworkError);
    });

    it('should provide correct error status helpers', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ message: 'Bad request', code: 'BAD_REQUEST' }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
        retry: { maxRetries: 0 },
      });

      try {
        // Use entityOps.get directly to trigger the error
        await client.entityOps.get('Q42');
        expect.fail('Should have thrown');
      } catch (error) {
        expect(isWikidataApiError(error)).toBe(true);
        if (isWikidataApiError(error)) {
          expect(error.isNotFound()).toBe(false);
          expect(error.isClientError()).toBe(true);
          expect(error.isServerError()).toBe(false);
        }
      }
    });

    it('should create WikidataNotFoundError with entity ID', () => {
      const error = new WikidataNotFoundError('Q12345');

      expect(error.entityId).toBe('Q12345');
      expect(error.message).toContain('Q12345');
      expect(isWikidataNotFoundError(error)).toBe(true);
    });
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', version: '1.0.0' }),
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      const health = await client.healthCheck();

      expect(health.status).toBe('ok');
      expect(health.version).toBe('1.0.0');
    });
  });

  describe('Cache Operations', () => {
    it('should clear cache', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: { maxSize: 100, defaultTtl: 60000 },
      });

      // This should not throw
      client.clearCache();
    });

    it('should return cache stats', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: { maxSize: 100, defaultTtl: 60000 },
      });

      const stats = client.getCacheStats();
      expect(stats).not.toBeNull();
      expect(stats).toHaveProperty('size');
      expect(stats).toHaveProperty('hits');
      expect(stats).toHaveProperty('misses');
    });

    it('should return null for cache stats when cache is disabled', () => {
      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        fetch: mockFetch,
        cache: false,
      });

      expect(client.getCacheStats()).toBeNull();
    });
  });

  describe('Request Options', () => {
    it('should include API key in Authorization header', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDouglasAdams,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        apiKey: 'test-api-key',
        fetch: mockFetch,
        cache: false,
      });

      await client.entity('Q42');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-api-key',
          }),
        })
      );
    });

    it('should include custom headers', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDouglasAdams,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        headers: { 'X-Custom-Header': 'custom-value' },
        fetch: mockFetch,
        cache: false,
      });

      await client.entity('Q42');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Custom-Header': 'custom-value',
          }),
        })
      );
    });

    it('should include User-Agent header', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockDouglasAdams,
        headers: new Headers(),
      });

      const client = new WikidataClient({
        baseUrl: 'https://wiki.org.ai',
        userAgent: 'TestAgent/1.0',
        fetch: mockFetch,
        cache: false,
      });

      await client.entity('Q42');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'User-Agent': 'TestAgent/1.0',
          }),
        })
      );
    });
  });
});

describe('MAX_BATCH_SIZE constant', () => {
  it('should be exported and equal to 100', () => {
    expect(MAX_BATCH_SIZE).toBe(100);
  });
});

describe('Error type guards', () => {
  it('isWikidataApiError should identify WikidataApiError', () => {
    const apiError = new WikidataApiError('Test error', 500);
    expect(isWikidataApiError(apiError)).toBe(true);
    expect(isWikidataApiError(new Error('Regular error'))).toBe(false);
    expect(isWikidataApiError(null)).toBe(false);
    expect(isWikidataApiError(undefined)).toBe(false);
  });

  it('isWikidataNotFoundError should identify WikidataNotFoundError', () => {
    const notFoundError = new WikidataNotFoundError('Q12345');
    expect(isWikidataNotFoundError(notFoundError)).toBe(true);
    expect(isWikidataNotFoundError(new Error('Regular error'))).toBe(false);
    expect(isWikidataNotFoundError(null)).toBe(false);
  });
});
