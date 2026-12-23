import React, { useMemo, useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { hasOrgWideView } from '@/auth/permissions';
import { PageHeader, SectionCard, Badge, StatCard, Tabs, EmptyInline } from '@/components/ui/common';
import { formatCompactCurrency, formatCurrency, percent } from '@/lib/utils';
import {
  computeKPIs, revenueOverTime, leadTrend, salesFunnel, opportunityByStage,
  pipelineByStage, leadSourcePerformance, employeePerformance, targetVsAchievement,
  wonVsLost, conversionTrends, campaignPerformance, followUpPerformance,
} from '@/services/analytics';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#a855f7'];

export const Analytics: React.FC = () => {
  const { db } = useData();
  const { user } = useAuth();
  const [tab, setTab] = useState('Overview');
  const [months, setMonths] = useState(6);

  const k = useMemo(() => computeKPIs(db, user), [db, user]);
  const revenue = useMemo(() => revenueOverTime(db, user, months), [db, user, months]);
  const trend = useMemo(() => leadTrend(db, user, months), [db, user, months]);
  const funnel = useMemo(() => salesFunnel(db, user), [db, user]);
  const stages = useMemo(() => opportunityByStage(db, user), [db, user]);
  const pipeline = useMemo(() => pipelineByStage(db, user), [db, user]);
  const sources = useMemo(() => leadSourcePerformance(db, user), [db, user]);
  const employees = useMemo(() => employeePerformance(db, user), [db, user]);
  const targets = useMemo(() => targetVsAchievement(db, user), [db, user]);
  const wonLost = useMemo(() => wonVsLost(db, user), [db, user]);
  const conv = useMemo(() => conversionTrends(db, user, months), [db, user, months]);
  const campaigns = useMemo(() => campaignPerformance(db), [db]);
  const follow = useMemo(() => followUpPerformance(db, user), [db, user]);

  return (
    <>
      <PageHeader title="Sales Analytics" description="Every chart below is calculated from stored application data." badge={<Badge tone={hasOrgWideView(user?.role) ? 'brand' : 'slate'}>{hasOrgWideView(user?.role) ? 'Org-wide' : 'My scope'}</Badge>}
        actions={<select className="input w-auto" value={months} onChange={(e) => setMonths(Number(e.target.value))}><option value={3}>Last 3 months</option><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option></select>} />
      <div className="mb-4"><Tabs tabs={['Overview', 'Pipeline', 'People', 'Sources']} active={tab} onChange={setTab} /></div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total leads" value={k.totalLeads} />
        <StatCard label="Qualified" value={k.qualifiedLeads} tone="green" />
        <StatCard label="Active opportunities" value={k.activeOpportunities} tone="violet" />
        <StatCard label="Closed-won revenue" value={formatCompactCurrency(k.closedWonRevenue)} tone="blue" />
      </div>

      {(tab === 'Overview' || tab === 'Pipeline') && <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Revenue over time" subtitle="Closed-won revenue by month"><ResponsiveContainer width="100%" height={250}><AreaLine data={revenue} dataKey="revenue" color="#4f46e5" formatter={formatCurrency} /></ResponsiveContainer></SectionCard>
        <SectionCard title="Conversion trend" subtitle="Qualified or converted leads per month"><ResponsiveContainer width="100%" height={250}><AreaLine data={conv} dataKey="rate" color="#10b981" formatter={(v) => `${v}%`} /></ResponsiveContainer></SectionCard>
        <SectionCard title="Lead generation" subtitle="New vs qualified leads"><ResponsiveContainer width="100%" height={250}><BarChart data={trend}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" /><XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} /><YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} /><Tooltip /><Legend iconType="circle" /><Bar dataKey="leads" fill="#818cf8" radius={[4, 4, 0, 0]} /><Bar dataKey="qualified" fill="#10b981" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></SectionCard>
        <SectionCard title="Sales funnel" subtitle="Lead-to-win progression"><ResponsiveContainer width="100%" height={250}><BarChart data={funnel} layout="vertical"><XAxis type="number" tick={{ fontSize: 11 }} /><YAxis dataKey="stage" type="category" width={90} tick={{ fontSize: 11, fill: '#64748b' }} /><Tooltip /><Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></SectionCard>
        <SectionCard title="Opportunities by stage"><ResponsiveContainer width="100%" height={250}><BarChart data={stages}><XAxis dataKey="short" tick={{ fontSize: 10, fill: '#94a3b8' }} interval={0} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></SectionCard>
        <SectionCard title="Pipeline value by stage" subtitle="Total and probability-weighted"><ResponsiveContainer width="100%" height={250}><BarChart data={pipeline}><XAxis dataKey="short" tick={{ fontSize: 10, fill: '#94a3b8' }} interval={0} /><YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatCompactCurrency(v)} /><Tooltip formatter={(v) => formatCurrency(Number(v))} /><Legend iconType="circle" /><Bar dataKey="value" fill="#a5b4fc" /><Bar dataKey="weighted" fill="#4f46e5" /></BarChart></ResponsiveContainer></SectionCard>
        <SectionCard title="Won vs lost"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={wonLost} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} label><Cell fill="#10b981" /><Cell fill="#ef4444" /></Pie><Tooltip /><Legend iconType="circle" /></PieChart></ResponsiveContainer></SectionCard>
        <SectionCard title="Follow-up performance" subtitle={`${follow.completionRate}% completion rate`}><div className="grid grid-cols-3 gap-3">{[['Total', follow.total], ['Completed', follow.completed], ['Overdue', follow.overdue]].map(([k2, v]) => <div key={k2} className="rounded-lg bg-slate-50 p-4 text-center"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-slate-400">{k2}</p></div>)}</div></SectionCard>
      </div>}

      {tab === 'People' && <div className="space-y-5">
        <SectionCard title="Employee performance" subtitle="Scoped to records you can access"><div className="scrollbar-thin overflow-x-auto"><table className="table"><thead><tr><th>Employee</th><th>Leads</th><th>Opportunities</th><th>Won</th><th>Revenue</th><th>Pipeline</th><th>Activities</th></tr></thead><tbody>{employees.map((e) => <tr key={e.id}><td className="font-medium">{e.name}</td><td>{e.leads}</td><td>{e.opportunities}</td><td>{e.won}</td><td>{formatCurrency(e.revenue)}</td><td>{formatCompactCurrency(e.pipeline)}</td><td>{e.completed}/{e.activities}</td></tr>)}</tbody></table></div></SectionCard>
        <SectionCard title="Target achievement"><div className="space-y-3">{targets.length ? targets.map((t) => <div key={t.id}><div className="mb-1 flex justify-between text-xs"><span className="font-medium">{t.name} · {t.type}</span><span>{t.actual}/{t.target} ({t.completion}%)</span></div><div className="h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${t.completion >= 100 ? 'bg-emerald-600' : 'bg-brand-600'}`} style={{ width: `${Math.min(100, t.completion)}%` }} /></div></div>) : <EmptyInline>No targets in scope.</EmptyInline>}</div></SectionCard>
      </div>}

      {tab === 'Sources' && <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Lead source performance"><table className="table"><thead><tr><th>Source</th><th>Leads</th><th>Qualified</th><th>Converted</th><th>Revenue</th></tr></thead><tbody>{sources.map((s) => <tr key={s.source}><td className="font-medium">{s.source}</td><td>{s.leads}</td><td>{s.qualified}</td><td>{s.converted}</td><td>{formatCompactCurrency(s.revenue)}</td></tr>)}</tbody></table></SectionCard>
        <SectionCard title="Leads by source"><ResponsiveContainer width="100%" height={280}><PieChart><Pie data={sources} dataKey="leads" nameKey="source" outerRadius={100} label>{sources.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></SectionCard>
        <SectionCard title="Campaign performance" className="xl:col-span-2"><div className="scrollbar-thin overflow-x-auto"><table className="table"><thead><tr><th>Campaign</th><th>Channel</th><th>Leads</th><th>Opportunities</th><th>Revenue</th><th>Conversion</th></tr></thead><tbody>{campaigns.map((c) => <tr key={c.name}><td className="font-medium">{c.name}</td><td>{c.channel}</td><td>{c.leads}</td><td>{c.opportunities}</td><td>{formatCompactCurrency(c.revenue)}</td><td>{c.conversionRate}%</td></tr>)}</tbody></table></div></SectionCard>
      </div>}
    </>
  );
};

const AreaLine: React.FC<{ data: Array<Record<string, string | number>>; dataKey: string; color: string; formatter: (v: number) => string }> = ({ data, dataKey, color, formatter }) => (
  <LineChart data={data}>
    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} />
    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => formatCompactCurrency(v)} />
    <Tooltip formatter={(v) => formatter(Number(v))} />
    <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={{ r: 3 }} />
  </LineChart>
);
