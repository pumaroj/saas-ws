# Meta Cloud — checklist producción (post-sandbox)

Goal: leave temporary USER tokens + Cloudflare quick tunnels.

## 1. System User token (long-lived)

1. Meta Business Suite → **Business settings** → **Users** → **System users**.
2. Create (or pick) a System User with role **Admin** (or least privilege that can manage WhatsApp).
3. **Add assets**: your WhatsApp Business Account + the Meta App.
4. **Generate token** with permissions:
   - `whatsapp_business_messaging`
   - `whatsapp_business_management`
5. Copy once → paste into nucleoflow **Canales** (Cloud access token) **and** (dev only) `META_TEST_ACCESS_TOKEN` in `.env.local`.
6. Verify: `node scripts/token-expiry.mjs` → `expires_at` should be far out / `0` depending on Meta; `is_valid: true`.

Never commit the token. With `ENCRYPTION_KEY` set, tokens are sealed in `channel_credentials.access_token_ciphertext`.

## 2. Stable webhook HTTPS

Quick tunnels (`*.trycloudflare.com`) **change URL on restart**. For prod:

1. Deploy `apps/api` behind a fixed HTTPS host (e.g. `https://api.tudominio.com`).
2. Meta App → WhatsApp → Configuration → Callback URL:

   `https://api.tudominio.com/api/v1/webhooks/whatsapp`

3. Verify token = `META_WEBHOOK_VERIFY_TOKEN` (same value in API env).
4. Subscribe fields: at least `messages`.
5. Keep `META_APP_SECRET` set so POST requests require `X-Hub-Signature-256`.

Local still OK with Cloudflare tunnel; update Meta whenever the tunnel URL changes.

## 3. Embedded Signup (multi-tenant)

Env (web + API as needed):

- `NEXT_PUBLIC_META_APP_ID`
- `NEXT_PUBLIC_META_EMBEDDED_CONFIG_ID`
- `META_APP_SECRET`

Then: Canales → Conectar con Meta → complete Facebook login → channel created/updated with exchanged token.

App Review / Tech Provider still required before customers outside your Business can onboard at scale.

## 4. After each Meta change

```bash
node scripts/verify-meta-ready.mjs
node scripts/token-expiry.mjs
```

Confirm canal DB token matches (sealed) and phone_number_id matches env/WABA.
