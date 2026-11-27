# Roadmap, Risks & Decisions Needing Approval

## Essential vs disposable features

### Imprescindibles (P0–P1)

- Multi-tenant orgs, auth, roles  
- Onboarding guiado  
- WhatsApp Cloud webhooks + send/receive text (+ media soon)  
- Inbox 3 paneles, estados, asignación, etiquetas, notas, canned  
- Contactos CRM-lite  
- Canales (números) + credenciales cifradas  
- Asistente IA + playground + límites de coste  
- Knowledge ligero (RAG)  
- Motor de reglas (sin canvas)  
- Plantillas Meta (cuando aplique)  
- i18n ES/IT/EN/FR  
- RLS + pruebas de aislamiento  
- Panel admin plataforma (básico)  

### Prescindibles / diferidos

- Omnicanal (email, IG, Telegram, …)  
- Help center / portals  
- Campaigns / broadcast masivo  
- SLA enterprise  
- Voice calling  
- Editor visual tipo Typebot (P2)  
- Agent tools / MCP ricos (P2+)  
- Multiples vector DBs  
- Baileys / QR / WhatsApp Web  
- Billing Stripe real (hasta modelo comercial)  
- OpenSearch  
- Kafka / microservicios  

### Duplicadas entre referencias (consolidar en un módulo BC)

| Capacidad | Aparece en | BC módulo único |
|---|---|---|
| Inbox humano | Chatwoot | Conversations |
| Envío/recepción WA | Evolution, OpenWA, WAHA, Chatwoot, Typebot | Channels + Messages |
| Webhooks | Todos los gateways + Chatwoot | Webhooks |
| Flujos / reglas | Typebot, Chatwoot automations | Automations |
| RAG / KB | Dify (Chatwoot Captain parcial) | Knowledge + Assistants |
| Dashboard sesiones | OpenWA, Evolution, WAHA | Channels |

---

## Simplification proposals

1. **Un solo producto**, no seis sistemas ensamblados.  
2. **Cloud API only** — cero motores no oficiales.  
3. **PG job queue** antes que Redis.  
4. **Roles enum** antes que permission matrix compleja.  
5. **Reglas JSON** antes que canvas.  
6. **pgvector único** antes que abstracción multi-VDB.  
7. **Inbox denso** inspirado en Chatwoot, sin omnichannel.  
8. **Outbox idempotente** inspirado en OpenWA, implementado propio.  
9. Medir RAM/CPU antes de optimizar narrativa.  

---

## Detailed roadmap

### Phase 0 — Research ✅ (this document set)

### Phase 1 — Design (after your approval)

- ADRs, schema v1, OpenAPI skeleton, design tokens, Cursor rules, acceptance criteria  

### Phase 2 — Foundations

- pnpm monorepo, Next + Fastify, Drizzle, Supabase, auth, tenancy, RLS tests  

### Phase 3 — WhatsApp

- HTTPS webhook, signature, idempotency, text in/out, statuses, test number  

### Phase 4 — Conversations

- Inbox, contacts, assign, tags, notes, canned, realtime  

### Phase 5 — AI

- Provider adapter, assistants, playground, light RAG, handoff, usage caps  

### Phase 6 — Automations

- Triggers/conditions/actions, execution log, loop guards; visual editor later  

### Phase 7 — Commercialization

- Embedded Signup, plans/limits, admin, Meta Tech Provider / review  

### Phase 8 — Optimization

- Load tests, security audit, dependency diet, cost review, UX polish  

---

## Risks

### Technical

| Risk | Impact | Mitigation |
|---|---|---|
| Meta review delays | Block production onboarding | Develop on test number; feature-flag Embedded Signup |
| Webhook reliability | Lost/dupe messages | Outbox, idempotency, replay tools |
| Multi-tenant leaks | Critical | RLS + API checks + automated isolation tests |
| AI hallucination on prices/hours | Customer harm | Grounding + refuse when unsure + prompt injection defenses |
| RAM creep on VPS | Cost/stability | No Puppeteer; measure; PG queue first |
| Scope creep omnichannel | Delay MVP | Hard P3 list |

### Commercial / legal

| Risk | Impact | Mitigation |
|---|---|---|
| Typebot FSL / Dify multi-tenant license | Legal exposure if code reused | Clean-room only |
| Evolution logo/notification terms | If their UI reused | Do not ship their frontend |
| Meta ToS if unofficial engines sneak in | Ban / legal | Architecture gate + Cursor rules |
| GDPR claims without counsel | False advertising | Technical readiness ≠ legal compliance |
| WhatsApp pricing / margins | Unit economics | Meter conversations; plan limits |

---

## Decisions needing your approval

Please reply approving or adjusting each item:

1. **Proceed to Phase 1 design** (still no feature coding until Phase 2 kickoff)?  
2. **Confirm stack as specified** (Next, Fastify, Supabase, Drizzle, pnpm; no Docker)?  
3. **Confirm Meta Cloud API only** (reject Baileys/WEBJS forever for product)?  
4. **Postgres job queue first** (Redis only with ADR + evidence)?  
5. **RBAC v1 = enum roles** (owner/admin/agent/viewer) before custom permissions?  
6. **Automations: rules engine P1, visual editor P2**?  
7. **RAG: pgvector light pipeline only**?  
8. **Brand/visual direction**: **DECIDED** — Landing = Refero Ditto (`landing/`); Panel = `plantilla-pro-2026` (TailAdmin Pro). **Never mix.** Confirm app split `apps/marketing` + `apps/web`?  
9. **Initialize git** in `D:\saas-whatsapp` and create GitHub repo? (where?)  
10. **Supabase project**: create now in Phase 1, or wait? (may incur account setup)  
11. **Vercel + VPS**: preferred hosting regions (EU for GDPR)?  
12. **Billing**: design schema only until commercial model defined — confirm?  
13. **Reference clones** stay in `D:\saas-whatsapp-refs\` and never enter product git — confirm?  
14. Any market/language priority order beyond ES/IT/EN/FR?  
15. Accept **Phase 0 research complete** and freeze research scope unless new questions arise?
