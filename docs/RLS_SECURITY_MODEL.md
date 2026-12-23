# RLS Security Model

Authoritative implementation: `supabase/migrations/0001_initial_schema.sql`, `0002_rbac_and_rls.sql`, `0003_triggers_and_transactions.sql`.

All 41 application tables have `alter table ... enable row level security`. Helper functions are `SECURITY DEFINER` with pinned `search_path = public` and revoked from `public`.

## Helper functions

| Function | Purpose |
|---|---|
| `current_org_id()` | Returns the authenticated user's `organization_id` from `user_profiles` (only active users). |
| `current_role_key()` | Returns the user's role. |
| `has_permission(key)` | Checks `role_permissions` for the active user's role. |
| `is_org_member(org)` | Verifies `user_profiles.organization_id = org` and active status. |
| `can_view_owner_record(owner_id, view_all_permission)` | Allows org-wide `view_all`, self-owned records, or direct reports of a manager. |

Additional protections:
- `prevent_org_change()` trigger on every `organization_id` table blocks moving a row across organizations on UPDATE.
- `notifications.dedupe_key` unique per org prevents duplicate scheduled notifications.
- `audit_logs` has `revoke update, delete from authenticated` (append-only); only Founder/CEO has `audit:view` SELECT.

## Table-by-table policy overview

| Table group | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `organizations` | Own org members | Service/admin only | `org:manage` | Service/admin only |
| `roles`, `permissions`, `role_permissions` | All authenticated | `roles:manage` | `roles:manage` | `roles:manage` |
| `user_profiles` | Own profile, or `team:view`/`leads:view_all` within org | `users:manage` | Own profile or `users:manage` | Cascade from auth.users only |
| `user_roles`, `teams`, `team_members` | Org members | `roles:manage` / `team:manage` | `team:manage` | `team:manage` |
| `lead_sources`, `email_templates` | Org members | `sources:manage` / `settings:manage` | same | same |
| `companies` | Org + owner/manager/`companies:edit` | `companies:create` | `companies:edit` | `companies:delete` |
| `contacts` | Org + owner/manager/`contacts:view_all` | `contacts:create` | Owner or `contacts:edit` | `contacts:delete` |
| `leads` | Org + owner/manager/`leads:view_all` | `leads:create` | `leads:edit` or assigned/creator | `leads:delete` |
| `lead_assignments`, `lead_status_history`, `lead_scores` | Org members | Assignment requires `leads:assign`; scores `leads:edit` | No direct update policy | No direct delete policy |
| `opportunities` | Org + owner/manager/`opportunities:view_all` | `opportunities:create` | `opportunities:edit` or owner | `opportunities:delete` |
| `opportunity_stage_history` | Org members | `opportunities:stage` | — | — |
| `activities` | Org + owner/manager/`activities:view_all` | `activities:create` | Owner or `activities:edit` | `activities:delete` |
| `meetings`, `meeting_participants`, `activity_participants` | Participants within org | `meetings:create` | `meetings:edit` | — |
| `proposals` | Author, `proposals:approve`, `proposals:edit` | `proposals:create` | Author or `proposals:approve` | — |
| `proposal_items` | Org members | `proposals:edit` | `proposals:edit` | `proposals:edit` |
| `proposal_approvals` | Org members | `proposals:approve` | — | — |
| `campaigns`, `campaign_leads` | Org members | `campaigns:manage` | `campaigns:manage` | `campaigns:manage` |
| `sales_targets`, `target_assignments` | `targets:view` | `targets:manage` | `targets:manage` | `targets:manage` |
| `notifications` | Own user_id only | Org members (server jobs) | Own user_id (mark read) | — |
| `communications` | Owner or `communications:view` | `communications:send` | — | — |
| `notes`, `attachments` | Org members (attachments: uploader or `org:manage`) | Org members | — | Uploader or `org:manage` |
| `automation_workflows`, `automation_executions`, `integrations`, `sync_logs` | `automation:manage` / `integrations:manage` | same | same | same |
| `audit_logs` | `audit:view` (Founder only) | Org members / triggers | **Revoked** | **Revoked** |

## Storage access model

Private bucket `corivo-documents` (`public = false`, 20 MB limit, allowed MIME types PDF/PNG/JPEG/TXT/CSV/DOCX/XLSX). Object paths are `<organization_id>/<attachment_id>/<safe_file_name>`.

- SELECT/DELETE require org folder match AND a row in `attachments` where `uploaded_by = auth.uid()` or `org:manage`.
- INSERT requires org folder prefix.
- Backend generates **short-lived signed URLs (120 s)** only after verifying org + ownership (`server/adapters/storage.mjs`).

## Security test cases (to execute once Supabase is configured)

1. Anonymous `GET /api/workspace` → 401; anonymous `select` on private tables → empty/denied.
2. User in Org A attempts `select`/`insert` with `organization_id` of Org B → denied by RLS.
3. Updating `organization_id` on an existing row → `organization_id cannot be changed` trigger error.
4. Sales Executive `select` on leads assigned to another Sales Executive → not returned.
5. Sales Manager `select` on direct report's leads → returned.
6. Founder `select` on all org leads and `audit_logs` → returned.
7. Sales Operations Admin `select` on `audit_logs` → denied (`audit:view` absent).
8. Sales Executive `update` on `user_profiles.role_key` → denied.
9. Sales Executive `rpc('approve_proposal', ...)` → `Permission denied`.
10. Sales Executive `rpc('move_opportunity_stage', ...)` on another owner's deal → denied by RLS + permission checks.
11. Authenticated `update`/`delete` on `audit_logs` → permission revoked.
12. Storage: user from Org A cannot download Org B file path; non-uploader cannot download private file.
13. Invalid file MIME or >20 MB upload → rejected by `validateFile`.
14. Any role attempting `UPDATE integrations SET connected = true` without successful OAuth → no real connection; status remains `Not configured`.

## Known limitations

- RLS SQL has been authored and statically reviewed, **not executed against a live Supabase instance** because no project credentials were provided. The security test cases above must be run on staging before production launch.
- `service_role` bypasses RLS; backend code must always use the user-scoped client for user-initiated operations and restrict service-role usage to auth verification, audit inserts and public webhook ingestion.
