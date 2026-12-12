# Tattoo try-on

[![Version](https://img.shields.io/github/v/release/konfrontend/tattoo-try-on?label=version)](CHANGELOG.md)
[![Licence: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/licence-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE)
[![Live site](https://img.shields.io/badge/live-ttt.saltrice.dev-black)](https://ttt.saltrice.dev)

Preview tattoo designs on a 3D body, right in the browser: **[ttt.saltrice.dev](https://ttt.saltrice.dev)**

<!-- Media slot: animation of placing a design. File: docs/media/place-a-design.webp
![Placing a tattoo design on the 3D body](docs/media/place-a-design.webp)
-->

<!-- Media slots: screenshots. Files: docs/media/screenshot-design.png, docs/media/screenshot-skybox.png, docs/media/screenshot-phone.png
<p>
  <img src="docs/media/screenshot-design.png" alt="A tattoo design on the back, with its colour and opacity controls" width="49%">
  <img src="docs/media/screenshot-skybox.png" alt="Several tattoos on the body against a retro landscape background" width="49%">
</p>
<img src="docs/media/screenshot-phone.png" alt="The try-on on a phone" width="32%">
-->

## Features

- Female or male body, each slim, regular or stout. Jump the camera to a part of the body in one tap.
- A set of designs by a tattoo artist, or add your own PNG or WebP. Your files stay on your device.
- Place up to 10 tattoos. Drag, scale and rotate each one; it follows the skin like a stencil and may overlap others.
- Change each tattoo's ink colour and opacity, and flip it left to right or top to bottom.
- Gesture lock: every gesture moves the selected tattoo, so it does not slip into moving the view.
- Pick any skin tone, from presets or freely, with skin texture on or off.
- Set the scene against a solid colour or one of 19 retro landscapes.
- Save the view as an image, ready to share.
- Runs on desktop and phone, nothing to install.

## Start options

Query params set what the page starts with. A value that names nothing keeps the default.

| Param | Values | Default |
| --- | --- | --- |
| `body` | `female`, `male` | `female` |
| `shape` | `1` slim, `2` regular, `3` stout | `2` |
| `bg` | a Skybox id, such as `clear-ocean` (see `src/skyboxes/index.ts`) | solid black |
| `theme` | an Accent: `teal-blue`, `yellow-iris`, `hot-pink`, `frost-grey`, `pearled-ivory` | `teal-blue` |

Example: `/?body=male&shape=3&bg=clear-ocean&theme=hot-pink`

Versions follow [Semantic Versioning](https://semver.org), read for an app: major for a change that breaks shared links or Start options, minor for a feature, patch for a fix. See the [changelog](CHANGELOG.md).

## Run it locally

`pnpm install && pnpm dev`, then open the address Vite prints. To open it from a phone on the same network, run `pnpm dev:https` instead (HTTPS with a self-signed certificate, so the browser asks you to accept it).

## Licence

Tattoo try-on is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE): you may read, run and change the code for any non-commercial purpose. For commercial use, contact [Konstantin Dolbilov on GitHub](https://github.com/konfrontend).

The tattoo designs, 3D bodies, backgrounds and font keep their own terms; see [NOTICE.md](NOTICE.md). To report a bug or contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).

The site counts visits anonymously and without cookies, with Vercel Web Analytics and Speed Insights.

## Credits

- Tattoo designs by Nataliia Musikhina ([website](https://nataliiamusikhina.com), [Instagram](https://www.instagram.com/hermit.tt/))

Resources:
- 3D models generated using [MakeHuman](https://static.makehumancommunity.org)
- Backgrounds from [Vladislav Zh](https://opengameart.org/content/retro-skyboxes-pack) and [Screaming Brain Studios](https://opengameart.org/content/planet-surface-skyboxes)

Sources and terms of every third-party part are in [NOTICE.md](NOTICE.md).

## Support

If you like the app, you can [buy me a coffee on Ko-fi](https://ko-fi.com/gembag).
