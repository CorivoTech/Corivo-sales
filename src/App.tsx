import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { canAny } from './auth/permissions';
import type { Permission } from './types';
import { AppShell } from './components/layout/AppShell';
import { Login } from './pages/Login';
import { Overview } from './pages/Overview';
import { Workspace } from './pages/Workspace';
import { Leads } from './pages/Leads';
import { Contacts } from './pages/Contacts';
import { Companies } from './pages/Companies';
import { Opportunities } from './pages/Opportunities';
import { Pipeline } from './pages/Pipeline';
import { Activities } from './pages/Activities';
import { Meetings } from './pages/Meetings';
import { Proposals } from './pages/Proposals';
import { Communications } from './pages/Communications';
import { Sources } from './pages/Sources';
import { Campaigns } from './pages/Campaigns';
import { Targets } from './pages/Targets';
import { Team } from './pages/Team';
import { AIAssistant } from './pages/AIAssistant';
import { Analytics } from './pages/Analytics';
import { Reports } from './pages/Reports';
import { Automation } from './pages/Automation';
import { Integrations } from './pages/Integrations';
import { Notifications } from './pages/Notifications';
import { Settings } from './pages/Settings';
import { APP_MODE } from './lib/config';

const Guard: React.FC<{ children: React.ReactNode; permissions?: Permission[] }> = ({ children, permissions }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (permissions && !canAny(user?.role, permissions)) return <Navigate to="/" replace />;
  return <AppShell>{children}</AppShell>;
};

export default function App() {
  const { isAuthenticated } = useAuth();
  if (APP_MODE === 'unconfigured') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
        <div className="card max-w-lg p-8">
          <h1 className="text-xl font-bold text-slate-900">Production backend not configured</h1>
          <p className="mt-3 text-sm text-slate-600">
            This production build requires Supabase credentials and the secure API before it can load real business data.
            Demo data is intentionally disabled in production.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Set <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code> and <code>VITE_API_BASE_URL</code>,
            plus server-side <code>SUPABASE_SERVICE_ROLE_KEY</code>. See <code>docs/PRODUCTION_SETUP_GUIDE.md</code>.
          </p>
        </div>
      </div>
    );
  }
  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<Guard><Overview /></Guard>} />
      <Route path="/workspace" element={<Guard permissions={['leads:view']}><Workspace /></Guard>} />
      <Route path="/leads" element={<Guard permissions={['leads:view']}><Leads /></Guard>} />
      <Route path="/contacts" element={<Guard permissions={['contacts:view']}><Contacts /></Guard>} />
      <Route path="/companies" element={<Guard permissions={['companies:view']}><Companies /></Guard>} />
      <Route path="/opportunities" element={<Guard permissions={['opportunities:view']}><Opportunities /></Guard>} />
      <Route path="/pipeline" element={<Guard permissions={['pipeline:view']}><Pipeline /></Guard>} />
      <Route path="/activities" element={<Guard permissions={['activities:view']}><Activities /></Guard>} />
      <Route path="/meetings" element={<Guard permissions={['meetings:view']}><Meetings /></Guard>} />
      <Route path="/proposals" element={<Guard permissions={['proposals:view']}><Proposals /></Guard>} />
      <Route path="/communications" element={<Guard permissions={['communications:view']}><Communications /></Guard>} />
      <Route path="/sources" element={<Guard permissions={['leads:view', 'sources:manage']}><Sources /></Guard>} />
      <Route path="/campaigns" element={<Guard permissions={['campaigns:view']}><Campaigns /></Guard>} />
      <Route path="/targets" element={<Guard permissions={['targets:view']}><Targets /></Guard>} />
      <Route path="/team" element={<Guard permissions={['team:view']}><Team /></Guard>} />
      <Route path="/ai" element={<Guard permissions={['ai:use']}><AIAssistant /></Guard>} />
      <Route path="/analytics" element={<Guard permissions={['analytics:view']}><Analytics /></Guard>} />
      <Route path="/reports" element={<Guard permissions={['analytics:view']}><Reports /></Guard>} />
      <Route path="/automation" element={<Guard permissions={['automation:manage']}><Automation /></Guard>} />
      <Route path="/integrations" element={<Guard permissions={['integrations:manage']}><Integrations /></Guard>} />
      <Route path="/notifications" element={<Guard><Notifications /></Guard>} />
      <Route path="/settings" element={<Guard permissions={['settings:manage', 'org:manage']}><Settings /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
