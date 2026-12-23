#!/usr/bin/env node
// Development JSON -> PostgreSQL migration utility.
// Dry-run by default. Never imports fictional demo records into production unless
// explicitly authorized with --allow-demo, and never overwrites existing data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceFile = path.join(root, 'server', 'data', 'db.json');
const dryRun = !process.argv.includes('--confirm-import');
const allowDemo = process.argv.includes('--allow-demo');
const allowMerge = process.argv.includes('--allow-merge');
const url = process.env.DATABASE_URL;

if (!fs.existsSync(sourceFile)) { console.error('No development database found at server/data/db.json'); process.exit(1); }
if (!url) { console.error('DATABASE_URL is required.'); process.exit(1); }

const src = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
const required = ['organizations', 'users', 'leads', 'companies', 'opportunities'];
for (const k of required) {
  if (!Array.isArray(src[k])) { console.error(`Invalid source: missing array ${k}`); process.exit(1); }
}
const isDemo = (src.organizations ?? []).some((o) => /demo/i.test(o.name ?? '')) || /corivo\.demo/i.test(src.organizations?.[0]?.domain ?? '');
if (isDemo && !allowDemo) {
  console.error('Source contains fictional demo data. Refusing to import into production.');
  console.error('If this is an intentional staging/demo load, re-run with --allow-demo.');
  process.exit(2);
}
if (dryRun) console.log('DRY RUN — no writes will be performed.');

const client = new pg.Client({ connectionString: url, ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false } });
const idMap = new Map();
const mapId = (oldId) => {
  if (!oldId) return null;
  if (!idMap.has(oldId)) idMap.set(oldId, randomUUID());
  return idMap.get(oldId);
};
const iso = (v) => (v ? new Date(v).toISOString() : null);
const report = {};

try {
  await client.connect();
  const { rows: existing } = await client.query('select count(*)::int as n from public.organizations');
  if (existing[0].n > 0 && !allowMerge) {
    console.error('Target database already has organizations. Refusing to overwrite. Use --allow-merge only after backup.');
    process.exit(3);
  }
  if (!dryRun) await client.query('begin');

  const insert = async (table, rows, transform) => {
    const valid = rows.filter((r) => r && r.id);
    report[table] = valid.length;
    if (dryRun || !valid.length) return;
    for (const row of valid) {
      const cols = transform(row);
      const keys = Object.keys(cols);
      const values = keys.map((k) => cols[k]);
      const params = keys.map((_, i) => `$${i + 1}`);
      await client.query(`insert into public.${table} (${keys.join(',')}) values (${params.join(',')}) on conflict do nothing`, values);
    }
  };

  await insert('organizations', src.organizations, (o) => ({
    id: mapId(o.id), name: o.name, domain: o.domain ?? null, currency: o.currency ?? 'USD', timezone: o.timezone ?? 'UTC',
  }));
  await insert('lead_sources', src.leadSources ?? [], (s) => ({
    id: mapId(s.id), organization_id: mapId(s.organizationId), name: s.name, type: s.type ?? 'Manual', active: s.active ?? true,
  }));
  await insert('teams', src.teams ?? [], (t) => ({
    id: mapId(t.id), organization_id: mapId(t.organizationId), name: t.name, description: t.description ?? '',
  }));
  // User profiles are only created where a matching Supabase auth.users record exists.
  await insert('user_profiles', src.users ?? [], (u) => ({
    id: u.id, organization_id: mapId(u.organizationId), email: u.email,
    first_name: u.firstName ?? '', last_name: u.lastName ?? '', role_key: u.role ?? 'sales_executive',
    department: u.department ?? 'Sales', job_title: u.jobTitle ?? '', active: u.active ?? true,
  }));
  await insert('companies', src.companies ?? [], (c) => ({
    id: mapId(c.id), organization_id: mapId(c.organizationId), name: c.name, website: c.website ?? '',
    industry: c.industry ?? '', company_size: c.companySize ?? '', country: c.country ?? '', state: c.state ?? '',
    city: c.city ?? '', address: c.address ?? '', description: c.description ?? '', linkedin: c.linkedin ?? '',
    owner_id: mapId(c.ownerId), status: c.status ?? 'Prospect', revenue_range: c.revenueRange ?? '',
    source_id: mapId(c.sourceId), tags: c.tags ?? [], notes: c.notes ?? '',
  }));
  await insert('contacts', src.contacts ?? [], (c) => ({
    id: mapId(c.id), organization_id: mapId(c.organizationId), first_name: c.firstName, last_name: c.lastName,
    email: c.email, phone: c.phone ?? '', job_title: c.jobTitle ?? '', department: c.department ?? '',
    company_id: mapId(c.companyId), linkedin: c.linkedin ?? '', location: c.location ?? '',
    owner_id: mapId(c.ownerId), relationship_status: c.relationshipStatus ?? 'New', notes: c.notes ?? '', tags: c.tags ?? [],
  }));
  await insert('campaigns', src.campaigns ?? [], (c) => ({
    id: mapId(c.id), organization_id: mapId(c.organizationId), name: c.name, type: c.type ?? 'Email',
    description: c.description ?? '', channel: c.channel ?? '', start_date: iso(c.startDate) ?? new Date().toISOString(),
    end_date: iso(c.endDate) ?? new Date().toISOString(), budget: c.budget ?? 0, target_audience: c.targetAudience ?? '',
    owner_id: mapId(c.ownerId), status: c.status ?? 'Planned',
  }));
  await insert('leads', src.leads ?? [], (l) => ({
    id: mapId(l.id), organization_id: mapId(l.organizationId), lead_code: l.leadId ?? `LD-${mapId(l.id).slice(0, 8)}`,
    first_name: l.firstName, last_name: l.lastName, email: l.email, phone: l.phone ?? '',
    job_title: l.jobTitle ?? '', company: l.company ?? '', company_id: mapId(l.companyId),
    source_id: mapId(l.sourceId), campaign_id: mapId(l.campaignId), assigned_to: mapId(l.assignedTo),
    status: l.status ?? 'New', temperature: l.temperature ?? 'Warm', priority: l.priority ?? 'Medium',
    estimated_value: l.estimatedValue ?? 0, expected_conversion_date: iso(l.expectedConversionDate),
    last_contacted_date: iso(l.lastContactedDate), next_follow_up_date: iso(l.nextFollowUpDate),
    description: l.description ?? '', tags: l.tags ?? [], created_by: mapId(l.createdBy), archived: l.archived ?? false,
  }));
  await insert('opportunities', src.opportunities ?? [], (o) => ({
    id: mapId(o.id), organization_id: mapId(o.organizationId), name: o.name, company_id: mapId(o.companyId),
    contact_id: mapId(o.contactId), lead_id: mapId(o.leadId), owner_id: mapId(o.ownerId),
    value: o.value ?? 0, currency: o.currency ?? 'USD', stage: o.stage ?? 'Discovery',
    probability: o.probability ?? 10, expected_close_date: iso(o.expectedCloseDate) ?? new Date().toISOString(),
    actual_close_date: iso(o.actualCloseDate), source_id: mapId(o.sourceId), competitors: o.competitors ?? [],
    products: o.products ?? [], description: o.description ?? '', notes: o.notes ?? '',
    lost_reason: o.lostReason, priority: o.priority ?? 'Medium', last_activity_at: iso(o.lastActivityAt) ?? new Date().toISOString(),
  }));
  await insert('activities', src.activities ?? [], (a) => ({
    id: mapId(a.id), organization_id: mapId(a.organizationId), title: a.title, type: a.type,
    lead_id: mapId(a.leadId), contact_id: mapId(a.contactId), company_id: mapId(a.companyId),
    opportunity_id: mapId(a.opportunityId), assigned_to: mapId(a.assignedTo),
    due_date: iso(a.dueDate) ?? new Date().toISOString(), due_time: a.dueTime ?? '',
    priority: a.priority ?? 'Medium', status: a.status ?? 'Pending', description: a.description ?? '',
    completion_notes: a.completionNotes ?? '', created_by: mapId(a.createdBy),
  }));
  await insert('meetings', src.meetings ?? [], (m) => ({
    id: mapId(m.id), organization_id: mapId(m.organizationId), title: m.title,
    start_at: iso(m.start) ?? new Date().toISOString(), end_at: iso(m.end) ?? new Date().toISOString(),
    timezone: m.timezone ?? 'UTC', lead_id: mapId(m.leadId), contact_id: mapId(m.contactId),
    company_id: mapId(m.companyId), opportunity_id: mapId(m.opportunityId), agenda: m.agenda ?? '',
    description: m.description ?? '', outcome: m.outcome ?? '', notes: m.notes ?? '',
    follow_up_actions: m.followUpActions ?? '', reminder_minutes: m.reminderMinutes ?? 15,
    status: m.status ?? 'Scheduled', created_by: mapId(m.createdBy),
  }));
  await insert('proposals', src.proposals ?? [], (p) => ({
    id: mapId(p.id), organization_id: mapId(p.organizationId), number: p.number, title: p.title,
    customer: p.customer, company_id: mapId(p.companyId), opportunity_id: mapId(p.opportunityId),
    prepared_by: mapId(p.preparedBy), issue_date: iso(p.issueDate) ?? new Date().toISOString(),
    expiration_date: iso(p.expirationDate) ?? new Date().toISOString(), tax_pct: p.taxPct ?? 0,
    currency: p.currency ?? 'USD', payment_terms: p.paymentTerms ?? '', scope: p.scope ?? '',
    delivery_timeline: p.deliveryTimeline ?? '', terms: p.terms ?? '', status: p.status ?? 'Draft',
  }));
  const allItems = (src.proposals ?? []).flatMap((p) =>
    (p.items ?? []).map((i) => ({ ...i, proposalId: p.id, organizationId: p.organizationId })));
  await insert('proposal_items', allItems, (x) => ({
    id: mapId(x.id), organization_id: mapId(x.organizationId), proposal_id: mapId(x.proposalId),
    name: x.name, description: x.description ?? '', quantity: x.quantity ?? 1,
    unit_price: x.unitPrice ?? 0, discount_pct: x.discountPct ?? 0,
  }));
  await insert('email_templates', src.emailTemplates ?? [], (t) => ({
    id: mapId(t.id), organization_id: mapId(t.organizationId), name: t.name,
    category: t.category ?? 'Outreach', subject: t.subject, body: t.body,
  }));
  await insert('automation_workflows', src.workflows ?? [], (w) => ({
    id: mapId(w.id), organization_id: mapId(w.organizationId), name: w.name,
    description: w.description ?? '', trigger: w.trigger, action: w.action, category: w.category ?? 'General',
    enabled: w.enabled ?? false, configured: w.configured ?? false, webhook_path: w.webhookPath,
  }));
  await insert('integrations', src.integrations ?? [], (i) => ({
    id: mapId(i.id), organization_id: mapId(i.organizationId), name: i.name,
    category: i.category, description: i.description ?? '', connected: false, configured: false, status: 'Not configured',
  }));

  if (!dryRun) await client.query('commit');
  console.log('Migration summary:', report);
  console.log(dryRun ? 'Dry run complete. Re-run with --confirm-import to write.' : 'Import complete.');
} catch (e) {
  if (!dryRun) await client.query('rollback').catch(() => {});
  console.error('Migration failed:', e.message);
  process.exit(4);
} finally {
  await client.end();
}
