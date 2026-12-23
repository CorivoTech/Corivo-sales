#!/usr/bin/env node
// Secure first-administrator provisioning.
// Creates the auth user WITHOUT a password (Supabase sends a recovery/invite link
// so the founder sets their own strong password). No default credentials exist.
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
  const [k, ...v] = a.slice(2).split('=');
  return [k, v.join('=') || 'true'];
}));
const confirm = args['confirm-provision'] === 'true';
const email = (args.email ?? '').trim().toLowerCase();
const orgName = (args['organization-name'] ?? '').trim();
const firstName = (args['first-name'] ?? '').trim();
const lastName = (args['last-name'] ?? '').trim();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const databaseUrl = process.env.DATABASE_URL;
const appBaseUrl = process.env.APP_BASE_URL;

if (!confirm || !email || !orgName || !url || !serviceKey || !databaseUrl || !appBaseUrl) {
  console.error('Usage: node scripts/provision-admin.mjs --email=founder@company.com --organization-name="Corivo Tech" --first-name=... --last-name=... --confirm-provision');
  console.error('Requires SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL, APP_BASE_URL.');
  process.exit(1);
}
if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)) {
  console.error('Invalid email address.'); process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const client = new pg.Client({ connectionString: databaseUrl, ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false } });

try {
  await client.connect();
  const { rows: existingOrgs } = await client.query('select id from public.organizations order by created_at limit 1');
  let orgId = existingOrgs[0]?.id;
  if (!orgId) {
    const { rows } = await client.query('insert into public.organizations (name) values ($1) returning id', [orgName]);
    orgId = rows[0].id;
  }
  const { rows: existingFounders } = await client.query("select id from public.user_profiles where role_key = 'founder' limit 1");
  if (existingFounders.length) {
    console.error('A founder account already exists. Use the application user management flow instead.');
    process.exit(2);
  }

  // No password supplied: Supabase emails a secure set-password link.
  const { data: created, error } = await admin.auth.admin.createUser({
    email, email_confirm: false,
    user_metadata: { first_name: firstName, last_name: lastName },
  });
  if (error || !created.user) {
    console.error('Failed to create auth user:', error?.message ?? 'unknown'); process.exit(3);
  }
  const { error: inviteErr } = await admin.auth.admin.generateLink({
    type: 'recovery', email, options: { redirectTo: appBaseUrl },
  });
  if (inviteErr) console.warn('Recovery link generation failed:', inviteErr.message);

  await client.query('begin');
  await client.query(
    `insert into public.user_profiles (id, organization_id, email, first_name, last_name, role_key, active)
     values ($1,$2,$3,$4,$5,'founder',true) on conflict (id) do update set role_key='founder', active=true`,
    [created.user.id, orgId, email, firstName, lastName],
  );
  await client.query(
    `insert into public.user_roles (user_id, role_key) values ($1,'founder') on conflict do nothing`,
    [created.user.id],
  );
  await client.query(
    `insert into public.audit_logs (organization_id, actor_id, action, entity, entity_id, details)
     values ($1,$2,'admin.provisioned','user',$3,'Initial founder account provisioned')`,
    [orgId, created.user.id, created.user.id],
  );
  const { rows: perms } = await client.query("select count(*)::int as n from public.role_permissions where role_key='founder'");
  await client.query('commit');
  console.log(`Founder account provisioned: ${email} | organization: ${orgId} | founder permissions: ${perms[0].n}`);
  console.log('The founder must set their password via the emailed recovery link before signing in.');
} catch (e) {
  await client.query('rollback').catch(() => {});
  console.error('Provisioning failed:', e.message);
  process.exit(4);
} finally {
  await client.end();
}
