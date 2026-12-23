# Database Schema

**Authoritative implementation:** `supabase/migrations/0001_initial_schema.sql`, `0002_rbac_and_rls.sql`, `0003_triggers_and_transactions.sql` (41 tables, all RLS-enabled). Development/demo mode still uses `src/data/storage.ts` + `server/data/db.json`; production never uses either. The table summary below describes the normalized PostgreSQL model and maps to `src/types/index.ts` via `server/lib/translate.mjs`. Actual column names are snake_case (e.g. `user_profiles`, `lead_code`, `start_at`, `end_at`, `target_assignments`).

## Core tables

| Table | Key fields | Notes |
| --- | --- | --- |
| `organizations` | id, name, domain, currency, timezone | Tenant root |
| `users` | id, organization_id, email (unique), role, active, manager_id, team_id | Auth identity + profile |
| `teams` | id, organization_id, name, manager_id | Team scoping |
| `lead_sources` | id, organization_id, name, type, active | Configurable sources |
| `leads` | id, organization_id, lead_id (unique), names, email, company_id, source_id, campaign_id, assigned_to, status, temperature, priority, estimated_value, dates, score JSONB, archived | Soft delete via `archived` |
| `lead_scores` | id, lead_id, signals JSONB, total, overridden, source | Normalized score history |
| `lead_status_history` | id, lead_id, from, to, changed_by | Audit trail |
| `contacts` | id, organization_id, company_id, owner_id, email, relationship_status | Linked to companies/leads |
| `companies` | id, organization_id, name, website, owner_id, status | Duplicate detection on name/domain |
| `company_contacts` | company_id, contact_id | Join table |
| `opportunities` | id, organization_id, company_id, contact_id, lead_id, owner_id, value, currency, stage, probability, dates, lost_reason | Deal record |
| `opportunity_stage_history` | id, opportunity_id, from, to, changed_by | Written on every stage change |
| `activities` | id, organization_id, type, status, assigned_to, due_date, linked IDs | Overdue computed from due_date |
| `activity_participants` | activity_id, user_id | Join table |
| `meetings` | id, organization_id, start, end, timezone, status, linked IDs | Store UTC; render in user timezone |
| `meeting_participants` | meeting_id, user_id | Join table |
| `proposals` | id, organization_id, number (unique), opportunity_id, status, totals | Header |
| `proposal_items` | id, proposal_id, name, quantity, unit_price, discount_pct | Line items |
| `proposal_approvals` | id, proposal_id, approver_id, decision | Approval audit |
| `campaigns` | id, organization_id, owner_id, budget, dates, status | Campaign header |
| `campaign_leads` | campaign_id, lead_id | Join table |
| `sales_targets` | id, organization_id, type, period, value, assigned_to | Person or `team:<id>` |
| `notifications` | id, organization_id, user_id, type, read, link | In-app notifications |
| `communications` | id, organization_id, direction, channel, linked IDs, provider_sent | `provider_sent` only true after real send |
| `email_templates` | id, organization_id, name, subject, body | Reusable templates |
| `notes` | id, organization_id, entity, entity_id, author_id | Polymorphic notes |
| `attachments` | id, organization_id, entity, entity_id, storage_path, mime, size | Supabase Storage metadata |
| `audit_logs` | id, organization_id, actor_id, action, entity, entity_id, details | Append-only |
| `automation_workflows` | id, organization_id, trigger, action, enabled, configured | Config only until n8n connected |
| `automation_executions` | id, workflow_id, status, message, duration_ms | Execution history |
| `integrations` | id, organization_id, name, connected, configured, status, config | Secrets never stored here |
| `sync_logs` | id, integration_id, direction, status, details | CRM sync history |
| `roles`, `permissions`, `role_permissions`, `user_roles` | RBAC tables | Mirror `auth/permissions.ts` |

## Constraints & indexes (implemented in `0001` / `0003`)

- Every tenant-scoped table has `organization_id` and targeted indexes (`created_at`, `assigned_to`/`owner_id`, `status`, `stage`, `due_date`, `start_at`).
- Unique: `user_profiles.organization_id + email`, `leads.organization_id + lower(email)`, `leads.organization_id + lead_code`, `proposals.organization_id + number`, `companies.organization_id + lower(name)`, `notifications.organization_id + dedupe_key`.
- Foreign keys with `ON DELETE RESTRICT` for tenant/org integrity, `SET NULL` for optional references, `CASCADE` for child tables.
- Check constraints for all enums, `probability 0–100`, `discount_pct 0–100`, `tax_pct 0–100`, `end_date >= start_date`, `end_at > start_at`, `attachments.size_bytes <= 20971520`.
- `prevent_org_change()` trigger blocks cross-organization row moves; `updated_at` trigger on mutable tables; `audit_logs` update/delete revoked.

## Row Level Security (implemented in `0002`)

All 41 tables have RLS enabled. Helper functions `current_org_id()`, `current_role_key()`, `has_permission()`, `is_org_member()`, `can_view_owner_record()` are `SECURITY DEFINER` with pinned `search_path`. Table-by-table policies and storage rules are documented in `docs/RLS_SECURITY_MODEL.md` along with 14 security test cases pending live execution.

## Migrations

Version-controlled files: `supabase/migrations/0001_initial_schema.sql`, `0002_rbac_and_rls.sql`, `0003_triggers_and_transactions.sql`. Run via `npm run db:migrate` (uses `public.schema_migrations`, `--dry-run` supported, destructive statements require `--confirm-destructive`). No demo data is inserted by migrations; `src/data/seed.ts` is development-only.
