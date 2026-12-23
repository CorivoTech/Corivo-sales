import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Eye, Trash2, Mail, Phone, Building2, ClipboardList } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, Avatar, EmptyInline, StatCard, Tabs } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import type { Contact } from '@/types';
import { uid, now, formatDate } from '@/lib/utils';
import { scopedContacts } from '@/services/scope';

const schema = z.object({
  firstName: z.string().min(1, 'First name is required'), lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email'), phone: z.string().optional(), jobTitle: z.string().optional(),
  department: z.string().optional(), companyId: z.string().optional(), linkedin: z.string().optional(),
  location: z.string().optional(), ownerId: z.string().min(1, 'Select an owner'),
  relationshipStatus: z.string().min(1), notes: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export const Contacts: React.FC = () => {
  const { db, create, update, remove, audit } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [viewing, setViewing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [tab, setTab] = useState('Overview');

  const rows = scopedContacts(db, user);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (params.get('new') === '1') { openCreate(); setParams({}, { replace: true }); }
  }, [params]);

  const openCreate = () => {
    setEditing(null);
    reset({ firstName: '', lastName: '', email: '', phone: '', jobTitle: '', department: '', companyId: '', linkedin: '', location: '', ownerId: user?.id ?? '', relationshipStatus: 'New', notes: '' });
    setFormOpen(true);
  };
  const openEdit = (c: Contact) => {
    setEditing(c);
    reset({ ...c, companyId: c.companyId ?? '', ownerId: c.ownerId });
    setFormOpen(true);
  };
  const submit = (v: FormValues) => {
    const company = db.companies.find((c) => c.id === v.companyId);
    const data = { ...v, company: company?.name ?? '', companyId: v.companyId || undefined, updatedAt: now() };
    if (editing) { update('contacts', editing.id, data); audit('contact.updated', 'contact', editing.id, 'Contact updated', user?.id); toast('Contact updated'); }
    else {
      const c: Contact = { id: uid('con'), organizationId: db.organizations[0].id, ...data, tags: [], createdAt: now(), updatedAt: now() } as Contact;
      create('contacts', c); audit('contact.created', 'contact', c.id, 'Contact created', user?.id); toast('Contact created');
    }
    setFormOpen(false);
  };

  const columns: Column<Contact>[] = [
    { key: 'name', header: 'Contact', sortValue: (c) => c.firstName, render: (c) => <div className="flex items-center gap-2"><Avatar first={c.firstName} last={c.lastName} color="#8b5cf6" size="sm" /><div><p className="font-medium">{c.firstName} {c.lastName}</p><p className="text-xs text-slate-400">{c.email}</p></div></div> },
    { key: 'title', header: 'Job title', render: (c) => <span className="text-sm text-slate-600">{c.jobTitle || '—'}</span> },
    { key: 'company', header: 'Company', sortValue: (c) => c.company, render: (c) => <span className="text-sm">{c.company || '—'}</span> },
    { key: 'relationship', header: 'Relationship', render: (c) => <Badge tone={c.relationshipStatus === 'Champion' ? 'green' : 'slate'}>{c.relationshipStatus}</Badge> },
    { key: 'owner', header: 'Owner', render: (c) => <span className="text-sm text-slate-500">{db.users.find((u) => u.id === c.ownerId)?.firstName ?? '—'}</span> },
    { key: 'actions', header: '', render: (c) => <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-brand-600" onClick={(e) => { e.stopPropagation(); setViewing(c); setTab('Overview'); }}><Eye className="h-4 w-4" /></button>{can('contacts:edit') && <button className="btn-ghost px-2 py-1" onClick={(e) => { e.stopPropagation(); openEdit(c); }}>Edit</button>}{can('contacts:delete') && <button className="btn-ghost px-2 py-1 text-red-500" onClick={(e) => { e.stopPropagation(); setDeleting(c); }}><Trash2 className="h-4 w-4" /></button>}</div>, className: 'w-32' },
  ];

  return (
    <>
      <PageHeader title="Contacts" description="People, relationships and communication history." badge={<Badge tone="brand">{rows.length} contacts</Badge>} actions={can('contacts:create') && <button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> Add contact</button>} />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <StatCard label="Total contacts" value={rows.length} />
        <StatCard label="Champions" value={rows.filter((c) => c.relationshipStatus === 'Champion').length} tone="green" />
        <StatCard label="Decision makers" value={rows.filter((c) => c.relationshipStatus === 'Decision Maker').length} tone="violet" />
      </div>
      <DataTable data={rows} columns={columns} rowKey={(c) => c.id} searchKeys={[(c) => `${c.firstName} ${c.lastName}`, (c) => c.email, (c) => c.company]} searchPlaceholder="Search contacts…" onRowClick={(c) => { setViewing(c); setTab('Overview'); }} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit contact' : 'Add contact'} size="lg" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Create'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="First name" required error={errors.firstName?.message}><Input {...register('firstName')} /></Field>
            <Field label="Last name" required error={errors.lastName?.message}><Input {...register('lastName')} /></Field>
            <Field label="Email" required error={errors.email?.message}><Input type="email" {...register('email')} /></Field>
            <Field label="Phone"><Input {...register('phone')} /></Field>
            <Field label="Job title"><Input {...register('jobTitle')} /></Field>
            <Field label="Department"><Input {...register('department')} /></Field>
            <Field label="Company"><Select {...register('companyId')} options={db.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="No company" /></Field>
            <Field label="Owner" required error={errors.ownerId?.message}><Select {...register('ownerId')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} /></Field>
            <Field label="Relationship status"><Select {...register('relationshipStatus')} options={['New', 'Engaged', 'Champion', 'Decision Maker', 'Inactive'].map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Location"><Input {...register('location')} /></Field>
            <Field label="LinkedIn" className="md:col-span-2"><Input {...register('linkedin')} /></Field>
          </FormGrid>
          <Field label="Notes"><Textarea {...register('notes')} /></Field>
        </form>
      </Modal>

      {viewing && <Modal open onClose={() => setViewing(null)} title={`${viewing.firstName} ${viewing.lastName}`} description={`${viewing.jobTitle || 'Contact'} · ${viewing.company || 'No company'}`} size="lg" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button>{can('contacts:edit') && <button className="btn-primary" onClick={() => { openEdit(viewing); setViewing(null); }}>Edit</button>}</>}>
        <Tabs tabs={['Overview', 'Communication', 'Activities']} active={tab} onChange={setTab} />
        <div className="pt-5">
          {tab === 'Overview' && <div className="grid gap-4 md:grid-cols-2">{[['Email', viewing.email], ['Phone', viewing.phone], ['Job title', viewing.jobTitle], ['Department', viewing.department], ['Company', viewing.company], ['Location', viewing.location], ['Relationship', viewing.relationshipStatus], ['Owner', db.users.find((u) => u.id === viewing.ownerId)?.firstName ?? '—'], ['LinkedIn', viewing.linkedin], ['Added', formatDate(viewing.createdAt)]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="break-all text-sm font-medium">{v || '—'}</p></div>)}</div>}
          {tab === 'Communication' && <ContactComm id={viewing.id} db={db} />}
          {tab === 'Activities' && <ContactActivities id={viewing.id} db={db} />}
        </div>
      </Modal>}

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('contacts', deleting.id)} title="Delete contact" message={`Delete ${deleting?.firstName} ${deleting?.lastName}?`} confirmLabel="Delete" danger />
    </>
  );
};

const ContactComm: React.FC<{ id: string; db: ReturnType<typeof useData>['db'] }> = ({ id, db }) => {
  const rows = db.communications.filter((c) => c.contactId === id);
  return rows.length ? <div className="space-y-2">{rows.map((c) => <div key={c.id} className="rounded-lg border border-slate-100 p-3"><p className="text-sm font-medium">{c.subject}</p><p className="text-xs text-slate-400">{c.channel} · {c.direction} · {formatDate(c.sentAt)}</p><p className="mt-1 text-sm text-slate-600">{c.body}</p></div>)}</div> : <EmptyInline>No communication history logged.</EmptyInline>;
};
const ContactActivities: React.FC<{ id: string; db: ReturnType<typeof useData>['db'] }> = ({ id, db }) => {
  const rows = db.activities.filter((a) => a.contactId === id);
  return rows.length ? <div className="space-y-2">{rows.map((a) => <div key={a.id} className="flex justify-between rounded-lg border border-slate-100 p-3"><span className="text-sm font-medium">{a.title}</span><Badge tone={a.status === 'Completed' ? 'green' : 'amber'}>{a.status}</Badge></div>)}</div> : <EmptyInline>No activities linked.</EmptyInline>;
};
