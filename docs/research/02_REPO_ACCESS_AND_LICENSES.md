# Repository Access & License Analysis

**Date:** 2026-11-24  
**Method:** `gh api repos/...` + shallow `git clone --depth 1` + LICENSE file reads.  
**Clones:** `D:\saas-whatsapp-refs\` (not part of nucleoflow).

## Access verification

| Project | URL | Access | Stars | Language | Default branch | Commit analyzed |
|---|---|---|---|---|---|---|
| Chatwoot | https://github.com/chatwoot/chatwoot | OK | ~40.5k | Ruby | `develop` | `f4a557e92b461634de7c7a241ceb479ad672bf22` |
| Evolution API | https://github.com/evolution-foundation/evolution-api | OK | ~10.2k | TypeScript | `main` | `182c255ae351ff31043d7d6b872799b809338c42` |
| OpenWA | https://github.com/rmyndharis/OpenWA | OK | ~17.3k | TypeScript | `main` | `0bf6740b7c51f29a2389739e9cc7a8da0cfd0b2b` |
| WAHA | https://github.com/devlikeapro/waha | OK | ~7.9k | TypeScript | `core` | `c42f68ab25b93fd77f583e17477cbcc9d14471cc` |
| Typebot | https://github.com/baptisteArno/typebot.io | OK | ~10.6k | TypeScript | `main` | `532c83e78cf2ad3c7b86e7db847456609e363213` |
| Dify | https://github.com/langgenius/dify | OK | ~161.8k | Python | `main` | `61a7d5ac14bea3a7acec6106c9172d208a6e2259` |

All six repositories were reachable and cloned successfully. No repository was inaccessible.

## License summary

| Project | SPDX / declared | Commercial SaaS risk | Can we copy code? | Can we study patterns? |
|---|---|---|---|---|
| Chatwoot | MIT (community) + separate `enterprise/` license | Low for OSS paths; **do not use `enterprise/`** without EE terms | Only MIT-licensed community code with attribution; **prefer clean-room** | Yes |
| Evolution API | Apache-2.0 **+ additional conditions** (logo retention, usage notification) | Medium if embedding their frontend/manager | Avoid incorporating source; do not strip logos if using their UI | Yes |
| OpenWA | MIT | Low for code reuse legally; **high Meta ToS risk** (unofficial engines) | Legally permissive; **product policy forbids unofficial WA** | Yes (ops patterns) |
| WAHA | Apache-2.0 | Low legally; **high Meta ToS risk** (unofficial engines) | Same as OpenWA | Yes (API design) |
| Typebot | **FSL-1.1-Apache-2.0** | **High** — Competing Use forbidden (cannot offer similar commercial product using their Software) | **No** for product source | Study only; rebuild original |
| Dify | Apache-2.0 **modified** — multi-tenant SaaS needs commercial license; logo restrictions | **High** if forking as multi-tenant | **No** for SaaS fork | Study only; rebuild original |

### Critical license excerpts (paraphrased)

1. **Typebot FSL:** Permitted purposes exclude making the Software available as a commercial product/service that substitutes for Typebot or offers substantially similar functionality.
2. **Dify §1a:** Operating a multi-tenant environment (one tenant = one workspace) from Dify source requires written commercial authorization.
3. **Evolution:** Commercial use allowed under Apache with logo/notification conditions if using their frontend.
4. **Chatwoot:** Content under `enterprise/` is separately licensed; community tree is MIT Expat.

## Policy for nucleoflow

| Action | Decision |
|---|---|
| Install reference projects as production dependencies | **Forbidden** |
| Copy source, assets, logos, brand names | **Forbidden** |
| Study architecture, UX flows, API shapes | **Allowed** |
| Clean-room reimplementation of selected behaviours | **Allowed** |
| Unofficial WhatsApp (Baileys, whatsapp-web.js, Puppeteer, WPP, GOWS) | **Forbidden in product** |
| Meta WhatsApp Cloud API | **Required primary path** |

## Full license analysis (working notes)

Detailed path-level notes continue in `LICENSE_ANALYSIS.md` (to be promoted to `docs/LICENSE_ANALYSIS.md` after Phase 0 approval).

### Recommendation

Treat all six projects as **inspirational references**. Implement nucleoflow with original code, schemas, and UI. Engage legal counsel before any plan that depends on FSL/Dify commercial terms or Chatwoot enterprise features.
