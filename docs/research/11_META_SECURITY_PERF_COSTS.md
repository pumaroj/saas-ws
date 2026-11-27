# Meta Integration, Security, Performance & Cost Strategies

## A. Meta WhatsApp Cloud API strategy

### Current known state (from product brief — not re-verified in Meta console)

- Developer account + Business portfolio + app **nucleoflow** exist  
- WhatsApp use case selected; Cloud API initially configured  
- Test number + temporary token generated  
- Webhooks pending; backend not deployed  
- Business verification / Tech Provider / App Review pending  

### Principles

1. Official Graph API only.  
2. Do not invent API versions or payload fields — read Meta docs per endpoint before coding.  
3. Test token must be **revoked and replaced** before any shared/dev use.  
4. No production claims until App Review / required permissions granted.  
5. Per-tenant credentials after Embedded Signup; global test creds only for sandbox.

### Webhook design

```text
GET  /api/v1/webhooks/whatsapp  → hub.mode / verify_token / challenge
POST /api/v1/webhooks/whatsapp  → X-Hub-Signature-256 on raw body
```

Pipeline: verify → parse → resolve `phone_number_id` → organization → insert `webhook_events` (unique) → 200 → async process (messages, statuses, errors).  
Handle duplicates, out-of-order statuses, retries.

### Message capabilities (progressive)

P0: text + status callbacks  
P1: image/document/audio + interactive buttons/lists  
P1–P2: templates + video  
Always: 24h customer care window, template rules, consent.

### Embedded Signup

Architect data model now (`waba_id`, `phone_number_id`, business id, token vault, connection status). Implement when Meta prerequisites ready (Phase 7).

### Env template (no secrets)

See product brief `.env.example` keys. Never `NEXT_PUBLIC_*` for private keys. Never log tokens.

---

## B. Security strategy

| Area | Control |
|---|---|
| Auth | Supabase Auth; verified email; secure session cookies |
| AuthZ | Role checks on every mutating route |
| Tenancy | Session-derived org + RLS + membership validation |
| Input | Zod validation; parameterized SQL via Drizzle |
| Webhooks | HMAC SHA-256; constant-time compare; raw body |
| Secrets | Encrypted `channel_credentials`; `ENCRYPTION_KEY` |
| XSS | React escaping; CSP headers |
| CSRF | Cookie same-site + origin checks where cookie auth used |
| CORS | Allowlist `APP_URL` |
| Rate limit | Per IP + per org on auth, send, AI |
| Files | Size limits, MIME allowlist, virus scan later, no SSRF via user URLs |
| AI | System prompt hardening; treat docs/messages untrusted; refuse invented prices/hours |
| Logs | Redact tokens, phones optionally, auth headers |
| Admin | Audited exceptional access; no casual conversation browsing |
| Privacy | Export/delete/retention designs; legal review for GDPR claims |

**Legal note:** Technical controls ≠ certified compliance. Document obligations for counsel.

---

## C. Performance strategy

### Preliminary targets (hypotheses — measure before claiming)

| Metric | Initial target (dev/low traffic) |
|---|---|
| API idle RSS | Explore ≤256–512 MB excluding managed Supabase |
| Webhook ACK | p95 < 500 ms to 200 |
| Message persist path | p95 < 1 s after ACK (async) |
| Inbox first paint | p95 < 2.5 s on broadband |
| Bundle | Monitor route-level splitting; budget TBD after baseline |
| DB queries / request | Prefer ≤5; ban N+1 in inbox |

### Techniques

Cursor pagination, selective columns, composite indexes, connection pooling, controlled concurrency on jobs, Realtime subscriptions limited to open conversation/org slice, list virtualization, no premature cache.

### Benchmarks

Document machine, Node version, dataset size, methodology in `docs/PERFORMANCE.md` when first numbers exist. **No fake numbers.**

---

## D. Infrastructure & cost estimation (order-of-magnitude)

> Estimates for planning only; not quotes. Needs approval before purchasing.

| Component | Early stage (hypothesis) | Notes |
|---|---|---|
| Vercel (web) | Free → Pro ~$20/user/mo | Frontend |
| Supabase | Free → Pro ~$25/mo | DB, auth, storage, realtime |
| VPS API (optional) | ~€5–20/mo | If not running API on serverless; lean Node |
| Domain + TLS | ~€10–20/yr | |
| Meta WhatsApp | Conversation-based pricing per Meta | Pass-through / margin later |
| OpenAI | Usage-based | Hard caps per org |
| Email (auth) | Supabase or Resend free tier | |

**Avoid early:** Redis Cloud, OpenSearch, Kafka, multi-region, per-tenant VMs, GPU hosts.

### Cost controls in product

- `ai_usage` metering  
- Org limits (messages, AI tokens, storage, seats)  
- Deduplicate embeddings  
- Trim history sent to models  
- On-demand jobs, not chatty polling  

---

## E. Testing strategy (summary)

Vitest unit/integration; Playwright e2e; mandatory multi-tenant isolation tests; webhook signature + idempotency + out-of-order tests; permission matrix tests.  
A feature is done only when: implemented, wired, persisted, authorized, errors handled, tested, documented.
