# Functional Matrix (Phase 0)

Columns: Reference | Module | Feature | Description | Observed behaviour | Evidence | Direct deps | Indirect deps | Business rules | Complexity | Priority (BC) | Risks | Own implementation | Impl | Tests | Parity

Priority: **P0** MVP · **P1** near-term · **P2** later · **P3** out of scope / deferred  
Complexity: L / M / H / VH  
Impl/Tests/Parity: `n/a` until implementation starts

---

## Inbox & conversations (Chatwoot-led)

| Ref | Module | Feature | Description | Behaviour | Evidence | Direct | Indirect | Rules | Cx | Pri | Risks | Own impl | Imp | Tst | Par |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Chatwoot | Inbox | Conversation list | Filterable list of threads | Status filters, unread, virtualized | `ChatList.vue`, `ConversationList.vue` | Conversations API | Contacts, channels | Tenant isolation | M | P0 | N+1 queries | Cursor pagination + virtual list | n/a | n/a | planned |
| Chatwoot | Inbox | Message panel | Chronological messages | Lazy history, private notes | `ConversationBox.vue`, `MessagesView.vue` | Messages | Attachments, realtime | Private not sent to WA | M | P0 | Media size | Cursor history + status ticks | n/a | n/a | planned |
| Chatwoot | Inbox | Contact sidebar | Contact detail + actions | Notes, attrs, assign | `ContactPanel.vue` | Contacts | Tags, custom fields | Org-scoped | M | P0 | Overfetch | Compact side panel | n/a | n/a | planned |
| Chatwoot | Inbox | Assignment | Assign agent/team | Manual + auto policies | `conversation.rb`, assignment jobs | Members, teams | Notifications | Role checks | M | P0 | Race conditions | Assignee + optional team | n/a | n/a | planned |
| Chatwoot | Inbox | Labels | Tag conversations | Multi-label | `label.rb`, Labelable | Tags | Automations | Unique per org | L | P0 | — | org tags M:N | n/a | n/a | planned |
| Chatwoot | Inbox | Canned responses | Quick replies | Insert into composer | `canned_response.rb` | — | i18n | Org-scoped | L | P0 | — | Short replies CRUD | n/a | n/a | planned |
| Chatwoot | Inbox | Private notes | Internal messages | `messages.private` | `message.rb` | Messages | — | Never to channel | L | P0 | Leak via API | `visibility=private` | n/a | n/a | planned |
| Chatwoot | Inbox | Realtime updates | Live inbox | ActionCable events | `actionCable.js` | Redis/Cable | Auth tokens | Tenant channels | H | P0 | Fan-out cost | Supabase Realtime scoped | n/a | n/a | planned |
| Chatwoot | Reports | Metrics | Volume, FRT, resolution | Reporting events + rollups | `reporting_events` | Messages | Jobs | Aggregation lag | H | P1 | Heavy queries | Progressive aggregates | n/a | n/a | planned |
| Chatwoot | Channels | Omnichannel | Email, IG, Telegram… | Many channel models | `app/models/channel/*` | Per-channel SDKs | Jobs | — | VH | P3 | Scope creep | Adapter interface only; WA first | n/a | n/a | out |
| Chatwoot | Help center | Portals/articles | Knowledge site | Portals + embeddings | `portals`, `articles` | Search/vector | — | — | H | P3 | Overlap with KB | Use knowledge module instead | n/a | n/a | out |
| Chatwoot | Campaigns | Broadcast | WA campaigns | Batch jobs | `campaigns` | WA provider | Limits | Meta policies | H | P2 | Ban risk | Later; template-aware | n/a | n/a | deferred |

---

## WhatsApp channel (Evolution / Meta + OpenWA reliability)

| Ref | Module | Feature | Description | Behaviour | Evidence | Direct | Indirect | Rules | Cx | Pri | Risks | Own impl | Imp | Tst | Par |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Evolution | Channel | Cloud send/receive | Official Graph API | HTTP Graph + webhook | `whatsapp.business.service.ts`, `meta.router.ts` | Meta credentials | Messages | Signature, windows | H | P0 | Meta policy | Fastify webhook + Graph client | n/a | n/a | planned |
| Evolution | Channel | Instance model | Per-number instance | Token, status, integration type | `instance.controller.ts` | DB | Events | One number ↔ org channel | M | P0 | Cred leak | `channels` + encrypted creds | n/a | n/a | planned |
| Evolution | Events | Multi-broker | Kafka/Rabbit/… | Fan-out | `event/*` | Brokers | — | — | VH | P3 | Ops cost | Single PG outbox | n/a | n/a | out |
| OpenWA | Reliability | Webhook outbox | Durable delivery | Idempotent keys, redrive | `webhook-outbox.service.ts` | Queue/DB | HTTP | At-least-once + dedupe | M | P0 | Poison messages | `webhook_events` + jobs | n/a | n/a | planned |
| OpenWA | Reliability | Send idempotency | Client Idempotency-Key | Interceptor | `SendIdempotencyInterceptor` | Cache/DB | Messages | Same key → same result | M | P0 | Key collision | Header + unique constraint | n/a | n/a | planned |
| OpenWA/WAHA | Engines | Baileys/WEBJS | Unofficial WA Web | QR sessions | engine folders | Puppeteer/Baileys | Media | Meta ToS | VH | P3 | Ban, RAM | **Forbidden** | n/a | n/a | rejected |
| Chatwoot | Channel | Embedded Signup | Onboard client WABA | OAuth + WABA IDs | `embedded_signup_service.rb` | Meta App | Channels | Approvals needed | H | P1 | Meta review | Phase 7 architecture ready in P0 | n/a | n/a | planned |
| Chatwoot | Templates | Sync templates | From Meta | JSON on channel | templates sync jobs | Graph API | Composer | Approval states | M | P1 | Drift | `message_templates` table | n/a | n/a | planned |

---

## Automations (Typebot + Chatwoot)

| Ref | Module | Feature | Description | Behaviour | Evidence | Direct | Indirect | Rules | Cx | Pri | Risks | Own impl | Imp | Tst | Par |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Chatwoot | Automations | JSON rules | Conditions + actions | Event-driven | `automation_rule.rb` | Conversations | Tags, assign | Loop limits | M | P1 | Infinite loops | Rules engine v1 | n/a | n/a | planned |
| Typebot | Engine | Flow walker | Step session | Publish snapshot | `walkFlowForward.ts`, `PublicTypebot` | Session | Channel | Version pin | H | P1 | State bugs | Draft/publish versions | n/a | n/a | planned |
| Typebot | Editor | Visual graph | Custom canvas | Groups/blocks/edges | `features/graph/*` | Editor state | Blocks | — | VH | P2 | UX cost | Defer; form/list editor first | n/a | n/a | deferred |
| Typebot | Blocks | Script/Forge | User JS + plugins | isolated-vm | variables/forge | VM | — | Security | VH | P3 | RCE | Server-side actions only | n/a | n/a | out |

---

## AI & knowledge (Dify-led)

| Ref | Module | Feature | Description | Behaviour | Evidence | Direct | Indirect | Rules | Cx | Pri | Risks | Own impl | Imp | Tst | Par |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dify | Assistants | App config | Prompt, model, tools | Modes chat/agent/workflow | `models/model.py`, app_config | Providers | Channels | Tenant scope | H | P1 | Prompt injection | `assistants` + versions | n/a | n/a | planned |
| Dify | RAG | Index pipeline | Extract→chunk→embed | Celery tasks | `indexing/execution.py` | Storage, embeddings | pgvector | Tenant filter | H | P1 | Cost, hallucination | Light paragraph RAG | n/a | n/a | planned |
| Dify | RAG | Multi-VDB | 25+ backends | Plugin factories | `providers/vdb/*` | Many drivers | — | — | VH | P3 | Ops | pgvector only | n/a | n/a | out |
| Dify | Agents | Tools/MCP | Tool calling | Large tool stack | `core/tools/*` | Models | Network | SSRF | VH | P2 | Abuse | Minimal tools first | n/a | n/a | deferred |
| Dify | Cost | Quotas | Reserve/commit tokens | Credit pool | `quota.py` | Billing | Assistants | Hard caps | M | P0 | Surprise bills | `ai_usage` + limits | n/a | n/a | planned |
| Chatwoot | Captain | Copilot AI | Inbox AI features | Captain tables | schema `captain_*` | OpenAI | Conversations | Feature flags | H | P2 | Overlap | Own assistants module | n/a | n/a | deferred |

---

## Platform (cross-cutting)

| Ref | Module | Feature | Description | Behaviour | Evidence | Direct | Indirect | Rules | Cx | Pri | Risks | Own impl | Imp | Tst | Par |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| All | Auth | Login/members | Multi-user orgs | Roles | Various | Auth provider | RLS | Session→tenant | M | P0 | IDOR | Supabase Auth + membership | n/a | n/a | planned |
| Chatwoot | Teams | Teams | Group assign | Team members | `team.rb` | Users | Conversations | Org scope | L | P1 | — | Optional teams | n/a | n/a | planned |
| — | Billing | Plans | Stripe later | — | — | Stripe | Limits | No fake payments | M | P2 | PCI | Design only until model approved | n/a | n/a | deferred |
| — | i18n | 4 languages | ES/IT/EN/FR | — | — | UI strings | Dates/TZ | UTC storage | M | P0 | Missing keys | next-intl or equivalent | n/a | n/a | planned |

## Interdependency map (summary)

```text
Auth/Org → Channels → Webhooks → Messages → Conversations → Inbox UI
                ↘ Assistants / Automations / Knowledge
Messages → AI usage → Limits
Conversations → Assignments / Tags / Notes / Realtime
Templates ← Meta ↔ Composer (outside 24h window)
```
