import React from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Layers3 } from 'lucide-react';
import { NAV_SECTIONS } from './navigation';
import { useAuth } from '@/auth/AuthContext';
import { ROLE_SHORT } from '@/auth/permissions';
import { useData } from '@/data/DataContext';

export const Sidebar: React.FC<{ collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onMobileClose: () => void }> = ({ collapsed, onToggle, mobileOpen, onMobileClose }) => {
  const { user, canAny } = useAuth();
  const { db } = useData();
  const unread = db.notifications.filter((n) => n.userId === user?.id && !n.read).length;

  const sidebar = (
    <div className={`flex h-full flex-col bg-ink-950 text-slate-300 transition-[width] duration-200 ${collapsed ? 'w-[76px]' : 'w-[248px]'}`}>
      <div className={`flex h-16 items-center border-b border-white/10 px-4 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white"><Layers3 className="h-5 w-5" /></span>
          {!collapsed && <div className="leading-tight"><p className="text-sm font-bold text-white">Corivo Sales</p><p className="text-[10px] uppercase tracking-wider text-slate-500">Corivo Tech</p></div>}
        </div>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-2.5 py-4">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((item) => !item.permissions || canAny(item.permissions));
          if (!items.length) return null;
          return (
            <div key={section.title} className="mb-5">
              {!collapsed && <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-600">{section.title}</p>}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const showBadge = item.path === '/notifications' && unread > 0;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onMobileClose}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) => `group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors ${isActive ? 'bg-brand-600/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'} ${collapsed ? 'justify-center' : ''}`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      {!collapsed && <>
                        <span className="truncate">{item.label}</span>
                        {showBadge && <span className="ml-auto rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">{unread}</span>}
                      </>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-2.5">
        {!collapsed && user && (
          <div className="mb-2 rounded-lg bg-white/5 px-3 py-2">
            <p className="truncate text-xs font-medium text-white">{user.firstName} {user.lastName}</p>
            <p className="text-[11px] text-slate-500">{user.role ? ROLE_SHORT[user.role] : ''}</p>
          </div>
        )}
        <button onClick={onToggle} className="flex w-full items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-500 hover:bg-white/5 hover:text-slate-200">
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /> Collapse sidebar</>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen shrink-0 md:block">{sidebar}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-slate-950/60" onClick={onMobileClose} />
          <aside className="absolute left-0 top-0 h-full">{sidebar}</aside>
        </div>
      )}
    </>
  );
};
