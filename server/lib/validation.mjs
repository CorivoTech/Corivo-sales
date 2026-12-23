import { z } from 'zod';
import { ApiError } from './http.mjs';

const uuid = z.string().uuid();
const isoDate = z.string().datetime({ offset: true }).or(z.string().date()).or(z.string().min(4));
const email = z.string().email().max(254);
const safeText = (max = 5000) => z.string().max(max);

export const schemas = {
  lead: z.object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    email,
    phone: safeText(40).optional().default(''),
    company: z.string().trim().min(1).max(200),
    sourceId: uuid,
    assignedTo: uuid.optional().nullable(),
    companyId: uuid.optional().nullable(),
    campaignId: uuid.optional().nullable(),
    status: z.enum(['New', 'Not Contacted', 'Contacted', 'Responded', 'Qualified', 'Unqualified', 'Nurturing', 'Converted', 'Lost']).default('New'),
    temperature: z.enum(['Hot', 'Warm', 'Cold']).default('Warm'),
    priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).default('Medium'),
    estimatedValue: z.coerce.number().min(0).max(1_000_000_000).default(0),
    expectedConversionDate: isoDate.optional().nullable(),
    nextFollowUpDate: isoDate.optional().nullable(),
    description: safeText().optional().default(''),
    tags: z.array(z.string().max(60)).max(30).optional().default([]),
  }).strip(),

  company: z.object({
    name: z.string().trim().min(1).max(200),
    website: safeText(300).optional().default(''),
    industry: safeText(100).optional().default(''),
    companySize: safeText(30).optional().default(''),
    country: safeText(80).optional().default(''),
    state: safeText(80).optional().default(''),
    city: safeText(80).optional().default(''),
    address: safeText(300).optional().default(''),
    description: safeText().optional().default(''),
    linkedin: safeText(300).optional().default(''),
    ownerId: uuid.optional().nullable(),
    status: z.enum(['Prospect', 'Active', 'Customer', 'Nurturing', 'Inactive']).default('Prospect'),
    revenueRange: safeText(60).optional().default(''),
    sourceId: uuid.optional().nullable(),
    tags: z.array(z.string().max(60)).max(30).optional().default([]),
    notes: safeText().optional().default(''),
  }).strip(),

  contact: z.object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    email,
    phone: safeText(40).optional().default(''),
    jobTitle: safeText(120).optional().default(''),
    department: safeText(120).optional().default(''),
    companyId: uuid.optional().nullable(),
    linkedin: safeText(300).optional().default(''),
    location: safeText(160).optional().default(''),
    ownerId: uuid.optional().nullable(),
    relationshipStatus: safeText(60).optional().default('New'),
    notes: safeText().optional().default(''),
    tags: z.array(z.string().max(60)).max(30).optional().default([]),
  }).strip(),

  opportunity: z.object({
    name: z.string().trim().min(1).max(200),
    companyId: uuid,
    contactId: uuid.optional().nullable(),
    leadId: uuid.optional().nullable(),
    ownerId: uuid.optional().nullable(),
    value: z.coerce.number().min(0).max(1_000_000_000).default(0),
    currency: z.string().length(3).default('USD'),
    stage: z.enum(['Discovery', 'Requirement Gathering', 'Solution Proposed', 'Proposal Sent', 'Negotiation', 'Verbal Agreement', 'Closed Won', 'Closed Lost']).default('Discovery'),
    probability: z.coerce.number().int().min(0).max(100).default(10),
    expectedCloseDate: isoDate,
    sourceId: uuid.optional().nullable(),
    competitors: z.array(z.string().max(100)).max(20).optional().default([]),
    products: z.array(z.string().max(100)).max(20).optional().default([]),
    description: safeText().optional().default(''),
    notes: safeText().optional().default(''),
    lostReason: safeText(300).optional().nullable(),
    priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).default('Medium'),
  }).strip(),

  activity: z.object({
    title: z.string().trim().min(1).max(200),
    type: z.enum(['Call', 'Email', 'Meeting', 'Task', 'Follow-up', 'Demo', 'Proposal Review', 'Internal Discussion']),
    leadId: uuid.optional().nullable(),
    contactId: uuid.optional().nullable(),
    companyId: uuid.optional().nullable(),
    opportunityId: uuid.optional().nullable(),
    assignedTo: uuid.optional().nullable(),
    dueDate: isoDate,
    dueTime: safeText(10).optional().default(''),
    priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).default('Medium'),
    status: z.enum(['Pending', 'In Progress', 'Completed', 'Cancelled', 'Overdue']).default('Pending'),
    description: safeText().optional().default(''),
    completionNotes: safeText().optional().default(''),
  }).strip(),

  meeting: z.object({
    title: z.string().trim().min(1).max(200),
    start: isoDate,
    end: isoDate,
    timezone: safeText(80).optional().default('UTC'),
    participants: z.array(uuid).min(1).max(50),
    leadId: uuid.optional().nullable(),
    contactId: uuid.optional().nullable(),
    companyId: uuid.optional().nullable(),
    opportunityId: uuid.optional().nullable(),
    agenda: safeText().optional().default(''),
    description: safeText().optional().default(''),
    outcome: safeText().optional().default(''),
    notes: safeText().optional().default(''),
    followUpActions: safeText().optional().default(''),
    reminderMinutes: z.coerce.number().int().min(0).max(10080).default(15),
    status: z.enum(['Scheduled', 'Completed', 'Cancelled']).default('Scheduled'),
  }).strip(),

  proposal: z.object({
    title: z.string().trim().min(1).max(200),
    customer: z.string().trim().min(1).max(200),
    companyId: uuid.optional().nullable(),
    opportunityId: uuid.optional().nullable(),
    issueDate: isoDate,
    expirationDate: isoDate,
    taxPct: z.coerce.number().min(0).max(100).default(0),
    currency: z.string().length(3).default('USD'),
    paymentTerms: safeText(200).optional().default(''),
    scope: safeText().optional().default(''),
    deliveryTimeline: safeText(300).optional().default(''),
    terms: safeText().optional().default(''),
    items: z.array(z.object({
      name: z.string().trim().min(1).max(200),
      description: safeText(500).optional().default(''),
      quantity: z.coerce.number().positive().max(100000),
      unitPrice: z.coerce.number().min(0).max(1_000_000_000),
      discountPct: z.coerce.number().min(0).max(100).default(0),
    })).min(1).max(100),
  }).strip(),

  websiteLead: z.object({
    organizationId: uuid,
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    email,
    phone: safeText(40).optional().default(''),
    company: z.string().trim().min(1).max(200),
    message: safeText(2000).optional().default(''),
    sourceName: safeText(80).optional().default('Website'),
    website: z.string().max(0).optional(), // honeypot: must be empty
  }).strip(),

  login: z.object({ email, password: z.string().min(8).max(200) }).strip(),
  resetRequest: z.object({ email, redirectTo: z.string().url().optional() }).strip(),
  stageMove: z.object({
    stage: z.enum(['Discovery', 'Requirement Gathering', 'Solution Proposed', 'Proposal Sent', 'Negotiation', 'Verbal Agreement', 'Closed Won', 'Closed Lost']),
  }).strip(),
};

export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || 'body'}: ${i.message}`);
    throw new ApiError(400, `Validation failed: ${details.join('; ')}`, 'VALIDATION_ERROR');
  }
  return result.data;
}
