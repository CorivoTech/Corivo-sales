import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, BellOff } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, Badge, StatCard, Tabs } from '@/components/ui/common';
import { formatDate } from '@/lib/utils';
import type { NotificationType } from '@/types';

const typeLabel: Record<NotificationType, string> = {
  lead_assignment: 'Lead assigned', lead_reassignment: 'Lead reassigned', follow_up: 'Follow-up',
  overdue_task: 'Overdue task', meeting_reminder: 'Meeting reminder', stage_change: 'Stage change',
  proposal_approval: 'Approval request', proposal_status: 'Proposal status', target_progress: 'Target progress',
  automation_failure: 'Automation failure', integration_failure: 'Integration failure', announcement: 'Announcement',
};

export const Notifications: React.FC = () => {
  const { db, update } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('All');
  const [prefs, setPrefs] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('corivo_notification_prefs');
      if (saved) return { email: false, inApp: true, digest: false, ...JSON.parse(saved) };
    } catch { /* ignore malformed prefs */ }
    return { email: false, inApp: true, digest: false };
  });
  useEffect(() => {
    try { localStorage.setItem('corivo_notification_prefs', JSON.stringify(prefs)); } catch { /* ignore storage errors */ }
  }, [prefs]);
  const mine = db.notifications.filter((n) => n.userId === user?.id);
  const unread = mine.filter((n) => !n.read);
  const rows = mine.filter((n) => tab === 'All' || (tab === 'Unread' && !n.read) || (tab === 'Read' && n.read));

  return (
    <>
      <PageHeader title="Notifications" description="Stay on top of assignments, reminders and approvals." badge={<Badge tone="brand">{unread.length} unread</Badge>}
        actions={<button className="btn-secondary" disabled={!unread.length} onClick={() => unread.forEach((n) => update('notifications', n.id, { read: true }))}><CheckCheck className="h-4 w-4" /> Mark all read</button>} />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <StatCard label="Total" value={mine.length} />
        <StatCard label="Unread" value={unread.length} tone="brand" />
        <StatCard label="Read" value={mine.filter((n) => n.read).length} tone="green" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 px-4"><Tabs tabs={['All', 'Unread', 'Read']} active={tab} onChange={setTab} /></div>
          {rows.length ? rows.map((n) => <button key={n.id} onClick={() => { update('notifications', n.id, { read: true }); if (n.link) navigate(n.link); }} className={`flex w-full gap-3 border-b border-slate-100 px-4 py-4 text-left last:border-0 hover:bg-slate-50 ${!n.read ? 'bg-brand-50/40' : ''}`}>
            <span className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${n.read ? 'bg-slate-100 text-slate-400' : 'bg-brand-100 text-brand-600'}`}>{n.read ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}</span>
            <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="text-sm font-semibold text-slate-800">{n.title}</span><Badge tone="slate">{typeLabel[n.type]}</Badge></span><span className="mt-0.5 block text-sm text-slate-500">{n.body}</span><span className="mt-1 block text-xs text-slate-400">{formatDate(n.createdAt, true)}</span></span>
            {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
          </button>) : <p className="py-16 text-center text-sm text-slate-400">No notifications in this view.</p>}
        </div>
        <div className="card h-fit p-4"><h2 className="text-sm font-semibold">Notification preferences</h2><p className="mt-1 text-xs text-slate-400">Stored locally for this demo session.</p><div className="mt-4 space-y-3">{[['In-app', 'inApp'], ['Email', 'email'], ['Daily digest', 'digest']].map(([label, key]) => <label key={key} className="flex items-center justify-between text-sm text-slate-700"><span>{label}</span><input type="checkbox" checked={prefs[key]} onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })} className="h-4 w-4 accent-brand-600" /></label>)}</div><p className="mt-4 text-xs text-slate-400">Real delivery requires a configured notification provider; none is configured here.</p></div>
      </div>
    </>
  );
};
