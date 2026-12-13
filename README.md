# Tattoo try-on

[![Version](https://img.shields.io/github/v/release/konfrontend/tattoo-try-on?include_prereleases&label=version)](CHANGELOG.md)
[![Licence: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/licence-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE)
[![Live site](https://img.shields.io/badge/live-ttt.saltrice.dev-black)](https://ttt.saltrice.dev)

A web tool for previewing tattoo designs on a 3D body in the browser. 

## How it works

Pick a design and see it wrap around the surface. Add **your own catalogue** of up to 10 images (PNG or WebP). They stay on your device, never uploaded anywhere.

![Dragging a tattoo design along the forearm](docs/media/tt1.webp)

### Transform Controls

**Drag, scale, rotate** and **flip** each tattoo.


### Ink Controls

Adjust the ink colour or opacity to see how the tattoo might look on the skin once it has healed.

<p>
  <img src="docs/media/ttcolor.webp" alt="Changing the ink colour of a tattoo on the shoulder" width="49%">
  <img src="docs/media/ttopacity.webp" alt="Changing the opacity of a tattoo" width="49%">
</p>

### Surface & UI

Match the skin tone, scene background, and the UI theme. **Save** the view as an image or **share**.

<p>
  <img src="docs/media/skin.png" alt="Skin tone picker with presets and a skin texture switch" width="32%">
  <img src="docs/media/background.png" alt="Background picker with a solid colour and retro landscapes" width="32%">
  <img src="docs/media/theme.png" alt="Theme menu with five colours" width="32%">
</p>

### 3D Body Model

Choose a female or male body in one of three shapes.


## Start Options

Use query params to save your preferences. For example: `?body=male&shape=heavy&sky=apocalypse-ocean&theme=frost-grey`

| Param   | Values                                                                | Default           |
|---------|-----------------------------------------------------------------------|-------------------|
| `body`  | `female`, `male`                                                      | `female`          |
| `shape` | `light`, `medium`, `heavy`                                            | `medium`          |
| `sky`   | such as `clear-ocean` (see [skyboxes](src/skyboxes/index.ts))         | N/A - solid black |
| `theme` | `teal-blue`, `yellow-iris`, `hot-pink`, `frost-grey`, `pearled-ivory` | `teal-blue`       |

## Licence

Tattoo try-on is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE). For commercial use,
contact [Konstantin Dolbilov on GitHub](https://github.com/konfrontend).

The tattoo designs, 3D bodies, backgrounds and font keep their own terms; see [NOTICE.md](NOTICE.md).

## Privacy

The hosted app sets no cookies. It reports page views
([Web Analytics](https://vercel.com/docs/analytics/privacy-policy)) and loading speed
([Speed Insights](https://vercel.com/docs/speed-insights/privacy-policy)) to Vercel, its host, with the page URL,
referrer, approximate location, browser, OS and device type.

## Credits

Tattoo designs by Nataliia Musikhina
([website](https://nataliiamusikhina.com), [Instagram](https://www.instagram.com/hermit.tt/)).
