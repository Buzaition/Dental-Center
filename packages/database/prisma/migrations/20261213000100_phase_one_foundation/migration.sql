-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK ("active" IN (0, 1)),
    CHECK ("role" IN ('ADMIN', 'RECEPTIONIST'))
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" BIGINT NOT NULL,
    "expiresAt" BIGINT NOT NULL,
    "revokedAt" BIGINT,
    CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("expiresAt") = 'integer' AND "expiresAt" > "createdAt"),
    CHECK ("revokedAt" IS NULL OR "revokedAt" >= "createdAt")
);

-- CreateTable
CREATE TABLE "login_throttles" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "attempts" INTEGER NOT NULL,
    "expiresAt" BIGINT NOT NULL,
    CHECK (typeof("attempts") = 'integer' AND "attempts" > 0)
);

-- CreateTable
CREATE TABLE "specialties" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "clinics" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roomNumber" INTEGER NOT NULL,
    "specialtyId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "clinics_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "specialties" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("roomNumber") = 'integer' AND "roomNumber" BETWEEN 1 AND 6),
    CHECK ("active" IN (0, 1))
);

-- CreateTable
CREATE TABLE "doctors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "specialtyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "doctors_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "specialties" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK ("active" IN (0, 1))
);

-- CreateTable
CREATE TABLE "services" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "specialtyId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "visitType" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "roomBufferMin" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "services_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "specialties" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK ("active" IN (0, 1)),
    CHECK (typeof("durationMin") = 'integer' AND "durationMin" > 0),
    CHECK (typeof("roomBufferMin") = 'integer' AND "roomBufferMin" >= 0),
    CHECK ("visitType" IN ('CHECKUP', 'CONSULTATION', 'FOLLOW_UP', 'SPECIALIZED_PROCEDURE'))
);

-- CreateTable
CREATE TABLE "work_schedules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startLocal" INTEGER NOT NULL,
    "endLocal" INTEGER NOT NULL,
    "effectiveFrom" TEXT NOT NULL,
    "effectiveTo" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "work_schedules_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "doctors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "work_schedules_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("weekday") = 'integer' AND "weekday" BETWEEN 0 AND 6),
    CHECK (typeof("startLocal") = 'integer' AND typeof("endLocal") = 'integer' AND 0 <= "startLocal" AND "startLocal" < "endLocal" AND "endLocal" <= 1440),
    CHECK (date("effectiveFrom", '+0 days') IS "effectiveFrom"),
    CHECK ("effectiveTo" IS NULL OR (date("effectiveTo", '+0 days') IS "effectiveTo" AND "effectiveTo" >= "effectiveFrom"))
);

-- CreateTable
CREATE TABLE "schedule_breaks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scheduleId" TEXT NOT NULL,
    "startLocal" INTEGER NOT NULL,
    "endLocal" INTEGER NOT NULL,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "schedule_breaks_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "work_schedules" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("startLocal") = 'integer' AND typeof("endLocal") = 'integer' AND 0 <= "startLocal" AND "startLocal" < "endLocal" AND "endLocal" <= 1440)
);

-- CreateTable
CREATE TABLE "schedule_exceptions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "startAt" BIGINT NOT NULL,
    "endAt" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "schedule_exceptions_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "doctors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("startAt") = 'integer' AND typeof("endAt") = 'integer' AND "endAt" > "startAt")
);

-- CreateTable
CREATE TABLE "clinic_blocks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "startAt" BIGINT NOT NULL,
    "endAt" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "clinic_blocks_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("startAt") = 'integer' AND typeof("endAt") = 'integer' AND "endAt" > "startAt")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientNumber" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "phoneNormalized" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "birthDate" TEXT,
    "reportedAge" INTEGER,
    "ageRecordedAt" BIGINT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK ("birthDate" IS NULL OR date("birthDate", '+0 days') IS "birthDate"),
    CHECK ("reportedAge" IS NULL OR (typeof("reportedAge") = 'integer' AND "reportedAge" BETWEEN 0 AND 120 AND "ageRecordedAt" IS NOT NULL)),
    CHECK ("gender" IN ('FEMALE', 'MALE'))
);

-- CreateTable
CREATE TABLE "booking_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestNumber" TEXT NOT NULL,
    "submittedName" TEXT NOT NULL,
    "submittedAge" INTEGER NOT NULL,
    "gender" TEXT NOT NULL,
    "phoneNormalized" TEXT NOT NULL,
    "visitType" TEXT NOT NULL,
    "specialtyId" TEXT,
    "description" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "patientId" TEXT,
    "acceptedAppointmentId" TEXT,
    "reviewNote" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" BIGINT,
    "idempotencyKey" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "booking_requests_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "specialties" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "booking_requests_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "booking_requests_acceptedAppointmentId_fkey" FOREIGN KEY ("acceptedAppointmentId") REFERENCES "appointments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "booking_requests_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("submittedAge") = 'integer' AND "submittedAge" BETWEEN 0 AND 120),
    CHECK (("status" = 'ACCEPTED' AND "patientId" IS NOT NULL AND "acceptedAppointmentId" IS NOT NULL) OR ("status" <> 'ACCEPTED' AND "acceptedAppointmentId" IS NULL)),
    CHECK ("gender" IN ('FEMALE', 'MALE')),
    CHECK ("visitType" IN ('CHECKUP', 'CONSULTATION', 'FOLLOW_UP', 'SPECIALIZED_PROCEDURE')),
    CHECK ("source" IN ('PUBLIC_FORM', 'PHONE', 'WALK_IN', 'INTERNAL_REFERRAL', 'FOLLOW_UP')),
    CHECK ("status" IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'))
);

-- CreateTable
CREATE TABLE "treatment_cases" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "caseNumber" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "openedAt" BIGINT NOT NULL,
    "closedAt" BIGINT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "treatment_cases_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK ("closedAt" IS NULL OR "closedAt" >= "openedAt"),
    CHECK ("status" IN ('ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'))
);

-- CreateTable
CREATE TABLE "treatment_stages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "caseId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "instructions" TEXT,
    "requiredSessions" INTEGER NOT NULL DEFAULT 1,
    "notBeforeAt" BIGINT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "treatment_stages_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "treatment_cases" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "treatment_stages_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("sequence") = 'integer' AND "sequence" > 0),
    CHECK (typeof("requiredSessions") = 'integer' AND "requiredSessions" > 0),
    CHECK ("status" IN ('PLANNED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED'))
);

-- CreateTable
CREATE TABLE "stage_dependencies" (
    "stageId" TEXT NOT NULL,
    "prerequisiteStageId" TEXT NOT NULL,

    PRIMARY KEY ("stageId", "prerequisiteStageId"),
    CONSTRAINT "stage_dependencies_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "treatment_stages" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stage_dependencies_prerequisiteStageId_fkey" FOREIGN KEY ("prerequisiteStageId") REFERENCES "treatment_stages" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("stageId" <> "prerequisiteStageId")
);

-- CreateTable
CREATE TABLE "visits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "caseId" TEXT NOT NULL,
    "visitNumber" INTEGER NOT NULL,
    "plannedLocalDate" TEXT NOT NULL,
    "arrivedAt" BIGINT,
    "completedAt" BIGINT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "visits_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "treatment_cases" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("visitNumber") = 'integer' AND "visitNumber" > 0),
    CHECK (date("plannedLocalDate", '+0 days') IS "plannedLocalDate"),
    CHECK ("completedAt" IS NULL OR ("arrivedAt" IS NOT NULL AND "completedAt" >= "arrivedAt")),
    CHECK ("status" IN ('PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED'))
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingNumber" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "startAt" BIGINT NOT NULL,
    "endAt" BIGINT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "roomBufferMin" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "actualStartAt" BIGINT,
    "actualEndAt" BIGINT,
    "arrivedAt" BIGINT,
    "cancellationReason" TEXT,
    "confirmation" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "appointments_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appointments_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "treatment_stages" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appointments_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appointments_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "doctors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appointments_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appointments_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (typeof("startAt") = 'integer' AND typeof("endAt") = 'integer' AND typeof("durationMin") = 'integer' AND "durationMin" > 0 AND "endAt" > "startAt" AND "endAt" - "startAt" = "durationMin" * 60000),
    CHECK (typeof("roomBufferMin") = 'integer' AND "roomBufferMin" >= 0),
    CHECK ("status" NOT IN ('ARRIVED', 'IN_PROGRESS', 'COMPLETED') OR "arrivedAt" IS NOT NULL),
    CHECK ("status" NOT IN ('IN_PROGRESS', 'COMPLETED') OR "actualStartAt" IS NOT NULL),
    CHECK ("status" <> 'COMPLETED' OR ("actualEndAt" IS NOT NULL AND "actualEndAt" >= "actualStartAt")),
    CHECK ("status" IN ('CONFIRMED', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
    CHECK ("source" IN ('PUBLIC_FORM', 'PHONE', 'WALK_IN', 'INTERNAL_REFERRAL', 'FOLLOW_UP'))
);

-- CreateTable
CREATE TABLE "appointment_history" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appointmentId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "oldValues" JSONB,
    "newValues" JSONB,
    "reason" TEXT,
    "createdAt" BIGINT NOT NULL,
    CONSTRAINT "appointment_history_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appointment_history_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "queue_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appointmentId" TEXT NOT NULL,
    "checkedInAt" BIGINT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "calledAt" BIGINT,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "queue_entries_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("status" IN ('WAITING', 'CALLED', 'IN_SERVICE', 'COMPLETED', 'REMOVED'))
);

-- CreateTable
CREATE TABLE "clinic_runtime" (
    "clinicId" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL,
    "currentAppointmentId" TEXT,
    "readyNotBeforeAt" BIGINT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" BIGINT NOT NULL,
    CONSTRAINT "clinic_runtime_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "clinic_runtime_currentAppointmentId_fkey" FOREIGN KEY ("currentAppointmentId") REFERENCES "appointments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0),
    CHECK (("status" = 'OCCUPIED') = ("currentAppointmentId" IS NOT NULL)),
    CHECK ("status" IN ('AVAILABLE', 'OCCUPIED', 'PREPARING', 'CLOSED', 'OUT_OF_SERVICE'))
);

-- CreateTable
CREATE TABLE "clinic_status_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "actorId" TEXT,
    "occurredAt" BIGINT NOT NULL,
    CONSTRAINT "clinic_status_events_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "clinic_status_events_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "clinic_status_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("fromStatus" IN ('AVAILABLE', 'OCCUPIED', 'PREPARING', 'CLOSED', 'OUT_OF_SERVICE')),
    CHECK ("toStatus" IN ('AVAILABLE', 'OCCUPIED', 'PREPARING', 'CLOSED', 'OUT_OF_SERVICE'))
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "createdAt" BIGINT NOT NULL
);

-- CreateTable
CREATE TABLE "notification_reads" (
    "notificationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "readAt" BIGINT NOT NULL,

    PRIMARY KEY ("notificationId", "userId"),
    CONSTRAINT "notification_reads_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "notifications" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "notification_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "settings" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" JSONB NOT NULL,
    "updatedBy" TEXT,
    "createdAt" BIGINT NOT NULL,
    "updatedAt" BIGINT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "settings_updatedBy_fkey" FOREIGN KEY ("updatedBy") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (typeof("version") = 'integer' AND "version" > 0)
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "safeChanges" JSONB,
    "reason" TEXT,
    "createdAt" BIGINT NOT NULL,
    "requestId" TEXT NOT NULL,
    CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "write_guard" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "revision" BIGINT NOT NULL DEFAULT 0,
    CHECK ("id" = 1),
    CHECK (typeof("revision") = 'integer' AND "revision" >= 0)
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "resultRef" TEXT NOT NULL,
    "expiresAt" BIGINT NOT NULL,

    PRIMARY KEY ("scope", "key")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "login_throttles_expiresAt_idx" ON "login_throttles"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "specialties_code_key" ON "specialties"("code");

-- CreateIndex
CREATE UNIQUE INDEX "clinics_roomNumber_key" ON "clinics"("roomNumber");

-- CreateIndex
CREATE UNIQUE INDEX "clinics_specialtyId_key" ON "clinics"("specialtyId");

-- CreateIndex
CREATE INDEX "doctors_specialtyId_idx" ON "doctors"("specialtyId");

-- CreateIndex
CREATE INDEX "services_specialtyId_idx" ON "services"("specialtyId");

-- CreateIndex
CREATE INDEX "work_schedules_doctorId_weekday_effectiveFrom_effectiveTo_idx" ON "work_schedules"("doctorId", "weekday", "effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "work_schedules_clinicId_weekday_effectiveFrom_effectiveTo_idx" ON "work_schedules"("clinicId", "weekday", "effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "schedule_breaks_scheduleId_idx" ON "schedule_breaks"("scheduleId");

-- CreateIndex
CREATE INDEX "schedule_exceptions_doctorId_startAt_endAt_idx" ON "schedule_exceptions"("doctorId", "startAt", "endAt");

-- CreateIndex
CREATE INDEX "clinic_blocks_clinicId_startAt_endAt_idx" ON "clinic_blocks"("clinicId", "startAt", "endAt");

-- CreateIndex
CREATE UNIQUE INDEX "patients_patientNumber_key" ON "patients"("patientNumber");

-- CreateIndex
CREATE INDEX "patients_phoneNormalized_idx" ON "patients"("phoneNormalized");

-- CreateIndex
CREATE INDEX "patients_normalizedName_idx" ON "patients"("normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "booking_requests_requestNumber_key" ON "booking_requests"("requestNumber");

-- CreateIndex
CREATE UNIQUE INDEX "booking_requests_acceptedAppointmentId_key" ON "booking_requests"("acceptedAppointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_requests_idempotencyKey_key" ON "booking_requests"("idempotencyKey");

-- CreateIndex
CREATE INDEX "booking_requests_status_createdAt_idx" ON "booking_requests"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "treatment_cases_caseNumber_key" ON "treatment_cases"("caseNumber");

-- CreateIndex
CREATE INDEX "treatment_cases_patientId_status_idx" ON "treatment_cases"("patientId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "treatment_stages_caseId_sequence_key" ON "treatment_stages"("caseId", "sequence");

-- CreateIndex
CREATE INDEX "stage_dependencies_prerequisiteStageId_idx" ON "stage_dependencies"("prerequisiteStageId");

-- CreateIndex
CREATE UNIQUE INDEX "visits_caseId_visitNumber_key" ON "visits"("caseId", "visitNumber");

-- CreateIndex
CREATE UNIQUE INDEX "appointments_bookingNumber_key" ON "appointments"("bookingNumber");

-- CreateIndex
CREATE INDEX "appointments_clinicId_startAt_endAt_status_idx" ON "appointments"("clinicId", "startAt", "endAt", "status");

-- CreateIndex
CREATE INDEX "appointments_doctorId_startAt_endAt_status_idx" ON "appointments"("doctorId", "startAt", "endAt", "status");

-- CreateIndex
CREATE INDEX "appointments_patientId_startAt_endAt_status_idx" ON "appointments"("patientId", "startAt", "endAt", "status");

-- CreateIndex
CREATE INDEX "appointments_stageId_idx" ON "appointments"("stageId");

-- CreateIndex
CREATE INDEX "appointments_visitId_idx" ON "appointments"("visitId");

-- CreateIndex
CREATE INDEX "appointment_history_appointmentId_createdAt_idx" ON "appointment_history"("appointmentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "queue_entries_appointmentId_key" ON "queue_entries"("appointmentId");

-- CreateIndex
CREATE INDEX "queue_entries_status_checkedInAt_idx" ON "queue_entries"("status", "checkedInAt");

-- CreateIndex
CREATE UNIQUE INDEX "clinic_runtime_currentAppointmentId_key" ON "clinic_runtime"("currentAppointmentId");

-- CreateIndex
CREATE INDEX "clinic_status_events_clinicId_occurredAt_idx" ON "clinic_status_events"("clinicId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "notifications"("dedupeKey");

-- CreateIndex
CREATE INDEX "notifications_createdAt_idx" ON "notifications"("createdAt");

-- CreateIndex
CREATE INDEX "notification_reads_userId_idx" ON "notification_reads"("userId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "idempotency_records_expiresAt_idx" ON "idempotency_records"("expiresAt");

-- Initialize the singleton used to serialize transactional writes.
INSERT INTO write_guard (id, revision) VALUES (1, 0);

-- Physical occupancy is independent of planned reservations.
CREATE UNIQUE INDEX appointments_one_in_progress_per_room
ON appointments (clinicId) WHERE status = 'IN_PROGRESS';
CREATE UNIQUE INDEX appointments_one_in_progress_per_doctor
ON appointments (doctorId) WHERE status = 'IN_PROGRESS';
CREATE UNIQUE INDEX appointments_one_in_progress_per_patient
ON appointments (patientId) WHERE status = 'IN_PROGRESS';

CREATE TRIGGER appointment_integrity_insert
BEFORE INSERT ON appointments
BEGIN
  SELECT RAISE(ABORT, 'Appointment links are incompatible')
  WHERE NOT EXISTS (
    SELECT 1 FROM treatment_stages AS stage
    JOIN treatment_cases AS treatment ON treatment.id = stage.caseId
    JOIN visits AS visit ON visit.id = NEW.visitId AND visit.caseId = treatment.id
    JOIN clinics AS room ON room.id = NEW.clinicId
    JOIN doctors AS doctor ON doctor.id = NEW.doctorId AND doctor.specialtyId = room.specialtyId
    JOIN services AS service ON service.id = NEW.serviceId AND service.specialtyId = room.specialtyId
    WHERE stage.id = NEW.stageId AND stage.serviceId = service.id AND treatment.patientId = NEW.patientId
  );
  SELECT RAISE(ABORT, 'Appointment reservation overlaps')
  WHERE NEW.status IN ('CONFIRMED', 'ARRIVED', 'IN_PROGRESS') AND EXISTS (
    SELECT 1 FROM appointments AS booked
    WHERE booked.id <> NEW.id AND booked.status IN ('CONFIRMED', 'ARRIVED', 'IN_PROGRESS')
    AND (
      (booked.clinicId = NEW.clinicId
        AND booked.startAt < NEW.endAt + NEW.roomBufferMin * 60000
        AND NEW.startAt < booked.endAt + booked.roomBufferMin * 60000)
      OR ((booked.doctorId = NEW.doctorId OR booked.patientId = NEW.patientId)
        AND booked.startAt < NEW.endAt AND NEW.startAt < booked.endAt)
    )
  );
END;

CREATE TRIGGER appointment_integrity_update
BEFORE UPDATE ON appointments
BEGIN
  SELECT RAISE(ABORT, 'Appointment links are incompatible')
  WHERE NOT EXISTS (
    SELECT 1 FROM treatment_stages AS stage
    JOIN treatment_cases AS treatment ON treatment.id = stage.caseId
    JOIN visits AS visit ON visit.id = NEW.visitId AND visit.caseId = treatment.id
    JOIN clinics AS room ON room.id = NEW.clinicId
    JOIN doctors AS doctor ON doctor.id = NEW.doctorId AND doctor.specialtyId = room.specialtyId
    JOIN services AS service ON service.id = NEW.serviceId AND service.specialtyId = room.specialtyId
    WHERE stage.id = NEW.stageId AND stage.serviceId = service.id AND treatment.patientId = NEW.patientId
  );
  SELECT RAISE(ABORT, 'Appointment reservation overlaps')
  WHERE NEW.status IN ('CONFIRMED', 'ARRIVED', 'IN_PROGRESS') AND EXISTS (
    SELECT 1 FROM appointments AS booked
    WHERE booked.id <> NEW.id AND booked.status IN ('CONFIRMED', 'ARRIVED', 'IN_PROGRESS')
    AND (
      (booked.clinicId = NEW.clinicId
        AND booked.startAt < NEW.endAt + NEW.roomBufferMin * 60000
        AND NEW.startAt < booked.endAt + booked.roomBufferMin * 60000)
      OR ((booked.doctorId = NEW.doctorId OR booked.patientId = NEW.patientId)
        AND booked.startAt < NEW.endAt AND NEW.startAt < booked.endAt)
    )
  );
END;

CREATE TRIGGER shift_integrity_insert
BEFORE INSERT ON work_schedules
BEGIN
  SELECT RAISE(ABORT, 'Shift specialty mismatch')
  WHERE NOT EXISTS (
    SELECT 1 FROM doctors AS doctor JOIN clinics AS room ON room.specialtyId = doctor.specialtyId
    WHERE doctor.id = NEW.doctorId AND room.id = NEW.clinicId
  );
  SELECT RAISE(ABORT, 'Shift assignment overlaps')
  WHERE EXISTS (
    SELECT 1 FROM work_schedules AS shift
    WHERE shift.id <> NEW.id AND shift.weekday = NEW.weekday
      AND (shift.clinicId = NEW.clinicId OR shift.doctorId = NEW.doctorId)
      AND shift.startLocal < NEW.endLocal AND NEW.startLocal < shift.endLocal
      AND (NEW.effectiveTo IS NULL OR shift.effectiveFrom <= NEW.effectiveTo)
      AND (shift.effectiveTo IS NULL OR NEW.effectiveFrom <= shift.effectiveTo)
  );
  SELECT RAISE(ABORT, 'Existing break must fit in new shift')
  WHERE EXISTS (
    SELECT 1 FROM schedule_breaks AS pause
    WHERE pause.scheduleId = NEW.id AND (pause.startLocal < NEW.startLocal OR pause.endLocal > NEW.endLocal)
  );
END;

CREATE TRIGGER shift_integrity_update
BEFORE UPDATE ON work_schedules
BEGIN
  SELECT RAISE(ABORT, 'Shift specialty mismatch')
  WHERE NOT EXISTS (
    SELECT 1 FROM doctors AS doctor JOIN clinics AS room ON room.specialtyId = doctor.specialtyId
    WHERE doctor.id = NEW.doctorId AND room.id = NEW.clinicId
  );
  SELECT RAISE(ABORT, 'Shift assignment overlaps')
  WHERE EXISTS (
    SELECT 1 FROM work_schedules AS shift
    WHERE shift.id <> NEW.id AND shift.weekday = NEW.weekday
      AND (shift.clinicId = NEW.clinicId OR shift.doctorId = NEW.doctorId)
      AND shift.startLocal < NEW.endLocal AND NEW.startLocal < shift.endLocal
      AND (NEW.effectiveTo IS NULL OR shift.effectiveFrom <= NEW.effectiveTo)
      AND (shift.effectiveTo IS NULL OR NEW.effectiveFrom <= shift.effectiveTo)
  );
  SELECT RAISE(ABORT, 'Existing break must fit in new shift')
  WHERE EXISTS (
    SELECT 1 FROM schedule_breaks AS pause
    WHERE pause.scheduleId = NEW.id AND (pause.startLocal < NEW.startLocal OR pause.endLocal > NEW.endLocal)
  );
END;

CREATE TRIGGER break_integrity_insert
BEFORE INSERT ON schedule_breaks
BEGIN
  SELECT RAISE(ABORT, 'Break must fit within shift')
  WHERE NOT EXISTS (
    SELECT 1 FROM work_schedules AS shift
    WHERE shift.id = NEW.scheduleId AND shift.startLocal <= NEW.startLocal AND NEW.endLocal <= shift.endLocal
  );
END;

CREATE TRIGGER break_integrity_update
BEFORE UPDATE ON schedule_breaks
BEGIN
  SELECT RAISE(ABORT, 'Break must fit within shift')
  WHERE NOT EXISTS (
    SELECT 1 FROM work_schedules AS shift
    WHERE shift.id = NEW.scheduleId AND shift.startLocal <= NEW.startLocal AND NEW.endLocal <= shift.endLocal
  );
END;

CREATE TRIGGER dependency_integrity_insert
BEFORE INSERT ON stage_dependencies
BEGIN
  SELECT RAISE(ABORT, 'Stage dependency must stay within the case')
  WHERE NOT EXISTS (
    SELECT 1 FROM treatment_stages AS stage JOIN treatment_stages AS prior ON prior.caseId = stage.caseId
    WHERE stage.id = NEW.stageId AND prior.id = NEW.prerequisiteStageId
  );
END;

CREATE TRIGGER dependency_integrity_update
BEFORE UPDATE ON stage_dependencies
BEGIN
  SELECT RAISE(ABORT, 'Stage dependency must stay within the case')
  WHERE NOT EXISTS (
    SELECT 1 FROM treatment_stages AS stage JOIN treatment_stages AS prior ON prior.caseId = stage.caseId
    WHERE stage.id = NEW.stageId AND prior.id = NEW.prerequisiteStageId
  );
END;

CREATE TRIGGER request_integrity_insert
BEFORE INSERT ON booking_requests
BEGIN
  SELECT RAISE(ABORT, 'Accepted appointment must belong to the selected patient')
  WHERE NEW.acceptedAppointmentId IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM appointments WHERE id = NEW.acceptedAppointmentId AND patientId = NEW.patientId
  );
END;

CREATE TRIGGER request_integrity_update
BEFORE UPDATE ON booking_requests
BEGIN
  SELECT RAISE(ABORT, 'Accepted appointment must belong to the selected patient')
  WHERE NEW.acceptedAppointmentId IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM appointments WHERE id = NEW.acceptedAppointmentId AND patientId = NEW.patientId
  );
END;

CREATE TRIGGER occupancy_integrity_insert
BEFORE INSERT ON clinic_runtime
BEGIN
  SELECT RAISE(ABORT, 'Current appointment must belong to the room')
  WHERE NEW.currentAppointmentId IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM appointments WHERE id = NEW.currentAppointmentId AND clinicId = NEW.clinicId
  );
END;

CREATE TRIGGER occupancy_integrity_update
BEFORE UPDATE ON clinic_runtime
BEGIN
  SELECT RAISE(ABORT, 'Current appointment must belong to the room')
  WHERE NEW.currentAppointmentId IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM appointments WHERE id = NEW.currentAppointmentId AND clinicId = NEW.clinicId
  );
END;

-- Protect referenced links from changes that would invalidate earlier checks.
CREATE TRIGGER clinic_identity_update
BEFORE UPDATE OF roomNumber, specialtyId ON clinics
WHEN OLD.roomNumber <> NEW.roomNumber OR OLD.specialtyId <> NEW.specialtyId
BEGIN
  SELECT RAISE(ABORT, 'Room specialty and number are fixed');
END;

CREATE TRIGGER appointment_identity_update
BEFORE UPDATE OF patientId, stageId, clinicId, serviceId ON appointments
WHEN OLD.patientId <> NEW.patientId OR OLD.stageId <> NEW.stageId
  OR OLD.clinicId <> NEW.clinicId OR OLD.serviceId <> NEW.serviceId
BEGIN
  SELECT RAISE(ABORT, 'Appointment identity is fixed');
END;

CREATE TRIGGER doctor_specialty_update
BEFORE UPDATE OF specialtyId ON doctors
WHEN OLD.specialtyId <> NEW.specialtyId AND (
  EXISTS (SELECT 1 FROM work_schedules WHERE doctorId = OLD.id)
  OR EXISTS (SELECT 1 FROM appointments WHERE doctorId = OLD.id)
)
BEGIN
  SELECT RAISE(ABORT, 'Linked doctor specialty cannot change');
END;

CREATE TRIGGER service_specialty_update
BEFORE UPDATE OF specialtyId ON services
WHEN OLD.specialtyId <> NEW.specialtyId AND EXISTS (
  SELECT 1 FROM treatment_stages WHERE serviceId = OLD.id
)
BEGIN
  SELECT RAISE(ABORT, 'Linked service specialty cannot change');
END;

CREATE TRIGGER case_patient_update
BEFORE UPDATE OF patientId ON treatment_cases
WHEN OLD.patientId <> NEW.patientId AND (
  EXISTS (SELECT 1 FROM treatment_stages WHERE caseId = OLD.id)
  OR EXISTS (SELECT 1 FROM visits WHERE caseId = OLD.id)
)
BEGIN
  SELECT RAISE(ABORT, 'Linked case patient cannot change');
END;

CREATE TRIGGER stage_identity_update
BEFORE UPDATE OF caseId, serviceId ON treatment_stages
WHEN ((OLD.caseId <> NEW.caseId OR OLD.serviceId <> NEW.serviceId)
  AND EXISTS (SELECT 1 FROM appointments WHERE stageId = OLD.id))
  OR (OLD.caseId <> NEW.caseId
  AND EXISTS (SELECT 1 FROM stage_dependencies WHERE stageId = OLD.id OR prerequisiteStageId = OLD.id))
BEGIN
  SELECT RAISE(ABORT, 'Linked treatment stage cannot change case or scheduled service');
END;

CREATE TRIGGER visit_case_update
BEFORE UPDATE OF caseId ON visits
WHEN OLD.caseId <> NEW.caseId AND EXISTS (
  SELECT 1 FROM appointments WHERE visitId = OLD.id
)
BEGIN
  SELECT RAISE(ABORT, 'Linked visit case cannot change');
END;
