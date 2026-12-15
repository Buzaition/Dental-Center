# Dental Center V2 client preview

Branch: `feature/ui-v2-prototype` based on the existing V1 UI prototype. No production backend changes.

Run from repository root: `npm ci`, `npm run dev:prototype` (http://localhost:5174). Vercel uses existing `vercel.json` and `npm run build:prototype`.

## Demonstration
- Public home /, booking /book, tracking /track with fictional reference and phone (try R-1041 / 00000000901).
- Staff /staff/login: select reception, doctor or admin demo account. Existing reception/calendar/cases/room controls are preserved. Admin has a new overview with calculated demo metrics and voice settings.
- Doctor /doctor: choose a fictional doctor, see today's appointments and checked-in patients, call/recall/skip, start/complete subject to existing room rules, add notes and a follow-up stage after completion.
- Open /display in a second tab of the SAME browser and origin. Enable sound using the screen's button. Call a checked-in patient in doctor workspace; the screen shows only queue number and room. Speech uses browser Arabic voice support, queued locally; voice availability and actual client hardware must be tested.
- Patient change requests are recorded locally with reception notices. Waiting list is manual review, not an automated matching engine.

## Boundaries
This is a fictional front-end prototype, not secure staff authentication or a real patient tracking service. No backend, database, true cross-device sync, CAPTCHA, secure tokens, real WhatsApp delivery, automated backups or production authorization. Browser storage and local tab updates only; queue numbers derived from appointment references after check-in. Admin account management and doctor-room reassignment, comprehensive analytics, secure patient link and automated waiting-list offers remain future work. No hosted deployment was executed by this change. Existing V1 mock logic is not a concurrency guarantee.
