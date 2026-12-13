import { describe, expect, it } from 'vitest';
import { canAccess } from '@dental/domain';
import { getDatabaseConfig } from '@dental/database';
import { loginSchema } from '@dental/shared';
import { readHttpConfig } from '../../apps/api/dist/config.js';

describe('Phase 1 boundaries', () => {
  it('follows the staff role policy and does not authorize anonymous callers', () => {
    expect(canAccess('public')).toBe(true);
    expect(canAccess('staff')).toBe(false);
    expect(canAccess('admin')).toBe(false);
    expect(canAccess('staff', 'ADMIN')).toBe(true);
    expect(canAccess('staff', 'RECEPTIONIST')).toBe(true);
    expect(canAccess('admin', 'ADMIN')).toBe(true);
    expect(canAccess('admin', 'RECEPTIONIST')).toBe(false);
  });

  it('normalizes usernames without changing the supplied password or accepting a role', () => {
    expect(loginSchema.parse({ username: ' ADMIN ', password: ' test ' })).toEqual({
      username: 'admin', password: ' test ',
    });
    expect(loginSchema.safeParse({ username: 'admin', password: 'x', role: 'ADMIN' }).success).toBe(false);
    expect(loginSchema.safeParse({ username: 'admin', password: 'x'.repeat(257) }).success).toBe(false);
  });

  it('selects a persistent local file and blocks any hosted SQLite fallback', () => {
    expect(getDatabaseConfig({}).mode).toBe('sqlite');
    expect(() => getDatabaseConfig({ DATABASE_URL: 'file::memory:' })).toThrow('persistent');
    expect(() => getDatabaseConfig({ APP_ENV: 'demo' })).toThrow('TURSO_DATABASE_URL');
    expect(() => getDatabaseConfig({ VERCEL: '1', DATABASE_MODE: 'sqlite' })).toThrow('turso');
    expect(getDatabaseConfig({
      APP_ENV: 'demo', TURSO_DATABASE_URL: 'libsql://fixture.example.test', TURSO_AUTH_TOKEN: 'fixture-token',
    })).toMatchObject({ mode: 'turso' });
    expect(() => readHttpConfig({ APP_ENV: 'demo', APP_ORIGIN: 'http://demo.example.test' })).toThrow('HTTPS');
    expect(readHttpConfig({ APP_ENV: 'demo', APP_ORIGIN: 'https://demo.example.test' }).secureCookie).toBe(true);
    expect(readHttpConfig({})).toEqual({ origin: 'http://localhost:5173', secureCookie: false, port: 3001 });
  });
});
