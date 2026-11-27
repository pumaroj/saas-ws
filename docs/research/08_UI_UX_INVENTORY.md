# UI/UX Inventory & Navigation Proposal

## Approved dual design systems (2026-11-24)

| Surface | Source | Tokens / template | Isolation |
|---|---|---|---|
| **Landing** | Refero [Ditto](https://styles.refero.design/style/e9001d5a-504d-47ed-aef0-d0d35fa86418) | `landing/*`, `desing-tokens.txt`, `cssvariables.txt` | Marketing only |
| **Panel** | `plantilla-pro-2026` (TailAdmin Pro 2.2.1) | Outfit + brand blue `#465fff` | App shell only |

See `docs/decisions/ADR-001-dual-design-systems.md`, `docs/DESIGN_SYSTEM_LANDING.md`, `docs/DESIGN_SYSTEM_PANEL.md`.

**Do not mix:** no Hi-Yellow/Hedvig/cream blobs in the panel; no TailAdmin blue/Outfit chrome on the landing.

### Proposed app split (to avoid CSS bleed)

```text
apps/marketing/   → Ditto tokens only (public landing)
apps/web/         → TailAdmin-derived panel only (auth product)
packages/shared/  → types/API only (no styled UI)
```

## Reference visual patterns (observed)

### Chatwoot (primary inbox inspiration)

| Surface | Pattern | Notes for BC |
|---|---|---|
| App shell | Collapsible sidebar + account switcher | Keep |
| Conversations | 3 columns: list / messages / contact | Keep; denser spacing |
| List | Virtualized rows, status filters, unread badges | Keep |
| Composer | Rich editor + canned + templates + attachments | Simplify editor; keep template gate |
| Contact panel | Info, notes, attributes, actions | Slim CRM fields only |
| Settings | Deep nested channel/inbox config | Flatten for WA-first |
| Reports | Separate analytics area | Lightweight charts P1 |
| Theme | Light/dark | Support both |

### OpenWA dashboard

| Surface | Pattern | Notes |
|---|---|---|
| Sessions | List + status chips + QR/connect flows | Map to **Channels** (no QR — Cloud API / Embedded Signup) |
| Monitoring | Connection health | Map to channel health + error log |
| API docs | OpenAPI-driven | Keep for BC API docs page (admin) |

### Evolution Manager

Prebuilt SPA only (no source). Treat as black-box UX: instance cards, connection status, message testers. Rebuild with BC identity.

### Typebot builder

Custom graph canvas, block sidebar, group nodes, edges. **Defer** visual editor; P1 = form/list rule editor; P2 = canvas.

### Dify console

App list, prompt/model config, knowledge datasets, workflow React Flow. Emulate **assistant config + knowledge upload** simplicity; avoid workflow IDE early.

---

## nucleoflow navigation (proposed)

```text
[Brand / Org switcher]
├── Dashboard
├── Conversations
├── Contacts
├── Channels
├── Assistants
├── Knowledge
├── Automations
├── Templates
├── Analytics
└── Settings
    ├── Organization
    ├── Members & roles
    ├── Profile & language
    ├── Billing (later)
    └── Developer / webhooks (admin)
```

Platform admin (superuser, separate shell): Organizations, Plans, System health, Audit (no indiscriminate conversation access).

---

## Layout system

| Element | Proposal |
|---|---|
| Sidebar | 240px expanded / 64px collapsed; icon + label |
| Header | Contextual title, search (where relevant), notifications, user menu |
| Work area | Full remaining width; inbox uses CSS grid 320 / 1fr / 320 (collapse panels on tablet/mobile) |
| Density | Compact professional (Chatwoot-like), not sparse “AI dashboard” cards |
| Motion | Discrete: sidebar collapse, panel slide, toast; no decorative noise |
| Theme | CSS variables; light default; dark supported |
| Typography | Distinctive but readable (not Inter/Roboto default stack); define in design tokens |
| Brand | Product name visible in shell; own logo (to design) — never third-party marks |

---

## Design tokens

**Superseded by dual systems** (landing Ditto + panel TailAdmin).  
Previous “teal/ink unified” proposal is **withdrawn**.

---

## Key screens (MVP wire intent)

1. **Auth** — login / register / reset  
2. **Onboarding** — org → sector → WA connect → first assistant → test → activate (progress saved)  
3. **Dashboard** — active/pending/resolved, messages in/out, AI vs human, channel status, AI cost estimate  
4. **Conversations** — 3-pane inbox  
5. **Contacts** — table + detail  
6. **Channels** — WA numbers list + status + errors  
7. **Assistants** — list + config + playground  
8. **Knowledge** — documents + status  
9. **Automations** — rule list + editor (non-visual)  
10. **Templates** — Meta templates + canned replies  
11. **Analytics** — basic charts  
12. **Settings** — members, locale, org  

---

## Responsive

| Breakpoint | Behaviour |
|---|---|
| Desktop ≥1280 | Full 3-pane inbox |
| Tablet | List OR chat; contact as drawer |
| Mobile | Single pane stack; bottom nav optional later |

## Accessibility

WCAG 2.2 AA target: focus rings, contrast, keyboard inbox navigation, `aria` for unread counts. Playwright a11y checks in Phase 4+.
