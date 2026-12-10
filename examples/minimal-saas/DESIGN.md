---
name: Minimal SaaS
description: Measured design system extracted from https://minimal-saas.example.com (pinned).
colors:
  primary: "#2563eb"
  on-primary: "#ffffff"
  secondary: "#10b981"
  surface-canvas: "#ffffff"
  text-primary: "#0f172a"
  text-secondary: "#475569"
  text-link: "#2563eb"
  border-default: "#e2e8f0"
  status-success: "#16a34a"
  status-danger: "#dc2626"
typography:
  display:
    fontFamily: Inter, -apple-system, sans-serif
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.13
    letterSpacing: -0.025em
  headline:
    fontFamily: Inter, -apple-system, sans-serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.29
    letterSpacing: -0.015em
  body:
    fontFamily: Inter, -apple-system, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Inter, -apple-system, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.43
  code:
    fontFamily: JetBrains Mono, monospace
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.54
rounded:
  none: 0px
  sm: 4px
  md: 8px
  lg: 16px
  full: 9999px
spacing:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  "2xl": 48px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: 12px 20px
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "#1d4ed8"
    textColor: "{colors.on-primary}"
  button-primary-active:
    backgroundColor: "#1e40af"
    textColor: "{colors.on-primary}"
  card:
    backgroundColor: "#f8fafc"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: 24px
    typography: "{typography.body}"
  input:
    backgroundColor: "#f1f5f9"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    typography: "{typography.label}"
  link:
    textColor: "{colors.primary}"
    rounded: "{rounded.sm}"
    padding: 4px 8px
    typography: "{typography.body}"
  link-hover:
    textColor: "#1d4ed8"
  badge:
    backgroundColor: "#f1f5f9"
    textColor: "{colors.secondary}"
    rounded: "{rounded.full}"
    padding: 4px 10px
    typography: "{typography.label}"
---

# Design System: Minimal SaaS

## Overview

**Creative North Star: "Minimal SaaS (Measured Referent)"**

Extracted deterministically from `https://minimal-saas.example.com` on 2026-12-10T00:00:00.000Z across desktop-light, desktop-dark, mobile-light. The referent pairs elevated layered surfaces with shadow depth with a 4px spatial rhythm and a top-nav-stacked-sections layout structure.

**Pinned Referent System:** Normative tokens live in `./tokens.css` (and `tokens.dtcg.json`). The visual direction is locked to the measured referent; restyling commands (`bolder`, `colorize`, `overdrive`, `delight`) are off limits, and new UI must compose the existing tokens and component primitives.

**Key Characteristics:**
- Surface model: elevated-cards (#ffffff canvas)
- Base grid unit: 4px with max content width 1120px
- Primary sans stack: Inter, -apple-system, sans-serif
- Dark-mode coverage: measured overrides in ./tokens.css

## Colors

Colors are measured from live computed styles and declared CSS custom properties, with normative tokens emitted in `./tokens.css`.

### Primary
- **Primary Accent** (`#2563eb`, token `primary`): Primary interactive brand fill, active controls, and key emphasis.
- **On Primary** (`#ffffff`, token `on-primary`): Foreground ink paired with the primary accent surface.
- **Link Ink** (`#2563eb`, token `text-link`): Inline hyperlink color.

### Secondary
- **Secondary Accent** (`#10b981`, token `secondary`): Secondary interactive or complementary brand highlight.

### Neutral
- **Canvas Surface** (`#ffffff`, token `surface-canvas`): Primary page and viewport background.
- **Primary Ink** (`#0f172a`, token `text-primary`): Dominant body and heading text ink.
- **Secondary Ink** (`#475569`, token `text-secondary`): Subtitles, metadata, and supporting descriptions.
- **Default Border** (`#e2e8f0`, token `border-default`): Standard structural hairlines and input strokes.

### Status (Measured CSS Variables)
- **Status Success** (`#16a34a`, token `status-success`): Detected semantic success indicator (cssVar(--status-success)).
- **Status Danger** (`#dc2626`, token `status-danger`): Detected semantic danger indicator (cssVar(--status-danger)).

### Named Rules
**The Token-Only Color Rule.** Every color in UI code must reference `./tokens.css` (or Tailwind tokens in `tailwind.theme.css`) rather than raw hex literals, preserving measured light/dark parity.

**The Contrast Floor Rule.** Keep text and interactive label pairings at WCAG AA (>= 4.5:1 normal, >= 3.0:1 large) and target APCA |Lc| >= 60 for body copy. Measured primary ink on canvas is 17.85:1 (APCA Lc 104.6).

## Typography

**Display Font:** Inter, -apple-system, sans-serif
**Body Font:** Inter, -apple-system, sans-serif
**Label/Mono Font:** JetBrains Mono, monospace

**Character:** Measured type ramp pairing a unified UI sans stack across heading and reading levels.

### Hierarchy
- **Display** (700, 48px, line-height 1.13, letter-spacing -0.025em): Oversized hero display headlines.
- **Headline** (600, 28px, line-height 1.29, letter-spacing -0.015em): Primary page and section headings.
- **Body** (400, 16px, line-height 1.5): Standard reading copy and list items.
- **Label** (600, 14px, line-height 1.43): Buttons, form labels, badges, and metadata.
- **Code** (500, 13px, line-height 1.54): Monospace code snippets and technical identifiers.

### Named Rules
**The Scale Integrity Rule.** Follow the measured heading hierarchy without skipping levels (referent heading order is valid).

## Layout

- **Max Content Width:** 1120px
- **Base Grid Unit:** 4px
- **Density:** airy
- **Spacing Scale:** `8px`, `12px`, `16px`, `24px`, `32px`, `48px`
- **Breakpoints:** `(max-width: 768px)`, `(min-width: 1024px)`

| Region | Positioning | Desktop Box | Mobile Box | Responsive Behavior |
| --- | --- | --- | --- | --- |
| `<header>` (banner) | sticky | 1440×64px | 390×56px | persists |
| `<nav>` (navigation) | static | 480×32px | — | hidden-or-collapsed-on-mobile |
| `<main>` (main) | static | 1120×1320px | 358×2080px | stacks-vertically-on-mobile |
| `<footer>` (contentinfo) | static | 1440×216px | 390×264px | persists |

## Elevation & Depth

Depth uses measured box shadows listed below alongside hairline borders where observed. Translucent/blurred surfaces include opaque `@media (prefers-reduced-transparency: reduce)` fallbacks in `./tokens.css`.

### Shadow Vocabulary
- **sm** (`box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06)`): Measured elevation tier.
- **md** (`box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08)`): Measured elevation tier.

### Named Rules
**The Measured Elevation Rule.** Use only the measured shadow tiers recorded in Elevation & Depth; never stack unmeasured blur layers.

## Shapes

- **Radii:** `none` (0px), `sm` (4px), `md` (8px), `lg` (16px), `full` (9999px)
- **Border Widths:** `1px`

## Components

### Buttons (`button-component`, 4 instances)
- **Slots:** `label` (required), `icon`
- **Default:** bg `#2563eb`, color `#ffffff`, radius `8px`, padding `12px 20px`
- **Hover (measured):** backgroundColor: `#2563eb` -> `#1d4ed8`; transform: `none` -> `translateY(-1px)`
- **Active (measured):** backgroundColor: `#2563eb` -> `#1e40af`; transform: `none` -> `scale(0.98)`
- **Focus (measured):** outlineStyle: `none` -> `solid`; outlineWidth: `0px` -> `2px`; outlineColor: `transparent` -> `#2563eb`; outlineOffset: `0px` -> `2px`

### Cards / Containers (`card-component`, 3 instances)
- **Slots:** `container` (required), `heading`, `body`
- **Default:** bg `#f8fafc`, color `#0f172a`, radius `16px`, padding `24px`
- **Hover (measured):** borderColor: `#e2e8f0` -> `#94a3b8`; transform: `none` -> `translateY(-2px)`
- **Focus:** preserve visible `:focus-visible` ring

### Inputs / Fields (`input-component`, 2 instances)
- **Slots:** `value` (required), `placeholder`
- **Default:** bg `#f1f5f9`, color `#0f172a`, radius `8px`, padding `10px 14px`
- **Hover:** not observed in automated probe
- **Focus:** preserve visible `:focus-visible` ring

### Link (`link-component`, 8 instances)
- **Slots:** `label` (required)
- **Default:** bg `transparent`, color `#2563eb`, radius `4px`, padding `4px 8px`
- **Hover (measured):** color: `#2563eb` -> `#1d4ed8`
- **Focus (measured):** outlineWidth: `0px` -> `2px`
- **Pseudo-Element Hover (measured):** ::after (opacity)

### Badge (`badge-component`, 2 instances)
- **Slots:** `label` (required)
- **Default:** bg `#f1f5f9`, color `#10b981`, radius `9999px`, padding `4px 10px`
- **Hover:** not observed in automated probe
- **Focus:** preserve visible `:focus-visible` ring

## Do's and Don'ts

### Do:
- **Do** bind all colors, fonts, spacing, and radii to `./tokens.css` or `tailwind.theme.css`.
- **Do** preserve the 4px spacing cadence and 1120px container rhythm.
- **Do** expose visible `:hover` and `:focus-visible` states, differentiate links/states without relying solely on color, and keep `>= 44×44px` mobile hit regions via padding or `::after` without inflating icon visuals.
- **Do** honor `prefers-reduced-motion` (preferring subtle opacity cross-fade `--duration-fade` over spatial transforms), `prefers-reduced-transparency`, and `prefers-contrast: more` blocks in `./tokens.css`.

### Don't:
- **Don't** hardcode raw hex/rgb values or introduce unmeasured font stacks outside the referent scale.
- **Don't** invent shadows, radii, or status colors that were not measured in the referent capture.
- **Don't** run restyling commands (`bolder`, `colorize`, `overdrive`, `delight`) against this pinned referent system.
