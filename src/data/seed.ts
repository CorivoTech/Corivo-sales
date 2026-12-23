// ---------------------------------------------------------------------------
// DEMO DATA ONLY. All records below are fictional and clearly labelled.
// Never mix these records with real production data.
// ---------------------------------------------------------------------------
import type {
  Database, User, Company, Contact, Lead, Opportunity, Activity, Meeting,
  Proposal, Campaign, SalesTarget, AppNotification, Communication, EmailTemplate,
  AutomationWorkflow, Integration, LeadScore, LeadSource,
} from '@/types';
import { OPPORTUNITY_STAGES } from '@/types';
import { uid } from '@/lib/utils';

const ORG = 'org_demo';

// Deterministic PRNG so demo data is stable.
let s = 20261221;
function rand(): number {
  s = (s * 1664525 + 1013904223) % 4294967296;
  return s / 4294967296;
}
function pick<T>(arr: T[]): T { return arr[Math.floor(rand() * arr.length)]; }
function int(min: number, max: number): number { return Math.floor(rand() * (max - min + 1)) + min; }
function dateDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}
function score(): LeadScore {
  const v = () => int(8, 20);
  const parts = { businessFit: v(), budget: v(), authority: v(), need: v(), timeline: v(), engagement: v(), companySuitability: v() };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { ...parts, total, overridden: false, source: 'system', explanation: 'Composite of seven fit signals (max 140). Higher indicates stronger fit; never auto-qualifies a lead.' };
}

const FIRST = ['Ava', 'Liam', 'Noah', 'Olivia', 'Ethan', 'Sophia', 'Mateo', 'Isabella', 'Lucas', 'Mia', 'Amir', 'Priya', 'Daniel', 'Emma', 'Omar', 'Sara', 'James', 'Chloe', 'Yusuf', 'Layla', 'Henry', 'Grace', 'Khalid', 'Nina', 'Leo', 'Zara', 'Arjun', 'Elena', 'Tariq', 'Maya'];
const LAST = ['Anderson', 'Bennett', 'Carter', 'Diaz', 'Evans', 'Foster', 'Garcia', 'Hassan', 'Ibrahim', 'Jensen', 'Khan', 'Lopez', 'Morgan', 'Nair', 'Owens', 'Patel', 'Quinn', 'Rahman', 'Silva', 'Turner', 'Uddin', 'Vargas', 'Wright', 'Xiong', 'Yilmaz', 'Zhang', 'Okafor', 'Petrov', 'Haddad', 'Chen'];
const TITLES = ['CEO', 'CTO', 'Head of Operations', 'Procurement Manager', 'VP Sales', 'Marketing Director', 'Founder', 'Product Lead', 'HR Manager', 'Finance Director', 'IT Manager', 'Business Development Lead'];
const CITIES: Array<[string, string, string]> = [['San Francisco', 'CA', 'USA'], ['Austin', 'TX', 'USA'], ['London', '', 'UK'], ['Dubai', '', 'UAE'], ['Toronto', 'ON', 'Canada'], ['Berlin', '', 'Germany'], ['Singapore', '', 'Singapore'], ['Sydney', 'NSW', 'Australia'], ['Riyadh', '', 'Saudi Arabia'], ['Amsterdam', '', 'Netherlands']];
const INDUSTRIES = ['Technology', 'Financial Services', 'Healthcare', 'Manufacturing', 'Retail', 'Logistics', 'Professional Services', 'Education', 'Real Estate', 'Energy'];
const SIZES = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'];
const COMPANY_NAMES = [
  'Northwind Systems', 'Brightpath Labs', 'Vertex Analytics', 'Cobalt Robotics', 'Everline Health',
  'Meridian Cloud', 'Solstice Retail', 'Granite Financial', 'Orbit Logistics', 'Lumen Education',
  'Pinnacle Realty', 'Helix Manufacturing', 'Cedar & Co', 'Atlas Energy', 'Nova Commerce',
];
const PRODUCTS = ['Platform license', 'Implementation', 'Analytics add-on', 'Support package', 'Integration services', 'Training'];
const COMPETITORS = ['Legacy vendor', 'In-house build', 'Competitor A', 'Competitor B'];
const LOST_REASONS = ['Budget constraints', 'Chose competitor', 'Timing not right', 'No decision', 'Project cancelled'];

export function buildDemoDatabase(): Database {
  const users: User[] = [
    { id: 'usr_founder', organizationId: ORG, firstName: 'Rania', lastName: 'Corivo', email: 'rania@corivo.demo', password: 'demo1234', role: 'founder', department: 'Executive', jobTitle: 'Co-Founder & CEO', avatarColor: '#6366f1', active: true, joinedAt: dateDaysFromNow(-720), timezone: 'UTC' },
    { id: 'usr_mgr', organizationId: ORG, firstName: 'Daniel', lastName: 'Reyes', email: 'daniel@corivo.demo', password: 'demo1234', role: 'sales_manager', teamId: 'team_core', department: 'Sales', jobTitle: 'Sales Manager', avatarColor: '#0ea5e9', active: true, joinedAt: dateDaysFromNow(-600), timezone: 'UTC' },
    { id: 'usr_bdm', organizationId: ORG, firstName: 'Priya', lastName: 'Shah', email: 'priya@corivo.demo', password: 'demo1234', role: 'business_development_manager', teamId: 'team_core', managerId: 'usr_mgr', department: 'Business Development', jobTitle: 'BD Manager', avatarColor: '#8b5cf6', active: true, joinedAt: dateDaysFromNow(-480), timezone: 'UTC' },
    { id: 'usr_se1', organizationId: ORG, firstName: 'Omar', lastName: 'Haddad', email: 'omar@corivo.demo', password: 'demo1234', role: 'sales_executive', teamId: 'team_core', managerId: 'usr_mgr', department: 'Sales', jobTitle: 'Sales Executive', avatarColor: '#10b981', active: true, joinedAt: dateDaysFromNow(-300), timezone: 'UTC' },
    { id: 'usr_se2', organizationId: ORG, firstName: 'Sara', lastName: 'Lopez', email: 'sara@corivo.demo', password: 'demo1234', role: 'sales_executive', teamId: 'team_core', managerId: 'usr_mgr', department: 'Sales', jobTitle: 'Sales Executive', avatarColor: '#f59e0b', active: true, joinedAt: dateDaysFromNow(-240), timezone: 'UTC' },
    { id: 'usr_am', organizationId: ORG, firstName: 'James', lastName: 'Okafor', email: 'james@corivo.demo', password: 'demo1234', role: 'account_manager', teamId: 'team_cs', managerId: 'usr_mgr', department: 'Customer Success', jobTitle: 'Account Manager', avatarColor: '#ef4444', active: true, joinedAt: dateDaysFromNow(-200), timezone: 'UTC' },
    { id: 'usr_ops', organizationId: ORG, firstName: 'Nina', lastName: 'Chen', email: 'nina@corivo.demo', password: 'demo1234', role: 'sales_operations_admin', department: 'Operations', jobTitle: 'Sales Operations Administrator', avatarColor: '#14b8a6', active: true, joinedAt: dateDaysFromNow(-150), timezone: 'UTC' },
  ];

  const teams = [
    { id: 'team_core', organizationId: ORG, name: 'Core Sales', managerId: 'usr_mgr', description: 'Primary sales and BD team' },
    { id: 'team_cs', organizationId: ORG, name: 'Customer Success', managerId: 'usr_mgr', description: 'Account management and renewals' },
  ];

  const sourceNames: Array<[string, string]> = [
    ['Website', 'Inbound'], ['LinkedIn', 'Social'], ['Referral', 'Referral'], ['Cold Outreach', 'Outbound'],
    ['Email Campaign', 'Email'], ['Paid Advertising', 'Paid'], ['Organic Search', 'Organic'],
    ['Events', 'Event'], ['Partnerships', 'Partner'], ['Manual Entry', 'Manual'],
  ];
  const leadSources: LeadSource[] = sourceNames.map(([name, type]) => ({ id: uid('src'), organizationId: ORG, name, type, active: true }));

  const companyRows = COMPANY_NAMES.map((name, i) => {
    const [city, state, country] = CITIES[i % CITIES.length];
    return {
      id: `cmp_${i + 1}`, organizationId: ORG, name,
      website: `https://www.${name.toLowerCase().replace(/[^a-z]+/g, '')}.com`,
      industry: INDUSTRIES[i % INDUSTRIES.length], companySize: pick(SIZES),
      country, state, city, address: `${int(10, 900)} ${pick(['Main', 'Market', 'King', 'Innovation'])} St`,
      description: `${name} is a fictional ${INDUSTRIES[i % INDUSTRIES.length].toLowerCase()} company used for demonstration.`,
      linkedin: `https://linkedin.com/company/${name.toLowerCase().replace(/[^a-z]+/g, '')}`,
      ownerId: pick(['usr_se1', 'usr_se2', 'usr_bdm', 'usr_am']), status: pick(['Prospect', 'Active', 'Customer', 'Nurturing']),
      revenueRange: pick(['$1M-$10M', '$10M-$50M', '$50M-$200M', '$200M+']),
      sourceId: pick(leadSources).id, tags: [pick(['Enterprise', 'Mid-Market', 'Strategic', 'SMB'])],
      notes: '', createdAt: dateDaysFromNow(-int(20, 400)), updatedAt: dateDaysFromNow(-int(0, 20)),
    } satisfies Company;
  });
  const companies: Company[] = companyRows;

  const contacts: Contact[] = [];
  for (let i = 0; i < 18; i++) {
    const c = companies[i % companies.length];
    contacts.push({
      id: `con_${i + 1}`, organizationId: ORG,
      firstName: FIRST[i], lastName: LAST[i], email: `${FIRST[i].toLowerCase()}.${LAST[i].toLowerCase()}@${c.name.toLowerCase().replace(/[^a-z]+/g, '')}.com`,
      phone: `+1 555 ${String(int(100, 999))} ${String(int(1000, 9999))}`,
      jobTitle: pick(TITLES), department: pick(['Operations', 'IT', 'Finance', 'Sales', 'Executive']),
      companyId: c.id, company: c.name, linkedin: `https://linkedin.com/in/${FIRST[i].toLowerCase()}${LAST[i].toLowerCase()}`,
      location: `${c.city}, ${c.country}`, ownerId: c.ownerId,
      relationshipStatus: pick(['New', 'Engaged', 'Champion', 'Decision Maker', 'Inactive']),
      notes: 'Fictional demo contact.', tags: [pick(['Decision maker', 'Champion', 'Influencer'])],
      createdAt: dateDaysFromNow(-int(5, 300)), updatedAt: dateDaysFromNow(-int(0, 15)),
    });
  }

  const leadStatuses: Lead['status'][] = ['New', 'Not Contacted', 'Contacted', 'Responded', 'Qualified', 'Unqualified', 'Nurturing', 'Converted', 'Lost'];
  const leads: Lead[] = [];
  const temps: Lead['temperature'][] = ['Hot', 'Warm', 'Cold'];
  const prios: Lead['priority'][] = ['Low', 'Medium', 'High', 'Urgent'];
  for (let i = 0; i < 28; i++) {
    const c = companies[i % companies.length];
    const contact = contacts[i % contacts.length];
    const st = i < 9 ? 'New' : pick(leadStatuses);
    leads.push({
      id: `led_${i + 1}`, organizationId: ORG, leadId: `LD-${String(1001 + i)}`,
      firstName: FIRST[(i + 3) % FIRST.length], lastName: LAST[(i + 7) % LAST.length],
      email: `${FIRST[(i + 3) % FIRST.length].toLowerCase()}.${LAST[(i + 7) % LAST.length].toLowerCase()}@${c.name.toLowerCase().replace(/[^a-z]+/g, '')}.com`,
      phone: `+1 555 ${String(int(100, 999))} ${String(int(1000, 9999))}`,
      alternatePhone: '', jobTitle: pick(TITLES), company: c.name, companyId: c.id,
      website: c.website, industry: c.industry, companySize: c.companySize,
      country: c.country, state: c.state, city: c.city, address: c.address,
      linkedin: contact.linkedin, sourceId: pick(leadSources).id,
      campaignId: undefined, assignedTo: pick(['usr_se1', 'usr_se2', 'usr_bdm', undefined]),
      status: st, temperature: pick(temps), priority: pick(prios),
      estimatedValue: int(5, 120) * 1000, expectedConversionDate: dateDaysFromNow(int(10, 120)),
      lastContactedDate: rand() > 0.4 ? dateDaysFromNow(-int(1, 40)) : undefined,
      nextFollowUpDate: rand() > 0.3 ? dateDaysFromNow(int(-10, 25)) : undefined,
      description: 'Fictional demo lead created for platform demonstration.',
      tags: [pick(['Enterprise', 'Inbound', 'High intent', 'Re-engage'])],
      score: score(), createdBy: pick(['usr_se1', 'usr_se2', 'usr_bdm', 'usr_founder']),
      createdAt: dateDaysFromNow(-int(0, 90)), updatedAt: dateDaysFromNow(-int(0, 20)), archived: false,
    });
  }

  const wonLost = [...OPPORTUNITY_STAGES];
  const opportunities: Opportunity[] = [];
  for (let i = 0; i < 14; i++) {
    const c = companies[i % companies.length];
    const con = contacts[i % contacts.length];
    const lead = leads[i % leads.length];
    const stage = i < 12 ? wonLost[i % 6] : wonLost[6 + (i % 2)];
    const value = int(20, 300) * 1000;
    opportunities.push({
      id: `opp_${i + 1}`, organizationId: ORG, name: `${c.name} — ${pick(PRODUCTS)} rollout`,
      companyId: c.id, company: c.name, contactId: con.id, leadId: lead.id,
      ownerId: c.ownerId, value, currency: 'USD', stage,
      probability: stage === 'Closed Won' ? 100 : stage === 'Closed Lost' ? 0 : Math.min(90, 10 + OPPORTUNITY_STAGES.indexOf(stage) * 13),
      expectedCloseDate: dateDaysFromNow(int(-20, 150)),
      actualCloseDate: stage.startsWith('Closed') ? dateDaysFromNow(-int(1, 60)) : undefined,
      sourceId: pick(leadSources).id, competitors: rand() > 0.5 ? [pick(COMPETITORS)] : [],
      products: [pick(PRODUCTS), pick(PRODUCTS)], description: 'Fictional demo opportunity.',
      notes: '', lostReason: stage === 'Closed Lost' ? pick(LOST_REASONS) : undefined,
      priority: pick(prios), lastActivityAt: dateDaysFromNow(-int(0, 25)),
      createdAt: dateDaysFromNow(-int(20, 200)), updatedAt: dateDaysFromNow(-int(0, 20)),
    });
  }

  const activityTypes: Activity['type'][] = ['Call', 'Email', 'Meeting', 'Task', 'Follow-up', 'Demo', 'Proposal Review', 'Internal Discussion'];
  const activityStatuses: Activity['status'][] = ['Pending', 'In Progress', 'Completed', 'Cancelled', 'Overdue'];
  const activities: Activity[] = [];
  for (let i = 0; i < 34; i++) {
    const lead = leads[i % leads.length];
    const status = i < 12 ? 'Pending' : pick(activityStatuses);
    activities.push({
      id: `act_${i + 1}`, organizationId: ORG,
      title: `${pick(activityTypes)} with ${pick(FIRST)} ${pick(LAST)}`,
      type: pick(activityTypes), leadId: lead.id, contactId: contacts[i % contacts.length].id,
      companyId: companies[i % companies.length].id,
      opportunityId: i % 2 === 0 ? opportunities[i % opportunities.length].id : undefined,
      assignedTo: pick(['usr_se1', 'usr_se2', 'usr_bdm', 'usr_am']),
      dueDate: dateDaysFromNow(i < 8 ? -int(1, 12) : int(-3, 25)),
      dueTime: `${String(int(8, 17)).padStart(2, '0')}:00`,
      priority: pick(prios), status, description: 'Fictional demo activity.',
      completionNotes: status === 'Completed' ? 'Completed during demo workflow.' : '',
      createdBy: 'usr_mgr', createdAt: dateDaysFromNow(-int(1, 40)), updatedAt: dateDaysFromNow(-int(0, 10)),
    });
  }

  const meetings: Meeting[] = [];
  for (let i = 0; i < 12; i++) {
    const start = dateDaysFromNow(i < 5 ? int(1, 20) : -int(1, 30));
    const endDate = new Date(start); endDate.setMinutes(endDate.getMinutes() + 45);
    meetings.push({
      id: `mtg_${i + 1}`, organizationId: ORG,
      title: `${pick(['Discovery', 'Demo', 'Proposal review', 'Kickoff', 'Check-in'])} — ${companies[i % companies.length].name}`,
      start, end: endDate.toISOString(), timezone: 'UTC',
      participants: [pick(['usr_se1', 'usr_se2', 'usr_bdm']), 'usr_mgr'],
      leadId: leads[i % leads.length].id, companyId: companies[i % companies.length].id,
      opportunityId: opportunities[i % opportunities.length].id,
      agenda: 'Introductions, needs discussion, next steps.', description: 'Fictional demo meeting.',
      outcome: i >= 5 ? 'Productive discussion; follow-up scheduled.' : '',
      notes: '', followUpActions: 'Send recap email.', reminderMinutes: 15,
      status: i >= 5 ? 'Completed' : 'Scheduled', createdBy: 'usr_mgr',
      createdAt: dateDaysFromNow(-int(5, 40)), updatedAt: dateDaysFromNow(-int(0, 10)),
    });
  }

  const proposalStatuses: Proposal['status'][] = ['Draft', 'Under Review', 'Approved', 'Sent', 'Viewed', 'Accepted', 'Rejected', 'Expired'];
  const proposals: Proposal[] = [];
  for (let i = 0; i < 9; i++) {
    const c = companies[i % companies.length];
    const items = [
      { id: uid('pi'), name: PRODUCTS[i % PRODUCTS.length], description: 'Fictional line item', quantity: 1, unitPrice: int(10, 60) * 1000, discountPct: 0 },
      { id: uid('pi'), name: PRODUCTS[(i + 1) % PRODUCTS.length], description: 'Fictional line item', quantity: int(1, 3), unitPrice: int(3, 15) * 1000, discountPct: i % 3 === 0 ? 10 : 0 },
    ];
    proposals.push({
      id: `prp_${i + 1}`, organizationId: ORG, number: `PRO-2026-${String(100 + i)}`,
      title: `${c.name} proposal`, customer: c.name, companyId: c.id,
      opportunityId: opportunities[i % opportunities.length].id, preparedBy: pick(['usr_se1', 'usr_se2', 'usr_bdm']),
      issueDate: dateDaysFromNow(-int(5, 60)), expirationDate: dateDaysFromNow(int(5, 60)),
      items, taxPct: 8, currency: 'USD', paymentTerms: 'Net 30',
      scope: 'Delivery of the products listed.', deliveryTimeline: '4–6 weeks after approval.',
      terms: 'Standard fictional demo terms. Not legal advice.', status: proposalStatuses[i % proposalStatuses.length],
      approvals: [], createdAt: dateDaysFromNow(-int(5, 60)), updatedAt: dateDaysFromNow(-int(0, 15)),
    });
  }

  const campaigns: Campaign[] = [];
  const campaignNames = ['Q1 Inbound Push', 'LinkedIn Outreach', 'Partner Referral Drive', 'Spring Webinar', 'Enterprise Cold Outbound'];
  for (let i = 0; i < 5; i++) {
    campaigns.push({
      id: `cam_${i + 1}`, organizationId: ORG, name: campaignNames[i], type: pick(['Email', 'Social', 'Event', 'Paid', 'Partner']),
      description: 'Fictional demo campaign.', channel: pick(['Email', 'LinkedIn', 'Webinar', 'Search', 'Referral']),
      startDate: dateDaysFromNow(-int(30, 120)), endDate: dateDaysFromNow(int(10, 90)),
      budget: int(5, 60) * 1000, targetAudience: 'Mid-market technology firms',
      ownerId: pick(['usr_bdm', 'usr_mgr']), status: pick(['Planned', 'Active', 'Paused', 'Completed']),
      createdAt: dateDaysFromNow(-int(30, 120)), updatedAt: dateDaysFromNow(-int(0, 20)),
    });
  }

  const targets: SalesTarget[] = [];
  const periods: SalesTarget['period'][] = ['Monthly', 'Quarterly', 'Annual'];
  const targetTypes: SalesTarget['type'][] = ['Revenue', 'Leads', 'Qualified Leads', 'Meetings', 'Opportunities', 'Closed Deals'];
  const assignees = ['usr_se1', 'usr_se2', 'usr_bdm', 'usr_am', 'team:team_core'];
  for (let i = 0; i < 10; i++) {
    targets.push({
      id: `tgt_${i + 1}`, organizationId: ORG, name: `${targetTypes[i % targetTypes.length]} target`,
      period: periods[i % 3], type: targetTypes[i % targetTypes.length],
      targetValue: targetTypes[i % targetTypes.length] === 'Revenue' ? int(100, 500) * 1000 : int(10, 60),
      startDate: dateDaysFromNow(-30), endDate: dateDaysFromNow(30), assignedTo: assignees[i % assignees.length],
      createdAt: dateDaysFromNow(-40),
    });
  }

  const notifications: AppNotification[] = [
    { id: uid('ntf'), organizationId: ORG, userId: 'usr_se1', type: 'lead_assignment', title: 'New lead assigned', body: 'A new lead was assigned to you.', link: '/leads', read: false, createdAt: dateDaysFromNow(-1) },
    { id: uid('ntf'), organizationId: ORG, userId: 'usr_se1', type: 'overdue_task', title: 'Overdue follow-up', body: 'One follow-up is past its due date.', link: '/activities', read: false, createdAt: dateDaysFromNow(-2) },
    { id: uid('ntf'), organizationId: ORG, userId: 'usr_mgr', type: 'stage_change', title: 'Deal moved to Negotiation', body: 'A deal requires your review.', link: '/pipeline', read: false, createdAt: dateDaysFromNow(-1) },
    { id: uid('ntf'), organizationId: ORG, userId: 'usr_founder', type: 'proposal_approval', title: 'Proposal approval requested', body: 'A proposal with a discount awaits approval.', link: '/proposals', read: true, createdAt: dateDaysFromNow(-3) },
  ];

  const communications: Communication[] = [];
  for (let i = 0; i < 12; i++) {
    communications.push({
      id: uid('com'), organizationId: ORG, direction: i % 3 === 0 ? 'Inbound' : 'Outbound',
      channel: i % 5 === 0 ? 'Call' : 'Email',
      subject: `${pick(['Introduction', 'Follow-up', 'Proposal', 'Meeting recap'])} — ${companies[i % companies.length].name}`,
      body: 'Fictional demo communication body.',
      from: i % 3 === 0 ? contacts[i % contacts.length].email : 'agent@corivo.demo',
      to: i % 3 === 0 ? 'agent@corivo.demo' : contacts[i % contacts.length].email,
      leadId: leads[i % leads.length].id, contactId: contacts[i % contacts.length].id,
      ownerId: 'usr_se1', sentAt: dateDaysFromNow(-int(1, 60)), status: 'Sent', providerSent: false,
    });
  }

  const emailTemplates: EmailTemplate[] = [
    { id: uid('et'), organizationId: ORG, name: 'Introduction', category: 'Outreach', subject: 'Introducing Corivo to {{company}}', body: 'Hi {{first_name}},\n\nI wanted to introduce ourselves...\n\nBest,\n{{sender}}' },
    { id: uid('et'), organizationId: ORG, name: 'Follow-up', category: 'Follow-up', subject: 'Following up on our conversation', body: 'Hi {{first_name}},\n\nJust following up...\n\nBest,\n{{sender}}' },
    { id: uid('et'), organizationId: ORG, name: 'Meeting request', category: 'Meetings', subject: 'A quick meeting?', body: 'Hi {{first_name}},\n\nWould you be open to a 30-minute call?\n\nBest,\n{{sender}}' },
  ];

  const workflowDefs: Array<[string, string, string, string, string]> = [
    ['Website inquiry → Create lead', 'Website', 'New form submission', 'Create a lead record', 'Inbound'],
    ['New lead → Notify owner', 'Lead', 'Lead created', 'Notify assigned employee', 'Notifications'],
    ['New lead → Rule-based assignment', 'Lead', 'Lead created', 'Assign by configured rules', 'Routing'],
    ['Uncontacted lead reminder', 'Lead', 'No contact within 24h', 'Create reminder task', 'Reminders'],
    ['Overdue follow-up alert', 'Activity', 'Follow-up overdue', 'Notify employee', 'Reminders'],
    ['High-value opportunity alert', 'Opportunity', 'Value above threshold', 'Notify manager', 'Notifications'],
    ['Meeting scheduled notice', 'Meeting', 'Meeting scheduled', 'Send configured notification', 'Notifications'],
    ['Proposal sent → Follow-up', 'Proposal', 'Proposal marked sent', 'Create follow-up activity', 'Follow-ups'],
    ['Closed won → Handover', 'Opportunity', 'Stage = Closed Won', 'Trigger customer handover', 'Handover'],
    ['Stalled deal alert', 'Opportunity', 'No activity for 14 days', 'Alert owner', 'Alerts'],
    ['Inquiry classification & routing', 'Inquiry', 'New inquiry', 'Classify and route', 'Routing'],
    ['Daily sales summary', 'Schedule', 'Daily 08:00', 'Notify management', 'Reporting'],
    ['Weekly sales summary', 'Schedule', 'Weekly Monday 09:00', 'Generate management summary', 'Reporting'],
  ];
  const workflows: AutomationWorkflow[] = workflowDefs.map(([name, trigger, action, , category], i) => ({
    id: `wf_${i + 1}`, organizationId: ORG, name, description: action, trigger, action,
    enabled: i < 4, configured: false, webhookPath: `/webhook/demo/${i + 1}`, category,
    lastRunAt: i < 2 ? dateDaysFromNow(-1) : undefined, nextRunAt: undefined,
  }));
  const executions = Array.from({ length: 8 }, (_, i) => ({
    id: uid('exe'), organizationId: ORG, workflowId: `wf_${(i % 4) + 1}`,
    status: (i === 3 ? 'Failed' : 'Success') as 'Success' | 'Failed',
    message: i === 3 ? 'n8n unavailable — workflow not genuinely executed.' : 'Demo execution recorded locally.',
    durationMs: int(40, 600), createdAt: dateDaysFromNow(-int(0, 10)),
  }));

  const integrationDefs: Array<[string, string, string]> = [
    ['Zoho CRM', 'CRM', 'External system of record (optional). Not connected in demo mode.'],
    ['Outlook', 'Email', 'Email provider adapter. Not connected in demo mode.'],
    ['Microsoft Teams', 'Communication', 'Team notifications adapter. Not connected in demo mode.'],
    ['Microsoft Calendar', 'Calendar', 'External calendar adapter. Not connected in demo mode.'],
    ['n8n', 'Automation', 'Workflow automation engine. Not connected in demo mode.'],
    ['Supabase', 'Database', 'Configured as the data backend when credentials are provided.'],
    ['Website Lead Forms', 'Lead capture', 'Inbound lead webhook adapter. Not connected in demo mode.'],
    ['Telephony Provider', 'Calling', 'Call logging adapter. Not connected in demo mode.'],
  ];
  const integrations: Integration[] = integrationDefs.map(([name, category, description]) => ({
    id: uid('int'), organizationId: ORG, name, category, description,
    connected: false, configured: false, status: 'Not configured', config: {},
  }));

  return {
    organizations: [{ id: ORG, name: 'Corivo Tech (Demo)', domain: 'corivo.demo', currency: 'USD', timezone: 'UTC', createdAt: dateDaysFromNow(-800) }],
    users, teams, leadSources, leads, statusHistory: [], contacts, companies, opportunities,
    activities, meetings, proposals, campaigns, targets, notifications, communications,
    emailTemplates, notes: [], auditLogs: [], workflows, executions, integrations,
  };
}
