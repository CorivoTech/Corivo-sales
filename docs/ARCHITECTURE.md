# Architecture

## Stack

React 18 · TypeScript 5 · Vite 6 · Tailwind CSS 3 · React Router 6 · Recharts 2 · React Hook Form + Zod · Lucide React · Node 22 HTTP API · `@supabase/supabase-js` · `pg` · Vitest.

## Production architecture

```
Frontend (React/TS, Vite)
  ↕ JWT (sessionStorage) + HTTPS
Production API (server/production.mjs)
  ↕ authenticateRequest() → user-scoped Supabase client + server RBAC + Zod
Supabase PostgreSQL (41 tables, RLS on all, constraints, RPC transactions)
Supabase Storage (private corivo-documents bucket, signed URLs)
  ↕ server-side adapters
AI provider | n8n | Zoho CRM | Microsoft Graph (Outlook/Calendar/Teams)
```

### Frontend layers
- `src/types` — single domain model shared with services.
- `src/lib/config.ts` — runtime mode detection (`supabase` production, `api` production, `local` dev, `unconfigured` production guard).
- `src/auth` — `AuthContext` (Supabase Auth or dev demo), centralized permission matrix.
- `src/data` — `DataContext` (production `/api/workspace` + `/api/mutate`, or dev localStorage/JSON backend), `storage.ts`, `seed.ts` (dev only).
- `src/services` — `scope.ts` (visibility), `analytics.ts` (all KPIs/charts/reports), `campaignScope.ts`.
- `src/components/ui` — reusable primitives, `DataTable`, `Modal`, `Toast`.
- `src/components/layout` — sidebar, topbar, shell with backend error banner.
- `src/pages` — 22 feature modules.

### Backend layers (`server/`)
- `lib/config.mjs`, `lib/logger.mjs`, `lib/http.mjs` — env parsing, secret redaction, structured JSON logs, CORS allowlist, security headers, rate limiting, error envelope.
- `lib/supabase.mjs` — admin client (JWT verification, audit inserts, public webhook ingestion) and user-scoped client (RLS enforced for all user operations).
- `lib/permissions.mjs` — server mirror of role/permission matrix.
- `lib/validation.mjs` — Zod schemas for core writes and website lead form.
- `lib/translate.mjs` — camelCase ↔ snake_case translation so all 22 existing UI modules work against normalized PostgreSQL without a frontend rewrite.
- `adapters/` — `ai.mjs`, `n8n.mjs`, `zoho.mjs`, `microsoft.mjs`, `storage.mjs`, `http-client.mjs` (timeouts, retries, honest status).
- `production.mjs` — REST endpoints, transaction RPCs, health/readiness, integration tests.
- `index.mjs` — development-only JSON backend (`npm run server:dev`).

### Database
`supabase/migrations/0001_initial_schema.sql` (normalized tables, FKs, check constraints, indexes), `0002_rbac_and_rls.sql` (RBAC seed, helper functions, RLS policies, private storage bucket), `0003_triggers_and_transactions.sql` (triggers, org immutability, auth profile trigger, transactional RPCs).

## Data flow (production)

1. User signs in via `/api/auth/login` → Supabase Auth verifies password, returns JWT.
2. Frontend sends JWT with every `/api/workspace` and `/api/mutate` request.
3. Backend verifies JWT with Supabase Auth, loads active `user_profiles`, checks role permission, validates input with Zod.
4. Query executes through a **user-scoped Supabase client**, so PostgreSQL RLS enforces org isolation and record ownership even if application checks are bypassed.
5. Multi-record business operations use `SECURITY DEFINER` RPCs with explicit permission checks, row locks and audit/notification writes in one transaction.
6. Audit log written; workspace refreshed from server. On failure, a visible backend error banner is shown and no fake success is persisted.

## Development vs production

| Aspect | Development (`VITE_API_URL`) | Production (`VITE_API_BASE_URL` + Supabase) |
|---|---|---|
| Auth | Seeded demo accounts | Supabase Auth only |
| Persistence | `server/data/db.json` / localStorage | PostgreSQL + RLS |
| Demo data | Present, clearly labelled | Never loaded |
| Startup guard | None | Aborts if Supabase unconfigured |
| Webhook / integrations | Unconfigured states | Real adapters with verified statuses |

## Known architectural limitations

- `/api/workspace` returns RLS-filtered datasets to preserve the existing 22 modules; paginated `/api/resources/:name` endpoints are provided for scaling high-volume tables before migrating the UI to them.
- Rate limiter is in-memory; use a shared store for multiple backend instances.
- Success toasts in pages are currently synchronous; conversion to awaited server confirmation is pending.
