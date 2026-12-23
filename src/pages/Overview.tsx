import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  Users, UserCheck, Target, Wallet, TrendingUp, CalendarDays, AlertTriangle,
  ArrowUpRight, Sparkles, ClipboardList,
} from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { hasOrgWideView } from '@/auth/permissions';
import { PageHeader, StatCard, SectionCard, Badge, Avatar, EmptyInline, ProgressBar } from '@/components/ui/common';
import { formatCurrency, formatCompactCurrency, formatDate, daysBetween } from '@/lib/utils';
import {
  computeKPIs, revenueOverTime, leadTrend, salesFunnel, pipelineByStage,
  leadSourcePerformance, targetVsAchievement, wonVsLost,
} from '@/services/analytics';
import { scopedLeads, scopedOpportunities, scopedActivities, scopedMeetings, scopedProposals } from '@/services/scope';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#a855f7'];

export const Overview: React.FC = () => {
  const { db } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [range, setRange] = useState('180');

  const kpis = useMemo(() => computeKPIs(db, user), [db, user]);
  const revenue = useMemo(() => revenueOverTime(db, user, 6), [db, user]);
  const trend = useMemo(() => leadTrend(db, user, 6), [db, user]);
  const funnel = useMemo(() => salesFunnel(db, user), [db, user]);
  const pipeline = useMemo(() => pipelineByStage(db, user), [db, user]);
  const sources = useMemo(() => leadSourcePerformance(db, user).slice(0, 6), [db, user]);
  const targets = useMemo(() => targetVsAchievement(db, user).slice(0, 5), [db, user]);
  const wonLost = useMemo(() => wonVsLost(db, user), [db, user]);

  const leads = scopedLeads(db, user);
  const opps = scopedOpportunities(db, user);
  const acts = scopedActivities(db, user);
  const meetings = scopedMeetings(db, user);
  const props = scopedProposals(db, user);
  const cutoff = Date.now() - Number(range) * 86_400_000;
  const recentLeads = leads.filter((l) => new Date(l.createdAt).getTime() >= cutoff).slice(0, 5);
  const upcoming = meetings.filter((m) => m.status === 'Scheduled' && new Date(m.start).getTime() > Date.now()).sort((a, b) => +new Date(a.start) - +new Date(b.start)).slice(0, 4);
  const overdue = acts.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled' && new Date(a.dueDate).getTime() < Date.now()).slice(0, 5);
  const highPriority = opps.filter((o) => o.priority === 'High' || o.priority === 'Urgent').filter((o) => !o.stage.startsWith('Closed')).slice(0, 5);
  const attention = opps.filter((o) => !o.stage.startsWith('Closed') && daysBetween(o.lastActivityAt) <= -14).slice(0, 4);
  const recentNotifs = db.notifications.filter((n) => n.userId === user?.id).slice(0, 4);

  return (
    <>
      <PageHeader
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user?.firstName ?? 'there'}`}
        description="Here is what is happening across your sales workspace."
        badge={hasOrgWideView(user?.role) ? <Badge tone="brand">Org-wide view</Badge> : <Badge tone="slate">My view</Badge>}
        actions={<select className="input w-auto py-1.5 text-sm" value={range} onChange={(e) => setRange(e.target.value)}>
          <option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="180">Last 6 months</option><option value="365">Last 12 months</option>
        </select>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Total Leads" value={kpis.totalLeads} icon={<Users className="h-4 w-4" />} sub={`${kpis.newLeads} new`} />
        <StatCard label="Qualified Leads" value={kpis.qualifiedLeads} icon={<UserCheck className="h-4 w-4" />} tone="green" />
        <StatCard label="Active Opportunities" value={kpis.activeOpportunities} icon={<Target className="h-4 w-4" />} tone="violet" />
        <StatCard label="Pipeline Value" value={formatCompactCurrency(kpis.totalPipelineValue)} icon={<Wallet className="h-4 w-4" />} tone="blue" sub={`${formatCompactCurrency(kpis.weightedPipelineValue)} weighted`} />
        <StatCard label="Closed Won" value={formatCompactCurrency(kpis.closedWonRevenue)} icon={<TrendingUp className="h-4 w-4" />} tone="green" sub={`${kpis.conversionRate}% conversion`} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="New Leads" value={kpis.newLeads} icon={<Sparkles className="h-4 w-4" />} tone="cyan" />
        <StatCard label="Pending Follow-ups" value={kpis.pendingFollowUps} icon={<ClipboardList className="h-4 w-4" />} tone="amber" />
        <StatCard label="Overdue Activities" value={kpis.overdueActivities} icon={<AlertTriangle className="h-4 w-4" />} tone="red" />
        <StatCard label="Upcoming Meetings" value={upcoming.length} icon={<CalendarDays className="h-4 w-4" />} tone="brand" />
        <StatCard label="Conversion Rate" value={`${kpis.conversionRate}%`} icon={<TrendingUp className="h-4 w-4" />} tone="green" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <SectionCard title="Revenue over time" subtitle="Closed-won revenue by month">
          <ResponsiveContainer width="100%" height={230}>
            <AreaChart data={revenue}>
              <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} /><stop offset="95%" stopColor="#6366f1" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(v)} />
              <Tooltip formatter={(v) => formatCurrency(Number(v))} />
              <Area type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2} fill="url(#rev)" />
            </AreaChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Lead generation trends" subtitle="New and qualified leads by month">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip /><Legend iconType="circle" />
              <Bar dataKey="leads" fill="#818cf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="qualified" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Sales funnel" subtitle="Progression from lead to closed">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={funnel} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#eef2f7" />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis dataKey="stage" type="category" width={90} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Pipeline value by stage" subtitle="Open opportunities (weighted included)">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={pipeline}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
              <XAxis dataKey="short" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(v)} />
              <Tooltip formatter={(v) => formatCurrency(Number(v))} /><Legend iconType="circle" />
              <Bar dataKey="value" fill="#a5b4fc" radius={[4, 4, 0, 0]} />
              <Bar dataKey="weighted" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Lead sources" subtitle="Leads generated by source">
          <ResponsiveContainer width="100%" height={230}>
            <PieChart>
              <Pie data={sources} dataKey="leads" nameKey="source" cx="50%" cy="50%" outerRadius={80} label={(e) => e.source}>
                {sources.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Won vs lost" subtitle="Deal counts">
          <ResponsiveContainer width="100%" height={230}>
            <PieChart>
              <Pie data={wonLost} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={80} label>
                <Cell fill="#10b981" /><Cell fill="#ef4444" />
              </Pie>
              <Tooltip /><Legend iconType="circle" />
            </PieChart>
          </ResponsiveContainer>
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard title="Target achievement" subtitle="Progress toward assigned targets" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/targets')}>View all</button>}>
          {targets.length ? <div className="space-y-3">{targets.map((t) => (
            <div key={t.id}><div className="mb-1 flex items-center justify-between text-xs"><span className="font-medium text-slate-700">{t.name} · {t.type}</span><span className="text-slate-500">{t.actual}/{t.target} ({t.completion}%)</span></div><ProgressBar value={t.completion} tone={t.completion >= 100 ? 'green' : t.completion >= 60 ? 'brand' : 'amber'} /></div>
          ))}</div> : <EmptyInline>No targets assigned.</EmptyInline>}
        </SectionCard>

        <SectionCard title="Deals requiring attention" subtitle="No activity in 14+ days" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/pipeline')}>Open pipeline</button>}>
          {attention.length ? <div className="space-y-2">{attention.map((o) => (
            <button key={o.id} onClick={() => navigate('/opportunities')} className="flex w-full items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-left hover:bg-slate-50">
              <span><span className="block text-sm font-medium text-slate-800">{o.name}</span><span className="text-xs text-slate-400">{o.company} · {o.stage}</span></span>
              <span className="text-right"><span className="block text-sm font-semibold text-slate-800">{formatCompactCurrency(o.value)}</span><span className="text-xs text-red-500">{Math.abs(daysBetween(o.lastActivityAt))}d idle</span></span>
            </button>
          ))}</div> : <EmptyInline>No stalled deals right now.</EmptyInline>}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-3">
        <SectionCard title="Recently added leads" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/leads')}>View all</button>}>
          {recentLeads.length ? recentLeads.map((l) => (
            <button key={l.id} onClick={() => navigate('/leads')} className="flex w-full items-center gap-3 border-b border-slate-50 py-2 text-left last:border-0 hover:bg-slate-50">
              <Avatar first={l.firstName} last={l.lastName} color="#6366f1" size="sm" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{l.firstName} {l.lastName}</span><span className="block truncate text-xs text-slate-400">{l.company}</span></span>
              <Badge tone={l.status === 'New' ? 'blue' : 'slate'}>{l.status}</Badge>
            </button>
          )) : <EmptyInline>No leads in this period.</EmptyInline>}
        </SectionCard>

        <SectionCard title="Upcoming meetings" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/meetings')}>Calendar</button>}>
          {upcoming.length ? upcoming.map((m) => (
            <div key={m.id} className="flex items-center gap-3 border-b border-slate-50 py-2 last:border-0"><span className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-700"><span className="text-[10px] uppercase">{new Date(m.start).toLocaleString('en-US', { month: 'short' })}</span><span className="text-sm font-bold leading-none">{new Date(m.start).getDate()}</span></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{m.title}</span><span className="text-xs text-slate-400">{formatDate(m.start, true)}</span></span></div>
          )) : <EmptyInline>No upcoming meetings.</EmptyInline>}
        </SectionCard>

        <SectionCard title="Overdue follow-ups" actions={<button className="text-xs font-medium text-brand-600" onClick={() => navigate('/activities')}>View all</button>}>
          {overdue.length ? overdue.map((a) => (
            <div key={a.id} className="flex items-center justify-between border-b border-slate-50 py-2 last:border-0"><span className="min-w-0"><span className="block truncate text-sm font-medium">{a.title}</span><span className="text-xs text-red-500">{Math.abs(daysBetween(a.dueDate))}d overdue</span></span><Badge tone="red">Overdue</Badge></div>
          )) : <EmptyInline>Nothing overdue. Nice work.</EmptyInline>}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard title="High-priority opportunities">
          {highPriority.length ? highPriority.map((o) => (
            <button key={o.id} onClick={() => navigate('/opportunities')} className="flex w-full items-center justify-between border-b border-slate-50 py-2 text-left last:border-0 hover:bg-slate-50"><span className="min-w-0"><span className="block truncate text-sm font-medium">{o.name}</span><span className="text-xs text-slate-400">{o.company} · {o.stage}</span></span><span className="flex items-center gap-2"><span className="text-sm font-semibold">{formatCompactCurrency(o.value)}</span><ArrowUpRight className="h-4 w-4 text-brand-500" /></span></button>
          )) : <EmptyInline>No high-priority deals.</EmptyInline>}
        </SectionCard>
        <SectionCard title="Recent notifications">
          {recentNotifs.length ? recentNotifs.map((n) => (
            <div key={n.id} className="border-b border-slate-50 py-2 last:border-0"><span className="block text-sm font-medium">{n.title}</span><span className="text-xs text-slate-400">{n.body} · {formatDate(n.createdAt)}</span></div>
          )) : <EmptyInline>No notifications.</EmptyInline>}
        </SectionCard>
      </div>
    </>
  );
};
