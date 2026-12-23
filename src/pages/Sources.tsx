import React, { useState } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { uid, formatCurrency, percent } from '@/lib/utils';
import type { LeadSource } from '@/types';
import { leadSourcePerformance } from '@/services/analytics';

const schema = z.object({ name: z.string().min(1, 'Name is required'), type: z.string().min(1), active: z.boolean() });
type FormValues = z.infer<typeof schema>;

export const Sources: React.FC = () => {
  const { db, create, update, remove, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadSource | null>(null);
  const [deleting, setDeleting] = useState<LeadSource | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const performance = leadSourcePerformance(db, user);

  const openCreate = () => { setEditing(null); reset({ name: '', type: 'Manual', active: true }); setFormOpen(true); };
  const openEdit = (s: LeadSource) => { setEditing(s); reset(s); setFormOpen(true); };
  const submit = (v: FormValues) => {
    if (editing) { update('leadSources', editing.id, v); audit('source.updated', 'lead_source', editing.id, 'Source updated', user?.id); toast('Source updated'); }
    else { const s: LeadSource = { id: uid('src'), organizationId: db.organizations[0].id, ...v }; create('leadSources', s); audit('source.created', 'lead_source', s.id, 'Source created', user?.id); toast('Source created'); }
    setFormOpen(false);
  };

  const columns: Column<LeadSource>[] = [
    { key: 'name', header: 'Source', sortValue: (s) => s.name, render: (s) => <span className="font-medium">{s.name}</span> },
    { key: 'type', header: 'Type', render: (s) => <Badge tone="slate">{s.type}</Badge> },
    { key: 'leads', header: 'Leads', sortValue: (s) => performance.find((p) => p.source === s.name)?.leads ?? 0, render: (s) => <span>{performance.find((p) => p.source === s.name)?.leads ?? 0}</span> },
    { key: 'qualified', header: 'Qualified', render: (s) => <span>{performance.find((p) => p.source === s.name)?.qualified ?? 0}</span> },
    { key: 'converted', header: 'Converted', render: (s) => <span>{performance.find((p) => p.source === s.name)?.converted ?? 0}</span> },
    { key: 'revenue', header: 'Revenue', render: (s) => <span>{formatCurrency(performance.find((p) => p.source === s.name)?.revenue ?? 0)}</span> },
    { key: 'conversion', header: 'Conversion', render: (s) => <span>{performance.find((p) => p.source === s.name)?.conversionRate ?? 0}%</span> },
    { key: 'active', header: 'Status', render: (s) => <Badge tone={s.active ? 'green' : 'slate'}>{s.active ? 'Active' : 'Inactive'}</Badge> },
    { key: 'actions', header: '', render: (s) => <div className="flex gap-1">{can('sources:manage') && <><button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(s); }}>Edit</button><button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(s); }}><Trash2 className="h-4 w-4" /></button></>}</div>, className: 'w-28' },
  ];

  return (
    <>
      <PageHeader title="Lead Sources" description="Manage acquisition channels and measure their performance." actions={can('sources:manage') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> Add source</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sources" value={db.leadSources.length} />
        <StatCard label="Active" value={db.leadSources.filter((s) => s.active).length} tone="green" />
        <StatCard label="Total leads" value={db.leads.length} tone="blue" />
        <StatCard label="Converted" value={db.leads.filter((l) => l.status === 'Converted').length} tone="violet" />
      </div>
      <DataTable data={db.leadSources} columns={columns} rowKey={(s) => s.id} searchKeys={[(s) => s.name, (s) => s.type]} searchPlaceholder="Search sources…" />
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit source' : 'Add source'} size="sm" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <Field label="Name" required error={errors.name?.message}><Input {...register('name')} /></Field>
          <Field label="Type"><Select {...register('type')} options={['Inbound', 'Outbound', 'Referral', 'Social', 'Email', 'Paid', 'Organic', 'Event', 'Partner', 'Manual'].map((s) => ({ value: s, label: s }))} /></Field>
          <Field label="Status"><label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" {...register('active')} className="rounded" /> Active source</label></Field>
        </form>
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('leadSources', deleting.id)} title="Delete source" message={`Delete ${deleting?.name}? Leads keep their historical source name.`} confirmLabel="Delete" danger />
    </>
  );
};
