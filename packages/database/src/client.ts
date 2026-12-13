import { PrismaClient } from './generated/prisma/client.js';
import type { Prisma } from './generated/prisma/client.js';
import type { DatabaseConfig } from './config.js';

export async function openDatabase(config: DatabaseConfig): Promise<PrismaClient> {
  if (config.mode === 'turso') {
    const { PrismaLibSql } = await import('@prisma/adapter-libsql');
    return new PrismaClient({ adapter: new PrismaLibSql({ url: config.url, authToken: config.authToken }) });
  }

  const { PrismaBetterSqlite3 } = await import('@prisma/adapter-better-sqlite3');
  return new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: config.path, fileMustExist: true, timeout: 1500 }),
  });
}

export class DatabaseBusyError extends Error {}

export async function verifyDatabase(db: PrismaClient): Promise<void> {
  const guard = await db.writeGuard.findUnique({ where: { id: 1 } });
  if (!guard) throw new Error('Database write guard missing. Run the checked-in migrations.');
  const [settings] = await db.$queryRaw<{ foreign_keys: bigint }[]>`PRAGMA foreign_keys`;
  if (Number(settings?.foreign_keys) !== 1) throw new Error('Database foreign keys are disabled.');
}

export async function writeTransaction<T>(db: PrismaClient, operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  try {
    return await db.$transaction(async (tx) => {
      // Obtain the database write lock before reading mutable state. An in-process lock
      // cannot serialize writes made by separate API processes.
      const touched = await tx.$executeRaw`UPDATE write_guard SET revision = revision + 1 WHERE id = 1`;
      if (touched !== 1) throw new Error('Database write guard missing. Run the checked-in migrations.');
      return operation(tx);
    }, { maxWait: 3_000, timeout: 20_000 });
  } catch (error) {
    if (error instanceof Error && 'code' in error && ['P1008', 'P2024', 'P2028', 'P2034'].includes(String(error.code))) {
      throw new DatabaseBusyError('Database temporarily busy.', { cause: error });
    }
    throw error;
  }
}
