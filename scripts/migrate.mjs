#!/usr/bin/env node
// Version-controlled PostgreSQL migration runner.
// Usage: node scripts/migrate.mjs [--dry-run] [--confirm-destructive]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'supabase', 'migrations');
const dryRun = process.argv.includes('--dry-run');
const allowDestructive = process.argv.includes('--confirm-destructive');
const url = process.env.DATABASE_URL;

if (!url) {
  console.error('DATABASE_URL is required. See docs/DATA_MIGRATION_GUIDE.md');
  process.exit(1);
}
if (!/^postgres(ql)?:\/\//i.test(url)) {
  console.error('DATABASE_URL must be a postgresql:// connection string.');
  process.exit(1);
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const client = new pg.Client({ connectionString: url, ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false } });

try {
  await client.connect();
  await client.query(`create table if not exists public.schema_migrations (
    version text primary key, applied_at timestamptz not null default now()
  )`);
  const { rows } = await client.query('select version from public.schema_migrations order by version');
  const applied = new Set(rows.map((r) => r.version));
  const pending = files.filter((f) => !applied.has(f));

  console.log(`Applied: ${applied.size} | Pending: ${pending.length} | Dry run: ${dryRun}`);
  if (!pending.length) { console.log('Database is up to date.'); process.exit(0); }

  for (const file of pending) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const destructive = /\b(drop\s+(table|column|schema)|truncate|delete\s+from)\b/i.test(sql);
    if (destructive && !allowDestructive) {
      console.error(`${file} contains destructive statements. Re-run with --confirm-destructive after review.`);
      process.exit(3);
    }
    if (dryRun) { console.log(`[dry-run] would apply ${file}`); continue; }
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into public.schema_migrations (version) values ($1)', [file]);
      await client.query('commit');
      console.log(`Applied ${file}`);
    } catch (e) {
      await client.query('rollback');
      console.error(`Failed ${file}: ${e.message}`);
      process.exit(4);
    }
  }
} finally {
  await client.end();
}
