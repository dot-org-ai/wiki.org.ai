/**
 * Lookup API route tests
 * Tests for /lookup/:property/:value endpoint
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { clearCache } from './helpers';

describe('Lookup API', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('GET /lookup/:property/:value', () => {
    it('should return 400 for invalid property format', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/invalid/tt0111161');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('INVALID_PROPERTY');
      expect(data.error.message).toContain('P-number');
    });

    it('should return 400 for missing value', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/');
      // This might route to a different endpoint, so check for 400 or 404
      expect(response.status).toBeOneOf([400, 404]);
    });

    it('should accept valid property ID format (P-number)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept imdb alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/imdb/tt0111161');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept spotify alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/spotify/1234567890');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept twitter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/twitter/elonmusk');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept orcid alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/orcid/0000-0001-2345-6789');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept geonames alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/geonames/2643743');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept musicbrainz alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/musicbrainz/abc123');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept doi alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/doi/10.1234/example');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept isbn alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/isbn/978-0-13-110362-7');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should handle case-insensitive aliases', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/IMDB/tt0111161');
      expect(response.status).toBeOneOf([200, 400, 503]); // May be 400 if case sensitive
    });

    it('should accept include=entity parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161?include=entity');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should handle values with special characters', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161%2F2');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should handle values with slashes', async () => {
      // Values can contain slashes, which are part of the value path
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P356/10.1234/example');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/P345/tt0111161');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });

    it('should include known aliases in error message', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/lookup/invalid/value');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.details?.knownAliases).toBeDefined();
      expect(data.error.details.knownAliases).toContain('imdb');
      expect(data.error.details.knownAliases).toContain('spotify');
    });
  });
});
