# ADR-001 — Dual design systems (Landing ≠ Panel)

## Context

nucleoflow needs a public marketing landing and a dense multi-tenant product panel. The user selected two distinct visual sources and forbade mixing them.

## Decision

Maintain **two isolated design systems**:

| Surface | Source | Location of assets today | Visual language |
|---|---|---|---|
| **Landing / marketing** | Refero style [Resend](https://styles.refero.design/style/0d914ef0-fa84-4c60-a9aa-cef0b5eb6e5d) | `apps/marketing` + `landing/resend-style.md` | Pure black `#000`, graphite borders `#292d30`, Iris violet `#9281f7` for code only, ghost/white buttons, **Playfair** + **Inter** + **JetBrains Mono**, radius 6/16 |
| **Internal panel (app)** | `plantilla-pro-2026` (TailAdmin Pro Next.js v2.2.1) | `plantilla-pro-2026/` | Outfit, brand lime `#2dbd1a` (logo, UI-softened), gray scale, dense admin shell, light/dark, sidebar + header |

## Rules (mandatory)

1. **Never** import landing CSS variables / Tailwind `@theme` tokens into panel routes.
2. **Never** import TailAdmin brand colors, Outfit, or panel components into the landing.
3. Landing components live only under marketing app/routes (proposed: `apps/marketing` or `apps/web` marketing route group with its own `globals.css`).
4. Panel components derive from TailAdmin layout (`AppSidebar`, `AppHeader`, `components/ui`, chat patterns) under the authenticated app shell.
5. Shared code between surfaces is limited to **non-visual** packages (`packages/shared` types, API clients) — no shared Button/Card styled components across both.
6. Brand logo/wordmark may appear in both, but **styled per surface**.

## Alternatives considered

- Single unified design system for landing + panel → rejected (user requirement).
- Apply Ditto tokens inside TailAdmin → rejected (would destroy admin density and mix languages).

## Consequences

- Two CSS entrypoints and two token files in documentation (`DESIGN_SYSTEM_LANDING.md`, `DESIGN_SYSTEM_PANEL.md`).
- Slightly more frontend maintenance; clearer product identity (marketing warmth vs ops density).
- Cursor rules must enforce the boundary in every session.

## Status

Accepted (user directive, 2026-11-24).
