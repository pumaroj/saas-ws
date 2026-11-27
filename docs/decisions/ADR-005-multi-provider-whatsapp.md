# ADR-005 — Multi-provider WhatsApp (Cloud + unofficial opt-in)

**Status:** Accepted (2026-11-25)  
**Supersedes:** ADR-003 (Meta Cloud only) for product channel policy  
**Requested by:** Product owner — offer alternate paths; client assumes risk; disclose in Terms

## Decision

nucleoflow supports **more than one WhatsApp connectivity path**:

| Provider | Code `channels.type` | Role |
|---|---|---|
| Meta WhatsApp Cloud API | `whatsapp_cloud` | **Default / recommended** for production SaaS |
| Evolution API (BYO instance) | `whatsapp_evolution` | Optional — tenant brings base URL + API key |
| Baileys-compatible bridge | `whatsapp_baileys` | Optional — via our adapter or external bridge |

Unofficial / session-based engines are **allowed as explicit opt-in**, not as the default.

## Risk & legal

- Unofficial WhatsApp Web sessions risk **ban, ToS breach, instability**.
- **The customer assumes that risk** when they enable a non-Cloud channel.
- Product must show a **clear warning** before connect and document it in **Terms & Conditions**.
- We do **not** claim Meta partnership for unofficial paths.

## Architecture constraints (still valid)

- **No Docker / Compose / K8s** in our infra (existing guardrail). Evolution/Baileys run as:
  - **BYO**: tenant-hosted Evolution URL, or
  - **Managed later** only with a new infra ADR.
- Do not copy Evolution/OpenWA/WAHA source or brands; clean-room adapters only.
- Cloud path remains first-class (webhooks, templates, Embedded Signup later).
- Secrets stay in `channel_credentials` (server / service role only).

## Consequences

- `channels.type` is a provider enum, not hardcoded to Cloud.
- Canales UI lists Cloud + Evolution + Baileys with risk checkbox.
- Inbound adapters normalize events into the same `contacts` / `conversations` / `messages` model.
- ADR-003 is **superseded** by this document.
