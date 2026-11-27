# nucleoflow

SaaS multi-tenant para centralizar conversaciones comerciales en WhatsApp con asistentes de IA.

## Apps

| App | Puerto | Diseño | Descripción |
|---|---|---|---|
| `apps/marketing` | 3001 | Ditto / Refero | Landing pública |
| `apps/web` | 3000 | TailAdmin (`plantilla-pro-2026`) | Panel interno |
| `apps/api` | 4000 | — | Fastify API + webhooks |

**Los diseños de landing y panel no se mezclan.** Ver `docs/decisions/ADR-001-dual-design-systems.md`.

## Requisitos

- Node.js ≥ 22
- pnpm 9.15.9+
- Sin Docker

## Arranque local

```bash
pnpm install
pnpm --filter @nucleoflow/shared build
pnpm dev:api
pnpm dev:web
pnpm dev:marketing
```

O en paralelo (api + web + marketing):

```bash
pnpm --filter @nucleoflow/shared build
pnpm dev
```

Copia `.env.example` → `.env.local` y completa secretos (nunca commits de secretos).

## Deploy (Vercel + GitHub)

Repo: `https://github.com/pumaroj/saas-ws`

1. Importa el repo dos veces en Vercel (Root Directory `apps/web` y `apps/marketing`).
2. Carga las env vars (ver `docs/ops/VERCEL_DEPLOY.md`).
3. Meta webhook (prod): `https://<web>/api/v1/webhooks/whatsapp`

Auto-deploy: push a `master` → Production; PRs → Preview.

## Documentación

- Estado: `docs/PROJECT_STATUS.md`
- Vercel: `docs/ops/VERCEL_DEPLOY.md`
- Meta prod: `docs/ops/META_PRODUCTION_CHECKLIST.md`
- Investigación Fase 0: `docs/research/`
- Diseño landing: `docs/DESIGN_SYSTEM_LANDING.md`
- Diseño panel: `docs/DESIGN_SYSTEM_PANEL.md`

## Reglas clave

- Solo WhatsApp Cloud API oficial de Meta
- Multi-tenant desde el día uno
- Cola en PostgreSQL primero (Redis opcional después)
- No inventar payloads de Graph API
