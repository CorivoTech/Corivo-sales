import { createClient } from '@supabase/supabase-js';
import { ApiError } from './http.mjs';

let adminClient = null;
export function getAdminClient(config) {
  if (!config.supabase.configured) {
    throw new ApiError(503, 'Supabase is not configured', 'BACKEND_NOT_CONFIGURED');
  }
  if (!adminClient) {
    adminClient = createClient(config.supabase.url, config.supabase.serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

// User-scoped client carries the caller's JWT so PostgreSQL RLS is enforced.
export function getUserClient(config, accessToken) {
  if (!config.supabase.configured) {
    throw new ApiError(503, 'Supabase is not configured', 'BACKEND_NOT_CONFIGURED');
  }
  return createClient(config.supabase.url, config.supabase.anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function authenticateRequest(config, accessToken) {
  if (!accessToken) throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  const admin = getAdminClient(config);
  const { data, error } = await admin.auth.getUser(accessToken);
  if (error || !data?.user) throw new ApiError(401, 'Invalid or expired session', 'INVALID_TOKEN');
  const { data: profile, error: pErr } = await admin
    .from('user_profiles')
    .select('*')
    .eq('id', data.user.id)
    .single();
  if (pErr || !profile || !profile.active) {
    throw new ApiError(403, 'Account is inactive or not provisioned', 'ACCOUNT_INACTIVE');
  }
  return { authUser: data.user, profile };
}

export async function checkReadiness(config) {
  if (!config.supabase.configured) return { ready: false, reason: 'Supabase credentials missing' };
  try {
    const admin = getAdminClient(config);
    const { error } = await admin.from('organizations').select('id').limit(1);
    if (error) return { ready: false, reason: 'Database query failed', detail: error.code };
    return { ready: true };
  } catch (e) {
    return { ready: false, reason: 'Database unreachable', detail: e.message };
  }
}
