import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, RotateCcw, Trash2, Plus, ShieldCheck, Info } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PERMISSIONS, OPPORTUNITY_STAGES, LEAD_STATUSES, ACTIVITY_TYPES } from '@/types';
import type { Role } from '@/types';
import { ROLE_LABELS, ROLE_PERMISSIONS } from '@/auth/permissions';
import { PageHeader, Badge, StatCard, Tabs, EmptyInline } from '@/components/ui/common';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { formatDate, uid } from '@/lib/utils';

const SECTIONS = ['Organization', 'Users & roles', 'Permissions', 'Sales process', 'Templates', 'Localization', 'AI & integrations', 'Audit logs', 'Data'];

export const Settings: React.FC = () => {
  const { db, update, create, remove, resetDemo, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState('Organization');
  const [org, setOrg] = useState(db.organizations[0]);
  const [resetOpen, setResetOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateForm, setTemplateForm] = useState({ name: '', category: 'Outreach', subject: '', body: '' });
  const [deletingTemplate, setDeletingTemplate] = useState<string | null>(null);

  const saveOrg = () => {
    update('organizations', org.id, org);
    audit('org.updated', 'organization', org.id, 'Organization settings updated', user?.id);
    toast('Organization settings saved');
  };

  return (
    <>
      <PageHeader title="Settings" description="Administration and configuration for your workspace." badge={<Badge tone="brand">Admin</Badge>} />
      <div className="mb-4"><Tabs tabs={SECTIONS} active={tab} onChange={setTab} /></div>

      {tab === 'Organization' && <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="card p-5"><h2 className="text-sm font-semibold">Organization details</h2><div className="mt-4 grid gap-4 md:grid-cols-2">
          <Field label="Organization name"><Input value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} /></Field>
          <Field label="Domain"><Input value={org.domain} onChange={(e) => setOrg({ ...org, domain: e.target.value })} /></Field>
          <Field label="Currency"><Select value={org.currency} onChange={(e) => setOrg({ ...org, currency: e.target.value })} options={['USD', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD'].map((c) => ({ value: c, label: c }))} /></Field>
          <Field label="Timezone"><Select value={org.timezone} onChange={(e) => setOrg({ ...org, timezone: e.target.value })} options={['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Dubai', 'Asia/Singapore', 'Australia/Sydney'].map((c) => ({ value: c, label: c }))} /></Field>
        </div><button className="btn-primary mt-5" onClick={saveOrg} disabled={!can('org:manage')}><Save className="h-4 w-4" /> Save changes</button></div>
        <div className="card h-fit p-4"><p className="text-sm font-semibold">Environment</p><div className="mt-3 space-y-2 text-xs text-slate-500"><p>Data backend: <Badge tone="brand">{import.meta.env.VITE_DATA_BACKEND === 'supabase' ? 'Supabase' : 'Local demo'}</Badge></p><p>Users: {db.users.length}</p><p>Organizations: {db.organizations.length}</p><p className="flex items-start gap-1"><Info className="mt-0.5 h-3 w-3" /> Demo environment — all records are fictional.</p></div></div>
      </div>}

      {tab === 'Users & roles' && <div className="card overflow-hidden"><table className="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th></th></tr></thead><tbody>{db.users.map((u) => <tr key={u.id}><td className="font-medium">{u.firstName} {u.lastName}</td><td className="text-xs">{u.email}</td><td><Badge tone="slate">{ROLE_LABELS[u.role]}</Badge></td><td><Badge tone={u.active ? 'green' : 'slate'}>{u.active ? 'Active' : 'Inactive'}</Badge></td><td className="text-xs">{formatDate(u.joinedAt)}</td><td><button className="btn-ghost px-2 py-1 text-brand-600" onClick={() => update('users', u.id, { active: !u.active })}>{u.active ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody></table><div className="border-t border-slate-200 p-3"><button className="btn-secondary" onClick={() => navigate('/team')}>Manage team →</button></div></div>}

      {tab === 'Permissions' && <div className="card overflow-hidden"><p className="border-b border-slate-200 px-5 py-3 text-sm text-slate-500">Centralized role → permission matrix. Backend operations enforce the same rules.</p><div className="scrollbar-thin overflow-x-auto"><table className="table"><thead><tr><th className="sticky left-0 bg-slate-50">Permission</th>{(Object.keys(ROLE_LABELS) as Role[]).map((r) => <th key={r} className="text-center text-[10px]">{ROLE_LABELS[r].split(' ')[0]}</th>)}</tr></thead><tbody>{PERMISSIONS.map((p) => <tr key={p}><td className="sticky left-0 bg-white font-mono text-xs">{p}</td>{(Object.keys(ROLE_LABELS) as Role[]).map((r) => <td key={r} className="text-center">{ROLE_PERMISSIONS[r].includes(p) ? <ShieldCheck className="mx-auto h-4 w-4 text-emerald-600" /> : <span className="text-slate-300">—</span>}</td>)}</tr>)}</tbody></table></div></div>}

      {tab === 'Sales process' && <div className="grid gap-5 lg:grid-cols-3">
        {[['Opportunity stages', OPPORTUNITY_STAGES], ['Lead statuses', LEAD_STATUSES], ['Activity types', ACTIVITY_TYPES]].map(([title, list]) => <div key={title as string} className="card p-4"><p className="text-sm font-semibold">{title as string}</p><div className="mt-3 space-y-1">{(list as readonly string[]).map((s, i) => <div key={s} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"><span>{i + 1}. {s}</span></div>)}</div><p className="mt-3 text-xs text-slate-400">Configured in code; editable via migrations in a production deployment.</p></div>)}
      </div>}

      {tab === 'Templates' && <div className="card p-5"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Email templates</h2><button className="btn-primary py-1.5" onClick={() => setTemplateOpen(true)}><Plus className="h-4 w-4" /> Add template</button></div><div className="mt-4 space-y-2">{db.emailTemplates.map((t) => <div key={t.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{t.name} <Badge tone="slate">{t.category}</Badge></p><p className="truncate text-xs text-slate-400">{t.subject}</p></div><button className="btn-ghost px-2 py-1 text-red-500" onClick={() => setDeletingTemplate(t.id)}><Trash2 className="h-4 w-4" /></button></div>)}{!db.emailTemplates.length && <EmptyInline>No templates configured.</EmptyInline>}</div></div>}

      {tab === 'Localization' && <div className="card p-5"><h2 className="text-sm font-semibold">Currency & timezone</h2><p className="mt-1 text-sm text-slate-500">Defaults for proposals, reports and meeting times. Edit these in Organization settings.</p><div className="mt-4 grid gap-4 md:grid-cols-2"><Field label="Default currency"><Input value={org.currency} readOnly /></Field><Field label="Default timezone"><Input value={org.timezone} readOnly /></Field></div></div>}

      {tab === 'AI & integrations' && <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5"><h2 className="text-sm font-semibold">AI settings</h2><p className="mt-2 text-sm text-slate-500">No AI provider is configured. Set VITE_AI_PROVIDER and VITE_AI_API_KEY in your environment to enable provider-backed features.</p><Badge tone="amber" className="mt-3">Unconfigured</Badge></div>
        <div className="card p-5"><h2 className="text-sm font-semibold">Automation & integrations</h2><p className="mt-2 text-sm text-slate-500">n8n, Zoho CRM, Outlook, Teams, calendar and telephony adapters are present but unconfigured in this environment.</p><div className="mt-3 flex gap-2"><button className="btn-secondary" onClick={() => navigate('/automation')}>Automation</button><button className="btn-secondary" onClick={() => navigate('/integrations')}>Integrations</button></div></div>
      </div>}

      {tab === 'Audit logs' && <div className="card overflow-hidden"><table className="table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead><tbody>{db.auditLogs.slice(0, 100).map((l) => <tr key={l.id}><td className="text-xs">{formatDate(l.createdAt, true)}</td><td className="text-xs">{db.users.find((u) => u.id === l.actorId)?.firstName ?? l.actorId}</td><td className="font-mono text-xs">{l.action}</td><td className="text-xs">{l.entity}</td><td className="text-xs text-slate-500">{l.details}</td></tr>)}</tbody></table>{!db.auditLogs.length && <EmptyInline>No audit events yet. Actions you take will appear here.</EmptyInline>}</div>}

      {tab === 'Data' && <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5"><h2 className="text-sm font-semibold">Demo data</h2><p className="mt-2 text-sm text-slate-500">This workspace contains fictional demonstration data. Resetting restores all demo records and clears changes you have made.</p><button className="btn-danger mt-4" onClick={() => setResetOpen(true)}><RotateCcw className="h-4 w-4" /> Reset demo data</button></div>
        <div className="card p-5"><h2 className="text-sm font-semibold">Record counts</h2><div className="mt-3 grid grid-cols-2 gap-2">{[['Leads', db.leads.length], ['Contacts', db.contacts.length], ['Companies', db.companies.length], ['Opportunities', db.opportunities.length], ['Activities', db.activities.length], ['Meetings', db.meetings.length], ['Proposals', db.proposals.length], ['Campaigns', db.campaigns.length]].map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xl font-bold">{v}</p><p className="text-xs text-slate-400">{k}</p></div>)}</div></div>
      </div>}

      <Modal open={templateOpen} onClose={() => setTemplateOpen(false)} title="Add email template" footer={<><button className="btn-secondary" onClick={() => setTemplateOpen(false)}>Cancel</button><button className="btn-primary" onClick={() => { create('emailTemplates', { id: uid('et'), organizationId: db.organizations[0].id, ...templateForm }); audit('template.created', 'email_template', 'template', 'Template created', user?.id); toast('Template created'); setTemplateOpen(false); setTemplateForm({ name: '', category: 'Outreach', subject: '', body: '' }); }}>Create</button></>}>
        <div className="space-y-3"><Field label="Name"><Input value={templateForm.name} onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })} /></Field><Field label="Category"><Select value={templateForm.category} onChange={(e) => setTemplateForm({ ...templateForm, category: e.target.value })} options={['Outreach', 'Follow-up', 'Meetings', 'Proposal'].map((c) => ({ value: c, label: c }))} /></Field><Field label="Subject"><Input value={templateForm.subject} onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })} /></Field><Field label="Body"><Textarea value={templateForm.body} onChange={(e) => setTemplateForm({ ...templateForm, body: e.target.value })} /></Field></div>
      </Modal>
      <ConfirmDialog open={!!deletingTemplate} onClose={() => setDeletingTemplate(null)} onConfirm={() => deletingTemplate && remove('emailTemplates', deletingTemplate)} title="Delete template" message="Delete this email template?" confirmLabel="Delete" danger />
      <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={() => { resetDemo(); toast('Demo data restored'); navigate('/'); }} title="Reset demo data" message="This clears all your changes and restores the original fictional demo records. Continue?" confirmLabel="Reset" danger />
    </>
  );
};
