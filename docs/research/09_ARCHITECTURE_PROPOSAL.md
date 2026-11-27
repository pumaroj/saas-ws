# Architecture Proposal (awaiting approval)

## Goals

Single integrated SaaS: WhatsApp Cloud API + AI assistants + human inbox + light automations + light RAG.  
Modular monolith. Multi-tenant from day one. Lean ops (no Docker, no unofficial WA, Redis optional).

## High-level diagram

```text
┌─────────────────────────────────────────────────────────────┐
│ apps/web (Next.js App Router)                               │
│  Auth UI · Inbox · Settings · Onboarding · i18n             │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTPS JSON / OpenAPI
┌───────────────────────────▼─────────────────────────────────┐
│ apps/api (Fastify, Node LTS)                                │
│  AuthZ · Tenancy · REST · Webhooks · Job runner             │
│  modules: orgs, channels, conversations, contacts,          │
│           assistants, knowledge, automations, billing stubs │
└───────┬─────────────┬─────────────┬─────────────┬───────────┘
        │             │             │             │
   packages/     packages/     packages/     Supabase
   database      integrations  ai            Auth/Storage/
   (Drizzle)     (Meta WA)     (OpenAI+)     Realtime/Postgres
```

## Repository structure (proposed)

```text
nucleoflow/
├── apps/
│   ├── marketing/           # Next.js — landing ONLY (Ditto / Refero tokens)
│   ├── web/                 # Next.js — product panel ONLY (from plantilla-pro-2026)
│   └── api/                 # Fastify
├── packages/
│   ├── database/            # Drizzle schema, migrations
│   ├── shared/              # Zod schemas, types, constants (no shared styled UI)
│   ├── integrations/        # Meta WhatsApp client + adapters
│   └── ai/                  # Provider interface + OpenAI adapter + light RAG
├── docs/
├── scripts/
├── tests/
├── .cursor/rules/
├── plantilla-pro-2026/      # Reference template (migrate into apps/web; do not mix with landing)
├── landing/                 # Landing style extracts (migrate into apps/marketing)
├── .env.example
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

**Design isolation:** `apps/marketing` and `apps/web` must not share CSS themes or UI component libraries. See ADR-001.

Turborepo: **not** initially — revisit if build orchestration hurts.

## Multi-tenancy

| Control | Mechanism |
|---|---|
| Identity | Supabase Auth user → `organization_members` → active `organization_id` |
| Data | Shared Postgres + `organization_id` on tenant tables |
| DB enforcement | RLS policies (Supabase) |
| API enforcement | Resolve tenant from session; never trust client-sent tenant alone |
| Storage | Path prefix `/org/{id}/…` + policies |
| Realtime | Channel names scoped by org (+ conversation where needed) |
| Jobs | Each job carries `organization_id`; worker re-validates |
| Admin | Separate role `platform_admin`; audited break-glass |

## Module boundaries

| Module | Owns | Must not own |
|---|---|---|
| Orgs/Auth | Membership, roles, invites | Message sending |
| Channels | WA credentials, status, health | Inbox UI logic |
| Conversations | Threads, assignments, statuses | Provider HTTP details |
| Messages | Persist, statuses, attachments metadata | Embedding |
| Contacts | CRM-lite | Automation execution |
| Assistants | Config, versions, playground | Raw Graph calls |
| Knowledge | Docs, chunks, embeddings | Chat UI |
| Automations | Rules, executions | Model training |
| Billing | Plans/limits stubs | Payment capture until approved |

## Async processing

1. **Webhook path:** Meta POST → verify signature on raw body → insert `webhook_events` (unique external id) → 200 quickly → worker processes.  
2. **Jobs:** `background_jobs` table (PG) with `status`, `run_at`, `attempts`, `organization_id`.  
3. **Promote to Redis/BullMQ** only if measured contention/latency requires it (ADR required).

## API conventions

- Prefix: `/api/v1`
- Webhooks: `GET|POST /api/v1/webhooks/whatsapp`
- Auth: Bearer session / JWT from Supabase; service role only on server
- Errors: structured `{ code, message, requestId }` — no secrets
- OpenAPI generated from schemas

## Frontend architecture

- App Router, server components where beneficial
- Client islands for inbox (realtime + optimistic)
- TanStack Query for lists/detail
- Zod shared types from `packages/shared`
- i18n from day one (ES, IT, EN, FR)

## ADRs to write after approval (Phase 1)

1. Modular monolith vs services  
2. PG job queue vs Redis  
3. Supabase Auth vs custom  
4. RLS + API dual enforcement  
5. Meta Cloud only (reject unofficial)  
6. Rules engine before visual builder  
7. Light RAG on pgvector  

## Non-goals (architecture)

- Running Chatwoot/Evolution/OpenWA/WAHA/Typebot/Dify as dependencies  
- Per-tenant containers  
- Omnichannel parity at launch  
- Local LLM hosting  
