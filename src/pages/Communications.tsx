import React, { useState } from 'react';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Mail, Sparkles, Send, FileText, Info } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, Tabs } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import type { Communication } from '@/types';
import { uid, now, formatDate } from '@/lib/utils';
import { proposalTotal } from '@/services/analytics';

const schema = z.object({
  direction: z.enum(['Inbound', 'Outbound']), channel: z.enum(['Email', 'Call', 'Message']),
  subject: z.string().min(1, 'Subject is required'), body: z.string().min(1, 'Body is required'),
  from: z.string().min(1), to: z.string().min(1), leadId: z.string().optional(),
  contactId: z.string().optional(), opportunityId: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export const Communications: React.FC = () => {
  const { db, create, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState('History');
  const [formOpen, setFormOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const providerConfigured = !!import.meta.env.VITE_EMAIL_PROVIDER_CLIENT_ID && !!import.meta.env.VITE_EMAIL_PROVIDER_CLIENT_SECRET;

  const rows = db.communications;
  const openCompose = () => { reset({ direction: 'Outbound', channel: 'Email', subject: '', body: '', from: user?.email ?? '', to: '', leadId: '', contactId: '', opportunityId: '' }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const c: Communication = {
      id: uid('com'), organizationId: db.organizations[0].id, ...v,
      leadId: v.leadId || undefined, contactId: v.contactId || undefined, opportunityId: v.opportunityId || undefined,
      ownerId: user?.id ?? '', sentAt: now(), status: 'Draft', providerSent: false,
    };
    create('communications', c);
    audit('communication.drafted', 'communication', c.id, 'Communication logged locally (not sent)', user?.id);
    toast('Draft saved locally. No email was sent — no provider is configured.', 'info');
    setFormOpen(false);
  };

  const columns: Column<Communication>[] = [
    { key: 'subject', header: 'Subject', sortValue: (c) => c.subject, render: (c) => <div><p className="font-medium">{c.subject}</p><p className="line-clamp-1 text-xs text-slate-400">{c.body}</p></div> },
    { key: 'direction', header: 'Direction', render: (c) => <Badge tone={c.direction === 'Inbound' ? 'green' : 'blue'}>{c.direction}</Badge> },
    { key: 'to', header: 'Recipient', render: (c) => <span className="text-sm text-slate-500">{c.to}</span> },
    { key: 'linked', header: 'Linked to', render: (c) => <span className="text-xs text-slate-500">{db.leads.find((l) => l.id === c.leadId)?.firstName ?? db.contacts.find((x) => x.id === c.contactId)?.firstName ?? '—'}</span> },
    { key: 'status', header: 'Delivery', render: (c) => <Badge tone={c.providerSent ? 'green' : 'slate'}>{c.providerSent ? 'Sent via provider' : 'Logged locally'}</Badge> },
    { key: 'date', header: 'Date', sortValue: (c) => c.sentAt, render: (c) => <span className="text-sm text-slate-500">{formatDate(c.sentAt, true)}</span> },
  ];

  return (
    <>
      <PageHeader title="Email & Communication" description="Templates, drafts and a linked communication timeline." badge={<Badge tone="slate">{providerConfigured ? 'Provider configured' : 'No provider configured'}</Badge>}
        actions={<><button className="btn-secondary" onClick={() => setTemplateOpen(true)}><FileText className="h-4 w-4" /> Templates</button><button className="btn-primary" onClick={openCompose} disabled={!can('communications:send')}><Plus className="h-4 w-4" /> Compose</button></>} />
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>No email provider is configured in this environment. Drafts and logged communications are stored locally and are <strong>not sent</strong>. Configure credentials to enable delivery.</span></div>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <StatCard label="Communications" value={rows.length} />
        <StatCard label="Outbound" value={rows.filter((c) => c.direction === 'Outbound').length} tone="blue" />
        <StatCard label="Sent via provider" value={rows.filter((c) => c.providerSent).length} tone="green" />
      </div>
      <div className="card mb-4"><div className="border-b border-slate-200"><Tabs tabs={['History', 'Templates']} active={tab} onChange={setTab} /></div>
        <div className="p-4">{tab === 'History' ? <DataTable data={rows} columns={columns} rowKey={(c) => c.id} searchKeys={[(c) => c.subject, (c) => c.to, (c) => c.body]} searchPlaceholder="Search communications…" /> : <TemplateList db={db} onUse={(t) => { openCompose(); setTimeout(() => { setValue('subject', t.subject); setValue('body', t.body); }, 0); }} />}</div>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Compose communication" description="Drafts are saved locally; no email is sent without a configured provider." size="lg" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}><Send className="h-4 w-4" /> Save draft</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Direction"><Select {...register('direction')} options={[{ value: 'Outbound', label: 'Outbound' }, { value: 'Inbound', label: 'Inbound' }]} /></Field>
            <Field label="Channel"><Select {...register('channel')} options={[{ value: 'Email', label: 'Email' }, { value: 'Call', label: 'Call' }, { value: 'Message', label: 'Message' }]} /></Field>
            <Field label="From" required error={errors.from?.message}><Input {...register('from')} /></Field>
            <Field label="To" required error={errors.to?.message}><Input {...register('to')} /></Field>
            <Field label="Subject" required error={errors.subject?.message} className="md:col-span-2"><Input {...register('subject')} /></Field>
            <Field label="Related lead"><Select {...register('leadId')} options={db.leads.map((l) => ({ value: l.id, label: `${l.firstName} ${l.lastName} · ${l.company}` }))} placeholder="None" /></Field>
            <Field label="Related contact"><Select {...register('contactId')} options={db.contacts.map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` }))} placeholder="None" /></Field>
            <Field label="Related opportunity"><Select {...register('opportunityId')} options={db.opportunities.map((o) => ({ value: o.id, label: o.name }))} placeholder="None" /></Field>
          </FormGrid>
          <Field label="Body" required error={errors.body?.message}><Textarea {...register('body')} className="min-h-[180px]" /></Field>
          <div className="rounded-lg bg-slate-50 p-3"><p className="mb-2 flex items-center gap-2 text-sm font-medium"><Sparkles className="h-4 w-4 text-brand-600" /> AI draft</p><p className="text-xs text-slate-500">AI-assisted drafting requires a configured AI provider. No generated content is shown when unconfigured. Any generated draft would require human approval before sending.</p></div>
        </form>
      </Modal>
      <Modal open={templateOpen} onClose={() => setTemplateOpen(false)} title="Email templates" size="lg"><TemplateList db={db} onUse={(t) => { setTemplateOpen(false); openCompose(); setTimeout(() => { setValue('subject', t.subject); setValue('body', t.body); }, 0); }} /></Modal>
    </>
  );
};

const TemplateList: React.FC<{ db: ReturnType<typeof useData>['db']; onUse: (t: { subject: string; body: string }) => void }> = ({ db, onUse }) => db.emailTemplates.length ? (
  <div className="space-y-3">{db.emailTemplates.map((t) => <div key={t.id} className="rounded-lg border border-slate-200 p-4"><div className="flex items-center justify-between"><p className="text-sm font-semibold">{t.name}</p><Badge tone="slate">{t.category}</Badge></div><p className="mt-1 text-sm text-slate-500">{t.subject}</p><p className="mt-1 whitespace-pre-line text-xs text-slate-400">{t.body}</p><button className="btn-secondary mt-3 py-1.5" onClick={() => onUse(t)}>Use template</button></div>)}</div>
) : <p className="py-8 text-center text-sm text-slate-400">No templates configured.</p>;
