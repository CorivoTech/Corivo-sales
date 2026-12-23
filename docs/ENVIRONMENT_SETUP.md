# Environment Setup

Copy `.env.example` to `.env.local` for **development only**, or configure variables in your hosting provider's encrypted environment-variable system for staging/production. Never commit actual secrets.

The authoritative variable list with sources, public/secret classification, validation and rotation guidance is **[PRODUCTION_CREDENTIALS_INVENTORY.md](PRODUCTION_CREDENTIALS_INVENTORY.md)**.

## Development mode

`.env.local`:
```
VITE_API_URL=http://127.0.0.1:3001
```
This enables `npm run dev:all` (`server/index.mjs` JSON backend + Vite). Demo accounts and seeded fictional data are clearly labelled development-only.

## Production mode

Required frontend build variables (browser-safe public values protected by RLS):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_BASE_URL`

Required backend runtime variables (**secret, server only**):
- `NODE_ENV=production`
- `SUPABASE_URL`, `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- `APP_BASE_URL`, `API_BASE_URL`, `CORS_ALLOWED_ORIGINS`
- `PORT`, `HOST`, `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`

Optional integration variables: `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_BASE_URL`; `N8N_BASE_URL`, `N8N_API_KEY`, `N8N_WEBHOOK_SECRET`; `ZOHO_*`; `MICROSOFT_*`, `EMAIL_PROVIDER`, `EMAIL_FROM_ADDRESS`.

**Never set in production:** `VITE_API_URL`, `ALLOW_DEMO_SEED`, `ALLOW_ADMIN_PROVISIONING`.

## Validation

```bash
npm run check:env           # missing/placeholder/URL checks; exit 2 when core creds missing; never prints secrets
npm run check:integrations  # read-only connection tests
```

If production credentials are missing, `server/production.mjs` aborts startup and the frontend shows a configuration error. There is **no silent fallback** to localStorage or JSON-file persistence.
