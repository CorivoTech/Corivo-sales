import React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { initials } from '@/lib/utils';
import type { LeadStatus, OpportunityStage, ActivityStatus, ProposalStatus, Priority } from '@/types';

type Tone = 'slate' | 'brand' | 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'cyan';
const TONES: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700',
  brand: 'bg-brand-100 text-brand-700',
  green: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-700',
  blue: 'bg-sky-100 text-sky-700',
  violet: 'bg-violet-100 text-violet-700',
  cyan: 'bg-cyan-100 text-cyan-700',
};

export const Badge: React.FC<{ children: React.ReactNode; tone?: Tone; dot?: boolean; className?: string }> = ({ children, tone = 'slate', dot, className = '' }) => (
  <span className={`badge ${TONES[tone]} ${className}`}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    {children}
  </span>
);

export const statusTone = (s: string): Tone => {
  const map: Record<string, Tone> = {
    New: 'blue', 'Not Contacted': 'slate', Contacted: 'cyan', Responded: 'violet',
    Qualified: 'green', Unqualified: 'red', Nurturing: 'amber', Converted: 'emerald' as Tone, Lost: 'red',
    Hot: 'red', Warm: 'amber', Cold: 'blue',
    Low: 'slate', Medium: 'blue', High: 'amber', Urgent: 'red',
    'In Progress': 'blue', Completed: 'green', Cancelled: 'slate', Overdue: 'red', Pending: 'amber',
    Draft: 'slate', 'Under Review': 'amber', Approved: 'green', Sent: 'blue', Viewed: 'violet',
    Accepted: 'green', Rejected: 'red', Expired: 'slate',
    Active: 'green', Prospect: 'blue', Customer: 'violet', Planned: 'slate', Paused: 'amber',
    'Closed Won': 'green', 'Closed Lost': 'red', Scheduled: 'blue',
  };
  return map[s] ?? 'slate';
};

export const Avatar: React.FC<{ first: string; last: string; color?: string; size?: 'sm' | 'md' | 'lg' }> = ({ first, last, color = '#6366f1', size = 'md' }) => {
  const dims = { sm: 'h-7 w-7 text-[10px]', md: 'h-9 w-9 text-xs', lg: 'h-12 w-12 text-sm' }[size];
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${dims}`} style={{ backgroundColor: color }}>{initials(first, last)}</span>;
};

export const PageHeader: React.FC<{
  title: string; description?: string; actions?: React.ReactNode; badge?: React.ReactNode;
}> = ({ title, description, actions, badge }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {badge}
      </div>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode }> = ({ title, description, action, icon }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{icon ?? <MoreHorizontal className="h-6 w-6" />}</div>
    <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string; value: React.ReactNode; icon?: React.ReactNode; trend?: string; tone?: Tone; sub?: string;
}> = ({ label, value, icon, trend, tone = 'brand', sub }) => (
  <div className="card p-4">
    <div className="flex items-start justify-between">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      {icon && <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${TONES[tone]}`}>{icon}</span>}
    </div>
    <div className="mt-3 text-2xl font-bold text-slate-900">{value}</div>
    {(trend || sub) && <div className="mt-1 text-xs text-slate-500">{trend && <span className="mr-1 font-medium text-emerald-600">{trend}</span>}{sub}</div>}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded bg-slate-200 ${className}`} />
);

export const ProgressBar: React.FC<{ value: number; tone?: 'brand' | 'green' | 'amber' | 'red' }> = ({ value, tone = 'brand' }) => {
  const colors = { brand: 'bg-brand-600', green: 'bg-emerald-600', amber: 'bg-amber-500', red: 'bg-red-600' };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${colors[tone]}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
};

export const Tabs: React.FC<{ tabs: string[]; active: string; onChange: (t: string) => void }> = ({ tabs, active, onChange }) => (
  <div className="scrollbar-thin flex gap-1 overflow-x-auto border-b border-slate-200">
    {tabs.map((t) => (
      <button key={t} onClick={() => onChange(t)} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${active === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
        {t}
      </button>
    ))}
  </div>
);

export const SectionCard: React.FC<{ title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ title, subtitle, actions, children, className = '' }) => (
  <div className={`card ${className}`}>
    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {actions}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

export const EmptyInline: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="py-8 text-center text-sm text-slate-400">{children}</p>
);

// Exported type aliases for convenience in pages.
export type { LeadStatus, OpportunityStage, ActivityStatus, ProposalStatus, Priority };
