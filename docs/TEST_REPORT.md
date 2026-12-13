# Phase 1 test report

Date: 13 December 2026 (Africa/Cairo). Development branch: `feature/demo-v1`. Tested code: `5993498`.

This report records the initial Phase 1 gate. See the [closure review](PHASE_1_CLOSURE.md) for the later migration, native Impeccable, port and GitHub checks.

## Local verification

Windows, Node 24.16.0, npm 11.13.0, temporary SQLite files, Playwright Chromium 160.0.8195.19.

| Check | Status | Evidence |
|---|---|---|
| Clean Git checkout and `npm ci --no-audit --no-fund --prefer-offline` | PASS | Installed 407 packages from the committed lockfile in a fresh checkout on Windows. |
| `npm run setup` | PASS | Created a fresh SQLite file with the checked-in migration and fictional seed. |
| `npm run test:setup` | PASS | Applies the migration, seeds a file whose path contains spaces, and preserves an edit through repeat setup and reopening. |
| `npm run lint` | PASS | ESLint completed with zero warnings. |
| `npm run typecheck` | PASS | Strict TypeScript completed for server, packages, web and tests. |
| `npm test` | PASS | 3 unit tests for the role policy, validation and provider configuration. |
| `npm run test:integration` | PASS | 12 tests for seed integrity, migration checksums, direct SQL checks, cross-process contention, authorization, sessions, audit rollback and throttling. |
| `npm run build` | PASS | Prisma client and server workspaces compiled. Vite produced a production bundle. |
| `npm run test:e2e` | PASS | 2 browser tests for the Arabic staff sign-in, role display, credential error, reload, and logout. |
| `npm audit --audit-level=high` | PASS | Registry audit reported 0 vulnerabilities after the scoped `effect` override. |
| Development HTTP smoke | PASS | Started the Fastify and Vite development entry points from the checkout. Loaded `/login`, reached `/api/health` through the proxy, and verified a real Admin login response with an HttpOnly cookie. |
| GitHub Actions matrix | NOT RUN | Workflow configured. |
| Remote Turso and Vercel | NOT RUN | Requires an authorized preview and isolated credentials. |

The contention test starts two independent processes against one SQLite file and attempts competing SQL inserts inside the write-guard transaction. One reservation and its audit record commit. The overlap trigger rejects the other reservation and that process's audit row rolls back. The full application booking mutation is covered by the later scheduling gate.

Prisma's typed write surfaced the SQLite trigger rejection as a generic foreign-key error during the first run of the contention test. The passing probe uses parameterized SQL to check the trigger's actual rejection reason. Phase 2 will need typed application conflict handling inside the write-guard transaction.

The authentication suite runs against real Fastify and two independently opened SQLite connections. The Admin-only probe route exists only within tests. It verifies that the default access rule requires an active staff session and the Admin rule denies Reception. Login inputs cannot supply a role, and credentials and raw session tokens are absent from returned data and audit payloads.

## Impeccable sign-in review

The sign-in uses the Operate mode and the existing design baseline. A staff member signs in using a supplied username and password, sees the database-assigned role, and can end the session. The Arabic controls cover loading, validation errors, service errors and signed-in state. The native Impeccable launcher was unavailable after the Windows certificate revocation lookup failed earlier in this chat. The fallback used the installed guidance and direct inspection of rendered Playwright captures at 1280 × 720 and 320 × 640 CSS pixels.

Keyboard focus, touch submission, narrow-width overflow and the demo notice were checked. The checked colors on white reached 17.85:1 (main text), 7.58:1 (secondary text and the primary button), 6.47:1 (error text), 3.74:1 (focus outline) and 3.13:1 (input boundary). The whole-product accessibility audit, including 200% zoom across the operational surfaces, belongs to the later acceptance gate.

## Acceptance criteria

| IDs | Status | Evidence or pending scope |
|---|---|---|
| A01 | PASS | Local SQLite migration, fictional seed and durable edits verified through repeat setup and reopening. |
| A02 | PASS | Admin and Reception sessions, logout, restrictions and the server role gate verified. |
| A03 | NOT RUN | Six rooms, doctors, shifts, services and stored settings verified. Settings and service editing are pending. |
| A04–A07 | NOT RUN | Patient, intake and booking workflows are pending. |
| A08 | NOT RUN | The local database guard and two-writer rollback passed. The application-level contention acceptance case belongs to Phase 2. |
| A09–A18 | NOT RUN | Later operational and admin workflows are pending. |
| A19 | NOT RUN | Foundation checks and sign-in review passed. The whole-app visual, accessibility and end-to-end gate is pending. |
| A20–A24 | NOT RUN | Online acceptance is pending. |

## References

- Node 24 support and Vercel's runtime selection. [Node release schedule](https://nodejs.org/en/about/previous-releases) · [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- SQLite/Turso configuration, driver adapters and Fastify verification. [Prisma SQLite connector](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/sqlite) · [Fastify testing](https://fastify.dev/docs/latest/Guides/Testing/) · [Vercel Fastify routing](https://vercel.com/docs/frameworks/backend/fastify)
- SQLite write locking and the immediate transaction used by the local migration runner. [SQLite transaction behavior](https://sqlite.org/lang_transaction.html) · [better-sqlite3 transaction API](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md#transactionfunction---function)
- Password hashing uses scrypt with N=32768, r=8, p=3 and a random 16-byte salt. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
