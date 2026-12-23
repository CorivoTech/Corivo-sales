# Authentication & Permissions

## Production implementation (Supabase Auth)

`src/auth/AuthContext.tsx` + `server/production.mjs` + `server/lib/supabase.mjs` implement login (`/api/auth/login` → Supabase `signInWithPassword`), logout, password reset (`resetPasswordForEmail`), session restoration (`/api/auth/me`), and Bearer JWT verification via `auth.getUser(token)` on every request. Access tokens live in `sessionStorage`; inactive/unprovisioned accounts receive 403. No plain-text passwords or client-supplied roles are trusted. Demo accounts are hidden in production mode, and a production build without Supabase configuration displays a configuration error instead of demo data.

**First administrator:** `npm run admin:provision` creates the auth user with no password and emails a secure recovery link so the founder sets their own password. No universal default production account exists. See `PRODUCTION_SETUP_GUIDE.md`.

## Development/demo implementation

`src/auth/AuthContext.tsx` uses seeded demo accounts (password `demo1234`) and `localStorage` sessions only in development. Route guards in `src/App.tsx` redirect unauthenticated users to `/login` and deny unauthorized routes.

## Roles

| Role | Scope |
| --- | --- |
| Founder / CEO | Full organizational visibility, targets, approvals, audit logs, org settings, user/role management |
| Sales Manager | Team management, assignment, performance, pipelines, approvals (except org/roles/audit/settings) |
| Business Development Manager | Prospects, accounts, opportunities, proposals, research, collaboration, reporting |
| Sales Executive / BD Executive | Assigned leads, contacts, calls/meetings/notes/follow-ups, own opportunity fields, proposals, personal targets |
| Account Manager | Assigned customer accounts, history, renewals, customer communication, handovers |
| Sales Operations Administrator | System config, lead sources, processes, automation settings, imports/exports, operational reports |

## Permission matrix

The authoritative map is `ROLE_PERMISSIONS` in `src/auth/permissions.ts` (55 permissions). It is rendered read-only in **Settings → Permissions**. Examples:

| Permission | Founder | Sales Mgr | BD Mgr | Sales Exec | Account Mgr | Sales Ops |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `audit:view`, `org:manage`, `roles:manage` | ✓ | – | – | – | – | partial |
| `leads:delete` | ✓ | ✓ | – | – | – | – |
| `leads:assign` | ✓ | ✓ | ✓ | – | – | ✓ |
| `proposals:approve`, `proposals:discount` | ✓ | ✓ | – | – | – | – |
| `targets:manage` | ✓ | ✓ | – | – | – | – |
| `integrations:manage`, `automation:manage` | ✓ | – | – | – | – | ✓ |
| `users:manage`, `settings:manage` | ✓ | – | – | – | – | ✓ |

`hasOrgWideView()` grants full data visibility to Founder, Sales Manager, BD Manager and Sales Ops Admin. Everyone else is scoped to their own records via `src/services/scope.ts`.

## Enforcement points

1. **Routes** — `Guard` checks authentication and `canAny(permissions)`.
2. **Navigation** — sidebar items are filtered by the same permission matrix.
3. **UI** — action buttons are gated (`Add lead`, `Assign`, `Delete`, `Approve`, `Discount`, configuration pages).
4. **Data** — all list views go through scope functions; users cannot see unassigned employees' private records.
5. **Server** — `server/lib/permissions.mjs` + `server/production.mjs` re-check auth and permission on every mutation and RPC.
6. **Database** — `0002_rbac_and_rls.sql` enables RLS on all 41 tables, mirrors the same 55-permission matrix in `role_permissions`, enforces org isolation and record ownership, and makes `audit_logs` append-only. Hiding a button is never the only control. See `docs/RLS_SECURITY_MODEL.md` for table policies and test cases.

## Account lifecycle

Users can be activated/deactivated from Settings and the Team page. Deactivated users cannot obtain a session. Invitations/onboarding require an identity provider in production; the demo uses seeded accounts.
