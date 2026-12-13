# Local and Vercel deployment

## Environment contract (names illustrative; document actual implementation)
`APP_ENV=local|test|demo`, `DATABASE_MODE=sqlite|turso`, `DATABASE_URL=file:...` local only, `TURSO_DATABASE_URL=libsql://...`, `TURSO_AUTH_TOKEN=...`, `SESSION_SECRET=...` if implementation needs one, `DEMO_MODE=true|false`, `DEMO_RESET_ENABLED=false`, `DEMO_ADMIN_PASSWORD`, `DEMO_RECEPTION_PASSWORD`, `APP_ORIGIN`, `TZ=Africa/Cairo` (app explicitly uses timezone even if host differs). Test contact allowlist optional. Provide .env.example with placeholders only, gitignore secrets/db. No public DB tokens. Never assume Vercel tmp or process memory persists.

## Sequence
1. Verify actual current Node/Fastify/Vite/Prisma/libSQL compatibility and single-project Vercel routing with minimal read/write smoke spike. Use SQLite migrations generated locally, review SQL; follow current Prisma/Turso documented remote migration workflow with tracked ledger and checksums, including custom triggers. Prove transaction behavior remotely before feature release.
2. Use separate dedicated databases for local, test and shared demo; avoid preview branches touching shared demo DB by default. Create Turso database and scoped token only with user authorization. Verify free limits/current terms; no paid subscription without approval.
3. Connect GitHub repository to eligible Vercel project; commercial client demo may require Pro or other eligible plan (Hobby non-commercial only). Verify terms. Set correct root/build/install/runtime, API routes before SPA fallback, server env scoped to intended environment. Do not create accounts or expose secrets in output.
4. Apply reviewed remote migrations as explicit step, not each serverless invocation or unguarded build. Seed demo once explicitly, no auto-reset on deploy. Store migration history and verify idempotence. Configure auth and rate limits. Deploy preview; confirm direct deep links and public form reachability under approved access.
5. Run remote acceptance and two-device demo, record URLs only once deployed/verified. Do not mark ready if credentials, access, billing eligibility or transactions are unresolved. No production deployment without approval.

## Demo presentation
Open staff login on laptop, /book on mobile, submit fictional request, accept, show ticket preview, calendar drag, arrival/room, same-case transfer and follow-up; show admin settings. Authorized test contact only for real wa.me opening. Reset synthetic data before demo with explicit admin action; warn other users. Keep a known-good local fallback.

## Cost & portability
Local SQLite and open-source stack do not require database subscription. Turso free tier may fit demo, subject to current quota/terms. Vercel commercial usage may be paid; no guarantee of zero cost. Future migration to PostgreSQL needs provider-specific schema migration, data transfer, concurrency/security verification. Do not claim deployed until actual link exists.
