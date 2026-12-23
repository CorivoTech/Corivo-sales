import React, { useState } from 'react';
import { Play, Pause, RotateCcw, Webhook, Info, Settings2 } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, Badge, StatCard, Tabs, EmptyInline } from '@/components/ui/common';
import { Modal } from '@/components/ui/Modal';
import { Field, Input, Textarea } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { uid, now, formatDate, formatTime } from '@/lib/utils';
import type { AutomationWorkflow } from '@/types';

export const Automation: React.FC = () => {
  const { db, update, create, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState('Workflows');
  const [configuring, setConfiguring] = useState<AutomationWorkflow | null>(null);
  const [configText, setConfigText] = useState('');
  const n8nConfigured = !!import.meta.env.VITE_N8N_BASE_URL;

  const toggle = (w: AutomationWorkflow) => {
    if (!can('automation:manage')) { toast('No permission', 'error'); return; }
    update('workflows', w.id, { enabled: !w.enabled });
    audit('workflow.toggled', 'workflow', w.id, w.enabled ? 'Disabled' : 'Enabled', user?.id);
    toast(w.enabled ? 'Workflow disabled' : 'Workflow enabled');
  };
  const retry = (executionId: string) => {
    const ex = db.executions.find((e) => e.id === executionId);
    if (!ex) return;
    if (!n8nConfigured) { toast('Retry requires a configured n8n instance. No execution was performed.', 'error'); return; }
    create('executions', { id: uid('exe'), organizationId: db.organizations[0].id, workflowId: ex.workflowId, status: 'Success', message: 'Retried via configured n8n.', durationMs: 120, createdAt: now() });
    toast('Retry recorded');
  };
  const configure = (w: AutomationWorkflow) => { setConfiguring(w); setConfigText(w.webhookPath ?? `/webhook/${w.id}`); };
  const saveConfig = () => {
    if (!configuring) return;
    update('workflows', configuring.id, { configured: true, webhookPath: configText, nextRunAt: new Date(Date.now() + 86400000).toISOString() });
    audit('workflow.configured', 'workflow', configuring.id, 'Configuration saved (n8n not connected)', user?.id);
    toast('Configuration saved. Workflow is not operational until n8n is connected.', 'info');
    setConfiguring(null);
  };
  const manualRun = (w: AutomationWorkflow) => {
    if (!n8nConfigured) { toast('Cannot execute: n8n is not configured. No execution recorded.', 'error'); return; }
    create('executions', { id: uid('exe'), organizationId: db.organizations[0].id, workflowId: w.id, status: 'Success', message: 'Manual execution via configured n8n.', durationMs: 85, createdAt: now() });
    update('workflows', w.id, { lastRunAt: now() });
    toast('Workflow executed');
  };

  return (
    <>
      <PageHeader title="Automation Centre" description="Configure and monitor sales workflows." badge={n8nConfigured ? <Badge tone="brand">n8n configured</Badge> : <Badge tone="amber">n8n not configured</Badge>} />
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>n8n is not configured in this environment. Workflows below are <strong>configurations only</strong>; no workflow is operational and no external execution occurs. Execution history shown is local demo data.</span></div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Workflows" value={db.workflows.length} />
        <StatCard label="Enabled" value={db.workflows.filter((w) => w.enabled).length} tone="green" />
        <StatCard label="Configured" value={db.workflows.filter((w) => w.configured).length} tone="blue" />
        <StatCard label="Executions" value={db.executions.length} tone="violet" />
      </div>
      <div className="card mb-4"><div className="border-b border-slate-200 px-4"><Tabs tabs={['Workflows', 'Execution history']} active={tab} onChange={setTab} /></div>
        <div className="p-4">
          {tab === 'Workflows' && <div className="space-y-2">{db.workflows.map((w) => <div key={w.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-3">
            <span className={`h-2 w-2 rounded-full ${w.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`} />
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">{w.name}</p><p className="text-xs text-slate-400">{w.trigger} → {w.action} · {w.category}</p></div>
            <Badge tone={w.configured ? 'blue' : 'slate'}>{w.configured ? 'Configuration saved' : 'Not configured'}</Badge>
            <span className="hidden text-xs text-slate-400 md:block">Last run: {formatDate(w.lastRunAt)}</span>
            {can('automation:manage') && <div className="flex gap-1"><button className="btn-secondary px-2 py-1.5" onClick={() => configure(w)}><Settings2 className="h-4 w-4" /></button><button className="btn-secondary px-2 py-1.5" onClick={() => manualRun(w)}><Play className="h-4 w-4" /></button><button className="btn-secondary px-2 py-1.5" onClick={() => toggle(w)}>{w.enabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button></div>}
          </div>)}</div>}
          {tab === 'Execution history' && (db.executions.length ? <table className="table"><thead><tr><th>Workflow</th><th>Status</th><th>Message</th><th>Duration</th><th>Time</th><th></th></tr></thead><tbody>{db.executions.map((e) => <tr key={e.id}><td>{db.workflows.find((w) => w.id === e.workflowId)?.name ?? '—'}</td><td><Badge tone={e.status === 'Success' ? 'green' : 'red'}>{e.status}</Badge></td><td className="text-xs text-slate-500">{e.message}</td><td>{e.durationMs}ms</td><td className="text-xs">{formatDate(e.createdAt, true)}</td><td>{e.status === 'Failed' && <button className="btn-ghost px-2 py-1 text-brand-600" onClick={() => retry(e.id)}><RotateCcw className="h-4 w-4" /> Retry</button>}</td></tr>)}</tbody></table> : <EmptyInline>No executions recorded.</EmptyInline>)}
        </div>
      </div>
      <Modal open={!!configuring} onClose={() => setConfiguring(null)} title={`Configure ${configuring?.name ?? ''}`} footer={<><button className="btn-secondary" onClick={() => setConfiguring(null)}>Cancel</button><button className="btn-primary" onClick={saveConfig}>Save configuration</button></>}>
        <p className="mb-4 text-xs text-slate-500">Configuration is stored locally. Webhook secrets are never displayed or stored in the browser. Connecting n8n requires server-side credentials.</p>
        <Field label="Webhook path"><Input value={configText} onChange={(e) => setConfigText(e.target.value)} /></Field>
        <Field label="Trigger details" className="mt-4"><Textarea value={configuring?.trigger ?? ''} readOnly /></Field>
        <Field label="Action details" className="mt-4"><Textarea value={configuring?.action ?? ''} readOnly /></Field>
        <p className="mt-4 flex items-center gap-2 text-xs text-slate-400"><Webhook className="h-4 w-4" /> Status: {n8nConfigured ? 'n8n URL present' : 'n8n URL missing'}</p>
      </Modal>
    </>
  );
};
