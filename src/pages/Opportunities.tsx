import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Eye, Trash2, History } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, Tabs, EmptyInline, ProgressBar } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { OPPORTUNITY_STAGES, PRIORITIES } from '@/types';
import type { Opportunity, OpportunityStage } from '@/types';
import { uid, now, formatCurrency, formatDate, formatCompactCurrency } from '@/lib/utils';
import { scopedOpportunities } from '@/services/scope';

const schema = z.object({
  name: z.string().min(1, 'Opportunity name is required'), companyId: z.string().min(1, 'Select a company'),
  contactId: z.string().optional(), leadId: z.string().optional(), ownerId: z.string().min(1, 'Select an owner'),
  value: z.coerce.number().min(0, 'Value must be positive'), stage: z.enum(OPPORTUNITY_STAGES),
  probability: z.coerce.number().min(0).max(100), expectedCloseDate: z.string().optional(),
  sourceId: z.string().optional(), competitors: z.string().optional(), products: z.string().optional(),
  description: z.string().optional(), notes: z.string().optional(), priority: z.enum(PRIORITIES),
  lostReason: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export const Opportunities: React.FC = () => {
  const { db, create, update, remove, audit, notify } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [viewing, setViewing] = useState<Opportunity | null>(null);
  const [deleting, setDeleting] = useState<Opportunity | null>(null);
  const [stageFilter, setStageFilter] = useState('');
  const [tab, setTab] = useState('Overview');

  const rows = scopedOpportunities(db, user);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => { if (params.get('new') === '1') { openCreate(); setParams({}, { replace: true }); } }, [params]);

  const openCreate = () => {
    setEditing(null);
    reset({ name: '', companyId: db.companies[0]?.id ?? '', contactId: '', leadId: '', ownerId: user?.id ?? '', value: 0, stage: 'Discovery', probability: 10, expectedCloseDate: '', sourceId: db.leadSources[0]?.id ?? '', competitors: '', products: '', description: '', notes: '', priority: 'Medium', lostReason: '' });
    setFormOpen(true);
  };
  const openEdit = (o: Opportunity) => { setEditing(o); reset({ ...o, companyId: o.companyId, contactId: o.contactId ?? '', leadId: o.leadId ?? '', expectedCloseDate: o.expectedCloseDate ? o.expectedCloseDate.slice(0, 10) : '', competitors: o.competitors.join(', '), products: o.products.join(', '), sourceId: o.sourceId ?? '' }); setFormOpen(true); };

  const submit = (v: FormValues) => {
    const company = db.companies.find((c) => c.id === v.companyId);
    const data = {
      ...v, company: company?.name ?? '', value: Number(v.value), probability: Number(v.probability),
      expectedCloseDate: v.expectedCloseDate ? new Date(v.expectedCloseDate).toISOString() : '',
      competitors: v.competitors ? v.competitors.split(',').map((s) => s.trim()).filter(Boolean) : [],
      products: v.products ? v.products.split(',').map((s) => s.trim()).filter(Boolean) : [],
      sourceId: v.sourceId ?? '', updatedAt: now(), lastActivityAt: now(),
      actualCloseDate: v.stage === 'Closed Won' || v.stage === 'Closed Lost' ? now() : undefined,
    };
    if (editing) {
      if (editing.stage !== v.stage) recordStage(editing, v.stage);
      update('opportunities', editing.id, data); audit('opportunity.updated', 'opportunity', editing.id, `Opportunity updated to ${v.stage}`, user?.id); toast('Opportunity updated');
    } else {
      const o: Opportunity = { id: uid('opp'), organizationId: db.organizations[0].id, ...data, currency: 'USD', lostReason: v.lostReason || undefined, createdAt: now() } as Opportunity;
      create('opportunities', o); audit('opportunity.created', 'opportunity', o.id, 'Opportunity created', user?.id); toast('Opportunity created');
    }
    setFormOpen(false);
  };

  const recordStage = (o: Opportunity, to: OpportunityStage) => {
    // Stage history is persisted via statusHistory collection.
    create('statusHistory', { id: uid('sh'), organizationId: db.organizations[0].id, entity: 'opportunity', entityId: o.id, from: o.stage, to, changedBy: user?.id ?? '', note: '', createdAt: now() });
    if (user && o.ownerId !== user.id) notify(o.ownerId, 'stage_change', 'Opportunity stage changed', `${o.name} moved from ${o.stage} to ${to}.`, '/opportunities');
  };

  const changeStage = (o: Opportunity, to: OpportunityStage) => {
    if (!can('opportunities:stage')) { toast('You do not have permission to change stages', 'error'); return; }
    if (to === o.stage) return;
    recordStage(o, to);
    update('opportunities', o.id, { stage: to, probability: to === 'Closed Won' ? 100 : to === 'Closed Lost' ? 0 : o.probability, actualCloseDate: to.startsWith('Closed') ? now() : undefined, updatedAt: now(), lastActivityAt: now() });
    audit('opportunity.stage', 'opportunity', o.id, `${o.stage} → ${to}`, user?.id);
    toast(`Stage updated to ${to}`);
    setViewing(null);
  };

  const filtered = rows.filter((o) => !stageFilter || o.stage === stageFilter);
  const columns: Column<Opportunity>[] = [
    { key: 'name', header: 'Opportunity', sortValue: (o) => o.name, render: (o) => <div><p className="font-medium">{o.name}</p><p className="text-xs text-slate-400">{o.company}</p></div> },
    { key: 'stage', header: 'Stage', sortValue: (o) => OPPORTUNITY_STAGES.indexOf(o.stage), render: (o) => <Badge tone={o.stage === 'Closed Won' ? 'green' : o.stage === 'Closed Lost' ? 'red' : 'brand'}>{o.stage}</Badge> },
    { key: 'value', header: 'Value', sortValue: (o) => o.value, render: (o) => <span className="font-medium">{formatCurrency(o.value)}</span> },
    { key: 'weighted', header: 'Weighted', sortValue: (o) => o.value * o.probability / 100, render: (o) => <span className="text-sm text-slate-500">{formatCompactCurrency(o.value * o.probability / 100)}</span> },
    { key: 'owner', header: 'Owner', render: (o) => <span className="text-sm text-slate-500">{db.users.find((u) => u.id === o.ownerId)?.firstName ?? '—'}</span> },
    { key: 'close', header: 'Expected close', sortValue: (o) => o.expectedCloseDate, render: (o) => <span className="text-sm text-slate-500">{formatDate(o.expectedCloseDate)}</span> },
    { key: 'actions', header: '', render: (o) => <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-brand-600" onClick={(e) => { e.stopPropagation(); setViewing(o); setTab('Overview'); }}><Eye className="h-4 w-4" /></button>{can('opportunities:edit') && <button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(o); }}>Edit</button>}{can('opportunities:delete') && <button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(o); }}><Trash2 className="h-4 w-4" /></button>}</div>, className: 'w-32' },
  ];

  return (
    <>
      <PageHeader title="Opportunities" description="Manage deals from discovery through closure." badge={<Badge tone="brand">{rows.length} deals</Badge>} actions={can('opportunities:create') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> New opportunity</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open deals" value={rows.filter((o) => !o.stage.startsWith('Closed')).length} />
        <StatCard label="Pipeline value" value={formatCompactCurrency(rows.filter((o) => !o.stage.startsWith('Closed')).reduce((s, o) => s + o.value, 0))} tone="blue" />
        <StatCard label="Won" value={rows.filter((o) => o.stage === 'Closed Won').length} tone="green" />
        <StatCard label="Lost" value={rows.filter((o) => o.stage === 'Closed Lost').length} tone="red" />
      </div>
      <DataTable data={filtered} columns={columns} rowKey={(o) => o.id} searchKeys={[(o) => o.name, (o) => o.company, (o) => o.description]} searchPlaceholder="Search opportunities…"
        filters={<select className="input w-auto py-1.5 text-sm" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}><option value="">All stages</option>{OPPORTUNITY_STAGES.map((s) => <option key={s}>{s}</option>)}</select>}
        onRowClick={(o) => { setViewing(o); setTab('Overview'); }} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit opportunity' : 'New opportunity'} size="xl" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Opportunity name" required error={errors.name?.message}><Input {...register('name')} /></Field>
            <Field label="Company" required error={errors.companyId?.message}><Select {...register('companyId')} options={db.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="Select company" /></Field>
            <Field label="Primary contact"><Select {...register('contactId')} options={db.contacts.map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` }))} placeholder="None" /></Field>
            <Field label="Related lead"><Select {...register('leadId')} options={db.leads.map((l) => ({ value: l.id, label: `${l.firstName} ${l.lastName} · ${l.company}` }))} placeholder="None" /></Field>
            <Field label="Deal owner" required error={errors.ownerId?.message}><Select {...register('ownerId')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} /></Field>
            <Field label="Priority"><Select {...register('priority')} options={PRIORITIES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Deal value" required error={errors.value?.message}><Input type="number" min={0} {...register('value')} /></Field>
            <Field label="Stage"><Select {...register('stage')} options={OPPORTUNITY_STAGES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Probability (%)" error={errors.probability?.message}><Input type="number" min={0} max={100} {...register('probability')} /></Field>
            <Field label="Expected close date"><Input type="date" {...register('expectedCloseDate')} /></Field>
            <Field label="Source"><Select {...register('sourceId')} options={db.leadSources.map((s) => ({ value: s.id, label: s.name }))} placeholder="Select" /></Field>
            <Field label="Competitors" hint="Comma separated"><Input {...register('competitors')} /></Field>
            <Field label="Products / services" hint="Comma separated" className="md:col-span-2"><Input {...register('products')} /></Field>
            <Field label="Lost reason" className="md:col-span-2"><Input {...register('lostReason')} /></Field>
          </FormGrid>
          <Field label="Description"><Textarea {...register('description')} /></Field>
          <Field label="Notes"><Textarea {...register('notes')} /></Field>
        </form>
      </Modal>

      {viewing && <Modal open onClose={() => setViewing(null)} title={viewing.name} description={`${viewing.company} · ${viewing.stage}`} size="xl" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button>{can('opportunities:edit') && <button className="btn-primary" onClick={() => { openEdit(viewing); setViewing(null); }}>Edit</button>}</>}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Badge tone="brand">{viewing.stage}</Badge><span className="text-lg font-bold">{formatCurrency(viewing.value)}</span>
          <span className="text-sm text-slate-500">Weighted: {formatCompactCurrency(viewing.value * viewing.probability / 100)}</span>
        </div>
        <div className="mb-4"><div className="mb-1 flex justify-between text-xs"><span>Probability</span><span>{viewing.probability}%</span></div><ProgressBar value={viewing.probability} /></div>
        <Tabs tabs={['Overview', 'Stage history', 'Activities', 'Proposals', 'Notes']} active={tab} onChange={setTab} />
        <div className="pt-5">
          {tab === 'Overview' && <>
            <div className="grid gap-4 md:grid-cols-2">{[['Company', viewing.company], ['Owner', db.users.find((u) => u.id === viewing.ownerId)?.firstName ?? '—'], ['Contact', db.contacts.find((c) => c.id === viewing.contactId)?.firstName ?? '—'], ['Expected close', formatDate(viewing.expectedCloseDate)], ['Actual close', formatDate(viewing.actualCloseDate)], ['Priority', viewing.priority], ['Competitors', viewing.competitors.join(', ')], ['Products', viewing.products.join(', ')], ['Lost reason', viewing.lostReason], ['Last activity', formatDate(viewing.lastActivityAt)]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="text-sm font-medium">{v || '—'}</p></div>)}</div>
            <div className="mt-5 rounded-xl border border-slate-200 p-4"><p className="mb-3 flex items-center gap-2 text-sm font-semibold"><History className="h-4 w-4" /> Update stage</p><div className="flex flex-wrap gap-2">{OPPORTUNITY_STAGES.map((s) => <button key={s} disabled={s === viewing.stage || !can('opportunities:stage')} onClick={() => changeStage(viewing, s)} className={`rounded-lg border px-2.5 py-1.5 text-xs ${s === viewing.stage ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-200 hover:bg-slate-50'}`}>{s}</button>)}</div></div>
          </>}
          {tab === 'Stage history' && <HistoryList id={viewing.id} db={db} />}
          {tab === 'Activities' && <Related empty="No activities linked." items={db.activities.filter((a) => a.opportunityId === viewing.id).map((a) => `${a.title} · ${a.type} · ${formatDate(a.dueDate)}`)} />}
          {tab === 'Proposals' && <Related empty="No proposals linked." items={db.proposals.filter((p) => p.opportunityId === viewing.id).map((p) => `${p.title} · ${p.status}`)} />}
          {tab === 'Notes' && <Related empty="No notes." items={db.notes.filter((n) => n.entity === 'opportunity' && n.entityId === viewing.id).map((n) => n.content)} />}
        </div>
      </Modal>}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('opportunities', deleting.id)} title="Delete opportunity" message={`Delete ${deleting?.name}?`} confirmLabel="Delete" danger />
    </>
  );
};

const HistoryList: React.FC<{ id: string; db: ReturnType<typeof useData>['db'] }> = ({ id, db }) => {
  const rows = db.statusHistory.filter((h) => h.entity === 'opportunity' && h.entityId === id);
  return rows.length ? <div className="space-y-2">{rows.map((h) => <div key={h.id} className="flex items-center gap-3 rounded-lg border border-slate-100 p-3 text-sm"><Badge tone="slate">{h.from}</Badge><span>→</span><Badge tone="brand">{h.to}</Badge><span className="ml-auto text-xs text-slate-400">{db.users.find((u) => u.id === h.changedBy)?.firstName} · {formatDate(h.createdAt, true)}</span></div>)}</div> : <EmptyInline>No stage changes recorded yet.</EmptyInline>;
};
const Related: React.FC<{ items: string[]; empty: string }> = ({ items, empty }) => items.length ? <div className="space-y-2">{items.map((r, i) => <div key={i} className="rounded-lg border border-slate-100 p-3 text-sm">{r}</div>)}</div> : <EmptyInline>{empty}</EmptyInline>;
