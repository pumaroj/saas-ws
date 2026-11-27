# nucleoflow — Project Status

| Field | Value |
|---|---|
| Last updated | 2026-11-27 |
| Phase | **Phase 4 done** · Hardening (encrypt + media inbound + dashboard real) |
| Git | `https://github.com/pumaroj/saas-ws` · CI + Vercel-ready |
| Brand | **nucleoflow** (rebrand from nucleoflow) |

## Approvals

User approved (“ok ok vamos”) on 2026-11-24 — see prior checklist in research docs.

**2026-11-25:** Owner approved ADR-005 — optional Evolution/Baileys paths; client assumes risk; disclose in Terms. Meta Cloud remains default.

**2026-11-25:** Product renamed to **nucleoflow** (wordmark: nucleo + flow green). Packages `@nucleoflow/*`.

## What exists now

| Path | Role | Verified |
|---|---|---|
| `apps/web` | Panel + Supabase Auth (signin/signup + middleware) | Wired |
| `apps/marketing` | Craft Docs landing + logo lime brand | Typecheck OK |
| `apps/api` | Fastify + `/health` + env for Supabase | Typecheck OK |
| `packages/shared` | Constants/roles/locales | Typecheck OK |
| `packages/database` | + `channels`, `channel_credentials`, `webhook_events` | Migrated |
| `apps/web` Canales | Cloud + Evolution config (URL/key/instance) | Wired |
| Evolution | Webhook ingest + sendText → mismo inbox | Wired |
| `apps/api` webhook | GET verify + POST signature (si `META_APP_SECRET`) + persist | Wired |
| Messaging | `contacts`, `conversations`, `messages` + inbox `/conversations` | Migrated + UI |
| Inbox realtime | Supabase Realtime on `messages` + `conversations` (no poll) | Wired (`0020_realtime_inbox`) |
| Inbox ops | Filtros · asignar · notas · tags · canned · media (Storage) | Wired (`0005`–`0008`) |
| Automations | Reglas JSON evento→condición→acción (+ Evolution ingest) | Wired (`0009_automations`) |
| AI | Asistentes + KB texto + «Sugerir IA» (OpenAI opcional) | Wired (`0010_assistants_knowledge`) |
| Plantillas | CRUD `/templates` + gate 24h en composer + `sendTemplateMessageAction` | Wired (`0011_message_templates`) |
| Reliability | `message_outbox` + webhook dedupe + redrive (UI Canales + job API) | Wired (`0012_reliability`) |
| Meta Cloud | Config canal + Graph send text/template + webhook ingest + statuses | Wired |
| Plantillas Meta | Sync WABA → `message_templates` (botón en `/templates`) | Wired |
| Media Cloud | Upload Graph + send image/audio/video/document (+ outbox) | Wired |
| Media inbound | Meta download → Storage `message-media` + attachments | Wired |
| Credenciales | `ENCRYPTION_KEY` AES-GCM seal/open (`nfenc:v1:`) | Wired |
| Dashboard `/` | Métricas reales (mismo analytics inbox) — sin demo TailAdmin | Wired |
| Ops Meta prod | `docs/ops/META_PRODUCTION_CHECKLIST.md` | Doc |
| Legal | `/terminos` + `/privacidad` (marketing) · cláusula no-oficial §4 · links en Canales | Wired |
| Embedded Signup | FB SDK + exchange code → token · crea/actualiza canal Cloud | Wired (env Meta) |
| Analytics | `/analytics` volumen 14d · FRT · open/unread/outbox (datos reales) | Wired |
| Notificaciones | Header real (unread/unassigned/outbox) · badge Conversaciones | Wired |
| Búsqueda | Header ⌘K · contactos + conversaciones → inbox | Wired |
| CSAT | Encuesta 1–5 al resolver · captura inbound · Analytics + settings | Wired (`0013_csat`) |
| Campañas | `/campaigns` broadcast plantilla approved (máx. 100) + outbox | Wired (`0014_campaigns`) |
| Round-robin | Modo en Miembros · auto en chat nuevo · botón inbox · acción automatización | Wired (`0015_assignment`) |
| Webhooks out | `/settings/webhooks` · HMAC · eventos inbox vía `runAutomations` | Wired (`0016_webhooks_outbound`) |
| API keys | `/settings/api-keys` · `bc_live_…` hashed · GET /api/v1/org|contacts|conversations | Wired (`0017_api_keys`) |
| Teams | `/settings/teams` · `conversations.team_id` · filtro inbox · RR por equipo | Wired (`0018_teams`) |
| SLA | `/settings/sla` · breaches 1ª respuesta/resolución · Analytics + badge inbox | Wired (`0019_sla`) |
| Inbox UX | 3 columnas densas estilo Chatwoot (lista \| chat \| detalles) + verde BC | Wired |
| Post-login | Sign-in / onboarding → `/conversations` | Wired |
| Settings org | Editar org real | Wired |
| Settings members | Listar · invitar por email · rol · quitar (admin API, sin email) | Wired (`0007_members_policies` opcional) |
| Contactos | Lista + alta · import/export CSV (upsert E.164) | Wired |
| `.env.local` | Supabase URL/keys + DB URLs (gitignored) | Present |

## Design isolation

- Marketing CSS: Craft Docs only (`apps/marketing`)
- Panel CSS: TailAdmin only (`apps/web`)
- ADR-001 + Cursor rule `design-systems-isolation.mdc`

## How to run

```bash
pnpm install
pnpm dev          # web prefers :3000+, marketing :3010+, api :4000 — skips busy ports
```

Auth: look at terminal line `using http://localhost:XXXX` for the real panel URL.  
`scripts/next-dev.mjs` auto-picks the next free port (does not kill other apps).

## Meta sandbox (2026-11-27)

| Check | Status |
|---|---|
| Graph phone / WABA | OK (`1436807292854156` · WABA `1837186720821768`) |
| Canal DB vs env | Token + phone_id match · channel active |
| Cloudflare tunnel → API :4000 | `https://wallet-writer-nam-updates.trycloudflare.com` |
| Temporary USER token | Caduca ~**23:00 CET** hoy (Graph); regenerar en Meta si falla send/ingest |
| Reminder | Agente avisa si `hours_left` &lt; ~0.5 vía `scripts/token-expiry.mjs` |

Webhook Callback URL (Meta):  
`https://wallet-writer-nam-updates.trycloudflare.com/api/v1/webhooks/whatsapp`  
(+ verify token = `META_WEBHOOK_VERIFY_TOKEN`). Si el túnel se reinicia, la URL cambia → actualizar en Meta.

## Pending (needs you)

1. Optional: Supabase Auth → disable “Confirm email” for local speed
2. Optional: GitHub remote + first commit
3. Confirm TailAdmin Pro license for commercial SaaS use
4. Producción Meta: System User token (larga duración) en lugar del temporal de prueba

## Next recommended step

Hardening 2026-11-27: encrypt, inbound media, dashboard real, demo routes blocked, CI.

Next:

1. Seguir `docs/ops/META_PRODUCTION_CHECKLIST.md` (System User + HTTPS fijo)
2. Regenerar token USER si caduca (~24h) hasta tener System User
3. Git remote (GitHub/Origin) + push cuando quieras
4. Embedded Signup E2E + App Review
5. Tests RLS / smoke webhook
6. Channel health en Canales

**SQL local:** `0011`–`0021` si faltan. Meta webhook: `…/api/v1/webhooks/whatsapp`.  
Demos TailAdmin: middleware redirige a `/conversations` (allowlist de rutas producto).
