# Production Credentials Inventory

This is the single authoritative list of every credential and configuration value needed to operate Corivo Sales in production. **No real secret values are stored in this repository.** Store actual secrets in your hosting provider's encrypted environment-variable system or a secrets manager. Use separate values for development, staging and production.

Validation commands:
```bash
npm run check:env              # static configuration check (never prints secrets)
npm run check:integrations     # read-only connection checks
```

## 1. Mandatory production credentials

| Service | Credential / Setting | Required? | Where to obtain it | Where to configure it | Validation |
|---|---|---|---|---|---|
| Core application | `NODE_ENV=production` | Yes | Set by host | Host env | Backend refuses startup without Supabase config |
| Core application | `APP_BASE_URL` | Yes | Your domain, e.g. `https://sales.corivo.com` | Host env (frontend + backend) | `check:env` URL check; OAuth redirects |
| Core application | `API_BASE_URL` | Yes | Your API origin, e.g. `https://api.corivo.com` | Frontend build env + backend env | `check:env` URL check |
| Core application | `CORS_ALLOWED_ORIGINS` | Yes | Same as `APP_BASE_URL` | Backend env | CORS preflight from frontend |
| Supabase | `SUPABASE_URL` | Yes | Supabase project Settings → API (Project URL) | Backend env | `check:env`, `/api/health/ready` |
| Supabase | `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY` | Yes | Supabase project Settings → API (anon/public key) | Frontend build env (`VITE_`) and backend env | Anonymous key JWT verifies with Supabase Auth |
| Supabase | `SUPABASE_SERVICE_ROLE_KEY` | Yes (**server only**) | Supabase project Settings → API (service_role key) | Backend env / Edge Function secrets **only** | `check:env`; never present in `dist/` |
| Database | `DATABASE_URL` | Yes | Supabase project Settings → Database (connection string; use pooler for serverless) | Backend env / migration runner | `npm run db:migrate -- --dry-run` |
| Authentication | Supabase Auth email provider | Yes | Supabase Authentication → Providers → Email | Supabase dashboard | Sign-in + password reset email received |

> Public vs secret: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are browser-safe public values protected by RLS. `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, and every `*_API_KEY`/`*_SECRET` are **secret** and must never carry a `VITE_` prefix or enter `dist/`.

## 2. Optional integration credentials

| Service | Credential / Setting | Required? | Where to obtain it | Where to configure it | Validation |
|---|---|---|---|---|---|
| AI provider | `AI_PROVIDER` (`openai` / `anthropic` / `openai-compatible`), `AI_MODEL`, `AI_API_KEY`, optional `AI_BASE_URL` | Optional | OpenAI / Anthropic / compatible provider console | Backend env (server only) | `npm run check:env`, `POST /api/integrations/ai/test` |
| n8n | `N8N_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_API_KEY` | Optional | Your n8n instance / API settings | Backend env (server only) | `POST /api/integrations/n8n/test` |
| Zoho CRM | `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REDIRECT_URI`, `ZOHO_ORGANIZATION_ID` | Optional | Zoho Developer Console (self-client OAuth) | Backend env + Zoho authorized redirect | `POST /api/integrations/zoho/test` after OAuth |
| Microsoft identity | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID`, `MICROSOFT_REDIRECT_URI` | Optional | Azure Portal → App registrations | Backend env + Azure redirect URI | `POST /api/integrations/microsoft/test` after consent |
| Outlook / Email | `EMAIL_PROVIDER=microsoft-graph`, `EMAIL_FROM_ADDRESS` (plus Microsoft creds above, Mail.Send permission) | Optional | Microsoft 365 admin / Graph permissions | Backend env | `POST /api/integrations/microsoft/test` |
| Microsoft Calendar | Microsoft creds above with `Calendars.ReadWrite` | Optional | Azure Portal | Backend env | Graph `/me` test + calendar consent |
| Microsoft Teams | Microsoft creds above with `ChannelMessage.Send` | Optional | Azure Portal | Backend env | Graph `/me` test + Teams consent |
| Telephony | Provider-specific (not implemented pending provider selection) | Optional | TBD | TBD | N/A |

## 3. Deployment configuration

| Setting | Purpose | Where |
|---|---|---|
| `PORT`, `HOST` | Backend listen port / bind address (default 3001, 0.0.0.0) | Backend host env |
| `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS` | Sliding-window request limit per IP | Backend host env |
| `vercel.json` | Frontend SPA rewrites + security headers | Repository (committed) |
| `server/Dockerfile` | Backend container definition | Repository (committed) |
| Domain DNS + TLS | HTTPS for `APP_BASE_URL` and `API_BASE_URL` | DNS / hosting provider |

## 4. Business configuration

| Setting | Purpose | Where |
|---|---|---|
| Organization name, currency, timezone | Org record in `public.organizations` | Provisioned via `scripts/provision-admin.mjs`, editable in Settings |
| Roles & permissions | Seeded in `public.roles`, `permissions`, `role_permissions` by migration `0002` | Database (migrations) |
| Initial founder account | `scripts/provision-admin.mjs` (password set via emailed recovery link) | Admin-run script |

## 5. Development-only variables

| Setting | Purpose | Restriction |
|---|---|---|
| `VITE_API_URL` | Points dev frontend at `server/index.mjs` JSON backend | **Never set in production**; development only |
| `ALLOW_DEMO_SEED` | Allows demo seeding in dev | Ignored/refused in production |
| `ALLOW_ADMIN_PROVISIONING` | Allows admin provisioning helper in dev | Ignored/refused in production |

## Rotation guidance

- Supabase anon key: rotate in Supabase dashboard, update frontend build env, redeploy.
- Supabase service-role key / `DATABASE_URL`: rotate in Supabase dashboard, update backend secret store, restart backend.
- AI / n8n / Zoho / Microsoft: rotate in provider console, update backend secret store, run `npm run check:integrations`, and revoke old tokens at provider.
