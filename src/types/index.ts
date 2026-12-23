// ---------------------------------------------------------------------------
// Corivo Sales — domain types. These model the full sales lifecycle.
// ---------------------------------------------------------------------------

export type ID = string;
export type ISODate = string;

export const ROLES = [
  'founder',
  'sales_manager',
  'business_development_manager',
  'sales_executive',
  'account_manager',
  'sales_operations_admin',
] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'org:manage',
  'users:manage',
  'roles:manage',
  'settings:manage',
  'audit:view',
  'leads:view',
  'leads:view_all',
  'leads:create',
  'leads:edit',
  'leads:delete',
  'leads:assign',
  'leads:import',
  'leads:export',
  'contacts:view',
  'contacts:view_all',
  'contacts:create',
  'contacts:edit',
  'contacts:delete',
  'companies:view',
  'companies:create',
  'companies:edit',
  'companies:delete',
  'opportunities:view',
  'opportunities:view_all',
  'opportunities:create',
  'opportunities:edit',
  'opportunities:delete',
  'opportunities:stage',
  'pipeline:view',
  'pipeline:view_all',
  'activities:view',
  'activities:view_all',
  'activities:create',
  'activities:edit',
  'activities:delete',
  'meetings:view',
  'meetings:create',
  'meetings:edit',
  'proposals:view',
  'proposals:create',
  'proposals:edit',
  'proposals:approve',
  'proposals:discount',
  'communications:view',
  'communications:send',
  'targets:view',
  'targets:view_all',
  'targets:manage',
  'team:view',
  'team:manage',
  'campaigns:view',
  'campaigns:manage',
  'sources:manage',
  'analytics:view',
  'analytics:view_all',
  'reports:export',
  'automation:manage',
  'integrations:manage',
  'ai:use',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface Organization {
  id: ID;
  name: string;
  domain: string;
  currency: string;
  timezone: string;
  createdAt: ISODate;
}

export interface User {
  id: ID;
  organizationId: ID;
  firstName: string;
  lastName: string;
  email: string;
  password: string; // demo-only; never used in production
  role: Role;
  teamId?: ID;
  managerId?: ID;
  department: string;
  jobTitle: string;
  avatarColor: string;
  active: boolean;
  joinedAt: ISODate;
  timezone: string;
}

export interface Team {
  id: ID;
  organizationId: ID;
  name: string;
  managerId: ID;
  description: string;
}

export interface LeadSource {
  id: ID;
  organizationId: ID;
  name: string;
  type: string;
  active: boolean;
}

export const LEAD_STATUSES = [
  'New', 'Not Contacted', 'Contacted', 'Responded', 'Qualified',
  'Unqualified', 'Nurturing', 'Converted', 'Lost',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_TEMPERATURES = ['Hot', 'Warm', 'Cold'] as const;
export type LeadTemperature = (typeof LEAD_TEMPERATURES)[number];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface LeadScore {
  businessFit: number;
  budget: number;
  authority: number;
  need: number;
  timeline: number;
  engagement: number;
  companySuitability: number;
  total: number;
  explanation: string;
  overridden: boolean;
  source: 'system' | 'ai';
}

export interface Lead {
  id: ID;
  organizationId: ID;
  leadId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  alternatePhone: string;
  jobTitle: string;
  company: string;
  companyId?: ID;
  website: string;
  industry: string;
  companySize: string;
  country: string;
  state: string;
  city: string;
  address: string;
  linkedin: string;
  sourceId: ID;
  campaignId?: ID;
  assignedTo?: ID;
  status: LeadStatus;
  temperature: LeadTemperature;
  priority: Priority;
  estimatedValue: number;
  expectedConversionDate: ISODate;
  lastContactedDate?: ISODate;
  nextFollowUpDate?: ISODate;
  description: string;
  tags: string[];
  score: LeadScore;
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
  archived: boolean;
}

export interface StatusHistoryEntry {
  id: ID;
  organizationId: ID;
  entity: 'lead' | 'opportunity' | 'proposal';
  entityId: ID;
  from: string;
  to: string;
  changedBy: ID;
  note: string;
  createdAt: ISODate;
}

export interface Contact {
  id: ID;
  organizationId: ID;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  companyId?: ID;
  company: string;
  linkedin: string;
  location: string;
  ownerId: ID;
  relationshipStatus: string;
  notes: string;
  tags: string[];
  leadId?: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Company {
  id: ID;
  organizationId: ID;
  name: string;
  website: string;
  industry: string;
  companySize: string;
  country: string;
  state: string;
  city: string;
  address: string;
  description: string;
  linkedin: string;
  ownerId: ID;
  status: string;
  revenueRange: string;
  sourceId: ID;
  tags: string[];
  notes: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export const OPPORTUNITY_STAGES = [
  'Discovery', 'Requirement Gathering', 'Solution Proposed', 'Proposal Sent',
  'Negotiation', 'Verbal Agreement', 'Closed Won', 'Closed Lost',
] as const;
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export interface Opportunity {
  id: ID;
  organizationId: ID;
  name: string;
  companyId: ID;
  company: string;
  contactId?: ID;
  leadId?: ID;
  ownerId: ID;
  value: number;
  currency: string;
  stage: OpportunityStage;
  probability: number;
  expectedCloseDate: ISODate;
  actualCloseDate?: ISODate;
  sourceId: ID;
  competitors: string[];
  products: string[];
  description: string;
  notes: string;
  lostReason?: string;
  priority: Priority;
  lastActivityAt: ISODate;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export const ACTIVITY_TYPES = [
  'Call', 'Email', 'Meeting', 'Task', 'Follow-up', 'Demo',
  'Proposal Review', 'Internal Discussion',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_STATUSES = ['Pending', 'In Progress', 'Completed', 'Cancelled', 'Overdue'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export interface Activity {
  id: ID;
  organizationId: ID;
  title: string;
  type: ActivityType;
  leadId?: ID;
  contactId?: ID;
  companyId?: ID;
  opportunityId?: ID;
  assignedTo: ID;
  dueDate: ISODate;
  dueTime: string;
  priority: Priority;
  status: ActivityStatus;
  description: string;
  completionNotes: string;
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Meeting {
  id: ID;
  organizationId: ID;
  title: string;
  start: ISODate;
  end: ISODate;
  timezone: string;
  participants: ID[];
  leadId?: ID;
  contactId?: ID;
  companyId?: ID;
  opportunityId?: ID;
  agenda: string;
  description: string;
  outcome: string;
  notes: string;
  followUpActions: string;
  reminderMinutes: number;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export const PROPOSAL_STATUSES = [
  'Draft', 'Under Review', 'Approved', 'Sent', 'Viewed', 'Accepted', 'Rejected', 'Expired',
] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export interface ProposalItem {
  id: ID;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
}

export interface ProposalApproval {
  id: ID;
  approverId: ID;
  decision: 'Approved' | 'Rejected';
  note: string;
  createdAt: ISODate;
}

export interface Proposal {
  id: ID;
  organizationId: ID;
  number: string;
  title: string;
  customer: string;
  companyId?: ID;
  opportunityId?: ID;
  preparedBy: ID;
  issueDate: ISODate;
  expirationDate: ISODate;
  items: ProposalItem[];
  taxPct: number;
  currency: string;
  paymentTerms: string;
  scope: string;
  deliveryTimeline: string;
  terms: string;
  status: ProposalStatus;
  approvals: ProposalApproval[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Campaign {
  id: ID;
  organizationId: ID;
  name: string;
  type: string;
  description: string;
  channel: string;
  startDate: ISODate;
  endDate: ISODate;
  budget: number;
  targetAudience: string;
  ownerId: ID;
  status: 'Planned' | 'Active' | 'Paused' | 'Completed';
  createdAt: ISODate;
  updatedAt: ISODate;
}

export type TargetPeriod = 'Monthly' | 'Quarterly' | 'Annual';
export type TargetType = 'Revenue' | 'Leads' | 'Qualified Leads' | 'Meetings' | 'Opportunities' | 'Closed Deals';

export interface SalesTarget {
  id: ID;
  organizationId: ID;
  name: string;
  period: TargetPeriod;
  type: TargetType;
  targetValue: number;
  startDate: ISODate;
  endDate: ISODate;
  assignedTo: ID; // user id or 'team:<id>'
  createdAt: ISODate;
}

export const NOTIFICATION_TYPES = [
  'lead_assignment', 'lead_reassignment', 'follow_up', 'overdue_task', 'meeting_reminder',
  'stage_change', 'proposal_approval', 'proposal_status', 'target_progress',
  'automation_failure', 'integration_failure', 'announcement',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface AppNotification {
  id: ID;
  organizationId: ID;
  userId: ID;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt: ISODate;
}

export interface Communication {
  id: ID;
  organizationId: ID;
  direction: 'Inbound' | 'Outbound';
  channel: 'Email' | 'Call' | 'Message';
  subject: string;
  body: string;
  from: string;
  to: string;
  leadId?: ID;
  contactId?: ID;
  opportunityId?: ID;
  ownerId: ID;
  sentAt: ISODate;
  status: 'Draft' | 'Sent' | 'Received' | 'Failed';
  providerSent: boolean; // false when no email provider configured
}

export interface EmailTemplate {
  id: ID;
  organizationId: ID;
  name: string;
  category: string;
  subject: string;
  body: string;
}

export interface Note {
  id: ID;
  organizationId: ID;
  entity: string;
  entityId: ID;
  authorId: ID;
  content: string;
  createdAt: ISODate;
}

export interface AuditLog {
  id: ID;
  organizationId: ID;
  actorId: ID;
  action: string;
  entity: string;
  entityId: ID;
  details: string;
  createdAt: ISODate;
}

export interface AutomationWorkflow {
  id: ID;
  organizationId: ID;
  name: string;
  description: string;
  trigger: string;
  action: string;
  enabled: boolean;
  configured: boolean;
  lastRunAt?: ISODate;
  nextRunAt?: ISODate;
  webhookPath?: string;
  category: string;
}

export interface AutomationExecution {
  id: ID;
  organizationId: ID;
  workflowId: ID;
  status: 'Success' | 'Failed' | 'Skipped';
  message: string;
  durationMs: number;
  createdAt: ISODate;
}

export interface Integration {
  id: ID;
  organizationId: ID;
  name: string;
  category: string;
  description: string;
  connected: boolean;
  configured: boolean;
  lastSyncAt?: ISODate;
  status: 'Not configured' | 'Configuration saved' | 'Connected' | 'Error';
  errorMessage?: string;
  config: Record<string, string>;
}

export interface Database {
  organizations: Organization[];
  users: User[];
  teams: Team[];
  leadSources: LeadSource[];
  leads: Lead[];
  statusHistory: StatusHistoryEntry[];
  contacts: Contact[];
  companies: Company[];
  opportunities: Opportunity[];
  activities: Activity[];
  meetings: Meeting[];
  proposals: Proposal[];
  campaigns: Campaign[];
  targets: SalesTarget[];
  notifications: AppNotification[];
  communications: Communication[];
  emailTemplates: EmailTemplate[];
  notes: Note[];
  auditLogs: AuditLog[];
  workflows: AutomationWorkflow[];
  executions: AutomationExecution[];
  integrations: Integration[];
}

export type CollectionName = keyof Database;
