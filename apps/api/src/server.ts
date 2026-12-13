import { AuthService, systemClock } from '@dental/domain';
import { createAuthPersistence, getDatabaseConfig, openDatabase, verifyDatabase } from '@dental/database';
import { createApp } from './app.js';
import { readHttpConfig } from './config.js';

async function main() {
  const settings = readHttpConfig();
  const db = await openDatabase(getDatabaseConfig());
  try {
    await verifyDatabase(db);
    const { reader, mutations } = createAuthPersistence(db);
    const auth = new AuthService(reader, mutations, systemClock);
    const app = await createApp({ auth, ...settings, logger: true });
    app.addHook('onClose', () => db.$disconnect());

    await app.listen({ host: '127.0.0.1', port: settings.port });
    process.once('SIGINT', () => void app.close());
    process.once('SIGTERM', () => void app.close());
  } catch (error) {
    await db.$disconnect();
    throw error;
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error && !error.name.startsWith('Prisma')
    ? error.message
    : 'Database connection failed. Check the provider configuration and migrations.';
  console.error(message);
  process.exitCode = 1;
});
