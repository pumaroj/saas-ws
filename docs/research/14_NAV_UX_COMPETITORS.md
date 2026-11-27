# Nav / UX competitors — Chatwoot, LiveConnect, Respond.io (+ refs)

**Date:** 2026-11-25  
**Method:** Local refs (`D:\saas-whatsapp-refs\`) + product docs/UX (LiveConnect, Respond.io). Clean-room only — no code/brands copied.  
**Goal:** Steal *behaviours*, stay **lighter and faster** than Chatwoot/Respond.

---

## 1. How they organize (mental model)

| Product | Primary job | Nav shape | Heavy extras we skip |
|---|---|---|---|
| **Chatwoot** | Omnichannel shared inbox | Rail: Inbox → Conversations (deep tree) → Captain AI → Contacts → Reports → Campaigns → Help Center → Settings | Help center, omnichannel, SLA monitors, companies, many report types, campaigns engine |
| **LiveConnect** | WhatsApp CRM for LatAm sales teams | Dashboard · **Mensajería** · **CRM** · Contactos · Historial · Herramientas · Config · Ayuda | Full deal pipeline as day-1 product, “exigir negociación al cerrar”, heavy historial module |
| **Respond.io** | Omnichannel + AI agents + CRM sync | Inbox-first; **contact/CRM sidebar inside chat**; lifecycle; broadcasts | Native HubSpot/SFDC, TikTok/IG/email/calls, Conversions API |
| **Dify / Typebot** (refs) | AI apps / flow builder | Separate consoles (apps, knowledge, workflow) | Multi-VDB, visual graph IDE early |
| **Evolution / WAHA / OpenWA** | Gateway / sessions | Instance cards, health, QR | Session engines in-product (we stay Meta-first + BYO URL) |

### Chatwoot (verified in ref `Sidebar.vue`)

```text
Inbox                          ← notification-style “to do”
Conversations
  ├── All / Mentions / Participating / Unattended
  ├── Folders (saved views)
  ├── Teams (dynamic)
  ├── Channels/Inboxes (dynamic + unread)
  └── Labels (dynamic)
Captain (AI)                   ← docs, scenarios, playground…
Contacts → All / Active / Segments / Tags
Companies
Reports → Overview, CSAT, SLA, Bot, Monitors…
Campaigns → Live chat / SMS / WhatsApp
Settings → deep nest (inboxes, agents, automations, macros…)
```

**UX gold:** conversation filters live *next to* the inbox work; channels appear as **filters**, not only as a setup page; contact panel is **3rd column** while chatting.

### LiveConnect (product UX)

```text
Dashboard
Mensajería          ← bandeja compartida (core)
CRM                 ← negociaciones / tareas / automatizaciones
  ↳ also toggle Conversaciones ↔ CRM from inside messaging
Contactos
Historial
Herramientas
Configuración
Ayuda
```

**UX gold:** WhatsApp-first; CRM reachable **from the chat** without leaving mensajería; contact states (nuevo / en proceso / activo); tags + notas internas; channel setup separate under config.

### Respond.io

**UX gold:** while chatting, right rail = profile + lifecycle + CRM fields; AI agent → human handoff with context; reports on where leads stall.

---

## 2. What nucleoflow should copy (behaviour only)

| Idea | Source | Light BC version | Priority |
|---|---|---|---|
| Inbox as home | Chatwoot / LiveConnect | Default route = `/conversations` (not Dashboard) | P0 |
| 3-column chat | Chatwoot | List \| Messages \| Contact (collapse on mobile) | P0 |
| Filters on conversations | Chatwoot | Abiertas / Mías / Sin asignar / Resueltas (no folders tree yet) | P0 |
| Channels as filters | Chatwoot | Chip/select “Canal” inside Conversaciones once >1 channel | P0 |
| Channel setup elsewhere | LiveConnect / Chatwoot Settings | Keep **Canales** under setup, not as “first inbox item” long-term | P0 |
| Contact panel in chat | Chatwoot / Respond | Phone, name, tags, notes, assignee — no HubSpot | P0 |
| Quick replies | Chatwoot canned | Plantillas/respuestas cortas in composer | P1 |
| Assign + status | All | Assignee + open/pending/resolved | P0 |
| Internal notes | Chatwoot private | `visibility=private` already planned | P0 |
| Org switcher | Chatwoot account switcher | Compact tenant chip (sidebar widget) | P1 |
| Unread badges | Chatwoot | Count on Conversaciones (+ per filter later) | P1 |
| Light CRM states | LiveConnect | Optional contact `stage` enum — not full pipeline | P2 |
| Deals / pipeline | LiveConnect CRM | **Defer** — differentiates by *not* becoming a Salesforce clone | P3 |
| Campaigns / broadcasts | Chatwoot / Respond | P2 template-aware only | P2 |
| Help center portal | Chatwoot | Skip; use Knowledge for agents/bots | out |
| Omnichannel | Chatwoot / Respond | WA-first; adapter interface only | out early |

---

## 3. Differentiation: lighter & faster

| They do | We do instead |
|---|---|
| Omnichannel + help center + campaigns + EE monitors | WhatsApp + AI inbox only |
| Deep nested sidebar (Chatwoot) | **≤ 8 top links**, filters *inside* Conversaciones |
| Full CRM pipeline (LiveConnect) | Contact card + tags + optional stage |
| 25+ vector DBs / workflow IDE (Dify) | One RAG (pgvector) + simple automations |
| Heavy Rails/Sidekiq/Redis stack (Chatwoot) | Next + Fastify + Supabase Realtime |
| Meta + unofficial engines in-product | Meta Cloud default; Evolution/Baileys **BYO URL** with ToS warning |

**Speed UX rules:** default land on Conversaciones; setup Canales only when empty; no mega-dashboard as home; dense lists (virtualize when >100); realtime without polling storms.

---

## 4. Recommended BC navigation (target)

Keep current green TailAdmin shell. Reorder for *work first, setup second*:

```text
Trabajo
  ├── Conversaciones     ← HOME + unread
  ├── Contactos
  └── (Dashboard)        ← optional metrics; demote or hide until data

WhatsApp
  ├── Canales            ← connect / health (setup)
  └── Plantillas         ← Meta templates (near composer need)

IA
  ├── Asistentes
  ├── Conocimiento
  └── Automatizaciones   ← rules first; no canvas yet

Cuenta
  └── Configuración → Organización · Miembros · Perfil
```

**Inside Conversaciones (not in sidebar):** tabs/chips Abiertas · Mías · Sin asignar · Resueltas · por Canal.

**Inside chat (right column):** contacto, etiquetas, notas, asignar — LiveConnect/Respond pattern without CRM module.

---

## 5. Gaps vs our current sidebar (2026-11-25)

Current:

```text
Bandeja: Canales → Conversaciones → Contactos → Dashboard
IA y flujos: Asistentes · Conocimiento · Automatizaciones · Plantillas
Análisis: Estadísticas
Cuenta: Config…
```

| Issue | Fix |
|---|---|
| Canales first implies “setup app” | Put **Conversaciones** first; Canales second or under WhatsApp |
| Dashboard competes with inbox | Demote; make Conversaciones default after onboarding |
| Plantillas with AI | Move next to Canales (Meta messaging) |
| No in-inbox filters | Add chips in Conversaciones UI |
| No contact column in chat | Add slim ContactPanel |
| Empty “Estadísticas” noise | Keep but don’t promote until metrics exist |

---

## 6. Acceptance criteria (nav IA)

1. After login + org: land on `/conversations`.
2. Sidebar ≤ 4 sections; Conversaciones is first item under Trabajo.
3. Canales never outrank Conversaciones once ≥1 channel exists (optional: soft-highlight Canales only if zero channels).
4. Chat view supports list + messages (+ contact panel desktop).
5. No CRM/negociaciones/help-center links in v1.
6. Docs stay clean-room; refs never imported as deps.
