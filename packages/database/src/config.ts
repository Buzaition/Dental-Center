import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type DatabaseConfig =
  | { mode: 'sqlite'; path: string }
  | { mode: 'turso'; url: string; authToken: string };
type Environment = Record<string, string | undefined>;

export function getDatabaseConfig(env: Environment = process.env, baseDir = process.cwd()): DatabaseConfig {
  const appEnv = env.APP_ENV ?? 'local';
  const hosted = env.VERCEL !== undefined || env.VERCEL_ENV !== undefined || appEnv === 'demo';
  const mode = env.DATABASE_MODE ?? (hosted ? 'turso' : 'sqlite');

  if (appEnv !== 'local' && appEnv !== 'test' && appEnv !== 'demo') {
    throw new Error('APP_ENV must be local, test or demo.');
  }
  if (hosted && mode !== 'turso') {
    throw new Error('Hosted runs require DATABASE_MODE=turso.');
  }
  if (mode === 'turso') {
    const url = URL.parse(env.TURSO_DATABASE_URL ?? '');
    const authToken = env.TURSO_AUTH_TOKEN?.trim();
    if (!url || url.protocol !== 'libsql:' || !url.hostname || url.username || url.password || !authToken) {
      throw new Error('Turso requires a valid TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.');
    }
    return { mode, url: url.href, authToken };
  }
  if (mode !== 'sqlite') throw new Error('DATABASE_MODE must be sqlite or turso.');

  const url = env.DATABASE_URL ?? 'file:./data/dental-center.db';
  if (!url.startsWith('file:') || !url.slice(5).trim() || url.includes(':memory:') || /[?#]/.test(url)) {
    throw new Error('Local DATABASE_URL must name a persistent SQLite file.');
  }
  return { mode, path: url.startsWith('file://') ? fileURLToPath(url) : resolve(baseDir, url.slice(5)) };
}

export function getLocalDatabaseConfig(env: Environment = process.env) {
  const config = getDatabaseConfig(env);
  if (config.mode !== 'sqlite') throw new Error('This command is for local SQLite only.');
  return config;
}
