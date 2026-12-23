import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Trash2, Eye } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, Tabs } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { uid, now, formatCurrency, formatDate } from '@/lib/utils';
import type { Campaign } from '@/types';
import { scopedCampaignPerformance } from '@/services/campaignScope';

const schema = z.object({
  name: z.string().min(1, 'Campaign name is required'), type: z.string().min(1), description: z.string().optional(),
  channel: z.string().min(1), startDate: z.string().min(1), endDate: z.string().min(1),
  budget: z.coerce.number().min(0), targetAudience: z.string().optional(), ownerId: z.string().min(1), status: z.enum(['Planned', 'Active', 'Paused', 'Completed']),
});
type FormValues = z.infer<typeof schema>;
const d = (iso: string) => iso ? new Date(iso).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

export const Campaigns: React.FC = () => {
  const { db, create, update, remove, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [viewing, setViewing] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const [tab, setTab] = useState('Overview');
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const performance = scopedCampaignPerformance(db, user);
  useEffect(() => { if (params.get('new') === '1') { openCreate(); setParams({}, { replace: true }); } }, [params]);

  const openCreate = () => { setEditing(null); reset({ name: '', type: 'Email', description: '', channel: 'Email', startDate: d(new Date().toISOString()), endDate: d(new Date(Date.now() + 30 * 86400000).toISOString()), budget: 0, targetAudience: '', ownerId: user?.id ?? '', status: 'Planned' }); setFormOpen(true); };
  const openEdit = (c: Campaign) => { setEditing(c); reset({ ...c, startDate: d(c.startDate), endDate: d(c.endDate) }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const data = { ...v, startDate: new Date(v.startDate).toISOString(), endDate: new Date(v.endDate).toISOString(), budget: Number(v.budget), updatedAt: now() };
    if (editing) { update('campaigns', editing.id, data); audit('campaign.updated', 'campaign', editing.id, 'Campaign updated', user?.id); toast('Campaign updated'); }
    else { const c: Campaign = { id: uid('cam'), organizationId: db.organizations[0].id, ...data, createdAt: now() } as Campaign; create('campaigns', c); audit('campaign.created', 'campaign', c.id, 'Campaign created', user?.id); toast('Campaign created'); }
    setFormOpen(false);
  };
  const perf = (id: string) => performance.find((p) => p.id === id);

  const columns: Column<Campaign>[] = [
    { key: 'name', header: 'Campaign', sortValue: (c) => c.name, render: (c) => <div><p className="font-medium">{c.name}</p><p className="text-xs text-slate-400">{c.channel}</p></div> },
    { key: 'status', header: 'Status', render: (c) => <Badge tone={c.status === 'Active' ? 'green' : c.status === 'Paused' ? 'amber' : 'slate'}>{c.status}</Badge> },
    { key: 'leads', header: 'Leads', render: (c) => <span>{perf(c.id)?.leads ?? 0}</span> },
    { key: 'qualified', header: 'Qualified', render: (c) => <span>{perf(c.id)?.qualified ?? 0}</span> },
    { key: 'opps', header: 'Opportunities', render: (c) => <span>{perf(c.id)?.opportunities ?? 0}</span> },
    { key: 'revenue', header: 'Revenue', render: (c) => <span>{formatCurrency(perf(c.id)?.revenue ?? 0)}</span> },
    { key: 'budget', header: 'Budget', sortValue: (c) => c.budget, render: (c) => <span>{formatCurrency(c.budget)}</span> },
    { key: 'actions', header: '', render: (c) => <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-brand-600" onClick={(e) => { e.stopPropagation(); setViewing(c); setTab('Overview'); }}><Eye className="h-4 w-4" /></button>{can('campaigns:manage') && <><button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(c); }}>Edit</button><button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(c); }}><Trash2 className="h-4 w-4" /></button></>}</div>, className: 'w-32' },
  ];

  return (
    <>
      <PageHeader title="Campaigns" description="Plan campaigns and measure the pipeline they generate." actions={can('campaigns:manage') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> New campaign</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Campaigns" value={db.campaigns.length} />
        <StatCard label="Active" value={db.campaigns.filter((c) => c.status === 'Active').length} tone="green" />
        <StatCard label="Leads generated" value={db.campaigns.reduce((s, c) => s + (perf(c.id)?.leads ?? 0), 0)} tone="blue" />
        <StatCard label="Revenue" value={formatCurrency(db.campaigns.reduce((s, c) => s + (perf(c.id)?.revenue ?? 0), 0))} tone="violet" />
      </div>
      <DataTable data={db.campaigns} columns={columns} rowKey={(c) => c.id} searchKeys={[(c) => c.name, (c) => c.description]} searchPlaceholder="Search campaigns…" onRowClick={(c) => { setViewing(c); setTab('Overview'); }} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit campaign' : 'New campaign'} size="lg" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Name" required error={errors.name?.message}><Input {...register('name')} /></Field>
            <Field label="Owner" required error={errors.ownerId?.message}><Select {...register('ownerId')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} /></Field>
            <Field label="Type"><Select {...register('type')} options={['Email', 'Social', 'Event', 'Paid', 'Partner', 'Outbound'].map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Channel"><Input {...register('channel')} /></Field>
            <Field label="Start date" required><Input type="date" {...register('startDate')} /></Field>
            <Field label="End date" required><Input type="date" {...register('endDate')} /></Field>
            <Field label="Budget"><Input type="number" min={0} {...register('budget')} /></Field>
            <Field label="Status"><Select {...register('status')} options={['Planned', 'Active', 'Paused', 'Completed'].map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Target audience" className="md:col-span-2"><Input {...register('targetAudience')} /></Field>
          </FormGrid>
          <Field label="Description"><Textarea {...register('description')} /></Field>
        </form>
      </Modal>

      {viewing && <Modal open onClose={() => setViewing(null)} title={viewing.name} description={`${viewing.channel} · ${viewing.status}`} size="lg" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button>{can('campaigns:manage') && <button className="btn-primary" onClick={() => { openEdit(viewing); setViewing(null); }}>Edit</button>}</>}>
        <Tabs tabs={['Overview', 'Performance']} active={tab} onChange={setTab} />
        <div className="pt-5">
          {tab === 'Overview' && <div className="grid gap-4 md:grid-cols-2">{[['Type', viewing.type], ['Channel', viewing.channel], ['Start', formatDate(viewing.startDate)], ['End', formatDate(viewing.endDate)], ['Budget', formatCurrency(viewing.budget)], ['Owner', db.users.find((u) => u.id === viewing.ownerId)?.firstName ?? '—'], ['Audience', viewing.targetAudience], ['Status', viewing.status], ['Description', viewing.description]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="text-sm">{v || '—'}</p></div>)}</div>}
          {tab === 'Performance' && <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{[['Leads', perf(viewing.id)?.leads ?? 0], ['Qualified', perf(viewing.id)?.qualified ?? 0], ['Opportunities', perf(viewing.id)?.opportunities ?? 0], ['Revenue', formatCurrency(perf(viewing.id)?.revenue ?? 0)], ['Conversion', `${perf(viewing.id)?.conversionRate ?? 0}%`], ['Budget', formatCurrency(viewing.budget)]].map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-400">{k}</p><p className="text-lg font-semibold">{v}</p></div>)}</div>}
        </div>
      </Modal>}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('campaigns', deleting.id)} title="Delete campaign" message={`Delete ${deleting?.name}?`} confirmLabel="Delete" danger />
    </>
  );
};
