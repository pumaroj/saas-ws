# ADR-002 — Modular monolith + pnpm workspaces

## Context

Need a commercial multi-tenant SaaS with web marketing, product panel, and API without premature microservices or Docker.

## Decision

- Single modular monolith backend (`apps/api` Fastify).
- Frontend split into two Next.js apps to isolate design systems:
  - `apps/marketing` — landing (Ditto)
  - `apps/web` — panel (TailAdmin-derived)
- Shared non-UI code in `packages/shared`, `packages/database`, later `integrations` / `ai`.
- pnpm workspaces; Turborepo deferred.

## Consequences

- Clear CSS isolation between marketing and panel.
- One deployable API process initially.
- Slightly more repo structure than a single Next app; justified by design mandate.
