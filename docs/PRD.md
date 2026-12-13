# Master PRD — V1 functional demo

## Scope
One branch, one reception desk, six fixed rooms: 01 General Dentistry (كشف عام), 02 Orthodontics (تقويم), 03 Oral Surgery (جراحة الفم والأسنان), 04 Dental Radiology (أشعة), 05 Endodontics (علاج العصب), 06 Prosthodontics (تركيبات). Multiple doctors per specialty across shifts; one active patient per room. Admin/reception users, no doctor login. All data fictitious. Local and shareable online modes must exercise the same workflow.

## Functional requirements
| ID | Requirement |
|---|---|
| F01 | Secure staff login, role-aware navigation and server-side authorization. |
| F02 | Reception overview: today's appointments, pending requests, arrivals, completions and six actual room statuses; derived counts and occupancy. |
| F03 | Search/register/edit patients; normalize names and phone; family members may share number; show possible duplicates for review. |
| F04 | Public Arabic mobile form: name, age, gender, phone, visit type (checkup/consultation/follow-up/specialized procedure), specialty or unsure, brief description. Creates pending request only. |
| F05 | Requests inbox: review/edit proposed booking fields, contact patient, accept/reject; accept atomically creates or links patient, case/stage/visit and confirmed appointment; repeated acceptance returns existing result. |
| F06 | Scheduling: earliest eligible slot, alternatives, specialty/doctor/room match, work schedules, exceptions, duration, room buffer, patient and dependency constraints. |
| F07 | Calendar: six rooms/day, week filtered, monthly overview; click/drag-create, move, resize, cross-day, same-specialty doctor change, conflict hints, confirm, undo if still valid; audit. |
| F08 | Booking source: public form, phone, walk-in, internal referral, follow-up. Walk-in has no entitlement to displace booked patients. |
| F09 | Arrival, queue, call, start, complete, reschedule, cancellation and no-show. Track actual times and room preparation/readiness, not just planned slots. |
| F10 | One patient may have multiple treatment cases. One case spans visits and specialty stages. Add doctor-directed stages dynamically or plan several at once, with optional prerequisites and multiple sessions. |
| F11 | Follow-up: doctor-directed interval and service/duration entered by reception; calculate earliest eligible local date and offer slot; preserve case and history. |
| F12 | WhatsApp ticket: patient name, booking number, date/day/time, type, specialty, doctor, room; wa.me link prefills text and staff sends manually; no API or proof of delivery. |
| F13 | Admin: doctors, schedules, breaks, exceptions, services, rooms, settings, users, audit. Disabling records preserves history; changing future availability flags affected appointments. |
| F14 | Internal notifications: request arrival, due/late patients, overruns, room updates, doctor absence, outstanding follow-ups; persisted, deduplicated, read state per staff member. |
| F15 | Durable SQLite/Turso data, shared across sessions; smart polling; admin-controlled demo reset, seeded data, backup/export/restore strategy, no JSON data files. |
| F16 | Vercel demo with authenticated staff and public request form reachable separately; test persistence across redeploy and cross-device workflow. |

## Routes
`/` demo introduction and links, `/login`, `/dashboard`, `/calendar`, `/operations`, `/requests`, `/queue`, `/patients`, `/patients/:id`, `/cases/:id`, `/admin/*`, `/book`. Do not add unauthenticated admin/reception auto-login. Demo access via supplied credentials or approved time-limited invite. Public booking is public only within the approved demo access model.

## Defaults (configurable, not clinical standards)
Africa/Cairo; 09:00–21:00 center hours; 5-minute grid; 15-minute late grace; 10-minute arrival guidance; 60-day search horizon; 3–5s visible-tab polling. Sample service duration/buffer in minutes: general 20/10, consultation 15/10, orthodontic follow-up 30/10, fitting 60/15, X-ray 15/5, endodontics 60/15, surgery 60/20, prosthodontics 45/15. Real center confirms all settings including sanitation. Actual room readiness requires manual confirmation; timer expiry is not clinical clearance.

## Excluded
Billing, finance, insurance, inventory, detailed clinical records, odontogram, prescriptions, medical diagnosis/triage automation, doctors' accounts, multi-branch, native app, WhatsApp API, payment integration. No real patients in this demo.

## Completion
See ACCEPTANCE_CRITERIA.md. Planning is agreed, implementation not started; settings and demo names/counts are proposed defaults.
