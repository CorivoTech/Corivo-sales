// Server-side mirror of src/auth/permissions.ts. The database RLS policies in
// 0002_rbac_and_rls.sql are the authoritative enforcement layer.
const FULL = [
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

export const ROLE_PERMISSIONS = {
  founder: FULL,
  sales_manager: FULL.filter((p) => !['org:manage', 'roles:manage', 'settings:manage', 'audit:view'].includes(p)),
  business_development_manager: ['leads:view', 'leads:view_all', 'leads:create', 'leads:edit', 'leads:assign', 'leads:export', 'contacts:view', 'contacts:view_all', 'contacts:create', 'contacts:edit', 'companies:view', 'companies:create', 'companies:edit', 'opportunities:view', 'opportunities:view_all', 'opportunities:create', 'opportunities:edit', 'opportunities:stage', 'pipeline:view', 'pipeline:view_all', 'activities:view', 'activities:view_all', 'activities:create', 'activities:edit', 'meetings:view', 'meetings:create', 'meetings:edit', 'proposals:view', 'proposals:create', 'proposals:edit', 'communications:view', 'communications:send', 'targets:view', 'targets:view_all', 'team:view', 'campaigns:view', 'campaigns:manage', 'analytics:view', 'analytics:view_all', 'reports:export', 'ai:use'],
  sales_executive: ['leads:view', 'leads:create', 'leads:edit', 'leads:export', 'contacts:view', 'contacts:create', 'contacts:edit', 'companies:view', 'companies:create', 'opportunities:view', 'opportunities:create', 'opportunities:edit', 'opportunities:stage', 'pipeline:view', 'activities:view', 'activities:create', 'activities:edit', 'meetings:view', 'meetings:create', 'meetings:edit', 'proposals:view', 'proposals:create', 'proposals:edit', 'communications:view', 'communications:send', 'targets:view', 'team:view', 'campaigns:view', 'analytics:view', 'ai:use'],
  account_manager: ['leads:view', 'contacts:view', 'contacts:edit', 'companies:view', 'companies:edit', 'opportunities:view', 'opportunities:edit', 'opportunities:stage', 'pipeline:view', 'activities:view', 'activities:create', 'activities:edit', 'meetings:view', 'meetings:create', 'meetings:edit', 'proposals:view', 'communications:view', 'communications:send', 'targets:view', 'team:view', 'analytics:view', 'ai:use'],
  sales_operations_admin: ['org:manage', 'settings:manage', 'users:manage', 'sources:manage', 'leads:view', 'leads:view_all', 'leads:import', 'leads:export', 'leads:edit', 'leads:assign', 'contacts:view', 'contacts:view_all', 'companies:view', 'opportunities:view', 'opportunities:view_all', 'pipeline:view', 'pipeline:view_all', 'activities:view', 'activities:view_all', 'meetings:view', 'proposals:view', 'communications:view', 'targets:view', 'targets:view_all', 'team:view', 'campaigns:view', 'campaigns:manage', 'analytics:view', 'analytics:view_all', 'reports:export', 'automation:manage', 'integrations:manage', 'ai:use'],
};

export function can(role, permission) {
  return (ROLE_PERMISSIONS[role] ?? []).includes(permission);
}

export const MUTATION_PERMISSIONS = {
  leads: { create: 'leads:create', update: 'leads:edit', remove: 'leads:delete', upsert: 'leads:edit' },
  contacts: { create: 'contacts:create', update: 'contacts:edit', remove: 'contacts:delete', upsert: 'contacts:edit' },
  companies: { create: 'companies:create', update: 'companies:edit', remove: 'companies:delete', upsert: 'companies:edit' },
  opportunities: { create: 'opportunities:create', update: 'opportunities:edit', remove: 'opportunities:delete', upsert: 'opportunities:edit' },
  activities: { create: 'activities:create', update: 'activities:edit', remove: 'activities:delete', upsert: 'activities:edit' },
  meetings: { create: 'meetings:create', update: 'meetings:edit', remove: 'meetings:edit', upsert: 'meetings:edit' },
  proposals: { create: 'proposals:create', update: 'proposals:edit', remove: 'proposals:edit', upsert: 'proposals:edit' },
  proposalItems: { create: 'proposals:edit', update: 'proposals:edit', remove: 'proposals:edit', upsert: 'proposals:edit' },
  campaigns: { create: 'campaigns:manage', update: 'campaigns:manage', remove: 'campaigns:manage', upsert: 'campaigns:manage' },
  targets: { create: 'targets:manage', update: 'targets:manage', remove: 'targets:manage', upsert: 'targets:manage' },
  users: { create: 'users:manage', update: 'users:manage', remove: 'users:manage', upsert: 'users:manage' },
  leadSources: { create: 'sources:manage', update: 'sources:manage', remove: 'sources:manage', upsert: 'sources:manage' },
  organizations: { update: 'org:manage', upsert: 'org:manage' },
  workflows: { update: 'automation:manage', upsert: 'automation:manage' },
  integrations: { update: 'integrations:manage', upsert: 'integrations:manage' },
  emailTemplates: { create: 'settings:manage', update: 'settings:manage', remove: 'settings:manage', upsert: 'settings:manage' },
};

export const INTERNAL_COLLECTIONS = new Set([
  'statusHistory', 'opportunityStageHistory', 'notifications', 'auditLogs',
  'executions', 'notes', 'communications', 'teams', 'targetAssignments', 'attachments', 'proposalApprovals',
]);
