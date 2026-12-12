import { JwtService } from '@nestjs/jwt';
import { RefreshToken } from '../src/auth/entities/refresh-token.entity';
import { RefreshTokenService } from '../src/auth/services/refresh-token.service';
import { AccountStatus } from '../src/users/account-status.enum';
import { User } from '../src/users/entities/user.entity';
import {
  API,
  createTestApp,
  getRefreshSetCookie,
  getRefreshToken,
  makeUser,
  refreshCookie,
  TestApp,
} from './utils/test-app';

describe('Authentication (e2e)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  const register = (body: object) => t.http().post(`${API}/auth/register`).send(body);
  const login = (body: object) => t.http().post(`${API}/auth/login`).send(body);
  const refresh = (token?: string) => {
    const req = t.http().post(`${API}/auth/refresh`);
    return token ? req.set('Cookie', refreshCookie(token)) : req;
  };
  const me = (accessToken?: string) => {
    const req = t.http().get(`${API}/users/me`);
    return accessToken ? req.set('Authorization', `Bearer ${accessToken}`) : req;
  };

  async function registerUser(overrides = {}) {
    const user = makeUser(overrides);
    const res = await register(user).expect(201);
    return {
      user,
      res,
      accessToken: res.body.accessToken as string,
      refreshToken: getRefreshToken(res)!,
    };
  }

  describe('POST /auth/register', () => {
    it('creates an account, returns an access token and sets a secure refresh cookie', async () => {
      const input = makeUser({
        firstName: '  Élodie ',
        lastName: "O'Hara-Smith",
        email: '  Elodie.Test@Example.TEST ',
      });
      const res = await register(input).expect(201);

      expect(res.body).toEqual({
        accessToken: expect.any(String),
        tokenType: 'Bearer',
        expiresIn: 900,
        user: {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          firstName: 'Élodie',
          lastName: "O'Hara-Smith",
          email: 'elodie.test@example.test',
          status: 'active',
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
      expect(res.headers['cache-control']).toBe('no-store');

      const cookie = getRefreshSetCookie(res);
      expect(cookie).toBeDefined();
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Strict/);
      expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
      expect(cookie).toMatch(/Expires=/);
    });

    it('stores a bcrypt hash, never the plain-text password', async () => {
      const { user } = await registerUser();
      const stored = await t.dataSource
        .getRepository(User)
        .createQueryBuilder('u')
        .addSelect('u.passwordHash')
        .where('u.email = :email', { email: user.email })
        .getOneOrFail();

      expect(stored.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$/);
      expect(stored.passwordHash).not.toContain(user.password);
    });

    it('stores only a hash of the refresh token', async () => {
      const { refreshToken } = await registerUser();
      const tokens = await t.dataSource.getRepository(RefreshToken).find();
      expect(tokens.some((row) => row.tokenHash === refreshToken)).toBe(false);
      expect(tokens.every((row) => /^[0-9a-f]{64}$/.test(row.tokenHash))).toBe(true);
    });

    it('rejects a duplicate email regardless of case or surrounding whitespace', async () => {
      const { user } = await registerUser();
      const res = await register({ ...user, email: `  ${user.email.toUpperCase()} ` }).expect(409);

      expect(res.body).toMatchObject({
        statusCode: 409,
        error: 'Conflict',
        code: 'EMAIL_ALREADY_REGISTERED',
        path: `${API}/auth/register`,
      });
      expect(getRefreshSetCookie(res)).toBeUndefined();
    });

    it('returns field-level validation errors for invalid input', async () => {
      const res = await register({
        firstName: '   ',
        lastName: 'R2-D2',
        email: 'not-an-email',
        password: 'short',
      }).expect(400);

      expect(res.body.code).toBe('VALIDATION_FAILED');
      const byField = Object.fromEntries(
        (res.body.details as { field: string; messages: string[] }[]).map((d) => [
          d.field,
          d.messages,
        ]),
      );
      expect(byField.firstName).toEqual(['First name is required']);
      expect(byField.lastName).toEqual(['Last name contains unsupported characters']);
      expect(byField.email).toEqual(['Email must be a valid email address']);
      expect(byField.password).toEqual(['Password must be at least 8 characters']);
    });

    it('requires passwords to contain a letter and a number and fit in 72 bytes', async () => {
      const noDigit = await register(makeUser({ password: 'onlyletters' })).expect(400);
      expect(noDigit.body.details[0]).toEqual({
        field: 'password',
        messages: ['Password must contain at least one letter and one number'],
      });

      const tooLong = await register(makeUser({ password: `a1${'é'.repeat(40)}` })).expect(400);
      expect(tooLong.body.details[0]).toEqual({
        field: 'password',
        messages: ['Password is too long'],
      });
    });

    it('rejects missing fields and unknown properties', async () => {
      const res = await register({ isAdmin: true }).expect(400);
      const fields = (res.body.details as { field: string }[]).map((d) => d.field).sort();
      expect(fields).toEqual(['email', 'firstName', 'isAdmin', 'lastName', 'password']);
    });

    it('returns the standard error shape for malformed JSON', async () => {
      const res = await t
        .http()
        .post(`${API}/auth/register`)
        .set('Content-Type', 'application/json')
        .send('{"email": ')
        .expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
    });
  });

  describe('POST /auth/login', () => {
    it('signs in with valid credentials (email is normalized)', async () => {
      const { user } = await registerUser();
      const res = await login({
        email: ` ${user.email.toUpperCase()} `,
        password: user.password,
      }).expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(user.email);
      expect(getRefreshToken(res)).toBeDefined();
    });

    it('rejects a wrong password with a generic error', async () => {
      const { user } = await registerUser();
      const res = await login({ email: user.email, password: 'Wrong-Password-1' }).expect(401);
      expect(res.body).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect',
      });
      expect(getRefreshSetCookie(res)).toBeUndefined();
    });

    it('rejects an unknown email with the same generic error', async () => {
      const res = await login({ email: 'nobody@example.test', password: 'Whatever-123' }).expect(
        401,
      );
      expect(res.body).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect',
      });
    });

    it('rejects invalid login input', async () => {
      const res = await login({ email: 'nope', password: '' }).expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    });

    it('refuses to sign in a suspended account', async () => {
      const { user } = await registerUser();
      await t.dataSource
        .getRepository(User)
        .update({ email: user.email }, { status: AccountStatus.Suspended });
      const res = await login({ email: user.email, password: user.password }).expect(403);
      expect(res.body.code).toBe('ACCOUNT_INACTIVE');
    });
  });

  describe('protected endpoints (GET /users/me)', () => {
    it('returns the current user for a valid access token', async () => {
      const { accessToken, user } = await registerUser();
      const res = await me(accessToken).expect(200);
      expect(res.body).toMatchObject({ email: user.email, firstName: user.firstName });
      expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
    });

    it('requires authentication', async () => {
      const res = await me().expect(401);
      expect(res.body.code).toBe('AUTHENTICATION_REQUIRED');
    });

    it.each([
      ['a malformed token', 'not.a.jwt'],
      ['a non-bearer scheme', null],
    ])('rejects %s', async (_label, token) => {
      const req = t.http().get(`${API}/users/me`);
      const res = await (token
        ? req.set('Authorization', `Bearer ${token}`)
        : req.set('Authorization', 'Basic abc'));
      expect(res.status).toBe(401);
      expect(['ACCESS_TOKEN_INVALID', 'AUTHENTICATION_REQUIRED']).toContain(res.body.code);
    });

    it('rejects a token signed with a different secret', async () => {
      const { res: registered } = await registerUser();
      const forged = new JwtService({ secret: 'some-other-secret-that-is-at-least-32-chars' }).sign(
        { sub: registered.body.user.id, typ: 'access' },
        { issuer: 'sparkconnect-api', audience: 'sparkconnect-web' },
      );
      const res = await me(forged).expect(401);
      expect(res.body.code).toBe('ACCESS_TOKEN_INVALID');
    });

    it('reports ACCESS_TOKEN_EXPIRED for an expired token', async () => {
      const { res: registered } = await registerUser();
      const expired = t.app
        .get(JwtService)
        .sign({ sub: registered.body.user.id, typ: 'access' }, { expiresIn: -10 });
      const res = await me(expired).expect(401);
      expect(res.body.code).toBe('ACCESS_TOKEN_EXPIRED');
    });

    it('does not accept a refresh token as an access token', async () => {
      const { refreshToken } = await registerUser();
      const res = await me(refreshToken).expect(401);
      expect(res.body.code).toBe('ACCESS_TOKEN_INVALID');
    });

    it('revokes access immediately when the account is suspended', async () => {
      const { accessToken, user } = await registerUser();
      await t.dataSource
        .getRepository(User)
        .update({ email: user.email }, { status: AccountStatus.Suspended });
      const res = await me(accessToken).expect(401);
      expect(res.body.code).toBe('ACCESS_TOKEN_INVALID');
    });
  });

  describe('POST /auth/refresh', () => {
    it('restores a session from the cookie and rotates the refresh token', async () => {
      const { refreshToken, user } = await registerUser();

      const res = await refresh(refreshToken).expect(200);
      const rotated = getRefreshToken(res);

      expect(res.body.user.email).toBe(user.email);
      expect(rotated).toBeDefined();
      expect(rotated).not.toEqual(refreshToken);
      await me(res.body.accessToken).expect(200);

      // The successor keeps working, and the chain is recorded.
      const again = await refresh(rotated).expect(200);
      expect(getRefreshToken(again)).not.toEqual(rotated);

      const rows = await t.dataSource
        .getRepository(RefreshToken)
        .find({ where: { userId: res.body.user.id } });
      expect(rows).toHaveLength(3);
      expect(new Set(rows.map((r) => r.familyId)).size).toBe(1);
      expect(rows.filter((r) => r.revokedAt === null)).toHaveLength(1);
    });

    it('lets an expired access token be replaced via refresh', async () => {
      const { refreshToken, res: registered } = await registerUser();
      const expired = t.app
        .get(JwtService)
        .sign({ sub: registered.body.user.id, typ: 'access' }, { expiresIn: -1 });
      expect((await me(expired).expect(401)).body.code).toBe('ACCESS_TOKEN_EXPIRED');

      const refreshed = await refresh(refreshToken).expect(200);
      await me(refreshed.body.accessToken).expect(200);
    });

    it('fails without a cookie', async () => {
      const res = await refresh().expect(401);
      expect(res.body.code).toBe('REFRESH_TOKEN_MISSING');
    });

    it('fails for an unknown token and clears the cookie', async () => {
      const res = await refresh('definitely-not-a-real-token').expect(401);
      expect(res.body.code).toBe('REFRESH_TOKEN_INVALID');
      expect(getRefreshSetCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
    });

    it('treats a just-rotated token as a benign concurrent request and keeps the session', async () => {
      const { refreshToken } = await registerUser();
      const first = await refresh(refreshToken).expect(200);
      const successor = getRefreshToken(first)!;

      const stale = await refresh(refreshToken).expect(401);
      expect(stale.body.code).toBe('REFRESH_TOKEN_SUPERSEDED');
      // Must not clear the cookie: the browser may already hold the successor.
      expect(getRefreshSetCookie(stale)).toBeUndefined();

      await refresh(successor).expect(200);
    });

    it('allows exactly one of several simultaneous refreshes with the same token to succeed', async () => {
      const { refreshToken } = await registerUser();
      const results = await Promise.all([
        refresh(refreshToken),
        refresh(refreshToken),
        refresh(refreshToken),
      ]);

      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 401, 401]);
      for (const res of results.filter((r) => r.status === 401)) {
        expect(res.body.code).toBe('REFRESH_TOKEN_SUPERSEDED');
      }
    });

    it('detects reuse of a rotated token after the grace window and revokes the whole session', async () => {
      const { refreshToken } = await registerUser();
      const first = await refresh(refreshToken).expect(200);
      const successor = getRefreshToken(first)!;

      // Age the rotation beyond the grace window (simulates a replay by an attacker).
      const repo = t.dataSource.getRepository(RefreshToken);
      const original = await repo.findOneByOrFail({
        tokenHash: RefreshTokenService.hash(refreshToken),
      });
      expect(original.replacedByTokenId).toEqual(expect.any(String));
      await repo.update({ id: original.id }, { revokedAt: new Date(Date.now() - 60_000) });

      const replay = await refresh(refreshToken).expect(401);
      expect(replay.body.code).toBe('REFRESH_TOKEN_REUSED');
      expect(getRefreshSetCookie(replay)).toMatch(/Expires=Thu, 01 Jan 1970/);

      // The legitimate successor is now revoked too.
      const legit = await refresh(successor).expect(401);
      expect(legit.body.code).toBe('REFRESH_TOKEN_REVOKED');
    });

    it('rejects an expired refresh token', async () => {
      const { refreshToken, res: registered } = await registerUser();
      await t.dataSource
        .getRepository(RefreshToken)
        .update({ userId: registered.body.user.id }, { expiresAt: new Date(Date.now() - 1000) });

      const res = await refresh(refreshToken).expect(401);
      expect(res.body.code).toBe('REFRESH_TOKEN_EXPIRED');

      // Once expired, the token is permanently revoked.
      expect((await refresh(refreshToken).expect(401)).body.code).toBe('REFRESH_TOKEN_REVOKED');
    });

    it('ends the session when the account is no longer active', async () => {
      const { refreshToken, user } = await registerUser();
      await t.dataSource
        .getRepository(User)
        .update({ email: user.email }, { status: AccountStatus.Deactivated });
      const res = await refresh(refreshToken).expect(401);
      expect(res.body.code).toBe('REFRESH_TOKEN_REVOKED');
    });
  });

  describe('logout', () => {
    it('revokes the session and clears the cookie', async () => {
      const { refreshToken } = await registerUser();
      const rotated = getRefreshToken(await refresh(refreshToken).expect(200))!;

      const res = await t
        .http()
        .post(`${API}/auth/logout`)
        .set('Cookie', refreshCookie(rotated))
        .expect(204);
      expect(getRefreshSetCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
      expect(getRefreshSetCookie(res)).toMatch(/Path=\/api\/v1\/auth/);

      const after = await refresh(rotated).expect(401);
      expect(after.body.code).toBe('REFRESH_TOKEN_REVOKED');
    });

    it('is idempotent and works without a cookie or access token', async () => {
      await t.http().post(`${API}/auth/logout`).expect(204);
      await t.http().post(`${API}/auth/logout`).set('Cookie', refreshCookie('unknown')).expect(204);
    });

    it('only ends the current session, not other devices', async () => {
      const { user, refreshToken: deviceA } = await registerUser();
      const deviceB = getRefreshToken(
        await login({ email: user.email, password: user.password }).expect(200),
      )!;

      await t.http().post(`${API}/auth/logout`).set('Cookie', refreshCookie(deviceA)).expect(204);
      await refresh(deviceA).expect(401);
      await refresh(deviceB).expect(200);
    });

    it('logout-all ends every session for the user', async () => {
      const { user, refreshToken: deviceA, accessToken } = await registerUser();
      const deviceB = getRefreshToken(
        await login({ email: user.email, password: user.password }).expect(200),
      )!;

      await t
        .http()
        .post(`${API}/auth/logout-all`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);
      expect((await refresh(deviceA).expect(401)).body.code).toBe('REFRESH_TOKEN_REVOKED');
      expect((await refresh(deviceB).expect(401)).body.code).toBe('REFRESH_TOKEN_REVOKED');
    });

    it('logout-all requires an access token', async () => {
      const res = await t.http().post(`${API}/auth/logout-all`).expect(401);
      expect(res.body.code).toBe('AUTHENTICATION_REQUIRED');
    });
  });
});
