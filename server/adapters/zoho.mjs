import { request, notConfigured } from './http-client.mjs';
import { ApiError } from '../lib/http.mjs';

const TOKEN_URL = 'https://accounts.zoho.com/oauth/v2/token';
const API_BASE = 'https://www.zohoapis.com/crm/v6';

export function zohoStatus(config) {
  if (!config.zoho.configured) {
    return notConfigured('Zoho CRM', ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REDIRECT_URI'].filter((k) => !process.env[k]));
  }
  return { name: 'Zoho CRM', status: 'CONFIGURED_UNVERIFIED', configured: true, connected: false, testedAt: new Date().toISOString() };
}

export function authorizationUrl(config, state) {
  if (!config.zoho.configured) throw new ApiError(503, 'Zoho CRM is not configured', 'ZOHO_NOT_CONFIGURED');
  const q = new URLSearchParams({
    client_id: config.zoho.clientId,
    response_type: 'code',
    scope: 'ZohoCRM.modules.ALL,ZohoCRM.settings.ALL',
    access_type: 'offline',
    redirect_uri: config.zoho.redirectUri,
    state,
  });
  return `${'https://accounts.zoho.com/oauth/v2/auth'}?${q}`;
}

export async function exchangeCode(config, code) {
  const q = new URLSearchParams({
    grant_type: 'authorization_code', client_id: config.zoho.clientId,
    client_secret: config.zoho.clientSecret, redirect_uri: config.zoho.redirectUri, code,
  });
  return request(`${TOKEN_URL}?${q}`, { method: 'POST', timeoutMs: 10_000 });
}

export async function refreshToken(config, refresh) {
  const q = new URLSearchParams({
    grant_type: 'refresh_token', client_id: config.zoho.clientId,
    client_secret: config.zoho.clientSecret, refresh_token: refresh,
  });
  return request(`${TOKEN_URL}?${q}`, { method: 'POST', timeoutMs: 10_000 });
}

export async function testConnection(config, accessToken) {
  if (!config.zoho.configured) return zohoStatus(config);
  if (!accessToken) return { name: 'Zoho CRM', status: 'AUTH_REQUIRED', configured: true, connected: false, testedAt: new Date().toISOString() };
  try {
    await request(`${API_BASE}/Settings/modules`, { headers: { Authorization: `Zoho-oauthtoken ${accessToken}` }, timeoutMs: 10_000 });
    return { name: 'Zoho CRM', status: 'CONNECTED', configured: true, connected: true, testedAt: new Date().toISOString() };
  } catch (e) {
    return { name: 'Zoho CRM', status: 'ERROR', configured: true, connected: false, error: e.message, testedAt: new Date().toISOString() };
  }
}
