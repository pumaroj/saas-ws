# Design System — Landing (Craft Docs / Refero)

**Scope:** Public marketing site only (`apps/marketing`).  
**Source:** https://styles.refero.design/style/9f228e72-997a-4410-9190-68359028e3d0  
**Local notes:** `landing/craft-desing.md`, `landing/tailwind.txt`  
**Forbidden:** Import into `apps/web` (TailAdmin panel).

## Identity

Warm scrapbook canvas (`#fff3e7`) + literary serif headlines. Pastels decorate; **brand lime** owns CTAs and the mark.

### Brand color — nucleoflow logo lime

| Token | Value | Why |
|---|---|---|
| `brand` | `#2dbd1a` | Identidad logo nucleoflow (UI) |
| `brand-soft` | `#e6f7df` | Hover surfaces, soft fills |
| `brand-deep` | `#249a0e` | Hover on primary buttons |

**Use:** primary CTAs, wordmark “flow”, send affordance in mockups.  
**Don't:** large brand-green backgrounds; keep mint/marigold/periwinkle as collage only.

## Structure

```text
apps/marketing/src/
  components/   Button, Reveal, HeroVisual, SiteHeader, SiteFooter
  app/          globals.css (tokens), page.tsx, layout.tsx
```

## Craft tokens (core)

| Token | Value | Use |
|---|---|---|
| Canvas | `#fff3e7` | Page background |
| Ink | `#030302` | Headlines, body emphasis |
| Mint / Marigold / Periwinkle / Sky | pastels | Collage only |
| Brand | `#2dbd1a` | Identity + CTAs (logo lime) |

**Fonts:** Lora (serif H1/H2) · Inter (UI)  
**Radius:** `rounded-lg` buttons · `rounded-xl` cards (no pills)  
**Elevation:** Craft multi-layer shadows  
**Motion:** hero rise, collage float, scroll reveal
