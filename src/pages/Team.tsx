import React, { useState } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, UserCheck, UserX } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { Modal } from '@/components/ui/Modal';
import { Field, Input, Select, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, Avatar, StatCard, Tabs, ProgressBar, EmptyInline } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { ROLES } from '@/types';
import { ROLE_LABELS } from '@/auth/permissions';
import type { User, Role } from '@/types';
import { uid, formatDate, formatCompactCurrency } from '@/lib/utils';
import { employeePerformance } from '@/services/analytics';

const schema = z.object({
  firstName: z.string().min(1), lastName: z.string().min(1), email: z.string().email(),
  role: z.enum(ROLES), department: z.string().min(1), jobTitle: z.string().min(1),
  teamId: z.string().optional(), managerId: z.string().optional(), active: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

export const Team: React.FC = () => {
  const { db, create, update, audit, notify } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [viewing, setViewing] = useState<User | null>(null);
  const [tab, setTab] = useState('Overview');
  const [assignUser, setAssignUser] = useState<User | null>(null);
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const performance = employeePerformance(db, user);

  const openCreate = () => { setEditing(null); reset({ firstName: '', lastName: '', email: '', role: 'sales_executive', department: 'Sales', jobTitle: '', teamId: '', managerId: '', active: true }); setFormOpen(true); };
  const openEdit = (u: User) => { setEditing(u); reset({ ...u, teamId: u.teamId ?? '', managerId: u.managerId ?? '' }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const data = { ...v, teamId: v.teamId || undefined, managerId: v.managerId || undefined, password: 'demo1234' };
    if (editing) { update('users', editing.id, data); audit('user.updated', 'user', editing.id, 'User updated', user?.id); toast('Team member updated'); }
    else {
      const u: User = { id: uid('usr'), organizationId: db.organizations[0].id, ...data, avatarColor: ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'][db.users.length % 5], joinedAt: new Date().toISOString(), timezone: 'UTC' } as User;
      create('users', u); audit('user.created', 'user', u.id, 'User created', user?.id); toast('Team member added');
    }
    setFormOpen(false);
  };
  const toggleActive = (u: User) => { update('users', u.id, { active: !u.active }); audit('user.status', 'user', u.id, u.active ? 'Deactivated' : 'Activated', user?.id); toast(u.active ? 'Account deactivated' : 'Account activated'); };
  const perf = (id: string) => performance.find((p) => p.id === id);

  const doAssign = () => {
    if (!assignUser || !selectedLeads.size) return;
    selectedLeads.forEach((id) => update('leads', id, { assignedTo: assignUser.id, updatedAt: new Date().toISOString() }));
    audit('lead.bulk_assigned', 'lead', 'bulk', `${selectedLeads.size} leads assigned to ${assignUser.firstName}`, user?.id);
    notify(assignUser.id, 'lead_assignment', 'Leads assigned', `${selectedLeads.size} leads assigned to you.`, '/leads');
    toast(`${selectedLeads.size} leads assigned to ${assignUser.firstName}`);
    setAssignUser(null); setSelectedLeads(new Set());
  };

  return (
    <>
      <PageHeader title="Sales Team" description="Directory, workloads and performance of your sales organization." badge={<Badge tone="brand">{db.users.filter((u) => u.active).length} active</Badge>} actions={can('users:manage') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> Add member</button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Team members" value={db.users.length} />
        <StatCard label="Active" value={db.users.filter((u) => u.active).length} tone="green" />
        <StatCard label="Teams" value={db.teams.length} tone="violet" />
        <StatCard label="Closed-won revenue" value={formatCompactCurrency(performance.reduce((s, p) => s + p.revenue, 0))} tone="blue" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.users.map((u) => {
          const p = perf(u.id);
          const leads = db.leads.filter((l) => l.assignedTo === u.id && !l.archived);
          return (
            <div key={u.id} className="card p-5">
              <div className="flex items-start gap-3">
                <Avatar first={u.firstName} last={u.lastName} color={u.avatarColor} size="lg" />
                <div className="min-w-0 flex-1"><button onClick={() => { setViewing(u); setTab('Overview'); }} className="text-left"><p className="truncate font-semibold text-slate-900">{u.firstName} {u.lastName}</p></button><p className="truncate text-xs text-slate-500">{u.jobTitle}</p><p className="mt-1"><Badge tone={u.active ? 'green' : 'slate'}>{u.active ? 'Active' : 'Inactive'}</Badge></p></div>
              </div>
              <p className="mt-3 text-xs text-slate-400">{u.email}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[u.role]}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                {[['Leads', leads.length], ['Deals', p?.opportunities ?? 0], ['Won', p?.won ?? 0]].map(([k, v]) => <div key={k}><p className="text-lg font-bold text-slate-800">{v}</p><p className="text-[10px] uppercase text-slate-400">{k}</p></div>)}
              </div>
              <div className="mt-3"><div className="mb-1 flex justify-between text-xs"><span>Revenue</span><span className="font-medium">{formatCompactCurrency(p?.revenue ?? 0)}</span></div><ProgressBar value={Math.min(100, (p?.revenue ?? 0) / 1000)} /></div>
              <div className="mt-4 flex gap-2">
                <button className="btn-secondary flex-1 py-1.5" onClick={() => { setViewing(u); setTab('Overview'); }}>View profile</button>
                {can('users:manage') && <><button className="btn-secondary px-2 py-1.5" onClick={() => openEdit(u)}>Edit</button><button className="btn-secondary px-2 py-1.5" onClick={() => toggleActive(u)}>{u.active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}</button></>}
              </div>
            </div>
          );
        })}
      </div>

      {viewing && <Modal open onClose={() => setViewing(null)} title={`${viewing.firstName} ${viewing.lastName}`} description={ROLE_LABELS[viewing.role]} size="xl" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button>{can('team:manage') && <button className="btn-primary" onClick={() => { setAssignUser(viewing); setSelectedLeads(new Set()); }}><UserCheck className="h-4 w-4" /> Assign leads</button>}</>}>
        <Tabs tabs={['Overview', 'Performance', 'Assigned leads', 'Targets']} active={tab} onChange={setTab} />
        <div className="pt-5">
          {tab === 'Overview' && <div className="grid gap-4 md:grid-cols-2">{[['Email', viewing.email], ['Role', ROLE_LABELS[viewing.role]], ['Department', viewing.department], ['Manager', db.users.find((u) => u.id === viewing.managerId)?.firstName ?? '—'], ['Team', db.teams.find((t) => t.id === viewing.teamId)?.name ?? '—'], ['Joined', formatDate(viewing.joinedAt)], ['Status', viewing.active ? 'Active' : 'Inactive'], ['Timezone', viewing.timezone]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="text-sm font-medium">{v || '—'}</p></div>)}</div>}
          {tab === 'Performance' && <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[['Leads', perf(viewing.id)?.leads ?? 0], ['Opportunities', perf(viewing.id)?.opportunities ?? 0], ['Won deals', perf(viewing.id)?.won ?? 0], ['Revenue', formatCompactCurrency(perf(viewing.id)?.revenue ?? 0)], ['Pipeline', formatCompactCurrency(perf(viewing.id)?.pipeline ?? 0)], ['Activities', perf(viewing.id)?.activities ?? 0], ['Completed', perf(viewing.id)?.completed ?? 0]].map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-400">{k}</p><p className="text-lg font-semibold">{v}</p></div>)}</div>}
          {tab === 'Assigned leads' && <div className="space-y-2">{db.leads.filter((l) => l.assignedTo === viewing.id).slice(0, 20).map((l) => <div key={l.id} className="flex justify-between rounded-lg border border-slate-100 p-3 text-sm"><span>{l.firstName} {l.lastName}</span><Badge tone="slate">{l.status}</Badge></div>)}{!db.leads.some((l) => l.assignedTo === viewing.id) && <EmptyInline>No leads assigned.</EmptyInline>}</div>}
          {tab === 'Targets' && <div className="space-y-3">{db.targets.filter((t) => t.assignedTo === viewing.id).map((t) => <div key={t.id}><p className="mb-1 text-sm">{t.name} · {t.type}</p><ProgressBar value={Math.min(100, (t.targetValue ? (db.opportunities.filter((o) => o.ownerId === viewing.id && o.stage === 'Closed Won').reduce((s, o) => s + o.value, 0) / t.targetValue) * 100 : 0))} /></div>)}{!db.targets.some((t) => t.assignedTo === viewing.id) && <EmptyInline>No targets assigned.</EmptyInline>}</div>}
        </div>
      </Modal>}

      {assignUser && <Modal open onClose={() => setAssignUser(null)} title={`Assign leads to ${assignUser.firstName}`} size="lg" footer={<><button className="btn-secondary" onClick={() => setAssignUser(null)}>Cancel</button><button className="btn-primary" onClick={doAssign}>Assign {selectedLeads.size} leads</button></>}>
        <div className="scrollbar-thin max-h-96 space-y-2 overflow-y-auto">{db.leads.filter((l) => !l.archived).map((l) => <label key={l.id} className="flex items-center gap-3 rounded-lg border border-slate-100 p-2 text-sm"><input type="checkbox" checked={selectedLeads.has(l.id)} onChange={() => setSelectedLeads((p) => { const n = new Set(p); n.has(l.id) ? n.delete(l.id) : n.add(l.id); return n; })} />{l.firstName} {l.lastName} <span className="text-slate-400">· {l.company}</span></label>)}</div>
      </Modal>}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit team member' : 'Add team member'} footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Add'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="First name" required error={errors.firstName?.message}><Input {...register('firstName')} /></Field>
            <Field label="Last name" required error={errors.lastName?.message}><Input {...register('lastName')} /></Field>
            <Field label="Email" required error={errors.email?.message}><Input type="email" {...register('email')} /></Field>
            <Field label="Role" required><Select {...register('role')} options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r as Role] }))} /></Field>
            <Field label="Department"><Input {...register('department')} /></Field>
            <Field label="Job title"><Input {...register('jobTitle')} /></Field>
            <Field label="Team"><Select {...register('teamId')} options={db.teams.map((t) => ({ value: t.id, label: t.name }))} placeholder="None" /></Field>
            <Field label="Manager"><Select {...register('managerId')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} placeholder="None" /></Field>
          </FormGrid>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('active')} /> Active account</label>
        </form>
      </Modal>
    </>
  );
};
