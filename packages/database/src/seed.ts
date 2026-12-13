import { randomUUID } from 'node:crypto';
import { Temporal } from '@js-temporal/polyfill';
import { hashPassword, systemClock } from '@dental/domain';
import type { Clock } from '@dental/domain';
import type { PrismaClient, Prisma } from './generated/prisma/client.js';
import type { VisitType } from './generated/prisma/enums.js';
import { writeTransaction } from './client.js';

const TIMEZONE = 'Africa/Cairo';
const SEED_MARKER = 'system.demoSeedVersion';
const CENTER_OPEN = 9 * 60;
const SHIFT_CHANGE = 15 * 60;
const CENTER_CLOSE = 21 * 60;
const clinicDefaults = [
  ['GENERAL', 'كشف عام', 'General Dentistry', [
    ['كشف عام', 'CHECKUP', 20, 10], ['استشارة عامة', 'CONSULTATION', 15, 10],
    ['متابعة عامة', 'FOLLOW_UP', 20, 10], ['تنظيف الأسنان', 'SPECIALIZED_PROCEDURE', 30, 10],
  ]],
  ['ORTHODONTICS', 'تقويم', 'Orthodontics', [
    ['كشف تقويم', 'CHECKUP', 20, 10], ['استشارة تقويم', 'CONSULTATION', 15, 10],
    ['متابعة تقويم', 'FOLLOW_UP', 30, 10], ['تركيب تقويم', 'SPECIALIZED_PROCEDURE', 60, 15],
  ]],
  ['SURGERY', 'جراحة الفم والأسنان', 'Oral Surgery', [
    ['كشف جراحة', 'CHECKUP', 20, 10], ['استشارة جراحة', 'CONSULTATION', 15, 10],
    ['متابعة جراحة', 'FOLLOW_UP', 20, 10], ['جلسة جراحة', 'SPECIALIZED_PROCEDURE', 60, 20],
  ]],
  ['RADIOLOGY', 'أشعة', 'Dental Radiology', [
    ['كشف أشعة', 'CHECKUP', 15, 5], ['استشارة أشعة', 'CONSULTATION', 15, 5],
    ['متابعة أشعة', 'FOLLOW_UP', 15, 5], ['تصوير الأسنان', 'SPECIALIZED_PROCEDURE', 15, 5],
  ]],
  ['ENDODONTICS', 'علاج العصب', 'Endodontics', [
    ['كشف علاج العصب', 'CHECKUP', 20, 10], ['استشارة علاج العصب', 'CONSULTATION', 15, 10],
    ['متابعة علاج العصب', 'FOLLOW_UP', 30, 10], ['جلسة علاج العصب', 'SPECIALIZED_PROCEDURE', 60, 15],
  ]],
  ['PROSTHODONTICS', 'تركيبات', 'Prosthodontics', [
    ['كشف تركيبات', 'CHECKUP', 20, 10], ['استشارة تركيبات', 'CONSULTATION', 15, 10],
    ['متابعة تركيبات', 'FOLLOW_UP', 30, 10], ['جلسة تركيبات', 'SPECIALIZED_PROCEDURE', 45, 15],
  ]],
] as const satisfies readonly (readonly [
  string, string, string, readonly (readonly [string, VisitType, number, number])[],
])[];

export type DemoPasswords = { admin: string; reception: string; reception2: string };

export function readDemoPasswords(env: NodeJS.ProcessEnv): DemoPasswords {
  const admin = env.DEMO_ADMIN_PASSWORD;
  const reception = env.DEMO_RECEPTION_PASSWORD;
  const reception2 = env.DEMO_RECEPTION_2_PASSWORD;
  const strong = (value: string | undefined): value is string =>
    value !== undefined && value.trim().length >= 16 && value.length <= 256;
  if (!strong(admin) || !strong(reception) || !strong(reception2) || new Set([admin, reception, reception2]).size !== 3) {
    throw new Error('Set three distinct demo passwords of at least 16 characters in DEMO_ADMIN_PASSWORD, DEMO_RECEPTION_PASSWORD and DEMO_RECEPTION_2_PASSWORD.');
  }
  return { admin, reception, reception2 };
}

function atCairoMinute(date: Temporal.PlainDate, minute: number): bigint {
  const time = { hour: Math.floor(minute / 60), minute: minute % 60 };
  return BigInt(date.toZonedDateTime({ timeZone: TIMEZONE, plainTime: time }).epochMilliseconds);
}

function serial(number: number): string {
  return String(number).padStart(3, '0');
}

function buildDemo(now: number) {
  const instant = Temporal.Instant.fromEpochMilliseconds(now);
  const today = instant.toZonedDateTimeISO(TIMEZONE).toPlainDate();
  const openedAt = BigInt(instant.subtract({ hours: 24 * 36 }).epochMilliseconds);
  const timestamps = { createdAt: openedAt, updatedAt: BigInt(now) };

  const specialties = clinicDefaults.map(([code, nameAr, nameEn]) => ({ id: randomUUID(), code, nameAr, nameEn }));
  const patients = Array.from({ length: 120 }, (_, index) => {
    const fullName = `مريض تجريبي ${serial(index + 1)}`;
    return {
      id: randomUUID(), patientNumber: `DEMO-P${serial(index + 1)}`,
      fullName, normalizedName: fullName, phoneNormalized: `DEMO-${serial(index < 2 ? 1 : index + 1)}`,
      gender: index % 2 ? 'FEMALE' as const : 'MALE' as const,
      reportedAge: 18 + index % 55, ageRecordedAt: openedAt, ...timestamps,
    };
  });
  const cases = patients.slice(0, 40).map(({ id }, index) => ({
    id: randomUUID(), patientId: id, title: `حالة تجريبية ${serial(index + 1)}`,
    caseNumber: `DEMO-C${serial(index + 1)}`, openedAt, ...timestamps,
  }));

  const rooms = specialties.map(({ id: specialtyId, nameAr }, index) => {
    const roomNumber = index + 1;
    const room = { id: randomUUID(), roomNumber, specialtyId, ...timestamps };
    const doctors = [0, 1].map((shift) => ({
      id: randomUUID(), specialtyId, name: `طبيب تجريبي ${serial(index * 2 + shift + 1)}`, ...timestamps,
    }));
    const services = clinicDefaults[index]![3].map(([name, visitType, durationMin, roomBufferMin]) => ({
      id: randomUUID(), specialtyId, nameAr: name, visitType, durationMin, roomBufferMin, ...timestamps,
    }));
    return { room, nameAr, doctors, services };
  });

  const stages: Prisma.TreatmentStageCreateManyInput[] = [];
  const visits: Prisma.VisitCreateManyInput[] = [];
  const appointments: Prisma.AppointmentCreateManyInput[] = [];
  const history: Prisma.AppointmentHistoryCreateManyInput[] = [];
  const queue: Prisma.QueueEntryCreateManyInput[] = [];

  for (let day = -17; appointments.length < 180; day++) {
    const date = today.add({ days: day });
    if (date.dayOfWeek === 5 || day === 0) continue;

    for (const { room, nameAr, doctors, services } of rooms) {
      const index = appointments.length;
      const treatmentCase = cases[index % cases.length]!;
      const sequence = Math.floor(index / cases.length) + 1;
      const shift = (date.day + room.roomNumber) % 2;
      const doctor = doctors[shift]!;
      const service = services[(date.day + room.roomNumber) % services.length]!;
      const startAt = atCairoMinute(date, shift ? 17 * 60 : 11 * 60);
      const endAt = startAt + BigInt(service.durationMin * 60_000);
      const completed = endAt < BigInt(now);
      const arrivedAt = completed ? startAt - 10n * 60_000n : null;
      const stageId = randomUUID();
      const visitId = randomUUID();
      const appointmentId = randomUUID();

      stages.push({
        id: stageId, caseId: treatmentCase.id, serviceId: service.id, sequence,
        status: completed ? 'COMPLETED' : 'SCHEDULED', ...timestamps,
      });
      visits.push({
        id: visitId, caseId: treatmentCase.id, visitNumber: sequence, plannedLocalDate: date.toString(),
        status: completed ? 'COMPLETED' : 'PLANNED', arrivedAt, completedAt: completed ? endAt : null, ...timestamps,
      });
      appointments.push({
        id: appointmentId, bookingNumber: `DEMO-B${serial(index + 1)}`, patientId: treatmentCase.patientId,
        stageId, visitId, doctorId: doctor.id, clinicId: room.id, serviceId: service.id, source: 'PHONE',
        startAt, endAt, durationMin: service.durationMin, roomBufferMin: service.roomBufferMin,
        status: completed ? 'COMPLETED' : 'CONFIRMED',
        arrivedAt, actualStartAt: completed ? startAt : null, actualEndAt: completed ? endAt : null,
        confirmation: { service: service.nameAr, specialty: nameAr, doctor: doctor.name, room: room.roomNumber },
        ...timestamps,
      });
      history.push({ appointmentId, action: 'DEMO_SEED', createdAt: openedAt });
      if (arrivedAt !== null) {
        queue.push({ appointmentId, checkedInAt: arrivedAt, status: 'COMPLETED', createdAt: arrivedAt, updatedAt: endAt });
      }
    }
  }

  const requests = patients.slice(50, 65).map((patient, index) => {
    const createdAt = BigInt(now - (index + 1) * 60 * 60_000);
    return {
      requestNumber: `DEMO-R${serial(index + 1)}`,
      submittedName: patient.fullName, submittedAge: patient.reportedAge, gender: patient.gender,
      phoneNormalized: patient.phoneNormalized, visitType: 'CONSULTATION' as const,
      specialtyId: index % 3 === 0 ? null : specialties[index % specialties.length]!.id,
      description: 'طلب تجريبي للتدريب', source: 'PUBLIC_FORM' as const,
      idempotencyKey: randomUUID(), createdAt, updatedAt: createdAt,
    };
  });

  return { today, timestamps, specialties, rooms, patients, cases, stages, visits, appointments, history, queue, requests };
}

export async function seedLocalDemo(
  db: PrismaClient,
  passwords: () => DemoPasswords,
  clock: Clock = systemClock,
): Promise<'seeded' | 'already-seeded'> {
  if (await db.setting.findUnique({ where: { key: SEED_MARKER } })) return 'already-seeded';

  const { admin, reception, reception2 } = passwords();
  const [adminHash, receptionHash, reception2Hash] = await Promise.all(
    [admin, reception, reception2].map(hashPassword),
  );
  const now = clock.now();
  const data = buildDemo(now);
  const updatedAt = BigInt(now);

  return writeTransaction(db, async (tx) => {
    if (await tx.setting.findUnique({ where: { key: SEED_MARKER } })) return 'already-seeded';
    const [record] = await tx.$queryRaw<{ populated: bigint }[]>`
      SELECT EXISTS (
        SELECT 1 FROM users UNION ALL SELECT 1 FROM specialties UNION ALL SELECT 1 FROM patients
        UNION ALL SELECT 1 FROM booking_requests UNION ALL SELECT 1 FROM settings
        UNION ALL SELECT 1 FROM login_throttles UNION ALL SELECT 1 FROM audit_logs
        UNION ALL SELECT 1 FROM notifications UNION ALL SELECT 1 FROM idempotency_records
      ) AS populated`;
    if (Number(record?.populated) !== 0) throw new Error('Seed requires an empty application database.');

    await tx.user.createMany({ data: [
      { username: 'admin', name: 'مدير تجريبي', role: 'ADMIN', passwordHash: adminHash!, ...data.timestamps },
      { username: 'reception', name: 'استقبال تجريبي ١', role: 'RECEPTIONIST', passwordHash: receptionHash!, ...data.timestamps },
      { username: 'reception2', name: 'استقبال تجريبي ٢', role: 'RECEPTIONIST', passwordHash: reception2Hash!, ...data.timestamps },
    ] });
    await tx.specialty.createMany({ data: data.specialties });
    for (const { room, doctors, services } of data.rooms) {
      await tx.clinic.create({ data: room });
      await tx.clinicRuntime.create({ data: { clinicId: room.id, status: 'AVAILABLE', updatedAt } });
      await tx.doctor.createMany({ data: doctors });
      await tx.service.createMany({ data: services });
      await tx.workSchedule.createMany({
        data: doctors.flatMap(({ id: doctorId }, shift) => [0, 1, 2, 3, 4, 6].map((weekday) => ({
          doctorId, clinicId: room.id, weekday, startLocal: shift ? SHIFT_CHANGE : CENTER_OPEN,
          endLocal: shift ? CENTER_CLOSE : SHIFT_CHANGE, effectiveFrom: data.today.subtract({ days: 36 }).toString(),
          ...data.timestamps,
        }))),
      });
    }

    await tx.patient.createMany({ data: data.patients });
    await tx.treatmentCase.createMany({ data: data.cases });
    await tx.treatmentStage.createMany({ data: data.stages });
    await tx.visit.createMany({ data: data.visits });
    await tx.appointment.createMany({ data: data.appointments });
    await tx.appointmentHistory.createMany({ data: data.history });
    await tx.queueEntry.createMany({ data: data.queue });
    await tx.bookingRequest.createMany({ data: data.requests });
    const settings = {
      [SEED_MARKER]: 1, timeZone: TIMEZONE, openingMinute: CENTER_OPEN, closingMinute: CENTER_CLOSE,
      calendarGridMin: 5, lateGraceMin: 15, arrivalGuidanceMin: 10, searchHorizonDays: 60, visiblePollMs: 4000,
    };
    await tx.setting.createMany({
      data: Object.entries(settings).map(([key, value]) => ({ key, value, createdAt: updatedAt, updatedAt })),
    });
    await tx.auditLog.create({
      data: { action: 'DEMO_SEED', entityType: 'DemoDatabase', entityId: 'local', createdAt: updatedAt, requestId: randomUUID() },
    });
    return 'seeded';
  });
}
