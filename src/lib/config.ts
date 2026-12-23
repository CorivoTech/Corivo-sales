const env = import.meta.env;
export const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? '').trim();
export const SUPABASE_ANON_KEY = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
export const API_BASE_URL = (env.VITE_API_BASE_URL ?? '').trim(); // production secure API
export const DEV_API_URL = (env.VITE_API_URL ?? '').trim(); // dev-only local JSON backend
export const IS_PRODUCTION_BUILD = env.PROD === true;

export type AppMode = 'supabase' | 'api' | 'local' | 'unconfigured';

export function resolveMode(): AppMode {
  if (SUPABASE_URL && SUPABASE_ANON_KEY && API_BASE_URL) return 'supabase';
  if (API_BASE_URL) return 'api';
  if (IS_PRODUCTION_BUILD) return 'unconfigured';
  return 'local';
}

export const APP_MODE = resolveMode();
export const PRODUCTION_MODE = APP_MODE === 'supabase' || APP_MODE === 'api';
