# Phase 0 — Executive Summary

**Status:** Research complete. **Implementation blocked pending your approval.**

## 1. Workspace

`D:\saas-whatsapp` was empty. No git, no code. Phase 0 created `docs/research/*` only. Reference clones live in `D:\saas-whatsapp-refs\` (outside product).

## 2. References verified

All six GitHub repos accessible and shallow-cloned at pinned commits (see `00_RESEARCH_INDEX.md`).

## 3. What each reference contributes

| Project | Role for BC | Do not take |
|---|---|---|
| **Chatwoot** | Inbox UX, tenancy, conversation ops, Cloud WA + Embedded Signup patterns | Omnichannel, EE tree, Rails/Sidekiq stack |
| **Evolution API** | Meta Cloud send/webhook patterns | Baileys, multi-broker, their Manager UI |
| **OpenWA** | Outbox, idempotency, scoped keys | Puppeteer/Baileys engines |
| **WAHA** | Session lifecycle / API clarity | All unofficial engines |
| **Typebot** | Draft/publish, session walker, conditions | FSL code, visual builder early |
| **Dify** | Light RAG phases, model abstraction, quotas | Multi-tenant fork, multi-VDB, agent IDE |

## 4. License red flags

- **Typebot FSL** and **Dify multi-tenant clause** → study only, clean-room rebuild.  
- **Evolution** extra conditions if shipping their frontend.  
- **Chatwoot enterprise/** separately licensed.  
- Unofficial WA engines: Meta ToS risk regardless of OSS license.

## 5. Recommended architecture (one product)

pnpm monorepo → `apps/web` (Next) + `apps/api` (Fastify) + packages `database`, `shared`, `integrations`, `ai`.  
Shared Postgres + RLS. Meta Cloud only. PG-backed jobs. OpenAI via provider interface. Supabase Auth/Storage/Realtime.

## 6. MVP spine

Onboarding → connect WA (test number) → inbox → AI assistant + light knowledge → rules automations → templates → analytics basics.

## 7. Documentation produced

| File | Content |
|---|---|
| `00_RESEARCH_INDEX.md` | Resume index |
| `01_WORKSPACE_DIAGNOSIS.md` | Empty workspace |
| `02_REPO_ACCESS_AND_LICENSES.md` | Access + licenses |
| `03_CHATWOOT_ANALYSIS.md` | Chatwoot deep dive |
| `04_WHATSAPP_GATEWAYS_ANALYSIS.md` | Evolution/OpenWA/WAHA |
| `05_TYPEBOT_DIFY_ANALYSIS.md` | Typebot + Dify |
| `06_FUNCTIONAL_MATRIX.md` | Feature matrix |
| `07_DEPENDENCY_MATRIX.md` | Deps policy |
| `08_UI_UX_INVENTORY.md` | UI + navigation |
| `09_ARCHITECTURE_PROPOSAL.md` | Architecture |
| `10_DATABASE_MODEL_PROPOSAL.md` | Schema plan |
| `11_META_SECURITY_PERF_COSTS.md` | Meta/security/perf/cost |
| `12_ROADMAP_RISKS_APPROVALS.md` | Roadmap + **approval checklist** |

## 8. Design systems (approved visually)

| Surface | Decision |
|---|---|
| Landing | Refero Ditto — assets in `landing/` (+ root token files) |
| Panel | `plantilla-pro-2026` (TailAdmin Pro 2.2.1) |
| Isolation | **Never mix** — ADR-001 |

Proposed split: `apps/marketing` (Ditto) + `apps/web` (TailAdmin).

## 9. Next step

Review remaining items in `12_ROADMAP_RISKS_APPROVALS.md`.  
On full approval → Phase 1 design (more ADRs, schema v1) **without** feature coding until Phase 2 is explicitly started.
