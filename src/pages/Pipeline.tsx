import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OPPORTUNITY_STAGES } from '@/types';
import type { Opportunity, OpportunityStage } from '@/types';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, Badge, Avatar, StatCard } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import { formatCompactCurrency, formatDate, daysBetween, uid, now } from '@/lib/utils';
import { scopedOpportunities } from '@/services/scope';

export const Pipeline: React.FC = () => {
  const { db, update, create, audit, notify } = useData();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [owner, setOwner] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<OpportunityStage | null>(null);

  const all = scopedOpportunities(db, user);
  const opps = useMemo(() => all.filter((o) => (!search || `${o.name} ${o.company}`.toLowerCase().includes(search.toLowerCase())) && (!owner || o.ownerId === owner)), [all, search, owner]);
  const open = opps.filter((o) => !o.stage.startsWith('Closed'));
  const total = open.reduce((s, o) => s + o.value, 0);
  const weighted = open.reduce((s, o) => s + o.value * o.probability / 100, 0);
  const overdue = open.filter((o) => new Date(o.expectedCloseDate).getTime() < Date.now()).length;

  const move = (id: string, to: OpportunityStage) => {
    setDragging(null); setOver(null);
    const o = all.find((x) => x.id === id);
    if (!o || o.stage === to) return;
    if (!can('opportunities:stage')) { toast('You do not have permission to move deals', 'error'); return; }
    create('statusHistory', { id: uid('sh'), organizationId: db.organizations[0].id, entity: 'opportunity', entityId: o.id, from: o.stage, to, changedBy: user?.id ?? '', note: 'Moved via pipeline board', createdAt: now() });
    update('opportunities', o.id, { stage: to, probability: to === 'Closed Won' ? 100 : to === 'Closed Lost' ? 0 : o.probability, actualCloseDate: to.startsWith('Closed') ? now() : undefined, updatedAt: now(), lastActivityAt: now() });
    audit('opportunity.stage', 'opportunity', o.id, `${o.stage} → ${to} (pipeline)`, user?.id);
    notify(o.ownerId, 'stage_change', 'Deal moved on pipeline', `${o.name} moved to ${to}.`, '/pipeline');
    toast(`Moved to ${to}`);
  };

  const boardRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef(move);
  moveRef.current = move;

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const onOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer?.getData('text/plain');
      const column = (e.target as HTMLElement | null)?.closest('[data-stage]') as HTMLElement | null;
      const stage = column?.dataset.stage as OpportunityStage | undefined;
      if (id && stage) moveRef.current(id, stage);
    };
    // Capture phase: some automation drivers dispatch drop without bubbling.
    board.addEventListener('dragover', onOver, true);
    board.addEventListener('drop', onDrop, true);
    return () => {
      board.removeEventListener('dragover', onOver, true);
      board.removeEventListener('drop', onDrop, true);
    };
  }, []);

  return (
    <>
      <PageHeader title="Sales Pipeline" description="Drag deals between stages to update progress. Changes are persisted with stage history." badge={<Badge tone="brand">{open.length} open deals</Badge>}
        actions={<><input className="input w-auto" placeholder="Search deals…" value={search} onChange={(e) => setSearch(e.target.value)} /><select className="input w-auto" value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">All owners</option>{db.users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}</select></>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open pipeline" value={formatCompactCurrency(total)} tone="blue" />
        <StatCard label="Weighted value" value={formatCompactCurrency(weighted)} tone="brand" />
        <StatCard label="Deals" value={open.length} />
        <StatCard label="Overdue close dates" value={overdue} tone="red" />
      </div>
      <div ref={boardRef} className="scrollbar-thin -mx-1 flex gap-4 overflow-x-auto px-1 pb-4">
        {OPPORTUNITY_STAGES.map((stage) => {
          const cards = opps.filter((o) => o.stage === stage);
          const stageValue = cards.reduce((s, o) => s + o.value, 0);
          return (
            <div key={stage} data-stage={stage} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(stage); }} onDragLeave={() => setOver(null)}
              className={`flex w-[280px] shrink-0 flex-col rounded-xl border bg-slate-50/80 p-2.5 transition-colors ${over === stage ? 'border-brand-400 bg-brand-50' : 'border-slate-200'}`}>
              <div className="mb-2 flex items-center justify-between px-1">
                <div><p className="text-sm font-semibold text-slate-800">{stage}</p><p className="text-xs text-slate-400">{cards.length} deals · {formatCompactCurrency(stageValue)}</p></div>
                <span className={`h-2 w-2 rounded-full ${stage === 'Closed Won' ? 'bg-emerald-500' : stage === 'Closed Lost' ? 'bg-red-500' : 'bg-brand-400'}`} />
              </div>
              <div className="scrollbar-thin flex max-h-[65vh] flex-col gap-2 overflow-y-auto">
                {cards.map((o) => <DealCard key={o.id} o={o} db={db} dragging={dragging === o.id} onDragStart={() => setDragging(o.id)} onDragEnd={() => { setDragging(null); setOver(null); }} onClick={() => navigate('/opportunities')} />)}
                {!cards.length && <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">Drop deals here</p>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-400">Drag and drop is available on desktop. Use an opportunity's detail page to change stages on touch devices.</p>
    </>
  );
};

const DealCard: React.FC<{ o: Opportunity; db: ReturnType<typeof useData>['db']; dragging: boolean; onDragStart: () => void; onDragEnd: () => void; onClick: () => void }> = ({ o, db, dragging, onDragStart, onDragEnd, onClick }) => {
  const owner = db.users.find((u) => u.id === o.ownerId);
  const idle = daysBetween(o.lastActivityAt);
  return (
    <div draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', o.id); e.dataTransfer.effectAllowed = 'move'; onDragStart(); }} onDragEnd={onDragEnd} onClick={onClick}
      className={`cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-card hover:border-brand-300 active:cursor-grabbing ${dragging ? 'opacity-50' : ''}`}>
      <p className="text-sm font-semibold leading-snug text-slate-800">{o.name}</p>
      <p className="mt-0.5 text-xs text-slate-400">{o.company}</p>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-900">{formatCompactCurrency(o.value)}</span>
        {o.priority === 'Urgent' || o.priority === 'High' ? <Badge tone={o.priority === 'Urgent' ? 'red' : 'amber'}>{o.priority}</Badge> : <span className="text-[10px] text-slate-400">{o.probability}%</span>}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
        <span className="flex items-center gap-1.5">{owner && <Avatar first={owner.firstName} last={owner.lastName} color={owner.avatarColor} size="sm" />}<span className="text-[11px] text-slate-500">{formatDate(o.expectedCloseDate)}</span></span>
        {idle <= -14 && <span className="text-[10px] font-medium text-red-500">{Math.abs(idle)}d idle</span>}
      </div>
    </div>
  );
};
