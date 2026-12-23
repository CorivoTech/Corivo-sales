import React, { useState } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, ProgressBar } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { uid, formatDate, formatCurrency } from '@/lib/utils';
import type { SalesTarget } from '@/types';
import { targetVsAchievement } from '@/services/analytics';

const schema = z.object({
  name: z.string().min(1, 'Name is required'), period: z.enum(['Monthly', 'Quarterly', 'Annual']),
  type: z.enum(['Revenue', 'Leads', 'Qualified Leads', 'Meetings', 'Opportunities', 'Closed Deals']),
  targetValue: z.coerce.number().min(1, 'Target must be greater than zero'),
  startDate: z.string().min(1), endDate: z.string().min(1), assignedTo: z.string().min(1),
});
type FormValues = z.infer<typeof schema>;
const d = (iso: string) => iso ? new Date(iso).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

export const Targets: React.FC = () => {
  const { db, create, update, remove, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SalesTarget | null>(null);
  const [deleting, setDeleting] = useState<SalesTarget | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const achievement = targetVsAchievement(db, user);
  const rows = db.targets;

  const openCreate = () => { setEditing(null); reset({ name: '', period: 'Monthly', type: 'Revenue', targetValue: 100000, startDate: d(new Date().toISOString()), endDate: d(new Date(Date.now() + 30 * 86400000).toISOString()), assignedTo: user?.id ?? '' }); setFormOpen(true); };
  const openEdit = (t: SalesTarget) => { setEditing(t); reset({ ...t, startDate: d(t.startDate), endDate: d(t.endDate), targetValue: t.targetValue }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const data = { ...v, startDate: new Date(v.startDate).toISOString(), endDate: new Date(v.endDate).toISOString(), targetValue: Number(v.targetValue) };
    if (editing) { update('targets', editing.id, data); audit('target.updated', 'target', editing.id, 'Target updated', user?.id); toast('Target updated'); }
    else { const t: SalesTarget = { id: uid('tgt'), organizationId: db.organizations[0].id, ...data, createdAt: nowIso() } as SalesTarget; create('targets', t); audit('target.created', 'target', t.id, 'Target created', user?.id); toast('Target created'); }
    setFormOpen(false);
  };
  const a = (id: string) => achievement.find((x) => x.id === id);
  const assigneeName = (id: string) => {
    const u = db.users.find((x) => x.id === id);
    if (u) return `${u.firstName} ${u.lastName}`;
    if (id.startsWith('team:')) return db.teams.find((x) => `team:${x.id}` === id)?.name ?? 'Team';
    return id;
  };

  const columns: Column<SalesTarget>[] = [
    { key: 'name', header: 'Target', sortValue: (t) => t.name, render: (t) => <div><p className="font-medium">{t.name}</p><p className="text-xs text-slate-400">{t.type}</p></div> },
    { key: 'assignee', header: 'Assigned to', render: (t) => <span className="text-sm">{assigneeName(t.assignedTo)}</span> },
    { key: 'period', header: 'Period', render: (t) => <Badge tone="slate">{t.period}</Badge> },
    { key: 'target', header: 'Target', sortValue: (t) => t.targetValue, render: (t) => <span>{t.type === 'Revenue' ? formatCurrency(t.targetValue) : t.targetValue}</span> },
    { key: 'actual', header: 'Actual', render: (t) => <span>{a(t.id)?.actual ?? 0}</span> },
    { key: 'progress', header: 'Progress', sortValue: (t) => a(t.id)?.completion ?? 0, render: (t) => <div className="w-32"><div className="mb-1 flex justify-between text-xs"><span>{a(t.id)?.completion ?? 0}%</span></div><ProgressBar value={a(t.id)?.completion ?? 0} tone={(a(t.id)?.completion ?? 0) >= 100 ? 'green' : 'brand'} /></div> },
    { key: 'end', header: 'End date', sortValue: (t) => t.endDate, render: (t) => <span className="text-sm text-slate-500">{formatDate(t.endDate)}</span> },
    { key: 'actions', header: '', render: (t) => <div className="flex gap-1">{can('targets:manage') && <><button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(t); }}>Edit</button><button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(t); }}><Trash2 className="h-4 w-4" /></button></>}</div>, className: 'w-28' },
  ];

  return (
    <>
      <PageHeader title="Sales Targets" description="Set and track revenue and activity goals for people and teams." actions={can('targets:manage') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> New target</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Targets" value={rows.length} />
        <StatCard label="Achieved" value={rows.filter((t) => (a(t.id)?.completion ?? 0) >= 100).length} tone="green" />
        <StatCard label="On track" value={rows.filter((t) => { const p = a(t.id)?.completion ?? 0; return p >= 50 && p < 100; }).length} tone="brand" />
        <StatCard label="At risk" value={rows.filter((t) => (a(t.id)?.completion ?? 0) < 50).length} tone="red" />
      </div>
      <DataTable data={rows} columns={columns} rowKey={(t) => t.id} searchKeys={[(t) => t.name, (t) => t.type]} searchPlaceholder="Search targets…" />
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit target' : 'New target'} footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <Field label="Name" required error={errors.name?.message}><Input {...register('name')} /></Field>
          <FormGrid>
            <Field label="Type"><Select {...register('type')} options={['Revenue', 'Leads', 'Qualified Leads', 'Meetings', 'Opportunities', 'Closed Deals'].map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Period"><Select {...register('period')} options={['Monthly', 'Quarterly', 'Annual'].map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Target value" required error={errors.targetValue?.message}><Input type="number" min={1} {...register('targetValue')} /></Field>
            <Field label="Assigned to" required error={errors.assignedTo?.message}><Select {...register('assignedTo')} options={[...db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` })), ...db.teams.map((t) => ({ value: `team:${t.id}`, label: `Team: ${t.name}` }))]} /></Field>
            <Field label="Start date" required><Input type="date" {...register('startDate')} /></Field>
            <Field label="End date" required><Input type="date" {...register('endDate')} /></Field>
          </FormGrid>
        </form>
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('targets', deleting.id)} title="Delete target" message={`Delete ${deleting?.name}?`} confirmLabel="Delete" danger />
    </>
  );
};
const nowIso = () => new Date().toISOString();
