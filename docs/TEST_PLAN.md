# Test plan

Use isolated temp SQLite files per test suite and a separate remote Turso test DB with explicit credentials. Never run destructive tests against shared client demo. Injectable clock, deterministic seed; avoid fixed date flakiness. CI local tests required, remote parity tests required before online readiness; no fake PASS.

| Suite | Minimum scenarios |
|---|---|
| Domain/unit | half-open overlaps; room buffer vs doctor/patient; shifts/breaks/exception; horizon; fixed specialty; earliest order; DST/UTC; month-end follow-up; DAG cycles; allowed/invalid state transitions; queue order; version/idempotency |
| SQLite integration | migrations from empty and update; FK/check/trigger; raw overlapping insert/update blocked; acceptance atomic rollback; request duplicate; create/move/resize/cancel/undo; current occupancy; case closure; seed integrity; restart persistence; backup/restore |
| Concurrency | separate DB clients/processes contend for same slot and same request; exactly one winner; failed operation leaves no orphan; reschedule vs create; master schedule update vs booking; room start contention; retry and stale versions |
| Turso parity | apply migrations including triggers; transactional tests with two independent clients; rollback; remote write visibility; restart/redeploy persistence; no local fallback; validate adapter limitations |
| API/security | role matrix; unauthenticated requests; public create-only; malformed/rate-limited/idempotent inputs; shared phone; CSRF; session expiration/logout; no PII/secret leakage; demo reset authorization |
| Playwright | phone/public form → staff inbox → accept → WhatsApp preview → arrive/start/complete/ready → internal transfer → follow-up → case closure; walk-in; cancel/no-show; admin schedule management |
| Calendar E2E | pointer drag, cross-day, resize, drag-create, click-create; wrong specialty/blocked time/buffer; backend race; original restore; undo success/conflict; keyboard/touch alternatives; RTL scrolled/zoomed view |
| Realtime | two browser contexts; visible polling target; reconnect/refocus; deduplicated notifications; no focus/draft loss; stale state shown |
| UX | Arabic typography, responsive 320px form and desktop/tablet, focus/contrast/zoom, error/empty/loading states, reduced motion, Impeccable critique/audit |
| Deployment smoke | direct route refresh, API same-origin, cookies HTTPS, protected admin, public form on phone, persistent remote DB after redeploy, tested preview links |

Record command, environment, date, result, evidence and unresolved limitations in docs/TEST_REPORT.md. No test report fabricated. If external credentials unavailable mark remote checks NOT RUN and online release blocked.
