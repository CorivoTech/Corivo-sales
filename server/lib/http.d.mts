import type { IncomingMessage, ServerResponse } from 'node:http';
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code?: string);
}
export function createRateLimiter(opts?: { maxRequests?: number; windowMs?: number }): (key: string) => { allowed: boolean; remaining: number; resetAt: number };
export function bearerToken(req: IncomingMessage): string | null;
export function readBody(req: IncomingMessage, maxBytes?: number): Promise<Record<string, unknown>>;
export function securityHeaders(res: ServerResponse, allowOrigin: string | null): void;
export function requestContext(req: IncomingMessage, res: ServerResponse, allowedOrigins: string[]): { requestId: string; allowOrigin: string | null };
