<div align="center">
  <img src="assets/logo.svg" alt="Refract logo" width="96" height="96" />
  <h1>Refract</h1>
  <p>
    <strong>Reverse-engineer any live website into W3C Design Tokens, CSS variables, Tailwind v4/v3 themes, structured UI ontologies, and agent-ready <code>DESIGN.md</code> specs.</strong>
  </p>
  <p>
    Multi-provider plugin for <strong>Claude Code</strong>, <strong>Antigravity</strong>, <strong>Codex</strong>, and <strong>Cursor</strong> &mdash; plus a zero-dependency Node.js CLI.
  </p>

  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" height="20" /></a>
    <a href="#prerequisites"><img src="https://img.shields.io/badge/node-%3E%3D18-339933.svg" alt="Node.js >= 18" height="20" /></a>
    <a href="#prerequisites"><img src="https://img.shields.io/badge/dependencies-0%20npm-10B981.svg" alt="Zero npm dependencies" height="20" /></a>
    <a href="#claude-code"><img src="https://img.shields.io/badge/Claude%20Code-supported-D97706.svg" alt="Claude Code supported" height="20" /></a>
    <a href="#antigravity"><img src="https://img.shields.io/badge/Antigravity-supported-6366F1.svg" alt="Antigravity supported" height="20" /></a>
    <a href="#codex"><img src="https://img.shields.io/badge/Codex-supported-10A37F.svg" alt="Codex supported" height="20" /></a>
    <a href="#cursor"><img src="https://img.shields.io/badge/Cursor-supported-111827.svg" alt="Cursor supported" height="20" /></a>
    <a href="docs/output-formats.md#1-tokensdtcgjson-w3c-dtcg"><img src="https://img.shields.io/badge/W3C-DTCG-06B6D4.svg" alt="W3C DTCG" height="20" /></a>
  </p>
</div>

---

## Why Refract?

Asking an AI agent to "copy this website's style" from a single screenshot hallucinates hex codes, misses dark-mode overrides, guesses hover/focus transitions, and blurs visual tokens with layout structure. **Refract** measures first and refines second:

| Capability | Screenshot-Only Prompting | **Refract** |
| --- | --- | --- |
| **Color & Contrast** | Approximated hex values | Exact CSS variables + computed colors + WCAG 2.1 & APCA contrast pairing |
| **Themes & Viewports** | Single static frame | Multi-state matrix (`desktop-light`, `desktop-dark`, `mobile-light`) |
| **Interactive States** | Ignored or invented | Live Playwright `:hover`, `:active`, `:focus-visible` & pseudo-element probing + `@keyframes` |
| **UI Ontology** | Unstructured prose | Formal YAML/JSON regions, component slots, composition & invariants |
| **Output Portability** | One-off CSS | W3C DTCG JSON, CSS vars (with a11y fallbacks), Tailwind v4/v3, `DESIGN.md`, `preview.html` |

## How It Works

```mermaid
flowchart LR
  URL["Live Referent URL"] --> CAP["capture-referent.mjs (playwright-cli)"]
  CAP --> RAW["raw/capture.json + *.png + *.snapshot.yaml"]
  RAW --> COMPILE["compile-artifacts.mjs"]
  COMPILE --> OUT["tokens.dtcg.json · tokens.css · tailwind · ui-ontology · DESIGN.md"]
  OUT --> VAL["validate-artifacts.mjs"]
  VAL --> AGENT["Agent Visual & Semantic Refinement"]
```

---

## Prerequisites

- **Node.js `>= 18`** (uses built-in `node:*` APIs only — **zero external npm packages**)
- **`playwright-cli`** available on `PATH` (or via `PLAYWRIGHT_CLI_BIN`) with Chromium installed

---

## Quick Start

### Claude Code

Run directly with a local checkout:

```bash
claude --plugin-dir /path/to/refract
```

Or install from a GitHub marketplace (on Claude Code 2.1.275+):

```text
/plugin install refract --marketplace tammai/refract
```

Validate strictly:

```bash
claude plugin validate --strict /path/to/refract
```

Invoke inside Claude Code:
- `/refract:extract-referent https://example.com --out ./design-referent`
- `/refract:audit-ui-ontology ./design-referent`
- Delegate to the **`referent-analyst`** subagent

### Antigravity

Validate and install locally:

```bash
agy plugin validate --strict /path/to/refract
agy plugin install /path/to/refract
```

Invoke inside Antigravity:
- `/extract-referent` or `/audit-ui-ontology`
- `agy --agent referent-analyst`

### Codex

Install from a Codex marketplace repository (using `.codex-plugin/plugin.json`) or install skills locally into `~/.agents/skills/`:

```bash
mkdir -p ~/.agents/skills
ln -s /path/to/refract/skills/extract-referent ~/.agents/skills/extract-referent
ln -s /path/to/refract/skills/audit-ui-ontology ~/.agents/skills/audit-ui-ontology
```

Invoke inside Codex:
- `$extract-referent https://example.com --out ./design-referent`
- `$audit-ui-ontology ./design-referent`

### Cursor

Install as a Cursor plugin (configured via `.cursor-plugin/plugin.json`), or copy `.cursor/rules/refract-guardrails.mdc` and `skills/` into a project:

- Invoke skills in Agent chat via `/extract-referent` or `/audit-ui-ontology`
- Delegate to the bundled **`referent-analyst`** agent
- Guardrails in `.cursor/rules/refract-guardrails.mdc` apply automatically when working with referent extractions or `DESIGN.md`

### Standalone CLI

Run the full capture + compile + validation pipeline from any terminal:

```bash
node skills/extract-referent/scripts/capture-referent.mjs https://example.com \
  --out ./referent-output \
  --compile
```

---

## Example Prompts

Copy and adapt these prompts in Claude Code (`/refract:extract-referent`, `/refract:audit-ui-ontology`), Antigravity/Cursor (`/extract-referent`, `/audit-ui-ontology`), or Codex (`$extract-referent`, `$audit-ui-ontology`):

1. **Full Extraction + Interactive Styleguide (`preview.html`)**
   ```text
   Extract W3C design tokens, motion/state deltas (:hover, :active, :focus-visible, @keyframes), UI ontology, and interactive preview.html from https://example.com into ./design-referent, then verify all artifacts with validate-artifacts.mjs.
   ```

2. **Pinned Spec for Impeccable / SDLC**
   ```text
   Capture desktop, mobile, light, and dark themes from https://example.com into ./design-referent with --emit-impeccable --pinned --emit-sdlc --emit-preview, refine the semantic narrative without changing measured values, and validate the bundle.
   ```

3. **HIG, WCAG & APCA Accessibility Audit**
   ```text
   Audit ./design-referent with audit-ui-ontology: check WCAG 2.1 + APCA Lc contrast, dark-mode elevated surface stepping, Differentiate Without Color, Dynamic Type scalability & optical typography, mobile 44×44px hit targets, and prefers-reduced-motion / prefers-reduced-transparency / prefers-contrast CSS fallbacks.
   ```

4. **Compare Two Referents (Diff Mode)**
   ```text
   Compare ./referent-a and ./referent-b side by side: diff semantic palettes, type ramps, spacing grid cadence, surface layering models, component state deltas, and accessibility/structural invariants.
   ```

5. **Build New UI Strictly From Extracted Spec**
   ```text
   Implement a responsive feature page strictly following ./design-referent/DESIGN.md, ./design-referent/tokens.css, and ./design-referent/ui-ontology.yaml — do not invent unmeasured hex codes, shadows, or corner radii, and preserve all light/dark and accessibility fallbacks.
   ```

---

## Output Artifacts

Every run produces raw multi-state captures in `raw/` plus **7 validated artifacts** (see [Output Formats](docs/output-formats.md) for full schemas):

| Artifact | Purpose |
| --- | --- |
| `tokens.dtcg.json` | Three-tier (`primitive` &rarr; `semantic` &rarr; `component` + `modes.dark`) W3C DTCG JSON |
| `tokens.css` | CSS custom properties with `:root`, `prefers-color-scheme: dark`, and `.dark` |
| `tailwind.theme.css` | Tailwind CSS v4 `@theme` configuration |
| `tailwind.config.mjs` | Tailwind CSS v3 `theme.extend` ESM configuration |
| `ui-ontology.yaml` | Human-readable regions, surfaces, component slots, state deltas & invariants |
| `ui-ontology.json` | Machine-readable JSON mirror of the UI ontology |
| `DESIGN.md` | Agent-ready design specification with concrete DO / DON'T reproduction rules |

Optional integration exports (`--emit-impeccable`, `--pinned`, `--emit-sdlc`, `--emit-preview`, `--tokens-path <path>`):
- **`--emit-impeccable`** (optional `--pinned`): Emits Stitch/Impeccable-spec `DESIGN.md` (YAML frontmatter + 8 canonical sections) and `.impeccable/design.json` (`schemaVersion: 2`).
- **`--emit-sdlc`**: Emits `design-system.md` matching SDLC's template (pointer form in Impeccable mode, builtin code-pointing form otherwise).
- **`--emit-preview`**: Emits a self-contained interactive `preview.html` styleguide (Light/Dark toggle, WCAG badges, `@keyframes` replay, `.ds-*` sandbox).

See [**`examples/minimal-saas/`**](examples/minimal-saas/README.md) for a complete 10-artifact golden output bundle.

---

## Documentation & Guides

- [**Getting Started**](docs/getting-started.md) — Setup, CLI flags, and workflows for Claude Code, Antigravity, Codex, Cursor, and standalone CLI
- [**Architecture**](docs/architecture.md) — Multi-state capture matrix, color clustering, WCAG pairing, and multi-provider layout
- [**Output Formats**](docs/output-formats.md) — Detailed reference and integration snippets for all 7 output artifacts
- [**Troubleshooting**](docs/troubleshooting.md) — Resolving `PATH`, SPA hydration delays, CORS stylesheets, and alias checks
- [**GitHub SEO & Launch Guide**](docs/github-seo.md) — Repository topics, About description, `social-preview.svg`, and marketplace checklist
- [**Wiki**](https://github.com/tammai/refract/wiki) — Complete multi-page knowledge base (source in [`wiki/`](wiki/))

---

## FAQ

<details>
<summary><strong>Does Refract support Tailwind CSS v4 and v3?</strong></summary>

Yes. Every extraction emits both `tailwind.theme.css` (`@theme { ... }` for Tailwind v4) and `tailwind.config.mjs` (`theme.extend` ESM config for Tailwind v3).

</details>

<details>
<summary><strong>Does it work on React, Next.js, or client-rendered SPAs?</strong></summary>

Yes. `capture-referent.mjs` drives a real headless Chromium browser via `playwright-cli`, waits for `document.fonts.ready` plus a configurable `--wait` delay, and reads live computed styles and DOM/ARIA trees after hydration.

</details>

<details>
<summary><strong>How are light and dark themes captured?</strong></summary>

By default, Refract captures `desktop-light` (`1440×900`, `light`), `desktop-dark` (`1440×900`, `dark`), and `mobile-light` (`390×844`, `light`). Measured dark-mode differences are emitted automatically under `modes.dark` in `tokens.dtcg.json` and `@media (prefers-color-scheme: dark)` / `.dark` in `tokens.css`.

</details>

<details>
<summary><strong>Does Refract check WCAG contrast and accessibility?</strong></summary>

Yes. Refract alpha-composites the effective opaque background behind sampled text elements to compute both **WCAG 2.1** ratios and **APCA `Lc`** perceptual scores across light and dark modes, audits heading level order (`h1`&ndash;`h6`), probes `:focus-visible` outlines, counts mobile touch targets under `44×44px`, and runs advisory Apple HIG checks (dark-mode elevated surface stepping, *Differentiate Without Color* link/hover audits, Dynamic Type `rem`/`em`/`clamp()` unit & optical typography checks, plus automatic `prefers-reduced-motion` cross-fade, `prefers-reduced-transparency`, and `prefers-contrast: more` fallbacks in `tokens.css`).

</details>

---

## Contributing, Security & License

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and CI checks.
- Read [SECURITY.md](SECURITY.md) for safe capture practices and vulnerability reporting.
- See [CHANGELOG.md](CHANGELOG.md) for release history.
- Released under the [MIT License](LICENSE).
