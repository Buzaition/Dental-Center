# Workflows

## Public request to confirmation
Patient enters fictitious details on /book, sees clear demo notice and submits with idempotency token. Server validates/rate-limits and creates PENDING; returns opaque request reference only. Reception inbox refreshes within polling interval; staff reviews, corrects proposed values, contacts patient manually if needed, resolves possible duplicate patient (shared phones allowed), selects existing active case or new case, appropriate service, preferred doctor and slot. Accept writes patient/case/stage/visit/appointment and ACCEPTED state in one transaction. If unavailable, original request remains pending. Staff previews booking ticket and opens wa.me only on action. Rejection records reason; no appointment generated.

## Phone and walk-in
Search by name/phone/ID before registering. Select specialty/service, find slot, confirm. Walk-in can be checked in immediately once eligible appointment created, queue priority based on approved policy, confirmed schedule and actual arrival; no automatic clinical triage. If no same-day availability, show later options. Staff can override queue ordering with reason without violating room or actual patient/doctor occupancy.

## Day operations
Confirmed → arrived (check-in creates queue entry) → called optional → in progress (room available, prerequisites complete) → completed (actual end captured, room preparing). Staff confirms room ready. Delay and grace alerts suggest options, no automatic no-show or booking edits. If actual service runs long, flag later affected appointments. Reception can contact or reschedule confirmed patients via calendar. Doctor absence/block flags affected future bookings; staff resolves them, never silently transfers specialty.

## Multi-specialty journey
Example fictional case: general checkup, then doctor requests X-ray, then endodontic session, follow-up after instructed interval, then prosthodontics if directed. Staff adds planned stages one at a time or together; optional dependencies, proposed schedule, same-day visit when feasible, later visits if needed. Internal transfer is a new appointment/stage in same case, not changing original specialty. Only start dependent stage when prerequisites complete. Complete visit when same-visit work resolved; keep case open for upcoming sessions; explicitly close case when all required work resolved and approved. Track every action.

## Reschedule/cancel/no-show
Show previous and proposed slot, current doctor, dependency impact and message preview. Confirm on server, preserve original if conflict. Cancel with reason, release slot and update queue/stage/visit as appropriate. No-show after grace and staff confirmation, release remaining booking and offer rebook. Cancellation does not delete history or automatically close case. WhatsApp message regenerated after changes; staff sends manually.

## Admin and demo
Manage accounts, service defaults, shifts/exceptions, clinic blocks, settings; changes flag affected confirmed appointments. Admin reset is explicitly guarded, environment-scoped and audited; avoid accidental shared-session reset. Reset only synthetic demo records, invalidate sessions if necessary, seed valid fresh relative dates, and confirm integrity before accepting writes. Prefer dedicated demo environment and reset before a scheduled presentation, not on every deployment.
