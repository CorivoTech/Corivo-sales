# Testing Guide

## Automated test inventory (37 tests)

`tests/domain.test.ts` (17) — seed volumes/integrity, role permissions, scoping, analytics, 15 report builders, utilities.
`tests/components.test.tsx` (8) — UI primitives, DataTable search/pagination/empty state, Login form & password reset state, permission hook.
`tests/production.test.ts` (12) — config parsing & secret redaction, `check-env` script (exit code + no secret leakage), server/frontend permission matrix parity, camelCase↔snake_case translation, Zod validation schemas, rate limiter, n8n HMAC signature verification.

## Production verification still required with credentials

- RLS policy test cases in `docs/RLS_SECURITY_MODEL.md` (14 cases across two organizations).
- Live Supabase Auth login/logout/password reset and session expiration.
- Private Storage upload/download/delete with role-restriction tests.
- Live API CRUD, transaction RPCs, health/readiness, webhook signature checks.
- E2E execution of the 27 workflows in the master specification against staging.
- `npm audit` and remediation.

## Run

```bash
npm test           # single run
npm run test:watch # watch mode
npm run typecheck
npm run build
```

## Test inventory

`tests/domain.test.ts` (17 tests):
- Seed volume requirements (25+ leads, 15+ contacts, 10+ companies, 12+ opportunities, 30+ activities, 10+ meetings, 8+ proposals, 5 campaigns, 5+ users).
- Referential integrity of seeded relationships and demo labelling.
- Role definitions and permission restrictions (founder full, sales executive/account manager limited).
- Scoping: org-wide vs own-records visibility.
- Analytics: KPI calculations against stored data, proposal totals (discount + tax), all 15 report builders, lead-source totals.
- Utilities: currency formatting, percentages, quoted CSV parsing, date differences.

`tests/components.test.tsx` (8 tests):
- Shared UI primitives (badge, stat card, empty state).
- DataTable rendering, pagination, search filtering, empty state.
- Login form rendering, invalid-credential error, password-reset state.
- Permission hook without a session.

## Browser verification performed

- Login page mounted and demo accounts listed.
- Signed in as Founder; all 22 routes navigated and each rendered its page title and content.
- Dashboard screenshot inspected: KPI cards, six charts, target/attention panels and recent-record lists all rendered from data with no clipping or overlap (pipeline x-axis labels were shortened after visual review).
- No runtime console errors on any route.

## Manual E2E checklist (critical workflows)

1. Sign in as Founder → Overview shows real KPIs.
2. Leads → Add lead (invalid email shows validation; valid creates), Edit, Assign via bulk selection, Export CSV, Import CSV (duplicates skipped), open detail tabs and override a score.
3. Contacts / Companies → create, edit, view linked records.
4. Opportunities → create, edit, change stage from detail page; verify stage history.
5. Pipeline → drag a card to another column; verify persistence and history.
6. Activities → create, mark complete, switch list/calendar.
7. Meetings → schedule, view in calendar/agenda, edit.
8. Proposals → create with line items, verify totals, approve (Founder), set status, print/PDF.
9. Targets / Team → create target, assign leads, activate/deactivate a user.
10. Analytics / Reports → switch tabs, export CSV, print report.
11. Sign out; sign in as Sales Executive → verify reduced navigation and scoped data, and that approval/admin controls are hidden.

## Known gaps

Automated end-to-end browser tests are not committed; browser verification above was executed manually with the `browser-automation` skill. RLS policy tests require a configured Supabase instance and are specified in `DATABASE_SCHEMA.md`.
