import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  Plus, Upload, Download, Trash2, Copy, UserCheck, Archive, Eye, Sparkles, X,
  Mail, Phone, Building2, CalendarDays, StickyNote, ClipboardList, FileText, AlertTriangle, Target,
} from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid, SectionTitle } from '@/components/ui/Form';
import { PageHeader, Badge, Avatar, Tabs, EmptyInline, StatCard, ProgressBar } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { LEAD_STATUSES, LEAD_TEMPERATURES, PRIORITIES } from '@/types';
import type { Lead, LeadStatus, LeadTemperature, Priority, LeadScore, Opportunity } from '@/types';
import { uid, now, formatCurrency, formatDate, downloadCSV, parseCSV, clamp } from '@/lib/utils';
import { scopedLeads } from '@/services/scope';

const leadSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  jobTitle: z.string().optional(),
  company: z.string().min(1, 'Company is required'),
  website: z.string().optional(),
  industry: z.string().optional(),
  country: z.string().optional(),
  city: z.string().optional(),
  linkedin: z.string().optional(),
  sourceId: z.string().min(1, 'Select a source'),
  assignedTo: z.string().optional(),
  status: z.enum(LEAD_STATUSES),
  temperature: z.enum(LEAD_TEMPERATURES),
  priority: z.enum(PRIORITIES),
  estimatedValue: z.coerce.number().min(0, 'Value must be positive'),
  expectedConversionDate: z.string().optional(),
  nextFollowUpDate: z.string().optional(),
  description: z.string().optional(),
});
type LeadFormValues = z.infer<typeof leadSchema>;

const emptyForm: LeadFormValues = {
  firstName: '', lastName: '', email: '', phone: '', jobTitle: '', company: '', website: '', industry: '',
  country: '', city: '', linkedin: '', sourceId: '', assignedTo: '', status: 'New',
  temperature: 'Warm', priority: 'Medium', estimatedValue: 0, expectedConversionDate: '',
  nextFollowUpDate: '', description: '',
};

function defaultScore(): LeadScore {
  return {
    businessFit: 12, budget: 10, authority: 10, need: 12, timeline: 10, engagement: 8, companySuitability: 12,
    total: 74, overridden: false, source: 'system',
    explanation: 'Baseline advisory score. Adjust qualification signals to refine.',
  };
}

export const Leads: React.FC = () => {
  const { db, create, update, remove, audit, notify } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState('');
  const [tempFilter, setTempFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Lead | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = db.leads.find((l) => l.id === viewingId) ?? null;
  const setViewing = (l: Lead | null) => setViewingId(l?.id ?? null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignTo, setAssignTo] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const allLeads = scopedLeads(db, user);
  const rows = useMemo(() => allLeads.filter((l) =>
    (!statusFilter || l.status === statusFilter) &&
    (!tempFilter || l.temperature === tempFilter) &&
    (!ownerFilter || l.assignedTo === ownerFilter)), [allLeads, statusFilter, tempFilter, ownerFilter]);

  useEffect(() => {
    const viewId = params.get('view');
    if (viewId) { const l = db.leads.find((x) => x.id === viewId); if (l) { setViewing(l); setParams({}, { replace: true }); } }
    if (params.get('new') === '1') { setEditing(null); setFormOpen(true); setParams({}, { replace: true }); }
  }, [params, db.leads, setParams]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<LeadFormValues>({ resolver: zodResolver(leadSchema), defaultValues: emptyForm });

  const openCreate = () => { setEditing(null); reset({ ...emptyForm, sourceId: db.leadSources[0]?.id ?? '', assignedTo: user?.id ?? '' }); setFormOpen(true); };
  const openEdit = (l: Lead) => { setEditing(l); reset({ ...emptyForm, ...l, sourceId: l.sourceId, expectedConversionDate: l.expectedConversionDate ? l.expectedConversionDate.slice(0, 10) : '', nextFollowUpDate: l.nextFollowUpDate ? l.nextFollowUpDate.slice(0, 10) : '' }); setFormOpen(true); };

  const submit = (v: LeadFormValues) => {
    const payload: Partial<Lead> = {
      ...v,
      email: v.email.trim(), company: v.company.trim(),
      estimatedValue: Number(v.estimatedValue) || 0,
      expectedConversionDate: v.expectedConversionDate ? new Date(v.expectedConversionDate).toISOString() : '',
      nextFollowUpDate: v.nextFollowUpDate ? new Date(v.nextFollowUpDate).toISOString() : '',
      updatedAt: now(),
    };
    if (editing) {
      update('leads', editing.id, payload);
      audit('lead.updated', 'lead', editing.id, `Updated lead ${v.firstName} ${v.lastName}`, user?.id);
      toast('Lead updated');
    } else {
      const lead: Lead = {
        id: uid('led'), organizationId: db.organizations[0].id, leadId: `LD-${Date.now().toString().slice(-6)}`,
        ...(payload as Required<Pick<Lead, 'firstName' | 'lastName' | 'email' | 'company' | 'sourceId' | 'status' | 'temperature' | 'priority'>>),
        phone: v.phone ?? '', alternatePhone: '', jobTitle: v.jobTitle ?? '', website: v.website ?? '',
        industry: v.industry ?? '', companySize: '', country: v.country ?? '', state: '', city: v.city ?? '',
        address: '', linkedin: v.linkedin ?? '', campaignId: undefined,
        assignedTo: v.assignedTo || undefined, estimatedValue: Number(v.estimatedValue) || 0,
        expectedConversionDate: payload.expectedConversionDate ?? '', lastContactedDate: undefined,
        nextFollowUpDate: payload.nextFollowUpDate ?? '', description: v.description ?? '', tags: [],
        score: defaultScore(), createdBy: user?.id ?? '', createdAt: now(), updatedAt: now(), archived: false,
      } as Lead;
      create('leads', lead);
      audit('lead.created', 'lead', lead.id, `Created lead ${v.firstName} ${v.lastName}`, user?.id);
      if (lead.assignedTo) notify(lead.assignedTo, 'lead_assignment', 'New lead assigned', `${v.firstName} ${v.lastName} was assigned to you.`, '/leads');
      toast('Lead created');
    }
    setFormOpen(false);
  };

  const duplicateCount = useMemo(() => {
    if (!formOpen) return 0;
    const first = (document.querySelector('input[name="firstName"]') as HTMLInputElement)?.value?.toLowerCase() ?? '';
    const email = (document.querySelector('input[name="email"]') as HTMLInputElement)?.value?.toLowerCase() ?? '';
    if (!first && !email) return 0;
    return db.leads.filter((l) => l.id !== editing?.id && (l.email.toLowerCase() === email || l.firstName.toLowerCase() === first)).length;
  }, [formOpen, db.leads, editing]);

  const doDelete = (l: Lead) => {
    remove('leads', l.id);
    audit('lead.deleted', 'lead', l.id, `Deleted lead ${l.firstName} ${l.lastName}`, user?.id);
    toast('Lead deleted', 'info');
  };

  const toggleSelect = (id: string) => setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const bulkAssign = () => {
    if (!assignTo || !selected.size) return;
    selected.forEach((id) => update('leads', id, { assignedTo: assignTo, updatedAt: now() }));
    audit('lead.bulk_assigned', 'lead', 'bulk', `${selected.size} leads reassigned`, user?.id);
    notify(assignTo, 'lead_reassignment', 'Leads assigned to you', `${selected.size} leads were assigned to you.`, '/leads');
    toast(`${selected.size} leads assigned`);
    setSelected(new Set()); setAssignOpen(false);
  };
  const bulkArchive = () => {
    selected.forEach((id) => update('leads', id, { archived: true, updatedAt: now() }));
    audit('lead.bulk_archived', 'lead', 'bulk', `${selected.size} leads archived`, user?.id);
    toast(`${selected.size} leads archived`, 'info'); setSelected(new Set());
  };

  const exportCSV = () => downloadCSV('corivo-leads.csv', rows.map((l) => ({
    ID: l.leadId, FirstName: l.firstName, LastName: l.lastName, Email: l.email, Phone: l.phone,
    Company: l.company, Status: l.status, Temperature: l.temperature, Priority: l.priority,
    Source: db.leadSources.find((s) => s.id === l.sourceId)?.name ?? '', Value: l.estimatedValue,
    Owner: db.users.find((u) => u.id === l.assignedTo)?.email ?? '', Created: l.createdAt,
  })));

  const doImport = () => {
    const parsed = parseCSV(importText);
    if (!parsed.length) { toast('No rows found in CSV', 'error'); return; }
    let count = 0;
    const seenEmails = new Set(db.leads.map((l) => l.email.toLowerCase()).filter(Boolean));
    parsed.forEach((r) => {
      const email = (r['Email'] ?? r['email'] ?? '').trim();
      const first = (r['FirstName'] ?? r['first_name'] ?? r['First name'] ?? 'unknown').trim();
      const last = (r['LastName'] ?? r['last_name'] ?? r['Last name'] ?? '').trim();
      if (!email && !first) return;
      if (email && seenEmails.has(email.toLowerCase())) return; // duplicate guard, including within the same file
      if (email) seenEmails.add(email.toLowerCase());
      const lead: Lead = {
        id: uid('led'), organizationId: db.organizations[0].id, leadId: `LD-${Date.now().toString().slice(-6)}-${count}`,
        firstName: first, lastName: last, email, phone: r['Phone'] ?? r['phone'] ?? '', alternatePhone: '',
        jobTitle: r['JobTitle'] ?? r['job title'] ?? '', company: r['Company'] ?? r['company'] ?? 'Imported',
        website: r['Website'] ?? '', industry: r['Industry'] ?? '', companySize: '', country: r['Country'] ?? '',
        state: '', city: r['City'] ?? '', address: '', linkedin: '', sourceId: db.leadSources[0]?.id ?? '',
        assignedTo: user?.id, status: 'New', temperature: 'Warm', priority: 'Medium',
        estimatedValue: Number(r['Value'] ?? r['EstimatedValue'] ?? 0) || 0, expectedConversionDate: '',
        lastContactedDate: undefined, nextFollowUpDate: '', description: 'Imported via CSV.', tags: ['Imported'],
        score: defaultScore(), createdBy: user?.id ?? '', createdAt: now(), updatedAt: now(), archived: false,
      } as Lead;
      create('leads', lead); count++;
    });
    audit('lead.import', 'lead', 'bulk', `${count} leads imported`, user?.id);
    toast(`${count} leads imported (duplicates skipped)`);
    setImportOpen(false); setImportText('');
  };

  const columns: Column<Lead>[] = [
    { key: 'select', header: <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))} aria-label="Select all" />, render: (l) => <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggleSelect(l.id)} aria-label={`Select ${l.firstName}`} />, className: 'w-10' },
    { key: 'name', header: 'Lead', sortValue: (l) => l.firstName, render: (l) => <div className="flex items-center gap-2"><Avatar first={l.firstName} last={l.lastName} color="#6366f1" size="sm" /><div><p className="font-medium text-slate-800">{l.firstName} {l.lastName}</p><p className="text-xs text-slate-400">{l.email}</p></div></div> },
    { key: 'company', header: 'Company', sortValue: (l) => l.company, render: (l) => <span className="text-sm">{l.company}</span> },
    { key: 'source', header: 'Source', render: (l) => <span className="text-sm text-slate-500">{db.leadSources.find((s) => s.id === l.sourceId)?.name ?? '—'}</span> },
    { key: 'status', header: 'Status', sortValue: (l) => l.status, render: (l) => <Badge tone={l.status === 'Qualified' ? 'green' : l.status === 'New' ? 'blue' : l.status === 'Lost' || l.status === 'Unqualified' ? 'red' : 'slate'}>{l.status}</Badge> },
    { key: 'temp', header: 'Temp', render: (l) => <Badge tone={l.temperature === 'Hot' ? 'red' : l.temperature === 'Warm' ? 'amber' : 'blue'}>{l.temperature}</Badge> },
    { key: 'value', header: 'Est. Value', sortValue: (l) => l.estimatedValue, render: (l) => <span className="font-medium">{formatCurrency(l.estimatedValue)}</span> },
    { key: 'owner', header: 'Owner', render: (l) => <span className="text-sm text-slate-500">{db.users.find((u) => u.id === l.assignedTo)?.firstName ?? 'Unassigned'}</span> },
    { key: 'next', header: 'Next follow-up', sortValue: (l) => l.nextFollowUpDate ?? '', render: (l) => <span className="text-sm text-slate-500">{formatDate(l.nextFollowUpDate)}</span> },
    { key: 'actions', header: '', render: (l) => <button className="btn-ghost px-2 py-1 text-brand-600" onClick={(e) => { e.stopPropagation(); setViewing(l); }}><Eye className="h-4 w-4" /></button>, className: 'w-12' },
  ];

  return (
    <>
      <PageHeader title="Leads" description="Capture, qualify, assign and manage every prospect." badge={<Badge tone="brand">{allLeads.length} leads</Badge>}
        actions={<>
          <button className="btn-secondary" onClick={() => setImportOpen(true)} disabled={!can('leads:import')}><Upload className="h-4 w-4" /> Import</button>
          <button className="btn-secondary" onClick={exportCSV} disabled={!can('leads:export')}><Download className="h-4 w-4" /> Export</button>
          <button className="btn-primary" onClick={openCreate} disabled={!can('leads:create')}><Plus className="h-4 w-4" /> Add lead</button>
        </>} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total" value={allLeads.length} />
        <StatCard label="New" value={allLeads.filter((l) => l.status === 'New').length} tone="blue" />
        <StatCard label="Qualified" value={allLeads.filter((l) => l.status === 'Qualified').length} tone="green" />
        <StatCard label="Hot" value={allLeads.filter((l) => l.temperature === 'Hot').length} tone="red" />
      </div>

      {selected.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
          <span className="text-sm font-medium text-brand-800">{selected.size} selected</span>
          <button className="btn-secondary" onClick={() => setAssignOpen(true)} disabled={!can('leads:assign')}><UserCheck className="h-4 w-4" /> Assign</button>
          <button className="btn-secondary" onClick={bulkArchive}><Archive className="h-4 w-4" /> Archive</button>
          <button className="btn-ghost text-red-600" onClick={() => { selected.forEach((id) => remove('leads', id)); setSelected(new Set()); }} disabled={!can('leads:delete')}><Trash2 className="h-4 w-4" /> Delete</button>
          <button className="btn-ghost ml-auto" onClick={() => setSelected(new Set())}><X className="h-4 w-4" /> Clear</button>
        </div>
      )}

      <DataTable
        data={rows} columns={columns} rowKey={(l) => l.id} pageSize={10}
        searchKeys={[(l) => `${l.firstName} ${l.lastName}`, (l) => l.email, (l) => l.company]}
        searchPlaceholder="Search leads by name, email or company…"
        onRowClick={(l) => setViewing(l)}
        filters={<>
          <select className="input w-auto py-1.5 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All statuses</option>{LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <select className="input w-auto py-1.5 text-sm" value={tempFilter} onChange={(e) => setTempFilter(e.target.value)}><option value="">All temperatures</option>{LEAD_TEMPERATURES.map((s) => <option key={s}>{s}</option>)}</select>
          <select className="input w-auto py-1.5 text-sm" value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)}><option value="">All owners</option>{db.users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}</select>
        </>}
      />

      {/* Create / edit */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit lead' : 'Add new lead'} description="Fields marked * are required." size="xl"
        footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save changes' : 'Create lead'}</button></>}>
        <form onSubmit={handleSubmit(submit)}>
          <SectionTitle>Personal & contact</SectionTitle>
          <FormGrid>
            <Field label="First name" required error={errors.firstName?.message}><Input {...register('firstName')} /></Field>
            <Field label="Last name" required error={errors.lastName?.message}><Input {...register('lastName')} /></Field>
            <Field label="Email" required error={errors.email?.message}><Input type="email" {...register('email')} /></Field>
            <Field label="Phone"><Input {...register('phone')} /></Field>
            <Field label="Job title"><Input {...register('jobTitle')} /></Field>
            <Field label="LinkedIn"><Input {...register('linkedin')} placeholder="https://linkedin.com/in/…" /></Field>
          </FormGrid>
          <SectionTitle>Company & source</SectionTitle>
          <FormGrid>
            <Field label="Company" required error={errors.company?.message}><Input {...register('company')} /></Field>
            <Field label="Website"><Input {...register('website')} /></Field>
            <Field label="Industry"><Input {...register('industry')} /></Field>
            <Field label="Country"><Input {...register('country')} /></Field>
            <Field label="City"><Input {...register('city')} /></Field>
            <Field label="Lead source" required error={errors.sourceId?.message}><Select {...register('sourceId')} options={db.leadSources.map((s) => ({ value: s.id, label: s.name }))} placeholder="Select a source" /></Field>
          </FormGrid>
          <SectionTitle>Management</SectionTitle>
          <FormGrid cols={3}>
            <Field label="Status"><Select {...register('status')} options={LEAD_STATUSES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Temperature"><Select {...register('temperature')} options={LEAD_TEMPERATURES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Priority"><Select {...register('priority')} options={PRIORITIES.map((s) => ({ value: s, label: s }))} /></Field>
            <Field label="Assigned to"><Select {...register('assignedTo')} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} placeholder="Unassigned" /></Field>
            <Field label="Estimated value" error={errors.estimatedValue?.message}><Input type="number" min={0} {...register('estimatedValue')} /></Field>
            <Field label="Expected conversion"><Input type="date" {...register('expectedConversionDate')} /></Field>
            <Field label="Next follow-up"><Input type="date" {...register('nextFollowUpDate')} /></Field>
          </FormGrid>
          <Field label="Description" className="mt-4"><Textarea {...register('description')} /></Field>
          {duplicateCount > 0 && <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700"><AlertTriangle className="h-4 w-4" /> {duplicateCount} possible duplicate lead(s) detected with this name or email.</p>}
        </form>
      </Modal>

      {/* Detail view */}
      <LeadDetail lead={viewing} onClose={() => setViewing(null)} onEdit={() => { if (viewing) { const current = viewing; setViewing(null); openEdit(current); } }} canEdit={can('leads:edit')}
        db={db} update={update} create={create} notify={notify} audit={audit} user={user}
        onConverted={() => { setViewing(null); toast('Lead converted into an opportunity'); }} />

      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign leads" size="sm" footer={<><button className="btn-secondary" onClick={() => setAssignOpen(false)}>Cancel</button><button className="btn-primary" onClick={bulkAssign}>Assign {selected.size} leads</button></>}>
        <Field label="Assign to"><Select value={assignTo} onChange={(e) => setAssignTo(e.target.value)} options={db.users.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} placeholder="Select employee" /></Field>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={() => deleteTarget && doDelete(deleteTarget)} title="Delete lead" message={`Delete ${deleteTarget?.firstName} ${deleteTarget?.lastName}? This cannot be undone.`} confirmLabel="Delete" danger />

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import leads from CSV" description="Expected headers: FirstName, LastName, Email, Company, Phone, Value" footer={<><button className="btn-secondary" onClick={() => setImportOpen(false)}>Cancel</button><button className="btn-primary" onClick={doImport}>Import</button></>}>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) f.text().then(setImportText); }} />
        <button className="btn-secondary mb-3" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Choose CSV file</button>
        <Textarea value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="Or paste CSV content here…" className="min-h-[160px] font-mono text-xs" />
        <p className="mt-2 text-xs text-slate-400">Existing emails are skipped to prevent duplicates.</p>
      </Modal>
    </>
  );
};

const DETAIL_TABS = ['Overview', 'Contact', 'Qualification', 'Activities', 'Emails', 'Meetings', 'Notes', 'Opportunities', 'AI insights'];

const LeadDetail: React.FC<{
  lead: Lead | null; onClose: () => void; onEdit: () => void; canEdit: boolean; onConverted: () => void;
  db: ReturnType<typeof useData>['db']; update: ReturnType<typeof useData>['update'];
  create: ReturnType<typeof useData>['create']; notify: ReturnType<typeof useData>['notify'];
  audit: ReturnType<typeof useData>['audit']; user: ReturnType<typeof useAuth>['user'];
}> = ({ lead, onClose, onEdit, canEdit, onConverted, db, update, create, notify, audit, user }) => {
  const [tab, setTab] = useState('Overview');
  const [scoreDraft, setScoreDraft] = useState<LeadScore | null>(null);
  useEffect(() => { setTab('Overview'); setScoreDraft(null); }, [lead?.id]);
  if (!lead) return null;

  const activities = db.activities.filter((a) => a.leadId === lead.id);
  const comms = db.communications.filter((c) => c.leadId === lead.id);
  const meetings = db.meetings.filter((m) => m.leadId === lead.id);
  const notes = db.notes.filter((n) => n.entity === 'lead' && n.entityId === lead.id);
  const opps = db.opportunities.filter((o) => o.leadId === lead.id);
  const score = scoreDraft ?? lead.score;

  const saveScore = () => {
    if (!scoreDraft) return;
    const total = ['businessFit', 'budget', 'authority', 'need', 'timeline', 'engagement', 'companySuitability'].reduce((s, k) => s + Number((scoreDraft as unknown as Record<string, number>)[k]), 0);
    update('leads', lead!.id, { score: { ...scoreDraft, total, overridden: true, source: 'system' }, status: lead!.status, updatedAt: now() });
    audit('lead.score_overridden', 'lead', lead!.id, `Qualification score overridden to ${total}`, user?.id);
    setScoreDraft(null);
  };

  const convertToOpportunity = () => {
    if (lead.status === 'Converted' || opps.length > 0) return;
    const company = db.companies.find((c) => c.id === lead.companyId)
      ?? db.companies.find((c) => c.name.toLowerCase() === lead.company.toLowerCase());
    const contact = db.contacts.find((c) => c.email.toLowerCase() === lead.email.toLowerCase())
      ?? (company ? db.contacts.find((c) => c.companyId === company.id) : undefined);
    const owner = lead.assignedTo ?? user?.id ?? '';
    const opp: Opportunity = {
      id: uid('opp'), organizationId: db.organizations[0].id,
      name: `${lead.company || company?.name || 'New'} — ${lead.jobTitle || 'Qualified opportunity'}`,
      companyId: company?.id ?? '', company: lead.company, contactId: contact?.id, leadId: lead.id,
      ownerId: owner, value: lead.estimatedValue, currency: db.organizations[0].currency,
      stage: 'Discovery', probability: 10,
      expectedCloseDate: lead.expectedConversionDate || new Date(Date.now() + 30 * 86_400_000).toISOString(),
      sourceId: lead.sourceId, competitors: [], products: [],
      description: `Converted from lead ${lead.leadId}. ${lead.description}`,
      notes: '', priority: lead.priority, lastActivityAt: now(), createdAt: now(), updatedAt: now(),
    };
    create('opportunities', opp);
    create('statusHistory', { id: uid('sh'), organizationId: db.organizations[0].id, entity: 'lead', entityId: lead.id, from: lead.status, to: 'Converted', changedBy: user?.id ?? '', note: 'Converted to opportunity', createdAt: now() });
    update('leads', lead.id, { status: 'Converted', updatedAt: now() });
    audit('lead.converted', 'lead', lead.id, `Lead converted to opportunity ${opp.name}`, user?.id);
    if (owner) notify(owner, 'stage_change', 'Lead converted', `${lead.firstName} ${lead.lastName} became an opportunity.`, '/opportunities');
    onConverted();
  };

  return (
    <Modal open onClose={onClose} title={`${lead.firstName} ${lead.lastName}`} description={`${lead.leadId} · ${lead.company}`} size="xl"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>Close</button>
        {canEdit && lead.status !== 'Converted' && opps.length === 0 && <button className="btn-secondary" onClick={convertToOpportunity}><Target className="h-4 w-4" /> Convert to opportunity</button>}
        {canEdit && <button className="btn-primary" onClick={onEdit}>Edit lead</button>}
      </>}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={lead.status === 'Qualified' ? 'green' : 'blue'}>{lead.status}</Badge>
        <Badge tone={lead.temperature === 'Hot' ? 'red' : lead.temperature === 'Warm' ? 'amber' : 'blue'}>{lead.temperature}</Badge>
        <Badge tone={lead.priority === 'Urgent' ? 'red' : 'slate'}>{lead.priority}</Badge>
        <span className="ml-auto text-xs text-slate-400">Score: <span className="font-semibold text-slate-700">{lead.score.total}/140</span></span>
      </div>
      <Tabs tabs={DETAIL_TABS} active={tab} onChange={setTab} />
      <div className="pt-5">
        {tab === 'Overview' && <div className="grid gap-4 md:grid-cols-2">
          {[['Email', lead.email], ['Phone', lead.phone], ['Job title', lead.jobTitle], ['Company', lead.company], ['Source', db.leadSources.find((s) => s.id === lead.sourceId)?.name ?? ''], ['Owner', db.users.find((u) => u.id === lead.assignedTo)?.firstName ?? 'Unassigned'], ['Estimated value', formatCurrency(lead.estimatedValue)], ['Expected conversion', formatDate(lead.expectedConversionDate)], ['Next follow-up', formatDate(lead.nextFollowUpDate)], ['Created', formatDate(lead.createdAt)]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="text-sm font-medium text-slate-800">{v || '—'}</p></div>)}
          <div className="md:col-span-2"><p className="text-xs text-slate-400">Description</p><p className="mt-1 text-sm text-slate-700">{lead.description || '—'}</p></div>
        </div>}
        {tab === 'Contact' && <div className="grid gap-4 md:grid-cols-2">
          {[['Full name', `${lead.firstName} ${lead.lastName}`], ['Email', lead.email], ['Phone', lead.phone], ['Alternate phone', lead.alternatePhone], ['LinkedIn', lead.linkedin], ['Website', lead.website], ['City', lead.city], ['Country', lead.country], ['Address', lead.address]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="break-all text-sm font-medium text-slate-800">{v || '—'}</p></div>)}
        </div>}
        {tab === 'Qualification' && <div>
          <p className="mb-3 text-xs text-slate-500">Advisory fit signals. A high score never automatically qualifies a lead.</p>
          <div className="space-y-3">
            {(['businessFit', 'budget', 'authority', 'need', 'timeline', 'engagement', 'companySuitability'] as const).map((k) => (
              <div key={k} className="flex items-center gap-3"><span className="w-40 text-sm capitalize text-slate-600">{k.replace(/([A-Z])/g, ' $1')}</span><input type="range" min={0} max={20} disabled={!canEdit} value={Number((score as unknown as Record<string, number>)[k])} onChange={(e) => setScoreDraft({ ...score, [k]: Number(e.target.value) })} className="flex-1 accent-brand-600" /><span className="w-8 text-right text-sm font-medium">{String((score as unknown as Record<string, number>)[k])}</span></div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 p-3"><span className="text-sm">Composite score: <strong>{score.total}/140</strong> {lead.score.overridden && <Badge tone="amber">Overridden</Badge>}</span>{canEdit && scoreDraft && <button className="btn-primary py-1.5" onClick={saveScore}>Save override</button>}</div>
          <p className="mt-3 text-xs text-slate-500">{lead.score.explanation}</p>
        </div>}
        {tab === 'Activities' && (activities.length ? <div className="space-y-2">{activities.map((a) => <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3"><span><span className="block text-sm font-medium">{a.title}</span><span className="text-xs text-slate-400">{a.type} · {formatDate(a.dueDate)}</span></span><Badge tone={a.status === 'Completed' ? 'green' : 'amber'}>{a.status}</Badge></div>)}</div> : <EmptyInline>No activities linked to this lead.</EmptyInline>)}
        {tab === 'Emails' && (comms.length ? <div className="space-y-2">{comms.map((c) => <div key={c.id} className="rounded-lg border border-slate-100 p-3"><p className="text-sm font-medium">{c.subject}</p><p className="text-xs text-slate-400">{c.direction} · {formatDate(c.sentAt)} · {c.providerSent ? 'Sent via provider' : 'Logged locally (no provider configured)'}</p><p className="mt-1 text-sm text-slate-600">{c.body}</p></div>)}</div> : <EmptyInline>No emails linked to this lead.</EmptyInline>)}
        {tab === 'Meetings' && (meetings.length ? meetings.map((m) => <div key={m.id} className="mb-2 rounded-lg border border-slate-100 p-3"><p className="text-sm font-medium">{m.title}</p><p className="text-xs text-slate-400">{formatDate(m.start, true)} · {m.status}</p></div>) : <EmptyInline>No meetings linked to this lead.</EmptyInline>)}
        {tab === 'Notes' && <div><div className="mb-3">{notes.length ? notes.map((n) => <div key={n.id} className="mb-2 rounded-lg bg-slate-50 p-3"><p className="text-sm">{n.content}</p><p className="text-xs text-slate-400">{db.users.find((u) => u.id === n.authorId)?.firstName} · {formatDate(n.createdAt)}</p></div>) : <EmptyInline>No notes yet.</EmptyInline>}</div></div>}
        {tab === 'Opportunities' && (opps.length ? opps.map((o) => <div key={o.id} className="mb-2 rounded-lg border border-slate-100 p-3"><p className="text-sm font-medium">{o.name}</p><p className="text-xs text-slate-400">{o.stage} · {formatCurrency(o.value)}</p></div>) : <EmptyInline>No opportunities linked to this lead.</EmptyInline>)}
        {tab === 'AI insights' && <div className="rounded-xl border border-dashed border-brand-200 bg-brand-50/50 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-brand-700"><Sparkles className="h-4 w-4" /> AI insights</div><p className="mt-2 text-sm text-slate-600">AI assistance requires a configured provider. No provider is configured in this environment, so no generated insights are shown. Configuration is available in Settings.</p><ul className="mt-3 space-y-1 text-sm text-slate-500"><li>• Score: {lead.score.total}/140 — {lead.score.total >= 100 ? 'strong fit signals' : lead.score.total >= 70 ? 'moderate fit signals' : 'weak fit signals'} (computed from stored fields)</li><li>• Next step: {lead.nextFollowUpDate ? `Follow up on ${formatDate(lead.nextFollowUpDate)}` : 'Schedule an initial follow-up'}</li></ul></div>}
      </div>
    </Modal>
  );
};
