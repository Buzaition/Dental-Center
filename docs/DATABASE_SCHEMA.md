# Logical relational schema (implementation blueprint, not generated Prisma code)

Use stable string IDs (UUID or equivalent), UTC timestamps consistently (one verified SQLite representation), human-readable unique codes, createdAt/updatedAt on mutable records, integer version for optimistic concurrency where applicable. Use CHECK constraints for status values and numeric bounds where supported; FK enforcement and indexes in both providers. Soft-deactivate referenced master records; avoid cascading deletion of history. All entity links must reference compatible parents. No real medical records.

| Table | Key fields and relationships |
|---|---|
| users | id PK, unique username, name, passwordHash, role ADMIN/RECEPTIONIST, active, version |
| sessions | id PK, userId FK, unique tokenHash, expiresAt, revokedAt; index expiry |
| specialties | id, unique code, nameAr/nameEn |
| clinics | id, unique roomNumber, unique specialtyId FK, active, version |
| doctors | id, specialtyId FK, name, optional phone, active, version |
| services | id, specialtyId FK, nameAr, visitType, durationMin >0, roomBufferMin >=0, active, version |
| work_schedules | id, doctorId FK, clinicId FK, weekday, startLocal, endLocal, effectiveFrom/To; same specialty, no overlapping room/doctor assignments |
| schedule_breaks | id, scheduleId FK, startLocal/endLocal |
| schedule_exceptions | id, doctorId FK, startAt/endAt, reason; optional replacement shift modeled separately |
| clinic_blocks | id, clinicId FK, startAt/endAt, reason |
| patients | id, unique patientNumber, fullName, normalizedName, phoneNormalized, gender, birthDate nullable, reportedAge nullable, ageRecordedAt nullable, version; phone NOT unique |
| booking_requests | id, unique requestNumber, submittedName, submittedAge, gender, phoneNormalized, visitType, specialtyId nullable, description, source, status, patientId nullable, acceptedAppointmentId unique nullable, reviewNote, version, createdAt, reviewedBy/At nullable, idempotencyKey unique (scoped appropriately) |
| treatment_cases | id, unique caseNumber, patientId FK, title, status, openedAt, closedAt nullable, version |
| treatment_stages | id, caseId FK, serviceId FK, sequence, status, instructions, requiredSessions default 1, notBeforeAt nullable, version |
| stage_dependencies | stageId FK, prerequisiteStageId FK, composite unique; same case, no self/cycle |
| visits | id, caseId FK, visitNumber unique per case, plannedLocalDate, arrivedAt/completedAt nullable, status, version |
| appointments | id, unique bookingNumber, patientId FK, stageId FK, visitId FK, doctorId FK, clinicId FK, serviceId FK, source, startAt/endAt, durationMin, roomBufferMin, status, actualStartAt/actualEndAt nullable, cancellationReason nullable, version; snapshot relevant service/confirmation values |
| appointment_history | id, appointmentId FK, actorId FK, action, old/new values serialized or normalized (not external JSON files), reason, createdAt |
| queue_entries | id, unique appointmentId FK, checkedInAt, priority, status, calledAt nullable |
| clinic_runtime | clinicId PK/FK, status, currentAppointmentId unique nullable, readyNotBeforeAt nullable, version |
| clinic_status_events | id, clinicId FK, appointmentId nullable, from/to status, actorId nullable, occurredAt |
| notifications | id, type, unique dedupeKey, safe message, entityType/id, createdAt |
| notification_reads | notificationId FK, userId FK, readAt, composite PK |
| settings | key PK, typed value validated by domain, updatedBy/At, version |
| audit_logs | id, actorId nullable, action, entityType/id, redacted changes, reason, createdAt, requestId |
| write_guard | id PK singleton, revision integer; used by verified serialized mutation protocol |
| idempotency_records | scope/key composite PK, requestHash, resultRef, expiry; no sensitive payload leakage |

## Invariants and indexes
Indexes on appointments(clinicId,startAt,endAt,status), (doctorId,startAt,endAt,status), (patientId,startAt,endAt,status), stageId and visitId; patient phone/name; case patient/status; request status/createdAt; notification createdAt; schedule day/effective window. Appointment end > start, room occupancy extends by buffer. Active booking statuses block reserved intervals. Actual occupancy enforced by clinic_runtime conditional transition and doctor/patient actual-session checks. Triggers on insert/update for overlap (exclude own row on update), matching case/patient/service/specialty, and other DB-checkable invariants; test migrations on both providers. Cross-table invariants including schedules, stage DAG, case closure and state transitions checked inside serialized transaction. No unconstrained direct writes from UI, seed or admin actions.

## Seed design
TypeScript `seed.ts`, deterministic pseudo-random seed with injectable base date. 6 rooms, ~12 doctors, ~24 services, ~120 fictional patients, ~180 valid appointments across ~30 days, ~40 cases, ~15 pending requests, 1 admin + 2 reception users. Counts are targets, not hardcoded KPI values; all rows must satisfy actual constraints and timestamps/states. Seed only empty demo DB unless explicit authorized reset. Passwords set via environment; seed no real phone numbers. Use intentionally non-dialable seed contact placeholders with UI WhatsApp preview; a separate authorized test-contact configuration enables genuine wa.me flow only for consenting test recipient. Public demo clearly requests fictitious details, not actual health information. DB files, WAL, SHM and backups ignored by Git.
