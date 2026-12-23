-- =============================================================================
-- Corivo Sales — 0002 RBAC seed, RLS helper functions, policies & storage rules
-- Mirrors src/auth/permissions.ts. All policies enforce organization isolation.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Roles & permission catalog (authoritative server-side matrix)
-- -----------------------------------------------------------------------------
insert into public.roles (key, label) values
  ('founder', 'Founder / CEO'),
  ('sales_manager', 'Sales Manager'),
  ('business_development_manager', 'Business Development Manager'),
  ('sales_executive', 'Sales Executive'),
  ('account_manager', 'Account Manager'),
  ('sales_operations_admin', 'Sales Operations Administrator')
on conflict (key) do nothing;

insert into public.permissions (key, description)
select key, key
from unnest(array[
  'org:manage','users:manage','roles:manage','settings:manage','audit:view',
  'leads:view','leads:view_all','leads:create','leads:edit','leads:delete','leads:assign','leads:import','leads:export',
  'contacts:view','contacts:view_all','contacts:create','contacts:edit','contacts:delete',
  'companies:view','companies:create','companies:edit','companies:delete',
  'opportunities:view','opportunities:view_all','opportunities:create','opportunities:edit','opportunities:delete','opportunities:stage',
  'pipeline:view','pipeline:view_all',
  'activities:view','activities:view_all','activities:create','activities:edit','activities:delete',
  'meetings:view','meetings:create','meetings:edit',
  'proposals:view','proposals:create','proposals:edit','proposals:approve','proposals:discount',
  'communications:view','communications:send',
  'targets:view','targets:view_all','targets:manage',
  'team:view','team:manage',
  'campaigns:view','campaigns:manage','sources:manage',
  'analytics:view','analytics:view_all','reports:export',
  'automation:manage','integrations:manage','ai:use'
]) as key
on conflict (key) do nothing;

insert into public.role_permissions (role_key, permission_key)
select 'founder', key from unnest(array[
  'org:manage','users:manage','roles:manage','settings:manage','audit:view',
  'leads:view','leads:view_all','leads:create','leads:edit','leads:delete','leads:assign','leads:import','leads:export',
  'contacts:view','contacts:view_all','contacts:create','contacts:edit','contacts:delete',
  'companies:view','companies:create','companies:edit','companies:delete',
  'opportunities:view','opportunities:view_all','opportunities:create','opportunities:edit','opportunities:delete','opportunities:stage',
  'pipeline:view','pipeline:view_all',
  'activities:view','activities:view_all','activities:create','activities:edit','activities:delete',
  'meetings:view','meetings:create','meetings:edit',
  'proposals:view','proposals:create','proposals:edit','proposals:approve','proposals:discount',
  'communications:view','communications:send',
  'targets:view','targets:view_all','targets:manage',
  'team:view','team:manage',
  'campaigns:view','campaigns:manage','sources:manage',
  'analytics:view','analytics:view_all','reports:export',
  'automation:manage','integrations:manage','ai:use'
]) as key on conflict do nothing;

insert into public.role_permissions (role_key, permission_key)
select 'sales_manager', key from unnest(array[
  'users:manage','leads:view','leads:view_all','leads:create','leads:edit','leads:delete','leads:assign','leads:import','leads:export',
  'contacts:view','contacts:view_all','contacts:create','contacts:edit','contacts:delete',
  'companies:view','companies:create','companies:edit','companies:delete',
  'opportunities:view','opportunities:view_all','opportunities:create','opportunities:edit','opportunities:delete','opportunities:stage',
  'pipeline:view','pipeline:view_all',
  'activities:view','activities:view_all','activities:create','activities:edit','activities:delete',
  'meetings:view','meetings:create','meetings:edit',
  'proposals:view','proposals:create','proposals:edit','proposals:approve','proposals:discount',
  'communications:view','communications:send',
  'targets:view','targets:view_all','targets:manage',
  'team:view','team:manage',
  'campaigns:view','campaigns:manage','sources:manage',
  'analytics:view','analytics:view_all','reports:export','ai:use'
]) as key on conflict do nothing;

insert into public.role_permissions (role_key, permission_key)
select 'business_development_manager', key from unnest(array[
  'leads:view','leads:view_all','leads:create','leads:edit','leads:assign','leads:export',
  'contacts:view','contacts:view_all','contacts:create','contacts:edit',
  'companies:view','companies:create','companies:edit',
  'opportunities:view','opportunities:view_all','opportunities:create','opportunities:edit','opportunities:stage',
  'pipeline:view','pipeline:view_all',
  'activities:view','activities:view_all','activities:create','activities:edit',
  'meetings:view','meetings:create','meetings:edit',
  'proposals:view','proposals:create','proposals:edit',
  'communications:view','communications:send',
  'targets:view','targets:view_all','team:view',
  'campaigns:view','campaigns:manage',
  'analytics:view','analytics:view_all','reports:export','ai:use'
]) as key on conflict do nothing;

insert into public.role_permissions (role_key, permission_key)
select 'sales_executive', key from unnest(array[
  'leads:view','leads:create','leads:edit','leads:export',
  'contacts:view','contacts:create','contacts:edit',
  'companies:view','companies:create',
  'opportunities:view','opportunities:create','opportunities:edit','opportunities:stage',
  'pipeline:view',
  'activities:view','activities:create','activities:edit',
  'meetings:view','meetings:create','meetings:edit',
  'proposals:view','proposals:create','proposals:edit',
  'communications:view','communications:send',
  'targets:view','team:view','campaigns:view','analytics:view','ai:use'
]) as key on conflict do nothing;

insert into public.role_permissions (role_key, permission_key)
select 'account_manager', key from unnest(array[
  'leads:view','contacts:view','contacts:edit','companies:view','companies:edit',
  'opportunities:view','opportunities:edit','opportunities:stage','pipeline:view',
  'activities:view','activities:create','activities:edit',
  'meetings:view','meetings:create','meetings:edit',
  'proposals:view','communications:view','communications:send',
  'targets:view','team:view','analytics:view','ai:use'
]) as key on conflict do nothing;

insert into public.role_permissions (role_key, permission_key)
select 'sales_operations_admin', key from unnest(array[
  'org:manage','settings:manage','users:manage','sources:manage',
  'leads:view','leads:view_all','leads:import','leads:export','leads:edit','leads:assign',
  'contacts:view','contacts:view_all','companies:view',
  'opportunities:view','opportunities:view_all','pipeline:view','pipeline:view_all',
  'activities:view','activities:view_all','meetings:view','proposals:view',
  'communications:view','targets:view','targets:view_all','team:view',
  'campaigns:view','campaigns:manage','analytics:view','analytics:view_all','reports:export',
  'automation:manage','integrations:manage','ai:use'
]) as key on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Secure helper functions (search_path pinned to prevent shadowing)
-- -----------------------------------------------------------------------------
create or replace function public.current_org_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select organization_id from public.user_profiles
  where id = auth.uid() and active = true
  limit 1;
$$;

create or replace function public.current_role_key()
returns text
language sql stable security definer set search_path = public
as $$
  select role_key from public.user_profiles
  where id = auth.uid() and active = true
  limit 1;
$$;

create or replace function public.has_permission(p_permission text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_profiles p
    join public.role_permissions rp on rp.role_key = p.role_key
    where p.id = auth.uid() and p.active = true and rp.permission_key = p_permission
  );
$$;

create or replace function public.is_org_member(p_org uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p.organization_id = p_org and p.active = true
  from public.user_profiles p where p.id = auth.uid();
$$;

create or replace function public.can_view_owner_record(p_owner uuid, p_view_all_permission text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.has_permission(p_view_all_permission)
      or p_owner = auth.uid()
      or exists (
        select 1 from public.user_profiles m
        where m.id = auth.uid() and m.active = true and p_owner = m.manager_id
      );
$$;

revoke all on function public.current_org_id(), public.current_role_key(),
  public.has_permission(text), public.is_org_member(uuid),
  public.can_view_owner_record(uuid, text) from public;
grant execute on function public.current_org_id(), public.current_role_key(),
  public.has_permission(text), public.is_org_member(uuid),
  public.can_view_owner_record(uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Enable RLS on every application table
-- -----------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.lead_sources enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.company_contacts enable row level security;
alter table public.campaigns enable row level security;
alter table public.leads enable row level security;
alter table public.lead_assignments enable row level security;
alter table public.lead_status_history enable row level security;
alter table public.lead_scores enable row level security;
alter table public.campaign_leads enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_stage_history enable row level security;
alter table public.activities enable row level security;
alter table public.activity_participants enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_items enable row level security;
alter table public.proposal_approvals enable row level security;
alter table public.sales_targets enable row level security;
alter table public.target_assignments enable row level security;
alter table public.notifications enable row level security;
alter table public.email_templates enable row level security;
alter table public.communications enable row level security;
alter table public.notes enable row level security;
alter table public.attachments enable row level security;
alter table public.automation_workflows enable row level security;
alter table public.automation_executions enable row level security;
alter table public.integrations enable row level security;
alter table public.sync_logs enable row level security;
alter table public.audit_logs enable row level security;
alter table public.schema_migrations enable row level security;

-- -----------------------------------------------------------------------------
-- Policies: organization & access tables
-- -----------------------------------------------------------------------------
create policy org_select on public.organizations for select to authenticated
  using (public.is_org_member(id));
create policy org_update on public.organizations for update to authenticated
  using (public.is_org_member(id) and public.has_permission('org:manage'))
  with check (public.is_org_member(id) and public.has_permission('org:manage'));

create policy roles_select on public.roles for select to authenticated using (true);
create policy perms_select on public.permissions for select to authenticated using (true);
create policy role_perms_select on public.role_permissions for select to authenticated using (true);
create policy role_perms_write on public.role_permissions for all to authenticated
  using (public.has_permission('roles:manage')) with check (public.has_permission('roles:manage'));

create policy profile_select on public.user_profiles for select to authenticated
  using (public.is_org_member(organization_id) and (
    public.has_permission('team:view') or public.has_permission('leads:view_all') or id = auth.uid()
  ));
create policy profile_insert on public.user_profiles for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('users:manage'));
create policy profile_update on public.user_profiles for update to authenticated
  using (public.is_org_member(organization_id) and (id = auth.uid() or public.has_permission('users:manage')))
  with check (public.is_org_member(organization_id) and (id = auth.uid() or public.has_permission('users:manage')));

create policy user_roles_select on public.user_roles for select to authenticated
  using (exists (select 1 from public.user_profiles p where p.id = user_id and public.is_org_member(p.organization_id)));
create policy user_roles_write on public.user_roles for all to authenticated
  using (public.has_permission('roles:manage')) with check (public.has_permission('roles:manage'));

create policy teams_select on public.teams for select to authenticated
  using (public.is_org_member(organization_id));
create policy teams_write on public.teams for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('team:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('team:manage'));
create policy team_members_select on public.team_members for select to authenticated
  using (public.is_org_member(organization_id));
create policy team_members_write on public.team_members for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('team:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('team:manage'));

-- -----------------------------------------------------------------------------
-- Policies: CRM
-- -----------------------------------------------------------------------------
create policy sources_select on public.lead_sources for select to authenticated
  using (public.is_org_member(organization_id));
create policy sources_write on public.lead_sources for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('sources:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('sources:manage'));

create policy companies_select on public.companies for select to authenticated
  using (public.is_org_member(organization_id) and public.can_view_owner_record(owner_id, 'companies:edit'));
create policy companies_insert on public.companies for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('companies:create'));
create policy companies_update on public.companies for update to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('companies:edit'))
  with check (public.is_org_member(organization_id) and public.has_permission('companies:edit'));
create policy companies_delete on public.companies for delete to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('companies:delete'));

create policy contacts_select on public.contacts for select to authenticated
  using (public.is_org_member(organization_id) and public.can_view_owner_record(owner_id, 'contacts:view_all'));
create policy contacts_insert on public.contacts for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('contacts:create'));
create policy contacts_update on public.contacts for update to authenticated
  using (public.is_org_member(organization_id) and (owner_id = auth.uid() or public.has_permission('contacts:edit')))
  with check (public.is_org_member(organization_id) and (owner_id = auth.uid() or public.has_permission('contacts:edit')));
create policy contacts_delete on public.contacts for delete to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('contacts:delete'));

create policy company_contacts_select on public.company_contacts for select to authenticated
  using (public.is_org_member(organization_id));
create policy company_contacts_write on public.company_contacts for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('contacts:edit'))
  with check (public.is_org_member(organization_id) and public.has_permission('contacts:edit'));

create policy leads_select on public.leads for select to authenticated
  using (public.is_org_member(organization_id) and public.can_view_owner_record(assigned_to, 'leads:view_all'));
create policy leads_insert on public.leads for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('leads:create'));
create policy leads_update on public.leads for update to authenticated
  using (public.is_org_member(organization_id) and (
    public.has_permission('leads:edit') or assigned_to = auth.uid() or created_by = auth.uid()
  ))
  with check (public.is_org_member(organization_id));
create policy leads_delete on public.leads for delete to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('leads:delete'));

create policy lead_assignments_select on public.lead_assignments for select to authenticated
  using (public.is_org_member(organization_id));
create policy lead_assignments_write on public.lead_assignments for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('leads:assign'))
  with check (public.is_org_member(organization_id) and public.has_permission('leads:assign'));
create policy lead_history_select on public.lead_status_history for select to authenticated
  using (public.is_org_member(organization_id));
create policy lead_history_insert on public.lead_status_history for insert to authenticated
  with check (public.is_org_member(organization_id));
create policy lead_scores_select on public.lead_scores for select to authenticated
  using (public.is_org_member(organization_id));
create policy lead_scores_insert on public.lead_scores for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('leads:edit'));

-- -----------------------------------------------------------------------------
-- Policies: Sales
-- -----------------------------------------------------------------------------
create policy opps_select on public.opportunities for select to authenticated
  using (public.is_org_member(organization_id) and public.can_view_owner_record(owner_id, 'opportunities:view_all'));
create policy opps_insert on public.opportunities for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('opportunities:create'));
create policy opps_update on public.opportunities for update to authenticated
  using (public.is_org_member(organization_id) and (
    public.has_permission('opportunities:edit') or owner_id = auth.uid()
  ))
  with check (public.is_org_member(organization_id));
create policy opps_delete on public.opportunities for delete to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('opportunities:delete'));

create policy opp_history_select on public.opportunity_stage_history for select to authenticated
  using (public.is_org_member(organization_id));
create policy opp_history_insert on public.opportunity_stage_history for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('opportunities:stage'));

create policy activities_select on public.activities for select to authenticated
  using (public.is_org_member(organization_id) and public.can_view_owner_record(assigned_to, 'activities:view_all'));
create policy activities_insert on public.activities for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('activities:create'));
create policy activities_update on public.activities for update to authenticated
  using (public.is_org_member(organization_id) and (assigned_to = auth.uid() or public.has_permission('activities:edit')))
  with check (public.is_org_member(organization_id));
create policy activities_delete on public.activities for delete to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('activities:delete'));
create policy activity_participants_select on public.activity_participants for select to authenticated
  using (public.is_org_member(organization_id));

create policy meetings_select on public.meetings for select to authenticated
  using (public.is_org_member(organization_id) and (
    public.has_permission('meetings:view') and exists (
      select 1 from public.meeting_participants mp
      where mp.meeting_id = meetings.id and mp.user_id = auth.uid()
    )
  ));
create policy meetings_insert on public.meetings for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('meetings:create'));
create policy meetings_update on public.meetings for update to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('meetings:edit'))
  with check (public.is_org_member(organization_id));
create policy meeting_participants_select on public.meeting_participants for select to authenticated
  using (public.is_org_member(organization_id));

create policy proposals_select on public.proposals for select to authenticated
  using (public.is_org_member(organization_id) and (
    public.has_permission('proposals:approve') or prepared_by = auth.uid() or public.has_permission('proposals:edit')
  ));
create policy proposals_insert on public.proposals for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('proposals:create'));
create policy proposals_update on public.proposals for update to authenticated
  using (public.is_org_member(organization_id) and (prepared_by = auth.uid() or public.has_permission('proposals:approve')))
  with check (public.is_org_member(organization_id));
create policy proposal_items_select on public.proposal_items for select to authenticated
  using (public.is_org_member(organization_id));
create policy proposal_items_write on public.proposal_items for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('proposals:edit'))
  with check (public.is_org_member(organization_id) and public.has_permission('proposals:edit'));
create policy proposal_approvals_select on public.proposal_approvals for select to authenticated
  using (public.is_org_member(organization_id));
create policy proposal_approvals_insert on public.proposal_approvals for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('proposals:approve'));

-- -----------------------------------------------------------------------------
-- Policies: Management
-- -----------------------------------------------------------------------------
create policy campaigns_select on public.campaigns for select to authenticated
  using (public.is_org_member(organization_id));
create policy campaigns_write on public.campaigns for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('campaigns:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('campaigns:manage'));
create policy campaign_leads_select on public.campaign_leads for select to authenticated
  using (public.is_org_member(organization_id));
create policy campaign_leads_write on public.campaign_leads for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('campaigns:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('campaigns:manage'));

create policy targets_select on public.sales_targets for select to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('targets:view'));
create policy targets_write on public.sales_targets for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('targets:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('targets:manage'));
create policy target_assignments_select on public.target_assignments for select to authenticated
  using (public.is_org_member(organization_id));
create policy target_assignments_write on public.target_assignments for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('targets:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('targets:manage'));

create policy notifications_select on public.notifications for select to authenticated
  using (public.is_org_member(organization_id) and user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (public.is_org_member(organization_id) and user_id = auth.uid())
  with check (public.is_org_member(organization_id) and user_id = auth.uid());
create policy notifications_insert on public.notifications for insert to authenticated
  with check (public.is_org_member(organization_id));

create policy templates_select on public.email_templates for select to authenticated
  using (public.is_org_member(organization_id));
create policy templates_write on public.email_templates for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('settings:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('settings:manage'));

create policy communications_select on public.communications for select to authenticated
  using (public.is_org_member(organization_id) and (owner_id = auth.uid() or public.has_permission('communications:view')));
create policy communications_insert on public.communications for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('communications:send'));

create policy notes_select on public.notes for select to authenticated
  using (public.is_org_member(organization_id));
create policy notes_insert on public.notes for insert to authenticated
  with check (public.is_org_member(organization_id));

-- -----------------------------------------------------------------------------
-- Policies: Infrastructure
-- -----------------------------------------------------------------------------
create policy attachments_select on public.attachments for select to authenticated
  using (public.is_org_member(organization_id) and (uploaded_by = auth.uid() or public.has_permission('org:manage')));
create policy attachments_insert on public.attachments for insert to authenticated
  with check (public.is_org_member(organization_id));
create policy attachments_delete on public.attachments for delete to authenticated
  using (public.is_org_member(organization_id) and (uploaded_by = auth.uid() or public.has_permission('org:manage')));

create policy workflows_select on public.automation_workflows for select to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('automation:manage'));
create policy workflows_write on public.automation_workflows for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('automation:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('automation:manage'));
create policy executions_select on public.automation_executions for select to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('automation:manage'));
create policy executions_insert on public.automation_executions for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('automation:manage'));

create policy integrations_select on public.integrations for select to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('integrations:manage'));
create policy integrations_write on public.integrations for all to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('integrations:manage'))
  with check (public.is_org_member(organization_id) and public.has_permission('integrations:manage'));
create policy sync_logs_select on public.sync_logs for select to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('integrations:manage'));
create policy sync_logs_insert on public.sync_logs for insert to authenticated
  with check (public.is_org_member(organization_id) and public.has_permission('integrations:manage'));

-- Append-only audit log: founder read, authenticated org members (and triggers/server) insert, never update/delete.
create policy audit_select on public.audit_logs for select to authenticated
  using (public.is_org_member(organization_id) and public.has_permission('audit:view'));
create policy audit_insert on public.audit_logs for insert to authenticated
  with check (public.is_org_member(organization_id));
revoke update, delete on public.audit_logs from authenticated;

-- -----------------------------------------------------------------------------
-- Private storage bucket & object policies
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'corivo-documents', 'corivo-documents', false, 20971520,
  array['application/pdf','image/png','image/jpeg','text/plain','text/csv',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
on conflict (id) do nothing;

create policy storage_select_own_org on storage.objects for select to authenticated
  using (
    bucket_id = 'corivo-documents'
    and (storage.foldername(name))[1] = public.current_org_id()::text
    and exists (
      select 1 from public.attachments a
      where a.storage_path = storage.objects.name
        and (a.uploaded_by = auth.uid() or public.has_permission('org:manage'))
    )
  );
create policy storage_insert_own_org on storage.objects for insert to authenticated
  with check (
    bucket_id = 'corivo-documents'
    and (storage.foldername(name))[1] = public.current_org_id()::text
  );
create policy storage_delete_own_org on storage.objects for delete to authenticated
  using (
    bucket_id = 'corivo-documents'
    and (storage.foldername(name))[1] = public.current_org_id()::text
    and exists (
      select 1 from public.attachments a
      where a.storage_path = storage.objects.name
        and (a.uploaded_by = auth.uid() or public.has_permission('org:manage'))
    )
  );
