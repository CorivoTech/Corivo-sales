import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { loadConfig, redact, looksLikePlaceholder, validUrl } from '../server/lib/config.mjs';
import { can, ROLE_PERMISSIONS, MUTATION_PERMISSIONS } from '../server/lib/permissions.mjs';
import { toDbRow, fromDbRow, toDomainDatabase } from '../server/lib/translate.mjs';
import { schemas, validate } from '../server/lib/validation.mjs';
import { createRateLimiter } from '../server/lib/http.mjs';
import { signPayload, verifySignature } from '../server/adapters/n8n.mjs';
import { ROLE_PERMISSIONS as CLIENT_MATRIX } from '@/auth/permissions';
import { ROLES } from '@/types';

const root = process.cwd();

describe('Production configuration', () => {
  it('detects configuration from environment', () => {
    const cfg = loadConfig({
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://abc.supabase.co',
      SUPABASE_ANON_KEY: 'anon-key-value',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-value',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db',
      VITE_API_BASE_URL: 'https://api.corivo.com',
    });
    expect(cfg.isProduction).toBe(true);
    expect(cfg.supabase.configured).toBe(true);
    expect(cfg.allowDemoSeed).toBe(false);
    expect(cfg.adminProvisioningEnabled).toBe(false);
  });

  it('redacts secrets and detects placeholders', () => {
    expect(redact('super-secret-key')).not.toContain('super-secret-key');
    expect(looksLikePlaceholder('your-api-key')).toBe(true);
    expect(looksLikePlaceholder('<REPLACE_ME>')).toBe(true);
    expect(looksLikePlaceholder('actual-value')).toBe(false);
    expect(validUrl('https://api.corivo.com')).toBe(true);
    expect(validUrl('javascript:alert(1)')).toBe(false);
    expect(validUrl('not-a-url')).toBe(false);
  });

  it('check-env script reports missing credentials without leaking secrets', () => {
    let output = '';
    let code = 0;
    try {
      output = execFileSync('node', [path.join(root, 'scripts', 'check-env.mjs')], {
        env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, SUPABASE_SERVICE_ROLE_KEY: 'top-secret-should-not-print' },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e: unknown) {
      const err = e as { status?: number; stdout?: string; stderr?: string };
      code = err.status ?? 1;
      output = (err.stdout ?? '') + (err.stderr ?? '');
    }
    expect(code).toBe(2);
    expect(output).toContain('SUPABASE: MISSING REQUIRED CONFIGURATION');
    expect(output).toContain('AI PROVIDER: NOT CONFIGURED');
    expect(output).not.toContain('top-secret-should-not-print');
  });
});

describe('Server-side permission parity', () => {
  it('matches the frontend role matrix exactly', () => {
    ROLES.forEach((role) => {
      expect([...ROLE_PERMISSIONS[role]].sort()).toEqual([...CLIENT_MATRIX[role]].sort());
    });
  });
  it('denies unauthorized sensitive actions', () => {
    expect(can('sales_executive', 'proposals:approve')).toBe(false);
    expect(can('sales_executive', 'users:manage')).toBe(false);
    expect(can('sales_executive', 'audit:view')).toBe(false);
    expect(can('sales_manager', 'proposals:approve')).toBe(true);
    expect(can('founder', 'audit:view')).toBe(true);
    expect(MUTATION_PERMISSIONS.leads.remove).toBe('leads:delete');
  });
});

describe('Domain <-> PostgreSQL translation', () => {
  it('converts camelCase fields to snake_case columns', () => {
    const row = toDbRow('leads', { firstName: 'Ada', estimatedValue: 5000, organizationId: 'org1', leadId: 'LD-1' });
    expect(row).toMatchObject({ first_name: 'Ada', estimated_value: 5000, organization_id: 'org1', lead_code: 'LD-1' });
    expect(fromDbRow('leads', row)).toMatchObject({ firstName: 'Ada', leadId: 'LD-1' });
  });
  it('reconstructs nested proposals and target assignments', () => {
    const domain = toDomainDatabase({
      proposals: [{ id: 'p1', title: 'Proposal' }],
      proposalItems: [{ id: 'i1', proposal_id: 'p1', name: 'License', quantity: 2, unit_price: 100, discount_pct: 10 }],
      proposalApprovals: [],
      targets: [{ id: 't1', name: 'Revenue' }],
      targetAssignments: [{ id: 'a1', target_id: 't1', user_id: 'u1' }],
      users: [{ id: 'u1', role_key: 'founder', password: 'should-be-empty' }],
    });
    expect(domain.proposals[0].items[0]).toMatchObject({ name: 'License', unitPrice: 100 });
    expect(domain.targets[0].assignedTo).toBe('u1');
    expect(domain.users[0].role).toBe('founder');
  });
});

describe('Server validation schemas', () => {
  it('validates lead input and strips unknown fields', () => {
    const clean = validate(schemas.lead, {
      firstName: 'A', lastName: 'B', email: 'a@b.com', company: 'Acme',
      sourceId: '11111111-1111-4111-8111-111111111111', role: 'founder', estimatedValue: '1200',
    });
    expect(clean.estimatedValue).toBe(1200);
    expect((clean as Record<string, unknown>).role).toBeUndefined();
  });
  it('rejects invalid emails and honeypot website leads', () => {
    expect(() => validate(schemas.lead, { firstName: 'A', lastName: 'B', email: 'nope', company: 'X', sourceId: '11111111-1111-4111-8111-111111111111' })).toThrow();
    expect(() => validate(schemas.websiteLead, {
      organizationId: '11111111-1111-4111-8111-111111111111', firstName: 'A', lastName: 'B',
      email: 'a@b.com', company: 'X', website: 'http://spam.example',
    })).toThrow();
  });
  it('validates proposal line items and discounts', () => {
    expect(() => validate(schemas.proposal, {
      title: 'P', customer: 'C', issueDate: '2026-01-01T00:00:00Z', expirationDate: '2026-02-01T00:00:00Z',
      items: [{ name: 'Item', quantity: 1, unitPrice: 100, discountPct: 150 }],
    })).toThrow();
  });
});

describe('Security primitives', () => {
  it('enforces rate limits', () => {
    const check = createRateLimiter({ maxRequests: 2, windowMs: 60_000 });
    expect(check('ip-1').allowed).toBe(true);
    expect(check('ip-1').allowed).toBe(true);
    expect(check('ip-1').allowed).toBe(false);
    expect(check('ip-2').allowed).toBe(true);
  });
  it('signs and verifies n8n webhook payloads', () => {
    const payload = JSON.stringify({ event: 'new_lead' });
    const sig = signPayload(payload, 'webhook-secret');
    expect(verifySignature(payload, sig, 'webhook-secret')).toBe(true);
    expect(verifySignature(payload, sig, 'wrong-secret')).toBe(false);
    expect(verifySignature(payload + 'x', sig, 'webhook-secret')).toBe(false);
  });
});
