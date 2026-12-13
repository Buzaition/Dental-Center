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

Open [Staff sign-in](http://localhost:5173/login). The database defaults to `data/dental-center.db`. Setup applies checked-in migrations, then initializes the empty database with fictional data. Subsequent setup runs preserve existing records. Use the explicit local `db:migrate` command for migrations and `db:seed` for initial seeding when you manage those steps separately.

The Vite development server proxies same-origin `/api` requests to the loopback Fastify server. The default API port is 3000. Set `API_PORT` in `.env` if you need a different local API port. Use fictional patient and contact details for all demo activity.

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
