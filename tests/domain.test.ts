import { describe, it, expect } from 'vitest';
import { buildDemoDatabase } from '@/data/seed';
import { can, permissionsFor, ROLE_LABELS } from '@/auth/permissions';
import { ROLES } from '@/types';
import {
  computeKPIs, buildReport, REPORT_NAMES, proposalTotal, leadSourcePerformance,
} from '@/services/analytics';
import { scopedLeads, scopedOpportunities } from '@/services/scope';
import { parseCSV, formatCurrency, daysBetween, percent } from '@/lib/utils';

describe('Demo seed data', () => {
  const db = buildDemoDatabase();
  it('meets minimum record volumes', () => {
    expect(db.leads.length).toBeGreaterThanOrEqual(25);
    expect(db.contacts.length).toBeGreaterThanOrEqual(15);
    expect(db.companies.length).toBeGreaterThanOrEqual(10);
    expect(db.opportunities.length).toBeGreaterThanOrEqual(12);
    expect(db.activities.length).toBeGreaterThanOrEqual(30);
    expect(db.meetings.length).toBeGreaterThanOrEqual(10);
    expect(db.proposals.length).toBeGreaterThanOrEqual(8);
    expect(db.campaigns.length).toBeGreaterThanOrEqual(5);
    expect(db.users.length).toBeGreaterThanOrEqual(5);
  });
  it('has valid relationships', () => {
    const sourceIds = new Set(db.leadSources.map((s) => s.id));
    const companyIds = new Set(db.companies.map((c) => c.id));
    const userIds = new Set(db.users.map((u) => u.id));
    expect(db.leads.every((l) => sourceIds.has(l.sourceId))).toBe(true);
    expect(db.leads.filter((l) => l.assignedTo).every((l) => userIds.has(l.assignedTo!))).toBe(true);
    expect(db.opportunities.every((o) => companyIds.has(o.companyId))).toBe(true);
    expect(db.contacts.every((c) => companyIds.has(c.companyId!))).toBe(true);
  });
  it('labels data as demo', () => {
    expect(db.organizations[0].name).toContain('Demo');
    expect(db.leads.every((l) => l.description.toLowerCase().includes('demo'))).toBe(true);
  });
});

describe('Role-based permissions', () => {
  it('defines permissions for every role', () => {
    expect(Object.keys(ROLE_LABELS)).toEqual([...ROLES]);
    ROLES.forEach((r) => expect(permissionsFor(r).length).toBeGreaterThan(0));
  });
  it('grants founder full access', () => {
    expect(can('founder', 'audit:view')).toBe(true);
    expect(can('founder', 'org:manage')).toBe(true);
    expect(can('founder', 'proposals:approve')).toBe(true);
  });
  it('restricts sales executives', () => {
    expect(can('sales_executive', 'leads:create')).toBe(true);
    expect(can('sales_executive', 'audit:view')).toBe(false);
    expect(can('sales_executive', 'org:manage')).toBe(false);
    expect(can('sales_executive', 'proposals:approve')).toBe(false);
    expect(can('sales_executive', 'leads:delete')).toBe(false);
  });
  it('restricts account managers', () => {
    expect(can('account_manager', 'companies:edit')).toBe(true);
    expect(can('account_manager', 'users:manage')).toBe(false);
    expect(can('account_manager', 'targets:manage')).toBe(false);
  });
});

describe('Scoping', () => {
  const db = buildDemoDatabase();
  const founder = db.users.find((u) => u.role === 'founder')!;
  const exec = db.users.find((u) => u.role === 'sales_executive')!;
  it('gives founder org-wide visibility', () => {
    expect(scopedLeads(db, founder).length).toBe(db.leads.length);
    expect(scopedOpportunities(db, founder).length).toBe(db.opportunities.length);
  });
  it('limits executives to their own records', () => {
    const visible = scopedLeads(db, exec);
    expect(visible.length).toBeLessThan(db.leads.length);
    expect(visible.every((l) => l.assignedTo === exec.id || l.createdBy === exec.id)).toBe(true);
    expect(scopedOpportunities(db, exec).every((o) => o.ownerId === exec.id)).toBe(true);
  });
});

describe('Analytics calculations', () => {
  const db = buildDemoDatabase();
  const founder = db.users.find((u) => u.role === 'founder')!;
  const k = computeKPIs(db, founder);
  it('computes KPIs from stored data', () => {
    const openOpps = db.opportunities.filter((o) => !o.stage.startsWith('Closed'));
    expect(k.activeOpportunities).toBe(openOpps.length);
    expect(k.totalPipelineValue).toBe(openOpps.reduce((s, o) => s + o.value, 0));
    expect(k.totalLeads).toBe(db.leads.filter((l) => !l.archived).length);
    expect(k.weightedPipelineValue).toBeLessThanOrEqual(k.totalPipelineValue);
  });
  it('proposal total applies discounts and tax', () => {
    const p = db.proposals[0];
    const subtotal = p.items.reduce((s, i) => s + i.quantity * i.unitPrice * (1 - i.discountPct / 100), 0);
    expect(proposalTotal(p)).toBeCloseTo(subtotal * (1 + p.taxPct / 100));
  });
  it('builds all 15 reports with real rows', () => {
    REPORT_NAMES.forEach((name) => {
      const r = buildReport(name, db, founder);
      expect(Array.isArray(r.columns)).toBe(true);
      expect(Array.isArray(r.rows)).toBe(true);
    });
    expect(REPORT_NAMES).toHaveLength(15);
    expect(buildReport('Lead generation', db, founder).rows.length).toBe(db.leads.length);
  });
  it('calculates lead source performance', () => {
    const perf = leadSourcePerformance(db, founder);
    expect(perf.reduce((s, p) => s + p.leads, 0)).toBe(db.leads.length);
  });
});

describe('Utilities', () => {
  it('formats currency', () => expect(formatCurrency(1234)).toBe('$1,234'));
  it('computes percentages safely', () => { expect(percent(1, 4)).toBe(25); expect(percent(1, 0)).toBe(0); });
  it('parses quoted CSV', () => {
    const rows = parseCSV('Name,Email\n"Doe, Jane",jane@example.com');
    expect(rows[0].Name).toBe('Doe, Jane');
    expect(rows[0].Email).toBe('jane@example.com');
  });
  it('computes day differences', () => {
    const past = new Date(Date.now() - 3 * 86400000).toISOString();
    expect(daysBetween(past)).toBeLessThanOrEqual(-2);
  });
});
