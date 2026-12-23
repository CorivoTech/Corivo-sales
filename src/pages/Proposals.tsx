import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useFieldArray } from 'react-hook-form';
import { Plus, Eye, FileDown, Trash2, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid, SectionTitle } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, Tabs } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { PROPOSAL_STATUSES } from '@/types';
import type { Proposal, ProposalStatus } from '@/types';
import { uid, now, formatCurrency, formatDate } from '@/lib/utils';
import { scopedProposals as scoped } from '@/services/scope';
import { proposalTotal } from '@/services/analytics';

const schema = z.object({
  title: z.string().min(1, 'Title is required'), customer: z.string().min(1, 'Customer is required'),
  companyId: z.string().optional(), opportunityId: z.string().optional(),
  issueDate: z.string().min(1), expirationDate: z.string().min(1),
  currency: z.string().min(1), paymentTerms: z.string().optional(),
  taxPct: z.coerce.number().min(0).max(100),
  scope: z.string().optional(), deliveryTimeline: z.string().optional(), terms: z.string().optional(),
  items: z.array(z.object({ name: z.string().min(1, 'Item name required'), description: z.string().optional(), quantity: z.coerce.number().min(1), unitPrice: z.coerce.number().min(0), discountPct: z.coerce.number().min(0).max(100) })).min(1, 'Add at least one line item'),
});
type FormValues = z.infer<typeof schema>;
const localDate = (iso: string) => iso ? new Date(iso).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

export const Proposals: React.FC = () => {
  const { db, create, update, remove, audit, notify } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Proposal | null>(null);
  const [viewing, setViewing] = useState<Proposal | null>(null);
  const [deleting, setDeleting] = useState<Proposal | null>(null);
  const [tab, setTab] = useState('Overview');
  const [statusFilter, setStatusFilter] = useState('');

  const rows = scoped(db, user);
  const { register, handleSubmit, reset, control, watch, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const { fields, append, remove: removeItem } = useFieldArray({ control, name: 'items' });
  const items = watch('items') ?? [];
  const taxPct = watch('taxPct') || 0;
  const subtotal = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unitPrice) * (1 - Number(i.discountPct) / 100), 0);
  const tax = subtotal * taxPct / 100;
  useEffect(() => { if (params.get('new') === '1') { openCreate(); setParams({}, { replace: true }); } }, [params]);

  const openCreate = () => {
    setEditing(null);
    reset({ title: '', customer: '', companyId: '', opportunityId: '', issueDate: localDate(new Date().toISOString()), expirationDate: localDate(new Date(Date.now() + 30 * 86400000).toISOString()), currency: 'USD', paymentTerms: 'Net 30', taxPct: 8, scope: '', deliveryTimeline: '', terms: 'Standard demo terms. Not legal advice.', items: [{ name: '', description: '', quantity: 1, unitPrice: 0, discountPct: 0 }] });
    setFormOpen(true);
  };
  const openEdit = (p: Proposal) => { setEditing(p); reset({ ...p, issueDate: localDate(p.issueDate), expirationDate: localDate(p.expirationDate), items: p.items, taxPct: p.taxPct }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const hasDiscount = v.items.some((i) => Number(i.discountPct) > 0);
    if (hasDiscount && !can('proposals:discount') && v.items.some((i, idx) => Number(i.discountPct) !== (editing?.items[idx]?.discountPct ?? 0))) {
      toast('A discount requires approval permission', 'error'); return;
    }
    const company = db.companies.find((c) => c.id === v.companyId);
    const data = {
      ...v, customer: v.customer || company?.name || '', companyId: v.companyId || undefined, opportunityId: v.opportunityId || undefined,
      issueDate: new Date(v.issueDate).toISOString(), expirationDate: new Date(v.expirationDate).toISOString(),
      taxPct: Number(v.taxPct), items: v.items.map((i) => ({ id: uid('pi'), name: i.name, description: i.description ?? '', quantity: Number(i.quantity), unitPrice: Number(i.unitPrice), discountPct: Number(i.discountPct) })),
      updatedAt: now(),
    };
    if (editing) { update('proposals', editing.id, data); audit('proposal.updated', 'proposal', editing.id, 'Proposal updated', user?.id); toast('Proposal updated'); }
    else {
      const p: Proposal = { id: uid('prp'), organizationId: db.organizations[0].id, number: `PRO-${new Date().getFullYear()}-${String(100 + db.proposals.length)}`, ...data, preparedBy: user?.id ?? '', status: 'Draft', approvals: [], createdAt: now() } as Proposal;
      create('proposals', p); audit('proposal.created', 'proposal', p.id, 'Proposal created', user?.id); toast('Proposal created');
    }
    setFormOpen(false);
  };

  const setStatus = (p: Proposal, status: ProposalStatus) => {
    if ((status === 'Approved' || status === 'Under Review') && !can('proposals:approve')) { toast('You do not have approval permission', 'error'); return; }
    update('proposals', p.id, { status, updatedAt: now() });
    audit('proposal.status', 'proposal', p.id, `Status → ${status}`, user?.id);
    create('statusHistory', { id: uid('sh'), organizationId: db.organizations[0].id, entity: 'proposal', entityId: p.id, from: p.status, to: status, changedBy: user?.id ?? '', note: '', createdAt: now() });
    notify(p.preparedBy, 'proposal_status', 'Proposal status changed', `${p.title} is now ${status}.`, '/proposals');
    toast(`Status set to ${status}`);
    setViewing(null);
  };
  const approve = (p: Proposal) => {
    if (!can('proposals:approve')) { toast('You do not have approval permission', 'error'); return; }
    update('proposals', p.id, { status: 'Approved', approvals: [...p.approvals, { id: uid('apr'), approverId: user?.id ?? '', decision: 'Approved', note: 'Approved by authorized reviewer.', createdAt: now() }], updatedAt: now() });
    audit('proposal.approved', 'proposal', p.id, 'Proposal approved', user?.id);
    notify(p.preparedBy, 'proposal_approval', 'Proposal approved', `${p.title} was approved.`, '/proposals');
    toast('Proposal approved');
  };

  const filtered = rows.filter((p) => !statusFilter || p.status === statusFilter);
  const columns: Column<Proposal>[] = [
    { key: 'number', header: 'Number', sortValue: (p) => p.number, render: (p) => <span className="font-mono text-xs text-slate-500">{p.number}</span> },
    { key: 'title', header: 'Proposal', sortValue: (p) => p.title, render: (p) => <div><p className="font-medium">{p.title}</p><p className="text-xs text-slate-400">{p.customer}</p></div> },
    { key: 'value', header: 'Total', sortValue: (p) => proposalTotal(p), render: (p) => <span className="font-medium">{formatCurrency(proposalTotal(p), p.currency)}</span> },
    { key: 'status', header: 'Status', sortValue: (p) => p.status, render: (p) => <Badge tone={p.status === 'Accepted' || p.status === 'Approved' ? 'green' : p.status === 'Rejected' || p.status === 'Expired' ? 'red' : 'brand'}>{p.status}</Badge> },
    { key: 'expiry', header: 'Expires', sortValue: (p) => p.expirationDate, render: (p) => <span className="text-sm text-slate-500">{formatDate(p.expirationDate)}</span> },
    { key: 'actions', header: '', render: (p) => <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-brand-600" onClick={(e) => { e.stopPropagation(); setViewing(p); }}><Eye className="h-4 w-4" /></button><button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); printProposal(p, db); }}><FileDown className="h-4 w-4" /></button>{can('proposals:edit') && <button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(p); }}>Edit</button>}{can('proposals:edit') && <button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(p); }}><Trash2 className="h-4 w-4" /></button>}</div>, className: 'w-40' },
  ];

  return (
    <>
      <PageHeader title="Proposals & Quotations" description="Build, review, approve and track proposals." badge={<Badge tone="brand">{rows.length} proposals</Badge>} actions={can('proposals:create') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> New proposal</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total proposals" value={rows.length} />
        <StatCard label="Accepted" value={rows.filter((p) => p.status === 'Accepted').length} tone="green" />
        <StatCard label="Awaiting approval" value={rows.filter((p) => p.status === 'Under Review').length} tone="amber" />
        <StatCard label="Total value" value={formatCurrency(rows.reduce((s, p) => s + proposalTotal(p), 0))} tone="blue" />
      </div>
      <DataTable data={filtered} columns={columns} rowKey={(p) => p.id} searchKeys={[(p) => p.title, (p) => p.number, (p) => p.customer]} searchPlaceholder="Search proposals…"
        filters={<select className="input w-auto py-1.5 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All statuses</option>{PROPOSAL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
        onRowClick={(p) => { setViewing(p); setTab('Overview'); }} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit proposal' : 'New proposal'} size="xl" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Title" required error={errors.title?.message}><Input {...register('title')} /></Field>
            <Field label="Customer" required error={errors.customer?.message}><Input {...register('customer')} /></Field>
            <Field label="Company"><Select {...register('companyId')} options={db.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="None" /></Field>
            <Field label="Opportunity"><Select {...register('opportunityId')} options={db.opportunities.map((o) => ({ value: o.id, label: o.name }))} placeholder="None" /></Field>
            <Field label="Issue date" required><Input type="date" {...register('issueDate')} /></Field>
            <Field label="Expiration date" required><Input type="date" {...register('expirationDate')} /></Field>
            <Field label="Currency"><Input {...register('currency')} /></Field>
            <Field label="Tax (%)" error={errors.taxPct?.message}><Input type="number" min={0} {...register('taxPct')} /></Field>
            <Field label="Payment terms"><Input {...register('paymentTerms')} /></Field>
          </FormGrid>
          <SectionTitle>Line items</SectionTitle>
          <div className="space-y-2">{fields.map((f, i) => <div key={f.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            <Input placeholder="Item name" {...register(`items.${i}.name`)} />
            <Input type="number" min={1} placeholder="Qty" {...register(`items.${i}.quantity`)} />
            <Input type="number" min={0} placeholder="Unit price" {...register(`items.${i}.unitPrice`)} />
            <Input type="number" min={0} max={100} placeholder="Discount %" {...register(`items.${i}.discountPct`)} />
            <button type="button" className="btn-ghost text-red-500" onClick={() => removeItem(i)}>Remove</button>
            {errors.items?.[i]?.name && <p className="col-span-full text-xs text-red-600">{errors.items[i]?.name?.message}</p>}
          </div>)}</div>
          <button type="button" className="btn-secondary" onClick={() => append({ name: '', description: '', quantity: 1, unitPrice: 0, discountPct: 0 })}><Plus className="h-4 w-4" /> Add line item</button>
          <div className="ml-auto w-full max-w-xs space-y-1 rounded-lg bg-slate-50 p-3 text-sm md:ml-auto"><div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div><div className="flex justify-between"><span>Tax ({taxPct}%)</span><span>{formatCurrency(tax)}</span></div><div className="flex justify-between border-t border-slate-200 pt-1 font-semibold"><span>Total</span><span>{formatCurrency(subtotal + tax)}</span></div></div>
          {errors.items?.root && <p className="text-xs text-red-600">{errors.items.root.message}</p>}
          <Field label="Scope"><Textarea {...register('scope')} /></Field>
          <Field label="Delivery timeline"><Input {...register('deliveryTimeline')} /></Field>
          <Field label="Terms and conditions"><Textarea {...register('terms')} /></Field>
          {items.some((i) => Number(i.discountPct) > 0) && !can('proposals:discount') && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">Discounts require approval permission. Your changes may not be saved.</p>}
        </form>
      </Modal>

      {viewing && <Modal open onClose={() => setViewing(null)} title={viewing.title} description={`${viewing.number} · ${viewing.customer}`} size="xl" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button><button className="btn-secondary" onClick={() => printProposal(viewing, db)}><FileDown className="h-4 w-4" /> PDF / Print</button>{can('proposals:approve') && viewing.status !== 'Approved' && <button className="btn-primary" onClick={() => approve(viewing)}><ShieldCheck className="h-4 w-4" /> Approve</button>}</>}>
        <div className="mb-4 flex flex-wrap items-center gap-2"><Badge tone="brand">{viewing.status}</Badge><span className="text-lg font-bold">{formatCurrency(proposalTotal(viewing), viewing.currency)}</span><span className="text-xs text-slate-400">Issued {formatDate(viewing.issueDate)} · Expires {formatDate(viewing.expirationDate)}</span></div>
        <Tabs tabs={['Overview', 'Line items', 'Approvals', 'Status']} active={tab} onChange={setTab} />
        <div className="pt-5">
          {tab === 'Overview' && <div className="grid gap-4 md:grid-cols-2">{[['Customer', viewing.customer], ['Prepared by', db.users.find((u) => u.id === viewing.preparedBy)?.firstName ?? '—'], ['Opportunity', db.opportunities.find((o) => o.id === viewing.opportunityId)?.name ?? '—'], ['Payment terms', viewing.paymentTerms], ['Scope', viewing.scope], ['Delivery', viewing.deliveryTimeline], ['Terms', viewing.terms]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="text-sm text-slate-700">{v || '—'}</p></div>)}</div>}
          {tab === 'Line items' && <table className="table"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Discount</th><th>Total</th></tr></thead><tbody>{viewing.items.map((i) => <tr key={i.id}><td>{i.name}</td><td>{i.quantity}</td><td>{formatCurrency(i.unitPrice)}</td><td>{i.discountPct}%</td><td>{formatCurrency(i.quantity * i.unitPrice * (1 - i.discountPct / 100))}</td></tr>)}</tbody></table>}
          {tab === 'Approvals' && (viewing.approvals.length ? viewing.approvals.map((a) => <div key={a.id} className="mb-2 flex items-center gap-2 rounded-lg border border-slate-100 p-3 text-sm"><CheckCircle2 className="h-4 w-4 text-emerald-600" /><span>{db.users.find((u) => u.id === a.approverId)?.firstName} approved · {a.note}</span><span className="ml-auto text-xs text-slate-400">{formatDate(a.createdAt)}</span></div>) : <p className="py-6 text-center text-sm text-slate-400">No approvals recorded.</p>)}
          {tab === 'Status' && <div className="flex flex-wrap gap-2">{PROPOSAL_STATUSES.map((s) => <button key={s} disabled={s === viewing.status} onClick={() => setStatus(viewing, s)} className={`rounded-lg border px-2.5 py-1.5 text-xs ${s === viewing.status ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-200 hover:bg-slate-50'}`}>{s}</button>)}<p className="w-full text-xs text-slate-400">Approval and review statuses require approval permission.</p></div>}
        </div>
      </Modal>}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('proposals', deleting.id)} title="Delete proposal" message={`Delete ${deleting?.title}?`} confirmLabel="Delete" danger />
    </>
  );
};

function printProposal(p: Proposal, db: ReturnType<typeof useData>['db']) {
  const win = window.open('', '_blank');
  if (!win) return;
  const rows = p.items.map((i) => `<tr><td>${i.name}</td><td>${i.quantity}</td><td>${formatCurrency(i.unitPrice, p.currency)}</td><td>${i.discountPct}%</td><td>${formatCurrency(i.quantity * i.unitPrice * (1 - i.discountPct / 100), p.currency)}</td></tr>`).join('');
  win.document.write(`<html><head><title>${p.number}</title><style>body{font-family:Inter,Arial,sans-serif;padding:40px;color:#111}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f3f4f6}.muted{color:#666;font-size:12px}</style></head><body><h1>${p.title}</h1><p class="muted">${p.number} · ${p.customer} · Issued ${formatDate(p.issueDate)} · Expires ${formatDate(p.expirationDate)} · Status ${p.status}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Discount</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p><strong>Total: ${formatCurrency(proposalTotal(p), p.currency)}</strong></p><p>${p.scope || ''}</p><p class="muted">${p.terms || ''}</p><p class="muted">Generated from Corivo Sales. Demo document — not a legally binding contract.</p></body></html>`);
  win.document.close();
  win.focus();
  win.print();
}
