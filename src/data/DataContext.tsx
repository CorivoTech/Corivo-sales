import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Database, CollectionName, ID, AuditLog, AppNotification, NotificationType } from '@/types';
import { loadDatabase, saveDatabase, clearDatabase, SESSION_KEY } from './storage';
import { buildDemoDatabase } from './seed';
import { uid, now } from '@/lib/utils';
import { API_BASE_URL, DEV_API_URL, IS_PRODUCTION_BUILD, APP_MODE, PRODUCTION_MODE } from '@/lib/config';

type Entity<K extends CollectionName> = Database[K][number];
const TOKEN_KEY = 'corivo_access_token_v1';
const DATA_API_URL = API_BASE_URL || (IS_PRODUCTION_BUILD ? '' : DEV_API_URL);

interface DataContextValue {
  db: Database;
  create: <K extends CollectionName>(collection: K, item: Entity<K>) => Entity<K>;
  update: <K extends CollectionName>(collection: K, id: ID, patch: Partial<Entity<K>>) => void;
  remove: <K extends CollectionName>(collection: K, id: ID) => void;
  upsert: <K extends CollectionName>(collection: K, item: Entity<K>) => void;
  audit: (action: string, entity: string, entityId: ID, details: string, actorId?: ID) => void;
  notify: (userId: ID, type: NotificationType, title: string, body: string, link?: string) => void;
  resetDemo: () => void;
  backend: typeof APP_MODE;
  ready: boolean;
  backendError: string | null;
  setBackendError: (message: string | null) => void;
  refresh: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);
const emptyDatabase = (): Database => ({
  organizations: [], users: [], teams: [], leadSources: [], leads: [], statusHistory: [],
  contacts: [], companies: [], opportunities: [], activities: [], meetings: [], proposals: [],
  campaigns: [], targets: [], notifications: [], communications: [], emailTemplates: [],
  notes: [], auditLogs: [], workflows: [], executions: [], integrations: [],
});

function authHeaders(): Record<string, string> {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch { return {}; }
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const backend = APP_MODE;
  const [db, setDb] = useState<Database>(() => (PRODUCTION_MODE ? emptyDatabase() : loadDatabase()));
  const [ready, setReady] = useState(!PRODUCTION_MODE);
  const [backendError, setBackendError] = useState<string | null>(
    backend === 'unconfigured' ? 'Production environment is not configured. Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_API_BASE_URL.' : null,
  );
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const requestSeq = useRef(0);

  const refresh = useCallback(async (): Promise<void> => {
    if (!PRODUCTION_MODE || !DATA_API_URL) return;
    const seq = ++requestSeq.current;
    try {
      const res = await fetch(`${DATA_API_URL}/api/workspace`, { headers: authHeaders() });
      if (res.status === 401 || res.status === 403) {
        setBackendError('Your session has expired or is unauthorized. Please sign in again.');
        return;
      }
      if (!res.ok) throw new Error(`Workspace unavailable (${res.status})`);
      const body = await res.json();
      if (!body.ok) throw new Error(body?.error?.message ?? 'Workspace unavailable');
      if (seq === requestSeq.current) {
        setDb(body.data as Database);
        setBackendError(null);
        setReady(true);
      }
    } catch (e) {
      setBackendError((e as Error).message || 'Unable to reach the production backend.');
    }
  }, []);

  useEffect(() => { if (PRODUCTION_MODE) void refresh(); }, [PRODUCTION_MODE, refresh]);
  useEffect(() => { if (!PRODUCTION_MODE) saveDatabase(db); }, [db]);

  // Development JSON backend hydration (never active in production builds)
  useEffect(() => {
    if (PRODUCTION_MODE || !DATA_API_URL) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${DATA_API_URL}/api/db`);
        if (res.ok && !cancelled) setDb(await res.json() as Database);
        else if (res.status === 404) {
          const seeded = loadDatabase();
          await fetch(`${DATA_API_URL}/api/db`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(seeded),
          });
        }
      } catch (e) {
        if (!cancelled) setBackendError((e as Error).message);
      } finally { if (!cancelled) setReady(true); }
    })();
    return () => { cancelled = true; };
  }, []);

  const apiMutate = useCallback((op: 'create' | 'update' | 'remove' | 'upsert', collection: CollectionName, payload: Record<string, unknown>): Promise<void> => {
    if (!DATA_API_URL) return Promise.resolve();
    const actorId = localStorage.getItem(SESSION_KEY) ?? undefined;
    const task = queueRef.current.then(async () => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(PRODUCTION_MODE ? authHeaders() : {}) };
      const res = await fetch(`${DATA_API_URL}/api/mutate`, {
        method: 'POST', headers,
        body: JSON.stringify({ op, collection, ...payload, ...(PRODUCTION_MODE ? {} : { actorId }) }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: { message: res.statusText } }));
        throw new Error(err?.error?.message ?? `Backend error (${res.status})`);
      }
      if (PRODUCTION_MODE) await refresh();
      else setDb((await res.json()).db as Database);
      setBackendError(null);
    });
    queueRef.current = task.catch((e) => setBackendError((e as Error).message || 'Operation failed'));
    return task;
  }, [refresh]);

  const create = useCallback(<K extends CollectionName>(collection: K, item: Entity<K>): Entity<K> => {
    if (DATA_API_URL) void apiMutate('create', collection, { item });
    else setDb((prev) => ({ ...prev, [collection]: [item, ...(prev[collection] as unknown[])] } as Database));
    return item;
  }, [apiMutate]);

  const update = useCallback(<K extends CollectionName>(collection: K, id: ID, patch: Partial<Entity<K>>): void => {
    if (DATA_API_URL) void apiMutate('update', collection, { id, patch });
    else setDb((prev) => ({
      ...prev,
      [collection]: (prev[collection] as unknown[]).map((it) =>
        (it as { id: ID }).id === id ? { ...(it as object), ...(patch as object) } : it),
    } as Database));
  }, [apiMutate]);

  const remove = useCallback(<K extends CollectionName>(collection: K, id: ID): void => {
    if (DATA_API_URL) void apiMutate('remove', collection, { id });
    else setDb((prev) => ({ ...prev, [collection]: (prev[collection] as unknown[]).filter((it) => (it as { id: ID }).id !== id) } as Database));
  }, [apiMutate]);

  const upsert = useCallback(<K extends CollectionName>(collection: K, item: Entity<K>): void => {
    if (DATA_API_URL) void apiMutate('upsert', collection, { item });
    else setDb((prev) => {
      const list = prev[collection] as unknown[];
      const exists = list.some((it) => (it as { id: ID }).id === (item as { id: ID }).id);
      return { ...prev, [collection]: exists ? list.map((it) => (it as { id: ID }).id === (item as { id: ID }).id ? item : it) : [item, ...list] } as Database;
    });
  }, [apiMutate]);

  const audit = useCallback((action: string, entity: string, entityId: ID, details: string, actorId?: ID): void => {
    const entry: AuditLog = {
      id: uid('aud'), organizationId: db.organizations[0]?.id ?? 'org_demo',
      actorId: actorId ?? 'system', action, entity, entityId, details, createdAt: now(),
    };
    if (DATA_API_URL) void apiMutate('create', 'auditLogs', { item: entry });
    else setDb((prev) => ({ ...prev, auditLogs: [entry, ...prev.auditLogs] }));
  }, [db.organizations, apiMutate]);

  const notify = useCallback((userId: ID, type: NotificationType, title: string, body: string, link?: string): void => {
    const n: AppNotification = {
      id: uid('ntf'), organizationId: db.organizations[0]?.id ?? 'org_demo', userId, type,
      title, body, link, read: false, createdAt: now(),
    };
    if (DATA_API_URL) void apiMutate('create', 'notifications', { item: n });
    else setDb((prev) => ({ ...prev, notifications: [n, ...prev.notifications] }));
  }, [db.organizations, apiMutate]);

  const resetDemo = useCallback((): void => {
    if (PRODUCTION_MODE) { setBackendError('Demo data reset is disabled in production.'); return; }
    const seeded = buildDemoDatabase();
    if (DATA_API_URL) {
      queueRef.current = queueRef.current.then(async () => {
        const res = await fetch(`${DATA_API_URL}/api/db`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(seeded),
        });
        if (!res.ok) throw new Error(`Reset failed (${res.status})`);
        setDb(seeded);
      }).catch((e) => setBackendError((e as Error).message));
      return;
    }
    clearDatabase();
    setDb(seeded);
  }, []);

  const value = useMemo<DataContextValue>(() => ({
    db, create, update, remove, upsert, audit, notify, resetDemo, backend, ready,
    backendError, setBackendError, refresh,
  }), [db, create, update, remove, upsert, audit, notify, resetDemo, backend, ready, backendError, refresh]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
