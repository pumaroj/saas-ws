# Dependency Matrix

## Reference projects — direct runtime weight (observed)

| Project | Notable direct dependencies | Indirect / implied infra | RAM/CPU concern | BC action |
|---|---|---|---|---|
| Chatwoot | Rails, Sidekiq, Redis, Devise, many channel SDKs, Vue, Searchkick optional, AI gems | Postgres, Redis, Sidekiq workers, optional OpenSearch, Active Storage cloud | High (multi-process) | Do not adopt stack; learn domain |
| Evolution | Express, Prisma, Baileys, sharp/ffmpeg, kafka/amqp/nats/pusher/socket.io, openai | Postgres/MySQL, Redis optional, media tooling | High if Baileys + media | Study Meta path only |
| OpenWA | NestJS, TypeORM, Baileys, whatsapp-web.js, **puppeteer**, BullMQ | Postgres/SQLite, Redis, Chromium | **Very high** (browser) | Study reliability only |
| WAHA | NestJS, 4 engines, puppeteer, baileys fork, gRPC, OTel | Multi-store, Chromium/GOWS binary | Very high | Study API shape only |
| Typebot | Next, Prisma, Bun/Nx, many block packages, isolated-vm, PartyKit | Postgres, Redis | Medium–high builder | Study engine concepts |
| Dify | Flask, Celery, graphon, many VDB plugins, React Flow web | Postgres, Redis, vector DB(s), workers | High | Study light RAG only |

## nucleoflow — proposed dependency policy

### Allowed (initial)

| Layer | Dependency | Justification |
|---|---|---|
| Web | Next.js, React, TypeScript strict, Tailwind v4, shadcn/ui, Lucide, Zod, RHF | Stack mandate |
| Data fetch | TanStack Query (when remote cache needed) | Real need for inbox/lists |
| Client state | Zustand only if justified | Prefer server state |
| API | Fastify, Pino, Zod/TypeBox schemas, OpenAPI | Stack mandate |
| DB | PostgreSQL (Supabase), Drizzle ORM, pgvector | Stack mandate |
| Auth/Storage/Realtime | Supabase Auth, Storage, Realtime | Stack mandate |
| AI | Official OpenAI SDK | Initial provider |
| WhatsApp | Meta Graph HTTP client (own thin wrapper) | Official only |
| Jobs | PostgreSQL-backed job table first | Avoid Redis until proven need |
| Test | Vitest, Playwright | Stack mandate |
| Package mgr | pnpm workspaces | Stack mandate |

### Explicitly forbidden / deferred

| Item | Status | Reason |
|---|---|---|
| Docker / Compose / K8s | Forbidden (product constraint) | User mandate |
| Baileys / whatsapp-web.js / Puppeteer / WPP / GOWS | Forbidden | Meta ToS + RAM |
| LangChain as required dep | Forbidden initially | Weight; own thin RAG |
| Kafka / Elasticsearch | Forbidden initially | Premature |
| Redis / BullMQ | Optional later | Only if PG queue insufficient |
| Microservices split | Deferred | Modular monolith first |
| Turborepo | Evaluate later | Only if monorepo build pain is real |

## Module dependency direction (proposed)

```text
apps/web → packages/shared
apps/api → packages/shared, database, integrations, ai
packages/integrations → packages/shared
packages/ai → packages/shared, database (via interfaces)
packages/database → packages/shared (types only)
```

No circular imports. `web` never imports `api` internals; only HTTP/OpenAPI contracts.
