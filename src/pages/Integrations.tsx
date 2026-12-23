import React, { useState } from 'react';
import { Plug, CheckCircle2, AlertCircle, Settings2, RefreshCw, Unplug, Info } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, Badge, StatCard, Tabs } from '@/components/ui/common';
import { Modal } from '@/components/ui/Modal';
import { Field, Input } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { formatDate, now } from '@/lib/utils';
import type { Integration } from '@/types';

export const Integrations: React.FC = () => {
  const { db, update, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState('All');
  const [configuring, setConfiguring] = useState<Integration | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const categories = ['All', ...Array.from(new Set(db.integrations.map((i) => i.category)))];
  const rows = db.integrations.filter((i) => tab === 'All' || i.category === tab);
  const openConfig = (i: Integration) => { setConfiguring(i); setFields(i.config); };
  const save = () => {
    if (!configuring) return;
    update('integrations', configuring.id, { config: fields, configured: true, status: 'Configuration saved', errorMessage: undefined });
    audit('integration.configured', 'integration', configuring.id, 'Configuration saved (not connected)', user?.id);
    toast('Configuration saved. Connection still requires credentials and a successful test.', 'info');
    setConfiguring(null);
  };
  const test = (i: Integration) => { toast(`Connection test failed: ${i.name} is not connected in this environment.`, 'error'); };
  const disconnect = (i: Integration) => { update('integrations', i.id, { connected: false, configured: false, status: 'Not configured', config: {}, lastSyncAt: undefined }); toast('Configuration cleared'); };
  const reconnect = (i: Integration) => { update('integrations', i.id, { status: 'Error', errorMessage: 'Connection requires valid server-side credentials.', connected: false }); toast('Reconnect requires credentials', 'error'); };
  const sync = (i: Integration) => { if (!i.connected) { toast('Cannot sync: integration is not connected.', 'error'); return; } update('integrations', i.id, { lastSyncAt: now() }); toast('Sync triggered'); };

  return (
    <>
      <PageHeader title="Integrations" description="Connection and configuration status for external systems." badge={<Badge tone="amber">None connected</Badge>} />
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>No integrations are connected in this environment. Saved configurations are stored locally; a connection is only shown after a real, successful authentication and test.</span></div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Adapters" value={db.integrations.length} />
        <StatCard label="Connected" value={db.integrations.filter((i) => i.connected).length} tone="green" />
        <StatCard label="Configured" value={db.integrations.filter((i) => i.configured).length} tone="blue" />
        <StatCard label="With errors" value={db.integrations.filter((i) => i.status === 'Error').length} tone="red" />
      </div>
      <div className="card mb-4"><div className="border-b border-slate-200 px-4"><Tabs tabs={categories} active={tab} onChange={setTab} /></div>
        <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((i) => <div key={i.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Plug className="h-5 w-5" /></span><div className="min-w-0 flex-1"><p className="font-semibold text-slate-900">{i.name}</p><p className="text-xs text-slate-400">{i.category}</p></div>{i.connected ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <AlertCircle className="h-5 w-5 text-slate-300" />}</div>
            <p className="mt-3 text-xs text-slate-500">{i.description}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs"><Badge tone={i.connected ? 'green' : i.configured ? 'blue' : 'slate'}>{i.status}</Badge><span className="text-slate-400">Last sync: {formatDate(i.lastSyncAt)}</span></div>
            {i.errorMessage && <p className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700">{i.errorMessage}</p>}
            {can('integrations:manage') && <div className="mt-4 flex flex-wrap gap-1.5">
              <button className="btn-secondary px-2 py-1.5 text-xs" onClick={() => openConfig(i)}><Settings2 className="h-3.5 w-3.5" /> Configure</button>
              <button className="btn-secondary px-2 py-1.5 text-xs" onClick={() => test(i)}>Test</button>
              <button className="btn-secondary px-2 py-1.5 text-xs" onClick={() => sync(i)}><RefreshCw className="h-3.5 w-3.5" /> Sync</button>
              {i.connected ? <button className="btn-secondary px-2 py-1.5 text-xs" onClick={() => disconnect(i)}><Unplug className="h-3.5 w-3.5" /> Disconnect</button> : <button className="btn-secondary px-2 py-1.5 text-xs" onClick={() => reconnect(i)}>Reconnect</button>}
            </div>}
          </div>)}
        </div>
      </div>
      <div className="card p-5"><h2 className="text-sm font-semibold">CRM source-of-truth architecture</h2><p className="mt-2 text-sm text-slate-600">Corivo Sales uses its own Supabase-backed data model as the system of record by default. A Zoho CRM adapter can be configured as an external system of record without coupling UI components to Zoho: a dedicated integration layer owns authentication, external IDs, duplicate detection, synchronization rules and sync history. Authoritative fields and local caches are defined in the integration layer. Zoho is not configured here, so all data remains local and no synchronization occurs.</p></div>

      <Modal open={!!configuring} onClose={() => setConfiguring(null)} title={`Configure ${configuring?.name ?? ''}`} footer={<><button className="btn-secondary" onClick={() => setConfiguring(null)}>Cancel</button><button className="btn-primary" onClick={save}>Save configuration</button></>}>
        <p className="mb-4 text-xs text-slate-500">Enter non-secret configuration only. Secrets belong in server-side environment variables and are never stored in the browser.</p>
        {['Base URL', 'Organization / tenant', 'Sync mode'].map((label) => <Field key={label} label={label} className="mb-3"><Input value={fields[label] ?? ''} onChange={(e) => setFields({ ...fields, [label]: e.target.value })} placeholder={label === 'Sync mode' ? 'One-way / Two-way' : ''} /></Field>)}
      </Modal>
    </>
  );
};
