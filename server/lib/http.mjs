import { randomUUID } from 'node:crypto';
import { logger } from './logger.mjs';

export class ApiError extends Error {
  constructor(status, message, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function securityHeaders(res, allowOrigin) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'");
  if (allowOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Request-Id, Idempotency-Key');
}

export function json(res, status, body, requestId) {
  const payload = JSON.stringify({ ...body, requestId });
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(payload) });
  res.end(payload);
}

export function ok(res, data, requestId, status = 200) {
  json(res, status, { ok: true, data }, requestId);
}

export function fail(res, status, code, message, requestId) {
  json(res, status, { ok: false, error: { code, message } }, requestId);
}

export function readBody(req, maxBytes = 5_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) { reject(new ApiError(413, 'Payload too large', 'PAYLOAD_TOO_LARGE')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new ApiError(400, 'Invalid JSON body', 'INVALID_JSON')); }
    });
    req.on('error', reject);
  });
}

export function bearerToken(req) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

// In-memory sliding-window limiter. Use a shared Redis store for multi-instance production.
export function createRateLimiter({ maxRequests = 120, windowMs = 60_000 } = {}) {
  const buckets = new Map();
  return function check(key) {
    const now = Date.now();
    const entry = buckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (entry.resetAt <= now) { entry.count = 0; entry.resetAt = now + windowMs; }
    entry.count += 1;
    buckets.set(key, entry);
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return { allowed: entry.count <= maxRequests, remaining: Math.max(0, maxRequests - entry.count), resetAt: entry.resetAt };
  };
}

export function requestContext(req, res, allowedOrigins) {
  const requestId = (req.headers['x-request-id'] || randomUUID()).toString().slice(0, 64);
  res.setHeader('X-Request-Id', requestId);
  const origin = req.headers.origin;
  const allowOrigin = origin && allowedOrigins.includes(origin) ? origin : null;
  securityHeaders(res, allowOrigin);
  logger.info('request', { requestId, method: req.method, path: (req.url || '').split('?')[0] });
  return { requestId, allowOrigin };
}
