import React, { useState } from 'react';
import { Sparkles, Send, Settings2, ShieldCheck, Info } from 'lucide-react';
import { useData } from '@/data/DataContext';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader, Badge } from '@/components/ui/common';
import { useToast } from '@/components/ui/Toast';
import {
  computeKPIs, leadSourcePerformance, salesForecast, lostOpportunities,
  employeePerformance, targetVsAchievement,
} from '@/services/analytics';
import { scopedOpportunities, scopedLeads, scopedActivities } from '@/services/scope';
import { useNavigate } from 'react-router-dom';
import { formatCurrency, formatCompactCurrency, formatDate, daysBetween } from '@/lib/utils';

interface Msg { role: 'user' | 'assistant'; text: string; }

const QUICK = [
  'How many qualified leads were generated?',
  'Which opportunities are overdue?',
  'What is our current pipeline value?',
  'Which lead source is performing best?',
  'Which deals require attention?',
  'Show target achievement',
];

export const AIAssistant: React.FC = () => {
  const { db, audit: logAudit } = useData();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Msg[]>([{ role: 'assistant', text: 'Ask me about your sales data. I only use records you are permitted to see, and I never take actions on your behalf.' }]);
  const configured = !!import.meta.env.VITE_AI_PROVIDER && !!import.meta.env.VITE_AI_API_KEY;

  const answer = (q: string): string => {
    const lower = q.toLowerCase();
    const k = computeKPIs(db, user);
    if (lower.includes('qualified lead')) return `You have ${k.qualifiedLeads} qualified leads out of ${k.totalLeads} total leads in your visible scope (${k.conversionRate}% converted). Qualification scores are advisory and never auto-qualify a lead.`;
    if (lower.includes('pipeline')) return `Open pipeline in your scope is ${formatCurrency(k.totalPipelineValue)} across ${k.activeOpportunities} active opportunities. Probability-weighted value is ${formatCompactCurrency(k.weightedPipelineValue)}.`;
    if (lower.includes('overdue') && lower.includes('opportunit')) {
      const rows = scopedOpportunities(db, user).filter((o) => !o.stage.startsWith('Closed') && new Date(o.expectedCloseDate).getTime() < Date.now());
      return rows.length ? `${rows.length} open opportunities are past their expected close date: ${rows.slice(0, 5).map((o) => `${o.name} (${formatDate(o.expectedCloseDate)})`).join('; ')}.` : 'No open opportunities in your scope are past their expected close date.';
    }
    if (lower.includes('overdue')) return `You have ${k.overdueActivities} overdue activities in your scope.`;
    if (lower.includes('lead source') || lower.includes('best source')) {
      const rows = leadSourcePerformance(db, user);
      const best = rows[0];
      return best ? `By lead volume, the top source in your scope is ${best.source} with ${best.leads} leads, ${best.qualified} qualified and ${best.converted} converted. Revenue attributed: ${formatCompactCurrency(best.revenue)}.` : 'No source data is available in your scope.';
    }
    if (lower.includes('attention') || lower.includes('stalled')) {
      const rows = scopedOpportunities(db, user).filter((o) => !o.stage.startsWith('Closed') && daysBetween(o.lastActivityAt) <= -14);
      return rows.length ? `${rows.length} deals have had no activity for 14+ days: ${rows.slice(0, 5).map((o) => o.name).join(', ')}.` : 'No stalled deals detected in your scope.';
    }
    if (lower.includes('target')) {
      const rows = targetVsAchievement(db, user);
      const behind = rows.filter((r) => r.completion < 50);
      return behind.length ? `${behind.length} targets are below 50% completion: ${behind.slice(0, 5).map((r) => `${r.name} (${r.completion}%)`).join(', ')}.` : `No targets below 50% in your scope. ${rows.length} targets tracked.`;
    }
    if (lower.includes('lost')) {
      const rows = lostOpportunities(db, user);
      return rows.length ? `${rows.length} deals lost in your scope. Most common reason: ${rows[0].reason}. Total lost value ${formatCompactCurrency(rows.reduce((s, r) => s + r.value, 0))}.` : 'No lost deals in your scope.';
    }
    if (lower.includes('forecast')) {
      const f = salesForecast(db, user);
      return `Weighted forecast for open deals is ${formatCurrency(f.weighted)} (best case ${formatCurrency(f.bestCase)}). This is an estimate, not a booked result.`;
    }
    if (lower.includes('revenue') || lower.includes('won')) return `Closed-won revenue in your scope is ${formatCurrency(k.closedWonRevenue)}.`;
    if (lower.includes('lead')) return `You have ${k.totalLeads} leads in your scope: ${k.newLeads} new and ${k.qualifiedLeads} qualified.`;
    if (lower.includes('activity') || lower.includes('task')) return `You have ${k.pendingFollowUps} pending follow-ups and ${k.overdueActivities} overdue activities in your scope.`;
    return `I can answer questions about leads, opportunities, pipeline value, lead sources, targets, lost deals, forecasts and overdue items using data you are permitted to see. Try one of the suggested questions. (No AI provider is connected, so responses are generated locally from your records.)`;
  };

  const send = (text: string) => {
    if (!text.trim()) return;
    setMessages((m) => [...m, { role: 'user', text }]);
    const response = answer(text);
    setMessages((m) => [...m, { role: 'assistant', text: response }]);
    logAudit('ai.query', 'ai_assistant', 'session', `Query answered locally: ${text.slice(0, 80)}`, user?.id);
    setInput('');
  };

  return (
    <>
      <PageHeader title="AI Sales Assistant" description="Context-aware assistance grounded in your authorized data." badge={configured ? <Badge tone="green">Provider configured</Badge> : <Badge tone="amber">No provider configured</Badge>}
        actions={<button className="btn-secondary" onClick={() => navigate('/settings')}><Settings2 className="h-4 w-4" /> Configure</button>} />
      <div className="mb-4 flex flex-wrap items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>No AI provider is configured. Responses below are <strong>local, rule-based summaries of your actual records</strong> — no generated facts, no external calls. Research, drafting and insight generation require a configured provider.</span></div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="card flex h-[600px] flex-col">
          <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((m, i) => <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{m.text}</div>
            </div>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-slate-200 p-3">
            <input className="input" placeholder="Ask about leads, deals, targets, pipeline…" value={input} onChange={(e) => setInput(e.target.value)} />
            <button className="btn-primary" type="submit"><Send className="h-4 w-4" /></button>
          </form>
        </div>
        <div className="space-y-4">
          <div className="card p-4"><p className="mb-3 flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-brand-600" /> Suggested questions</p><div className="space-y-2">{QUICK.map((q) => <button key={q} onClick={() => send(q)} className="block w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-600 hover:border-brand-300 hover:bg-brand-50">{q}</button>)}</div></div>
          <div className="card p-4"><p className="mb-2 flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-emerald-600" /> AI safeguards</p><ul className="space-y-1.5 text-xs text-slate-500"><li>• Only data within your permissions is used.</li><li>• No facts are invented; answers come from stored records.</li><li>• No discounts approved, deals closed or emails sent by AI.</li><li>• Queries are recorded in the audit log.</li></ul></div>
        </div>
      </div>
    </>
  );
};
