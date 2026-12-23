import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Phone, CalendarPlus, StickyNote, ListTodo, FilePlus2, ArrowRight, Users, Target, AlertTriangle, CalendarDays } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, StatCard, SectionCard, Badge, Avatar, EmptyInline, ProgressBar } from '@/components/ui/common';
import { formatCompactCurrency, formatDate, daysBetween } from '@/lib/utils';
import { scopedLeads, scopedOpportunities, scopedActivities, scopedMeetings, scopedProposals, scopedTargets } from '@/services/scope';

export const Workspace: React.FC = () => {
  const { db } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const uid = user?.id ?? '';

  const leads = scopedLeads(db, user).filter((l) => l.assignedTo === uid);
  const opps = scopedOpportunities(db, user).filter((o) => o.ownerId === uid);
  const acts = scopedActivities(db, user).filter((a) => a.assignedTo === uid);
  const meetings = scopedMeetings(db, user).filter((m) => m.participants.includes(uid)).filter((m) => m.status === 'Scheduled' && new Date(m.start).getTime() > Date.now());
  const props = scopedProposals(db, user).filter((p) => p.preparedBy === uid);
  const targets = scopedTargets(db, user).filter((t) => t.assignedTo === uid);
  const pending = acts.filter((a) => a.status === 'Pending' || a.status === 'In Progress');
  const overdue = acts.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled' && new Date(a.dueDate).getTime() < Date.now());
  const recentActs = [...acts].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)).slice(0, 5);
  const myNotifs = db.notifications.filter((n) => n.userId === uid).slice(0, 5);

  const quickActions = [
    { label: 'Add lead', path: '/leads?new=1', icon: Plus },
    { label: 'Record call', path: '/activities?new=1&type=Call', icon: Phone },
    { label: 'Schedule meeting', path: '/meetings?new=1', icon: CalendarPlus },
    { label: 'Add note', path: '/activities?new=1&type=Task', icon: StickyNote },
    { label: 'Create follow-up', path: '/activities?new=1&type=Follow-up', icon: ListTodo },
    { label: 'Update opportunity', path: '/opportunities', icon: ArrowRight },
    { label: 'Create proposal', path: '/proposals?new=1', icon: FilePlus2 },
  ];

  return (
    <>
      <PageHeader title="My Workspace" description={`Your personal sales hub, ${user?.firstName ?? ''}.`} badge={<Badge tone="brand">Personal view</Badge>} />
      <div className="card mb-6 flex flex-wrap items-center gap-2 p-4">
        {quickActions.map((a) => { const I = a.icon; return <button key={a.label} onClick={() => navigate(a.path)} className="btn-secondary"><I className="h-4 w-4" />{a.label}</button>; })}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="My Leads" value={leads.length} icon={<UsersIcon />} />
        <StatCard label="Active Deals" value={opps.filter((o) => !o.stage.startsWith('Closed')).length} icon={<TargetIcon />} tone="violet" sub={formatCompactCurrency(opps.filter((o) => !o.stage.startsWith('Closed')).reduce((s, o) => s + o.value, 0))} />
        <StatCard label="Pending Tasks" value={pending.length} icon={<ListTodo className="h-4 w-4" />} tone="amber" />
        <StatCard label="Overdue" value={overdue.length} icon={<AlertIcon />} tone="red" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard title="My assigned leads" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/leads')}>View all</button>}>
          {leads.length ? leads.slice(0, 6).map((l) => (
            <button key={l.id} onClick={() => navigate('/leads')} className="flex w-full items-center gap-3 border-b border-slate-50 py-2 text-left last:border-0 hover:bg-slate-50">
              <Avatar first={l.firstName} last={l.lastName} color="#6366f1" size="sm" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{l.firstName} {l.lastName}</span><span className="text-xs text-slate-400">{l.company} · next: {formatDate(l.nextFollowUpDate)}</span></span>
              <Badge tone={l.temperature === 'Hot' ? 'red' : l.temperature === 'Warm' ? 'amber' : 'blue'}>{l.temperature}</Badge>
            </button>
          )) : <EmptyInline>No leads assigned to you.</EmptyInline>}
        </SectionCard>

        <SectionCard title="My active opportunities" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/opportunities')}>View all</button>}>
          {opps.filter((o) => !o.stage.startsWith('Closed')).length ? opps.filter((o) => !o.stage.startsWith('Closed')).slice(0, 6).map((o) => (
            <button key={o.id} onClick={() => navigate('/opportunities')} className="flex w-full items-center justify-between border-b border-slate-50 py-2 text-left last:border-0 hover:bg-slate-50"><span className="min-w-0"><span className="block truncate text-sm font-medium">{o.name}</span><span className="text-xs text-slate-400">{o.company} · {o.stage}</span></span><span className="text-sm font-semibold">{formatCompactCurrency(o.value)}</span></button>
          )) : <EmptyInline>No active opportunities.</EmptyInline>}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard title="My upcoming meetings">
          {meetings.length ? meetings.map((m) => <div key={m.id} className="flex items-center gap-3 border-b border-slate-50 py-2 last:border-0"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><CalendarIcon /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{m.title}</span><span className="text-xs text-slate-400">{formatDate(m.start, true)}</span></span></div>) : <EmptyInline>No upcoming meetings.</EmptyInline>}
        </SectionCard>
        <SectionCard title="My overdue follow-ups">
          {overdue.length ? overdue.map((a) => <div key={a.id} className="flex items-center justify-between border-b border-slate-50 py-2 last:border-0"><span className="min-w-0"><span className="block truncate text-sm font-medium">{a.title}</span><span className="text-xs text-red-500">{Math.abs(daysBetween(a.dueDate))} days overdue</span></span><Badge tone="red">Overdue</Badge></div>) : <EmptyInline>Everything is on track.</EmptyInline>}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard title="My recent activities">
          {recentActs.length ? recentActs.map((a) => <div key={a.id} className="flex items-center justify-between border-b border-slate-50 py-2 last:border-0"><span className="min-w-0"><span className="block truncate text-sm font-medium">{a.title}</span><span className="text-xs text-slate-400">{a.type} · {formatDate(a.dueDate)}</span></span><Badge tone={a.status === 'Completed' ? 'green' : 'amber'}>{a.status}</Badge></div>) : <EmptyInline>No activities recorded.</EmptyInline>}
        </SectionCard>
        <SectionCard title="My targets">
          {targets.length ? targets.map((t) => {
            const actual = t.type === 'Leads' ? leads.length : t.type === 'Opportunities' ? opps.length : t.type === 'Closed Deals' ? opps.filter((o) => o.stage === 'Closed Won').length : 0;
            const pct = Math.round((actual / t.targetValue) * 100);
            return <div key={t.id} className="mb-3"><div className="mb-1 flex justify-between text-xs"><span className="font-medium">{t.name}</span><span className="text-slate-500">{actual}/{t.targetValue} ({pct}%)</span></div><ProgressBar value={pct} tone={pct >= 100 ? 'green' : 'brand'} /></div>;
          }) : <EmptyInline>No targets assigned.</EmptyInline>}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard title="My proposals">
          {props.length ? props.map((p) => <div key={p.id} className="flex items-center justify-between border-b border-slate-50 py-2 last:border-0"><span className="text-sm font-medium">{p.title}</span><Badge tone={p.status === 'Accepted' ? 'green' : 'brand'}>{p.status}</Badge></div>) : <EmptyInline>No proposals yet.</EmptyInline>}
        </SectionCard>
        <SectionCard title="My notifications">
          {myNotifs.length ? myNotifs.map((n) => <div key={n.id} className="border-b border-slate-50 py-2 last:border-0"><span className="block text-sm font-medium">{n.title}</span><span className="text-xs text-slate-400">{n.body}</span></div>) : <EmptyInline>No notifications.</EmptyInline>}
        </SectionCard>
      </div>
    </>
  );
};

const UsersIcon = () => <Users className="h-4 w-4" />;
const TargetIcon = () => <Target className="h-4 w-4" />;
const AlertIcon = () => <AlertTriangle className="h-4 w-4" />;
const CalendarIcon = () => <CalendarDays className="h-4 w-4" />;
