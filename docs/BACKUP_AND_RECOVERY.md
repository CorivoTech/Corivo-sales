# Backup and Recovery

## Production data location

Production records live in the Supabase PostgreSQL database (`DATABASE_URL`). Private documents live in the Supabase Storage bucket `corivo-documents`. The local JSON file `server/data/db.json` is **development-only** and is excluded from version control.

## Backups

- **Database:** enable point-in-time recovery (PITR) / daily backups in the Supabase project dashboard according to your plan and retention requirements. Record the retention period and backup schedule for Corivo Tech. Supabase's available backup features depend on the selected plan; no backup has been configured yet because no project exists.
- **Storage:** configure bucket-level backup/versioning or periodic export of `corivo-documents` using the Supabase storage API with a server-side service-role credential. Never store private exports in the repository.
- **Secrets:** maintain an encrypted copy of environment variables in the hosting provider's secret store; never in Git.

## Recovery procedure (to execute only with owner authorization)

1. Pause the production backend and stop writes from scheduled jobs/webhooks.
2. Confirm the failure scope and choose a recovery point (PITR timestamp or backup snapshot).
3. Restore the Supabase database from the dashboard / supported restore tooling into the production project or a verified staging project first.
4. Restore `corivo-documents` from the storage backup if documents were affected, preserving `<organization_id>/<attachment_id>/<file_name>` paths so `attachments.storage_path` rows remain valid.
5. Run `npm run db:migrate -- --dry-run` to confirm schema version matches `schema_migrations`.
6. Run `npm run check:env` and `npm run check:integrations`; verify `/api/health/ready` returns `200 ready`.
7. Have a Founder verify record counts, key deals, audit logs and permissions before re-enabling writes.
8. Document the incident, root cause and recovery point.

## Recovery expectations and limitations

- PITR and long-term retention depend on the Supabase plan selected by Corivo Tech.
- Without configured backups, recovery is not possible; enabling backups is a mandatory launch task.
- `audit_logs` are append-only in the application layer; restoring an older database snapshot will also roll back audit history to that point.
- In-memory rate-limit counters are lost on backend restart (acceptable; no data impact).
