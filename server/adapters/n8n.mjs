import crypto from 'node:crypto';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { request, notConfigured } from './http-client.mjs';
import { ApiError } from '../lib/http.mjs';

export function n8nStatus(config) {
  if (!config.n8n.configured) {
    return notConfigured('n8n', ['N8N_BASE_URL', 'N8N_WEBHOOK_SECRET'].filter((k) => !process.env[k]));
  }
  return { name: 'n8n', status: 'CONFIGURED_UNVERIFIED', configured: true, connected: false, testedAt: new Date().toISOString() };
}

export function signPayload(payload, secret) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
}

export function verifySignature(rawBody, signature, secret) {
  if (!secret || !signature) return false;
  const expected = signPayload(rawBody, secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function testConnection(config) {
  if (!config.n8n.configured) return n8nStatus(config);
  try {
    const headers = config.n8n.apiKey ? { 'X-N8N-API-KEY': config.n8n.apiKey } : {};
    await request(`${config.n8n.baseUrl.replace(/\/$/, '')}/api/v1/workflows?limit=1`, { headers, timeoutMs: 8000 });
    return { name: 'n8n', status: 'CONNECTED', configured: true, connected: true, testedAt: new Date().toISOString() };
  } catch (e) {
    return { name: 'n8n', status: 'ERROR', configured: true, connected: false, error: e.message, testedAt: new Date().toISOString() };
  }
}

export async function triggerWorkflow(config, workflowId, payload) {
  if (!config.n8n.configured) throw new ApiError(503, 'n8n is not configured', 'N8N_NOT_CONFIGURED');
  const body = JSON.stringify({ ...payload, eventId: crypto.randomUUID(), ts: new Date().toISOString() });
  const headers = { 'X-Corivo-Signature': signPayload(body, config.n8n.webhookSecret) };
  return request(`${config.n8n.baseUrl.replace(/\/$/, '')}/webhook/${encodeURIComponent(workflowId)}`, {
    method: 'POST', headers, body: JSON.parse(body), timeoutMs: 12_000,
  });
}
