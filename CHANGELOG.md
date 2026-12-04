# Changelog

Newest first. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Adaptive resolution: lowers resolution while the view moves, as far as the device needs. Smooth moves on slow GPUs.
- Start options `body`, `shape`, `bg`, `theme` in the page address, for links to a set-up view. See the README.

### Changed

- Skin texture on by default.
- Cheaper Skin texture: one pore per cell and per-vertex shine and lightness. Frame rate holds in Safari on large screens.
- Smaller Strips and Design tiles on narrow screens, to give the Body room. Hit areas stay 44 px.
- Body and part buttons labelled in words only, following Sleeve's "prefer a word".
- Gesture lock first among the Selected Decal's controls.

### Removed

- Delete button on narrow screens, which the long-press menu already covers. More room for the Body.

### Fixed

- Long press on a Decal no longer selects text or opens the system callout.
