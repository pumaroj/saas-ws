# Deploy nucleoflow on Vercel (GitHub → auto deploy)

Repo: `https://github.com/pumaroj/saas-ws`

Two Vercel **projects** from the same GitHub repo (pnpm monorepo):

| Project | Root Directory | URL use |
|---|---|---|
| **nucleoflow-web** (panel) | `apps/web` | App + Meta webhooks |
| **nucleoflow-marketing** | `apps/marketing` | Landing pública |

`apps/api` (Fastify) is **optional** on Vercel: production webhooks run on the panel at  
`https://<web-domain>/api/v1/webhooks/whatsapp`.

## 1. Connect GitHub

1. [vercel.com/new](https://vercel.com/new) → Import `pumaroj/saas-ws`.
2. First project → Root Directory: **`apps/web`** → Deploy.
3. Second project → same repo → Root Directory: **`apps/marketing`** → Deploy.
4. Framework: Next.js (auto). Install/build come from each `vercel.json`.

Enable **Production** deploys on `master` / `main` and Preview on PRs.

## 2. Environment variables (web project)

Copy from local `.env.local` (never commit). Minimum:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=
DIRECT_URL=
ENCRYPTION_KEY=
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=
META_GRAPH_API_VERSION=v21.0
NEXT_PUBLIC_META_APP_ID=
NEXT_PUBLIC_APP_URL=https://<web-domain>
APP_URL=https://<web-domain>
```

Optional: `OPENAI_API_KEY`, Embedded Signup `NEXT_PUBLIC_META_EMBEDDED_CONFIG_ID`, `INTERNAL_JOB_SECRET`.

Marketing project:

```
NEXT_PUBLIC_APP_URL=https://<web-domain>
```

## 3. Meta webhook (after first web deploy)

Callback URL:

`https://<web-domain>/api/v1/webhooks/whatsapp`

Verify token = `META_WEBHOOK_VERIFY_TOKEN`.

Use a **System User** token in Canales (see `META_PRODUCTION_CHECKLIST.md`).

## 4. Domains

- Panel: `app.tudominio.com` → nucleoflow-web  
- Marketing: `tudominio.com` → nucleoflow-marketing  

## 5. CLI (optional)

```bash
npm i -g vercel
vercel login
cd apps/web && vercel link   # root directory apps/web
vercel env pull
```

## Notes

- Node **22** (see root `package.json` engines).
- pnpm via `packageManager` field; Vercel detects it.
- If build fails on workspace packages, ensure install runs from monorepo root (`vercel.json` installCommand).
