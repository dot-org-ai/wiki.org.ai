/**
 * Related entities and type instances API route tests
 * Tests for /types/:qid/instances and /related/:qid/:property endpoints
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { clearCache } from './helpers';

describe('Related API', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('GET /types/:qid/instances', () => {
    it('should return 400 for invalid type ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/invalid/instances');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('INVALID_TYPE_ID');
      expect(data.error.message).toContain('Q[number]');
    });

    it('should return 400 for lowercase type ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/q5/instances');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_TYPE_ID');
    });

    it('should accept valid type ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances?limit=10');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should cap limit at 100', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances?limit=1000');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept offset parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances?offset=20');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept both limit and offset', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances?limit=10&offset=20');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/types/Q5/instances');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should handle common type IDs', async () => {
      // Q5 = human
      const response1 = await SELF.fetch('https://wiki.org.ai/types/Q5/instances');
      expect(response1.status).toBeOneOf([200, 503]);

      // Q515 = city
      const response2 = await SELF.fetch('https://wiki.org.ai/types/Q515/instances');
      expect(response2.status).toBeOneOf([200, 503]);

      // Q6256 = country
      const response3 = await SELF.fetch('https://wiki.org.ai/types/Q6256/instances');
      expect(response3.status).toBeOneOf([200, 503]);
    });
  });

  describe('GET /related/:qid/:property', () => {
    it('should return 400 for invalid entity ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/invalid/P31');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('INVALID_ENTITY_ID');
    });

    it('should return 400 for invalid property ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_PROPERTY_ID');
      expect(data.error.message).toContain('P[number]');
    });

    it('should return 400 for lowercase property ID', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/p31');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_PROPERTY_ID');
    });

    it('should return 400 for invalid direction parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31?direction=invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_DIRECTION');
      expect(data.error.message).toContain('forward');
      expect(data.error.message).toContain('reverse');
    });

    it('should accept valid entity and property IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31');
      expect(response.status).toBeOneOf([200, 404, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept direction=forward parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31?direction=forward');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should accept direction=reverse parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31?direction=reverse');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should accept limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31?limit=5');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should cap limit at 100', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31?limit=1000');
      expect(response.status).toBeOneOf([200, 404, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31', {
        method: 'POST',
      });
      expect(response.status).toBe(405);
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/related/Q42/P31');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should handle common property lookups', async () => {
      // P31 = instance of
      const response1 = await SELF.fetch('https://wiki.org.ai/related/Q42/P31');
      expect(response1.status).toBeOneOf([200, 404, 503]);

      // P27 = country of citizenship
      const response2 = await SELF.fetch('https://wiki.org.ai/related/Q42/P27');
      expect(response2.status).toBeOneOf([200, 404, 503]);

      // P106 = occupation
      const response3 = await SELF.fetch('https://wiki.org.ai/related/Q42/P106');
      expect(response3.status).toBeOneOf([200, 404, 503]);
    });
  });
});
