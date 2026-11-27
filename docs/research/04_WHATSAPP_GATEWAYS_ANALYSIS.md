# WhatsApp Gateways Analysis (Evolution API, OpenWA, WAHA)

**Clones:** `D:\saas-whatsapp-refs\{evolution-api,OpenWA,waha}`  
**Method:** Static analysis only. Unofficial engines documented for awareness — **forbidden in nucleoflow**.

## Cross-cutting verdict

| Project | Official Meta Cloud API | Unofficial engines | Best borrowed pattern |
|---|---|---|---|
| Evolution API | **Yes** (`WHATSAPP-BUSINESS`) | Baileys (primary) | Cloud send/receive + Meta webhook ingress |
| OpenWA | No | Baileys + whatsapp-web.js/Puppeteer | Webhook outbox, send/delivery idempotency, scoped API keys |
| WAHA | No | WEBJS, WPP, NOWEB, GOWS | Session lifecycle DTOs, observability, engine plugin boundary |

nucleoflow must **not** depend on Baileys, whatsapp-web.js, Puppeteer, WPPConnect, or GOWS.

---

## Evolution API

| Field | Value |
|---|---|
| Version | 2.3.8 |
| Commit | `182c255ae351ff31043d7d6b872799b809338c42` |
| Stack | Express, TypeScript, Prisma, Redis optional, EventEmitter2 |
| License | Apache-2.0 + logo/notification conditions |

### Architecture

- In-memory `waInstances` map + Prisma persistence (`src/api/services/monitor.service.ts`)
- Channel factory: Baileys | Business | Evolution (`channel.controller.ts`)
- Routes: `/instance`, `/message`, `/chat`, `/group`, `/template`, Meta webhook under channel routers
- Events fan-out: webhook, RabbitMQ, Kafka, SQS, NATS, Pusher, Socket.io
- Manager UI: prebuilt `manager/dist` only (no source)

### Cloud API evidence

- `src/api/integrations/channel/meta/whatsapp.business.service.ts` — Graph API axios calls
- `meta.router.ts` / `meta.controller.ts` — GET verify + POST receive

### Gaps

- No send/webhook idempotency observed
- Baileys monolith (~5k LOC service) dominates complexity
- Too many event brokers for an SMB MVP

### Takeaways for BC

Keep the *ideas*: instance → tenant channel mapping, Meta webhook verify/signature, template routes, provider enum. Drop Baileys and multi-broker fan-out; use one durable webhook outbox + async jobs.

---

## OpenWA

| Field | Value |
|---|---|
| Version | 0.32.1 |
| Commit | `0bf6740b7c51f29a2389739e9cc7a8da0cfd0b2b` |
| Stack | NestJS 11, TypeORM, Postgres/SQLite, BullMQ/Redis optional |
| License | MIT |
| Dashboard | React 19 + Vite under `dashboard/` |

### Strengths (operational)

- Webhook outbox + reconciler + redrive (`modules/webhook/*`)
- Idempotency keys for delivery and send (`idempotency.util.ts`, `SendIdempotencyInterceptor`)
- Session status machine: created → initializing → qr_ready → authenticating → ready | failed | …
- Scoped API keys (roles, allowed sessions/chats)
- OpenAPI-first controllers

### Weaknesses for BC

- 100% unofficial WhatsApp
- Very large engine adapter surface (~300+ engine files)
- Puppeteer footprint incompatible with lean VPS RAM goals

### Takeaways for BC

Rebuild outbox/idempotency/RBAC patterns. Discard entire `engine/`.

---

## WAHA

| Field | Value |
|---|---|
| Version (pkg) | 0.0.1 (internal) |
| Commit | `c42f68ab25b93fd77f583e17477cbcc9d14471cc` |
| Branch | `core` |
| Stack | NestJS 11, BullMQ, multi-store (Mongo/PG/SQLite), OpenTelemetry, CASL |
| License | Apache-2.0 |

### Engines (all unofficial)

WEBJS (default), WPP, NOWEB (Baileys fork), GOWS (gRPC external binary).

### Strengths

- Clear `SessionManager` / engine switch
- Webhook plugin + retry DTOs
- Prometheus / OTel hooks
- Simple `/api/sessions` + chatting controller layout

### Weaknesses

- No Cloud API
- No idempotency
- Four engines = compliance and ops risk

### Takeaways for BC

Study session lifecycle naming and observability. Do not adopt engines.

---

## Comparison matrix

| Dimension | Evolution | OpenWA | WAHA |
|---|---|---|---|
| Framework | Express | NestJS | NestJS |
| Unit | Instance | Session | Session |
| Meta Cloud | Yes | No | No |
| Idempotency | No | Yes | No |
| Dashboard source | Dist only | Full React | Assets not in tree |
| Best for BC | Cloud ingress patterns | Reliability primitives | Lifecycle + metrics |

## Product decision

nucleoflow implements **Meta WhatsApp Cloud API only**, with reliability inspired by OpenWA (outbox + idempotency) and channel abstraction inspired by Evolution’s Business integration — implemented as original Fastify modules, not forks.
