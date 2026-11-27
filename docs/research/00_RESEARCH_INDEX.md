# nucleoflow — Research Index (Phase 0)

> Living index. Update after every research stage so another session can resume without repeating work.
> Reference clones live **outside** the product tree: `D:\saas-whatsapp-refs\` (never commit them into nucleoflow).

## Snapshot

| Field | Value |
|---|---|
| Product workspace | `D:\saas-whatsapp` |
| Reference clones | `D:\saas-whatsapp-refs\` |
| Phase | 0 done → 1 done → **2 foundations in progress** |
| Implementation | Approved 2026-11-24 — monorepo scaffolded |
| Last updated | 2026-11-25 (OSS functional audit + nav competitors) |
| Design landing | Refero Ditto — `landing/`, ADR-001 |
| Design panel | `plantilla-pro-2026` (TailAdmin Pro 2.2.1) — ADR-001 |

## Reference commits (shallow clones)

| Project | Path | Branch | Commit | Cloned |
|---|---|---|---|---|
| Chatwoot | `D:\saas-whatsapp-refs\chatwoot` | `develop` | `f4a557e92b461634de7c7a241ceb479ad672bf22` | Yes |
| Evolution API | `D:\saas-whatsapp-refs\evolution-api` | `main` | `182c255ae351ff31043d7d6b872799b809338c42` | Yes |
| OpenWA | `D:\saas-whatsapp-refs\OpenWA` | `main` | `0bf6740b7c51f29a2389739e9cc7a8da0cfd0b2b` | Yes |
| WAHA | `D:\saas-whatsapp-refs\waha` | `core` | `c42f68ab25b93fd77f583e17477cbcc9d14471cc` | Yes |
| Typebot | `D:\saas-whatsapp-refs\typebot` | `main` | `532c83e78cf2ad3c7b86e7db847456609e363213` | Yes |
| Dify | `D:\saas-whatsapp-refs\dify` | `main` | `61a7d5ac14bea3a7acec6106c9172d208a6e2259` | Yes |

## Stage checklist

| Stage | Deliverable | Status | File(s) |
|---|---|---|---|
| 0 | Workspace diagnosis | Done | `01_WORKSPACE_DIAGNOSIS.md` |
| 1 | Repo access + licenses | Done | `02_REPO_ACCESS_AND_LICENSES.md` |
| 2 | Chatwoot analysis | Done | `03_CHATWOOT_ANALYSIS.md` |
| 3 | Evolution / OpenWA / WAHA | Done | `04_WHATSAPP_GATEWAYS_ANALYSIS.md` |
| 4 | Typebot + Dify | Done | `05_TYPEBOT_DIFY_ANALYSIS.md` |
| 5 | Functional + dependency matrices | Done | `06_FUNCTIONAL_MATRIX.md`, `07_DEPENDENCY_MATRIX.md` |
| 6 | UI/UX inventory + navigation | Done | `08_UI_UX_INVENTORY.md` |
| 7 | Architecture proposal | Done | `09_ARCHITECTURE_PROPOSAL.md` |
| 8 | Database model proposal | Done | `10_DATABASE_MODEL_PROPOSAL.md` |
| 9 | Meta / security / perf / costs | Done | `11_META_SECURITY_PERF_COSTS.md` |
| 10 | Roadmap + risks + approvals | Done | `12_ROADMAP_RISKS_APPROVALS.md` |
| 11 | Executive synthesis | Done | `13_PHASE0_EXECUTIVE_SUMMARY.md` |
| 12 | Dual design systems locked | Done | `ADR-001`, `DESIGN_SYSTEM_LANDING.md`, `DESIGN_SYSTEM_PANEL.md` |
| 13 | Nav/UX competitors | Done | `14_NAV_UX_COMPETITORS.md` |
| 14 | OSS functional audit (features) | Done | `15_OSS_FUNCTIONAL_AUDIT.md` |

## Rules observed

- No product application code written.
- No Docker introduced for nucleoflow.
- Reference repos not installed/run as applications.
- No copying of third-party code, brands, or assets into the product.
- Official Meta WhatsApp Cloud API only for the product integration path.
- Cursor rule: `.cursor/rules/phase0-research.mdc`

## How to resume

1. Read this index.
2. Read `13_PHASE0_EXECUTIVE_SUMMARY.md`.
3. Await user answers in `12_ROADMAP_RISKS_APPROVALS.md` (approval checklist).
4. On approval → Phase 1 design only (still no feature coding until Phase 2 is explicitly started).
