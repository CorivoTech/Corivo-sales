// Converts the frontend's camelCase domain objects to/from PostgreSQL snake_case.
// Keeps the 22 existing UI modules working against the normalized production schema.

export const camelToSnake = (k) => k.replace(/([A-Z])/g, '_$1').toLowerCase();
export const snakeToCamel = (k) => k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

const TABLE_FOR_COLLECTION = {
  organizations: 'organizations',
  users: 'user_profiles',
  teams: 'teams',
  leadSources: 'lead_sources',
  leads: 'leads',
  statusHistory: 'lead_status_history',
  contacts: 'contacts',
  companies: 'companies',
  opportunities: 'opportunities',
  activities: 'activities',
  meetings: 'meetings',
  proposals: 'proposals',
  proposalItems: 'proposal_items',
  proposalApprovals: 'proposal_approvals',
  campaigns: 'campaigns',
  targets: 'sales_targets',
  targetAssignments: 'target_assignments',
  notifications: 'notifications',
  communications: 'communications',
  emailTemplates: 'email_templates',
  notes: 'notes',
  auditLogs: 'audit_logs',
  workflows: 'automation_workflows',
  executions: 'automation_executions',
  integrations: 'integrations',
  syncLogs: 'sync_logs',
  attachments: 'attachments',
  opportunityStageHistory: 'opportunity_stage_history',
};

// Collection-specific column overrides where names differ semantically.
const TO_DB_OVERRIDES = {
  leads: { leadId: 'lead_code' },
  meetings: { start: 'start_at', end: 'end_at' },
  statusHistory: { entityId: 'lead_id', from: 'from_status', to: 'to_status' },
  opportunityStageHistory: { entityId: 'opportunity_id', from: 'from_stage', to: 'to_stage' },
  proposals: { number: 'number' },
  targets: { assignedTo: null }, // stored in target_assignments
};
const FROM_DB_OVERRIDES = {
  leads: { lead_code: 'leadId' },
  meetings: { start_at: 'start', end_at: 'end' },
  statusHistory: { lead_id: 'entityId', from_status: 'from', to_status: 'to' },
  opportunityStageHistory: { opportunity_id: 'entityId', from_stage: 'from', to_stage: 'to' },
  users: { role_key: 'role' },
};

export function tableFor(collection) {
  return TABLE_FOR_COLLECTION[collection] ?? null;
}

export function toDbRow(collection, obj) {
  const table = tableFor(collection);
  if (!table || !obj || typeof obj !== 'object') return {};
  const over = TO_DB_OVERRIDES[collection] ?? {};
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (k in over) { if (over[k]) out[over[k]] = v; continue; }
    out[camelToSnake(k)] = v;
  }
  // Frontend domain enums and extras are not columns on all tables.
  return out;
}

export function fromDbRow(collection, row) {
  if (!row) return null;
  const over = FROM_DB_OVERRIDES[collection] ?? {};
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k in over) { if (over[k]) out[over[k]] = v; continue; }
    out[snakeToCamel(k)] = v;
  }
  return out;
}

export function toDomainDatabase(dbTables) {
  const result = {};
  for (const [collection] of Object.entries(TABLE_FOR_COLLECTION)) {
    result[collection] = [];
  }
  const mapTable = (collection, rows) => {
    if (!Array.isArray(rows)) return;
    result[collection] = rows.map((r) => fromDbRow(collection, r));
  };
  for (const [collection, rows] of Object.entries(dbTables)) {
    mapTable(collection, rows);
  }
  // Reconstruct nested proposals.items and targets.assignedTo from normalized tables.
  const items = result.proposalItems ?? [];
  const approvals = result.proposalApprovals ?? [];
  result.proposals = (result.proposals ?? []).map((p) => ({
    ...p,
    items: items.filter((i) => i.proposalId === p.id).map((i) => ({
      id: i.id, name: i.name, description: i.description ?? '',
      quantity: Number(i.quantity), unitPrice: Number(i.unitPrice), discountPct: Number(i.discountPct),
    })),
    approvals: approvals.filter((a) => a.proposalId === p.id).map((a) => ({
      id: a.id, approverId: a.approverId, decision: a.decision, note: a.note ?? '', createdAt: a.createdAt,
    })),
  }));
  const assignments = result.targetAssignments ?? [];
  result.targets = (result.targets ?? []).map((t) => {
    const a = assignments.find((x) => x.targetId === t.id);
    return { ...t, assignedTo: a?.userId ?? (a?.teamId ? `team:${a.teamId}` : '') };
  });
  // Users need password field for type compatibility (never populated in production).
  result.users = (result.users ?? []).map((u) => ({ ...u, password: '' }));
  // Status history entities and stage history are combined for the frontend.
  result.statusHistory = [
    ...(result.statusHistory ?? []).map((x) => ({ ...x, entity: 'lead' })),
    ...(result.opportunityStageHistory ?? []).map((x) => ({ ...x, entity: 'opportunity' })),
  ];
  return result;
}
