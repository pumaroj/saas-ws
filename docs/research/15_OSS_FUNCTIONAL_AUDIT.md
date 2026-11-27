# OSS functional audit — what to bring (not just UI)

**Date:** 2026-11-25  
**Refs:** `D:\saas-whatsapp-refs\` (Chatwoot, Evolution, OpenWA, WAHA, Typebot, Dify)  
**Rule:** Clean-room behaviours only. Never copy source, brands, or assets.  
**Product stance:** WhatsApp + AI inbox, **lighter & faster** than Chatwoot/Respond/LiveConnect.

Companion: `14_NAV_UX_COMPETITORS.md` (nav/UX). This doc = **features**.

---

## Legend

| Tag | Meaning |
|---|---|
| **HAVE** | Already in nucleoflow (usable) |
| **PARTIAL** | Schema/UI shell or thin path exists |
| **BRING** | Rebuild next (P0/P1) — high leverage, low bloat |
| **LIGHT** | Bring a slim version of a heavy OSS feature |
| **LATER** | P2+ — valuable but not MVP spine |
| **SKIP** | Out of scope / ToS / license / bloat |

---

## 1. Chatwoot (MIT community; skip `enterprise/`)

Verified via models + `app/services` + API controllers.

### Core inbox (must-have for parity of *useful* inbox)

| Feature (OSS) | Evidence | BC now | Decision |
|---|---|---|---|
| Shared inbox / conversation list | `conversation`, ChatList | **HAVE** `/conversations` | Keep; add filters + virtualize |
| Message thread + composer | `message`, ReplyBox | **HAVE** text send | **BRING** media, template gate, typing optional |
| Status: open / pending / resolved / snoozed | `conversation` enum | PARTIAL (`status` string) | **LIGHT**: open · pending · resolved (skip snoozed early) |
| Priority | enum low→urgent | — | **LATER** |
| Assignee (agent) | `assignee_id` | PARTIAL column | **BRING** UI assign + “mías / sin asignar” |
| Teams | `team`, `team_member` | — | **LIGHT** P1 optional groups |
| Labels / tags | `label` | — | **BRING** P0 on contact + conversation |
| Private / internal notes | `messages.private` | PARTIAL `visibility`/`is_internal` cols | **BRING** composer toggle |
| Contact panel in chat | ContactPanel | — | **BRING** P0 slim CRM card |
| Contact ↔ channel mapping | `contact_inbox.source_id` | PARTIAL contacts by phone | **BRING** `source_id` / wa_id on contact |
| Mentions / participating / unattended | conversation_participant | — | **LATER** (filters later) |
| Saved views / folders | `custom_filter`, `folder` | — | **SKIP** early |
| Canned responses | `canned_response` | — | **BRING** P1 (quick replies) |
| Macros (multi-step agent actions) | `macro` | — | **LATER** |
| Automation rules JSON | `automation_rule` conditions/actions | PARTIAL page shell | **BRING** P1 event→conditions→actions |
| Notifications + sound | `notification*` | — | **LIGHT** P1 in-app + optional desktop |
| CSAT | `csat_survey_response` | — | **LATER** |
| Campaigns / broadcast | `campaign` | — | **LATER** (template-aware only) |
| Reporting events / rollups | `reporting_event*` | PARTIAL analytics page | **LIGHT** P1 volume + FRT |
| Working hours | `working_hour` | — | **LATER** |
| Webhooks outbound (account) | `webhook` | PARTIAL inbound only | **LATER** customer webhooks |
| Agent bots | `agent_bot` | — | Overlap AI; **LATER**/merge assistants |
| Help center / portals / articles | `portal`, `article` | — | **SKIP** (use Knowledge) |
| Companies (B2B accounts) | `company` | — | **SKIP** early |
| Omnichannel (email, IG, TG, TikTok…) | `channel/*` many | WA only | **SKIP** |
| Data import/export | `data_import*`, exports | — | **LATER** CSV contacts |
| Captain AI | `services/captain` | Assistants shell | **LIGHT** via own Assistants+KB |
| Embedded Signup / Cloud WA | `services/whatsapp/*` | Manual channel fields | **BRING** P1 Embedded Signup |
| Templates sync + send | message_templates services | PARTIAL templates page | **BRING** P1 Meta sync + composer |
| Media upload | `media_upload_service` | — | **BRING** P0 images/docs |
| Phone normalizers (BR/MX/AR) | normalizers | PARTIAL E.164 | **LIGHT** shared normalizer |
| Assignment policies | `assignment_policy` | — | **LATER** round-robin |
| Search | search_controller | — | **LIGHT** P1 contact+conv search |
| MFA | `services/mfa` | Supabase Auth | Rely on Supabase |
| Integrations (Shopify, Linear…) | integrations | — | **SKIP** early |

### WhatsApp-specific Chatwoot services worth studying (clean-room)

Embedded signup, webhook setup/teardown, cloud send, incoming message dedup lock, template parameter fill, health/account status, Brazil/Mexico phone quirks, CSAT-via-template, campaign one-off.

**Do not take:** 360dialog-first legacy paths as default; coexistence calling; enterprise monitors.

---

## 2. Evolution API (Apache-2.0 + brand conditions)

| Feature | BC now | Decision |
|---|---|---|
| Meta Cloud send/receive | PARTIAL / Meta webhook API | **BRING** harden Graph client + signature |
| Instance model | **HAVE** channel + Evolution BYO | Keep |
| Templates API | — | Study shapes → own Meta templates |
| Groups / calls / labels / proxy | — | **SKIP** in-product |
| Baileys engine | Forbidden as dependency | **SKIP** source; BYO URL only (ADR-005) |
| Multi-broker events (Kafka…) | — | **SKIP**; PG outbox |
| Manager UI | — | **SKIP** (rebuild with TailAdmin) |

---

## 3. OpenWA (MIT) — ops patterns only

| Feature | Decision |
|---|---|
| Webhook outbox + redrive | **BRING** P0 harden `webhook_events` |
| Send/delivery idempotency keys | **BRING** P0 |
| Session state machine | Map to `channels.status` |
| Scoped API keys | **LATER** developer keys |
| Engines (Baileys/WEBJS/Puppeteer) | **SKIP** entirely |

---

## 4. WAHA (Apache-2.0) — lifecycle clarity

| Feature | Decision |
|---|---|
| Session lifecycle DTOs / health | **LIGHT** channel health UI |
| Engine plugin boundary | Mentally: our `ChannelAdapter` interface |
| All unofficial engines | **SKIP** |
| Dashboard | **SKIP** |

---

## 5. Typebot (FSL — study only)

| Feature | Decision |
|---|---|
| Draft vs published flow snapshot | **BRING** for automations/assistants versions |
| Session + variables + current step | **LIGHT** automation/bot sessions |
| Conditions AND/OR | **BRING** in rules engine |
| WhatsApp resume flow | Study channel adapter idea |
| Visual graph builder | **LATER** P2; form/list editor first |
| Forge / user JS (`isolated-vm`) | **SKIP** |
| Shipping Typebot code / competing bot SaaS clone | **SKIP** (license) |

---

## 6. Dify (Apache modified — multi-tenant SaaS needs commercial license)

| Feature | Decision |
|---|---|
| Assistant = prompt + model + tools mode | **BRING** light assistants |
| RAG extract→chunk→embed→retrieve | **LIGHT** paragraph + pgvector |
| Token/quota reserve-commit | **BRING** P0 before scale AI |
| Memory buffer | **LIGHT** last-N messages |
| Workflow IDE / React Flow | **SKIP** early |
| 25+ vector DBs / plugin marketplace | **SKIP** |
| Fork as multi-tenant SaaS | **SKIP** (license) |

---

## 7. Gap map vs nucleoflow today (2026-11-25)

### Already usable

Auth (signup/signin), org onboarding, org settings, contacts CRUD, channels (Cloud draft + Evolution BYO), Evolution webhook→messages + outbound text, conversations inbox list+thread+send, members/profile pages (shell), green TailAdmin shell, dual apps.

### Missing for a *credible* WA inbox (P0)

1. Conversation filters: abiertas / mías / sin asignar / resueltas  
2. Assign agent UI + unread counts  
3. Contact side panel in chat (name, phone, notes, tags)  
4. Internal notes  
5. Labels/tags  
6. Media messages (in/out)  
7. Hardened Meta Cloud path (verify, signature, Graph send) alongside Evolution  
8. Webhook/send idempotency + outbox redrive  
9. Default land on Conversaciones after login  

### Near-term differentiators (P1) — still light

10. Meta templates sync + composer gate (24h window)  
11. Canned / quick replies  
12. Automation rules (JSON, no canvas)  
13. Assistant + one knowledge base + usage caps  
14. Channel health + error log  
15. Embedded Signup (Meta)  
16. Team members invite/roles enforced  
17. Basic analytics (volume, response time)  
18. In-app notifications  

### Explicitly not copying (keeps us fast)

- Omnichannel, help center, companies module  
- Full CRM pipelines / deals (LiveConnect-style) as day-1  
- Campaign blast engine before templates solid  
- Visual Typebot/Dify builders  
- Unofficial WA engines in our process  
- Chatwoot EE / Dify multi-tenant fork / Typebot source  

---

## 8. Recommended build order (functional, not design)

```text
P0  Inbox ops     → filters, assign, tags, notes, contact panel, media
P0  Reliability   → Meta webhook+send OR Evolution harden; idempotency; outbox
P1  WhatsApp pro  → templates + 24h gate; channel health; Embedded Signup
P1  Leverage      → canned replies; automation rules; assistant+KB+quotas
P1  Team          → invites, roles, unread badges, search
P2  Growth        → light analytics; CSAT; campaigns; optional contact stage
P3  Edge          → teams round-robin; customer webhooks; API keys
```

---

## 9. Acceptance: “lighter than Chatwoot”

| Metric | Target |
|---|---|
| Sidebar top-level items | ≤ 10 |
| Required infra for MVP | No Redis/Sidekiq/OpenSearch required |
| Channels in product | WhatsApp only (+ BYO Evolution URL) |
| AI surface | 1 assistant type + 1 KB strategy |
| Automations v1 | Rules table, not visual IDE |
| First useful path | Connect channel → receive → reply < 15 min setup |

---

## 10. Legal reminder

| Ref | Constraint |
|---|---|
| Chatwoot | OK to study MIT; not `enterprise/` |
| Evolution | No copy of Manager/brand; BYO customer instance OK |
| OpenWA / WAHA | Patterns only; no engines |
| Typebot | FSL — clean-room only |
| Dify | Multi-tenant SaaS from their code needs commercial license — rebuild |

Full license notes: `02_REPO_ACCESS_AND_LICENSES.md`.
