import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Eye, Trash2, Building2 } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, Tabs, EmptyInline } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import type { Company } from '@/types';
import { uid, now, formatDate, formatCurrency } from '@/lib/utils';
import { scopedCompanies } from '@/services/scope';

const schema = z.object({
  name: z.string().min(1, 'Company name is required'), website: z.string().optional(),
  industry: z.string().optional(), companySize: z.string().optional(), country: z.string().optional(),
  state: z.string().optional(), city: z.string().optional(), address: z.string().optional(),
  linkedin: z.string().optional(), ownerId: z.string().min(1, 'Select an owner'),
  status: z.string().min(1), revenueRange: z.string().optional(), sourceId: z.string().optional(),
  description: z.string().optional(), notes: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export const Companies: React.FC = () => {
  const { db, create, update, remove, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [viewing, setViewing] = useState<Company | null>(null);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const [tab, setTab] = useState('Overview');

  const rows = scopedCompanies(db, user);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  useEffect(() => { if (params.get('new') === '1') { openCreate(); setParams({}, { replace: true }); } }, [params]);

  const openCreate = () => { setEditing(null); reset({ name: '', website: '', industry: '', companySize: '', country: '', state: '', city: '', address: '', linkedin: '', ownerId: user?.id ?? '', status: 'Prospect', revenueRange: '', sourceId: db.leadSources[0]?.id ?? '', description: '', notes: '' }); setFormOpen(true); };
  const openEdit = (c: Company) => { setEditing(c); reset({ ...c, sourceId: c.sourceId ?? '' }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    if (editing) { update('companies', editing.id, { ...v, updatedAt: now() }); audit('company.updated', 'company', editing.id, 'Company updated', user?.id); toast('Company updated'); }
    else { const c: Company = { id: uid('cmp'), organizationId: db.organizations[0].id, ...v, tags: [], createdAt: now(), updatedAt: now() } as Company; create('companies', c); audit('company.created', 'company', c.id, 'Company created', user?.id); toast('Company created'); }
    setFormOpen(false);
  };

  const columns: Column<Company>[] = [
    { key: 'name', header: 'Company', sortValue: (c) => c.name, render: (c) => <div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Building2 className="h-4 w-4" /></span><div><p className="font-medium">{c.name}</p><p className="text-xs text-slate-400">{c.industry}</p></div></div> },
    { key: 'size', header: 'Size', render: (c) => <span className="text-sm text-slate-500">{c.companySize || '—'}</span> },
    { key: 'location', header: 'Location', render: (c) => <span className="text-sm text-slate-500">{[c.city, c.country].filter(Boolean).join(', ') || '—'}</span> },
    { key: 'status', header: 'Status', render: (c) => <Badge tone={c.status === 'Customer' ? 'violet' : c.status === 'Active' ? 'green' : 'blue'}>{c.status}</Badge> },
    { key: 'owner', header: 'Owner', render: (c) => <span className="text-sm text-slate-500">{db.users.find((u) => u.id === c.ownerId)?.firstName ?? '—'}</span> },
    { key: 'actions', header: '', render: (c) => <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-brand-600" onClick={(e) => { e.stopPropagation(); setViewing(c); setTab('Overview'); }}><Eye className="h-4 w-4" /></button>{can('companies:edit') && <button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(c); }}>Edit</button>}{can('companies:delete') && <button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(c); }}><Trash2 className="h-4 w-4" /></button>}</div>, className: 'w-32' },
  ];

  return (
    <>
      <PageHeader title="Companies / Accounts" description="Organizations, account ownership and related activity." badge={<Badge tone="brand">{rows.length} accounts</Badge>} actions={can('companies:create') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> Add company</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total accounts" value={rows.length} />
        <StatCard label="Customers" value={rows.filter((c) => c.status === 'Customer').length} tone="violet" />
        <StatCard label="Active" value={rows.filter((c) => c.status === 'Active').length} tone="green" />
        <StatCard label="Prospects" value={rows.filter((c) => c.status === 'Prospect').length} tone="blue" />
      </div>
      <DataTable data={rows} columns={columns} rowKey={(c) => c.id} searchKeys={[(c) => c.name, (c) => c.industry, (c) => c.city]} searchPlaceholder="Search companies…" onRowClick={(c) => { setViewing(c); setTab('Overview'); }} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit company' : 'Add company'} size="xl" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Company name" required error={errors.name?.message}><Input {...register('name')} /></Field>
            <Field label="Website"><Input {...register('website')} placeholder="https://…" /></Field>
            <Field label="Industry"><Input {...register('industry')} /></Field>
            <Field label="Company size"><Select {...register('companySize')} options={['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'].map((s) => ({ value: s, label: s }))} placeholder="Select" /></Field>
            <Field label="Country"><Input {...register('country')} /></Field>
            <Field label="State / Region"><Input {...register('state')} /></Field>
            <Field label="City"><Input {...register('city')} /></Field>
            <Field label="Address"><Input {...register('address')} /></Field>
            <Field label="LinkedIn"><Input {...register('linkedin')} /></Field>
            <Field label="Owner" required error={errors.ownerId?.message}><Select {...register('ownerId')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} /></Field>
            <Field label="Account status"><Select {...register('status')} options={['Prospect', 'Active', 'Customer', 'Nurturing', 'Inactive'].map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Annual revenue range"><Input {...register('revenueRange')} /></Field>
            <Field label="Lead source"><Select {...register('sourceId')} options={db.leadSources.map((s) => ({ value: s.id, label: s.name }))} placeholder="Select" /></Field>
          </FormGrid>
          <Field label="Business description"><Textarea {...register('description')} /></Field>
          <Field label="Account notes"><Textarea {...register('notes')} /></Field>
        </form>
      </Modal>

      {viewing && <Modal open onClose={() => setViewing(null)} title={viewing.name} description={`${viewing.industry || 'Company'} · ${viewing.city || ''} ${viewing.country || ''}`} size="lg" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button>{can('companies:edit') && <button className="btn-primary" onClick={() => { openEdit(viewing); setViewing(null); }}>Edit</button>}</>}>
        <Tabs tabs={['Overview', 'Contacts', 'Leads', 'Opportunities', 'Proposals', 'Activities']} active={tab} onChange={setTab} />
        <div className="pt-5">
          {tab === 'Overview' && <div className="grid gap-4 md:grid-cols-2">{[['Website', viewing.website], ['Industry', viewing.industry], ['Size', viewing.companySize], ['Country', viewing.country], ['State', viewing.state], ['City', viewing.city], ['Address', viewing.address], ['LinkedIn', viewing.linkedin], ['Owner', db.users.find((u) => u.id === viewing.ownerId)?.firstName ?? '—'], ['Status', viewing.status], ['Revenue range', viewing.revenueRange], ['Added', formatDate(viewing.createdAt)]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="break-all text-sm font-medium">{v || '—'}</p></div>)}<div className="md:col-span-2"><p className="text-xs text-slate-400">Description</p><p className="text-sm">{viewing.description || '—'}</p></div></div>}
          {tab === 'Contacts' && <RelatedList empty="No contacts linked." items={db.contacts.filter((c) => c.companyId === viewing.id).map((c) => ({ title: `${c.firstName} ${c.lastName}`, sub: c.jobTitle }))} />}
          {tab === 'Leads' && <RelatedList empty="No leads linked." items={db.leads.filter((l) => l.companyId === viewing.id).map((l) => ({ title: `${l.firstName} ${l.lastName}`, sub: `${l.status} · ${formatCurrency(l.estimatedValue)}` }))} />}
          {tab === 'Opportunities' && <RelatedList empty="No opportunities linked." items={db.opportunities.filter((o) => o.companyId === viewing.id).map((o) => ({ title: o.name, sub: `${o.stage} · ${formatCurrency(o.value)}` }))} />}
          {tab === 'Proposals' && <RelatedList empty="No proposals linked." items={db.proposals.filter((p) => p.companyId === viewing.id).map((p) => ({ title: p.title, sub: `${p.status} · ${p.number}` }))} />}
          {tab === 'Activities' && <RelatedList empty="No activities linked." items={db.activities.filter((a) => a.companyId === viewing.id).map((a) => ({ title: a.title, sub: `${a.type} · ${formatDate(a.dueDate)}` }))} />}
        </div>
      </Modal>}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('companies', deleting.id)} title="Delete company" message={`Delete ${deleting?.name}? Related records are preserved.`} confirmLabel="Delete" danger />
    </>
  );
};

const RelatedList: React.FC<{ items: Array<{ title: string; sub: string }>; empty: string }> = ({ items, empty }) => items.length ? <div className="space-y-2">{items.map((r, i) => <div key={i} className="rounded-lg border border-slate-100 p-3"><p className="text-sm font-medium">{r.title}</p><p className="text-xs text-slate-400">{r.sub}</p></div>)}</div> : <EmptyInline>{empty}</EmptyInline>;
