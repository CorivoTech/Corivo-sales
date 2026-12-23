import { request, notConfigured } from './http-client.mjs';
import { ApiError } from '../lib/http.mjs';

const LOGIN_BASE = 'https://login.microsoftonline.com';
const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';

export function microsoftStatus(config) {
  if (!config.microsoft.configured) {
    return notConfigured('Microsoft Identity', ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'MICROSOFT_TENANT_ID'].filter((k) => !process.env[k]));
  }
  return { name: 'Microsoft Identity', status: 'CONFIGURED_UNVERIFIED', configured: true, connected: false, testedAt: new Date().toISOString() };
}

export function authorizationUrl(config, state, scopes = ['Mail.Send', 'Calendars.ReadWrite', 'ChannelMessage.Send', 'offline_access']) {
  if (!config.microsoft.configured) throw new ApiError(503, 'Microsoft identity is not configured', 'MICROSOFT_NOT_CONFIGURED');
  const q = new URLSearchParams({
    client_id: config.microsoft.clientId,
    response_type: 'code',
    redirect_uri: config.microsoft.redirectUri || '',
    scope: scopes.join(' '),
    state,
    response_mode: 'query',
  });
  return `${LOGIN_BASE}/${encodeURIComponent(config.microsoft.tenantId)}/oauth/v2.0/authorize?${q}`;
}

export async function acquireTokenByCode(config, code) {
  const url = `${LOGIN_BASE}/${encodeURIComponent(config.microsoft.tenantId)}/oauth/v2.0/token`;
  const body = new URLSearchParams({
    client_id: config.microsoft.clientId, client_secret: config.microsoft.clientSecret,
    code, redirect_uri: config.microsoft.redirectUri || '', grant_type: 'authorization_code',
    scope: 'Mail.Send Calendars.ReadWrite ChannelMessage.Send offline_access',
  });
  const res = await request(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: Object.fromEntries(body), timeoutMs: 10_000 });
  return res;
}

export async function testConnection(config, accessToken) {
  if (!config.microsoft.configured) return microsoftStatus(config);
  if (!accessToken) return { name: 'Microsoft Identity', status: 'AUTH_REQUIRED', configured: true, connected: false, testedAt: new Date().toISOString() };
  try {
    const me = await request(`${GRAPH_BASE}/me`, { headers: { Authorization: `Bearer ${accessToken}` }, timeoutMs: 10_000 });
    return { name: 'Microsoft Identity', status: 'CONNECTED', configured: true, connected: true, account: me?.mail || me?.userPrincipalName, testedAt: new Date().toISOString() };
  } catch (e) {
    return { name: 'Microsoft Identity', status: 'ERROR', configured: true, connected: false, error: e.message, testedAt: new Date().toISOString() };
  }
}

export async function sendMail(accessToken, { to, subject, body, from }) {
  return request(`${GRAPH_BASE}/me/sendMail`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: { message: { subject, body: { contentType: 'HTML', content: body }, from: { emailAddress: { address: from } }, toRecipients: [{ emailAddress: { address: to } }] } },
    timeoutMs: 15_000,
  });
}

export async function createCalendarEvent(accessToken, { subject, start, end, timeZone = 'UTC', body = '' }) {
  const data = await request(`${GRAPH_BASE}/me/events`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: { subject, start: { dateTime: start, timeZone }, end: { dateTime: end, timeZone }, body: { contentType: 'text', content: body } },
    timeoutMs: 15_000,
  });
  return { externalId: data?.id };
}
