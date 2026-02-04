/**
 * Query API route tests
 * Tests for POST /query endpoint
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { clearCache } from './helpers';

describe('Query API', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('POST /query', () => {
    it('should return 405 for GET method', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'GET',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
      expect(data.error.message).toContain('POST');
    });

    it('should return 400 for invalid JSON body', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'invalid json',
      });
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_JSON');
      expect(data.error.message).toContain('valid JSON');
    });

    it('should return 400 for empty body', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '',
      });
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_JSON');
    });

    it('should accept valid empty query object', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept query with limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 10 }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with offset parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offset: 5 }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with language parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: 'de' }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with type filter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { type: 'item' },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with instanceOf filter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { instanceOf: 'Q5' },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with instanceOf filter as array', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { instanceOf: ['Q5', 'Q515'] },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with hasProperty filter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { hasProperty: 'P345' },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with hasProperty filter as array', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { hasProperty: ['P345', 'P31'] },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with search filter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { search: 'Douglas Adams' },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with claims filter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: { claims: { P31: 'Q5' } },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with select fields', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          select: ['id', 'label', 'description'],
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with sort specification', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sort: [{ field: 'label', order: 'asc' }],
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with multiple sort fields', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sort: [
            { field: 'label', order: 'asc' },
            { field: 'id', order: 'desc' },
          ],
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with geo filter (near)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: {
            geo: {
              near: { lat: 51.5, lng: -0.1, radius: 10000 },
            },
          },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept query with geo filter (within)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: {
            geo: {
              within: { minLat: 51, maxLat: 52, minLng: -1, maxLng: 1 },
            },
          },
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept complex combined query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: {
            type: 'item',
            instanceOf: 'Q5',
            hasProperty: 'P345',
          },
          select: ['id', 'label'],
          sort: [{ field: 'label', order: 'asc' }],
          limit: 20,
          offset: 0,
          language: 'en',
        }),
      });
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for PUT method', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(response.status).toBe(405);
    });

    it('should return 405 for DELETE method', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'DELETE',
      });
      expect(response.status).toBe(405);
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should set no-cache header for query results', async () => {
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
});
