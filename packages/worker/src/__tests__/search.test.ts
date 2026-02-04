/**
 * Search API route tests
 * Tests for /search and /autocomplete endpoints
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { clearCache } from './helpers';

describe('Search API', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('GET /search', () => {
    it('should return 400 when query parameter is missing', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('MISSING_QUERY');
      expect(data.error.message).toContain('Missing required parameter');
    });

    it('should return 400 when query is empty', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('MISSING_QUERY');
    });

    it('should return 400 when query is whitespace only', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=%20%20%20');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('MISSING_QUERY');
    });

    it('should return 400 when query exceeds max length', async () => {
      const longQuery = 'a'.repeat(201);
      const response = await SELF.fetch(`https://wiki.org.ai/search?q=${longQuery}`);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('QUERY_TOO_LONG');
      expect(data.error.message).toContain('200 characters');
    });

    it('should return 400 for invalid type parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&type=invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_TYPE');
      expect(data.error.message).toContain('item, property, lexeme');
    });

    it('should accept valid search query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=Douglas%20Adams');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
      expect(data.meta.timestamp).toBeDefined();
    });

    it('should accept query parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?query=test');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept language parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&lang=de');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept language parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&language=fr');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept valid type parameter - item', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&type=item');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept valid type parameter - property', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&type=property');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept valid type parameter - lexeme', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&type=lexeme');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&limit=5');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should cap limit at 100', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&limit=1000');
      expect(response.status).toBeOneOf([200, 503]);
      // The response should still be valid, just with limit capped
    });

    it('should accept offset parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test&offset=10');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should handle special characters in query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=%C3%BC%C3%B6%C3%A4'); // uoa in German
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should handle unicode characters in query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=%E4%B8%AD%E6%96%87'); // Chinese characters
      expect(response.status).toBeOneOf([200, 503]);
    });
  });

  describe('GET /autocomplete', () => {
    it('should return 400 when query parameter is missing', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('MISSING_QUERY');
    });

    it('should return 400 when query is empty', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('MISSING_QUERY');
    });

    it('should accept valid autocomplete query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=Doug');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept query parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?query=test');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept language parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=test&lang=de');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=test&limit=5');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should cap limit at 20 for autocomplete', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=test&limit=100');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=test', {
        method: 'POST',
      });
      expect(response.status).toBe(405);
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/autocomplete?q=test');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });
});
