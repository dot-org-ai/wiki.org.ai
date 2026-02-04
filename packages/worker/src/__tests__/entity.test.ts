/**
 * Entity API route tests
 * Tests for /entity/:qid, /entity/:qid/claims/:property, and /entities
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { seedCache, clearCache } from './helpers';

describe('Entity API', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('GET /entity/:qid', () => {
    it('should return 400 for invalid entity ID format', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('INVALID_ENTITY_ID');
      expect(data.error.message).toContain('Invalid entity ID');
    });

    it('should return 400 for entity ID without number', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_ENTITY_ID');
    });

    it('should return 400 for lowercase entity ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/q42');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_ENTITY_ID');
    });

    it('should accept valid Q entity IDs', async () => {
      // Without actual data, this will return 404 or 503, but validates routing
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');
      expect(response.status).toBeOneOf([200, 404, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
      expect(data.meta.timestamp).toBeDefined();
    });

    it('should accept valid P property IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/P31');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should accept valid L lexeme IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/L123');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should return 405 for POST method', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should return 405 for PUT method', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'PUT',
      });
      expect(response.status).toBe(405);
    });

    it('should return 405 for DELETE method', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'DELETE',
      });
      expect(response.status).toBe(405);
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });
  });

  describe('GET /entity/:qid/claims/:property', () => {
    it('should return 400 for invalid entity ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/invalid/claims/P31');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_ENTITY_ID');
    });

    it('should return 400 for invalid property ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42/claims/invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_PROPERTY_ID');
      expect(data.error.message).toContain('Expected format: P[number]');
    });

    it('should accept valid entity and property IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42/claims/P31');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42/claims/P31', {
        method: 'POST',
      });
      expect(response.status).toBe(405);
    });
  });

  describe('GET /entities', () => {
    it('should return 400 when ids parameter is missing', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entities');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('MISSING_IDS');
      expect(data.error.message).toContain('Missing required parameter: ids');
    });

    it('should return 400 when ids parameter is empty', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entities?ids=');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('EMPTY_IDS');
    });

    it('should return 400 when too many IDs requested', async () => {
      const ids = Array.from({ length: 51 }, (_, i) => `Q${i + 1}`).join(',');
      const response = await SELF.fetch(`https://wiki.org.ai/entities?ids=${ids}`);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('TOO_MANY_IDS');
      expect(data.error.message).toContain('Maximum is 50');
    });

    it('should return 400 when IDs are invalid', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entities?ids=Q1,invalid,Q3');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_IDS');
      expect(data.error.details?.invalidIds).toContain('invalid');
    });

    it('should accept valid IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entities?ids=Q1,Q2,Q3');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept up to 50 IDs', async () => {
      const ids = Array.from({ length: 50 }, (_, i) => `Q${i + 1}`).join(',');
      const response = await SELF.fetch(`https://wiki.org.ai/entities?ids=${ids}`);
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entities?ids=Q1,Q2', {
        method: 'POST',
      });
      expect(response.status).toBe(405);
    });

    it('should trim whitespace from IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entities?ids=Q1,%20Q2,%20Q3');
      expect(response.status).toBeOneOf([200, 503]);
    });
  });
});
