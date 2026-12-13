# Dental Center — Codex starter documentation

This is a planning and implementation handoff, **not a working application**. No repository, credentials, database, or deployment has been created. The intended result is a functional V1 online demo for six dental rooms and one reception.

## Start on Windows (CMD or PowerShell)
1. Extract this folder to your chosen project path. Open a terminal there and initialize Git if it is a new repo: `git init`.
2. Install a compatible Node LTS release (the agent must verify the package/runtime requirements). From the project root run `npx impeccable install`, review any requested hook permissions, then reopen Codex.
3. Open this folder in Codex. Use `$impeccable init` if the installed skill supports it; keep existing product context, reconcile rather than overwrite it.
4. Paste the contents of MASTER_PROMPT.md into Codex. Work through the roadmap and gates. The agent must create the actual npm scripts and code.
5. Once implemented, local target commands: `npm ci`, `npm run setup`, `npm run dev`. For first scaffold the agent uses `npm install` to produce a lockfile. `setup` must be safe and non-destructive; reset is a separate explicit command.

## Files
- PRODUCT.md / DESIGN.md / AGENTS.md — product, UI and agent instructions.
- docs/PRD.md — scope and requirements.
- docs/ARCHITECTURE.md / DATABASE_SCHEMA.md / BUSINESS_RULES.md / SCHEDULING_ENGINE.md — technical contracts.
- docs/WORKFLOWS.md / CALENDAR.md / API_SPECIFICATION.md — interactions and transport.
- docs/SECURITY.md / TEST_PLAN.md / ACCEPTANCE_CRITERIA.md — quality and safety.
- docs/IMPLEMENTATION_ROADMAP.md / DEPLOYMENT.md / REFERENCES.md — sequencing, Vercel and sources.
- MASTER_PROMPT.md — single entry prompt for Codex.

## Local vs online
SQLite file locally, Turso/libSQL remotely, same API and domain. Vercel writable temporary storage is not persistent. Commercial client demonstrations need an eligible Vercel plan; free service availability and limits are not guaranteed. Do not create subscriptions automatically. See docs/DEPLOYMENT.md.
