#!/usr/bin/env node
// Safe, non-destructive connection checks. Never sends email, creates records,
// creates calendar events or triggers workflows.
import { loadConfig } from '../server/lib/config.mjs';
import { checkReadiness } from '../server/lib/supabase.mjs';
import { testConnection as testAi, aiStatus } from '../server/adapters/ai.mjs';
import { testConnection as testN8n, n8nStatus } from '../server/adapters/n8n.mjs';
import { testConnection as testZoho, zohoStatus } from '../server/adapters/zoho.mjs';
import { testConnection as testMicrosoft, microsoftStatus } from '../server/adapters/microsoft.mjs';

const cfg = loadConfig();
const results = [];

const db = await checkReadiness(cfg);
results.push({ service: 'Supabase / PostgreSQL', status: db.ready ? 'CONNECTED' : cfg.supabase.configured ? 'ERROR' : 'NOT_CONFIGURED', detail: db.reason ?? 'Read-only query succeeded', action: db.ready ? 'None' : 'Verify SUPABASE_URL, SERVICE_ROLE_KEY and DATABASE_URL' });

const ai = cfg.ai.configured ? await testAi(cfg) : aiStatus(cfg);
results.push({ service: 'AI Provider', status: ai.status, detail: ai.error ?? ai.model ?? '', action: ai.status === 'CONNECTED' ? 'None' : 'Configure AI_PROVIDER, AI_MODEL, AI_API_KEY' });

const n8n = cfg.n8n.configured ? await testN8n(cfg) : n8nStatus(cfg);
results.push({ service: 'n8n', status: n8n.status, detail: n8n.error ?? '', action: n8n.status === 'CONNECTED' ? 'None' : 'Configure N8N_BASE_URL, N8N_API_KEY, N8N_WEBHOOK_SECRET' });

const zoho = cfg.zoho.configured ? await testZoho(cfg) : zohoStatus(cfg);
results.push({ service: 'Zoho CRM', status: zoho.status, detail: zoho.error ?? '', action: zoho.status === 'CONNECTED' ? 'None' : 'Complete Zoho OAuth setup and token exchange' });

const ms = cfg.microsoft.configured ? await testMicrosoft(cfg) : microsoftStatus(cfg);
results.push({ service: 'Microsoft Identity', status: ms.status, detail: ms.error ?? '', action: ms.status === 'CONNECTED' ? 'None' : 'Complete Microsoft OAuth consent and token exchange' });

console.log('Corivo Sales — Integration health check (read-only)');
console.log('Checked at:', new Date().toISOString());
for (const r of results) {
  console.log(`${r.service.padEnd(24)} ${r.status.padEnd(22)} ${r.detail ? '| ' + r.detail : ''}`);
  if (r.action !== 'None') console.log(`  corrective action: ${r.action}`);
}
const fatal = results.find((r) => r.service.startsWith('Supabase') && r.status !== 'CONNECTED');
if (fatal) process.exit(1);
