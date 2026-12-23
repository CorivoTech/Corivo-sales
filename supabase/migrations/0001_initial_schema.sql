-- =============================================================================
-- Corivo Sales — 0001 Initial normalized PostgreSQL schema
-- Applies to a clean Supabase PostgreSQL database.
-- No demo data is inserted by this migration.
-- =============================================================================
create extension if not exists pgcrypto;

create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Organization & access management
-- -----------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  domain text,
  currency text not null default 'USD' check (char_length(currency) = 3),
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  key text primary key check (key in (
    'founder', 'sales_manager', 'business_development_manager',
    'sales_executive', 'account_manager', 'sales_operations_admin'
  )),
  label text not null,
  created_at timestamptz not null default now()
);

create table public.permissions (
  key text primary key,
  description text not null default ''
);

create table public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);

create table public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  email text not null,
  first_name text not null default '',
  last_name text not null default '',
  role_key text not null default 'sales_executive' references public.roles(key),
  department text not null default 'Sales',
  job_title text not null default '',
  avatar_color text not null default '#6366f1',
  timezone text not null default 'UTC',
  active boolean not null default true,
  manager_id uuid references public.user_profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, email)
);
create index on public.user_profiles (organization_id, active);
create index on public.user_profiles (manager_id);

create table public.user_roles (
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  role_key text not null references public.roles(key) on delete cascade,
  granted_by uuid references public.user_profiles(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role_key)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  manager_id uuid references public.user_profiles(id) on delete set null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);
create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- -----------------------------------------------------------------------------
-- CRM
-- -----------------------------------------------------------------------------
create table public.lead_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  type text not null default 'Manual',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  website text not null default '',
  industry text not null default '',
  company_size text not null default '',
  country text not null default '',
  state text not null default '',
  city text not null default '',
  address text not null default '',
  description text not null default '',
  linkedin text not null default '',
  owner_id uuid references public.user_profiles(id) on delete set null,
  status text not null default 'Prospect' check (status in ('Prospect','Active','Customer','Nurturing','Inactive')),
  revenue_range text not null default '',
  source_id uuid references public.lead_sources(id) on delete set null,
  tags text[] not null default '{}',
  notes text not null default '',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, lower(name))
);
create index on public.companies (organization_id, owner_id);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  first_name text not null check (char_length(trim(first_name)) > 0),
  last_name text not null check (char_length(trim(last_name)) > 0),
  email text not null check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  phone text not null default '',
  job_title text not null default '',
  department text not null default '',
  company_id uuid references public.companies(id) on delete set null,
  linkedin text not null default '',
  location text not null default '',
  owner_id uuid not null references public.user_profiles(id) on delete restrict,
  relationship_status text not null default 'New',
  notes text not null default '',
  tags text[] not null default '{}',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, lower(email))
);
create index on public.contacts (organization_id, company_id);
create index on public.contacts (organization_id, owner_id);

create table public.company_contacts (
  company_id uuid not null references public.companies(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  primary key (company_id, contact_id)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  type text not null default 'Email',
  description text not null default '',
  channel text not null default '',
  start_date timestamptz not null,
  end_date timestamptz not null,
  budget numeric(14,2) not null default 0 check (budget >= 0),
  target_audience text not null default '',
  owner_id uuid not null references public.user_profiles(id) on delete restrict,
  status text not null default 'Planned' check (status in ('Planned','Active','Paused','Completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  unique (organization_id, name)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  lead_code text not null,
  first_name text not null check (char_length(trim(first_name)) > 0),
  last_name text not null check (char_length(trim(last_name)) > 0),
  email text not null check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  phone text not null default '',
  alternate_phone text not null default '',
  job_title text not null default '',
  company text not null default '',
  company_id uuid references public.companies(id) on delete set null,
  website text not null default '',
  industry text not null default '',
  company_size text not null default '',
  country text not null default '',
  state text not null default '',
  city text not null default '',
  address text not null default '',
  linkedin text not null default '',
  source_id uuid not null references public.lead_sources(id) on delete restrict,
  campaign_id uuid references public.campaigns(id) on delete set null,
  assigned_to uuid references public.user_profiles(id) on delete set null,
  status text not null default 'New' check (status in (
    'New','Not Contacted','Contacted','Responded','Qualified','Unqualified','Nurturing','Converted','Lost'
  )),
  temperature text not null default 'Warm' check (temperature in ('Hot','Warm','Cold')),
  priority text not null default 'Medium' check (priority in ('Low','Medium','High','Urgent')),
  estimated_value numeric(14,2) not null default 0 check (estimated_value >= 0),
  expected_conversion_date timestamptz,
  last_contacted_date timestamptz,
  next_follow_up_date timestamptz,
  description text not null default '',
  tags text[] not null default '{}',
  created_by uuid references public.user_profiles(id) on delete set null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, lower(email)),
  unique (organization_id, lead_code)
);
create index on public.leads (organization_id, status, created_at desc);
create index on public.leads (organization_id, assigned_to);
create index on public.leads (organization_id, source_id);
create index on public.leads (organization_id, next_follow_up_date);

create table public.lead_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  lead_id uuid not null references public.leads(id) on delete cascade,
  from_user_id uuid references public.user_profiles(id) on delete set null,
  to_user_id uuid not null references public.user_profiles(id) on delete restrict,
  assigned_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now()
);
create index on public.lead_assignments (organization_id, lead_id, created_at desc);

create table public.lead_status_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  lead_id uuid not null references public.leads(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.user_profiles(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table public.lead_scores (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  lead_id uuid not null references public.leads(id) on delete cascade,
  business_fit smallint not null default 0 check (business_fit between 0 and 20),
  budget smallint not null default 0 check (budget between 0 and 20),
  authority smallint not null default 0 check (authority between 0 and 20),
  need smallint not null default 0 check (need between 0 and 20),
  timeline smallint not null default 0 check (timeline between 0 and 20),
  engagement smallint not null default 0 check (engagement between 0 and 20),
  company_suitability smallint not null default 0 check (company_suitability between 0 and 20),
  total smallint not null default 0 check (total between 0 and 140),
  explanation text not null default '',
  overridden boolean not null default false,
  source text not null default 'system' check (source in ('system','ai')),
  created_at timestamptz not null default now()
);
create index on public.lead_scores (organization_id, lead_id, created_at desc);

create table public.campaign_leads (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (campaign_id, lead_id)
);

-- -----------------------------------------------------------------------------
-- Sales
-- -----------------------------------------------------------------------------
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null check (char_length(trim(name)) > 0),
  company_id uuid not null references public.companies(id) on delete restrict,
  contact_id uuid references public.contacts(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  owner_id uuid not null references public.user_profiles(id) on delete restrict,
  value numeric(14,2) not null default 0 check (value >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  stage text not null default 'Discovery' check (stage in (
    'Discovery','Requirement Gathering','Solution Proposed','Proposal Sent',
    'Negotiation','Verbal Agreement','Closed Won','Closed Lost'
  )),
  probability smallint not null default 10 check (probability between 0 and 100),
  expected_close_date timestamptz not null,
  actual_close_date timestamptz,
  source_id uuid references public.lead_sources(id) on delete set null,
  competitors text[] not null default '{}',
  products text[] not null default '{}',
  description text not null default '',
  notes text not null default '',
  lost_reason text,
  priority text not null default 'Medium' check (priority in ('Low','Medium','High','Urgent')),
  last_activity_at timestamptz not null default now(),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.opportunities (organization_id, stage, expected_close_date);
create index on public.opportunities (organization_id, owner_id);
create index on public.opportunities (organization_id, lead_id);

create table public.opportunity_stage_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  from_stage text,
  to_stage text not null,
  changed_by uuid references public.user_profiles(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index on public.opportunity_stage_history (organization_id, opportunity_id, created_at desc);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  title text not null check (char_length(trim(title)) > 0),
  type text not null check (type in ('Call','Email','Meeting','Task','Follow-up','Demo','Proposal Review','Internal Discussion')),
  lead_id uuid references public.leads(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  assigned_to uuid not null references public.user_profiles(id) on delete restrict,
  due_date timestamptz not null,
  due_time text not null default '',
  priority text not null default 'Medium' check (priority in ('Low','Medium','High','Urgent')),
  status text not null default 'Pending' check (status in ('Pending','In Progress','Completed','Cancelled','Overdue')),
  description text not null default '',
  completion_notes text not null default '',
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.activities (organization_id, assigned_to, due_date);
create index on public.activities (organization_id, status, due_date);

create table public.activity_participants (
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  primary key (activity_id, user_id)
);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  title text not null check (char_length(trim(title)) > 0),
  start_at timestamptz not null,
  end_at timestamptz not null,
  timezone text not null default 'UTC',
  lead_id uuid references public.leads(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  agenda text not null default '',
  description text not null default '',
  outcome text not null default '',
  notes text not null default '',
  follow_up_actions text not null default '',
  reminder_minutes integer not null default 15 check (reminder_minutes >= 0),
  status text not null default 'Scheduled' check (status in ('Scheduled','Completed','Cancelled')),
  external_calendar_event_id text,
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);
create index on public.meetings (organization_id, start_at);
create index on public.meetings (organization_id, opportunity_id);

create table public.meeting_participants (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  primary key (meeting_id, user_id)
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  number text not null,
  title text not null check (char_length(trim(title)) > 0),
  customer text not null,
  company_id uuid references public.companies(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  prepared_by uuid not null references public.user_profiles(id) on delete restrict,
  issue_date timestamptz not null,
  expiration_date timestamptz not null,
  tax_pct numeric(5,2) not null default 0 check (tax_pct between 0 and 100),
  currency text not null default 'USD' check (char_length(currency) = 3),
  payment_terms text not null default '',
  scope text not null default '',
  delivery_timeline text not null default '',
  terms text not null default '',
  status text not null default 'Draft' check (status in ('Draft','Under Review','Approved','Sent','Viewed','Accepted','Rejected','Expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expiration_date >= issue_date),
  unique (organization_id, number)
);
create index on public.proposals (organization_id, status);

create table public.proposal_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text not null default '',
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100)
);
create index on public.proposal_items (organization_id, proposal_id);

create table public.proposal_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  approver_id uuid not null references public.user_profiles(id),
  decision text not null check (decision in ('Approved','Rejected')),
  note text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Management
-- -----------------------------------------------------------------------------
create table public.sales_targets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  period text not null check (period in ('Monthly','Quarterly','Annual')),
  type text not null check (type in ('Revenue','Leads','Qualified Leads','Meetings','Opportunities','Closed Deals')),
  target_value numeric(14,2) not null check (target_value > 0),
  start_date timestamptz not null,
  end_date timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.target_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  target_id uuid not null references public.sales_targets(id) on delete cascade,
  user_id uuid references public.user_profiles(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(user_id, team_id) = 1)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  link text,
  read boolean not null default false,
  dedupe_key text,
  created_at timestamptz not null default now(),
  unique (organization_id, dedupe_key)
);
create index on public.notifications (organization_id, user_id, read, created_at desc);

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  category text not null default 'Outreach',
  subject text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.communications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  direction text not null check (direction in ('Inbound','Outbound')),
  channel text not null check (channel in ('Email','Call','Message')),
  subject text not null default '',
  body text not null default '',
  from_address text not null default '',
  to_address text not null default '',
  lead_id uuid references public.leads(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  owner_id uuid not null references public.user_profiles(id),
  sent_at timestamptz not null default now(),
  status text not null default 'Draft' check (status in ('Draft','Sent','Received','Failed')),
  provider_sent boolean not null default false,
  external_message_id text
);
create index on public.communications (organization_id, lead_id, sent_at desc);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  entity text not null,
  entity_id uuid not null,
  author_id uuid not null references public.user_profiles(id),
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now()
);
create index on public.notes (organization_id, entity, entity_id);

-- -----------------------------------------------------------------------------
-- Infrastructure
-- -----------------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  entity text not null,
  entity_id uuid not null,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 20971520),
  uploaded_by uuid not null references public.user_profiles(id),
  created_at timestamptz not null default now()
);
create index on public.attachments (organization_id, entity, entity_id);

create table public.automation_workflows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  description text not null default '',
  trigger text not null,
  action text not null,
  category text not null default 'General',
  enabled boolean not null default false,
  configured boolean not null default false,
  webhook_path text,
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.automation_executions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  workflow_id uuid not null references public.automation_workflows(id) on delete cascade,
  status text not null check (status in ('Success','Failed','Skipped')),
  message text not null default '',
  duration_ms integer not null default 0,
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique (organization_id, idempotency_key)
);

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  category text not null,
  description text not null default '',
  connected boolean not null default false,
  configured boolean not null default false,
  status text not null default 'Not configured',
  error_message text,
  last_sync_at timestamptz,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  integration_id uuid not null references public.integrations(id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  entity text not null,
  external_id text,
  status text not null check (status in ('Success','Failed','Skipped')),
  details text not null default '',
  created_at timestamptz not null default now()
);
create index on public.sync_logs (organization_id, integration_id, created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  actor_id uuid references public.user_profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (organization_id, created_at desc);
create index on public.audit_logs (organization_id, entity, entity_id);
