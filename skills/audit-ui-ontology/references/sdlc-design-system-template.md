# SDLC `design-system.md` Template

Use this reference when generating or refining `design-system.md` via `--emit-sdlc` for **`~/github/sdlc`**.

## Mode A: Builtin SDLC Form (`--emit-sdlc` without `--emit-impeccable`)

Matches `templates/design-system-template.md` in `sdlc`: points to the repository's token file (`--tokens-path`) and lists token/component names without duplicating raw hex tables.

```markdown
# Design system

## Source of truth
- Library: Custom referent tokens — wire to your UI component library
- Tokens: `src/styles/tokens.css` (W3C DTCG source: `./tokens.dtcg.json`, Tailwind v4: `./tailwind.theme.css`, Tailwind v3: `./tailwind.config.mjs`)
- Components: `./ui-ontology.yaml` (referent archetypes) — point to your project's component directory
- Icons: Preserve referent SVG sizing; never emoji as icons
- Fonts: <measured stacks>
- Themes: <light only | light + dark>

## Tokens
Use CSS custom properties from `src/styles/tokens.css` by name; the values live in the tokens file.
- Color roles: <surface.*, text.*, border.*, accent.*>
- Spacing: <base grid and --space-* var names>
- Type: <display, h1, h2, body, label, code>
- Radius / shadow / motion: <radii --radius-*; shadows --shadow-*; motion --duration-*, --ease-*>

## Components to reuse
| Need | Use | Not |
|---|---|---|
| button | Reuse project `button` component styled with `src/styles/tokens.css` | Hand-rolled `<div>` / inline styles |

## Patterns
- Layout: <layoutStructure, maxContentWidth, density>
- Forms: Visible `:focus-visible` ring and >= 44×44px mobile touch targets
- Feedback: Preserve measured status tokens when present; never invent unverified alerts
- Empty and error states: Define loading, empty, error, and success states in the feature spec

## Don't
- Do not hardcode hex values or bypass `src/styles/tokens.css`
- Do not introduce unmeasured shadows, radii, or extra font families
- Do not skip heading levels

## Changing the system
A new token, component or variant is proposed in the feature's design (Complexity Tracking) or in review, approved by the user, then added here and to `src/styles/tokens.css` / component files in the same change.
```

---

## Mode B: Impeccable Pointer Form (`--emit-impeccable --emit-sdlc`)

When `sdlc` operates in `"design": "impeccable"` mode, `<docs>/design-system.md` is strictly a pointer while Impeccable owns `DESIGN.md` and `.impeccable/design.json` (and `PRODUCT.md` links back to SDLC's PRD):

```markdown
# Design system

impeccable mode: the design system is [`DESIGN.md`](./DESIGN.md) and `.impeccable/design.json`, seeded from `<url>` (`./tokens.css`, pinned). sdlc reads them; it never edits them.
```
