# Dental Center V1

An Arabic RTL demo for the reception desk of a single-branch dental center. The Phase 1 application provides staff sign-in and sign-out backed by local SQLite. The approved workflows and subsequent phases are in the [implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md).

## Local setup

Use Node.js 24.16.0 and npm 11.13.0. In PowerShell from the repository root:

```powershell
npm.cmd ci
Copy-Item .env.example .env
```

Set three distinct passwords of at least 16 characters in `.env` for the fictional staff accounts:

| Username | Role | Password variable |
|---|---|---|
| `admin` | Admin | `DEMO_ADMIN_PASSWORD` |
| `reception` | Reception | `DEMO_RECEPTION_PASSWORD` |
| `reception2` | Reception | `DEMO_RECEPTION_2_PASSWORD` |

```powershell
npm.cmd run setup
npm.cmd run dev
```

Setup applies the checked-in migrations and initializes the empty `data/dental-center.db` with fictional data. Subsequent setup runs preserve existing records. Use `npm.cmd run db:migrate` and `npm.cmd run db:seed` when you manage those steps separately.

- Staff sign-in runs at [http://localhost:5173/login](http://localhost:5173/login). Vite uses strict port 5173 and exits if the port is occupied.
- Fastify listens on `127.0.0.1:3001`. Check it directly at [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health) or through Vite at [http://localhost:5173/api/health](http://localhost:5173/api/health).
- Use `localhost:5173` for browser sessions. The frontend calls `/api` on the same origin through Vite. Fastify checks `APP_ORIGIN` for login and other unsafe requests, and session cookies are scoped to `/api`. Cross-origin browser access is disabled.

Use fictional patient and contact details for all demo activity.

## Verification

```text
npm run test:setup
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
```

The automated tests, including the setup check, use isolated temporary databases. See [progress](docs/PROGRESS.md) and [test results](docs/TEST_REPORT.md) for the verified scope and remaining gates.
