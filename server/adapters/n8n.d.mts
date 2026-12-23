export function signPayload(payload: unknown, secret: string): string;
export function verifySignature(rawBody: string, signature: string, secret: string): boolean;
