import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import SQLite from 'better-sqlite3';
import { expect, it } from 'vitest';
import { migrateLocal } from '../../packages/database/dist/migrate.js';

function migration(directory: string, name: string, sql: string) {
  const folder = join(directory, name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'migration.sql'), sql);
}

it('applies migrations in order, checks normalized content and rolls back the schema and ledger together', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'dental-migrations-'));
  const path = join(folder.path, 'review.sqlite');
  const first = 'CREATE TABLE sample (id INTEGER PRIMARY KEY);\n';
  const second = 'INSERT INTO sample (id) VALUES (1);\n';
  migration(folder.path, '002_populate', second.replaceAll('\n', '\r\n'));
  migration(folder.path, '001_create', first);
  expect(migrateLocal(path, folder.path)).toEqual(['001_create', '002_populate']);
  migration(folder.path, '002_populate', second);
  expect(migrateLocal(path, folder.path)).toEqual([]);

  const db = new SQLite(path);
  try {
    expect(db.prepare('SELECT id, checksum FROM schema_migrations ORDER BY id').all()).toEqual([
      { id: '001_create', checksum: createHash('sha256').update(first).digest('hex') },
      { id: '002_populate', checksum: createHash('sha256').update(second).digest('hex') },
    ]);

    migration(folder.path, '003_table', 'CREATE TABLE rolled_back (id INTEGER PRIMARY KEY);');
    migration(folder.path, '004_error', 'INSERT INTO nonexistent_table VALUES (1);');
    expect(() => migrateLocal(path, folder.path)).toThrow('no such table');
    expect(db.prepare("SELECT name FROM sqlite_schema WHERE name = 'rolled_back'").get()).toBeUndefined();
    expect(db.prepare('SELECT id FROM schema_migrations ORDER BY id').all()).toEqual([
      { id: '001_create' }, { id: '002_populate' },
    ]);

    migration(folder.path, '001_create', first + '-- modified history\n');
    expect(() => migrateLocal(path, folder.path)).toThrow('migration history does not match');
  } finally {
    db.close();
  }
});

it('refuses to apply SQL to a database whose history is owned by Prisma Migrate', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'dental-prisma-owner-'));
  const path = join(folder.path, 'review.sqlite');
  const db = new SQLite(path);
  try {
    db.exec('CREATE TABLE _prisma_migrations (id TEXT PRIMARY KEY)');
    expect(() => migrateLocal(path)).toThrow('This database has a Prisma Migrate history');
    expect(db.prepare("SELECT name FROM sqlite_schema WHERE name = 'schema_migrations'").get()).toBeUndefined();
  } finally {
    db.close();
  }
});
