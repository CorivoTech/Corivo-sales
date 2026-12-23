# Production Readiness Matrix

Assessed 22 December 2026. Statuses: **Complete and verified**, **Configured but unverified**, **Credential required**, **External setup required**, **Implementation incomplete**, **Blocked**, **Not applicable**.

| Requirement | Status | Required Action | Owner | Evidence |
|---|---|---|---|---|
| React/TS frontend + 22 modules preserved | Complete and verified | None | Engineering | 37 tests pass, production build succeeds |
| Versioned PostgreSQL migrations (3 files, 41 tables) | Configured but unverified | Apply to Supabase staging via `npm run db:migrate` | Engineering | `supabase/migrations/*.sql`; no live DB available |
| Constraints, indexes, org IDs, soft delete | Configured but unverified | Verify on staging DB | Engineering | `0001_initial_schema.sql` |
| Transactional RPCs (convert, stage, approve) | Configured but unverified | Execute security tests on staging | Engineering | `0003_triggers_and_transactions.sql` |
| RLS policies on all tables + storage | Configured but unverified | Run 14 RLS test cases | Engineering + Security | `0002_rbac_and_rls.sql`, `docs/RLS_SECURITY_MODEL.md` |
| Production API server (auth, RBAC, validation, audit) | Configured but unverified | Deploy backend + live auth test | Engineering | `server/production.mjs`; startup guard verified |
| Supabase Auth login/logout/reset | Credential required | Create Supabase project, enable Email provider | Owner | `PRODUCTION_CREDENTIALS_INVENTORY.md` |
| Initial founder provisioning | Credential required | Run `npm run admin:provision` | Owner | `scripts/provision-admin.mjs` (no default password) |
| Frontend connected to production API | Configured but unverified | Set `VITE_*` build env + deploy | Engineering | `src/data/DataContext.tsx`, `src/auth/AuthContext.tsx` |
| No JSON/localStorage fallback in production | Complete and verified | None | Engineering | Startup abort test + `APP_MODE=unconfigured` guard |
| Private file storage (upload/download/delete) | Configured but unverified | Verify bucket & storage policies on staging | Engineering | `server/adapters/storage.mjs`, `0002` storage policies |
| AI provider adapter | Credential required | Provide `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` | Owner | `server/adapters/ai.mjs`; honest NOT_CONFIGURED state |
| n8n adapter & signed webhooks | Credential required | Provide `N8N_BASE_URL`, `N8N_WEBHOOK_SECRET` | Owner | `server/adapters/n8n.mjs`, HMAC test |
| Zoho CRM adapter | Credential required | Provide Zoho OAuth app credentials | Owner | `server/adapters/zoho.mjs` |
| Microsoft Outlook/Calendar/Teams adapters | Credential required | Azure app registration + Graph consent | Owner | `server/adapters/microsoft.mjs` |
| Website lead form endpoint | Configured but unverified | Configure org ID & rate limit in production | Engineering | `POST /api/webhooks/website-lead` with Zod + honeypot |
| Telephony integration | Implementation incomplete | Confirm provider and API capability | Owner + Engineering | Not implemented pending provider selection |
| Health & readiness endpoints | Configured but unverified | Verify against live DB | Engineering | `/api/health`, `/api/health/ready` |
| Structured logging + secret redaction | Complete and verified | Configure log aggregation | Engineering | `server/lib/logger.mjs`, unit tests |
| Rate limiting & security headers | Complete and verified | Use shared store for multi-instance | Engineering | Unit test, `vercel.json` |
| Backup & recovery | External setup required | Enable Supabase backups per plan | Owner | `docs/BACKUP_AND_RECOVERY.md` |
| Hosting / domain / HTTPS / CORS | External setup required | Configure Vercel + backend host + DNS | Owner | `vercel.json`, `server/Dockerfile` |
| Dependency vulnerability audit | Implementation incomplete | Upgrade `react-router-dom` → 7.18.8 and `zod` → 4.6.7 (major versions), then re-run `npm audit` and full test suite | Engineering | `npm audit --omit=dev`: 2 high, 1 moderate open |
| E2E tests against live Supabase | Blocked | Requires credentials + staging project | Engineering | Dev-mode E2E previously verified |
| Client optimistic success toasts | Implementation incomplete | Await server confirmation before toast | Engineering | See `PRODUCTION_SECURITY_CHECKLIST.md` |

## Current overall status

**Backend implemented, external configuration pending.** No production Supabase project, hosting, or integration credentials have been supplied, so live database, auth, RLS, storage and integration verification cannot be performed yet. Do not deploy to production until the credential-required and external-setup rows are resolved and verified on staging.
