import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Clock } from './auth.js';

const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const KEY_BYTES = 64;
const SALT_BYTES = 16;
const encodedSalt = /^[A-Za-z0-9_-]{22}$/;
const encodedKey = /^[A-Za-z0-9_-]{86}$/;
export const opaqueToken = /^[A-Za-z0-9_-]{43}$/;
export const systemClock: Clock = { now: () => Date.now() };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, scryptOptions, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await derive(password, salt);
  return `scrypt:v1:${salt.toString('base64url')}:${hash.toString('base64url')}`;
}

export async function matchesPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [algorithm, version, salt, key] = stored?.split(':') ?? [];
  const valid = algorithm === 'scrypt' && version === 'v1' &&
    salt !== undefined && key !== undefined && encodedSalt.test(salt) && encodedKey.test(key);
  const result = await derive(password, valid ? Buffer.from(salt, 'base64url') : Buffer.alloc(SALT_BYTES));
  const expected = valid ? Buffer.from(key, 'base64url') : Buffer.alloc(KEY_BYTES);
  return timingSafeEqual(result, expected) && valid;
}

export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export function digest(purpose: string, value: string): string {
  return createHash('sha256').update(purpose).update('\0').update(value).digest('base64url');
}
