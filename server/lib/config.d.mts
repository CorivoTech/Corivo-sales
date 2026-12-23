export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  host: string;
  appBaseUrl: string;
  apiBaseUrl: string;
  corsAllowedOrigins: string[];
  supabase: { url: string; anonKey: string; serviceKey: string; configured: boolean };
  databaseUrl: string;
  ai: { provider: string; apiKey: string; model: string; configured: boolean };
  n8n: { baseUrl: string; apiKey: string; webhookSecret: string; configured: boolean };
  zoho: Record<string, string> & { configured: boolean };
  microsoft: Record<string, string> & { configured: boolean };
  email: Record<string, string> & { configured: boolean };
  rateLimit: { maxRequests: number; windowMs: number };
  allowDemoSeed: boolean;
  adminProvisioningEnabled: boolean;
}
export function loadConfig(env?: NodeJS.ProcessEnv): AppConfig;
export function validUrl(value: string): boolean;
export function looksLikePlaceholder(value: string): boolean;
export function redact(value: unknown): string;
export const SECRET_KEY_PATTERN: RegExp;
