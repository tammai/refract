# Stitch / Impeccable `DESIGN.md` & Sidecar Template

Use this reference when refining outputs generated with `--emit-impeccable` (and optional `--pinned`) for **Impeccable** (`v4.13+`) or **Google Stitch** tooling.

## 1. Strict YAML Frontmatter Rules

Only these top-level keys are allowed in `DESIGN.md` frontmatter (never place `shadows`, `motion`, or `breakpoints` here—they belong in `.impeccable/design.json`):

```yaml
---
name: Project Title
description: One-line summary of the extracted visual system.
colors:
  primary: "#2563eb"
  on-primary: "#ffffff"
  surface-canvas: "#ffffff"
  text-primary: "#0f172a"
typography:
  display:
    fontFamily: "Inter, sans-serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  none: "0px"
  sm: "6px"
  md: "8px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    typography: "{typography.label}"
---
```

- **Component property cap**: Frontmatter `components.<key>` may use **only** these 8 props: `backgroundColor`, `textColor`, `typography`, `rounded`, `padding`, `size`, `height`, `width`.
- **No color drift**: Every hex color in `colors:` must also exist in the repository's `tokens.css` so `impeccable doctor` passes cleanly.

---

## 2. Canonical Markdown Body (Exact Order & Headings)

Keep these exact unnumbered H2 headings in fixed order (omit irrelevant optional sections rather than inventing rules or renaming headers):

1. `## Overview` — `**Creative North Star: "..."**`, provenance summary, pinned-system note (if `--pinned`), and `**Key Characteristics:**` bullets.
2. `## Colors` — `### Primary`, `### Secondary` (only when present), `### Neutral`, optional `### Status`, and `### Named Rules`.
3. `## Typography` — `**Display Font:**`, `**Body Font:**`, optional `**Label/Mono Font:**`, `**Character:**`, `### Hierarchy`, and `### Named Rules`.
4. `## Layout` — Container width, base grid, spacing scale, breakpoints, and desktop-vs-mobile region table.
5. `## Elevation & Depth` — Measured shadow vocabulary or flat/bordered note + `### Named Rules`.
6. `## Shapes` — Measured radii tiers and border widths.
7. `## Components` — Measured slots, default styles, and `:hover` / `:active` / `:focus-visible` / pseudo-element deltas.
8. `## Do's and Don'ts` — `### Do:` (`- **Do** ...`) and `### Don't:` (`- **Don't** ...`, noting restyling command bans when pinned).

---

## 3. Sidecar `.impeccable/design.json` (`schemaVersion: 2`)

- `extensions.colorMeta`: Keyed identically to frontmatter `colors`, holding `role`, `displayName`, canonical `oklch(...)`, and an 8-step `tonalRamp`.
- `extensions.typographyMeta`, `shadows`, `motion` (including measured `@keyframes`), and `breakpoints`.
- `components[]`: Self-contained shadow-DOM HTML + `.ds-*` scoped CSS referencing `var(--...)` tokens, transitions, `:hover`, `:active`, `:focus-visible`, and hover pseudo-elements.
- `narrative`: `northStar`, `overview`, `keyCharacteristics`, `rules`, `dos`, `donts` synced with `DESIGN.md`.
