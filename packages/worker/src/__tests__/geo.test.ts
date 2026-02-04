/**
 * Geo API route tests
 * Tests for /geo/nearby and /geo/within endpoints
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import { clearCache } from './helpers';

describe('Geo API', () => {
  beforeEach(async () => {
    await clearCache();
  });

  describe('GET /geo/nearby', () => {
    it('should return 400 when lat parameter is missing', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lng=-0.1');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('MISSING_COORDINATES');
      expect(data.error.message).toContain('lat');
    });

    it('should return 400 when lng parameter is missing', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('MISSING_COORDINATES');
      expect(data.error.message).toContain('lng');
    });

    it('should return 400 for invalid latitude (below -90)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=-91&lng=0');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LATITUDE');
      expect(data.error.message).toContain('-90');
    });

    it('should return 400 for invalid latitude (above 90)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=91&lng=0');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LATITUDE');
    });

    it('should return 400 for invalid longitude (below -180)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=0&lng=-181');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LONGITUDE');
      expect(data.error.message).toContain('-180');
    });

    it('should return 400 for invalid longitude (above 180)', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=0&lng=181');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LONGITUDE');
    });

    it('should return 400 for non-numeric latitude', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=invalid&lng=0');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LATITUDE');
    });

    it('should return 400 for non-numeric longitude', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=0&lng=invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_LONGITUDE');
    });

    it('should accept valid coordinates', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5074&lng=-0.1278');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept latitude parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?latitude=51.5&lng=-0.1');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept longitude parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&longitude=-0.1');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept lon parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lon=-0.1');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept radius parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&radius=5000');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&limit=10');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept type/instanceOf parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&type=Q33506');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept instanceOf parameter alias', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1&instanceOf=Q33506');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should handle negative coordinates', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=-33.8688&lng=151.2093');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should handle decimal coordinates', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.507351&lng=-0.127758');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1', {
        method: 'POST',
      });
      expect(response.status).toBe(405);

      const data = await response.json();
      expect(data.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should return JSON content type', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/nearby?lat=51.5&lng=-0.1');
      expect(response.headers.get('Content-Type')).toContain('application/json');
    });
  });

  describe('GET /geo/within', () => {
    it('should return 400 when bounds parameter is missing', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('MISSING_BOUNDS');
    });

    it('should return 400 for invalid bounds format', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=invalid');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_BOUNDS');
      expect(data.error.message).toContain('minLat,minLng,maxLat,maxLng');
    });

    it('should return 400 for incomplete bounds', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,0,52');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_BOUNDS');
    });

    it('should return 400 when minLat >= maxLat', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=52,0,51,1');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_BOUNDS_RANGE');
      expect(data.error.message).toContain('min values must be less than max');
    });

    it('should return 400 when minLng >= maxLng', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,1,52,0');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('INVALID_BOUNDS_RANGE');
    });

    it('should return 400 for out of range coordinates', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=-91,0,0,1');
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data.error.code).toBe('BOUNDS_OUT_OF_RANGE');
    });

    it('should accept valid bounds parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,-1,52,1');
      expect(response.status).toBeOneOf([200, 503]);

      const data = await response.json();
      expect(data.meta).toBeDefined();
    });

    it('should accept individual bounds parameters', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?minLat=51&maxLat=52&minLng=-1&maxLng=1');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept minLon/maxLon parameter aliases', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?minLat=51&maxLat=52&minLon=-1&maxLon=1');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept limit parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,-1,52,1&limit=10');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should accept type/instanceOf parameter', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,-1,52,1&type=Q33506');
      expect(response.status).toBeOneOf([200, 503]);
    });

    it('should return 405 for non-GET methods', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,-1,52,1', {
        method: 'POST',
      });
      expect(response.status).toBe(405);
    });

    it('should include CORS headers', async () => {
      const response = await SELF.fetch('https://wiki.org.ai/geo/within?bounds=51,-1,52,1');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });
});
