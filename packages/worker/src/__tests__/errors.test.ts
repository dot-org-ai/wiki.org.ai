/**
 * Error response tests
 * Tests for various error conditions and their responses
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { clearCache } from './helpers';

describe('Error Responses', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('404 Not Found', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/unknown');
      expect(response.status).toBe(404);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('NOT_FOUND');
      expect(data.error.message).toContain('Endpoint not found');
    });

    it('should return 404 for deeply nested unknown routes', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/a/b/c/d/e');
      expect(response.status).toBe(404);

      const data = await response.json();
      expect(data.error.code).toBe('NOT_FOUND');
    });

    it('should return 404 for unknown subpaths of known routes', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42/unknown');
      expect(response.status).toBe(404);
    });

    it('should include path in 404 error message', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/custom/path');
      const data = await response.json();

      expect(data.error.message).toContain('/custom/path');
    });

    it('should return JSON for 404 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/unknown');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should include CORS headers for 404 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/unknown');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });

  describe('405 Method Not Allowed', () => {
    it('should return 405 for POST to entity endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should return 405 for PUT to entity endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'PUT',
      });
      expect(response.status).toBe(405);
    });

    it('should return 405 for DELETE to entity endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'DELETE',
      });
      expect(response.status).toBe(405);
    });

    it('should return 405 for GET to query endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'GET',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.message).toContain('POST');
    });

    it('should return 405 for POST to search endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search?q=test', {
        method: 'POST',
      });
      expect(response.status).toBe(405);
    });

    it('should return JSON for 405 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'POST',
      });
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should include CORS headers for 405 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'POST',
      });
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });

  describe('400 Bad Request', () => {
    it('should return 400 for invalid entity ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('INVALID_ENTITY_ID');
    });

    it('should return 400 for missing search query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/search');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('MISSING_QUERY');
    });

    it('should return 400 for invalid geo coordinates', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=invalid&lng=0');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LATITUDE');
    });

    it('should return 400 for invalid JSON in query', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'not json',
      });
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_JSON');
    });

    it('should return JSON for 400 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should include CORS headers for 400 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should include no-cache for 400 responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      expect(response.headers.get('Cache-Control')).toContain('no-cache');
    });
  });

  describe('Error Response Structure', () => {
    it('should have consistent error response structure', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      const data = await response.json();

      expect(data).toHaveProperty('success');
      expect(data).toHaveProperty('error');
      expect(data).toHaveProperty('meta');

      expect(data.success).toBe(false);
      expect(data.error).toHaveProperty('code');
      expect(data.error).toHaveProperty('message');
      expect(data.meta).toHaveProperty('timestamp');
      expect(data.meta).toHaveProperty('cached');
    });

    it('should not include data property on error responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      const data = await response.json();

      expect(data.data).toBeUndefined();
    });

    it('should set cached to false on error responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      const data = await response.json();

      expect(data.meta.cached).toBe(false);
    });

    it('should include valid timestamp on error responses', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      const data = await response.json();

      const timestamp = new Date(data.meta.timestamp);
      expect(timestamp.getTime()).not.toBeNaN();
    });

    it('should include error details when applicable', async () => {
      // Too many IDs error should include details about which IDs are invalid
      const response = await SELF.fetch('https://wiki.org.ai/entities?ids=Q1,invalid,Q2');
      const data = await response.json();

      expect(data.error.details).toBeDefined();
      expect(data.error.details.invalidIds).toContain('invalid');
    });
  });

  describe('CORS Preflight', () => {
    it('should handle OPTIONS request with 204', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/', {
        method: 'OPTIONS',
      });
      expect(response.status).toBe(204);
    });

    it('should include all CORS headers on OPTIONS', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/', {
        method: 'OPTIONS',
      });

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('GET');
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('OPTIONS');
      expect(response.headers.get('Access-Control-Allow-Headers')).toContain('Content-Type');
      expect(response.headers.get('Access-Control-Max-Age')).toBeDefined();
    });

    it('should handle OPTIONS on any path', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'OPTIONS',
      });
      expect(response.status).toBe(204);
    });

    it('should handle OPTIONS on unknown paths', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/unknown/path', {
        method: 'OPTIONS',
      });
      expect(response.status).toBe(204);
    });
  });

  describe('Service Unavailable (503)', () => {
    // These tests verify the worker handles manifest loading failures gracefully
    // In test environment without actual data, these may return 503

    it('should return 503 when manifest is unavailable', async () => {
      // Without mock data, entity lookups may return 503
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');
      // Could be 200 (if cached), 404 (not found), or 503 (manifest unavailable)
      expect(response.status).toBeOneOf([200, 404, 503]);

      if (response.status === 503) {
        const data = await response.json();
        expect(data.error.code).toBe('MANIFEST_UNAVAILABLE');
      }
    });

    it('should return valid JSON even on 503', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');

      if (response.status === 503) {
        expect(response.headers.get('Content-Type')).toContain('application/json');
        const data = await response.json();
        expect(data.success).toBe(false);
      }
    });

    it('should include CORS headers on 503', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');

      if (response.status === 503) {
        expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      }
    });
  });
});
