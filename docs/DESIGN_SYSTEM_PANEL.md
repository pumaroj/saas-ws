# Design System — Internal Panel (plantilla-pro-2026)

**Scope:** Authenticated product UI only (dashboard, inbox, settings, admin).  
**Source template:** `plantilla-pro-2026/` — TailAdmin Pro Next.js **v2.2.1** (`tailadmin-next-typescript-pro`).  
**Forbidden:** Landing Ditto tokens (Hi-Yellow, Hedvig, cream meadow, organic blobs) inside this shell.

## Stack of the template (as shipped)

| Item | Value |
|---|---|
| Framework | Next.js ^15.4, React 19, TypeScript |
| CSS | Tailwind CSS ^4.0 |
| Font | **Outfit** |
| Brand accent | `--color-brand-500: #2dbd1a` (nucleoflow logo lime, UI-softened) |
| Neutrals | Gray scale `--color-gray-*` |
| Themes | Light + dark (`.dark`) |
| Layout | `src/layout/AppSidebar.tsx`, `AppHeader.tsx`, `SidebarContext`, `ThemeContext` |
| UI kit | `src/components/ui/*`, forms, tables, charts (ApexCharts), etc. |

## High-value modules for nucleoflow

| BC module | Template starting point |
|---|---|
| App shell | `src/layout/*`, `src/app/(admin)/layout.tsx` |
| Conversations / inbox | `src/components/chats/*`, `src/app/(admin)/(others-pages)/chat` |
| Email-like lists | `src/components/email/*` (pattern only) |
| CRM / contacts tables | `src/components/crm/*`, `src/components/tables/*` |
| SaaS dashboard metrics | `src/app/(admin)/(home)/saas` |
| Integrations | `src/components/integration/*`, integrations page |
| AI surfaces | `src/components/ai/*` (adapt; do not keep demo generators as product) |
| Auth pages | `src/components/auth/*`, `(full-width-pages)` |
| Profile / settings | `src/components/user-profile/*` |

## Pruning policy

The template includes ecommerce, logistics, stocks, calendar, kanban, many chart demos, and AI “generators”. For nucleoflow:

- **Keep** shell, UI primitives, chat, tables, forms, auth, profile, useful SaaS widgets.
- **Remove or never route** demo domains unrelated to WA/AI inbox (ecommerce SKUs, stocks, logistics, etc.) unless reused as layout examples during build.
- Replace demo navigation with BC nav: Dashboard, Conversations, Contacts, Channels, Assistants, Knowledge, Automations, Templates, Analytics, Settings.

## Isolation rules

1. Panel CSS entrypoint = TailAdmin `globals.css` (or a trimmed descendant) — **not** `landing/tailwind.txt`.
2. No Hedvig / Hi-Yellow / Soft Meadow in panel components.
3. Prefer template icons + Lucide only where template icons are missing; stay visually coherent with TailAdmin.
4. Density: admin-compact (Chatwoot-like information density inside TailAdmin chrome).

## License / commercial note

TailAdmin Pro is a **commercial template**. Confirm your license covers the intended SaaS product use before production. Do not redistribute the template as open source. Keep purchase/license proof outside the public repo if needed.
