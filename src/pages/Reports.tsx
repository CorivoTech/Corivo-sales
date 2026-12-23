import React, { useMemo, useState } from 'react';
import { FileDown, Printer, Info } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, Badge } from '@/components/ui/common';
import { downloadCSV } from '@/lib/utils';
import { REPORT_NAMES, buildReport } from '@/services/analytics';

export const Reports: React.FC = () => {
  const { db } = useData();
  const { user, can } = useAuth();
  const [report, setReport] = useState(REPORT_NAMES[0]);
  const [employee, setEmployee] = useState('');
  const [source, setSource] = useState('');
  const [stage, setStage] = useState('');

  const result = useMemo(() => {
    const base = buildReport(report, db, user);
    let rows = base.rows;
    if (employee) rows = rows.filter((r) => Object.values(r).some((v) => String(v).includes(employee)));
    if (source) rows = rows.filter((r) => Object.values(r).some((v) => String(v).includes(source)));
    if (stage) rows = rows.filter((r) => Object.values(r).some((v) => String(v) === stage));
    return { ...base, rows };
  }, [report, db, user, employee, source, stage]);

  const print = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const headers = result.columns.map((c) => `<th>${c}</th>`).join('');
    const rows = result.rows.map((r) => `<tr>${result.columns.map((c) => `<td>${String(r[c] ?? '')}</td>`).join('')}</tr>`).join('');
    win.document.write(`<html><head><title>${report} — Corivo Sales</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#111}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #ddd;padding:7px;text-align:left;font-size:12px}th{background:#f3f4f6}.muted{color:#666;font-size:11px}</style></head><body><h1>${report}</h1><p class="muted">Generated ${new Date().toLocaleString()} · Corivo Sales · ${user?.firstName} ${user?.lastName}</p>${result.note ? `<p class="muted">${result.note}</p>` : ''}<table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table><p class="muted">All figures are derived from stored application data in your access scope.</p></body></html>`);
    win.document.close(); win.focus(); win.print();
  };

  return (
    <>
      <PageHeader title="Reports" description="Fifteen operational reports built from real stored data." badge={<Badge tone="brand">{result.rows.length} rows</Badge>}
        actions={<><button className="btn-secondary" onClick={print}><Printer className="h-4 w-4" /> Print / PDF</button><button className="btn-primary" disabled={!can('reports:export')} onClick={() => downloadCSV(`corivo-${report.toLowerCase().replace(/\s+/g, '-')}.csv`, result.rows)}><FileDown className="h-4 w-4" /> Export CSV</button></>} />
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <div className="card h-fit p-3">
          <p className="px-2 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Available reports</p>
          <div className="space-y-0.5">{REPORT_NAMES.map((r) => <button key={r} onClick={() => setReport(r)} className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${report === r ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`}>{r}</button>)}</div>
        </div>
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
            <h2 className="mr-auto text-sm font-semibold">{report}</h2>
            <input className="input w-auto py-1.5 text-sm" placeholder="Filter by employee…" value={employee} onChange={(e) => setEmployee(e.target.value)} />
            <input className="input w-auto py-1.5 text-sm" placeholder="Filter by source…" value={source} onChange={(e) => setSource(e.target.value)} />
            <select className="input w-auto py-1.5 text-sm" value={stage} onChange={(e) => setStage(e.target.value)}><option value="">All stages</option>{['Discovery', 'Requirement Gathering', 'Solution Proposed', 'Proposal Sent', 'Negotiation', 'Verbal Agreement', 'Closed Won', 'Closed Lost'].map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          {result.note && <div className="flex items-start gap-2 border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-800"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{result.note}</div>}
          <div className="scrollbar-thin overflow-x-auto">
            {result.rows.length ? <table className="table"><thead><tr>{result.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{result.rows.map((r, i) => <tr key={i}>{result.columns.map((c) => <td key={c}>{String(r[c] ?? '—')}</td>)}</tr>)}</tbody></table> : <p className="py-16 text-center text-sm text-slate-400">No data for this report in your access scope.</p>}
          </div>
          <div className="border-t border-slate-200 px-4 py-2 text-xs text-slate-400">{result.rows.length} rows · Data scoped to your permissions. Estimates and forecasts are labelled.</div>
        </div>
      </div>
    </>
  );
};
