import type { Database } from '@/types';
import { buildDemoDatabase } from './seed';

export const DB_KEY = 'corivo_sales_db_v1';
export const SESSION_KEY = 'corivo_sales_session_v1';

export function loadDatabase(): Database {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Database;
      // Basic shape guard — re-seed if corrupted or from an incompatible version.
      if (parsed && Array.isArray(parsed.leads) && Array.isArray(parsed.users)) return parsed;
    }
  } catch {
    // fall through to seed
  }
  const seeded = buildDemoDatabase();
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db: Database): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch (e) {
    // Quota exceeded — surface to console; app still works in-memory.
    console.error('Corivo Sales: unable to persist data', e);
  }
}

export function clearDatabase(): void {
  localStorage.removeItem(DB_KEY);
}
