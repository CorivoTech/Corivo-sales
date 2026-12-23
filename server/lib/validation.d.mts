import type { z } from 'zod';
export const schemas: Record<string, z.ZodTypeAny>;
export function validate<T>(schema: z.ZodType<T>, input: unknown): T;
