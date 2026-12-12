import { API, createTestApp, makeUser, TestApp } from './utils/test-app';

describe('Platform concerns (e2e)', () => {
  describe('health check', () => {
    let t: TestApp;
    beforeAll(async () => (t = await createTestApp()));
    afterAll(() => t.close());

    it('reports API and database status without authentication', async () => {
      const res = await t.http().get(`${API}/health`).expect(200);
      expect(res.body).toEqual({
        status: 'ok',
        database: 'up',
        uptimeSeconds: expect.any(Number),
        timestamp: expect.any(String),
      });
    });

    it('returns the standard error shape for unknown routes', async () => {
      const res = await t.http().get(`${API}/does-not-exist`).set('Authorization', 'Bearer x');
      // The global guard runs before routing resolves to 404 only for matched routes;
      // unmatched routes are handled by Nest's NotFound handler.
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
        path: `${API}/does-not-exist`,
      });
    });

    it('sends security headers and allows only configured CORS origins', async () => {
      const allowed = await t.http().get(`${API}/health`).set('Origin', 'http://localhost:5173');
      expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(allowed.headers['access-control-allow-credentials']).toBe('true');
      expect(allowed.headers['x-content-type-options']).toBe('nosniff');
      expect(allowed.headers['x-powered-by']).toBeUndefined();

      const denied = await t.http().get(`${API}/health`).set('Origin', 'https://evil.example');
      expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('authentication rate limiting', () => {
    let t: TestApp;
    beforeAll(
      async () => (t = await createTestApp({ rateLimit: { authLimit: 3, authTtlMs: 60_000 } })),
    );
    afterAll(() => t.close());

    it('throttles repeated login attempts with a 429 in the standard error shape', async () => {
      const attempt = () =>
        t
          .http()
          .post(`${API}/auth/login`)
          .send({ email: 'brute@example.test', password: 'Guess-1234' });

      for (let i = 0; i < 3; i += 1) {
        await attempt().expect(401);
      }
      const blocked = await attempt().expect(429);
      expect(blocked.body).toMatchObject({ statusCode: 429, code: 'TOO_MANY_REQUESTS' });
      expect(blocked.headers['retry-after-auth']).toBeDefined();
    });

    it('does not apply the auth limit to non-auth routes', async () => {
      for (let i = 0; i < 5; i += 1) {
        await t.http().get(`${API}/health`).expect(200);
      }
    });

    it('does not apply the strict auth limit to session refresh (runs on every page load)', async () => {
      for (let i = 0; i < 6; i += 1) {
        const res = await t.http().post(`${API}/auth/refresh`).expect(401);
        expect(res.body.code).toBe('REFRESH_TOKEN_MISSING');
      }
    });

    it('applies the auth limit to registration too (each endpoint has its own per-IP budget)', async () => {
      for (let i = 0; i < 3; i += 1) {
        await t.http().post(`${API}/auth/register`).send(makeUser()).expect(201);
      }
      const blocked = await t.http().post(`${API}/auth/register`).send(makeUser()).expect(429);
      expect(blocked.body.code).toBe('TOO_MANY_REQUESTS');
    });
  });
});
