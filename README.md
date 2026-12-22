# Stickies UI

Editable React notes with WebGL 2 rendering, a TypeScript sheet solver, and an optional WebGPU ambient occlusion bake.

[Documentation](https://stickies.umesh.lol/docs) · [StickyNote props](https://stickies.umesh.lol/docs/sticky-note) · [Fastener](https://stickies.umesh.lol/docs/fastener) · [Live playground](https://stickies.umesh.lol/playground)

Created by [Umesh Kumar Sharma](https://www.umesh.lol/).

```sh
npm install stickies-ui
```

[![A yellow note peels from its top left corner, lands on a green note, then slides back into place](https://raw.githubusercontent.com/21H2/stickies-ui/main/screenshots/peel-and-place.gif)](https://stickies.umesh.lol/playground)

## Run the playground

Use Node 24 or later. Run `npm ci` and `npm run dev`. The [homepage](https://stickies.umesh.lol/) has live examples you can rearrange without affecting saved notes. Open [Playground](https://stickies.umesh.lol/playground) to work on your board or [Paper lab](https://stickies.umesh.lol/lab) to tune materials. The playground saves the board in local storage. Uploaded images are resized locally and saved with the notes. Export the board as JSON from **More** if you need a snapshot.

[![Stickies UI playground with five handwritten notes, a checklist and drawings](https://raw.githubusercontent.com/21H2/stickies-ui/main/screenshots/playground.png)](https://stickies.umesh.lol/playground)

- Click a note to select it. Drag the body to reposition it. Double-click to write or edit. Pull any edge or corner to peel. Release partway to keep the remaining glue attached. Hold or rub the strip to bond it again. Space presses a focused note down.
- Use **P** for Pick & place, **V** to select, **H** to pan, **N** for a new note, **D** to draw, **L** to add a task and **T** to type or move an image. Press Enter in a checklist to add another task. Escape finishes editing. Undo and redo use the usual keyboard shortcuts.
- Open **Tools** for writing, drawing and adding an image. Use **Customize** for appearance and physics. Hand, Print and Marker vary the tilt, baseline and ink of individual letters in Latin text. The note seed keeps the writing steady as you move or zoom. Choose Sans for uniform lettering.
- Open **Library** to insert any of six formats. The color name expands the full palette. **Get code** generates JSX with the selected note’s text, paths, images and settings.
- **Wind** on the board applies gusts to all notes. The Physics panel adjusts one note. For a timed fall, choose None under Attachment and enable Age adhesive. Peel & drop forces a release. Re-stick brings the content back.

### Moving paper

Grab anywhere on a note and release to place it. The contact point follows your pointer as the rest of the sheet swings. Pull a rim or corner inward to peel and change direction freely as you go. A partial peel retains the crease. Grab it again to continue, press it flat, or carry the sheet to another spot. Hold Alt to move directly from an edge.

For click-to-place, select **Pick & place**. Click or tap a note once and click or tap its destination. Use the wheel, Q/E or a second finger to rotate while dragging. Hold Shift with Q/E for one-degree steps. Escape cancels placement. Reduced motion keeps direct positioning and rotation.

## Paper lab

Open [Paper lab](https://stickies.umesh.lol/lab) or [launch the local lab](http://127.0.0.1:5173/lab). The single-sheet scene has six stocks, diagnostic views and an optional ray-traced ambient occlusion bake. Try a large curl and switch between Beauty, Wireframe, Surface normals and Ambient visibility. Change the fiber angle, then turn up Wind to see the difference in bending. Multi-sheet scenes exercise the shared renderer.

[![Paper lab showing a curled yellow note and controls for material, wind and corner curl](https://raw.githubusercontent.com/21H2/stickies-ui/main/screenshots/paper-lab.png)](https://stickies.umesh.lol/lab)

**Save paper settings** downloads JSON that can be passed to `createNote()`. For example, `createNote({material: 'Kraft', curl: 28, paper: {fiberAngle: 65, humidity: 0.48, occlusion: 1}})` rotates the grain and enables a resting visibility bake.

| Paper option | Meaning |
| --- | --- |
| fiberAngle, anisotropy | Fiber angle in degrees from the local x axis and the ratio of principal bending rigidities |
| bending, stretch, damping | Bending compliance multiplier, permitted pull strain and modal damping multiplier |
| radius, lift, humidity | Curl radius and lift multipliers, then edge waviness from 0 to 1 |
| memory, yieldAngle | Recoverable fraction and threshold for permanent set in radians |
| absorption, scattering, exposure | Relative absorption, scattering and linear radiance multipliers |
| grain, grainScale, roughness | Pulp contrast, fiber scale and rough diffuse width |
| light, lightSize, ambient, softness | Azimuth in degrees, emitter size, ambient fraction and shadow spread |
| occlusion, thickness, subdivisions | Resting visibility weight from 0 to 1, visual thickness in pixels, and grid resolution from 8 to 72 or 0 for adaptive |

### Fit a reference image

Match the stock, geometry and light to the yellow specimen first. Under **Reference calibration**, upload a front-facing square crop aligned with the paper edges and matching the specimen artwork. The image stays in the browser. The lab renders 33 candidates at rest with shadowing and AO disabled. A bounded search fits exposure, absorption, scattering and roughness. The score combines mean OKLab distance, linear RGB RMSE and local luminance SSIM. Lower loss is better. A single image cannot uniquely identify the physical parameters. Misaligned artwork, tint, shadows and camera response all affect the fit.

Use `compareImages(a, b)` with matching RGBA ImageData, or `fitPaper(reference, settings, render)` with a custom render callback for aligned images. The returned object includes the fitted settings and scores before and after the search.

## Use the package

Stickies UI requires React and React DOM 18 or later. Try the [interactive StickyNote example](https://stickies.umesh.lol/docs/sticky-note) to change the shape, paper and curl, then open Code to copy the example.

[![StickyNote documentation with a blue note preview, shape and paper selectors, and a curl slider](https://raw.githubusercontent.com/21H2/stickies-ui/main/screenshots/docs.png)](https://stickies.umesh.lol/docs/sticky-note)

To build from source, run `npm run build` to produce the ESM library, types and bundled CSS in `dist/` and the static site in `site/`. Run `npm pack` to build a local tarball and install the resulting file in a React project with `npm install /path/to/stickies-ui-1.0.3.tgz`.

```tsx
import { useRef, useState } from 'react'
import { StickyNote, createNote, createText } from 'stickies-ui'
import type { StickyNoteHandle } from 'stickies-ui'
import 'stickies-ui/style.css'

export function Reminder() {
  const ref = useRef<StickyNoteHandle>(null)
  const [note, setNote] = useState(() => createNote({
    x: 24, y: 30, angle: -4, color: '#ffed78', wind: 35,
    blocks: [createText('Water the plants', { x: 48, checked: false })]
  }))
  return (
    <section style={{ position: 'relative', height: 370, overflow: 'hidden' }}>
      <StickyNote ref={ref} value={note} onChange={setNote} />
      <button onClick={() => note.fallen ? ref.current?.restick() : ref.current?.peel()}>
        {note.fallen ? 'Re-stick' : 'Peel'}
      </button>
    </section>
  )
}
```

Use `defaultValue` with a partial note for internal state, or supply `value` and `onChange` together. Position notes in a relatively positioned container. The absolute coordinates are in CSS pixels. Pass a matching `zoom` if an ancestor is scaled. In server-rendered frameworks mount the interactive note in a client component.

| Option | Meaning |
| --- | --- |
| format | Square, Wide, Mini, Flag, Bookmark or Divider |
| material | Paper, Recycled, Vellum, Transparent, Glossy or Kraft |
| attachment | None, Pin, Tape or Clip |
| pattern | Plain, Lined, Grid or Dots |
| color, depth, shadow, curl | Six-digit hex color, independent effects and resting corner size from 0 to 85. Notched formats omit the fold. |
| x, y, scale, angle | Position, size multiplier and rotation in degrees |
| physics, wind | Simulation switch and gust strength from 0 to 100 |
| surface, tack, coverage | Glass, Wall, Wood or Fabric. Tack and strip height range from 0 to 100. |
| contact, peelFrom | Bonded fraction from 0 to 1 and the inward unit vector of the peel front |
| seed, paper | Deterministic variation and partial overrides of the exported `defaults` |
| cycles, lifetime | Reuse count and base hold time in seconds. Zero time disables aging. Zero grip releases unfastened notes. |
| back, imprint, fallen | Reveal the reverse, leave a fading contact mark, or hide a released note |
| blocks, images, strokes | Editable text and checklist blocks, positioned images and SVG paths. Image URLs must be same-origin, data URLs or CORS-enabled. |

The component accepts `pickup` (drag or click), `tool` (select, text, list, draw, eraser), `ink`, `penSize`, `font`, `fontSize`, `readOnly`, `onActivate`, `onToolDone`, `onCommit`, `onLife` and `onFall`. Its ref offers `addText(list?)`, `edit(index?)`, `peel()`, `press()` and `restick()`. For overlapping notes, compute `stack(notes)` once in back-to-front order and pass the corresponding `support` to each component. Inspect the exported TypeScript types for the complete data model. Text and paths use the note's local coordinate system. The optional canvas tuple preserves an existing composition when changing format.

## Physics and rendering

The vertical board maps 280 local pixels to 76 mm. A reduced elastica integrates two tangent modes over 24 inextensible sections. Directional Kirchhoff–Love rigidity controls the bending energy and peel response. Conical resting corners and cylindrical peel fronts use arc length. A delayed strain variable recovers over time. Bending beyond yield leaves a residual angle for the life of the mounted sheet. The contact fraction persists in the note JSON. The internal strain state stays in memory.

On the free part of the sheet, a 16 × 16 grid adds local displacement to the reduced solution. Moving thumbnails can use an 8 × 8 grid. Five iterations alternate triangle rotation projection, a damped global Jacobi update and XPBD curvature constraints. Seeded edge waviness approximates uneven moisture uptake. A spatial hash finds overlapping supports. Contact uses unilateral constraints, swept vertex gaps against local support planes and a Coulomb stick-slip limit. Lower layers use sampled rest geometry. Fast tangential crossings, self-collision and fully coupled sheet stacks are outside this model. The manual peel uses its own analytic geometry.

The adhesive strip uses a moving area front, a bilinear cohesive envelope, rate dependence and Kendall line force. Retracing a pull keeps the released area detached until pressure is applied. Wear and aging are illustrative estimates. Attachments prevent timed falls. The dimensions, stiffness, adhesion and optical parameters are starting values for interaction design. They have no product-specific experimental calibration.

The WebGL 2 passes share an adaptive material-space mesh and vertex displacement. Ink is rasterized on edit and sampled in linear light. The shader combines a finite Kubelka–Munk slab, rough diffuse reflection, transmission, procedural fibers and a filtered blocker map. The light uses an analytic disk response with an approximate horizon transition. The browser composites the final premultiplied canvas with the DOM. Editable elements and keyboard controls stay in the DOM. Browsers without WebGL 2 retain the flat editor.

With `paper.occlusion` enabled, `bakeVisibility(note)` traces 32 cosine-weighted rays at each of 289 points against the resting sheet and board. Three.js TSL dispatches a WGSL compute kernel when available. A CPU implementation covers unsupported devices. This is a sampled approximation of hemisphere visibility for a single sheet. The bake runs after motion settles. The main render loop still uses WebGL 2. Reduced-motion preferences suppress flutter and shorten release.

For custom renderers, initialize `motion()`, call `advance(state, note, dt)` at steps of at most 1/160 second and sample `surface(note, state).at(x, y)` for base position and unit normal. Positive z points toward the viewer. Use `solveShell(note, mesh, support, previousState)` for the optional local correction. Pass its returned state to the next solve for friction history. Use `materialPoint(at, width, height, x, y)` to recover the frontmost material position under the pointer.

## Verification

- `npm test` checks the modal and shell models, contact, peel energy, spring integration, inverse mapping, CPU visibility and calibration.
- With the dev server running on port 5173, run `npx playwright install chromium` if necessary and `npm run test:browser` for the interaction suite.
- `npm run test:interaction` checks fast releases, rotation, interrupted curls, touch and click-to-place.
- `npm run test:material` exercises eight peel directions, pressure, touch, visibility parity and exposure recovery in Chromium.
- `npm run test:docs` checks every docs page, live components, search and copyable examples.
- `node tests/home.mjs` verifies responsive layouts, clipboard actions, note interactions, and navigation.
- `node tests/workspaces.mjs` checks playground and lab controls, responsive layouts, font rendering, and settings export.
- `node tests/view.mjs` captures desktop and mobile previews. `node tests/speed.mjs` measures the five-note wind scene.
