# Production Setup Guide

Follow these steps in order. No real secrets are committed to the repository. See `PRODUCTION_CREDENTIALS_INVENTORY.md` for every variable.

## 1. Create service accounts

1. **Supabase** — create an organization and project for Corivo Sales (separate projects for staging and production). Note the region, database password and project reference.
2. **Hosting** — choose hosting for the frontend (Vercel is configured via `vercel.json`) and backend (`server/Dockerfile` for any container host, e.g. Render/Fly/Railway). HTTPS is mandatory.
3. **Optional providers** — OpenAI/Anthropic, n8n, Zoho CRM, Microsoft Entra ID (Azure Portal). Only create these when you intend to activate those integrations.

## 2. Obtain Supabase credentials

In Supabase project **Settings → API**:
- Project URL → `SUPABASE_URL` and `VITE_SUPABASE_URL`
- anon/public key → `SUPABASE_ANON_KEY` and `VITE_SUPABASE_ANON_KEY`
- service_role key → `SUPABASE_SERVICE_ROLE_KEY` (**server only**)

In **Settings → Database**:
- Connection string (URI) → `DATABASE_URL` (use the pooler/Session or Transaction connection string appropriate for your host)

## 3. Configure the database & run migrations

```bash
export DATABASE_URL="postgresql://..."
npm run db:migrate -- --dry-run
npm run db:migrate
```

Migrations in `supabase/migrations/`:
- `0001_initial_schema.sql` — normalized tables, constraints, indexes, RBAC tables.
- `0002_rbac_and_rls.sql` — 6 roles, 55 permissions, RLS helper functions, SELECT/INSERT/UPDATE/DELETE policies, private storage bucket and object policies.
- `0003_triggers_and_transactions.sql` — `updated_at`, organization immutability, auth-user profile trigger, transactional RPCs (`convert_lead_to_opportunity`, `move_opportunity_stage`, `approve_proposal`).

`schema_migrations` tracks applied versions. Destructive statements require `--confirm-destructive` after manual review. Never edit production schema manually instead of migrating.

## 4. Enable authentication

In Supabase **Authentication → Providers**: enable Email. Configure the site URL (`APP_BASE_URL`) and redirect URLs for password reset. Enforce strong password policy in Supabase Auth settings (minimum length, breach protection). Disable public signups if you want invitation-only onboarding; the `0003` auth trigger does not auto-create admin profiles.

## 5. Configure storage

Migration `0002` creates private bucket `corivo-documents` with a 20 MB limit and allowed MIME types. Verify the bucket exists and is **not public**. Object paths must begin with the organization UUID.

## 6. Verify RLS

Run the 14 test cases in `docs/RLS_SECURITY_MODEL.md` against staging using two distinct organizations and at least Founder, Sales Manager, Sales Executive and Sales Operations Admin accounts. Do not proceed to production until all pass.

## 7. Provision the initial administrator

```bash
export SUPABASE_URL="https://<ref>.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="..."
export DATABASE_URL="postgresql://..."
export APP_BASE_URL="https://sales.corivo.com"

npm run admin:provision -- --email=founder@corivo.com --organization-name="Corivo Tech" --first-name=... --last-name=... --confirm-provision
```

This creates the auth user **without a password** and emails a secure recovery link so the founder sets their own password. It assigns `founder` role, creates the organization if needed, and writes an audit entry. No universal default password exists.

## 8. Optional integrations

- **AI:** set `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` (and optional `AI_BASE_URL`) in backend secrets; verify with `POST /api/integrations/ai/test`.
- **n8n:** set `N8N_BASE_URL`, `N8N_WEBHOOK_SECRET`, optional `N8N_API_KEY`; verify with `POST /api/integrations/n8n/test`. Sign outbound webhooks with the shared secret.
- **Zoho CRM:** register a self-client OAuth app in Zoho Developer Console, set `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REDIRECT_URI`, `ZOHO_ORGANIZATION_ID`; authorize via `/api/integrations/zoho/authorize` (helper exposed in `server/adapters/zoho.mjs`) and verify with `test`.
- **Microsoft / Outlook / Calendar / Teams:** register an app in Azure Portal, grant least-privilege Graph scopes (`Mail.Send`, `Calendars.ReadWrite`, `ChannelMessage.Send`, `offline_access`), configure redirect URI, set `MICROSOFT_*`, `EMAIL_PROVIDER`, `EMAIL_FROM_ADDRESS`; verify with `POST /api/integrations/microsoft/test`.

Every integration starts as `NOT_CONFIGURED` and only reports `CONNECTED` after a successful read-only connection test.

## 9. Set environment variables

Use `docs/PRODUCTION_CREDENTIALS_INVENTORY.md` and `.env.example`. Configure frontend build env (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`) and backend runtime env (all server secrets) separately in your hosting providers. **Never set `VITE_API_URL`, `ALLOW_DEMO_SEED` or `ALLOW_ADMIN_PROVISIONING` in production.**

## 10. Verify configuration and deploy

```bash
npm run check:env
npm run check:integrations
npm run typecheck
npm test
npm run build
```

Deploy:
```bash
# Frontend (Vercel): build command `npm run build`, output `dist`, rewrites in vercel.json
# Backend (container): docker build -f server/Dockerfile -t corivo-sales-api .
#                      docker run -p 3001:3001 --env-file <secure-env> corivo-sales-api
```

## 11. Run production checks

1. `GET https://api.corivo.com/api/health` → `{ status: "ok" }`.
2. `GET https://api.corivo.com/api/health/ready` → `200 ready` (checks real DB). If DB is down, returns `503 not_ready`.
3. Sign in as the provisioned founder; confirm dashboard metrics are empty/real (no demo records).
4. Create a test lead, verify it persists after reload and appears in `/api/workspace`.
5. Confirm demo accounts are hidden on the login screen.
6. Run `npm run check:integrations` and confirm no service falsely reports CONNECTED.
