// ---------------------------------------------------------------------------
// Corivo Sales — local development backend API
// Node built-in HTTP + JSON file persistence. No external credentials required.
// Mirrors the role permission matrix in src/auth/permissions.ts.
// ---------------------------------------------------------------------------
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '127.0.0.1';

const FULL = [
  'org:manage', 'users:manage', 'roles:manage', 'settings:manage', 'audit:view',
  'leads:view', 'leads:view_all', 'leads:create', 'leads:edit', 'leads:delete',
  'leads:assign', 'leads:import', 'leads:export',
  'contacts:view', 'contacts:view_all', 'contacts:create', 'contacts:edit', 'contacts:delete',
  'companies:view', 'companies:create', 'companies:edit', 'companies:delete',
  'opportunities:view', 'opportunities:view_all', 'opportunities:create', 'opportunities:edit',
  'opportunities:delete', 'opportunities:stage',
  'pipeline:view', 'pipeline:view_all',
  'activities:view', 'activities:view_all', 'activities:create', 'activities:edit', 'activities:delete',
  'meetings:view', 'meetings:create', 'meetings:edit',
  'proposals:view', 'proposals:create', 'proposals:edit', 'proposals:approve', 'proposals:discount',
  'communications:view', 'communications:send',
  'targets:view', 'targets:view_all', 'targets:manage',
  'team:view', 'team:manage',
  'campaigns:view', 'campaigns:manage', 'sources:manage',
  'analytics:view', 'analytics:view_all', 'reports:export',
  'automation:manage', 'integrations:manage', 'ai:use',
];

const ROLE_PERMISSIONS = {
  founder: FULL,
  sales_manager: FULL.filter((p) => !['org:manage', 'roles:manage', 'settings:manage', 'audit:view'].includes(p)),
  business_development_manager: ['leads:view', 'leads:view_all', 'leads:create', 'leads:edit', 'leads:assign', 'leads:export', 'contacts:view', 'contacts:view_all', 'contacts:create', 'contacts:edit', 'companies:view', 'companies:create', 'companies:edit', 'opportunities:view', 'opportunities:view_all', 'opportunities:create', 'opportunities:edit', 'opportunities:stage', 'pipeline:view', 'pipeline:view_all', 'activities:view', 'activities:view_all', 'activities:create', 'activities:edit', 'meetings:view', 'meetings:create', 'meetings:edit', 'proposals:view', 'proposals:create', 'proposals:edit', 'communications:view', 'communications:send', 'targets:view', 'targets:view_all', 'team:view', 'campaigns:view', 'campaigns:manage', 'analytics:view', 'analytics:view_all', 'reports:export', 'ai:use'],
  sales_executive: ['leads:view', 'leads:create', 'leads:edit', 'leads:export', 'contacts:view', 'contacts:create', 'contacts:edit', 'companies:view', 'companies:create', 'opportunities:view', 'opportunities:create', 'opportunities:edit', 'opportunities:stage', 'pipeline:view', 'activities:view', 'activities:create', 'activities:edit', 'meetings:view', 'meetings:create', 'meetings:edit', 'proposals:view', 'proposals:create', 'proposals:edit', 'communications:view', 'communications:send', 'targets:view', 'team:view', 'campaigns:view', 'analytics:view', 'ai:use'],
  account_manager: ['leads:view', 'contacts:view', 'contacts:edit', 'companies:view', 'companies:edit', 'opportunities:view', 'opportunities:edit', 'opportunities:stage', 'pipeline:view', 'activities:view', 'activities:create', 'activities:edit', 'meetings:view', 'meetings:create', 'meetings:edit', 'proposals:view', 'communications:view', 'communications:send', 'targets:view', 'team:view', 'analytics:view', 'ai:use'],
  sales_operations_admin: ['org:manage', 'settings:manage', 'users:manage', 'sources:manage', 'leads:view', 'leads:view_all', 'leads:import', 'leads:export', 'leads:edit', 'leads:assign', 'contacts:view', 'contacts:view_all', 'companies:view', 'opportunities:view', 'opportunities:view_all', 'pipeline:view', 'pipeline:view_all', 'activities:view', 'activities:view_all', 'meetings:view', 'proposals:view', 'communications:view', 'targets:view', 'targets:view_all', 'team:view', 'campaigns:view', 'campaigns:manage', 'analytics:view', 'analytics:view_all', 'reports:export', 'automation:manage', 'integrations:manage', 'ai:use'],
};

// Collection + operation -> required permission. Internal/system collections are exempt.
const PERMISSION_MAP = {
  leads: { create: 'leads:create', update: 'leads:edit', remove: 'leads:delete', upsert: 'leads:edit' },
  contacts: { create: 'contacts:create', update: 'contacts:edit', remove: 'contacts:delete', upsert: 'contacts:edit' },
  companies: { create: 'companies:create', update: 'companies:edit', remove: 'companies:delete', upsert: 'companies:edit' },
  opportunities: { create: 'opportunities:create', update: 'opportunities:edit', remove: 'opportunities:delete', upsert: 'opportunities:edit' },
  activities: { create: 'activities:create', update: 'activities:edit', remove: 'activities:delete', upsert: 'activities:edit' },
  meetings: { create: 'meetings:create', update: 'meetings:edit', remove: 'meetings:edit', upsert: 'meetings:edit' },
  proposals: { create: 'proposals:create', update: 'proposals:edit', remove: 'proposals:edit', upsert: 'proposals:edit' },
  campaigns: { create: 'campaigns:manage', update: 'campaigns:manage', remove: 'campaigns:manage', upsert: 'campaigns:manage' },
  targets: { create: 'targets:manage', update: 'targets:manage', remove: 'targets:manage', upsert: 'targets:manage' },
  users: { create: 'users:manage', update: 'users:manage', remove: 'users:manage', upsert: 'users:manage' },
  leadSources: { create: 'sources:manage', update: 'sources:manage', remove: 'sources:manage', upsert: 'sources:manage' },
  organizations: { update: 'org:manage', upsert: 'org:manage' },
  workflows: { update: 'automation:manage', upsert: 'automation:manage' },
  integrations: { update: 'integrations:manage', upsert: 'integrations:manage' },
  emailTemplates: { create: 'settings:manage', update: 'settings:manage', remove: 'settings:manage', upsert: 'settings:manage' },
};

const SYSTEM_COLLECTIONS = new Set(['statusHistory', 'notifications', 'auditLogs', 'executions', 'notes', 'communications', 'teams']);

function loadDb() {
  try {
    if (!fs.existsSync(DB_FILE)) return null;
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    console.error('[backend] failed to read DB:', e.message);
    return null;
  }
}
function saveDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}
function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
}
function body(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 20_000_000) reject(new Error('Payload too large')); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  if (req.method === 'OPTIONS') return send(res, 204, {});

  try {
    if (url.pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { status: 'ok', backend: 'corivo-local-api', initialized: !!loadDb(), time: new Date().toISOString() });
    }

    if (url.pathname === '/api/db' && req.method === 'GET') {
      const db = loadDb();
      if (!db) return send(res, 404, { initialized: false, error: 'Database not initialized' });
      return send(res, 200, db);
    }

    if (url.pathname === '/api/db' && req.method === 'PUT') {
      const payload = await body(req);
      if (!payload || !Array.isArray(payload.leads) || !Array.isArray(payload.users)) {
        return send(res, 400, { error: 'Invalid database payload' });
      }
      saveDb(payload);
      return send(res, 200, { ok: true, counts: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0])) });
    }

    if (url.pathname === '/api/mutate' && req.method === 'POST') {
      const { op, collection, item, id, patch, actorId } = await body(req);
      const db = loadDb();
      if (!db) return send(res, 409, { error: 'Database not initialized' });
      if (!Array.isArray(db[collection])) return send(res, 400, { error: `Unknown collection: ${collection}` });

      // Server-side authorization mirroring ROLE_PERMISSIONS.
      const actor = db.users.find((u) => u.id === actorId && u.active);
      if (!actor) return send(res, 401, { error: 'Invalid or inactive actor' });
      const needed = PERMISSION_MAP[collection]?.[op];
      if (needed && !(ROLE_PERMISSIONS[actor.role] ?? []).includes(needed)) {
        return send(res, 403, { error: `Permission denied: ${needed}` });
      }
      if (!needed && !SYSTEM_COLLECTIONS.has(collection)) {
        return send(res, 403, { error: `Operation not permitted on ${collection}` });
      }

      const list = db[collection];
      if (op === 'create') {
        if (!item?.id) return send(res, 400, { error: 'Item must have an id' });
        if (list.some((x) => x.id === item.id)) return send(res, 409, { error: 'Duplicate id' });
        db[collection] = [item, ...list];
      } else if (op === 'update') {
        if (!id) return send(res, 400, { error: 'id is required' });
        db[collection] = list.map((x) => (x.id === id ? { ...x, ...patch } : x));
      } else if (op === 'remove') {
        db[collection] = list.filter((x) => x.id !== id);
      } else if (op === 'upsert') {
        if (!item?.id) return send(res, 400, { error: 'Item must have an id' });
        db[collection] = list.some((x) => x.id === item.id)
          ? list.map((x) => (x.id === item.id ? item : x))
          : [item, ...list];
      } else {
        return send(res, 400, { error: `Unsupported op: ${op}` });
      }

      saveDb(db);
      return send(res, 200, { ok: true, db });
    }

    return send(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error('[backend]', e.message);
    return send(res, 500, { error: e.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Corivo Sales backend API listening on http://${HOST}:${PORT}`);
  console.log(`Persistence file: ${DB_FILE}`);
});
