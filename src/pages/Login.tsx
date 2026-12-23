import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers3, LockKeyhole, Mail, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useData } from '@/data/DataContext';
import { ROLE_SHORT } from '@/auth/permissions';
import { Avatar } from '@/components/ui/common';
import { PRODUCTION_MODE, APP_MODE } from '@/lib/config';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login, loginAs, requestPasswordReset } = useAuth();
  const { db } = useData();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await login(email, password);
    if (res.ok) navigate('/');
    else setError(res.error ?? 'Unable to sign in.');
  };

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-ink-950 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600"><Layers3 className="h-6 w-6" /></span>
          <div><p className="text-lg font-bold">Corivo Sales</p><p className="text-xs uppercase tracking-widest text-slate-500">Corivo Tech</p></div>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl font-bold leading-tight">One workspace for your entire sales operation.</h1>
          <p className="mt-4 text-slate-400">Capture leads, manage deals, coordinate your team and make decisions grounded in real data.</p>
          <div className="mt-8 space-y-3">
            {['Full sales lifecycle management', 'Role-based access and auditability', 'AI assistance with human control'].map((t) => (
              <div key={t} className="flex items-center gap-3 text-sm text-slate-300"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600/30 text-brand-300"><ShieldCheck className="h-3.5 w-3.5" /></span>{t}</div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-600">© 2026 Corivo Tech. {PRODUCTION_MODE ? 'Production workspace.' : 'Demonstration environment.'}</p>
      </div>

      <div className="flex w-full items-center justify-center bg-slate-50 px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white"><Layers3 className="h-5 w-5" /></span><span className="font-bold">Corivo Sales</span></div>
          <h2 className="text-2xl font-bold text-slate-900">Sign in to your workspace</h2>
          <p className="mt-1 text-sm text-slate-500">Welcome back. Enter your details to continue.</p>

          {forgot ? (
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-card">
              <h3 className="text-sm font-semibold">Reset password</h3>
              {sent ? <p className="mt-3 text-sm text-emerald-600">If an account exists, a password reset link has been sent to your email address.</p> : (
                <form onSubmit={async (e) => { e.preventDefault(); const res = await requestPasswordReset(email, window.location.origin + '/'); if (res.ok) setSent(true); else setError(res.error ?? 'Unable to request reset.'); }} className="mt-4 space-y-3">
                  <input type="email" required className="input" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <button className="btn-primary w-full">Send reset link</button>
                  <button type="button" onClick={() => { setForgot(false); setSent(false); }} className="btn-ghost w-full">Back to sign in</button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label className="label">Email address</label>
                <div className="relative"><Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input required type="email" className="input pl-9" placeholder="you@corivo.demo" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              </div>
              <div>
                <label className="label">Password</label>
                <div className="relative"><LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input required type="password" className="input pl-9" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              </div>
              {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <div className="flex items-center justify-between"><label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" defaultChecked className="rounded" /> Remember me</label><button type="button" onClick={() => setForgot(true)} className="text-sm font-medium text-brand-600 hover:underline">Forgot password?</button></div>
              <button type="submit" className="btn-primary w-full py-2.5">Sign in <ArrowRight className="h-4 w-4" /></button>
            </form>
          )}

          {!PRODUCTION_MODE && <div className="mt-8 rounded-xl border border-dashed border-brand-200 bg-brand-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-700"><Sparkles className="h-4 w-4" /> Demo accounts</div>
            <p className="mt-1 text-xs text-slate-500">Fictional users for exploration. Password for all: <code className="font-semibold">demo1234</code></p>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {db.users.filter((u) => u.active).map((u) => (
                <button key={u.id} onClick={() => { loginAs(u.id); navigate('/'); }} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-left hover:ring-1 hover:ring-brand-300">
                  <Avatar first={u.firstName} last={u.lastName} color={u.avatarColor} size="sm" />
                  <span className="min-w-0"><span className="block truncate text-xs font-medium text-slate-800">{u.firstName} {u.lastName}</span><span className="block truncate text-[10px] text-slate-400">{ROLE_SHORT[u.role]}</span></span>
                </button>
              ))}
            </div>
          </div>}
          {PRODUCTION_MODE && <p className="mt-6 text-center text-xs text-slate-400">Secure authentication powered by Supabase · Mode: {APP_MODE}</p>}
        </div>
      </div>
    </div>
  );
};
