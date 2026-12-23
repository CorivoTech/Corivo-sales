# API / Service Documentation

The production API is `server/production.mjs` (Supabase Auth JWT + server RBAC + Zod + RLS-enforced queries). All responses use `{ ok: true, data }` or `{ ok: false, error: { code, message }, requestId }`. Development mode uses `server/index.mjs` with the same `DataContext` contract in `src/data/DataContext.tsx`.

## Production endpoints

| Method & path | Auth | Purpose |
|---|---|---|
| `GET /api/health`, `GET /api/health/ready` | Public | Liveness; readiness checks real DB (503 if unavailable) |
| `POST /api/auth/login`, `POST /api/auth/reset`, `GET /api/auth/me`, `POST /api/auth/logout` | Public / Bearer | Supabase Auth |
| `GET /api/workspace` | Bearer | RLS-filtered workspace in frontend domain shape |
| `GET /api/resources/:collection` | Bearer | Paginated (`page`, `pageSize`), sortable (`orderBy`, `order`), searchable (`q`) resource listing |
| `POST /api/mutate` | Bearer + permission | `create` / `update` / `remove` with translation, audit and RLS |
| `POST /api/leads/:id/convert`, `POST /api/opportunities/:id/stage`, `POST /api/proposals/:id/approve` | Bearer + permission | Transactional PostgreSQL RPCs |
| `POST /api/webhooks/website-lead` | Public (rate-limited, honeypot, Zod) | Public lead submission with duplicate detection |
| `GET /api/integrations/status`, `POST /api/integrations/:name/test` | Bearer (`integrations:manage`) | Honest connection status / read-only tests |
| `POST /api/ai/query` | Bearer (`ai:use`) | Permission-aware AI query (503 if unconfigured) |
| `POST /api/automations/:id/trigger` | Bearer (`automation:manage`) | Signed n8n trigger |
| `POST /api/files`, `GET /api/files/:id`, `DELETE /api/files/:id` | Bearer | Private storage with 120 s signed URLs |

Security headers, CORS allowlist and per-IP sliding-window rate limiting are applied to all routes.

## Data operations

```ts
create<K extends CollectionName>(collection: K, item: Entity<K>): Entity<K>
update<K extends CollectionName>(collection: K, id: ID, patch: Partial<Entity<K>>): void
remove<K extends CollectionName>(collection: K, id: ID): void
upsert<K extends CollectionName>(collection: K, item: Entity<K>): void
audit(action, entity, entityId, details, actorId?): void
notify(userId, type, title, body, link?): void
resetDemo(): void
```

Collections: `organizations`, `users`, `teams`, `leadSources`, `leads`, `statusHistory`, `contacts`, `companies`, `opportunities`, `activities`, `meetings`, `proposals`, `campaigns`, `targets`, `notifications`, `communications`, `emailTemplates`, `notes`, `auditLogs`, `workflows`, `executions`, `integrations`.

Every write automatically persists to storage and triggers a re-render. Audit events are appended for important actions (lead/proposal/activity/opportunity/meeting/user/config changes).

## Business services

### `src/services/scope.ts`

`scopedLeads`, `scopedOpportunities`, `scopedActivities`, `scopedMeetings`, `scopedProposals`, `scopedContacts`, `scopedCompanies`, `scopedTargets`. Leadership/ops roles receive organization-wide rows; other roles receive only records they own or are assigned to.

### `src/services/analytics.ts`

| Function | Returns |
| --- | --- |
| `computeKPIs(db, user)` | 10 KPIs (leads, qualified, active opps, pipeline, weighted, won revenue, conversion, pending/overdue follow-ups) |
| `revenueOverTime`, `leadTrend`, `conversionTrends` | Monthly series |
| `salesFunnel`, `opportunityByStage`, `pipelineByStage` | Stage aggregates |
| `leadSourcePerformance`, `campaignPerformance` | Acquisition analytics |
| `employeePerformance`, `targetVsAchievement` | People analytics |
| `wonVsLost`, `followUpPerformance`, `proposalPerformance`, `lostOpportunities`, `salesForecast` | Specialized metrics |
| `proposalTotal` | Correct line-item + discount + tax total |
| `buildReport(name, db, user)` | `{ columns, rows, note }` for 15 named reports |
| `REPORT_NAMES` | The 15 report identifiers |

`buildReport` always applies the caller's scope; estimates and forecasts are labelled via `note`.

## Endpoint mapping (when backend enabled)

| Operation | Suggested endpoint |
| --- | --- |
| List leads (pagination/filter/sort) | `GET /rest/v1/leads` (Supabase) or Edge Function `leads-list` |
| Create lead | `POST /functions/v1/leads-create` |
| Bulk assign/archive | `POST /functions/v1/leads-bulk` |
| CSV import/export | `POST /functions/v1/leads-import`, `GET /functions/v1/leads-export` |
| Move pipeline stage | `POST /functions/v1/opportunities-stage` |
| Approve proposal | `POST /functions/v1/proposals-approve` |
| Analytics/report | `POST /functions/v1/reports` (server computes from RLS-scoped data) |
| AI query | `POST /functions/v1/ai-assistant` |
| n8n trigger | `POST /functions/v1/automation-trigger` |

Conventions: consistent JSON `{ data, error }`; authentication via Supabase session; authorization rechecked on the server; validation with Zod equivalents server-side; audit log written in the same transaction as the change.

## Validation

Forms use Zod schemas colocated with their pages (`Leads`, `Contacts`, `Companies`, `Opportunities`, `Activities`, `Meetings`, `Proposals`, `Campaigns`, `Targets`, `Team`). Server implementations must validate the same rules; client validation is never the only gate.
