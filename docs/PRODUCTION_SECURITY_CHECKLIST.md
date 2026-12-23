# Production Security Checklist

Statuses: **Implemented (code)**, **Verified locally**, **Pending external verification**, **Not implemented**.

| Area | Control | Implementation | Status | Evidence / Notes |
|---|---|---|---|---|
| Authentication | Supabase Auth with email/password, no custom password storage | `server/production.mjs` `/api/auth/login`, `/api/auth/reset`; `src/auth/AuthContext.tsx` | Implemented (code), pending live verification | Requires Supabase Auth configuration |
| Authentication | Session verification on every request via `auth.getUser(token)` | `server/lib/supabase.mjs` `authenticateRequest` | Implemented (code) | 401 on missing/invalid token |
| Authentication | Short-lived access token in `sessionStorage`, cleared on logout/401 | `src/auth/AuthContext.tsx` | Implemented (code) | No long-lived token in localStorage |
| Authentication | No default production credentials or public admin signup | `0003` auth trigger defaults to `sales_executive` and requires org_id; `scripts/provision-admin.mjs` sets founder via emailed recovery link | Implemented (code) | Demo accounts hidden in `PRODUCTION_MODE` |
| Authorization | Centralized 55-permission matrix mirrored in DB and Node | `src/auth/permissions.ts`, `server/lib/permissions.mjs`, `0002` role_permissions | **Verified locally** | Unit test asserts exact parity |
| Authorization | Server-side permission check on every mutation + RPC | `server/production.mjs`, `0003` RPCs | Implemented (code) | Tested in dev backend: 403 for `users:manage` |
| Authorization | RLS enabled on all 41 tables; org isolation trigger | `0002`, `0003` | Implemented (code), pending DB execution | `docs/RLS_SECURITY_MODEL.md` |
| Authorization | Audit logs append-only, Founder-only read | `audit_select`/`audit_insert` + `revoke update, delete` | Implemented (code) | Pending live RLS test |
| Input validation | Zod schemas for all core write endpoints | `server/lib/validation.mjs` | **Verified locally** | Unit tests for lead, website lead, proposal |
| Input validation | HTTP body size limits, URL/param checks, honeypot on public webhook | `server/lib/http.mjs`, `production.mjs` | Implemented (code) | 413 on oversized body |
| Secrets | `.env.example`, `.gitignore`, secret redaction in logs, no `VITE_` secrets | `server/lib/config.mjs`, `logger.mjs`, `.gitignore` | **Verified locally** | `check-env` test confirms no secret printed; `backups/`, `server/data/`, `.env*` ignored |
| Secrets | Service-role key server-only; production startup aborts without Supabase | `server/production.mjs` | **Verified locally** | Exit 1 with structured error when unconfigured |
| Transport | Security headers (HSTS, CSP, nosniff, frame deny, referrer, permissions) | `server/lib/http.mjs`, `vercel.json` | Implemented (code) | HTTPS must be enforced by host |
| CORS | Explicit origin allowlist via `CORS_ALLOWED_ORIGINS` | `server/lib/http.mjs` | Implemented (code) | No wildcard in production |
| Rate limiting | Sliding-window limiter (default 120 req/min authenticated, 30 req/min public webhook) | `server/lib/http.mjs` | **Verified locally** | Unit test; in-memory (single instance) |
| Webhook security | HMAC-SHA256 signature on outbound n8n payloads | `server/adapters/n8n.mjs` | **Verified locally** | Signature tampering test |
| File security | Private bucket, org-prefixed paths, MIME/size limits, 120 s signed URLs, ownership checks | `server/adapters/storage.mjs`, `0002` storage policies | Implemented (code), pending live verification | No public bucket |
| Error handling | Generic 500 message to client; structured server logs with request ID and redaction | `server/production.mjs`, `logger.mjs` | Implemented (code) | No stack traces or secrets returned |
| XSS | React auto-escaping; CSP header | React, `vercel.json` | Implemented (code) | No `dangerouslySetInnerHTML` in app |
| SQL injection | Parameterized Supabase/pg queries; no raw user SQL | `server/production.mjs`, scripts | Implemented (code) | Search column allowlist |
| Dependency audit | `npm audit --omit=dev` | `package.json` | **Findings open (2 high, 1 moderate)** | `react-router` 6.x (open redirect, ReDoS → fix requires `react-router-dom` 7.18.8 major upgrade); `zod` <4.6.6 (oversized collection memory exhaustion → fix requires `zod` 4.6.7 major upgrade, verify `@hookform/resolvers` compatibility). Remediate before production launch. |

## Findings resolved during this phase

1. **Frontend could treat a missing backend as local mode in production** — fixed by explicit `APP_MODE='unconfigured'` guard in `src/App.tsx` and startup abort in `server/production.mjs`.
2. **Dev-only `VITE_API_URL` could accidentally enable production API mode in tests/dev** — fixed by separating `VITE_API_BASE_URL` (production) from `VITE_API_URL` (dev only).
3. **Client-side optimistic success notices** — pages still display synchronous success toasts after calling `DataContext`; on API failure the backend error banner appears and the workspace is refreshed from the server, but the toast may be misleading for a brief moment. **Remaining work:** convert mutations to awaited server responses before toasting across all 22 pages.

## Not yet verified

Live RLS policy execution, live Supabase Auth flows, private Storage access, multi-instance rate limiting, and `npm audit` remediation require the production Supabase project and credentials.
