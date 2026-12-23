import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, Plus, HelpCircle, ChevronDown, LogOut, Menu, Command } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useData } from '@/data/DataContext';
import { ROLE_LABELS } from '@/auth/permissions';
import { Avatar } from '@/components/ui/common';
import { formatDate } from '@/lib/utils';

export const Topbar: React.FC<{ onMobileMenu: () => void }> = ({ onMobileMenu }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { db, update } = useData();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const unread = db.notifications.filter((n) => n.userId === user?.id && !n.read);
  const myNotifs = useMemo(() => db.notifications.filter((n) => n.userId === user?.id).slice(0, 12), [db.notifications, user]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ label: string; sub: string; path: string }> = [];
    db.leads.filter((l) => `${l.firstName} ${l.lastName} ${l.company} ${l.email}`.toLowerCase().includes(q)).slice(0, 5)
      .forEach((l) => results.push({ label: `${l.firstName} ${l.lastName}`, sub: `Lead · ${l.company}`, path: `/leads?view=${l.id}` }));
    db.contacts.filter((c) => `${c.firstName} ${c.lastName} ${c.company} ${c.email}`.toLowerCase().includes(q)).slice(0, 4)
      .forEach((c) => results.push({ label: `${c.firstName} ${c.lastName}`, sub: `Contact · ${c.company}`, path: '/contacts' }));
    db.companies.filter((c) => `${c.name} ${c.industry}`.toLowerCase().includes(q)).slice(0, 4)
      .forEach((c) => results.push({ label: c.name, sub: `Company · ${c.industry}`, path: '/companies' }));
    db.opportunities.filter((o) => `${o.name} ${o.company}`.toLowerCase().includes(q)).slice(0, 4)
      .forEach((o) => results.push({ label: o.name, sub: `Opportunity · ${o.stage}`, path: '/opportunities' }));
    return results.slice(0, 12);
  }, [query, db]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:px-5">
        <button className="btn-ghost px-2 md:hidden" onClick={onMobileMenu} aria-label="Open menu"><Menu className="h-5 w-5" /></button>

        <button onClick={() => setSearchOpen(true)} className="flex h-9 w-full max-w-sm items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-400 hover:border-slate-300">
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Search leads, contacts, deals…</span>
          <span className="hidden items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] sm:flex"><Command className="h-3 w-3" />K</span>
        </button>

        <div className="ml-auto flex items-center gap-1">
          <div className="relative">
            <button className="btn-primary px-2.5 sm:px-3.5" onClick={() => setQuickOpen((v) => !v)}><Plus className="h-4 w-4" /><span className="hidden sm:inline">Quick create</span></button>
            {quickOpen && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                {[['New lead', '/leads?new=1'], ['New contact', '/contacts?new=1'], ['New company', '/companies?new=1'], ['New opportunity', '/opportunities?new=1'], ['New activity', '/activities?new=1'], ['Schedule meeting', '/meetings?new=1'], ['New proposal', '/proposals?new=1']].map(([label, path]) => (
                  <button key={label} onClick={() => { navigate(path); setQuickOpen(false); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">{label}</button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button className="btn-ghost relative px-2.5" onClick={() => { setNotifOpen((v) => !v); setProfileOpen(false); }} aria-label="Notifications">
              <Bell className="h-5 w-5" />
              {unread.length > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">{unread.length}</span>}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <p className="text-sm font-semibold">Notifications</p>
                  <button className="text-xs font-medium text-brand-600 hover:underline" onClick={() => myNotifs.forEach((n) => !n.read && update('notifications', n.id, { read: true }))}>Mark all read</button>
                </div>
                <div className="scrollbar-thin max-h-80 overflow-y-auto">
                  {myNotifs.length ? myNotifs.map((n) => (
                    <button key={n.id} onClick={() => { update('notifications', n.id, { read: true }); if (n.link) navigate(n.link); setNotifOpen(false); }} className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${!n.read ? 'bg-brand-50/40' : ''}`}>
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-slate-300' : 'bg-brand-600'}`} />
                      <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800">{n.title}</span><span className="block text-xs text-slate-500">{n.body}</span><span className="mt-0.5 block text-[10px] text-slate-400">{formatDate(n.createdAt, true)}</span></span>
                    </button>
                  )) : <p className="px-4 py-8 text-center text-sm text-slate-400">No notifications yet.</p>}
                </div>
                <button onClick={() => { navigate('/notifications'); setNotifOpen(false); }} className="w-full rounded-b-xl py-2.5 text-center text-xs font-medium text-brand-600 hover:bg-slate-50">View all notifications</button>
              </div>
            )}
          </div>

          <button className="btn-ghost hidden px-2.5 sm:inline-flex" onClick={() => navigate('/settings')} aria-label="Help"><HelpCircle className="h-5 w-5" /></button>

          <div className="relative">
            <button onClick={() => { setProfileOpen((v) => !v); setNotifOpen(false); }} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-100">
              {user && <Avatar first={user.firstName} last={user.lastName} color={user.avatarColor} size="sm" />}
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>
            {profileOpen && user && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <p className="text-sm font-semibold text-slate-800">{user.firstName} {user.lastName}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                  <p className="mt-1 text-[11px] font-medium text-brand-600">{ROLE_LABELS[user.role]}</p>
                </div>
                <button onClick={() => { navigate('/settings'); setProfileOpen(false); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">Account settings</button>
                <button onClick={() => { logout(); setProfileOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" /> Sign out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-[10vh]" onMouseDown={() => setSearchOpen(false)}>
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
              <Search className="h-5 w-5 text-slate-400" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search across your workspace…" className="w-full border-0 text-sm outline-none placeholder:text-slate-400" />
              <button onClick={() => setSearchOpen(false)} className="text-xs text-slate-400">ESC</button>
            </div>
            <div className="scrollbar-thin max-h-96 overflow-y-auto p-2">
              {searchResults.length ? searchResults.map((r, i) => (
                <button key={i} onClick={() => { navigate(r.path); setSearchOpen(false); setQuery(''); }} className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-slate-100">
                  <span className="text-sm font-medium text-slate-800">{r.label}</span>
                  <span className="text-xs text-slate-400">{r.sub}</span>
                </button>
              )) : <p className="px-3 py-10 text-center text-sm text-slate-400">{query ? 'No matches found.' : 'Type to search leads, contacts, companies and opportunities.'}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
