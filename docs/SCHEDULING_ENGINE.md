# Smart scheduling engine

## Inputs and output
Input: service, patient (or provisional request), preferred doctor optional, earliest date/time, duration override authorized, case/stage optional, exclude appointment ID for move, horizon. Fixed room comes from specialty. Return ordered candidates with doctor/room/session start/end/buffer, schedule version or timestamp, and clear no-availability/conflict reasons. Suggestions are NOT reservations.

## Algorithm
1. Validate service, specialty, active records, duration/buffer and patient/case consistency. If unknown specialty, require reception selection. Resolve requested doctor if specified, without silently substituting; offer explicit alternative same-specialty doctors.
2. Generate shifts in Africa/Cairo local dates within configured horizon and convert to UTC instants using a timezone-aware library; intersect center hours and room working windows. Explicitly handle nonexistent/ambiguous DST times. End-exclusive half-open intervals [start,end).
3. Subtract breaks, exceptions, room blocks and reserved room intervals (session + buffer), doctor and patient booked intervals (session only). For same-day suggestions, consider actual occupancy, readiness estimate and current time; never promise exact wait time while overrun unresolved.
4. Respect planned predecessor end, earliest clinician-directed follow-up date, dependent stage ordering and visit constraints. For each eligible doctor, step by configured grid (default 5 minutes) or equivalent interval search. Session must fit doctor shift; room session+buffer must fit room window. Buffer need not consume doctor time unless policy specifies it.
5. Sort earliest start, then stable doctor/room tie-break; return up to 3 distinct useful alternatives (allow more via paging). Never substitute unrelated specialty. Return no slots with reason when horizon exhausted.

## Authoritative commit protocol
For every booking-affecting mutation (create/accept/move/resize/undo/cancel, master schedule change, dependency or actual occupancy change), use one short write transaction on authoritative DB. Serialize via transaction mode proven to lock writes before reads, or first statement updating singleton write_guard revision inside transaction; only then read current records. Check optimistic version, idempotency, permission, all constraints and overlapping intervals; write business changes, queue/room state, notifications, history and audit together; commit before returning success. On contention retry a bounded number of transient failures, re-reading state; then return typed retry/conflict response. Do not use in-process mutex as sole protection across Vercel instances. Validate local SQLite and remote libSQL with independent clients and actual rollback tests. If adapter lacks transaction guarantees, use reviewed provider-specific transaction adapter for entire mutation; no partial writes across separate clients.

Overlap condition: existing.start < candidate.end AND candidate.start < existing.end; add each record's own room buffer for room comparisons. Exclude moved appointment itself only. DB triggers reject overlapping reserved intervals on insert/update; test raw bypass attempts. Constraints, not UI suggestions, are authoritative. Cancellation, release and undo atomic. Do not automatically mutate another appointment when a slot is invalid.

## Follow-up
Input interval and unit days/weeks/months, anchor actual completion or doctor-specified date, service/duration and same doctor preference. Add calendar units in Cairo timezone (define month-end clamp), show derived earliest date and alternatives. Earlier override only with documented clinician instruction and audit. Persist stage and follow-up intent even when no slot selected. No medical recommendation generated.

## Examples
- 10:00–11:00 root canal + 15 min room buffer: next room session starts >=11:15, subject to shifts/other constraints.
- A patient booked 11:00–11:30 in X-ray cannot simultaneously be booked 11:15–12:15 in endodontics.
- At 11:15 an earlier actual session remains in progress: flag overrun, do not allow next actual start even if planned calendar says free.
- Two independent requests for same free slot: exactly one commit; other gets 409 and fresh alternatives, no partial patient/case/request records.
