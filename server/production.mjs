// =============================================================================
// Corivo Sales — Production API Server
// Authenticated requests → Supabase JWT verification → PostgreSQL RLS enforcement
// → service-layer validation & audit logging. No JSON-file or localStorage fallback.
// =============================================================================
import { loadConfig } from './lib/config.mjs';
import { logger } from './lib/logger.mjs';
import {
  ApiError, ok, fail, readBody, bearerToken, createRateLimiter, requestContext,
} from './lib/http.mjs';
import { createClient } from '@supabase/supabase-js';
import { getAdminClient, getUserClient, authenticateRequest, checkReadiness } from './lib/supabase.mjs';
import { can, MUTATION_PERMISSIONS, INTERNAL_COLLECTIONS } from './lib/permissions.mjs';
import { schemas, validate } from './lib/validation.mjs';
import { tableFor, toDbRow, fromDbRow, toDomainDatabase } from './lib/translate.mjs';
import { aiStatus, testConnection as testAi, generate } from './adapters/ai.mjs';
import { n8nStatus, testConnection as testN8n, triggerWorkflow } from './adapters/n8n.mjs';
import { zohoStatus, testConnection as testZoho } from './adapters/zoho.mjs';
import { microsoftStatus, testConnection as testMicrosoft } from './adapters/microsoft.mjs';
import { uploadFile, signedDownloadUrl, deleteFile } from './adapters/storage.mjs';

const config = loadConfig();
if (config.isProduction && !config.supabase.configured) {
  logger.error('startup_aborted', { reason: 'SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are mandatory in production' });
  process.exit(1);
}

const limiter = createRateLimiter(config.rateLimit);
const publicLimiter = createRateLimiter({ maxRequests: 30, windowMs: 60_000 });
const anonClient = config.supabase.url && config.supabase.anonKey
  ? createClient(config.supabase.url, config.supabase.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

const COLLECTIONS = [
  'organizations', 'users', 'teams', 'leadSources', 'leads', 'statusHistory', 'contacts',
  'companies', 'opportunities', 'opportunityStageHistory', 'activities', 'meetings',
  'proposals', 'proposalItems', 'proposalApprovals', 'campaigns', 'targets',
  'targetAssignments', 'notifications', 'communications', 'emailTemplates', 'notes',
  'auditLogs', 'workflows', 'executions', 'integrations', 'attachments',
];

async function loadWorkspace(profile, userClient) {
  const entries = await Promise.all(COLLECTIONS.map(async (collection) => {
    const table = tableFor(collection);
    if (!table) return [collection, []];
    try {
      const { data, error } = await userClient.from(table).select('*');
      if (error) { logger.warn('workspace_table_skipped', { table, code: error.code }); return [collection, []]; }
      return [collection, data ?? []];
    } catch (e) {
      logger.warn('workspace_table_error', { table, message: e.message });
      return [collection, []];
    }
  }));
  return toDomainDatabase(Object.fromEntries(entries));
}

async function writeAudit(admin, profile, action, entity, entityId, details) {
  await admin.from('audit_logs').insert({
    organization_id: profile.organization_id,
    actor_id: profile.id,
    action, entity, entity_id: String(entityId), details,
  });
}

function allowedRedirect(url) {
  if (!url || !config.appBaseUrl) return config.appBaseUrl || undefined;
  try {
    const a = new URL(url), b = new URL(config.appBaseUrl);
    return a.origin === b.origin ? url : b.origin + '/';
  } catch { return config.appBaseUrl; }
}

async function handle(req, res, requestId) {
  const url = new URL(req.url ?? '/', `http://${config.host}:${config.port}`);
  const path = url.pathname;
  const method = req.method;
  const ip = (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.socket.remoteAddress || 'unknown').trim();

  if (method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  // Liveness & readiness
  if (method === 'GET' && path === '/api/health') {
    return ok(res, { status: 'ok', service: 'corivo-production-api', env: config.nodeEnv, supabaseConfigured: config.supabase.configured }, requestId);
  }
  if (method === 'GET' && path === '/api/health/ready') {
    const ready = await checkReadiness(config);
    return jsonReady(res, ready, requestId);
  }

  const rl = limiter(ip);
  if (!rl.allowed) throw new ApiError(429, 'Too many requests', 'RATE_LIMITED');

  // Public website lead submission (strictly validated, rate-limited, honeypot)
  if (method === 'POST' && path === '/api/webhooks/website-lead') {
    if (!publicLimiter(ip).allowed) throw new ApiError(429, 'Too many submissions', 'RATE_LIMITED');
    if (!config.supabase.configured) throw new ApiError(503, 'Backend not configured', 'BACKEND_NOT_CONFIGURED');
    const input = validate(schemas.websiteLead, await readBody(req));
    const admin = getAdminClient(config);
    const { data: source } = await admin.from('lead_sources')
      .select('id').eq('organization_id', input.organizationId).ilike('name', input.sourceName).maybeSingle();
    if (!source) throw new ApiError(400, 'Unknown lead source for organization', 'INVALID_SOURCE');
    const { data: existing } = await admin.from('leads')
      .select('id').eq('organization_id', input.organizationId).ilike('email', input.email).maybeSingle();
    if (existing) return ok(res, { created: false, duplicate: true }, requestId, 200);
    const code = `LD-${Date.now().toString(36).toUpperCase()}`;
    const { data: lead, error } = await admin.from('leads').insert({
      organization_id: input.organizationId, lead_code: code,
      first_name: input.firstName, last_name: input.lastName, email: input.email,
      phone: input.phone, company: input.company, source_id: source.id,
      description: input.message, status: 'New', created_by: null,
    }).select().single();
    if (error) throw new ApiError(500, 'Unable to create lead', 'INSERT_FAILED');
    await admin.from('audit_logs').insert({
      organization_id: input.organizationId, actor_id: null, action: 'website_lead.created',
      entity: 'lead', entity_id: lead.id, details: `Inbound website lead ${code}`,
    });
    return ok(res, { created: true, id: lead.id, leadCode: code }, requestId, 201);
  }

  // Authentication (Supabase Auth only — no local password storage)
  if (method === 'POST' && path === '/api/auth/login') {
    if (!anonClient) throw new ApiError(503, 'Authentication provider is not configured', 'AUTH_NOT_CONFIGURED');
    const { email, password } = validate(schemas.login, await readBody(req));
    const { data, error } = await anonClient.auth.signInWithPassword({ email, password });
    if (error) throw new ApiError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
    const admin = getAdminClient(config);
    const { data: profile } = await admin.from('user_profiles').select('*').eq('id', data.user.id).single();
    if (!profile?.active) throw new ApiError(403, 'Account is inactive or not provisioned', 'ACCOUNT_INACTIVE');
    logger.info('auth_login', { requestId, userId: data.user.id });
    return ok(res, { accessToken: data.session.access_token, expiresAt: data.session.expires_at, user: fromDbRow('users', profile) }, requestId);
  }
  if (method === 'POST' && path === '/api/auth/reset') {
    if (!anonClient) throw new ApiError(503, 'Authentication provider is not configured', 'AUTH_NOT_CONFIGURED');
    const { email, redirectTo } = validate(schemas.resetRequest, await readBody(req));
    const { error } = await anonClient.auth.resetPasswordForEmail(email, { redirectTo: allowedRedirect(redirectTo) });
    if (error) logger.warn('password_reset_request_failed', { requestId, code: error.code });
    return ok(res, { accepted: true, message: 'If an account exists, a reset link was sent.' }, requestId);
  }

  // All remaining routes require a verified JWT and an active provisioned profile.
  const token = bearerToken(req);
  const { profile } = await authenticateRequest(config, token);
  const userClient = getUserClient(config, token);
  const admin = getAdminClient(config);
  const orgId = profile.organization_id;

  if (method === 'GET' && path === '/api/auth/me') {
    return ok(res, { user: fromDbRow('users', profile) }, requestId);
  }
  if (method === 'POST' && path === '/api/auth/logout') {
    await admin.auth.admin.signOut(profile.id);
    logger.info('auth_logout', { requestId, userId: profile.id });
    return ok(res, { signedOut: true }, requestId);
  }

  // Compatibility workspace endpoint — RLS filtered server-side.
  if (method === 'GET' && path === '/api/workspace') {
    return ok(res, await loadWorkspace(profile, userClient), requestId);
  }

  // Transactional RPC operations
  if (method === 'POST' && path.match(/^\/api\/leads\/[0-9a-f-]+\/convert$/i)) {
    const leadId = path.split('/')[3];
    const { data: oppId, error } = await userClient.rpc('convert_lead_to_opportunity', { p_lead_id: leadId });
    if (error) throw new ApiError(400, error.message, 'CONVERSION_FAILED');
    return ok(res, { opportunityId: oppId }, requestId, 201);
  }
  if (method === 'POST' && path.match(/^\/api\/opportunities\/[0-9a-f-]+\/stage$/i)) {
    const oppId = path.split('/')[3];
    const { stage } = validate(schemas.stageMove, await readBody(req));
    const { error } = await userClient.rpc('move_opportunity_stage', { p_opp_id: oppId, p_stage: stage });
    if (error) throw new ApiError(400, error.message, 'STAGE_CHANGE_FAILED');
    return ok(res, { stage }, requestId);
  }
  if (method === 'POST' && path.match(/^\/api\/proposals\/[0-9a-f-]+\/approve$/i)) {
    const proposalId = path.split('/')[3];
    const { note = '' } = await readBody(req);
    const { error } = await userClient.rpc('approve_proposal', { p_proposal_id: proposalId, p_note: String(note).slice(0, 500) });
    if (error) throw new ApiError(400, error.message, 'APPROVAL_FAILED');
    return ok(res, { approved: true }, requestId);
  }

  // Paginated, filterable, sortable resource endpoint (server-side)
  if (method === 'GET' && path.startsWith('/api/resources/')) {
    const collection = path.split('/')[3];
    const table = tableFor(collection);
    if (!table) throw new ApiError(404, 'Unknown resource', 'NOT_FOUND');
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 25)));
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    const orderBy = url.searchParams.get('orderBy');
    const ascending = url.searchParams.get('order') !== 'desc';
    let query = userClient.from(table).select('*', { count: 'exact' }).eq('organization_id', orgId)
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (orderBy && /^[a-z_]+$/.test(orderBy)) query = query.order(orderBy, { ascending });
    if (q && /^[A-Za-z0-9 .@_-]+$/.test(q)) {
      // Safe full-text-ish search on name/title columns where present.
      const searchCols = ['name', 'title', 'first_name', 'company', 'email'].filter((c) => c !== orderBy);
      query = query.or(searchCols.map((c) => `${c}.ilike.%${q}%`).join(','));
    }
    const { data, error, count } = await query;
    if (error) throw new ApiError(400, 'Query failed', 'QUERY_FAILED');
    return ok(res, { rows: (data ?? []).map((r) => fromDbRow(collection, r)), page, pageSize, total: count ?? 0 }, requestId);
  }

  // Authenticated mutation endpoint (permission + RLS + audit)
  if (method === 'POST' && path === '/api/mutate') {
    const { op, collection, item, id, patch } = await readBody(req);
    const table = tableFor(collection);
    if (!table) throw new ApiError(400, 'Unknown collection', 'UNKNOWN_COLLECTION');
    const needed = MUTATION_PERMISSIONS[collection]?.[op];
    if (!needed && !INTERNAL_COLLECTIONS.has(collection)) {
      throw new ApiError(403, 'Operation not permitted', 'FORBIDDEN');
    }
    if (needed && !can(profile.role_key, needed)) {
      logger.warn('permission_denied', { requestId, userId: profile.id, permission: needed });
      throw new ApiError(403, `Permission required: ${needed}`, 'FORBIDDEN');
    }

    if (op === 'create') {
      const row = toDbRow(collection, item);
      row.organization_id = orgId;
      if (collection === 'leads' && !row.lead_code) row.lead_code = `LD-${Date.now().toString(36).toUpperCase()}`;
      const { data, error } = await userClient.from(table).insert(row).select().single();
      if (error) throw new ApiError(400, error.message, 'INSERT_FAILED');
      await writeAudit(admin, profile, `${collection}.created`, collection, data.id, 'Created via API');
      return ok(res, fromDbRow(collection, data), requestId, 201);
    }
    if (op === 'update') {
      const row = toDbRow(collection, patch);
      delete row.organization_id;
      delete row.id;
      const { data, error } = await userClient.from(table).update(row).eq('id', id).eq('organization_id', orgId).select().single();
      if (error) throw new ApiError(400, error.message, 'UPDATE_FAILED');
      await writeAudit(admin, profile, `${collection}.updated`, collection, id, 'Updated via API');
      return ok(res, fromDbRow(collection, data), requestId);
    }
    if (op === 'remove') {
      const { error } = await userClient.from(table).delete().eq('id', id).eq('organization_id', orgId);
      if (error) throw new ApiError(400, error.message, 'DELETE_FAILED');
      await writeAudit(admin, profile, `${collection}.deleted`, collection, id, 'Deleted via API');
      return ok(res, { deleted: true }, requestId);
    }
    throw new ApiError(400, 'Unsupported operation', 'UNSUPPORTED_OP');
  }

  // Integration status & non-destructive connection tests
  if (method === 'GET' && path === '/api/integrations/status') {
    if (!can(profile.role_key, 'integrations:manage')) throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
    return ok(res, {
      supabase: config.supabase.configured ? { name: 'Supabase', status: (await checkReadiness(config)).ready ? 'CONNECTED' : 'ERROR' } : { name: 'Supabase', status: 'NOT_CONFIGURED' },
      ai: aiStatus(config), n8n: n8nStatus(config), zoho: zohoStatus(config), microsoft: microsoftStatus(config),
    }, requestId);
  }
  if (method === 'POST' && path.startsWith('/api/integrations/') && path.endsWith('/test')) {
    if (!can(profile.role_key, 'integrations:manage')) throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
    const name = path.split('/')[3];
    const results = { ai: testAi, n8n: testN8n, zoho: testZoho, microsoft: testMicrosoft };
    if (!results[name]) throw new ApiError(404, 'Unknown integration', 'NOT_FOUND');
    const result = await results[name](config);
    await writeAudit(admin, profile, 'integration.tested', 'integration', name, result.status);
    return ok(res, result, requestId);
  }

  // AI assistant — permission-aware, no binding actions
  if (method === 'POST' && path === '/api/ai/query') {
    if (!can(profile.role_key, 'ai:use')) throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
    if (!config.ai.configured) throw new ApiError(503, 'AI provider is not configured', 'AI_NOT_CONFIGURED');
    const { question } = validate(z.object({ question: z.string().trim().min(3).max(1000) }), await readBody(req));
    const { data: leads } = await userClient.from('leads').select('status, estimated_value').eq('organization_id', orgId);
    const { data: opps } = await userClient.from('opportunities').select('stage, value, probability').eq('organization_id', orgId);
    const context = JSON.stringify({ leadsCount: leads?.length ?? 0, opportunitiesCount: opps?.length ?? 0, pipelineValue: (opps ?? []).reduce((s, o) => s + Number(o.value), 0) });
    const answer = await generate(config, [
      { role: 'system', content: 'You are a sales assistant. Use only the provided authorized CRM context. Never invent data or make binding commitments.' },
      { role: 'user', content: `Authorized context: ${context}\nQuestion: ${question}` },
    ]);
    await writeAudit(admin, profile, 'ai.query', 'ai_assistant', 'session', question.slice(0, 120));
    return ok(res, { answer, provider: config.ai.provider, model: config.ai.model }, requestId);
  }

  // Automation trigger (signed server-side)
  if (method === 'POST' && path.match(/^\/api\/automations\/[0-9a-f-]+\/trigger$/i)) {
    if (!can(profile.role_key, 'automation:manage')) throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
    const workflowId = path.split('/')[3];
    const result = await triggerWorkflow(config, workflowId, { organizationId: orgId, actorId: profile.id });
    await writeAudit(admin, profile, 'automation.triggered', 'workflow', workflowId, 'Server-side n8n trigger');
    return ok(res, result, requestId);
  }

  // Private file storage
  if (method === 'POST' && path === '/api/files') {
    const { fileName, mimeType, contentBase64, entity, entityId } = await readBody(req, 25_000_000);
    const buffer = Buffer.from(String(contentBase64 || ''), 'base64');
    const attachment = await uploadFile(config, {
      orgId, userId: profile.id, buffer, fileName, mimeType,
      sizeBytes: buffer.length, entity, entityId,
    });
    await writeAudit(admin, profile, 'attachment.uploaded', 'attachment', attachment.id, fileName);
    return ok(res, attachment, requestId, 201);
  }
  if (method === 'GET' && path.startsWith('/api/files/')) {
    const id = path.split('/')[3];
    const result = await signedDownloadUrl(config, { attachmentId: id, orgId, userId: profile.id, isAdmin: can(profile.role_key, 'org:manage') });
    return ok(res, result, requestId);
  }
  if (method === 'DELETE' && path.startsWith('/api/files/')) {
    const id = path.split('/')[3];
    const result = await deleteFile(config, { attachmentId: id, orgId, userId: profile.id, isAdmin: can(profile.role_key, 'org:manage') });
    await writeAudit(admin, profile, 'attachment.deleted', 'attachment', id, 'Deleted');
    return ok(res, result, requestId);
  }

  throw new ApiError(404, 'Not found', 'NOT_FOUND');
}

function jsonReady(res, ready, requestId) {
  const payload = JSON.stringify({
    ok: ready.ready,
    status: ready.ready ? 'ready' : 'not_ready',
    checks: { database: ready.ready ? 'ok' : 'failed', reason: ready.reason ?? undefined },
    requestId,
  });
  res.writeHead(ready.ready ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(payload);
}

const server = async (req, res) => {
  const { requestId } = requestContext(req, res, config.corsAllowedOrigins);
  try {
    await handle(req, res, requestId);
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    const code = e instanceof ApiError ? e.code : 'INTERNAL_ERROR';
    // Never expose internal error details to clients in production.
    const message = e instanceof ApiError ? e.message : 'Internal server error';
    if (status >= 500) logger.error('request_failed', { requestId, code, message: e.message });
    fail(res, status, code, message, requestId);
  }
};

if (process.argv[1] && process.argv[1].endsWith('production.mjs')) {
  server.listen(config.port, config.host, () => {
    logger.info('server_started', { env: config.nodeEnv, host: config.host, port: config.port });
  });
}

export { server, handle, config };
