import { setTimeout } from 'node:timers/promises';
import { openDatabase, writeTransaction } from '../../packages/database/dist/index.js';

const [path, appointmentId, bookingNumber] = process.argv.slice(2);
const db = await openDatabase({ mode: 'sqlite', path });
try {
  const original = await db.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
  process.send('ready');

  await new Promise((resolve) => process.once('message', resolve));
  const offset = 2n * 60n * 60_000n;
  await writeTransaction(db, async (tx) => {
    await tx.auditLog.create({
      data: {
        entityType: 'TestReservation', entityId: bookingNumber, action: 'DB_CONTENTION_PROBE',
        createdAt: original.updatedAt, requestId: bookingNumber,
      },
    });

    // Hold the first writer's database lock while the other process attempts to write.
    await setTimeout(150);
    await tx.$executeRaw`
      INSERT INTO appointments (
        id, bookingNumber, patientId, stageId, visitId, doctorId, clinicId, serviceId, source,
        startAt, endAt, durationMin, roomBufferMin, status, confirmation, createdAt, updatedAt
      )
      SELECT ${bookingNumber}, ${bookingNumber}, patientId, stageId, visitId, doctorId, clinicId, serviceId, source,
        ${original.startAt + offset}, ${original.endAt + offset}, durationMin, roomBufferMin,
        status, confirmation, createdAt, updatedAt
      FROM appointments WHERE id = ${appointmentId}`;
  });
  process.send('committed');
} catch (error) {
  const message = error instanceof Error ? error.message : '';
  process.send(message.includes('Appointment reservation overlaps') ? 'conflict' : `unexpected: ${message}`);
} finally {
  await db.$disconnect();
  process.disconnect();
}
