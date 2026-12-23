# Corivo Sales

Production-grade Sales Management & Business Development Platform for Corivo Tech.

## Current status

**Backend implemented, external configuration pending.** The application includes a complete React/TypeScript frontend (22 modules), versioned PostgreSQL migrations with RLS, a Supabase-authenticated production Node API, private file storage adapters, integration adapters, operational scripts and deployment configuration.

No Supabase project, hosting account or third-party credentials have been supplied. The production backend **refuses to start** without Supabase credentials and the production build displays a configuration error rather than falling back to demo data. Development/demo mode remains available locally with the JSON backend.

## Quick start (development / demo)

```bash
npm install
npm run dev:all     # backend API on 3001 + frontend on 5173
```

`.env.local` sets `VITE_API_URL=http://127.0.0.1:3001` for the development JSON backend. Sign in with any clearly labelled **Demo account** (password `demo1234`), starting with **Rania Corivo (Founder / CEO)**.

## Production setup

See **[docs/PRODUCTION_SETUP_GUIDE.md](docs/PRODUCTION_SETUP_GUIDE.md)** and **[docs/PRODUCTION_CREDENTIALS_INVENTORY.md](docs/PRODUCTION_CREDENTIALS_INVENTORY.md)** for the complete credential list and step-by-step activation.

```bash
npm run check:env              # validate environment (never prints secrets)
npm run check:integrations     # read-only connection checks
npm run db:migrate -- --dry-run
npm run db:migrate
npm run admin:provision -- --email=... --organization-name=... --confirm-provision
npm run typecheck && npm test && npm run build
```

## Architecture

```
React/TS frontend (Vite, Tailwind, Zod/RHF, Recharts)
  ↓ JWT (Supabase Auth)
Production Node API (server/production.mjs)
  ↓ auth verification + server RBAC + Zod validation + audit
Supabase PostgreSQL (RLS on all 41 tables) + private Storage
  ↓
Integration adapters (AI, n8n, Zoho, Microsoft/Outlook/Calendar/Teams)
```

Development mode uses `server/index.mjs` + `server/data/db.json`; this path is disabled in production builds.

## Verification

- `npm run typecheck` — pass
- `npm test` — 37/37 pass
- `npm run build` — pass
- `npm run check:env` — correctly reports missing production credentials (exit 2)
- `npm run check:integrations` — reports honest `NOT_CONFIGURED` states
- Production startup guard — aborts with structured error when Supabase is unconfigured

## Documentation

| Document | Purpose |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, data flow, extension points |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Normalized schema & migrations |
| [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Production API & data-layer contracts |
| [AUTHENTICATION_AND_PERMISSIONS.md](docs/AUTHENTICATION_AND_PERMISSIONS.md) | Supabase Auth + RBAC |
| [RLS_SECURITY_MODEL.md](docs/RLS_SECURITY_MODEL.md) | Table policies, storage & security tests |
| [INTEGRATIONS.md](docs/INTEGRATIONS.md) | Server-side adapters |
| [AUTOMATION_WORKFLOWS.md](docs/AUTOMATION_WORKFLOWS.md) | Workflows & n8n |
| [ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md) | Variables |
| [PRODUCTION_SETUP_GUIDE.md](docs/PRODUCTION_SETUP_GUIDE.md) | Activation steps |
| [PRODUCTION_CREDENTIALS_INVENTORY.md](docs/PRODUCTION_CREDENTIALS_INVENTORY.md) | Every required credential |
| [PRODUCTION_READINESS_MATRIX.md](docs/PRODUCTION_READINESS_MATRIX.md) | Readiness checklist |
| [PRODUCTION_SECURITY_CHECKLIST.md](docs/PRODUCTION_SECURITY_CHECKLIST.md) | Security findings |
| [DATA_MIGRATION_GUIDE.md](docs/DATA_MIGRATION_GUIDE.md) | JSON → PostgreSQL |
| [BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md) | Backups & restore |
| [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Vercel + backend container |
| [TESTING_GUIDE.md](docs/TESTING_GUIDE.md) | Test inventory |
| [FEATURE_AUDIT.md](docs/FEATURE_AUDIT.md) | Functional audit |
| [IMPLEMENTATION_PROGRESS.md](docs/IMPLEMENTATION_PROGRESS.md) | Progress & blockers |
