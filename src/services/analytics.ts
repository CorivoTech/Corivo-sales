import type { Database, User, Proposal, Opportunity } from '@/types';
import { OPPORTUNITY_STAGES } from '@/types';
import { percent, sum, formatDate } from '@/lib/utils';
import {
  scopedLeads, scopedOpportunities, scopedActivities, scopedProposals, scopedMeetings,
} from './scope';

const monthKey = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short' });
function lastNMonths(n: number): string[] {
  const out: string[] = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(m.toLocaleString('en-US', { month: 'short' }));
  }
  return out;
}

export function proposalTotal(p: Proposal): number {
  const subtotal = p.items.reduce((s, it) => s + it.quantity * it.unitPrice * (1 - it.discountPct / 100), 0);
  return subtotal * (1 + p.taxPct / 100);
}

export function weightedValue(o: Opportunity): number {
  return o.value * (o.probability / 100);
}

export interface KPIs {
  totalLeads: number;
  newLeads: number;
  qualifiedLeads: number;
  activeOpportunities: number;
  totalPipelineValue: number;
  weightedPipelineValue: number;
  closedWonRevenue: number;
  conversionRate: number;
  pendingFollowUps: number;
  overdueActivities: number;
}

export function computeKPIs(db: Database, user: User | null): KPIs {
  const leads = scopedLeads(db, user);
  const opps = scopedOpportunities(db, user);
  const acts = scopedActivities(db, user);
  const open = opps.filter((o) => !o.stage.startsWith('Closed'));
  const won = opps.filter((o) => o.stage === 'Closed Won');
  const converted = leads.filter((l) => l.status === 'Converted').length;
  const nowTs = Date.now();
  return {
    totalLeads: leads.length,
    newLeads: leads.filter((l) => l.status === 'New').length,
    qualifiedLeads: leads.filter((l) => l.status === 'Qualified').length,
    activeOpportunities: open.length,
    totalPipelineValue: sum(open.map((o) => o.value)),
    weightedPipelineValue: sum(open.map(weightedValue)),
    closedWonRevenue: sum(won.map((o) => o.value)),
    conversionRate: percent(converted, leads.length),
    pendingFollowUps: acts.filter((a) => a.status === 'Pending' || a.status === 'In Progress').length,
    overdueActivities: acts.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled' && new Date(a.dueDate).getTime() < nowTs).length,
  };
}

export function revenueOverTime(db: Database, user: User | null, months = 6) {
  const keys = lastNMonths(months);
  const won = scopedOpportunities(db, user).filter((o) => o.stage === 'Closed Won' && o.actualCloseDate);
  return keys.map((k) => ({ month: k, revenue: sum(won.filter((o) => monthKey(o.actualCloseDate!) === k).map((o) => o.value)) }));
}

export function leadTrend(db: Database, user: User | null, months = 6) {
  const keys = lastNMonths(months);
  const leads = scopedLeads(db, user);
  return keys.map((k) => ({
    month: k,
    leads: leads.filter((l) => monthKey(l.createdAt) === k).length,
    qualified: leads.filter((l) => monthKey(l.createdAt) === k && l.status === 'Qualified').length,
  }));
}

export function salesFunnel(db: Database, user: User | null) {
  const leads = scopedLeads(db, user);
  const opps = scopedOpportunities(db, user);
  return [
    { stage: 'Leads', count: leads.length },
    { stage: 'Contacted', count: leads.filter((l) => ['Contacted', 'Responded', 'Qualified', 'Converted'].includes(l.status)).length },
    { stage: 'Qualified', count: leads.filter((l) => l.status === 'Qualified').length },
    { stage: 'Opportunities', count: opps.length },
    { stage: 'Won', count: opps.filter((o) => o.stage === 'Closed Won').length },
  ];
}

export function opportunityByStage(db: Database, user: User | null) {
  const opps = scopedOpportunities(db, user);
  const shortNames: Record<string, string> = {
    Discovery: 'Discover', 'Requirement Gathering': 'Requirements',
    'Solution Proposed': 'Solution', 'Proposal Sent': 'Proposal',
    Negotiation: 'Negotiation', 'Verbal Agreement': 'Verbal',
    'Closed Won': 'Won', 'Closed Lost': 'Lost',
  };
  return OPPORTUNITY_STAGES.map((stage) => ({ stage, short: shortNames[stage], count: opps.filter((o) => o.stage === stage).length }));
}

export function pipelineByStage(db: Database, user: User | null) {
  const opps = scopedOpportunities(db, user).filter((o) => !o.stage.startsWith('Closed'));
  const shortNames: Record<string, string> = {
    Discovery: 'Discover', 'Requirement Gathering': 'Requirements',
    'Solution Proposed': 'Solution', 'Proposal Sent': 'Proposal',
    Negotiation: 'Negotiation', 'Verbal Agreement': 'Verbal',
  };
  return OPPORTUNITY_STAGES.slice(0, 6).map((stage) => {
    const rows = opps.filter((o) => o.stage === stage);
    return { stage, short: shortNames[stage] ?? stage, value: sum(rows.map((o) => o.value)), weighted: sum(rows.map(weightedValue)), count: rows.length };
  });
}

export function leadSourcePerformance(db: Database, user: User | null) {
  const leads = scopedLeads(db, user);
  const opps = scopedOpportunities(db, user);
  return db.leadSources.map((s) => {
    const sourceLeads = leads.filter((l) => l.sourceId === s.id);
    const converted = sourceLeads.filter((l) => l.status === 'Converted');
    const srcOppIds = new Set(sourceLeads.map((l) => l.id));
    const revenue = sum(opps.filter((o) => o.stage === 'Closed Won' && o.leadId && srcOppIds.has(o.leadId)).map((o) => o.value));
    return {
      source: s.name, leads: sourceLeads.length,
      qualified: sourceLeads.filter((l) => l.status === 'Qualified').length,
      converted: converted.length, opportunities: opps.filter((o) => o.leadId && srcOppIds.has(o.leadId)).length,
      revenue, conversionRate: percent(converted.length, sourceLeads.length),
    };
  }).filter((r) => r.leads > 0).sort((a, b) => b.leads - a.leads);
}

export function employeePerformance(db: Database, user: User | null) {
  const opps = scopedOpportunities(db, user);
  const leads = scopedLeads(db, user);
  const acts = scopedActivities(db, user);
  return db.users.filter((u) => u.active).map((u) => ({
    name: `${u.firstName} ${u.lastName}`, id: u.id,
    leads: leads.filter((l) => l.assignedTo === u.id).length,
    opportunities: opps.filter((o) => o.ownerId === u.id).length,
    won: opps.filter((o) => o.ownerId === u.id && o.stage === 'Closed Won').length,
    revenue: sum(opps.filter((o) => o.ownerId === u.id && o.stage === 'Closed Won').map((o) => o.value)),
    pipeline: sum(opps.filter((o) => o.ownerId === u.id && !o.stage.startsWith('Closed')).map((o) => o.value)),
    activities: acts.filter((a) => a.assignedTo === u.id).length,
    completed: acts.filter((a) => a.assignedTo === u.id && a.status === 'Completed').length,
  }));
}

export function targetVsAchievement(db: Database, user: User | null) {
  const opps = scopedOpportunities(db, user);
  const leads = scopedLeads(db, user);
  const acts = scopedActivities(db, user);
  return db.targets.map((t) => {
    let actual = 0;
    if (t.type === 'Revenue') actual = sum(opps.filter((o) => o.ownerId === t.assignedTo && o.stage === 'Closed Won').map((o) => o.value));
    else if (t.type === 'Leads') actual = leads.filter((l) => l.assignedTo === t.assignedTo).length;
    else if (t.type === 'Qualified Leads') actual = leads.filter((l) => l.assignedTo === t.assignedTo && l.status === 'Qualified').length;
    else if (t.type === 'Meetings') actual = 0; // meetings handled separately in reports
    else if (t.type === 'Opportunities') actual = opps.filter((o) => o.ownerId === t.assignedTo).length;
    else if (t.type === 'Closed Deals') actual = opps.filter((o) => o.ownerId === t.assignedTo && o.stage === 'Closed Won').length;
    const assignee = db.users.find((u) => u.id === t.assignedTo);
    return {
      id: t.id, name: assignee ? `${assignee.firstName} ${assignee.lastName}` : t.assignedTo,
      type: t.type, period: t.period, target: t.targetValue, actual,
      completion: percent(actual, t.targetValue), endDate: t.endDate,
    };
  });
}

export function wonVsLost(db: Database, user: User | null) {
  const opps = scopedOpportunities(db, user);
  return [
    { name: 'Won', value: opps.filter((o) => o.stage === 'Closed Won').length, amount: sum(opps.filter((o) => o.stage === 'Closed Won').map((o) => o.value)) },
    { name: 'Lost', value: opps.filter((o) => o.stage === 'Closed Lost').length, amount: sum(opps.filter((o) => o.stage === 'Closed Lost').map((o) => o.value)) },
  ];
}

export function conversionTrends(db: Database, user: User | null, months = 6) {
  const keys = lastNMonths(months);
  const leads = scopedLeads(db, user);
  return keys.map((k) => {
    const created = leads.filter((l) => monthKey(l.createdAt) === k);
    const conv = created.filter((l) => l.status === 'Converted' || l.status === 'Qualified').length;
    return { month: k, rate: percent(conv, created.length) };
  });
}

export function campaignPerformance(db: Database) {
  const leads = db.leads;
  const opps = db.opportunities;
  return db.campaigns.map((c) => {
    const cl = leads.filter((l) => l.campaignId === c.id);
    const ids = new Set(cl.map((l) => l.id));
    return {
      name: c.name, channel: c.channel, status: c.status, budget: c.budget,
      leads: cl.length, qualified: cl.filter((l) => l.status === 'Qualified').length,
      opportunities: opps.filter((o) => o.leadId && ids.has(o.leadId)).length,
      revenue: sum(opps.filter((o) => o.stage === 'Closed Won' && o.leadId && ids.has(o.leadId)).map((o) => o.value)),
      conversionRate: percent(cl.filter((l) => l.status === 'Converted').length, cl.length),
    };
  });
}

export function followUpPerformance(db: Database, user: User | null) {
  const acts = scopedActivities(db, user);
  const followups = acts.filter((a) => a.type === 'Follow-up');
  return {
    total: followups.length,
    completed: followups.filter((a) => a.status === 'Completed').length,
    overdue: followups.filter((a) => a.status !== 'Completed' && new Date(a.dueDate).getTime() < Date.now()).length,
    completionRate: percent(followups.filter((a) => a.status === 'Completed').length, followups.length),
  };
}

export function proposalPerformance(db: Database, user: User | null) {
  const props = scopedProposals(db, user);
  const accepted = props.filter((p) => p.status === 'Accepted');
  return {
    total: props.length,
    accepted: accepted.length,
    totalValue: sum(props.map(proposalTotal)),
    acceptedValue: sum(accepted.map(proposalTotal)),
    acceptanceRate: percent(accepted.length, props.length),
  };
}

export function lostOpportunities(db: Database, user: User | null) {
  return scopedOpportunities(db, user).filter((o) => o.stage === 'Closed Lost').map((o) => ({
    name: o.name, company: o.company, value: o.value, reason: o.lostReason ?? 'Not specified',
    owner: db.users.find((u) => u.id === o.ownerId)?.firstName ?? '—', close: formatDate(o.actualCloseDate),
  }));
}

export function salesForecast(db: Database, user: User | null) {
  const open = scopedOpportunities(db, user).filter((o) => !o.stage.startsWith('Closed'));
  const thisMonth = new Date().getMonth();
  const likely = open.filter((o) => new Date(o.expectedCloseDate).getMonth() === thisMonth);
  return {
    weighted: sum(open.map(weightedValue)),
    thisMonth: sum(likely.map(weightedValue)),
    bestCase: sum(open.map((o) => o.value)),
    count: open.length,
  };
}

// Single entry point used by the Reports page: returns tabular rows for each report.
export type ReportRow = Record<string, string | number>;
export function buildReport(name: string, db: Database, user: User | null): { columns: string[]; rows: ReportRow[]; note?: string } {
  switch (name) {
    case 'Lead generation': {
      const rows = scopedLeads(db, user).map((l) => ({ ID: l.leadId, Name: `${l.firstName} ${l.lastName}`, Company: l.company, Source: db.leadSources.find((s) => s.id === l.sourceId)?.name ?? '', Status: l.status, Created: formatDate(l.createdAt) }));
      return { columns: ['ID', 'Name', 'Company', 'Source', 'Status', 'Created'], rows };
    }
    case 'Lead qualification': {
      const rows = scopedLeads(db, user).map((l) => ({ Name: `${l.firstName} ${l.lastName}`, Score: l.score.total, Temperature: l.temperature, Status: l.status, Overridden: l.score.overridden ? 'Yes' : 'No' }));
      return { columns: ['Name', 'Score', 'Temperature', 'Status', 'Overridden'], rows, note: 'Scores are advisory and never auto-qualify a lead.' };
    }
    case 'Lead conversion': {
      const rows = scopedLeads(db, user).map((l) => ({ Name: `${l.firstName} ${l.lastName}`, Status: l.status, Converted: l.status === 'Converted' ? 'Yes' : 'No', Owner: db.users.find((u) => u.id === l.assignedTo)?.firstName ?? 'Unassigned' }));
      return { columns: ['Name', 'Status', 'Converted', 'Owner'], rows };
    }
    case 'Sales pipeline': {
      const rows = scopedOpportunities(db, user).map((o) => ({ Opportunity: o.name, Company: o.company, Stage: o.stage, Value: o.value, Weighted: weightedValue(o), Close: formatDate(o.expectedCloseDate) }));
      return { columns: ['Opportunity', 'Company', 'Stage', 'Value', 'Weighted', 'Close'], rows };
    }
    case 'Revenue': {
      const rows = scopedOpportunities(db, user).filter((o) => o.stage === 'Closed Won').map((o) => ({ Opportunity: o.name, Company: o.company, Value: o.value, Closed: formatDate(o.actualCloseDate) }));
      return { columns: ['Opportunity', 'Company', 'Value', 'Closed'], rows };
    }
    case 'Opportunity stage': {
      const rows = opportunityByStage(db, user).map((r) => ({ Stage: r.stage, Count: r.count }));
      return { columns: ['Stage', 'Count'], rows };
    }
    case 'Sales employee performance': {
      const rows = employeePerformance(db, user).map((r) => ({ Employee: r.name, Leads: r.leads, Opportunities: r.opportunities, Won: r.won, Revenue: r.revenue, Pipeline: r.pipeline, Activities: r.activities }));
      return { columns: ['Employee', 'Leads', 'Opportunities', 'Won', 'Revenue', 'Pipeline', 'Activities'], rows };
    }
    case 'Lead source performance': {
      const rows = leadSourcePerformance(db, user).map((r) => ({ Source: r.source, Leads: r.leads, Qualified: r.qualified, Converted: r.converted, Opportunities: r.opportunities, Revenue: r.revenue, Conversion: `${r.conversionRate}%` }));
      return { columns: ['Source', 'Leads', 'Qualified', 'Converted', 'Opportunities', 'Revenue', 'Conversion'], rows };
    }
    case 'Campaign performance': {
      const rows = campaignPerformance(db).map((r) => ({ Campaign: r.name, Channel: r.channel, Leads: r.leads, Qualified: r.qualified, Opportunities: r.opportunities, Revenue: r.revenue, Budget: r.budget }));
      return { columns: ['Campaign', 'Channel', 'Leads', 'Qualified', 'Opportunities', 'Revenue', 'Budget'], rows };
    }
    case 'Follow-up performance': {
      const f = followUpPerformance(db, user);
      return { columns: ['Metric', 'Value'], rows: Object.entries(f).map(([k, v]) => ({ Metric: k, Value: v })) };
    }
    case 'Lost opportunity': {
      const rows = lostOpportunities(db, user).map((r) => ({ Opportunity: r.name, Company: r.company, Value: r.value, Reason: r.reason, Owner: r.owner, Closed: r.close }));
      return { columns: ['Opportunity', 'Company', 'Value', 'Reason', 'Owner', 'Closed'], rows };
    }
    case 'Sales forecast': {
      const f = salesForecast(db, user);
      return { columns: ['Metric', 'Value'], rows: Object.entries(f).map(([k, v]) => ({ Metric: k, Value: v })), note: 'Forecast is an estimate based on open-pipeline probability — not a booked result.' };
    }
    case 'Activity': {
      const rows = scopedActivities(db, user).map((a) => ({ Title: a.title, Type: a.type, Status: a.status, Due: formatDate(a.dueDate), Owner: db.users.find((u) => u.id === a.assignedTo)?.firstName ?? '' }));
      return { columns: ['Title', 'Type', 'Status', 'Due', 'Owner'], rows };
    }
    case 'Proposal performance': {
      const p = proposalPerformance(db, user);
      return { columns: ['Metric', 'Value'], rows: Object.entries(p).map(([k, v]) => ({ Metric: k, Value: v })) };
    }
    case 'Target achievement': {
      const rows = targetVsAchievement(db, user).map((r) => ({ Employee: r.name, Type: r.type, Period: r.period, Target: r.target, Actual: r.actual, Completion: `${r.completion}%` }));
      return { columns: ['Employee', 'Type', 'Period', 'Target', 'Actual', 'Completion'], rows };
    }
    default:
      return { columns: [], rows: [] };
  }
}

export const REPORT_NAMES = [
  'Lead generation', 'Lead qualification', 'Lead conversion', 'Sales pipeline', 'Revenue',
  'Opportunity stage', 'Sales employee performance', 'Lead source performance',
  'Campaign performance', 'Follow-up performance', 'Lost opportunity', 'Sales forecast',
  'Activity', 'Proposal performance', 'Target achievement',
];
