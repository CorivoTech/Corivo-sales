import 'dotenv/config';

const truthy = (v) => ['1', 'true', 'yes', 'on'].includes(String(v ?? '').toLowerCase());
const clean = (v) => String(v ?? '').trim();
const isPlaceholder = (v) => /^(your[-_]|replace[-_]|changeme|xxx|todo|placeholder|<)/i.test(clean(v));

export function loadConfig(env = process.env) {
  const nodeEnv = clean(env.NODE_ENV) || 'development';
  const isProduction = nodeEnv === 'production';
  const supabaseUrl = clean(env.SUPABASE_URL || env.VITE_SUPABASE_URL);
  const supabaseAnonKey = clean(env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY);
  const supabaseServiceKey = clean(env.SUPABASE_SERVICE_ROLE_KEY);
  const databaseUrl = clean(env.DATABASE_URL);

  return {
    nodeEnv,
    isProduction,
    port: Number(env.PORT || 3001),
    host: clean(env.HOST) || '0.0.0.0',
    appBaseUrl: clean(env.APP_BASE_URL),
    apiBaseUrl: clean(env.API_BASE_URL),
    corsAllowedOrigins: clean(env.CORS_ALLOWED_ORIGINS).split(',').map((s) => s.trim()).filter(Boolean),
    supabase: {
      url: supabaseUrl,
      anonKey: supabaseAnonKey,
      serviceKey: supabaseServiceKey,
      configured: !!(supabaseUrl && supabaseAnonKey && supabaseServiceKey),
    },
    databaseUrl,
    ai: {
      provider: clean(env.AI_PROVIDER),
      apiKey: clean(env.AI_API_KEY),
      model: clean(env.AI_MODEL),
      configured: !!(clean(env.AI_PROVIDER) && clean(env.AI_API_KEY) && clean(env.AI_MODEL)),
    },
    n8n: {
      baseUrl: clean(env.N8N_BASE_URL),
      apiKey: clean(env.N8N_API_KEY),
      webhookSecret: clean(env.N8N_WEBHOOK_SECRET),
      configured: !!(clean(env.N8N_BASE_URL) && clean(env.N8N_WEBHOOK_SECRET)),
    },
    zoho: {
      clientId: clean(env.ZOHO_CLIENT_ID),
      clientSecret: clean(env.ZOHO_CLIENT_SECRET),
      redirectUri: clean(env.ZOHO_REDIRECT_URI),
      organizationId: clean(env.ZOHO_ORGANIZATION_ID),
      configured: !!(clean(env.ZOHO_CLIENT_ID) && clean(env.ZOHO_CLIENT_SECRET) && clean(env.ZOHO_REDIRECT_URI)),
    },
    microsoft: {
      clientId: clean(env.MICROSOFT_CLIENT_ID),
      clientSecret: clean(env.MICROSOFT_CLIENT_SECRET),
      tenantId: clean(env.MICROSOFT_TENANT_ID),
      redirectUri: clean(env.MICROSOFT_REDIRECT_URI),
      configured: !!(clean(env.MICROSOFT_CLIENT_ID) && clean(env.MICROSOFT_CLIENT_SECRET) && clean(env.MICROSOFT_TENANT_ID)),
    },
    email: {
      provider: clean(env.EMAIL_PROVIDER),
      fromAddress: clean(env.EMAIL_FROM_ADDRESS),
      configured: !!(clean(env.EMAIL_PROVIDER) && clean(env.EMAIL_FROM_ADDRESS) && clean(env.MICROSOFT_CLIENT_ID)),
    },
    rateLimit: {
      maxRequests: Number(env.RATE_LIMIT_MAX || (isProduction ? 120 : 600)),
      windowMs: Number(env.RATE_LIMIT_WINDOW_MS || 60_000),
    },
    allowDemoSeed: truthy(env.ALLOW_DEMO_SEED) && !isProduction,
    adminProvisioningEnabled: truthy(env.ALLOW_ADMIN_PROVISIONING) && !isProduction,
  };
}

export function validUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch { return false; }
}

export function looksLikePlaceholder(value) {
  return isPlaceholder(value);
}

// Never log or return raw secret values.
export function redact(value) {
  if (value === undefined || value === null || value === '') return '[empty]';
  const s = String(value);
  return s.length <= 4 ? '[redacted]' : `[redacted:${s.length} chars]`;
}

export const SECRET_KEY_PATTERN = /(key|secret|token|password|authorization|cookie|credential|private)/i;
