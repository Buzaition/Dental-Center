# Implementation progress

## Phase 1 · Foundation

Development branch: `feature/demo-v1`. The approved product and business rules remain in the original specification files.

**Gate passed locally.** A clean Windows checkout installed from the lockfile, ran setup and the full Phase 1 suite, and signed in through the same-origin development server. GitHub-hosted CI and online verification remain pending. [Test report](TEST_REPORT.md)

- The npm workspace separates the React/Vite web app, Fastify API, domain and application services, Prisma persistence, and Zod contracts. Node 24.16.0 and npm 11.13.0 are the local/CI versions.
- SQLite setup applies the checked-in migration inside an immediate transaction, records its SHA-256 checksum, and writes fictional records through Prisma. The database stores UTC instants as integer milliseconds and Cairo schedule times as local dates and minute-of-day values.
- The first seed creates six fixed rooms, twelve fictional doctors, 72 weekly shifts, 24 services, 120 patients, 40 cases, 180 appointments, 15 pending requests and three staff accounts. Proposed center defaults are stored as database settings. Seed passwords come from three distinct environment values.
- Fastify exposes staff login, session inspection and logout. All routes require staff access unless explicitly public. Server-side role checks use the current user row. The auth service depends on a transaction-bound interface. Session mutations and sanitized audit rows commit together.
- The Arabic RTL sign-in and account state are the first browser surface. Impeccable's installed product context and craft guidance informed the layout. The build uses the approved clinical palette and IBM Plex Sans Arabic source files licensed under OFL-1.1. The intake and reception workspace are later phases.
- GitHub Actions has a Windows and Linux matrix for clean install, setup, lint, typecheck, unit/integration tests, build and Chromium tests. See the [test report](TEST_REPORT.md) for local execution evidence.

### Decisions and follow-up

- Prisma generated the base migration SQL. Its Windows migration command returned a schema-engine error when applying the migration to a new file. Local setup uses the same SQLite driver underlying the Prisma adapter to apply the reviewed SQL. The application uses Prisma for data access. Create subsequent migrations as new ordered directories and preserve the checksums of applied migrations.
- The local better-sqlite3 and hosted libSQL adapter paths are explicit. Hosted config requires Turso credentials and HTTPS and rejects local SQLite. The documented single-project, same-origin Vercel topology and hosted transaction behavior still need an authorized preview test.
- The pinned Prisma CLI uses an npm override for `effect` 3.22.6 to address a high-severity transitive advisory. Keep the pin under review with future Prisma upgrades. [GitHub security advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)
- Scheduling services, application-level booking concurrency, and all later phases remain pending. [Roadmap](IMPLEMENTATION_ROADMAP.md)
