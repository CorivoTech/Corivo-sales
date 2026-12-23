#!/usr/bin/env node
import { loadConfig, validUrl, looksLikePlaceholder, redact } from '../server/lib/config.mjs';

const env = process.env;
const cfg = loadConfig(env);
const problems = [];

function present(key) {
  const v = (env[key] ?? '').trim();
  if (!v) return false;
  if (looksLikePlaceholder(v)) { problems.push(`${key} appears to be a placeholder`); return false; }
  return true;
}
function checkUrl(key) {
  const v = (env[key] ?? '').trim();
  if (!v) return false;
  if (!validUrl(v)) { problems.push(`${key} is not a valid URL`); return false; }
  return true;
}
function section(name, status, detail = '') {
  console.log(`${name}: ${status}${detail ? ' — ' + detail : ''}`);
}

const supabaseUrl = checkUrl('SUPABASE_URL');
const anonKey = present('VITE_SUPABASE_ANON_KEY') || present('SUPABASE_ANON_KEY');
const serviceKey = present('SUPABASE_SERVICE_ROLE_KEY');
const dbUrl = (env.DATABASE_URL ?? '').trim();
if (dbUrl && !/^postgres(ql)?:\/\//i.test(dbUrl)) problems.push('DATABASE_URL must be a postgresql:// URL');
const apiUrl = checkUrl('VITE_API_BASE_URL');
checkUrl('APP_BASE_URL');
checkUrl('CORS_ALLOWED_ORIGINS');

const supabaseReady = supabaseUrl && anonKey && serviceKey && dbUrl && problems.length === 0;
section('CORE APPLICATION', problems.length ? 'INVALID CONFIGURATION' : 'READY', problems.length ? problems.join('; ') : `${cfg.nodeEnv}`);
section('SUPABASE', supabaseReady ? 'READY' : 'MISSING REQUIRED CONFIGURATION',
  [!supabaseUrl && 'SUPABASE_URL', !anonKey && 'VITE_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY', !serviceKey && 'SUPABASE_SERVICE_ROLE_KEY', !dbUrl && 'DATABASE_URL'].filter(Boolean).join(', '));

const aiOk = present('AI_PROVIDER') && present('AI_MODEL') && present('AI_API_KEY');
section('AI PROVIDER', aiOk ? 'CONFIGURED (UNVERIFIED)' : 'NOT CONFIGURED');

const n8nOk = checkUrl('N8N_BASE_URL', false) && present('N8N_WEBHOOK_SECRET');
section('N8N', n8nOk ? 'CONFIGURED (UNVERIFIED)' : 'NOT CONFIGURED');

const zohoOk = present('ZOHO_CLIENT_ID') && present('ZOHO_CLIENT_SECRET') && present('ZOHO_REDIRECT_URI');
section('ZOHO CRM', zohoOk ? 'CONFIGURED (UNVERIFIED)' : 'NOT CONFIGURED');

const msOk = present('MICROSOFT_CLIENT_ID') && present('MICROSOFT_CLIENT_SECRET') && present('MICROSOFT_TENANT_ID');
section('MICROSOFT', msOk ? 'CONFIGURED (UNVERIFIED)' : 'NOT CONFIGURED');

const emailOk = msOk && present('EMAIL_FROM_ADDRESS');
section('EMAIL DELIVERY', emailOk ? 'CONFIGURED (UNVERIFIED)' : 'NOT CONFIGURED');

if (cfg.isProduction && (cfg.allowDemoSeed || cfg.adminProvisioningEnabled)) {
  problems.push('Demo seeding or admin provisioning flags cannot be enabled in production');
}
if (cfg.isProduction && !apiUrl) problems.push('VITE_API_BASE_URL is required in production');

console.log('\nSecret values are never printed. Use `npm run check:integrations` for live non-destructive connection tests.');
if (problems.length) {
  console.error(`\nConfiguration check failed (${problems.length} issue(s)).`);
  process.exit(1);
}
if (!supabaseReady) {
  console.log('\nCore production credentials are still missing. See docs/PRODUCTION_CREDENTIALS_INVENTORY.md.');
  process.exit(2);
}
console.log('\nAll mandatory configuration variables are present. Run integration health checks to verify connectivity.');
