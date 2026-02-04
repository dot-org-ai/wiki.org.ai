/**
 * E2E Tests for @wiki.org.ai/client
 *
 * These tests run against the live API at https://wiki.org.ai
 * They can be controlled with the RUN_E2E environment variable:
 *   - RUN_E2E=true  - Always run E2E tests
 *   - RUN_E2E=false - Always skip E2E tests
 *   - (not set)     - Run only if API is healthy
 *
 * Test coverage:
 * - Entity fetch by QID (e.g., Q42 for Douglas Adams)
 * - Search for known entities
 * - Autocomplete functionality
 * - Types lookup (instancesOf, subclassesOf)
 */

import { describe, it, expect, beforeAll } from 'vitest';
import {
  WikidataClient,
  type SearchResponse,
  type AutocompleteSuggestion,
  type InstancesOfResult,
} from '../index.js';
import type {
  WikidataEntity,
  Item,
  EntityType,
  Claims,
  TermRecord,
} from '@wiki.org.ai/types';

const API_BASE_URL = 'https://wiki.org.ai';

// =============================================================================
// E2E Test Configuration
// =============================================================================

/**
 * Check if E2E tests should run based on environment variable
 */
function getE2EConfig(): { shouldRun: boolean; reason: string } {
  const runE2E = process.env.RUN_E2E?.toLowerCase();

  if (runE2E === 'true' || runE2E === '1') {
    return { shouldRun: true, reason: 'RUN_E2E=true' };
  }
  if (runE2E === 'false' || runE2E === '0') {
    return { shouldRun: false, reason: 'RUN_E2E=false' };
  }
  // Default: will be determined by health check
  return { shouldRun: true, reason: 'default (health check required)' };
}

/**
 * Retry configuration for flaky network requests
 */
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 5000,
};

/**
 * Execute a function with retry logic
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  retries = RETRY_CONFIG.maxRetries,
  delay = RETRY_CONFIG.baseDelay
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (retries === 0) throw error;
    await new Promise(resolve => setTimeout(resolve, delay));
    const nextDelay = Math.min(delay * 2, RETRY_CONFIG.maxDelay);
    return withRetry(fn, retries - 1, nextDelay);
  }
}

/**
 * Check API health with timeout
 */
async function checkApiHealth(baseUrl: string, timeoutMs = 10000): Promise<{ healthy: boolean; reason: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/health`, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    });

    if (!response.ok) {
      return { healthy: false, reason: `Health endpoint returned ${response.status}` };
    }

    const data = await response.json();
    if (data.status === 'ok' || data.healthy === true) {
      return { healthy: true, reason: 'API is healthy' };
    }
    return { healthy: false, reason: `API reported unhealthy: ${JSON.stringify(data)}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('abort')) {
      return { healthy: false, reason: `Health check timed out after ${timeoutMs}ms` };
    }
    return { healthy: false, reason: `Health check failed: ${message}` };
  } finally {
    clearTimeout(timeout);
  }
}

// Well-known Wikidata entities for testing
const KNOWN_ENTITIES = {
  douglasAdams: 'Q42', // Douglas Adams - English author
  barackObama: 'Q76', // Barack Obama - 44th US President
  humanType: 'Q5', // human - type entity
  cityType: 'Q515', // city - type entity
  albertEinstein: 'Q937', // Albert Einstein - physicist
  eiffelTower: 'Q243', // Eiffel Tower - landmark
  unitedStates: 'Q30', // United States of America
} as const;

// =============================================================================
// E2E Test State
// =============================================================================

let apiHealthy = false;
let skipReason = '';
let client: WikidataClient | null = null;

// Determine if tests should be skipped
const e2eConfig = getE2EConfig();

describe('Wiki.org.ai Client E2E Tests', () => {
  beforeAll(async () => {
    if (!e2eConfig.shouldRun) {
      skipReason = e2eConfig.reason;
      return;
    }

    // Check API health
    const healthResult = await checkApiHealth(API_BASE_URL);
    apiHealthy = healthResult.healthy;

    if (!apiHealthy) {
      skipReason = healthResult.reason;
      console.log(`[E2E] Skipping tests: ${skipReason}`);
      return;
    }

    // Initialize client only if API is healthy
    client = new WikidataClient({
      baseUrl: API_BASE_URL,
      timeout: 30000,
      cache: false, // Disable caching for e2e tests
      retry: { maxRetries: RETRY_CONFIG.maxRetries, baseDelay: RETRY_CONFIG.baseDelay },
    });
  });

  /**
   * Helper to skip test if API is unhealthy
   */
  function skipIfUnhealthy() {
    if (!apiHealthy || !client) {
      console.log(`[E2E] Test skipped: ${skipReason}`);
      return true;
    }
    return false;
  }

  /**
   * Get the client, throwing if not available
   */
  function getClient(): WikidataClient {
    if (!client) {
      throw new Error(`E2E client not initialized: ${skipReason}`);
    }
    return client;
  }

  describe('Entity Fetch', () => {
    it('should fetch Douglas Adams (Q42) by QID', async () => {
      if (skipIfUnhealthy()) return;

      const entity = await withRetry(() => getClient().entity(KNOWN_ENTITIES.douglasAdams));

      expect(entity).not.toBeNull();
      expect(entity).toBeDefined();

      // Type guard and shape validation
      const item = entity as WikidataEntity;
      expect(item.id).toBe('Q42');
      expect(item.type).toBe('item');

      // Validate labels structure
      expect(item.labels).toBeDefined();
      expect(typeof item.labels).toBe('object');

      // Douglas Adams should have an English label
      expect(item.labels.en).toBeDefined();
      expect(item.labels.en.language).toBe('en');
      expect(item.labels.en.value).toBe('Douglas Adams');

      // Validate descriptions structure
      expect(item.descriptions).toBeDefined();
      expect(typeof item.descriptions).toBe('object');

      // Validate claims structure
      expect(item.claims).toBeDefined();
      expect(typeof item.claims).toBe('object');
    });

    it('should fetch Barack Obama (Q76) with correct structure', async () => {
      if (skipIfUnhealthy()) return;

      const entity = await withRetry(() => getClient().entity(KNOWN_ENTITIES.barackObama));

      expect(entity).not.toBeNull();

      const item = entity as Item;
      expect(item.id).toBe('Q76');
      expect(item.type).toBe('item');

      // Should have sitelinks (Item-specific)
      expect(item.sitelinks).toBeDefined();
      expect(typeof item.sitelinks).toBe('object');

      // Should have English Wikipedia link
      expect(item.sitelinks.enwiki).toBeDefined();
      expect(item.sitelinks.enwiki.site).toBe('enwiki');
      expect(item.sitelinks.enwiki.title).toBe('Barack Obama');
    });

    it('should fetch multiple entities in batch', async () => {
      if (skipIfUnhealthy()) return;

      const ids = [KNOWN_ENTITIES.douglasAdams, KNOWN_ENTITIES.barackObama, KNOWN_ENTITIES.albertEinstein];
      const entities = await withRetry(() => getClient().entities(ids));

      expect(entities).toBeInstanceOf(Map);
      expect(entities.size).toBe(3);

      // Verify all entities are present
      expect(entities.has('Q42')).toBe(true);
      expect(entities.has('Q76')).toBe(true);
      expect(entities.has('Q937')).toBe(true);

      // Verify entity structure
      const douglasAdams = entities.get('Q42');
      expect(douglasAdams).toBeDefined();
      expect(douglasAdams?.id).toBe('Q42');
      expect(douglasAdams?.type).toBe('item');
    });

    it('should return null for non-existent entity', async () => {
      if (skipIfUnhealthy()) return;

      const entity = await withRetry(() => getClient().entity('Q999999999999'));

      expect(entity).toBeNull();
    });

    it('should have valid claims structure with instanceOf (P31)', async () => {
      if (skipIfUnhealthy()) return;

      const entity = await withRetry(() => getClient().entity(KNOWN_ENTITIES.douglasAdams));

      expect(entity).not.toBeNull();

      const item = entity as WikidataEntity;
      const claims = item.claims;

      // Douglas Adams should be instance of human (Q5)
      expect(claims.P31).toBeDefined();
      expect(Array.isArray(claims.P31)).toBe(true);
      expect(claims.P31.length).toBeGreaterThan(0);

      // Validate statement structure
      const instanceOfStatement = claims.P31[0];
      expect(instanceOfStatement.mainsnak).toBeDefined();
      expect(instanceOfStatement.mainsnak.property).toBe('P31');
      expect(instanceOfStatement.mainsnak.datavalue).toBeDefined();
      expect(instanceOfStatement.mainsnak.datavalue?.type).toBe('wikibase-entityid');
      expect(instanceOfStatement.mainsnak.datavalue?.value?.id).toBe('Q5'); // human
    });
  });

  describe('Search', () => {
    it('should search for "Douglas Adams" and return relevant results', async () => {
      if (skipIfUnhealthy()) return;

      const response = await withRetry(() => getClient().search('Douglas Adams', {
        language: 'en',
        limit: 10,
      }));

      // Validate SearchResponse structure
      expect(response).toBeDefined();
      expect(response.results).toBeDefined();
      expect(Array.isArray(response.results)).toBe(true);
      expect(response.total).toBeGreaterThan(0);
      expect(response.query).toBe('Douglas Adams');
      expect(response.language).toBe('en');

      // First result should be Q42 (Douglas Adams)
      expect(response.results.length).toBeGreaterThan(0);
      const firstResult = response.results[0];

      expect(firstResult.id).toBe('Q42');
      expect(firstResult.label).toBe('Douglas Adams');
      expect(firstResult.type).toBe('item');
      expect(typeof firstResult.score).toBe('number');
      expect(firstResult.score).toBeGreaterThan(0);
    });

    it('should search with type filter for humans only', async () => {
      if (skipIfUnhealthy()) return;

      const response = await withRetry(() => getClient().search('Einstein', {
        language: 'en',
        types: ['Q5'], // humans only
        limit: 20,
      }));

      expect(response.results).toBeDefined();
      expect(response.results.length).toBeGreaterThan(0);

      // All results should have instanceOf Q5 (human)
      for (const result of response.results) {
        expect(result.instanceOf).toBeDefined();
        expect(result.instanceOf).toContain('Q5');
      }

      // Albert Einstein should be in results
      const einstein = response.results.find(r => r.id === 'Q937');
      expect(einstein).toBeDefined();
      expect(einstein?.label).toContain('Einstein');
    });

    it('should return search results with correct SearchResult shape', async () => {
      if (skipIfUnhealthy()) return;

      const response = await withRetry(() => getClient().search('Eiffel Tower', {
        language: 'en',
        limit: 5,
      }));

      expect(response.results.length).toBeGreaterThan(0);

      const result = response.results[0];

      // Validate SearchResult shape
      expect(typeof result.id).toBe('string');
      expect(result.id).toMatch(/^Q\d+$/);
      expect(typeof result.label).toBe('string');
      expect(result.description === null || typeof result.description === 'string').toBe(true);
      expect(Array.isArray(result.matchedAliases)).toBe(true);
      expect(['item', 'property', 'lexeme']).toContain(result.type);
      expect(typeof result.score).toBe('number');
    });

    it('should support pagination via continuation token', async () => {
      if (skipIfUnhealthy()) return;

      const firstPage = await withRetry(() => getClient().search('university', {
        language: 'en',
        limit: 5,
      }));

      expect(firstPage.results.length).toBe(5);
      expect(firstPage.continuation).toBeDefined();

      // Fetch second page
      const secondPage = await withRetry(() => getClient().search('university', {
        language: 'en',
        limit: 5,
        continuation: firstPage.continuation,
      }));

      expect(secondPage.results.length).toBeGreaterThan(0);

      // Results should be different
      const firstPageIds = new Set(firstPage.results.map(r => r.id));
      const hasNewResults = secondPage.results.some(r => !firstPageIds.has(r.id));
      expect(hasNewResults).toBe(true);
    });
  });

  describe('Autocomplete', () => {
    it('should return autocomplete suggestions for "einst"', async () => {
      if (skipIfUnhealthy()) return;

      const suggestions = await withRetry(() => getClient().autocomplete('einst', {
        language: 'en',
        limit: 5,
      }));

      expect(Array.isArray(suggestions)).toBe(true);
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.length).toBeLessThanOrEqual(5);

      // Should suggest Einstein
      const einsteinSuggestion = suggestions.find(
        s => s.label.toLowerCase().includes('einstein')
      );
      expect(einsteinSuggestion).toBeDefined();
    });

    it('should return autocomplete suggestions with correct shape', async () => {
      if (skipIfUnhealthy()) return;

      const suggestions = await withRetry(() => getClient().autocomplete('obama', {
        language: 'en',
        limit: 3,
      }));

      expect(suggestions.length).toBeGreaterThan(0);

      for (const suggestion of suggestions) {
        // Validate AutocompleteSuggestion shape
        expect(typeof suggestion.id).toBe('string');
        expect(suggestion.id).toMatch(/^Q\d+$/);
        expect(typeof suggestion.label).toBe('string');
        expect(suggestion.description === null || typeof suggestion.description === 'string').toBe(true);

        // instanceOf is optional
        if (suggestion.instanceOf) {
          expect(Array.isArray(suggestion.instanceOf)).toBe(true);
        }
      }
    });

    it('should filter autocomplete by type', async () => {
      if (skipIfUnhealthy()) return;

      const suggestions = await withRetry(() => getClient().autocomplete('new york', {
        language: 'en',
        types: ['Q515'], // cities only
        limit: 10,
      }));

      expect(suggestions.length).toBeGreaterThan(0);

      // All suggestions should be cities
      for (const suggestion of suggestions) {
        if (suggestion.instanceOf) {
          // Should be instance of city or a subclass
          const isCity = suggestion.instanceOf.some(type =>
            ['Q515', 'Q5119', 'Q1549591'].includes(type) // city, big city, megacity
          );
          expect(isCity).toBe(true);
        }
      }
    });

    it('should return empty array for very short prefix', async () => {
      if (skipIfUnhealthy()) return;

      const suggestions = await withRetry(() => getClient().autocomplete('a', {
        language: 'en',
        limit: 5,
      }));

      // Per the implementation, prefixes < 2 chars return empty array
      expect(Array.isArray(suggestions)).toBe(true);
      expect(suggestions.length).toBe(0);
    });
  });

  describe('Types Lookup', () => {
    it('should get instances of human (Q5)', async () => {
      if (skipIfUnhealthy()) return;

      const result = await withRetry(() => getClient().instancesOf(KNOWN_ENTITIES.humanType, {
        limit: 10,
      }));

      // Validate InstancesOfResult shape
      expect(result).toBeDefined();
      expect(result.entities).toBeDefined();
      expect(Array.isArray(result.entities)).toBe(true);
      expect(result.entities.length).toBeGreaterThan(0);
      expect(result.entities.length).toBeLessThanOrEqual(10);

      expect(typeof result.total).toBe('number');
      expect(result.total).toBeGreaterThan(0);

      expect(typeof result.hasMore).toBe('boolean');

      // All returned entities should be humans (instance of Q5)
      for (const entity of result.entities) {
        expect(entity.claims.P31).toBeDefined();
        const instanceOfIds = entity.claims.P31
          .filter(s => s.mainsnak.datavalue?.type === 'wikibase-entityid')
          .map(s => s.mainsnak.datavalue?.value?.id);
        expect(instanceOfIds).toContain('Q5');
      }
    });

    it('should get instances with pagination', async () => {
      if (skipIfUnhealthy()) return;

      const firstPage = await withRetry(() => getClient().instancesOf(KNOWN_ENTITIES.cityType, {
        limit: 5,
      }));

      expect(firstPage.entities.length).toBe(5);

      if (firstPage.hasMore && firstPage.continuation) {
        const secondPage = await withRetry(() => getClient().instancesOf(KNOWN_ENTITIES.cityType, {
          limit: 5,
          continuation: firstPage.continuation,
        }));

        expect(secondPage.entities.length).toBeGreaterThan(0);

        // Verify no duplicates
        const firstPageIds = new Set(firstPage.entities.map(e => e.id));
        for (const entity of secondPage.entities) {
          expect(firstPageIds.has(entity.id)).toBe(false);
        }
      }
    });

    it('should get subclasses of human (Q5)', async () => {
      if (skipIfUnhealthy()) return;

      const subclasses = await withRetry(() => getClient().subclassesOf(KNOWN_ENTITIES.humanType, {
        limit: 20,
      }));

      expect(Array.isArray(subclasses)).toBe(true);
      // Humans have subclasses like adult, child, etc.
      expect(subclasses.length).toBeGreaterThan(0);

      // All should be WikidataEntity with subclass of Q5
      for (const entity of subclasses) {
        expect(entity.id).toMatch(/^Q\d+$/);
        expect(entity.type).toBe('item');

        // Should have P279 (subclass of) pointing to Q5
        expect(entity.claims.P279).toBeDefined();
        const subclassOfIds = entity.claims.P279
          .filter(s => s.mainsnak.datavalue?.type === 'wikibase-entityid')
          .map(s => s.mainsnak.datavalue?.value?.id);
        expect(subclassOfIds).toContain('Q5');
      }
    });

    it('should return InstancesOfResult with correct shape', async () => {
      if (skipIfUnhealthy()) return;

      const result = await withRetry(() => getClient().instancesOf(KNOWN_ENTITIES.cityType, {
        limit: 3,
      }));

      // Check all required fields exist
      expect('entities' in result).toBe(true);
      expect('total' in result).toBe(true);
      expect('hasMore' in result).toBe(true);

      // Check types
      expect(Array.isArray(result.entities)).toBe(true);
      expect(typeof result.total).toBe('number');
      expect(typeof result.hasMore).toBe('boolean');

      // continuation is optional
      if ('continuation' in result) {
        expect(typeof result.continuation === 'string' || result.continuation === undefined).toBe(true);
      }

      // Validate each entity in the result
      for (const entity of result.entities) {
        // Validate WikidataEntity shape
        expect(typeof entity.id).toBe('string');
        expect(typeof entity.type).toBe('string');
        expect(typeof entity.labels).toBe('object');
        expect(typeof entity.descriptions).toBe('object');
        expect(typeof entity.aliases).toBe('object');
        expect(typeof entity.claims).toBe('object');
      }
    });
  });

  describe('Health Check', () => {
    it('should return health status from the API', async () => {
      if (skipIfUnhealthy()) return;

      const health = await withRetry(() => getClient().healthCheck());

      expect(health).toBeDefined();
      expect(health.status).toBe('ok');
      expect(typeof health.version).toBe('string');
    });
  });

  describe('Error Handling', () => {
    it('should throw WikidataValidationError for invalid entity ID format', async () => {
      if (skipIfUnhealthy()) return;

      // This should be handled by client-side validation
      await expect(getClient().entity('invalid-id')).rejects.toThrow();
    });

    it('should throw WikidataValidationError for empty search query', async () => {
      if (skipIfUnhealthy()) return;

      // This should be handled by client-side validation
      await expect(getClient().search('')).rejects.toThrow();
    });

    it('should throw WikidataValidationError for invalid type ID in instancesOf', async () => {
      if (skipIfUnhealthy()) return;

      // This should be handled by client-side validation
      await expect(getClient().instancesOf('not-a-valid-qid')).rejects.toThrow();
    });
  });

  describe('Response Type Compliance', () => {
    it('should return WikidataEntity with all required fields', async () => {
      if (skipIfUnhealthy()) return;

      const entity = await withRetry(() => getClient().entity(KNOWN_ENTITIES.douglasAdams));

      expect(entity).not.toBeNull();
      const item = entity as WikidataEntity;

      // Required fields from BaseEntity
      expect('type' in item).toBe(true);
      expect('id' in item).toBe(true);
      expect('labels' in item).toBe(true);
      expect('descriptions' in item).toBe(true);
      expect('aliases' in item).toBe(true);
      expect('claims' in item).toBe(true);

      // Validate type is valid EntityType
      expect(['item', 'property', 'lexeme']).toContain(item.type);

      // Validate TermRecord structure (labels)
      const labelEntry = item.labels.en;
      if (labelEntry) {
        expect('language' in labelEntry).toBe(true);
        expect('value' in labelEntry).toBe(true);
        expect(labelEntry.language).toBe('en');
        expect(typeof labelEntry.value).toBe('string');
      }

      // Validate AliasRecord structure
      const aliasEntries = item.aliases.en;
      if (aliasEntries) {
        expect(Array.isArray(aliasEntries)).toBe(true);
        for (const alias of aliasEntries) {
          expect('language' in alias).toBe(true);
          expect('value' in alias).toBe(true);
        }
      }

      // Validate Claims structure
      expect(typeof item.claims).toBe('object');
      for (const [propId, statements] of Object.entries(item.claims)) {
        expect(propId).toMatch(/^P\d+$/);
        expect(Array.isArray(statements)).toBe(true);

        for (const statement of statements) {
          expect('mainsnak' in statement).toBe(true);
          expect('rank' in statement).toBe(true);
          expect(['deprecated', 'normal', 'preferred']).toContain(statement.rank);
        }
      }
    });

    it('should return Item with sitelinks for Q-entities', async () => {
      if (skipIfUnhealthy()) return;

      const entity = await withRetry(() => getClient().entity(KNOWN_ENTITIES.barackObama));

      expect(entity).not.toBeNull();
      expect(entity?.type).toBe('item');

      const item = entity as Item;
      expect('sitelinks' in item).toBe(true);
      expect(typeof item.sitelinks).toBe('object');

      // Validate SiteLink structure
      const sitelink = item.sitelinks.enwiki;
      if (sitelink) {
        expect('site' in sitelink).toBe(true);
        expect('title' in sitelink).toBe(true);
        expect('badges' in sitelink).toBe(true);
        expect(Array.isArray(sitelink.badges)).toBe(true);
      }
    });
  });
});
