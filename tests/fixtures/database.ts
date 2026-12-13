import { randomBytes } from 'node:crypto';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, verifyDatabase } from '../../packages/database/dist/index.js';
import { migrateLocal } from '../../packages/database/dist/migrate.js';
import { seedLocalDemo } from '../../packages/database/dist/seed.js';
import type { Clock } from '@dental/domain';

export async function createFixture(clock: Clock) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'dental-phase-one-'));
  const path = join(folder.path, 'test.sqlite');
  const config = { mode: 'sqlite', path } as const;
  const password = () => randomBytes(24).toString('base64url');
  const passwords = { admin: password(), reception: password(), reception2: password() };
  let database: Awaited<ReturnType<typeof openDatabase>> | undefined;
  try {
    migrateLocal(path);
    database = await openDatabase(config);
    await verifyDatabase(database);
    await seedLocalDemo(database, () => passwords, clock);
    const db = database;
    return {
      db, config, passwords,
      async close() {
        await db.$disconnect();
        folder.remove();
      },
    };
  } catch (error) {
    await database?.$disconnect();
    folder.remove();
    throw error;
  }
}
