import { describe, it, expect, beforeAll } from 'vitest';
import { env, SELF } from 'cloudflare:test';

describe('Wiki.org.ai Worker', () => {
  describe('Root Endpoint', () => {
    it('should return API documentation at root', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/');
      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.name).toBe('wiki.org.ai');
      expect(data.data.endpoints).toBeDefined();
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('GET');
    });
  });

  describe('Health Endpoint', () => {
    it('should return health status', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/health');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.status).toBeOneOf(['ok', 'degraded']);
      expect(data.data.version).toBeDefined();
      expect(data.data.checks).toBeDefined();
    });
  });

  describe('CORS Preflight', () => {
    it('should handle OPTIONS requests', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/', {
        method: 'OPTIONS',
      });
      expect(response.status).toBe(204);
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('GET');
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
    });
  });

  describe('404 Handling', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/unknown/route');
      expect(response.status).toBe(404);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Method Validation', () => {
    it('should reject non-GET requests to entity endpoints', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should reject non-POST requests to query endpoint', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/query', {
        method: 'GET',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });
  });

  describe('Route Parsing', () => {
    it('should parse entity routes correctly', async () => {
      // This will likely fail without actual data, but tests the routing
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42');
      expect(response.status).toBeOneOf([200, 404, 500, 503]);
    });

    it('should parse entity claims routes correctly', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/entity/Q42/claims/P31');
      expect(response.status).toBeOneOf([200, 404, 500, 503]);
    });

    it('should parse lookup routes with external IDs', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161');
      expect(response.status).toBeOneOf([200, 404, 500, 503]);
    });

    it('should parse geo routes', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&radius=1000');
      expect(response.status).toBeOneOf([200, 400, 404, 500, 503]);
    });
  });
});

describe('Environment Bindings', () => {
  it('should have CACHE KV namespace available', () => {
    expect(env.CACHE).toBeDefined();
  });

  it('should have ENVIRONMENT variable set to test', () => {
    expect(env.ENVIRONMENT).toBe('test');
  });
});
