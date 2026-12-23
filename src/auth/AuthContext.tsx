import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Permission, Role, User } from '@/types';
import { useData } from '@/data/DataContext';
import { SESSION_KEY } from '@/data/storage';
import { can as permCan } from './permissions';
import { API_BASE_URL, PRODUCTION_MODE } from '@/lib/config';

const TOKEN_KEY = 'corivo_access_token_v1';

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  loginAs: (userId: string) => void;
  requestPasswordReset: (email: string, redirectTo?: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  can: (permission: Permission) => boolean;
  canAny: (permissions: Permission[]) => boolean;
  isAuthenticated: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { db, ready, setBackendError } = useData();
  const [session, setSession] = useState<string | null>(() => {
    try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
  });
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
  });
  const [remoteUser, setRemoteUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Restore production session from short-lived sessionStorage and verify with backend.
  useEffect(() => {
    if (!PRODUCTION_MODE || !accessToken || !API_BASE_URL) return;
    let cancelled = false;
    fetch(`${API_BASE_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          sessionStorage.removeItem(TOKEN_KEY);
          if (!cancelled) { setAccessToken(null); setAuthError('Your session has expired. Please sign in again.'); }
          return null;
        }
        if (!r.ok) throw new Error(`Auth check failed (${r.status})`);
        return r.json();
      })
      .then((data) => { if (data?.ok && !cancelled) setRemoteUser(data.data.user as User); })
      .catch((e) => { if (!cancelled) setBackendError(e.message); });
    return () => { cancelled = true; };
  }, [accessToken, PRODUCTION_MODE, setBackendError]);

  const user = useMemo(() => {
    if (PRODUCTION_MODE) return remoteUser;
    return db.users.find((u) => u.id === session && u.active) ?? null;
  }, [PRODUCTION_MODE, remoteUser, db.users, session]);

  const setSessionId = useCallback((id: string | null) => {
    setSession(id);
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    if (PRODUCTION_MODE) {
      if (!API_BASE_URL) return { ok: false, error: 'Backend API is not configured.' };
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const body = await res.json();
        if (!res.ok || !body.ok) return { ok: false, error: body?.error?.message ?? 'Unable to sign in.' };
        sessionStorage.setItem(TOKEN_KEY, body.data.accessToken);
        setAccessToken(body.data.accessToken);
        setRemoteUser(body.data.user);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Authentication service is unavailable. Please try again.' };
      }
    }
    const found = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!found) return { ok: false, error: 'No account found with that email.' };
    if (!found.active) return { ok: false, error: 'This account is inactive. Contact an administrator.' };
    if (found.password !== password) return { ok: false, error: 'Incorrect password.' };
    setSessionId(found.id);
    return { ok: true };
  }, [db.users, setSessionId]);

  const loginAs = useCallback((userId: string) => {
    if (PRODUCTION_MODE) return; // Demo quick-switch disabled in production.
    const found = db.users.find((u) => u.id === userId && u.active);
    if (found) setSessionId(found.id);
  }, [PRODUCTION_MODE, db.users, setSessionId]);

  const requestPasswordReset = useCallback(async (email: string, redirectTo?: string) => {
    if (PRODUCTION_MODE && API_BASE_URL) {
      const res = await fetch(`${API_BASE_URL}/api/auth/reset`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, redirectTo }),
      });
      const body = await res.json().catch(() => ({}));
      return body.ok ? { ok: true } : { ok: false, error: body?.error?.message ?? 'Unable to request reset.' };
    }
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    if (PRODUCTION_MODE && API_BASE_URL && accessToken) {
      void fetch(`${API_BASE_URL}/api/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => {});
    }
    sessionStorage.removeItem(TOKEN_KEY);
    setAccessToken(null);
    setRemoteUser(null);
    setSessionId(null);
  }, [PRODUCTION_MODE, API_BASE_URL, accessToken, setSessionId]);

  const can = useCallback((permission: Permission) => permCan(user?.role as Role | undefined, permission), [user]);
  const canAny = useCallback((permissions: Permission[]) => permissions.some((p) => can(p)), [can]);

  const value = useMemo<AuthContextValue>(() => ({
    user, accessToken, login, loginAs, requestPasswordReset, logout, can, canAny,
    isAuthenticated: !!user && (!PRODUCTION_MODE || ready), authError,
  }), [user, accessToken, login, loginAs, requestPasswordReset, logout, can, canAny, ready, authError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
