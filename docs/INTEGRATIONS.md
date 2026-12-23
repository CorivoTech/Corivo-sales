# Integrations

## Server-side adapters implemented

`server/adapters/` contains real, credential-gated adapters: `ai.mjs` (OpenAI/Anthropic-compatible, permission-aware context, timeouts, no binding actions), `n8n.mjs` (HMAC-SHA256 webhook signing, workflow test/trigger), `zoho.mjs` (OAuth authorize/token exchange/refresh, read-only connection test), `microsoft.mjs` (Graph OAuth, `/me` test, `sendMail`, `createCalendarEvent`), `storage.mjs` (private uploads, MIME/size validation, 120 s signed URLs), and `http-client.mjs` (timeouts, retries, `NOT_CONFIGURED` states). Status endpoints: `GET /api/integrations/status` and `POST /api/integrations/:name/test`; CLI: `npm run check:integrations`. All adapters report `NOT_CONFIGURED` until a real test succeeds.

## Status model

Every integration has a real state: `Not configured` → `Configuration saved` → `Connected` / `Error`. The app **never** shows a connected badge without a successful authentication and test. In this environment all adapters are unconfigured, which is displayed clearly in the Integrations page.

Adapters prepared: **Zoho CRM, Outlook, Microsoft Teams, Microsoft Calendar, n8n, Supabase, Website Lead Forms, Telephony Provider**.

Configuration forms store only non-secret settings locally. Secrets belong in server-side environment variables (see `ENVIRONMENT_SETUP.md`) and are never sent to or displayed in the browser.

## CRM source-of-truth architecture

- The built-in Supabase-backed model is the default system of record. The application works fully without Zoho.
- A dedicated CRM service layer (the Integrations page adapter plus a future server-side sync function) is the only place that talks to Zoho. No UI component imports Zoho SDKs.
- When Zoho is configured as system of record:
  - Authoritative fields are defined in that layer; application-only fields (scores, activities, targets, audit data) remain local.
  - Each local record stores an `external_id` and last-sync timestamp (planned columns/`sync_logs`).
  - Duplicate detection matches on email/domain/external ID before creating records.
  - Conflicts, failures and retries are recorded in `sync_logs`; failed syncs are surfaced as integration errors.
- Zoho is **not** configured here, so no synchronization occurs and no external IDs are claimed.

## Email & calendar

- Email adapters use OAuth configured server-side. Delivery status is only marked "Sent via provider" after a confirmed provider response; otherwise drafts are labelled "Logged locally".
- Calendar integration is optional. Scheduling a meeting in Corivo does **not** create an external calendar event unless a calendar provider is connected and confirms success. Timestamps are stored UTC and displayed in the configured timezone.

## AI provider

Provider abstraction is prepared. With no `VITE_AI_PROVIDER`/`VITE_AI_API_KEY`, the AI module shows a configuration state and answers only with local, rule-based summaries of authorized records. No facts are invented and no external calls are made.

## Supabase

Set `VITE_DATA_BACKEND=supabase` and provide `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` to switch the data adapter. Service-role credentials must remain server-side only.
