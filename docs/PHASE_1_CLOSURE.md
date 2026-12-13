# Phase 1 closure review

13 December 2026 · `feature/demo-v1` · [Draft pull request #1](https://github.com/Buzaition/Dental-Center/pull/1)

## Windows migration and Prisma history

The original Windows wrapper passed a SQLite URL produced by Node's `pathToFileURL()` to Prisma ORM 7.10.1. For a drive-letter path that yields `file:///C:/…`, with spaces encoded as `%20`. The native schema engine failed before it could apply the SQL. With engine stderr logging enabled, the reproduction returned `Failed to open SQLite database. The specified path is invalid. (os error 161)`. In the same diagnostic run, `file:C:/…/native windows.sqlite` applied the identical checked-in SQL to a fresh file. The supported application setup keeps the existing local SQL runner and passes it a filesystem path, avoiding Prisma CLI URL translation. [Prisma SQLite documentation](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/sqlite)

| Verification | Result |
|---|---|
| Ordering and checksum | PASS. Migrations apply by sorted directory name. SHA-256 covers UTF-8 SQL with normalized line endings. Tests exercise reverse creation order, LF/CRLF equivalence, and rejection of a modified applied file. |
| Idempotency | PASS. Running setup and the migration runner again preserved existing records and returned no pending steps for matching history. |
| Transactional behavior | PASS. The runner uses a SQLite immediate transaction. A failing later migration rolled back a preceding new table and its ledger row in the same batch. The runner also checks foreign keys before committing. |
| Prisma compatibility | PASS on disposable files. The two runners produced the same application schema, including custom triggers and indexes. After comparing the schemas and migration checksum, `prisma migrate resolve --applied 20261213000100_phase_one_foundation` successfully baselined a runner-managed copy. Prisma `migrate status` was current and `migrate deploy` had zero pending steps. |
| libSQL compatibility | PASS on an embedded file. The checked-in SQL applied through `@libsql/client`, with 19 triggers installed and no foreign key violations. Prisma's libSQL adapter verified the guard and foreign keys, committed one guarded audit write, and rolled back a second. |

The local runner owns `schema_migrations`. Prisma Migrate owns `_prisma_migrations`. The ledgers are distinct. The local runner rejects databases that contain a Prisma ledger, and a deliberate move to Prisma Migrate requires a verified baseline on a copy before changing ownership. Keep the original SQL and checksums intact. Hosted Turso migration, HTTP transaction behavior and multi-client concurrency still require an authorized remote test. The hosted runtime continues to require the libSQL adapter and Turso credentials. [Prisma baselining workflow](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/baselining) · [Prisma Turso migration guidance](https://www.prisma.io/docs/v7/prisma-orm/add-to-existing-project/sqlite)

## Impeccable

The installed skill is 4.13.11 and its pinned engine is 0.1.46. The original MSYS shell resolved `HOME` to `/home/Abuzaid` and looked for the engine under that cache. Its download attempt used Schannel curl, which returned `CRYPT_E_REVOCATION_OFFLINE (0x80092013)`. The Windows-native launcher at `%USERPROFILE%/.agents/skills/impeccable/scripts/impeccable.cmd` found the engine at `%USERPROFILE%/.impeccable/bin/0.1.46/impeccable.exe`. The binary matched the skill's pinned SHA-256 and the Windows launcher probe exited 0.

- Native `doctor --json` resolved the approved root product and design documents, the web platform, and five inheriting workspaces. It reported design-document length, missing recognized headings for colors, typography and components, and workspace inheritance. The approved document contents stayed intact.
- Native `hooks status` reported the design hook enabled and `.agents` wired. The Codex user hook manifest contains Impeccable `PostToolUse` and `Stop` entries. The project records local consent and shared comp-first preference. No ignores were configured. This verifies registration, while this review's design evidence comes from the manual native runs.
- Native source detection exited 0 with no primary findings. Direct URL scans timed out during navigation. Native detection attached to the running Chromium sign-in via CDP exited 0 and returned zero findings at both 1280 × 720 and 320 × 640 CSS pixels. These checks cover the sign-in surface. [Impeccable doctor](https://impeccable.style/docs/doctor/)

## Local development

| Interface | URL |
|---|---|
| Staff sign-in | [http://localhost:5173/login](http://localhost:5173/login) |
| Fastify loopback health | [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health) |
| Health through Vite | [http://localhost:5173/api/health](http://localhost:5173/api/health) |

The local smoke test occupied port 5173 and confirmed that a second Vite instance rejected the collision. It signed in, reloaded, and signed out through the documented development URL. The browser received an HttpOnly, SameSite=Strict cookie scoped to `/api`. External-origin login received 403 and the external-origin preflight received no CORS allow headers. The initial smoke launched its collision probe before loading the page, which invalidated Vite's dependency cache. Moving the collision probe after the browser checks verified the standard single-server startup without adding optimizer settings.

## Quality gate

- Local setup and repeat setup, lint, strict typecheck, production build, three unit tests, 14 integration tests and two browser tests passed. Test and diagnostic database files were isolated from the app's normal database.
- Tracked-path and branch-history checks covered credentials, database files, personal data and generated artifacts. The branch contains fictional seed inputs and test fixtures. Real passwords and provider credentials come from the environment.
- Windows and Ubuntu completed successfully on both push and pull-request workflows for the first closure revision. GitHub records the results for the current draft head on its checks tab. The draft targets `main`. [Push run](https://github.com/Buzaition/Dental-Center/actions/runs/49134920084) · [Draft PR checks](https://github.com/Buzaition/Dental-Center/pull/1/checks)
- Hosted Turso/Vercel, the full product accessibility audit, and Phase 2 booking behavior remain later gates. Phase 2 requires owner approval.
