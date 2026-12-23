import type { Permission, Role } from '@/types';

const FULL: Permission[] = [
  'org:manage', 'users:manage', 'roles:manage', 'settings:manage', 'audit:view',
  'leads:view', 'leads:view_all', 'leads:create', 'leads:edit', 'leads:delete',
  'leads:assign', 'leads:import', 'leads:export',
  'contacts:view', 'contacts:view_all', 'contacts:create', 'contacts:edit', 'contacts:delete',
  'companies:view', 'companies:create', 'companies:edit', 'companies:delete',
  'opportunities:view', 'opportunities:view_all', 'opportunities:create', 'opportunities:edit',
  'opportunities:delete', 'opportunities:stage',
  'pipeline:view', 'pipeline:view_all',
  'activities:view', 'activities:view_all', 'activities:create', 'activities:edit', 'activities:delete',
  'meetings:view', 'meetings:create', 'meetings:edit',
  'proposals:view', 'proposals:create', 'proposals:edit', 'proposals:approve', 'proposals:discount',
  'communications:view', 'communications:send',
  'targets:view', 'targets:view_all', 'targets:manage',
  'team:view', 'team:manage',
  'campaigns:view', 'campaigns:manage', 'sources:manage',
  'analytics:view', 'analytics:view_all', 'reports:export',
  'automation:manage', 'integrations:manage', 'ai:use',
];

// Centralized role -> permission map. Backend operations mirror this.
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  founder: [...FULL],
  sales_manager: FULL.filter((p) => !['org:manage', 'roles:manage', 'settings:manage', 'audit:view'].includes(p)),
  business_development_manager: [
    'leads:view', 'leads:view_all', 'leads:create', 'leads:edit', 'leads:assign', 'leads:export',
    'contacts:view', 'contacts:view_all', 'contacts:create', 'contacts:edit',
    'companies:view', 'companies:create', 'companies:edit',
    'opportunities:view', 'opportunities:view_all', 'opportunities:create', 'opportunities:edit', 'opportunities:stage',
    'pipeline:view', 'pipeline:view_all',
    'activities:view', 'activities:view_all', 'activities:create', 'activities:edit',
    'meetings:view', 'meetings:create', 'meetings:edit',
    'proposals:view', 'proposals:create', 'proposals:edit',
    'communications:view', 'communications:send',
    'targets:view', 'targets:view_all', 'team:view',
    'campaigns:view', 'campaigns:manage',
    'analytics:view', 'analytics:view_all', 'reports:export', 'ai:use',
  ],
  sales_executive: [
    'leads:view', 'leads:create', 'leads:edit', 'leads:export',
    'contacts:view', 'contacts:create', 'contacts:edit',
    'companies:view', 'companies:create',
    'opportunities:view', 'opportunities:create', 'opportunities:edit', 'opportunities:stage',
    'pipeline:view',
    'activities:view', 'activities:create', 'activities:edit',
    'meetings:view', 'meetings:create', 'meetings:edit',
    'proposals:view', 'proposals:create', 'proposals:edit',
    'communications:view', 'communications:send',
    'targets:view', 'team:view', 'campaigns:view', 'analytics:view', 'ai:use',
  ],
  account_manager: [
    'leads:view', 'contacts:view', 'contacts:edit', 'companies:view', 'companies:edit',
    'opportunities:view', 'opportunities:edit', 'opportunities:stage', 'pipeline:view',
    'activities:view', 'activities:create', 'activities:edit',
    'meetings:view', 'meetings:create', 'meetings:edit',
    'proposals:view', 'communications:view', 'communications:send',
    'targets:view', 'team:view', 'analytics:view', 'ai:use',
  ],
  sales_operations_admin: [
    'org:manage', 'settings:manage', 'users:manage', 'sources:manage',
    'leads:view', 'leads:view_all', 'leads:import', 'leads:export', 'leads:edit', 'leads:assign',
    'contacts:view', 'contacts:view_all', 'companies:view',
    'opportunities:view', 'opportunities:view_all', 'pipeline:view', 'pipeline:view_all',
    'activities:view', 'activities:view_all', 'meetings:view', 'proposals:view',
    'communications:view', 'targets:view', 'targets:view_all', 'team:view',
    'campaigns:view', 'campaigns:manage', 'analytics:view', 'analytics:view_all', 'reports:export',
    'automation:manage', 'integrations:manage', 'ai:use',
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  founder: 'Founder / CEO',
  sales_manager: 'Sales Manager',
  business_development_manager: 'Business Development Manager',
  sales_executive: 'Sales Executive',
  account_manager: 'Account Manager',
  sales_operations_admin: 'Sales Operations Administrator',
};

export const ROLE_SHORT: Record<Role, string> = {
  founder: 'Founder',
  sales_manager: 'Sales Manager',
  business_development_manager: 'BD Manager',
  sales_executive: 'Sales Executive',
  account_manager: 'Account Manager',
  sales_operations_admin: 'Sales Ops Admin',
};

export function permissionsFor(role: Role): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function can(role: Role | undefined, permission: Permission): boolean {
  if (!role) return false;
  return permissionsFor(role).includes(permission);
}

export function canAny(role: Role | undefined, permissions: Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

export function canAll(role: Role | undefined, permissions: Permission[]): boolean {
  return permissions.every((p) => can(role, p));
}

export function hasOrgWideView(role: Role | undefined): boolean {
  return !!role && ['founder', 'sales_manager', 'business_development_manager', 'sales_operations_admin'].includes(role);
}
