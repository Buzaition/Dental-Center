import type { AuthReader, AuthUnitOfWork, AuthWriter } from '@dental/domain';
import type { Prisma, PrismaClient } from './generated/prisma/client.js';
import { writeTransaction } from './client.js';

const staffFields = { id: true, username: true, name: true, role: true } as const;

function authReader(db: Prisma.TransactionClient): AuthReader {
  return {
    credential: (username) => db.user.findUnique({
      where: { username },
      select: { ...staffFields, active: true, passwordHash: true, version: true },
    }),
    async activeSession(tokenHash, now) {
      const session = await db.session.findUnique({
        where: { tokenHash },
        select: { id: true, expiresAt: true, revokedAt: true, user: { select: { ...staffFields, active: true } } },
      });
      if (!session?.user.active || session.revokedAt !== null || session.expiresAt <= BigInt(now)) return null;
      const { id, username, name, role } = session.user;
      return { id: session.id, expiresAt: Number(session.expiresAt), user: { id, username, name, role } };
    },
  };
}

function authWriter(tx: Prisma.TransactionClient): AuthWriter {
  return {
    ...authReader(tx),
    async consumeLoginAttempt(limits, now, windowMs) {
      await tx.loginThrottle.deleteMany({ where: { expiresAt: { lte: BigInt(now) } } });
      const existing = await tx.loginThrottle.findMany({ where: { key: { in: limits.map(({ key }) => key) } } });
      const counts = new Map(existing.map(({ key, attempts }) => [key, attempts]));
      if (limits.some(({ key, max }) => (counts.get(key) ?? 0) >= max)) return false;

      for (const { key } of limits) {
        await tx.loginThrottle.upsert({
          where: { key },
          create: { key, attempts: 1, expiresAt: BigInt(now + windowMs) },
          update: { attempts: { increment: 1 } },
        });
      }
      return true;
    },
    async createSession(userId, tokenHash, now, expiresAt) {
      const session = await tx.session.create({
        data: { userId, tokenHash, createdAt: BigInt(now), expiresAt: BigInt(expiresAt) },
        select: { id: true },
      });
      return session.id;
    },
    async revokeSession(tokenHash, now) {
      const [revoked] = await tx.session.updateManyAndReturn({
        where: { tokenHash, revokedAt: null, expiresAt: { gt: BigInt(now) } },
        data: { revokedAt: BigInt(now) },
        select: { id: true },
      });
      return revoked?.id ?? null;
    },
    async audit(event) {
      await tx.auditLog.create({
        data: {
          actorId: event.actorId,
          entityType: 'Session',
          entityId: event.sessionId,
          action: event.action,
          createdAt: BigInt(event.timestamp),
          requestId: event.requestId,
        },
      });
    },
  };
}

export function createAuthPersistence(db: PrismaClient): { reader: AuthReader; mutations: AuthUnitOfWork } {
  return {
    reader: authReader(db),
    mutations: { write: (operation) => writeTransaction(db, (tx) => operation(authWriter(tx))) },
  };
}
