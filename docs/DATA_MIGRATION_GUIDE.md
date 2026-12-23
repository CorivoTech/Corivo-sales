# Data Migration Guide (Development JSON → PostgreSQL)

## Principles

- Never import fictional demo data into production.
- Never overwrite existing production records.
- Dry-run by default; explicit `--confirm-import` required to write.
- Validate source structure, preserve relationships via an in-memory UUID map, and report counts.
- Take a backup of the target database before any write.

## Source inspected

`server/data/db.json` — the local development API store with all frontend collections (organizations, users, teams, leadSources, leads, contacts, companies, opportunities, activities, meetings, proposals + items, campaigns, targets, notifications, communications, emailTemplates, notes, auditLogs, workflows, executions, integrations), currently containing fictional demo records (`Corivo Tech (Demo)` / `corivo.demo`).

## Commands

```bash
export DATABASE_URL="postgresql://..."

# 1. Apply production schema first
npm run db:migrate -- --dry-run
npm run db:migrate

# 2. Inspect the JSON -> PostgreSQL mapping (no writes)
npm run db:migrate:json

# 3. If the source is intentionally demo/staging data only:
node scripts/migrate-json-to-postgres.mjs --allow-demo

# 4. To actually write (only to an empty staging DB after backup):
node scripts/migrate-json-to-postgres.mjs --allow-demo --confirm-import
```

By default the script refuses when:
- the source organization name/domain indicates demo data (`--allow-demo` required),
- the target `public.organizations` table already has rows (`--allow-merge` only after backup and review),
- `--confirm-import` is absent.

## Mapping notes

- Legacy string IDs are mapped to fresh UUIDs consistently across all foreign keys via `mapId()`.
- `user_profiles` requires matching `auth.users` rows created through Supabase Auth/Admin; the script inserts profiles where IDs match and does not create passwords.
- Nested `proposals.items` are inserted into `proposal_items` referencing mapped proposal IDs.
- Legacy `connected: true` integration flags are **not** migrated: all integrations start as `Not configured` until verified through a real connection test.
- Demographics/notes fields map from camelCase to snake_case columns defined in `0001_initial_schema.sql`.

## Verification after import

```sql
select count(*) from public.organizations;
select count(*) from public.leads;
select count(*) from public.opportunities;
select count(*) from public.proposal_items;
select organization_id, action, count(*) from public.audit_logs group by 1,2;
```

Check that no imported lead references a NULL `organization_id` or `source_id`, and run `npm run check:integrations`.

## Rollback

Restore the target database from the backup taken before import (see `BACKUP_AND_RECOVERY.md`). Do not attempt manual row deletions in production.
