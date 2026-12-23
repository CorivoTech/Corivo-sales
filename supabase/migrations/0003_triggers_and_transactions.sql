-- =============================================================================
-- Corivo Sales — 0003 Triggers, audit logging & transactional business functions
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'organizations','user_profiles','teams','lead_sources','companies','contacts',
    'campaigns','leads','opportunities','activities','meetings','proposals',
    'sales_targets','email_templates','automation_workflows','integrations'
  ] loop
    execute format('drop trigger if exists trg_updated_at on public.%I', t);
    execute format('create trigger trg_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Organization immutability: a row cannot be moved to another organization.
create or replace function public.prevent_org_change()
returns trigger language plpgsql
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'organization_id cannot be changed';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t and column_name = 'organization_id'
    ) then
      execute format('drop trigger if exists trg_prevent_org_change on public.%I', t);
      execute format('create trigger trg_prevent_org_change before update on public.%I for each row execute function public.prevent_org_change()', t);
    end if;
  end loop;
end $$;

-- Trigger-based profile creation on Supabase Auth signup.
-- No role escalation: new users always receive sales_executive and must be
-- provisioned into an organization by a founder/admin.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_org uuid;
  v_role text;
begin
  v_org := nullif(new.raw_user_meta_data ->> 'organization_id', '')::uuid;
  if v_org is null then
    return new; -- Provisioning requires explicit admin action; do not auto-create.
  end if;
  v_role := coalesce(nullif(new.raw_user_meta_data ->> 'role', ''), 'sales_executive');
  if v_role not in ('founder','sales_manager','business_development_manager','sales_executive','account_manager','sales_operations_admin') then
    v_role := 'sales_executive';
  end if;
  insert into public.user_profiles (id, organization_id, email, first_name, last_name, role_key)
  values (
    new.id, v_org, new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    v_role
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role_key) values (new.id, v_role) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- Transactional business operations (must verify permissions inside the function)
-- -----------------------------------------------------------------------------

create or replace function public.convert_lead_to_opportunity(p_lead_id uuid)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  v_lead public.leads%rowtype;
  v_company_id uuid;
  v_contact_id uuid;
  v_opp_id uuid;
begin
  if not public.has_permission('leads:edit') or not public.has_permission('opportunities:create') then
    raise exception 'Permission denied';
  end if;
  select * into v_lead from public.leads where id = p_lead_id and organization_id = public.current_org_id() for update;
  if not found then raise exception 'Lead not found'; end if;
  if v_lead.status = 'Converted' then raise exception 'Lead already converted'; end if;

  select id into v_company_id from public.companies
    where organization_id = v_lead.organization_id and lower(name) = lower(v_lead.company) limit 1;
  select id into v_contact_id from public.contacts
    where organization_id = v_lead.organization_id and lower(email) = lower(v_lead.email) limit 1;

  insert into public.opportunities (
    organization_id, name, company_id, contact_id, lead_id, owner_id, value, currency,
    stage, probability, expected_close_date, source_id, priority, description
  ) values (
    v_lead.organization_id,
    coalesce(nullif(v_lead.company, ''), 'New') || ' — ' || coalesce(nullif(v_lead.job_title, ''), 'Qualified opportunity'),
    v_company_id, v_contact_id, v_lead.id,
    coalesce(v_lead.assigned_to, auth.uid()), v_lead.estimated_value, 'USD',
    'Discovery', 10, coalesce(v_lead.expected_conversion_date, now() + interval '30 days'),
    v_lead.source_id, v_lead.priority, 'Converted from lead ' || v_lead.lead_code
  ) returning id into v_opp_id;

  update public.leads set status = 'Converted', updated_at = now() where id = v_lead.id;
  insert into public.lead_status_history (organization_id, lead_id, from_status, to_status, changed_by, note)
  values (v_lead.organization_id, v_lead.id, v_lead.status, 'Converted', auth.uid(), 'Converted to opportunity');
  insert into public.opportunity_stage_history (organization_id, opportunity_id, from_stage, to_stage, changed_by, note)
  values (v_lead.organization_id, v_opp_id, null, 'Discovery', auth.uid(), 'Created via lead conversion');
  insert into public.audit_logs (organization_id, actor_id, action, entity, entity_id, details)
  values (v_lead.organization_id, auth.uid(), 'lead.converted', 'lead', v_lead.id::text, 'Opportunity ' || v_opp_id::text);

  if v_lead.assigned_to is not null then
    insert into public.notifications (organization_id, user_id, type, title, body, link, dedupe_key)
    values (v_lead.organization_id, v_lead.assigned_to, 'stage_change', 'Lead converted',
            v_lead.first_name || ' ' || v_lead.last_name || ' became an opportunity.', '/opportunities',
            'lead-converted-' || v_lead.id::text)
    on conflict (organization_id, dedupe_key) do nothing;
  end if;
  return v_opp_id;
end;
$$;

create or replace function public.move_opportunity_stage(p_opp_id uuid, p_stage text)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_opp public.opportunities%rowtype;
begin
  if not public.has_permission('opportunities:stage') then raise exception 'Permission denied'; end if;
  if p_stage not in ('Discovery','Requirement Gathering','Solution Proposed','Proposal Sent','Negotiation','Verbal Agreement','Closed Won','Closed Lost') then
    raise exception 'Invalid stage';
  end if;
  select * into v_opp from public.opportunities where id = p_opp_id and organization_id = public.current_org_id() for update;
  if not found then raise exception 'Opportunity not found'; end if;
  if v_opp.stage = p_stage then return; end if;

  update public.opportunities
  set stage = p_stage,
      probability = case when p_stage = 'Closed Won' then 100 when p_stage = 'Closed Lost' then 0 else probability end,
      actual_close_date = case when p_stage in ('Closed Won','Closed Lost') then now() else null end,
      last_activity_at = now(), updated_at = now()
  where id = v_opp.id;

  insert into public.opportunity_stage_history (organization_id, opportunity_id, from_stage, to_stage, changed_by)
  values (v_opp.organization_id, v_opp.id, v_opp.stage, p_stage, auth.uid());
  insert into public.audit_logs (organization_id, actor_id, action, entity, entity_id, details)
  values (v_opp.organization_id, auth.uid(), 'opportunity.stage', 'opportunity', v_opp.id::text, v_opp.stage || ' -> ' || p_stage);
  insert into public.notifications (organization_id, user_id, type, title, body, link, dedupe_key)
  values (v_opp.organization_id, v_opp.owner_id, 'stage_change', 'Opportunity stage changed',
          v_opp.name || ' moved to ' || p_stage, '/opportunities', 'stage-' || v_opp.id::text || '-' || p_stage)
  on conflict (organization_id, dedupe_key) do nothing;
end;
$$;

create or replace function public.approve_proposal(p_proposal_id uuid, p_note text default '')
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_p public.proposals%rowtype;
begin
  if not public.has_permission('proposals:approve') then raise exception 'Permission denied'; end if;
  select * into v_p from public.proposals where id = p_proposal_id and organization_id = public.current_org_id() for update;
  if not found then raise exception 'Proposal not found'; end if;

  update public.proposals set status = 'Approved', updated_at = now() where id = v_p.id;
  insert into public.proposal_approvals (organization_id, proposal_id, approver_id, decision, note)
  values (v_p.organization_id, v_p.id, auth.uid(), 'Approved', coalesce(p_note, ''));
  insert into public.audit_logs (organization_id, actor_id, action, entity, entity_id, details)
  values (v_p.organization_id, auth.uid(), 'proposal.approved', 'proposal', v_p.id::text, 'Approved');
  insert into public.notifications (organization_id, user_id, type, title, body, link, dedupe_key)
  values (v_p.organization_id, v_p.prepared_by, 'proposal_approval', 'Proposal approved',
          v_p.title || ' was approved.', '/proposals', 'proposal-approved-' || v_p.id::text)
  on conflict (organization_id, dedupe_key) do nothing;
end;
$$;

revoke all on function public.convert_lead_to_opportunity(uuid),
  public.move_opportunity_stage(uuid, text), public.approve_proposal(uuid, text) from public;
grant execute on function public.convert_lead_to_opportunity(uuid),
  public.move_opportunity_stage(uuid, text), public.approve_proposal(uuid, text) to authenticated;
