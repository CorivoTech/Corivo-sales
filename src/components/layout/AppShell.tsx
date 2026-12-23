import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useData } from '@/data/DataContext';
import { PRODUCTION_MODE } from '@/lib/config';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { backendError, refresh } = useData();
  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMobileMenu={() => setMobileOpen(true)} />
        {backendError && PRODUCTION_MODE && (
          <div role="alert" className="flex items-start gap-3 border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1"><strong>Backend error:</strong> {backendError} No changes are being saved until the connection is restored.</span>
            <button className="font-semibold underline" onClick={() => void refresh()}>Retry</button>
          </div>
        )}
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        <footer className="border-t border-slate-200 px-6 py-4 text-center text-[11px] text-slate-400">
          Corivo Sales · Demo workspace — all records shown are fictional demonstration data.
        </footer>
      </div>
    </div>
  );
};
