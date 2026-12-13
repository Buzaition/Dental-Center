import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthService } from '@dental/domain';
import { createAuthPersistence, openDatabase } from '@dental/database';
import { sessionSchema } from '@dental/shared';
import { createApp, SESSION_COOKIE } from '../../apps/api/dist/app.js';
import { createFixture } from '../fixtures/database.js';

const origin = 'https://demo.example.test';
let now = Date.now();
const clock = { now: () => now };
let fixture: Awaited<ReturnType<typeof createFixture>>;
let secondary: Awaited<ReturnType<typeof openDatabase>>;
let app: Awaited<ReturnType<typeof createApp>>;
let otherApp: typeof app;

async function newApp(db: typeof secondary) {
  const { reader, mutations } = createAuthPersistence(db);
  const instance = await createApp({ auth: new AuthService(reader, mutations, clock), origin, secureCookie: true });
  instance.get('/api/test/admin', { config: { access: 'admin' } }, () => ({ allowed: true }));
  instance.get('/api/test/staff', () => ({ allowed: true }));
  return instance;
}

beforeAll(async () => {
  fixture = await createFixture(clock);
  secondary = await openDatabase(fixture.config);
  app = await newApp(fixture.db);
  otherApp = await newApp(secondary);
}, 60_000);

afterAll(async () => {
  await otherApp?.close();
  await app?.close();
  await secondary?.$disconnect();
  await fixture?.close();
});

function signIn(username: string, password: string, prior?: string, server = app) {
  return server.inject({
    method: 'POST', url: '/api/auth/login', headers: prior ? { origin, cookie: prior } : { origin },
    payload: { username, password },
  });
}

function cookieFrom(response: Awaited<ReturnType<typeof signIn>>) {
  const token = response.cookies.find(({ name }) => name === SESSION_COOKIE)?.value;
  if (!token) throw new Error('Expected a session cookie.');
  return { token, header: `${SESSION_COOKIE}=${token}` };
}

describe('staff authentication against SQLite', () => {
  it('keeps health public and applies staff access by default', async () => {
    const health = await app.inject('/api/health');
    expect(health.json()).toEqual({ status: 'ok' });
    expect(health.headers['cache-control']).toBe('no-store');
    expect((await app.inject('/api/auth/me')).statusCode).toBe(401);
    expect((await app.inject('/api/test/staff')).statusCode).toBe(401);
    expect((await app.inject('/api/test/admin')).statusCode).toBe(401);
  });

  it('rejects invalid origins, unknown input fields and indistinguishably invalid credentials', async () => {
    const invalidOrigin = await app.inject({
      method: 'POST', url: '/api/auth/login', headers: { origin: 'https://external.example.test' },
      payload: { username: 'admin', password: fixture.passwords.admin },
    });
    expect(invalidOrigin.statusCode).toBe(403);
    expect(invalidOrigin.json()).toMatchObject({ code: 'INVALID_ORIGIN' });
    expect(invalidOrigin.headers['access-control-allow-origin']).toBeUndefined();
    const preflight = await app.inject({
      method: 'OPTIONS', url: '/api/auth/login', headers: {
        origin: 'https://external.example.test', 'access-control-request-method': 'POST',
      },
    });
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
    expect(preflight.headers['access-control-allow-credentials']).toBeUndefined();
    const malformed = await app.inject({
      method: 'POST', url: '/api/auth/login', headers: { origin },
      payload: { username: 'reception', password: fixture.passwords.reception, role: 'ADMIN' },
    });
    expect(malformed.statusCode).toBe(400);
    for (const username of ['admin', 'no-such-user']) {
      const response = await signIn(username, 'incorrect');
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ code: 'INVALID_CREDENTIALS' });
      expect(response.headers['set-cookie']).toBeUndefined();
    }
  });

  it('enforces both roles and the session cookie boundary across separate connections', async () => {
    const admin = await signIn('admin', fixture.passwords.admin);
    const reception = await signIn('reception', fixture.passwords.reception);
    expect(admin.statusCode).toBe(200);
    expect(reception.statusCode).toBe(200);
    expect(String(admin.headers['set-cookie'])).toMatch(/Path=\/api.*HttpOnly.*Secure.*SameSite=Strict/);
    const adminCookie = cookieFrom(admin);
    const receptionCookie = cookieFrom(reception);
    const me = await otherApp.inject({ url: '/api/auth/me', headers: { cookie: receptionCookie.header } });
    expect(sessionSchema.parse(me.json()).user.role).toBe('RECEPTIONIST');
    expect(Object.keys(me.json().user).sort()).toEqual(['id', 'name', 'role', 'username']);
    expect((await app.inject({ url: '/api/test/admin', headers: { cookie: adminCookie.header } })).statusCode).toBe(200);
    expect((await app.inject({ url: '/api/test/admin', headers: { cookie: receptionCookie.header } })).statusCode).toBe(403);
    const stored = await fixture.db.session.findMany();
    expect(stored.length).toBeGreaterThanOrEqual(2);
    expect(stored.every(({ tokenHash }) => tokenHash !== adminCookie.token && tokenHash !== receptionCookie.token)).toBe(true);
  });

  it('requires CSRF protection on authenticated writes, rotates tokens and revokes logout', async () => {
    const first = await signIn('reception', fixture.passwords.reception);
    const oldCookie = cookieFrom(first);
    const next = await signIn('reception', fixture.passwords.reception, oldCookie.header);
    const newCookie = cookieFrom(next);
    const session = sessionSchema.parse(next.json());
    expect(newCookie.token).not.toBe(oldCookie.token);
    expect((await app.inject({ url: '/api/auth/me', headers: { cookie: oldCookie.header } })).statusCode).toBe(401);

    const unsafe = (source: string, csrf?: string) => app.inject({
      method: 'POST', url: '/api/auth/logout',
      headers: { origin: source, cookie: newCookie.header, ...(csrf ? { 'x-csrf-token': csrf } : {}) },
    });
    expect((await unsafe(origin)).json()).toMatchObject({ code: 'INVALID_CSRF' });
    expect((await unsafe(origin, 'x'.repeat(43))).json()).toMatchObject({ code: 'INVALID_CSRF' });
    expect((await unsafe('https://external.example.test', session.csrfToken)).json()).toMatchObject({ code: 'INVALID_ORIGIN' });

    const logout = await unsafe(origin, session.csrfToken);
    expect(logout.statusCode).toBe(204);
    expect(logout.cookies[0]?.value).toBe('');
    expect((await otherApp.inject({ url: '/api/auth/me', headers: { cookie: newCookie.header } })).statusCode).toBe(401);
    const audits = await fixture.db.auditLog.findMany({ where: { actorId: session.user.id } });
    expect(audits.map(({ action }) => action)).toEqual(expect.arrayContaining(['SESSION_LOGIN', 'SESSION_ROTATED', 'SESSION_LOGOUT']));
    expect(JSON.stringify(audits.map(({ safeChanges }) => safeChanges))).not.toContain(newCookie.token);
  });

  it('reads enabled state and roles from the database and enforces expiration', async () => {
    const response = await signIn('reception2', fixture.passwords.reception2);
    const { header: cookie } = cookieFrom(response);
    const where = { username: 'reception2' };
    await fixture.db.user.update({ where, data: { active: false, version: { increment: 1 } } });
    expect((await app.inject({ url: '/api/auth/me', headers: { cookie } })).statusCode).toBe(401);
    expect((await signIn('reception2', fixture.passwords.reception2)).statusCode).toBe(401);
    await fixture.db.user.update({ where, data: { active: true, role: 'ADMIN', version: { increment: 1 } } });
    expect((await otherApp.inject({ url: '/api/test/admin', headers: { cookie } })).statusCode).toBe(200);
    now += 8 * 60 * 60_000;
    expect((await app.inject({ url: '/api/auth/me', headers: { cookie } })).statusCode).toBe(401);
  });

  it('applies persistent throttling across API instances and expires the limit', async () => {
    for (let i = 0; i < 8; i++) {
      expect((await signIn('fictional', 'incorrect', undefined, i % 2 ? app : otherApp)).statusCode).toBe(401);
    }
    const denied = await signIn('fictional', 'incorrect', undefined, otherApp);
    expect(denied.statusCode).toBe(429);
    expect(denied.headers['retry-after']).toBe('900');
    now += 15 * 60_000;
    expect((await signIn('fictional', 'incorrect')).statusCode).toBe(401);
  });

  it('rolls back a session when its audit write fails', async () => {
    const count = await fixture.db.session.count();
    await fixture.db.$executeRaw`CREATE TRIGGER fail_session_audit BEFORE INSERT ON audit_logs
      WHEN NEW.action = 'SESSION_LOGIN'
      BEGIN SELECT RAISE(ABORT, 'test rollback'); END`;
    try {
      const response = await signIn('admin', fixture.passwords.admin);
      expect(response.statusCode).toBe(500);
      expect(response.body).not.toContain('test rollback');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(await fixture.db.session.count()).toBe(count);
    } finally {
      await fixture.db.$executeRaw`DROP TRIGGER fail_session_audit`;
    }
  });
});
