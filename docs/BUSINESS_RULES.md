# Business rules & state transitions

## Scheduling and requests
BR01 Fixed specialty per room; doctor and service must match. No cross-specialty reschedule. BR02 Confirmed, arrived, in-progress appointments reserve planned intervals; completed appointments retain history and are not editable by normal reschedule. Cancelled/no-show release future reservation. Historical bookings remain visible. BR03 Prevent doctor/patient overlap during session and room overlap during session + buffer. BR04 Work schedule, breaks, clinic blocks, exceptions, future date, horizon, prerequisites and minimum follow-up date enforced. BR05 All confirm/move/resize/undo writes revalidate in atomic transaction; reject stale version and return fresh alternatives. BR06 No automatic displacement or silent cascading moves. BR07 Unsure specialty requests reviewed by staff; general dentistry only if appropriate/approved, no algorithmic diagnosis. BR08 Request accept atomically links records and creates exactly one appointment; reject requires reason, contact action logged, no claim of WhatsApp delivery. BR09 Phone not unique, choose correct patient explicitly. BR10 Walk-in can be scheduled at eligible slot today, or offered alternative; no-show/late thresholds notify, staff decides action.

## Transitions
| Entity | Valid transitions / restrictions |
|---|---|
| Request | PENDING → ACCEPTED/REJECTED/CANCELLED; pending edits/contact allowed; accepted linked appointment handled independently. |
| Appointment | CONFIRMED → ARRIVED/CANCELLED/NO_SHOW; ARRIVED → IN_PROGRESS/CANCELLED (reason); IN_PROGRESS → COMPLETED; completion/arrival timestamps and audit required. Reschedule only CONFIRMED via normal calendar; arrived reschedule requires explicit remove/rebook workflow, not silent drag. No-show only after configured grace unless authorized correction. |
| Case | ACTIVE ↔ ON_HOLD; ACTIVE/ON_HOLD → COMPLETED only after explicit approval and no outstanding required stages or active appointments; CANCELLED with reason and explicit resolution of future bookings. No automatic medical completion. |
| Stage | PLANNED → SCHEDULED → IN_PROGRESS → COMPLETED; scheduling can return to PLANNED if future appointments cancelled and no ongoing work. SKIPPED/CANCELLED with reason/doctor direction; review dependent stages. Multiple sessions complete only when required work explicitly confirmed. |
| Visit | PLANNED → ACTIVE → COMPLETED; CANCELLED if no active session. End visit after all same-visit appointments resolved; case can remain open. |
| Queue | WAITING → CALLED → IN_SERVICE → COMPLETED; WAITING/CALLED → REMOVED with reason; allow start directly from WAITING with audit. |
| Room | CLOSED/OUT_OF_SERVICE → AVAILABLE with authorized action; AVAILABLE → OCCUPIED on start; OCCUPIED → PREPARING on complete; PREPARING → AVAILABLE only after staff confirms ready and required buffer policy; disable/block with reason, never silently evict ongoing patient. |

## Actual vs planned
A reservation is not occupancy. Actual start checks room AVAILABLE, no actual doctor/patient overlap and required prerequisite completion, then changes appointment/stage/visit/queue/room together. Completion captures actual end, sets PREPARING and determines ready-not-before. Expired buffer does not automatically certify sanitation. Overrun flags affected bookings and offers alternatives; staff may not start conflicting sessions. Clock-driven alerts do not silently cancel, finish, or start sessions.

## Case and follow-up
Stage dependencies form a DAG. Schedule planning uses expected predecessor end; actual start requires prerequisite complete. A later predecessor reschedule cannot invalidate existing dependent bookings without explicit review; either reject or present a proposed coordinated update for approval (V1 may reject and guide manual changes). Future visits can be scheduled before earlier ones are completed if ordering is feasible. Follow-up interval entered from clinician instructions, anchored to agreed actual completion/local date; no software-prescribed duration. Reschedule across dates adjusts visit grouping atomically or creates a new visit in same case; preserve old event history, never move to a different case silently. Cases and visits have independent lifecycles.

## Audit and permissions
Reception handles daily operations; Admin handles masters/settings/users/reset and audit. Every mutation captures actor, entity, action, timestamp, reason when needed, safe diff and request ID atomically. Never log secrets or detailed health text. Undo is a new audited mutation subject to all current checks and version, not a database rollback after unrelated writes.
