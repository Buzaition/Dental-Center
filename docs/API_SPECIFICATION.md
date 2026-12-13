# REST API contract

All paths below under /api; JSON transport permitted (no JSON persistence files). Zod validation, typed DTOs separate from ORM, authenticated staff by default; public explicitly allowlisted. Mutations use idempotency key where retryable and expectedVersion for edits. Return safe error shape `{code,message,fieldErrors?,details?,requestId}`; Arabic UI translates codes; no stack/secret leakage. 400/422 validation, 401 unauthenticated, 403 unauthorized, 404 missing, 409 conflict/version/invalid transition, 429 rate limit, 503 transient DB busy. Include paging and bounded search/ranges. Cache-Control no-store for staff and sensitive routes.

| Method / path | Purpose |
|---|---|
| POST /auth/login, /auth/logout | Cookie session lifecycle |
| GET /auth/me | Current staff role |
| GET /dashboard | Derived KPIs and current statuses |
| GET /patients; POST /patients | Search/paginate; register |
| GET/PATCH /patients/:id | Patient workspace; controlled edits |
| GET/POST /cases | List/create cases |
| GET/PATCH /cases/:id | Detail; permitted case changes |
| POST /cases/:id/stages | Add stage or batch plan, validate DAG |
| PATCH /stages/:id | Edit permitted stage fields |
| POST /stages/:id/follow-up | Save intent + earliest-date suggestions |
| POST /cases/:id/complete | Explicit case closure |
| GET /availability | serviceId, patientId?, doctorId?, stageId?, earliest, duration?, excludeAppointmentId? |
| POST /appointments | Confirm candidate, patient/case/visit linkage |
| GET /appointments/:id | Details and history |
| POST /appointments/:id/preview-change | Non-binding candidate validation |
| POST /appointments/:id/reschedule | New start/doctor/duration, expectedVersion, reason, idempotency |
| POST /appointments/:id/undo | Prior history ID, expectedVersion, idempotency |
| POST /appointments/:id/check-in, /start, /complete, /cancel, /no-show | State machine actions |
| GET /appointments/:id/whatsapp | Validated ticket/preview/link for approved contact |
| GET /calendar | From/to, filters, shifts, reservations, buffers/blocks |
| GET /queue; POST /queue/:id/call, /priority | Queue and audited adjustments |
| GET /clinics/status | Actual room states |
| POST /clinics/:id/ready | Confirm readiness, version checked |
| POST /public/booking-requests | Public create-only, opaque request ref |
| GET /booking-requests; GET/PATCH /booking-requests/:id | Staff inbox and pending review |
| POST /booking-requests/:id/accept, /reject, /contact | Atomic acceptance or disposition/contact log |
| GET /notifications; POST /notifications/:id/read | Persisted staff read state |
| GET/POST/PATCH /admin/{doctors,services,schedules,exceptions,blocks,users,settings} | Appropriate list/create/edit routes, admin only |
| GET /admin/audit | Paged filtered redacted audit |
| POST /admin/demo-reset | Demo-only explicit confirmation, exclusive operation |
| GET /health | Minimal liveness, no sensitive diagnostics |

## Important payloads
Public request: fullName, age (0–120 integer, configurable validation), gender, phone (normalize Egyptian E.164), visitType enum, specialtyId nullable, short description, consent/demo acknowledgement, idempotency key. Return reference and pending status, never patient lookup or staff data.
Availability result: startAt/endAt UTC, roomReservedUntil, doctor/clinic/service refs, local display generated from timezone, version metadata. Accept: request ID, selected patient or confirmed new patient fields, case selection or new case, service/doctor/slot, duration, expectedVersion, idempotency. Validate server-side and return canonical IDs. Conflicts include safe reason and candidate alternatives, not unrelated patient details. Reschedule includes before/after in response, new version and regenerated ticket.
