# Sleeve is the source of truth, vendored as two stylesheets

The interface's look is Sleeve, a design system kept as an artifact outside this repo. The repo vendors Sleeve's `tokens.css` and `bundle.css` unmodified in `src/interface/sleeve/`, and `src/interface/look.css` adapts the app to them: the Tailwind theme mapped onto Sleeve's custom properties, the Try-on's own layout sizes, and the few rules Base UI needs that Sleeve does not state. A change to the look is made in Sleeve first, then taken by replacing the two files. The interface used to hold a hand-typed copy of Sleeve under its own names, so every change to Sleeve was typed twice and the two drifted apart; do not restore one.

Components state their states in ARIA (`aria-pressed`, `aria-checked`, `aria-selected`, `aria-expanded`, `aria-orientation`, `aria-disabled` or `disabled`). Beside those, Sleeve's selectors read what Sleeve's own docs name: `data-theme` for the Accent, `data-ink` on a Tile, `--value` and `data-dragging` on a Slider's thumb, `--fill` on a filled Slider's thumb, `--x` and `--y` on the Color picker's cursor, and `--reach` on a Strip. Components set these for Sleeve, but for a Slider's thumb, which Base UI's Slider places itself, with no `--value`, and marks with `data-dragging`. Its selectors also read `data-state`, which only Sleeve's own previews set. No Base UI selector goes into Sleeve.

The font comes with the bundle, which carries Special Elite inline with its cap height corrected, so that labels can be trimmed to their capitals. It holds the Latin characters only, which is all the interface writes.

Three stopgaps stand in the adapter, each until Sleeve states what it covers:

- Sleeve's Tile has no disabled state, and the Try-on has Tiles that cannot be used, so `look.css` carries a `.sl-tile:disabled` rule.
- Sleeve has no Tabs. The Design strip's two Design sets are tabs built from a Strip, so `look.css` draws the open tab (`aria-selected`) like a Strip option that is on, and starts the labels at the left when the Strip is stacked.
- Sleeve has no part for the tag that deletes a User set Design from its Tile, so `look.css` carries `.design-tag`.

Each goes when Sleeve states it.
