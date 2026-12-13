import { fork } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { openDatabase, writeTransaction } from '@dental/database';
import { migrateLocal } from '../../packages/database/dist/migrate.js';
import { seedLocalDemo } from '../../packages/database/dist/seed.js';
import { createFixture } from '../fixtures/database.js';

const time = Date.parse('2026-10-26T14:00:00Z');
let fixture: Awaited<ReturnType<typeof createFixture>>;

beforeAll(async () => {
  fixture = await createFixture({ now: () => time });
}, 60_000);

afterAll(async () => fixture?.close());

function workerMessage(worker: ChildProcess): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const stop = (status: number) => reject(new Error(`Writer exited with ${status} before sending its result.`));
    worker.once('exit', stop);
    worker.once('message', (message) => {
      worker.off('exit', stop);
      resolve(message);
    });
    worker.once('error', reject);
  });
}

describe('SQLite migration and constraints', () => {
  it('seeds complete, coherent fictional fixtures relative to the injected date', async () => {
    const { db } = fixture;
    const [rooms, doctors, shifts, services, patients, cases, appointments, pending] = await Promise.all([
      db.clinic.findMany({ orderBy: { roomNumber: 'asc' }, include: { specialty: true, roomState: true } }),
      db.doctor.count(), db.workSchedule.count(), db.service.count(), db.patient.findMany(), db.treatmentCase.count(),
      db.appointment.findMany(), db.bookingRequest.count({ where: { status: 'PENDING' } }),
    ]);
    expect(rooms.map(({ roomNumber, specialty }) => [roomNumber, specialty.code])).toEqual([
      [1, 'GENERAL'], [2, 'ORTHODONTICS'], [3, 'SURGERY'], [4, 'RADIOLOGY'], [5, 'ENDODONTICS'], [6, 'PROSTHODONTICS'],
    ]);
    expect(rooms.every(({ roomState }) => roomState?.status === 'AVAILABLE')).toBe(true);
    expect([doctors, shifts, services, patients.length, cases, appointments.length, pending]).toEqual([12, 72, 24, 120, 40, 180, 15]);
    expect(patients.every(({ phoneNormalized }) => phoneNormalized.startsWith('DEMO-'))).toBe(true);
    expect(patients.filter(({ phoneNormalized }) => phoneNormalized === 'DEMO-001')).toHaveLength(2);
    expect(appointments.filter(({ status }) => status === 'COMPLETED').every(({ endAt }) => endAt < BigInt(time))).toBe(true);
    expect(appointments.some(({ status, startAt }) => status === 'CONFIRMED' && startAt > BigInt(time))).toBe(true);
    expect(await db.$queryRaw`PRAGMA foreign_key_check`).toEqual([]);
  });

  it('preserves data on repeat setup, checks migration hashes and rolls back mutations', async () => {
    const { db, config } = fixture;
    const setting = { key: 'verification-setting', value: 42, createdAt: 1n, updatedAt: 1n };
    await expect(writeTransaction(db, async (tx) => {
      await tx.setting.create({ data: setting });
      throw new Error('verification rollback');
    })).rejects.toThrow('verification rollback');
    expect(await db.setting.findUnique({ where: { key: setting.key } })).toBeNull();

    await db.setting.create({ data: setting });
    expect(await seedLocalDemo(db, () => { throw new Error('Existing seed should not re-read passwords.'); })).toBe('already-seeded');
    expect(migrateLocal(config.path)).toEqual([]);
    const second = await openDatabase(config);
    try {
      expect((await second.setting.findUniqueOrThrow({ where: { key: setting.key } })).value).toBe(42);
    } finally {
      await second.$disconnect();
    }
    const [ledger] = await db.$queryRaw<{ checksum: string }[]>`SELECT checksum FROM schema_migrations`;
    if (!ledger) throw new Error('Migration ledger is empty.');
    await db.$executeRaw`UPDATE schema_migrations SET checksum = 'tampered'`;
    try {
      expect(() => migrateLocal(config.path)).toThrow('migration history');
    } finally {
      await db.$executeRaw`UPDATE schema_migrations SET checksum = ${ledger.checksum}`;
    }
  });

  it('rejects invalid roles, orphan references, wrong-specialty assignments and negative durations', async () => {
    const { db } = fixture;
    const room = await db.clinic.findFirstOrThrow();
    const wrong = await db.doctor.findFirstOrThrow({ where: { specialtyId: { not: room.specialtyId } } });
    const booking = await db.appointment.findFirstOrThrow({ where: { clinicId: room.id } });
    await expect(db.$executeRaw`UPDATE users SET role = 'INVALID'`).rejects.toThrow(/CHECK/i);
    await expect(db.$executeRaw`INSERT INTO sessions (id, userId, tokenHash, createdAt, expiresAt)
      VALUES ('orphan', 'missing-user', 'test-orphan', 1, 2)`).rejects.toThrow(/foreign key/i);
    await expect(db.$executeRaw`UPDATE appointments SET doctorId = ${wrong.id} WHERE id = ${booking.id}`)
      .rejects.toThrow('Appointment links are incompatible');
    await expect(db.$executeRaw`UPDATE services SET durationMin = -3`).rejects.toThrow(/CHECK/i);
  });

  it('blocks raw overlaps on insert and update while accepting the half-open room boundary', async () => {
    const { db } = fixture;
    const slot = await db.appointment.findFirstOrThrow({ where: { status: 'CONFIRMED' }, orderBy: { startAt: 'desc' } });
    const insert = (startAt: bigint, endAt: bigint) => db.$executeRaw`
      INSERT INTO appointments (
        id, bookingNumber, patientId, stageId, visitId, doctorId, clinicId, serviceId, source,
        startAt, endAt, durationMin, roomBufferMin, status, confirmation, createdAt, updatedAt
      )
      SELECT 'raw-boundary', 'raw-boundary', patientId, stageId, visitId, doctorId, clinicId, serviceId, source,
        ${startAt}, ${endAt}, durationMin, roomBufferMin, status, confirmation, createdAt, updatedAt
      FROM appointments WHERE id = ${slot.id}`;
    await expect(insert(slot.startAt, slot.endAt)).rejects.toThrow('Appointment reservation overlaps');
    const boundary = slot.endAt + BigInt(slot.roomBufferMin * 60_000);
    const end = boundary + BigInt(slot.durationMin * 60_000);
    await expect(insert(boundary, end)).resolves.toBe(1);
    try {
      await expect(db.$executeRaw`UPDATE appointments SET startAt = ${boundary - 1n}, endAt = ${end - 1n}
        WHERE id = 'raw-boundary'`).rejects.toThrow('Appointment reservation overlaps');
      expect((await db.appointment.findUniqueOrThrow({ where: { id: 'raw-boundary' } })).startAt).toBe(boundary);
    } finally {
      await db.appointment.delete({ where: { id: 'raw-boundary' } });
    }
  });

  it('commits one competing reservation across two processes and rolls back the losing audit', async () => {
    const { db, config } = fixture;
    const slot = await db.appointment.findFirstOrThrow({ where: { status: 'CONFIRMED' } });
    const workerPath = fileURLToPath(new URL('../fixtures/booking-writer.mjs', import.meta.url));
    const numbers = ['race-probe-a', 'race-probe-b'];
    const workers = numbers.map((number) => fork(workerPath, [config.path, slot.id, number], {
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    }));
    const exits = workers.map((worker) => once(worker, 'exit'));
    try {
      expect(await Promise.all(workers.map(workerMessage))).toEqual(['ready', 'ready']);
      const results = Promise.all(workers.map(workerMessage));
      for (const worker of workers) worker.send('reserve');
      expect((await results).sort()).toEqual(['committed', 'conflict']);
      const [winner] = await db.appointment.findMany({ where: { bookingNumber: { in: numbers } } });
      const audits = await db.auditLog.findMany({ where: { requestId: { in: numbers } } });
      expect(await db.appointment.count({ where: { bookingNumber: { in: numbers } } })).toBe(1);
      expect(audits.map(({ requestId }) => requestId)).toEqual([winner?.bookingNumber]);
    } finally {
      for (const worker of workers) if (worker.connected) worker.kill();
      await Promise.all(exits);
    }
  }, 20_000);
});
