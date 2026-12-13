import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import SQLite from 'better-sqlite3';

const migrationDirectory = fileURLToPath(new URL('../prisma/migrations/', import.meta.url));

export function migrateLocal(path: string, directory = migrationDirectory): string[] {
  mkdirSync(dirname(path), { recursive: true });
  const migrations = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((id) => {
      const sql = readFileSync(join(directory, id, 'migration.sql'), 'utf8').replaceAll('\r\n', '\n');
      return { id, sql, checksum: createHash('sha256').update(sql).digest('hex') };
    });
  if (!migrations.length) throw new Error('No database migrations found.');

  const db = new SQLite(path, { timeout: 5000 });
  try {
    db.pragma('foreign_keys = ON');
    return db.transaction(() => {
      const prismaLedger = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = '_prisma_migrations'").get();
      if (prismaLedger) throw new Error('This database has a Prisma Migrate history. Use its existing migration runner.');

      db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          id TEXT PRIMARY KEY NOT NULL,
          checksum TEXT NOT NULL,
          appliedAt INTEGER NOT NULL
        )
      `);
      const applied = db.prepare<[], { id: string; checksum: string }>(
        'SELECT id, checksum FROM schema_migrations ORDER BY id',
      ).all();
      if (applied.some(({ id, checksum }, index) =>
        migrations[index]?.id !== id || migrations[index]?.checksum !== checksum)) {
        throw new Error('Database migration history does not match the checked-in migrations.');
      }

      const ran = [];
      for (const migration of migrations.slice(applied.length)) {
        db.exec(migration.sql);
        db.prepare('INSERT INTO schema_migrations (id, checksum, appliedAt) VALUES (?, ?, ?)')
          .run(migration.id, migration.checksum, Date.now());
        ran.push(migration.id);
      }
      if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Migration violated database foreign keys.');
      return ran;
    }).immediate();
  } finally {
    db.close();
  }
}
