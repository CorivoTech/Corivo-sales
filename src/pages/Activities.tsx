import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Check, CalendarDays, List, Trash2 } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, Avatar, StatCard, EmptyInline } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { ACTIVITY_TYPES, ACTIVITY_STATUSES, PRIORITIES } from '@/types';
import type { Activity } from '@/types';
import { uid, now, formatDate, formatTime, daysBetween } from '@/lib/utils';
import { scopedActivities } from '@/services/scope';

const schema = z.object({
  title: z.string().min(1, 'Title is required'), type: z.enum(ACTIVITY_TYPES),
  leadId: z.string().optional(), contactId: z.string().optional(), companyId: z.string().optional(), opportunityId: z.string().optional(),
  assignedTo: z.string().min(1, 'Assign an employee'), dueDate: z.string().min(1, 'Due date is required'),
  dueTime: z.string().optional(), priority: z.enum(PRIORITIES), status: z.enum(ACTIVITY_STATUSES),
  description: z.string().optional(), completionNotes: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export const Activities: React.FC = () => {
  const { db, create, update, remove, audit, notify } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [monthOffset, setMonthOffset] = useState(0);

  const rows = scopedActivities(db, user);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (params.get('new') === '1') {
      openCreate(params.get('type') as Activity['type'] || undefined);
      setParams({}, { replace: true });
    }
  }, [params]);

  const openCreate = (type?: Activity['type']) => {
    setEditing(null);
    reset({ title: '', type: type && ACTIVITY_TYPES.includes(type) ? type : 'Call', leadId: '', contactId: '', companyId: '', opportunityId: '', assignedTo: user?.id ?? '', dueDate: new Date().toISOString().slice(0, 10), dueTime: '10:00', priority: 'Medium', status: 'Pending', description: '', completionNotes: '' });
    setFormOpen(true);
  };
  const openEdit = (a: Activity) => { setEditing(a); reset({ ...a, dueDate: a.dueDate.slice(0, 10), leadId: a.leadId ?? '', contactId: a.contactId ?? '', companyId: a.companyId ?? '', opportunityId: a.opportunityId ?? '' }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const data = {
      ...v, dueDate: new Date(v.dueDate).toISOString(), assignedTo: v.assignedTo,
      leadId: v.leadId || undefined, contactId: v.contactId || undefined, companyId: v.companyId || undefined, opportunityId: v.opportunityId || undefined,
      updatedAt: now(),
    };
    if (editing) { update('activities', editing.id, data); audit('activity.updated', 'activity', editing.id, 'Activity updated', user?.id); toast('Activity updated'); }
    else { const a: Activity = { id: uid('act'), organizationId: db.organizations[0].id, ...data, createdBy: user?.id ?? '', createdAt: now() } as Activity; create('activities', a); audit('activity.created', 'activity', a.id, 'Activity created', user?.id); if (a.assignedTo !== user?.id) notify(a.assignedTo, 'follow_up', 'New activity assigned', a.title, '/activities'); toast('Activity created'); }
    setFormOpen(false);
  };
  const complete = (a: Activity) => { update('activities', a.id, { status: 'Completed', completionNotes: a.completionNotes || 'Marked complete.', updatedAt: now() }); audit('activity.completed', 'activity', a.id, 'Activity completed', user?.id); toast('Marked complete'); };
  const filtered = rows.filter((a) => (!statusFilter || a.status === statusFilter) && (!typeFilter || a.type === typeFilter));
  const nowTs = Date.now();
  const overdueCount = rows.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled' && new Date(a.dueDate).getTime() < nowTs).length;

  const columns: Column<Activity>[] = [
    { key: 'title', header: 'Activity', sortValue: (a) => a.title, render: (a) => <div><p className="font-medium">{a.title}</p><p className="text-xs text-slate-400">{db.leads.find((l) => l.id === a.leadId)?.firstName ? `${db.leads.find((l) => l.id === a.leadId)!.firstName} ${db.leads.find((l) => l.id === a.leadId)!.lastName}` : 'Unlinked'}</p></div> },
    { key: 'type', header: 'Type', render: (a) => <Badge tone="slate">{a.type}</Badge> },
    { key: 'due', header: 'Due', sortValue: (a) => a.dueDate, render: (a) => <span className={`text-sm ${a.status !== 'Completed' && new Date(a.dueDate).getTime() < nowTs ? 'font-medium text-red-600' : 'text-slate-600'}`}>{formatDate(a.dueDate)}<span className="block text-xs text-slate-400">{a.dueTime}</span></span> },
    { key: 'priority', header: 'Priority', render: (a) => <Badge tone={a.priority === 'Urgent' ? 'red' : a.priority === 'High' ? 'amber' : 'slate'}>{a.priority}</Badge> },
    { key: 'owner', header: 'Owner', render: (a) => { const u = db.users.find((x) => x.id === a.assignedTo); return <span className="flex items-center gap-1.5 text-sm text-slate-500">{u && <Avatar first={u.firstName} last={u.lastName} color={u.avatarColor} size="sm" />}{u?.firstName ?? '—'}</span>; } },
    { key: 'status', header: 'Status', sortValue: (a) => a.status, render: (a) => <Badge tone={a.status === 'Completed' ? 'green' : a.status === 'Overdue' ? 'red' : 'amber'}>{a.status}</Badge> },
    { key: 'actions', header: '', render: (a) => <div className="flex gap-1">{a.status !== 'Completed' && <button className="btn-ghost px-2 py-1 text-emerald-600" onClick={(e) => { e.stopPropagation(); complete(a); }} title="Mark complete"><Check className="h-4 w-4" /></button>}{can('activities:edit') && <button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(a); }}>Edit</button>}{can('activities:delete') && <button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(a); }}><Trash2 className="h-4 w-4" /></button>}</div>, className: 'w-36' },
  ];

  return (
    <>
      <PageHeader title="Activities & Follow-ups" description="Calls, tasks, demos and every follow-up in one place." badge={<Badge tone="brand">{rows.length} activities</Badge>}
        actions={<><div className="flex rounded-lg border border-slate-200 p-0.5"><button className={`rounded-md px-2.5 py-1.5 text-sm ${view === 'list' ? 'bg-brand-50 text-brand-700' : 'text-slate-500'}`} onClick={() => setView('list')}><List className="h-4 w-4" /></button><button className={`rounded-md px-2.5 py-1.5 text-sm ${view === 'calendar' ? 'bg-brand-50 text-brand-700' : 'text-slate-500'}`} onClick={() => setView('calendar')}><CalendarDays className="h-4 w-4" /></button></div>{can('activities:create') && <button className="btn-primary" onClick={() => openCreate()}><Plus className="h-4 w-4" /> New activity</button>}</>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total" value={rows.length} />
        <StatCard label="Pending" value={rows.filter((a) => a.status === 'Pending').length} tone="amber" />
        <StatCard label="Completed" value={rows.filter((a) => a.status === 'Completed').length} tone="green" />
        <StatCard label="Overdue" value={overdueCount} tone="red" />
      </div>

      {view === 'list' ? (
        <DataTable data={filtered} columns={columns} rowKey={(a) => a.id} searchKeys={[(a) => a.title, (a) => a.description]} searchPlaceholder="Search activities…"
          filters={<><select className="input w-auto py-1.5 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All statuses</option>{ACTIVITY_STATUSES.map((s) => <option key={s}>{s}</option>)}</select><select className="input w-auto py-1.5 text-sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option value="">All types</option>{ACTIVITY_TYPES.map((s) => <option key={s}>{s}</option>)}</select></>} />
      ) : (
        <CalendarView activities={filtered} monthOffset={monthOffset} onShift={setMonthOffset} onSelect={(a) => openEdit(a)} />
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit activity' : 'New activity'} size="xl" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Title" required error={errors.title?.message} className="md:col-span-2"><Input {...register('title')} /></Field>
            <Field label="Type"><Select {...register('type')} options={ACTIVITY_TYPES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Assigned to" required error={errors.assignedTo?.message}><Select {...register('assignedTo')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} /></Field>
            <Field label="Lead"><Select {...register('leadId')} options={db.leads.map((l) => ({ value: l.id, label: `${l.firstName} ${l.lastName}` }))} placeholder="None" /></Field>
            <Field label="Contact"><Select {...register('contactId')} options={db.contacts.map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` }))} placeholder="None" /></Field>
            <Field label="Company"><Select {...register('companyId')} options={db.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="None" /></Field>
            <Field label="Opportunity"><Select {...register('opportunityId')} options={db.opportunities.map((o) => ({ value: o.id, label: o.name }))} placeholder="None" /></Field>
            <Field label="Due date" required error={errors.dueDate?.message}><Input type="date" {...register('dueDate')} /></Field>
            <Field label="Due time"><Input type="time" {...register('dueTime')} /></Field>
            <Field label="Priority"><Select {...register('priority')} options={PRIORITIES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Status"><Select {...register('status')} options={ACTIVITY_STATUSES.map((s) => ({ value: s, label: s }))} /></Field>
          </FormGrid>
          <Field label="Description"><Textarea {...register('description')} /></Field>
          <Field label="Completion notes"><Textarea {...register('completionNotes')} /></Field>
        </form>
      </Modal>
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('activities', deleting.id)} title="Delete activity" message={`Delete ${deleting?.title}?`} confirmLabel="Delete" danger />
    </>
  );
};

const CalendarView: React.FC<{ activities: Activity[]; monthOffset: number; onShift: (n: number) => void; onSelect: (a: Activity) => void }> = ({ activities, monthOffset, onShift, onSelect }) => {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + monthOffset);
  const year = base.getFullYear(), month = base.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const byDay = (d: number) => activities.filter((a) => { const x = new Date(a.dueDate); return x.getFullYear() === year && x.getMonth() === month && x.getDate() === d; });
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><button className="btn-secondary px-2 py-1" onClick={() => onShift(monthOffset - 1)}>‹</button><p className="text-sm font-semibold">{base.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</p><button className="btn-secondary px-2 py-1" onClick={() => onShift(monthOffset + 1)}>›</button></div>
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => { const items = d ? byDay(d) : []; return (
          <div key={i} className={`min-h-[100px] border-b border-r border-slate-100 p-1.5 ${d ? '' : 'bg-slate-50'}`}>
            {d && <p className="mb-1 text-xs font-medium text-slate-500">{d}</p>}
            {items.slice(0, 3).map((a) => <button key={a.id} onClick={() => onSelect(a)} className={`mb-1 block w-full truncate rounded px-1.5 py-1 text-left text-[10px] ${a.status === 'Completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>{a.title}</button>)}
            {items.length > 3 && <p className="text-[10px] text-slate-400">+{items.length - 3} more</p>}
          </div>
        ); })}
      </div>
      {!activities.length && <EmptyInline>No activities in this view.</EmptyInline>}
    </div>
  );
};
