# Typebot & Dify Analysis

## Typebot

| Field | Value |
|---|---|
| Path | `D:\saas-whatsapp-refs\typebot` |
| Commit | `532c83e78cf2ad3c7b86e7db847456609e363213` |
| License | **FSL-1.1-Apache-2.0** (Competing Use restricted) |
| Stack | Bun/Nx monorepo, Next.js 16, React 19, Prisma, oRPC |

### Structure

- Apps: `builder`, `viewer`, `workflows`, docs/landing
- Packages: `bot-engine`, `typebot` schemas, `blocks-*`, `conditions`, `variables`, `events`, `whatsapp`, `chat-session`, `forge`, embeds

### Visual builder

Custom canvas (not React Flow): `apps/builder/src/features/graph/` — Groups → Blocks → Items, edges, pan/zoom, DnD.

### Execution

- `packages/bot-engine/src/{startBotFlow,continueBotFlow,walkFlowForward,executeLogic}.ts`
- Draft `Typebot` vs published `PublicTypebot` snapshot
- Session: variables, `currentBlockId`, channel metadata
- Conditions: ordered items, AND/OR (`packages/conditions`)
- WhatsApp: `packages/whatsapp/src/resumeWhatsAppFlow.ts`

### Emulate (ideas)

1. Draft vs published immutable runtime snapshot  
2. Session + variables + current step  
3. Condition-first routing before canvas  
4. Thin channel adapter  
5. Invalid-reply / timeout event paths  
6. Execution logs per step  

### Avoid early

Full custom graph editor, Forge marketplace, `isolated-vm` user scripts, dual MySQL/Postgres, embed product surface, PartyKit/Inngest until needed.

### Legal

Do **not** ship Typebot source or a competing visual-bot SaaS derived from it. Clean-room rules engine is the path.

---

## Dify

| Field | Value |
|---|---|
| Path | `D:\saas-whatsapp-refs\dify` |
| Commit | `61a7d5ac14bea3a7acec6106c9172d208a6e2259` |
| License | Apache-2.0 modified — **multi-tenant SaaS needs commercial license** |
| Stack | Python Flask API + Celery; Next.js web; Postgres; Redis; many VDB plugins |

### Architecture

- Tenancy: `Tenant` + `TenantAccountJoin` (`api/models/account.py`)
- Apps: chat, completion, workflow, agent modes (`api/models/model.py`)
- Model abstraction: `api/core/model_manager.py` + plugin providers
- RAG pipeline: extract → transform → embed → load (`api/services/knowledge/indexing/execution.py`)
- Chunk processors: paragraph, parent-child, QA (`api/core/rag/index_processor/`)
- Retrieval: `dataset_retrieval.py`, hybrid vector+keyword, rerank
- Workflow UI: React Flow under `web/app/components/workflow/` (very large)
- Quotas: `api/core/app/llm/quota.py`, `credit_usage.py`
- Memory: `api/core/memory/token_buffer_memory.py`

### Emulate (light RAG)

1. Phased document indexing  
2. Single paragraph chunk strategy  
3. Top-k retrieval (+ optional keyword hybrid later)  
4. Attach one knowledge collection to assistant  
5. Token-budgeted history  
6. Per-tenant hard caps on AI spend  

### Avoid

25+ vector DB providers, multi-dataset routers, agent_v2/plugin marketplace, full workflow product, Celery fan-out until scale demands it, forking Dify as multi-tenant SaaS.

### Legal

Operating multi-tenant SaaS from Dify source requires LangGenius commercial authorization. nucleoflow rebuilds RAG/assistant UX independently.

---

## Mapping to nucleoflow modules

| BC module | Primary inspiration | Secondary |
|---|---|---|
| Automations (rules first) | Typebot engine concepts | Chatwoot automation_rules JSON |
| Visual editor (later) | Typebot graph UX | Dify React Flow (study only) |
| Assistants + prompts | Dify app config | Chatwoot Captain (study) |
| Knowledge / RAG | Dify paragraph indexing | — |
| Provider abstraction | Dify ModelManager | — |
| Cost control | Dify quota reserve/commit | — |
