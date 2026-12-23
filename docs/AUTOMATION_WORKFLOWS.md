# Automation Workflows

## Catalogue

The Automation Centre manages 13 workflow configurations:

1. Website inquiry → Create lead
2. New lead → Notify assigned employee
3. New lead → Assign based on configured rules
4. Lead not contacted → Create reminder
5. Follow-up overdue → Notify employee
6. High-priority opportunity → Notify manager
7. Meeting scheduled → Send configured notification
8. Proposal sent → Create follow-up
9. Opportunity closed won → Trigger customer handover
10. Opportunity inactive → Alert owner
11. New inquiry → Classify and route
12. Daily sales summary → Notify management
13. Weekly sales report → Generate management summary

Each workflow exposes: name, trigger, action, category, enabled flag, `configured` flag, webhook path, last/next run.

## Features

- Enable/disable (requires `automation:manage`).
- Configuration screen (non-secret settings only).
- Execution history with status, message and duration.
- Retry for failed executions.
- Manual run action.

## Honesty rules

Production execution uses `server/adapters/n8n.mjs`: `N8N_BASE_URL`, `N8N_API_KEY`, `N8N_WEBHOOK_SECRET`; outbound payloads are signed with HMAC-SHA256 (`X-Corivo-Signature`) and triggered only via `POST /api/automations/:id/trigger` with `automation:manage`. Read-only check: `POST /api/integrations/n8n/test`.

n8n is **not configured** in this environment. Therefore:

- No workflow is shown as operational; `configured` is false until a user saves a configuration, and even then the UI states that n8n must be connected.
- Manual run and retry refuse to execute and do not record a fabricated success when n8n is missing.
- Execution history currently contains clearly labelled local demo records.

When configured, a server-side function should sign and post to the n8n webhook, store the response, and never expose webhook secrets to the browser.
