# Superio — Remix / React Router v7 port (INTERNAL)

React Router v7 (framework mode, the current Remix) port of the vanilla
scroll-driven 3D showcase in the parent folder. Same design, same scene maths,
same copy — React owns the markup, effects own the animation.

The vanilla build in `../` still runs unchanged; nothing there was modified.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build && npm start
npm run typecheck
```

## What changed vs the vanilla build

| Vanilla | Here |
|---|---|
| `index.html` markup | `app/components/*.tsx`, copy in `app/data/content.ts` |
| Import map on esm.sh | npm deps (`three`, `gsap`, `lenis`) bundled by Vite |
| `js/main.js` boot script | `app/showcase/StageProvider.tsx` — one effect: Lenis ↔ GSAP, scene, page ScrollTrigger, preloader, reveal |
| `js/sections.js` (querySelector per section) | one component per section, each owning its own triggers in `gsap.context()` |
| `js/ui.js` `splitText()` rewriting the DOM | `<SplitText>` renders the spans; `useSplitReveal()` only animates them |
| `js/nav.js` class toggling | `Nav.tsx` React state (`stuck` / `hidden` / `open` / `active`) |
| `js/sound.js` reading localStorage at import | `app/lib/sound.ts`, read lazily (the module is in the server bundle too) |
| Form POSTed straight to `data-endpoint` | `app/routes/api.subscribe.tsx` action — provider URL + key stay in server env |
| Draco decoder from jsDelivr | `public/draco/`, copied from the installed `three` |

## Car size

`CAR_FILL` at the top of `app/engine/scene.js` is the one dial. `1` = the
vanilla framing (envelope fits its band exactly); the port ships **1.15**, i.e.
the car renders 15% larger. It divides the solved camera distance, so both axes
scale together and `travelSpan` still carries the drive-by fully off both edges.

Measured at 1440×900: red-body width 668px → 768px (+15.0%). Swept through
0/45/90/135/180/225° yaw by dragging at scroll 0 — the car stays inside the hero
band (254–744px, 9px gutters) at every angle; 135° is the binding one with about
10px to spare at the bottom. Past ~1.25 that angle starts touching the type.

## Drive-by ground direction

`ROAD_SCROLL` (`app/engine/scene.js`) is the asphalt scroll rate. The vanilla
build used the opposite sign, which dragged the lane markings **with** the car;
here they sweep **against** it, the way ground moves past a car that is actually
travelling. Raise the number for a faster-looking ground at the same car speed.

Measured at 1440×900, stepping the section 0.44 → 0.46: the car moves
+26px right while the tracked dash moves −44px left. Under the old sign the same
step moved car +21px and dash +37px — both right, which is the reading that
looked wrong.

## Proof loops (“Measured, filmed, repeatable”)

`public/assets/img/proof-*.webp` are now **full 360° turntables**: 36 frames ×
10° at 60ms, so the last frame is one step short of the first and the loop
closes on itself. The vanilla bake swept only 90° (`from`/`to`, 20 frames) and
then snapped back to the start angle, which read as a stutter, not a rotation.

Re-baked with the same renderer, writing into this app only:

```bash
python3 -m http.server 5174 &          # from the vanilla repo root
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --enable-unsafe-swiftshader \
  --remote-debugging-port=9222 --user-data-dir=/tmp/superio-cdp about:blank &
OUT=remix-app/public/assets/img node tools/render-shots.mjs http://localhost:5174 proof
```

`tools/render-shots.mjs` gained the `OUT` env override and a `proof` / `range`
filter for that. Drop `OUT=` to update the vanilla copy too — it still ships the
90° loops.

Cost: 85–125 KB → 168–201 KB per loop (~570 KB for the three), lazy-loaded and
only in this section. The `proof-*.avif` posters (reduced motion) were re-cut
from the new middle frame.

## Favicon

`public/favicon.svg` is the source: sanguine tile, stencil-cut S, no font
dependency. `favicon.ico` (16/32/48) and `apple-touch-icon.png` (180) are
rendered from it with ImageMagick:

```bash
cd public
magick -background none favicon.svg -resize 180x180 apple-touch-icon.png
magick -background none favicon.svg \
  \( -clone 0 -resize 16x16 \) \( -clone 0 -resize 32x32 \) \( -clone 0 -resize 48x48 \) \
  -delete 0 favicon.ico
```

`app/engine/` is the vanilla Three.js code carried over almost verbatim
(`scene.js`, `supercar.js`, `model-tweaks.js`) — only the `three/addons/`
specifiers, the decoder path and a new `dispose()` differ. Keeping it as plain
JS means the framing maths, the sliced sweep envelope and the drive-by axis
derivation are still a diff away from the original.

## Layout

```
app/root.tsx                 html shell, fonts, stylesheet
app/routes/home.tsx          the page: <StageProvider> wrapping every section
app/routes/api.subscribe.tsx newsletter action (server-side credentials)
app/showcase/StageProvider   canvas + preloader + boot + scene context
app/components/              Nav, Hero, Beats, Variants, Benefits, Road,
                             Proof, Range, Faq, Allocation, Footer, SplitText
app/hooks/animations.ts      useMagnetic / useRevealGroup / useSplitReveal
app/hooks/useCarFocus.ts     eases the car right over copy-heavy sections
app/engine/                  three.js scene, procedural car, model tweaks
app/lib/gsap.ts              single ScrollTrigger registration, client-only
app/lib/sound.ts             synthesised WebAudio SFX
app/styles/style.css         unchanged from the vanilla build
public/assets/               baked AVIF/WebP stills, supercar.glb
public/draco/                Draco decoder (wasm + glue)
```

## SSR notes

- Every section renders on the server; `three`, `lenis` and all GSAP work start
  inside `useEffect`, so nothing touches `window` during SSR.
- `app/engine/scene.js` is `import()`ed lazily — three stays out of the initial
  client chunk (~650 KB, loaded while the preloader counts).
- `scene.dispose()` exists so a remount (StrictMode, HMR, route change) cannot
  leave two WebGL renderers fighting over one canvas.
- `<ScrollRestoration>` is rendered, but Lenis owns the scroll clock.

## Newsletter

`POST /api/subscribe` re-validates email and the explicit consent tick
server-side, then forwards to `NEWSLETTER_ENDPOINT` with
`Authorization: Bearer $NEWSLETTER_API_KEY` if both are set. With
`NEWSLETTER_ENDPOINT` unset it answers `{ demo: true }` and stores nothing, so
the UI still prints `demo mode — no endpoint wired yet.` Provider keys are read
from server env only and are never returned to the browser or logged.

## Carried-over caveats

- `public/assets/models/supercar.glb` is the three.js Ferrari 458 sample.
  **Licence UNVERIFIED**, trademarked vehicle, fictional brand — fine for
  internal prototype and demo, not cleared for public launch. See the parent
  `../README.md` section "3D model — provenance and licence".
- No `assets/video/*.mp4` in the repo; proof cards fall back to the baked WebP
  loops (`has-no-video`).
- Spec figures are placeholder marketing copy, not homologated data.
- Vite also emits hashed copies of the Draco decoder into `build/client/assets`
  (~1 MB of build output that is never requested at runtime — the loader is
  pointed at `/draco/`). Harmless, not yet trimmed.
