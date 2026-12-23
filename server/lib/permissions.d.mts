import type { Role, Permission } from '../../src/types/index';
export const ROLE_PERMISSIONS: Record<Role, Permission[]>;
export const MUTATION_PERMISSIONS: Record<string, Record<string, Permission>>;
export const INTERNAL_COLLECTIONS: Set<string>;
export function can(role: Role | undefined, permission: Permission): boolean;
