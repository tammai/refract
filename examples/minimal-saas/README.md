# Minimal SaaS — Golden Example Bundle

This directory contains a complete, CI-validated example output generated from [`raw/capture.json`](raw/capture.json) covering `desktop-light`, `desktop-dark`, and `mobile-light` states, `oklch()` / `color(srgb)` CSS variables, `@keyframes fadeInUp`, CSSOM state rules, and live `:hover`, `:active`, `:focus-visible`, and `::after` probes.

## Files Included (10 Validated Artifacts)

- [`tokens.dtcg.json`](tokens.dtcg.json) — Three-tier W3C DTCG tokens + `modes.dark`
- [`tokens.css`](tokens.css) — CSS variables (`:root`, dark mode, motion tokens, `@keyframes`, `prefers-reduced-motion`)
- [`tailwind.theme.css`](tailwind.theme.css) — Tailwind CSS v4 `@theme`
- [`tailwind.config.mjs`](tailwind.config.mjs) — Tailwind CSS v3 `theme.extend`
- [`ui-ontology.yaml`](ui-ontology.yaml) & [`ui-ontology.json`](ui-ontology.json) — Regions, components, state deltas, invariants
- [`DESIGN.md`](DESIGN.md) — Stitch/Impeccable-spec `DESIGN.md` (with `--pinned`)
- [`.impeccable/design.json`](.impeccable/design.json) — Impeccable v2 sidecar (OKLCH tonal ramps + `.ds-*` previews)
- [`design-system.md`](design-system.md) — SDLC pointer (`--emit-sdlc` paired with `--emit-impeccable`)
- [`preview.html`](preview.html) — Self-contained interactive styleguide (open directly in any browser; includes Light/Dark toggle, WCAG badges, `@keyframes` replay, and `.ds-*` sandbox)

## Regenerate & Validate

```bash
# Full bundle (10 artifacts: classic tokens + ontology + Impeccable + SDLC + preview.html)
node skills/extract-referent/scripts/compile-artifacts.mjs examples/minimal-saas/raw/capture.json \
  --out examples/minimal-saas \
  --emit-impeccable --pinned --emit-sdlc --emit-preview

node skills/extract-referent/scripts/validate-artifacts.mjs examples/minimal-saas
```
