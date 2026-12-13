import { getLocalDatabaseConfig } from './config.js';
import { openDatabase } from './client.js';
import { migrateLocal } from './migrate.js';
import { readDemoPasswords, seedLocalDemo } from './seed.js';

async function main() {
  const command = process.argv[2];
  if (command !== 'setup' && command !== 'migrate' && command !== 'seed') {
    throw new Error('Use setup, migrate or seed.');
  }

  const config = getLocalDatabaseConfig();
  if (command !== 'migrate' && process.env.DEMO_MODE !== 'true') {
    throw new Error('Set DEMO_MODE=true to initialize a synthetic demo database.');
  }
  if (command !== 'seed') {
    const migrations = migrateLocal(config.path);
    console.log(migrations.length ? `Applied migrations: ${migrations.join(', ')}` : 'Database migrations are current.');
  }
  if (command === 'migrate') return;

  const db = await openDatabase(config);
  try {
    const status = await seedLocalDemo(db, () => readDemoPasswords(process.env));
    console.log(status === 'seeded' ? 'Fictional demo data seeded.' : 'Demo data already exists. Preserved existing records.');
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Local database command failed.');
  process.exitCode = 1;
});
