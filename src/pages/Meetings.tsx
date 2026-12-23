import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Plus, Trash2, CalendarDays, List, Clock } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Field, Input, Select, Textarea, FormGrid } from '@/components/ui/Form';
import { PageHeader, Badge, StatCard, Tabs, EmptyInline } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import type { Meeting } from '@/types';
import { uid, now, formatDate, formatTime } from '@/lib/utils';
import { scopedMeetings } from '@/services/scope';

const schema = z.object({
  title: z.string().min(1, 'Title is required'), start: z.string().min(1, 'Start is required'), end: z.string().min(1, 'End is required'),
  leadId: z.string().optional(), contactId: z.string().optional(), companyId: z.string().optional(), opportunityId: z.string().optional(),
  agenda: z.string().optional(), description: z.string().optional(), outcome: z.string().optional(), notes: z.string().optional(),
  followUpActions: z.string().optional(), reminderMinutes: z.coerce.number().min(0), status: z.enum(['Scheduled', 'Completed', 'Cancelled']),
  participants: z.array(z.string()).min(1, 'Select at least one participant'),
});
type FormValues = z.infer<typeof schema>;
const toLocalInput = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export const Meetings: React.FC = () => {
  const { db, create, update, remove, audit, notify } = useData();
  const { user } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [viewing, setViewing] = useState<Meeting | null>(null);
  const [deleting, setDeleting] = useState<Meeting | null>(null);
  const [view, setView] = useState<'list' | 'calendar' | 'agenda'>('list');
  const [monthOffset, setMonthOffset] = useState(0);
  const [participant, setParticipant] = useState('');

  const rows = scopedMeetings(db, user);
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const selectedParticipants = watch('participants') ?? [];
  useEffect(() => { if (params.get('new') === '1') { openCreate(); setParams({}, { replace: true }); } }, [params]);

  const openCreate = () => { setEditing(null); reset({ title: '', start: toLocalInput(new Date().toISOString()), end: toLocalInput(new Date(Date.now() + 45 * 60000).toISOString()), leadId: '', contactId: '', companyId: '', opportunityId: '', agenda: '', description: '', outcome: '', notes: '', followUpActions: '', reminderMinutes: 15, status: 'Scheduled', participants: [user?.id ?? ''] }); setFormOpen(true); };
  const openEdit = (m: Meeting) => { setEditing(m); reset({ ...m, start: toLocalInput(m.start), end: toLocalInput(m.end), leadId: m.leadId ?? '', contactId: m.contactId ?? '', companyId: m.companyId ?? '', opportunityId: m.opportunityId ?? '', status: m.status, participants: m.participants }); setFormOpen(true); };
  const submit = (v: FormValues) => {
    const data = { ...v, start: new Date(v.start).toISOString(), end: new Date(v.end).toISOString(), timezone: db.organizations[0].timezone, leadId: v.leadId || undefined, contactId: v.contactId || undefined, companyId: v.companyId || undefined, opportunityId: v.opportunityId || undefined, updatedAt: now() };
    if (editing) { update('meetings', editing.id, data); audit('meeting.updated', 'meeting', editing.id, 'Meeting updated', user?.id); toast('Meeting updated'); }
    else { const m: Meeting = { id: uid('mtg'), organizationId: db.organizations[0].id, ...data, createdBy: user?.id ?? '', createdAt: now() } as Meeting; create('meetings', m); audit('meeting.created', 'meeting', m.id, 'Meeting scheduled', user?.id); m.participants.forEach((p) => { if (p !== user?.id) notify(p, 'meeting_reminder', 'Meeting scheduled', m.title, '/meetings'); }); toast('Meeting scheduled'); }
    setFormOpen(false);
  };

  const filtered = rows.filter((m) => !participant || m.participants.includes(participant));
  const upcoming = rows.filter((m) => m.status === 'Scheduled' && new Date(m.start).getTime() > Date.now());
  const past = rows.filter((m) => new Date(m.start).getTime() <= Date.now());

  return (
    <>
      <PageHeader title="Meetings & Calendar" description="Schedule, run and record sales meetings." badge={<Badge tone="brand">{upcoming.length} upcoming</Badge>}
        actions={<><Tabs tabs={['List', 'Calendar', 'Agenda']} active={view} onChange={(v) => setView(v as typeof view)} /><button className="btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> Schedule</button></>} />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <StatCard label="Upcoming" value={upcoming.length} tone="blue" />
        <StatCard label="Completed" value={rows.filter((m) => m.status === 'Completed').length} tone="green" />
        <StatCard label="Today" value={rows.filter((m) => new Date(m.start).toDateString() === new Date().toDateString()).length} tone="brand" />
      </div>
      <div className="mb-4"><select className="input w-auto" value={participant} onChange={(e) => setParticipant(e.target.value)}><option value="">All participants</option>{db.users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}</select></div>

      {view === 'list' && <div className="card overflow-hidden">
        {filtered.length ? filtered.sort((a, b) => +new Date(a.start) - +new Date(b.start)).map((m) => <button key={m.id} onClick={() => setViewing(m)} className="flex w-full items-center gap-4 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50">
          <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-700"><span className="text-[10px] uppercase">{new Date(m.start).toLocaleString('en-US', { month: 'short' })}</span><span className="text-lg font-bold leading-none">{new Date(m.start).getDate()}</span></div>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{m.title}</p><p className="flex items-center gap-1 text-xs text-slate-400"><Clock className="h-3 w-3" />{formatTime(m.start)} – {formatTime(m.end)} · {m.participants.map((p) => db.users.find((u) => u.id === p)?.firstName).filter(Boolean).join(', ')}</p></div>
          <Badge tone={m.status === 'Completed' ? 'green' : m.status === 'Cancelled' ? 'slate' : 'blue'}>{m.status}</Badge>
        </button>) : <EmptyInline>No meetings found.</EmptyInline>}
      </div>}

      {view === 'calendar' && <MeetingCalendar meetings={filtered} monthOffset={monthOffset} onShift={setMonthOffset} onSelect={setViewing} />}
      {view === 'agenda' && <div className="card p-5">{[...filtered].sort((a, b) => +new Date(a.start) - +new Date(b.start)).filter((m) => m.status === 'Scheduled').length ? [...filtered].sort((a, b) => +new Date(a.start) - +new Date(b.start)).filter((m) => m.status === 'Scheduled').map((m) => <div key={m.id} className="mb-4 flex gap-4 border-b border-slate-100 pb-4 last:border-0"><p className="w-28 shrink-0 text-sm font-semibold text-brand-700">{formatDate(m.start)}<span className="block text-xs font-normal text-slate-400">{formatTime(m.start)}</span></p><div><p className="text-sm font-semibold">{m.title}</p><p className="text-xs text-slate-500">{m.agenda || 'No agenda'}</p></div></div>) : <EmptyInline>No upcoming meetings on the agenda.</EmptyInline>}</div>}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit meeting' : 'Schedule meeting'} size="xl" footer={<><button className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button className="btn-primary" onClick={handleSubmit(submit)}>{editing ? 'Save' : 'Schedule'}</button></>}>
        <form onSubmit={handleSubmit(submit)} className="space-y-4">
          <FormGrid>
            <Field label="Title" required error={errors.title?.message} className="md:col-span-2"><Input {...register('title')} /></Field>
            <Field label="Start" required error={errors.start?.message}><Input type="datetime-local" {...register('start')} /></Field>
            <Field label="End" required error={errors.end?.message}><Input type="datetime-local" {...register('end')} /></Field>
            <Field label="Lead"><Select {...register('leadId')} options={db.leads.map((l) => ({ value: l.id, label: `${l.firstName} ${l.lastName}` }))} placeholder="None" /></Field>
            <Field label="Contact"><Select {...register('contactId')} options={db.contacts.map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` }))} placeholder="None" /></Field>
            <Field label="Company"><Select {...register('companyId')} options={db.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="None" /></Field>
            <Field label="Opportunity"><Select {...register('opportunityId')} options={db.opportunities.map((o) => ({ value: o.id, label: o.name }))} placeholder="None" /></Field>
            <Field label="Reminder (minutes before)"><Input type="number" min={0} {...register('reminderMinutes')} /></Field>
            <Field label="Status"><Select {...register('status')} options={['Scheduled', 'Completed', 'Cancelled'].map((s) => ({ value: s, label: s }))} /></Field>
          </FormGrid>
          <Field label="Participants" required error={errors.participants?.message}>
            <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 p-2">{selectedParticipants.map((p) => <button type="button" key={p} onClick={() => setValue('participants', selectedParticipants.filter((x) => x !== p))} className="badge bg-brand-100 text-brand-700">{db.users.find((u) => u.id === p)?.firstName} ✕</button>)}</div>
            <Select value="" onChange={(e) => e.target.value && setValue('participants', [...selectedParticipants, e.target.value])} options={db.users.filter((u) => !selectedParticipants.includes(u.id)).map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} placeholder="Add participant" />
          </Field>
          <Field label="Agenda"><Textarea {...register('agenda')} /></Field>
          <Field label="Description"><Textarea {...register('description')} /></Field>
          <Field label="Outcome"><Textarea {...register('outcome')} /></Field>
          <Field label="Meeting notes"><Textarea {...register('notes')} /></Field>
          <Field label="Follow-up actions"><Textarea {...register('followUpActions')} /></Field>
          <p className="text-xs text-slate-400">Times are stored in UTC and displayed in your configured timezone ({db.organizations[0].timezone}). No external calendar event is created unless a calendar integration is connected.</p>
        </form>
      </Modal>

      {viewing && <Modal open onClose={() => setViewing(null)} title={viewing.title} description={formatDate(viewing.start, true)} size="lg" footer={<><button className="btn-secondary" onClick={() => setViewing(null)}>Close</button><button className="btn-primary" onClick={() => { openEdit(viewing); setViewing(null); }}>Edit</button></>}>
        <div className="space-y-4">
          {[['When', `${formatDate(viewing.start, true)} – ${formatTime(viewing.end)} (${viewing.timezone})`], ['Status', viewing.status], ['Participants', viewing.participants.map((p) => db.users.find((u) => u.id === p)?.firstName).filter(Boolean).join(', ')], ['Related company', db.companies.find((c) => c.id === viewing.companyId)?.name ?? '—'], ['Agenda', viewing.agenda], ['Description', viewing.description], ['Outcome', viewing.outcome], ['Notes', viewing.notes], ['Follow-up actions', viewing.followUpActions]].map(([k, v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="text-sm text-slate-700">{v || '—'}</p></div>)}
        </div>
      </Modal>}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && remove('meetings', deleting.id)} title="Delete meeting" message={`Delete ${deleting?.title}?`} confirmLabel="Delete" danger />
    </>
  );
};

const MeetingCalendar: React.FC<{ meetings: Meeting[]; monthOffset: number; onShift: (n: number) => void; onSelect: (m: Meeting) => void }> = ({ meetings, monthOffset, onShift, onSelect }) => {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + monthOffset);
  const year = base.getFullYear(), month = base.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><button className="btn-secondary px-2 py-1" onClick={() => onShift(monthOffset - 1)}>‹</button><p className="text-sm font-semibold">{base.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</p><button className="btn-secondary px-2 py-1" onClick={() => onShift(monthOffset + 1)}>›</button></div>
      <div className="grid grid-cols-7 bg-slate-50 text-center text-xs font-semibold text-slate-500">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => { const items = d ? meetings.filter((m) => { const x = new Date(m.start); return x.getFullYear() === year && x.getMonth() === month && x.getDate() === d; }) : []; return (
          <div key={i} className={`min-h-[90px] border-b border-r border-slate-100 p-1 ${d ? '' : 'bg-slate-50'}`}>{d && <p className="mb-1 text-xs text-slate-500">{d}</p>}{items.slice(0, 3).map((m) => <button key={m.id} onClick={() => onSelect(m)} className="mb-1 block w-full truncate rounded bg-brand-50 px-1 py-1 text-left text-[10px] text-brand-700">{formatTime(m.start)} {m.title}</button>)}</div>
        ); })}
      </div>
    </div>
  );
};
