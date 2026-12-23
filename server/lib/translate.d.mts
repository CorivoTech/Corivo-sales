export function camelToSnake(k: string): string;
export function snakeToCamel(k: string): string;
export function tableFor(collection: string): string | null;
export function toDbRow(collection: string, obj: Record<string, unknown>): Record<string, unknown>;
export function fromDbRow<T = Record<string, unknown>>(collection: string, row: Record<string, unknown>): T;
export function toDomainDatabase(dbTables: Record<string, unknown[]>): import('../../src/types/index').Database;
