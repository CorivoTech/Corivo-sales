# Deployment Guide

Environments must be isolated: development (demo JSON backend), staging (separate Supabase project + safe test records), production (separate Supabase project + real employee/business data). Never share credentials across environments.

## Frontend (Vercel-compatible)

`vercel.json` configures the Vite build (`npm run build`, output `dist`), SPA rewrites and security headers.

Build variables (public): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`. **Do not set `VITE_API_URL` in production.**

## Backend (container / Node host)

`server/Dockerfile` builds a minimal Node 22 Alpine image running `node server/production.mjs` on port 3001 with a `HEALTHCHECK` against `/api/health/ready`.

```bash
docker build -f server/Dockerfile -t corivo-sales-api .
docker run -p 3001:3001 --env-file <secure-env-file> corivo-sales-api
```

Runtime secrets (server only): `NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `APP_BASE_URL`, `API_BASE_URL`, `CORS_ALLOWED_ORIGINS`, plus optional integration secrets.

## Database

```bash
export DATABASE_URL="postgresql://..."
npm run db:migrate -- --dry-run
npm run db:migrate
npm run admin:provision -- --email=... --organization-name=... --confirm-provision
```

See `PRODUCTION_SETUP_GUIDE.md` for the complete ordered procedure, and `BACKUP_AND_RECOVERY.md` for backup expectations.

## Domain, TLS, CORS, redirects

- HTTPS on both `APP_BASE_URL` and `API_BASE_URL`.
- `CORS_ALLOWED_ORIGINS` must list the exact frontend origin.
- Configure Supabase Auth Site URL and redirect URLs; configure OAuth callback URLs for Zoho/Microsoft when enabled.
- Configure n8n webhook URLs pointing to your API.

## Deployment verification (no live deployment performed)

1. `GET /api/health` → 200; `GET /api/health/ready` → 200 only when PostgreSQL responds.
2. `npm run check:env` and `npm run check:integrations` on the host.
3. Founder login via Supabase Auth; verify no demo records exist.
4. Create/read/update a lead; verify persistence after refresh and backend restart.
5. Verify unauthorized API requests return 401/403 and RLS test cases pass on staging.

No production deployment or irreversible production change has been executed; hosting and credentials await owner provisioning.
