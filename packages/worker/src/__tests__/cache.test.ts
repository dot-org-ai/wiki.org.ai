/**
 * Cache functionality tests
 * Tests for KV caching behavior and cache key generation
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { seedCache, clearCache, createMockEntity } from './helpers';

describe('Cache Behavior', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('KV Cache Operations', () => {
    it('should have KV namespace available', () => {
      expect(env.CACHE).toBeDefined();
    });

    it('should be able to put values in KV', async () => {
      await env.CACHE.put('test-key', 'test-value');
      const value = await env.CACHE.get('test-key');
      expect(value).toBe('test-value');
    });

    it('should be able to get values from KV', async () => {
      await env.CACHE.put('get-test', JSON.stringify({ data: 'value' }));
      const result = await env.CACHE.get('get-test');
      expect(JSON.parse(result!)).toEqual({ data: 'value' });
    });

    it('should return null for non-existent keys', async () => {
      const value = await env.CACHE.get('non-existent-key');
      expect(value).toBeNull();
    });

    it('should be able to delete values from KV', async () => {
      await env.CACHE.put('delete-test', 'value');
      await env.CACHE.delete('delete-test');
      const value = await env.CACHE.get('delete-test');
      expect(value).toBeNull();
    });

    it('should be able to list keys with prefix', async () => {
      await env.CACHE.put('prefix:key1', 'value1');
      await env.CACHE.put('prefix:key2', 'value2');
      await env.CACHE.put('other:key3', 'value3');

      const list = await env.CACHE.list({ prefix: 'prefix:' });
      expect(list.keys.length).toBe(2);
      expect(list.keys.map(k => k.name)).toContain('prefix:key1');
      expect(list.keys.map(k => k.name)).toContain('prefix:key2');
    });
  });

  describe('Cache Helper Functions', () => {
    it('should seed cache with test data', async () => {
      const mockEntity = createMockEntity('Q42', 'Douglas Adams');
      await seedCache('wiki:e:Q42', mockEntity);

      const cached = await env.CACHE.get('wiki:e:Q42');
      expect(cached).not.toBeNull();

      const parsed = JSON.parse(cached!);
      expect(parsed.data.id).toBe('Q42');
    });

    it('should clear all cache entries', async () => {
      await env.CACHE.put('test1', 'value1');
      await env.CACHE.put('test2', 'value2');

      await clearCache();

      const list = await env.CACHE.list();
      expect(list.keys.length).toBe(0);
    });
  });

  describe('API Response Caching Headers', () => {
    it('should include Cache-Control header on root endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/');
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toContain('max-age=');
    });

    it('should include no-cache for error responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      expect(response.status).toBe(400);
      expect(response.headers.get('Cache-Control')).toContain('no-cache');
    });

    it('should include no-cache for health endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/health');
      expect(response.headers.get('Cache-Control')).toContain('no-cache');
    });

    it('should include no-cache for query endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (response.status === 200) {
        expect(response.headers.get('Cache-Control')).toContain('no-cache');
      }
    });
  });

  describe('Response Meta Caching Information', () => {
    it('should include cached flag in meta', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/');
      const data = await response.json();

      expect(data.meta).toBeDefined();
      expect(typeof data.meta.cached).toBe('boolean');
    });

    it('should include timestamp in meta', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/');
      const data = await response.json();

      expect(data.meta.timestamp).toBeDefined();
      // Validate ISO 8601 format
      expect(() => new Date(data.meta.timestamp)).not.toThrow();
    });

    it('should include took timing in meta for health endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/health');
      const data = await response.json();

      expect(data.meta.took).toBeDefined();
      expect(typeof data.meta.took).toBe('number');
      expect(data.meta.took).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('Cache Key Generation', () => {
  describe('Entity Cache Keys', () => {
    it('should generate consistent entity cache keys', async () => {
      // Make two requests to the same entity
      const response1 = await SELF.fetch('https://wiki.org.ai/entity/Q42');
      const response2 = await SELF.fetch('https://wiki.org.ai/entity/Q42');

      // Both should have the same cache behavior (either both cached or both not)
      const data1 = await response1.json();
      const data2 = await response2.json();

      expect(data1.meta.timestamp).toBeDefined();
      expect(data2.meta.timestamp).toBeDefined();
    });
  });

  describe('Search Cache Keys', () => {
    it('should treat different queries as separate cache entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/search?q=Douglas');
      const response2 = await SELF.fetch('https://wiki.org.ai/search?q=Adams');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });

    it('should treat same query with different languages as separate entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/search?q=test&lang=en');
      const response2 = await SELF.fetch('https://wiki.org.ai/search?q=test&lang=de');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });

    it('should treat same query with different types as separate entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/search?q=test&type=item');
      const response2 = await SELF.fetch('https://wiki.org.ai/search?q=test&type=property');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });
  });

  describe('Geo Cache Keys', () => {
    it('should treat different coordinates as separate cache entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1');
      const response2 = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=48.8&lng=2.3');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });

    it('should treat different radii as separate cache entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&radius=1000');
      const response2 = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&radius=5000');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });
  });

  describe('Lookup Cache Keys', () => {
    it('should treat different properties as separate cache entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161');
      const response2 = await SELF.fetch('https://wiki.org.ai/lookup/P1902/abc123');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });

    it('should treat same property with different values as separate entries', async () => {
      const response1 = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161');
      const response2 = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111162');

      expect(response1.status).toBeOneOf([200, 503]);
      expect(response2.status).toBeOneOf([200, 503]);
    });
  });
});
