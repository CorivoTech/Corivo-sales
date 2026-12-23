import { redact } from '../lib/config.mjs';

export class AdapterError extends Error {
  constructor(status, message, code = 'ADAPTER_ERROR') {
    super(message); this.status = status; this.code = code;
  }
}

export async function request(url, {
  method = 'GET', headers = {}, body, timeoutMs = 10_000, retries = 1,
} = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method,
        headers: { Accept: 'application/json', ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 500) }; }
      if (!res.ok) {
        throw new AdapterError(res.status, `${method} ${new URL(url).origin} failed (${res.status})`, 'UPSTREAM_ERROR');
      }
      return data;
    } catch (e) {
      lastError = e instanceof AdapterError ? e : new AdapterError(502, `Upstream request failed: ${e.name}`, 'UPSTREAM_UNAVAILABLE');
      if (e?.name === 'AbortError') lastError = new AdapterError(504, 'Upstream request timed out', 'UPSTREAM_TIMEOUT');
      if (attempt === retries) break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

export function notConfigured(name, missing = []) {
  return { name, status: 'NOT_CONFIGURED', configured: false, connected: false, missing, testedAt: new Date().toISOString() };
}

export function safeProviderError(e) {
  return { status: e.status || 502, code: e.code || 'ADAPTER_ERROR', message: redact(e.message) };
}
