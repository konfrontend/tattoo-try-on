# Sleeve is the source of truth, vendored as two stylesheets

The interface's look is Sleeve, a design system kept as an artifact outside this repo. The repo vendors Sleeve's `tokens.css` and `bundle.css` unmodified in `src/interface/sleeve/`, and `src/interface/look.css` adapts the app to them: the Tailwind theme mapped onto Sleeve's custom properties, the Try-on's own layout sizes, and the few rules Base UI needs that Sleeve does not state. A change to the look is made in Sleeve first, then taken by replacing the two files. The interface used to hold a hand-typed copy of Sleeve under its own names, so every change to Sleeve was typed twice and the two drifted apart; do not restore one.

Components state their states in ARIA (`aria-pressed`, `aria-checked`, `aria-expanded`, `aria-orientation`, `aria-disabled` or `disabled`). Beside those, Sleeve's selectors read what Sleeve's own docs name: `data-theme` for the Accent, `data-ink` on a Tile, and `data-side`, `data-align`, `--trigger-width` and `--trigger-height` on a Popover's panel. Components set these for Sleeve. Its selectors also read `data-state`, which only Sleeve's own previews set. No Base UI selector goes into Sleeve.

The font is the one exception to taking the files as they are served: Sleeve's bundle imports Special Elite from Google Fonts, the app ships the font itself, and the build drops that import (`vite.config.ts`) rather than edit the vendored file.

One stopgap stands in the adapter. Sleeve's Tile has no disabled state, and the Try-on has Tiles that cannot be used, so `look.css` carries a `.sl-tile:disabled` rule. It goes when Sleeve states a disabled Tile.
