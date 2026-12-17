# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Commands

- `npm start` — Vite dev server at http://localhost:3000
- `npm test -- --run` — run tests once (`npm test` watches in a terminal, runs once in CI)
- `npm run build` — production build in `build/` (`npm run preview` serves it)
- `npm run check` — what the pre-commit hook runs (`.githooks/pre-commit`): `knip` fails on any unused file, export or dependency (`knip.json` names the entry points), then the tests run once
- `npm install` — after changing dependencies (`.npmrc` sets `legacy-peer-deps`); it also points git at `.githooks`

## What this is

**Teamline** (repo and package are still named `timetosync`): a client-only React app for a small remote team. Two pages:

- **Timeline** (`src/pages/Timeline.js`) — headline naming who is at work, teammate cards by role or by local time, and the world map.
- **Scheduler** (`src/pages/Scheduler.js`) — pick people, drag a time range on a shared 24-hour grid; the headline gives the verdict. People and the picked range are kept in the URL.

There is no backend and no request to any other origin at runtime. The one server-side piece is a Netlify edge function, `netlify/edge-functions/geo.js` (`/api/geo`), which tells the app the visitor's city.

## Layout

- `index.html` — the page Vite builds from (project root); `public/` is copied as is
- `vite.config.mjs` — build and test config; `.js` files are compiled as JSX
- `src/App.js` — routes inside `ThemeProvider` and `Layout`
- `src/components/layout.js` — page shell: sidebar (desktop), top bar and tab bar (phone), global tooltip layer
- `src/components/sidebar.js` — `Sidebar`, `TabBar`, `MobileBar`, `PhoneClock` (the "Your time" card that closes each page on a phone)
- `src/components/bar-info.js` — the middle of the phone's sticky top bar: a page hands it its key fact with `BarInfo` ("7 working", the picked time), shown once the page's own header has scrolled away
- `src/components/city-code.js` — the viewer's city as a short code in dither, beside the sidebar clock
- `src/components/side-art.js` — the half globe behind the sidebar clock: it turns slowly, the viewer's city marked on it
- `src/lib/globe.js` — the globe's frame maths and shader; `globe-webgl.js` draws it, `globe-canvas.js` is the fallback without WebGL
- `src/components/theme-provider.js` — light / dark / system (Light and Dark are the petrol themes; `system` is shown as "Ghost mode", black and white, following the device; the choice is on `<html>` as `data-theme`); `public/theme-init.js` applies it before first paint
- `src/components/teammate-tile.js` — one teammate card
- `src/components/meta-line.js` — `RoleTag` (role as a tag with its own icon) and `Place` (pin, place, quiet offset)
- `src/components/day-meter.js` — the card's day ruler (a strip of dither that fills up through the working day, one accent column for now) and the status line under it
- `src/components/contact-handle.js` — `ContactHandle`: the platform's bare mark (Telegram, Slack, X), then the handle, which copies itself on a press
- `src/components/section-title.js` — `SectionTitle`: the heading of every page section (dither tick, small semibold title, hairline)
- `src/components/avatar.js` — `Avatar`, `Facepile`
- `src/components/presence.js` — the "N working" pill
- `src/components/others-list.js` — the headline's "N others": dotted-underlined words that ask "who?"; the line under the headline answers with every name, never a count and comes back when you leave
- `src/components/WorldMap.js` — the team map: pins, hover card, Everyone / Working / Off filter
- `src/components/dither-map.js` — the map itself as an ordered dither on a canvas (land, day and night, pointer effects)
- `src/components/zone-map.js` — head of a time-zone tile: the dithered world on that hour's sky colour, dots gathering on the zone's cities
- `src/lib/dither.js` — the Bayer thresholds both use
- `src/components/tooltip.js` — one styled tooltip for any element with `data-tip` (and `data-tip-note`, a momentary answer to a press such as "Copied")
- `src/components/icons.js` — filled navigation glyphs and the shared lucide icon settings
- `src/components/motion.js` — enter/exit and swap helpers (`usePresence`, `useListPresence`, `Swap`) and the sliding thumb of segmented controls (`useThumb`)
- `src/lib/time.js` — minute clock (`useNow`), offsets, `Intl` formatting (times, hours, numbers, name lists, "All day"), the time-of-day surface (`surfaceFor`)
- `src/lib/viewer-place.js` — `useViewerPlace`: the viewer's city from `/api/geo` when it keeps the device's time, otherwise the time zone's city
- `src/lib/sky.js` — the colour of the sky through a day, as the ground of the dithered tiles
- `src/lib/ranges.js` — the Scheduler grid's slot ranges: joining runs, keyboard steps
- `src/data/teammates.js` — the roster

## Design rules

The look is Apple World Clock. The rules are written at the top of `src/index.css`; the short version:

- System font; times in large, light, tabular numerals. No monospace.
- Three type sizes and no more: `text-[12px]` (small text), `text-[16px]` (body), `text-[32px]` (page headline and clock numerals). No weight above medium (`font-medium`, 500); hierarchy inside a size comes from colour and the step to light for large numerals. No heading is set in capitals. `src/type-scale.test.js` fails on a fourth size, a heavier weight or a capitals rule; the dithered city code is a drawing, not text.
- A surface's lightness is the local time of day there (night, dawn or dusk, day).
- Themes: Light and Dark are built from one hue, petrol, each designed on its own terms (paper and ink; deep water with an aqua accent). Ghost mode (stored as `system`) is pure black and white: untinted greys and no accent, so "now" and "picked" are drawn in the ink itself and the sky-coloured tiles go grey (`.sky-ground`). All three are in `src/index.css`.
- The accent (`now`: petrol or aqua; plain ink in Ghost mode) only for the current time and what the user has picked. Green (`positive`) only for "in working hours". Someone who is off gets the same dot in grey.
- The page you are on, in the sidebar, is a quiet pill: the page's own ground (`bg-background`) with a hairline, no accent.
- Selected things (the chosen side of a switch, the phone's tab) and tooltips are filled with `ink` / `ink-foreground`; hovers and presses are tints of the accent (`hover:bg-now/[0.1]`), never a fixed black or white: a tint of the darker `ink` reads as grey.
- Dithered pictures (the map, the globe, a section's tick) are drawn in `dither`, the theme's own colour. The viewer's place on the globe is vermilion (`place`) in every theme.
- Cards carry the `tile` class: flat on a light page; in the dark themes a lit top edge and a soft shadow (`--tile-lift`), and the night surface sits a clear step above the page so an off-hours card never blends into it.
- No per-role colours, no emoji as icons. Navigation uses the filled glyphs in `icons.js`; other icons come from `lucide-react` with `utilityIcon`.
- Nested corners are concentric: outer radius = inner radius + the gap between them. Note `rounded-lg` is 12px here (`--radius`), so nested shapes use explicit values such as `rounded-[10px]` / `rounded-[7px]`.
- Nothing pops: things that appear or resize get a transition (use the helpers in `motion.js`); `prefers-reduced-motion` is honoured globally. A theme change repaints in one frame (`theme-provider.js` turns transitions off for that one style change).
- One motion scale, in `motion.js`: curves `TRAVEL` (moving, resizing) and `ARRIVAL` (appearing, colour); lengths `FADE` 160ms, `MOVE` 260ms, `EXIT` 120ms. Tailwind `transition-*` classes default to `FADE` and `ARRIVAL`, so do not add `duration-*` classes or new numbers.
- Small controls keep their look but get a 24px tap target (44px on touch) with the `hit-target` class.
- Use `data-tip` for tooltips, never `title`.
- Lead with the verdict in plain words; say what a number is.

## Security and privacy

- Never commit secrets. There is no `.env` file; the build needs none. Scan before committing.
- Keep everything same-origin: `netlify.toml` sets a strict Content-Security-Policy (`script-src 'self'`; `connect-src` and `img-src` allow only this site). A new CDN, font host or API needs that policy updated deliberately.
- No inline `<script>` in `index.html` (the CSP forbids it). Vite emits external module scripts only; `theme-init.js` stays a plain external script so it runs before first paint. Source maps are off in `vite.config.mjs`.
- External links use `target="_blank"` with `rel="noopener noreferrer"`.
- Teammate names and handles in the roster are invented placeholders.

## Tests

Vitest with jsdom, configured in `vite.config.mjs` (globals on, so tests use `test` and `expect` without imports). `src/setupTests.js` adds the jest-dom matchers. Time maths is covered in `src/lib/time.test.js`, the grid's range logic in `src/lib/ranges.test.js`.

## Deployment

Netlify, configured in `netlify.toml` (build command, SPA redirect, security headers, long-lived caching for fingerprinted assets in `/static/`).
