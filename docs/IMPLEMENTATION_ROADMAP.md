# Implementation roadmap — gated

| Phase | Deliverables | Exit gate |
|---|---|---|
| 0 | Read docs, inspect repo, list decisions, compatibility spike local/remote adapter and Vercel route, Impeccable install/init/shape | Proposed plan, dependency versions, risks and access blockers documented; local transaction proof; remote proof before online readiness |
| 1 | Monorepo, lint/typecheck, shared types, domain, migrations, constraints, seed, sessions/auth/roles, CI | Setup works from clean clone; DB and auth tests pass |
| 2 | Scheduling engine, transactional mutations, availability, idempotency, concurrency | Domain/integration/concurrency tests pass, no double booking |
| 3 | UI shell, patient search, inbox, booking drawer, dashboard, public form | End-to-end request-to-confirmation locally |
| 4 | Master calendar, day/week/month, drag/resize/create/undo, conflict feedback | Calendar acceptance and backend race tests pass |
| 5 | Cases, visits/stages/dependencies, queue/live operations, room ready, follow-up | Full multi-specialty journey passes |
| 6 | WhatsApp, notifications/polling, admin, settings/audit/reset/backup | Remaining functional + security acceptance pass |
| 7 | Impeccable critique/audit/harden/adapt/polish, responsive/RTL and E2E | Local acceptance verified; no critical/high defects |
| 8 | Authorized remote Turso migrations/seed, Vercel preview, remote concurrency/persistence | Online acceptance verified; verified URL and UAT guide |

Work in coherent commits; maintain docs/PROGRESS.md with phase, changes, commands/results, known blockers and next steps. Run relevant checks at each gate. If a gate is blocked by external access, finish independent local work but report the blocked gate; do not invent credentials or deploy. No scope expansion without approval. User can review between phases; do not require repetitive approvals for ordinary local implementation, but external writes, spending, secret changes, destructive reset and production promotion require explicit authorization.
