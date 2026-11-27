# ADR-003 — WhatsApp via Meta Cloud API only

**Status:** Superseded by [ADR-005](./ADR-005-multi-provider-whatsapp.md) (2026-11-25)

## Original decision

Official Meta WhatsApp Business Cloud API was the only messaging engine. Baileys, whatsapp-web.js, Puppeteer, WPP, GOWS were forbidden in product code.

## Why it existed

Meta ToS, ban risk, RAM (no Chromium), operational simplicity, Embedded Signup path for multi-tenant.

## Supersession

Product now allows **optional** unofficial providers (Evolution / Baileys-compatible) with **customer-assumed risk** and Terms disclosure. Meta Cloud remains the **default recommended** path.

See ADR-005 for current policy.
