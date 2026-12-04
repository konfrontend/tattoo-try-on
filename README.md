# Tattoo try-on

## Start options

Query params set what the page starts with. A value that names nothing keeps the default.

| Param | Values | Default |
| --- | --- | --- |
| `body` | `female`, `male` | `female` |
| `shape` | `1` slim, `2` regular, `3` stout | `2` |
| `bg` | a Skybox id, such as `clear-ocean` (see `src/skyboxes/index.ts`) | solid black |
| `theme` | an Accent: `teal-blue`, `yellow-iris`, `hot-pink`, `frost-grey`, `pearled-ivory` | `teal-blue` |

Example: `/?body=male&shape=3&bg=clear-ocean&theme=hot-pink`
