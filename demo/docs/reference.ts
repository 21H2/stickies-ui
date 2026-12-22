import { createNote, createText, defaults } from '../../src'
import type {
  StickyNoteProps,
  StickyNoteHandle,
  Note,
  Settings,
  Stroke,
  Block,
  Photo,
  Fastener,
  Support,
  Visibility,
  ContactPoint,
  ShellState,
  Pixels,
} from '../../src'
import type { ComponentProps } from 'react'

export type Fields<T> = { [K in keyof T]-?: [type: string, description: string, fallback?: string] }
export type Rows = Record<string, [string, string, string?]>

export const props = {
  defaultValue: [
    'Partial<Note>',
    'Initial fields for an uncontrolled note. Later changes to this prop are ignored.',
    '{}',
  ],
  value: [
    'Note',
    'Controlled state. Pass the full note returned by createNote and update it in onChange. Takes priority over defaultValue.',
  ],
  onChange: [
    '(next: Note) => void',
    'Receives the full updated note. Drag placement commits on release. Typing and drawing can emit multiple updates.',
  ],
  onActivate: [
    '() => void',
    'Runs on selection, keyboard activation or a checklist toggle. Useful for bringing a note to the front.',
  ],
  onCommit: ['() => void', 'Marks a completed edit or gesture. Use for undo checkpoints and persistence.'],
  onFall: ['() => void', 'Runs when a released note finishes falling. Use restick() to show it again.'],
  onLife: [
    '(remaining: number) => void',
    'Reports the remaining adhesive life as a fraction from 1 to 0. Re-sticking resets it.',
  ],
  onToolDone: [
    '() => void',
    'Called after placing a text or list field. Switch the active tool back to select here.',
  ],
  tool: ['Tool', 'select, text, list, draw or eraser. The eraser removes an entire stroke.', 'select'],
  pickup: ["'drag' | 'click'", 'Hold and release to move, or click once to lift and again to place.', 'drag'],
  ink: ['string', 'Color for new text and strokes. Use a CSS hex color.', '#222222'],
  penSize: ['number', 'Width of new pen strokes in local pixels.', '3'],
  font: ['Typeface', 'Hand, Marker, Print or Sans. Applies to new blocks.', 'Hand'],
  fontSize: ['number', 'Requested size for new blocks in pixels. Small sheets limit it to fit.', '28'],
  zoom: [
    'number',
    'Match the uniform CSS scale of the parent for accurate pointer coordinates. The note’s own scale is applied separately.',
    '1',
  ],
  support: ['Support', 'Use the matching entry from stack(notes) for a note resting on other sheets.'],
  readOnly: [
    'boolean',
    'Disables direct dragging, drawing, editing, and checklist changes. Programmatic updates still work.',
    'false',
  ],
  className: ['string', 'Extra CSS class on the root element.', "''"],
  style: [
    'CSSProperties',
    'Inline styles on the root. Use the note fields for position, size and rotation.',
    '{}',
  ],
} satisfies Fields<StickyNoteProps>

export const fastener = {
  type: ['Attachment', 'Required. Pin, Tape or Clip draws the attachment. None renders nothing.'],
} satisfies Fields<ComponentProps<typeof Fastener>>

export const methods = {
  peel: ['() => void', 'Starts detachment and the falling animation, even for pinned notes.'],
  restick: ['() => void', 'Stops a fall, shows the front and restores the bond. Increments cycles.'],
  press: ['() => void', 'Bonds a lifted note again if interaction is enabled.'],
  edit: [
    '(index?: number) => void',
    'Edits the block at a zero-based index. A missing block starts a new one.',
    'index = 0',
  ],
  addText: [
    '(list?: boolean) => void',
    'Adds a block and starts editing. Pass true for a checklist item.',
    'list = false',
  ],
} satisfies Fields<StickyNoteHandle>

export const note = {
  format: ['Format', 'Square, Wide, Mini, Bookmark, Flag or Divider. See formats for pixel dimensions.'],
  color: ['string', 'Base paper tint. Use a six-digit hex color.'],
  material: [
    'Material',
    'Paper, Recycled, Vellum, Transparent, Glossy or Kraft. Sets the base optical and bending properties.',
  ],
  pattern: ['Pattern', 'Plain, Lined, Grid or Dots. Printed under the content.'],
  attachment: [
    'Attachment',
    'None, Pin, Tape or Clip. An attached note resists peeling and does not fall from aging.',
  ],
  x: ['number', 'Left position in parent pixels before rotation and scaling.'],
  y: ['number', 'Top position in parent pixels before rotation and scaling.'],
  angle: ['number', 'Clockwise rotation in degrees around the center.'],
  scale: ['number', 'Positive scale relative to the original paper size.'],
  depth: ['boolean', 'Shows paper thickness and relief.'],
  shadow: ['boolean', 'Shows the shadow cast by the sheet.'],
  curl: ['number', 'Resting corner curl. Try 0–85. Edges remain interactive at zero.'],
  wind: ['number', 'Gust strength from 0 to 100. Higher values can shorten adhesive life.'],
  physics: ['boolean', 'Enables ambient motion and automatic adhesive aging.'],
  tack: ['number', 'Base glue strength from 0 to 100. Zero grip can release an unfastened sheet.'],
  coverage: ['number', 'Percentage of the sheet covered by the top adhesive strip, from 0 to 100.'],
  surface: [
    "'Glass' | 'Wood' | 'Wall' | 'Fabric'",
    'Surface behind the note. Changes how strongly the adhesive holds.',
  ],
  lifetime: [
    'number',
    'Base hold time in seconds. Zero turns off timed aging. Actual hold time depends on grip and wind.',
  ],
  contact: ['number', 'Remaining bonded fraction, from 0 (loose) to 1 (fully stuck).', '1 if omitted'],
  peelFrom: [
    'readonly [number, number]',
    'Local peel direction stored with a partially detached sheet. Keep it with contact when saving.',
  ],
  cycles: ['number', 'Number of reattachments. Higher counts reduce grip.'],
  back: ['boolean', 'Shows the adhesive side and pauses aging.'],
  imprint: ['boolean', 'Leaves a temporary mark at the old position when lifted.'],
  fallen: ['boolean', 'Hides the sheet after a fall. Call restick to bring it back.'],
  canvas: [
    'readonly [number, number]',
    'Original artwork width and height. Preserve this tuple when changing formats.',
    'format size',
  ],
  blocks: ['Block[]', 'Editable text fields and checklist items.'],
  strokes: ['Stroke[]', 'Ink paths in local coordinates.'],
  images: [
    'Photo[]',
    'Positioned images. Use data URLs, local assets or a source that permits cross-origin loading.',
  ],
  seed: ['number', 'Repeatable paper texture and handwriting variation.', '42 if omitted'],
  paper: ['Partial<Settings>', 'Overrides for the paper simulation and rendering.', 'defaults'],
} satisfies Fields<Note>

export const block = {
  text: ['string', 'Required first argument of createText. Newlines separate lines.'],
  x: ['number', 'Left edge of the text box. Leave room to the left for a checkbox.'],
  y: ['number', 'Top of the text box.'],
  width: ['number', 'Available width for text in local pixels.'],
  size: ['number', 'Font size in local pixels.'],
  font: ['Typeface', 'Hand, Marker, Print or Sans.'],
  color: ['string', 'Ink color for this block.'],
  checked: ['boolean', 'Set false for an empty checkbox, true for a completed task. Omit for plain text.'],
  align: ["'left' | 'center'", 'Horizontal alignment inside the box.', 'left'],
  angle: ['number', 'Local rotation in degrees.', '0'],
} satisfies Fields<Block>

export const stroke = {
  d: ['string', 'SVG path data, such as M10 20 L60 80.'],
  color: ['string', 'Stroke color.'],
  width: ['number', 'Stroke width in local pixels.'],
  fill: ['string', 'Optional fill color for a closed path.'],
} satisfies Fields<Stroke>

export const photo = {
  src: ['string', 'Image URL. Provide a CORS-enabled URL when using a separate origin.'],
  x: ['number', 'Left position.'],
  y: ['number', 'Top position.'],
  width: ['number', 'Displayed width in pixels.'],
  height: ['number', 'Displayed height in pixels.'],
} satisfies Fields<Photo>

export const settings = {
  fiberAngle: 'Grain orientation in degrees, −90 to 90.',
  anisotropy: 'Directional stiffness ratio, 0.5–4.',
  humidity: 'Edge waviness from moisture, 0–1.',
  memory: 'Strength of delayed recovery after bending, 0–0.6.',
  yieldAngle: 'Bend threshold for permanent set in radians, 0.5–3.',
  radius: 'Curl radius multiplier, 0.55–2.',
  lift: 'Corner lift multiplier, 0–1.7.',
  bending: 'Bending compliance, 0.25–2. Higher values make bending easier.',
  stretch: 'In-plane compliance, 0–0.008.',
  damping: 'Motion damping multiplier, 0.6–2.',
  scattering: 'Light scattering multiplier, 0.2–2.4.',
  absorption: 'Absorption multiplier, 0.2–2.4.',
  exposure: 'Exposure multiplier, 0.4–1.8.',
  roughness: 'Diffuse surface roughness, 0.12–1.',
  grainScale: 'Fiber texture scale, 0.4–3.',
  grain: 'Grain intensity, 0–0.04.',
  occlusion:
    'Set to 1 to bake ambient visibility at rest. Uses WebGPU where available and falls back to CPU.',
  light: 'Light azimuth in degrees, −180 to 180.',
  lightSize: 'Apparent light size, 0.1–1.4.',
  ambient: 'Ambient light level, 0.25–0.85.',
  softness: 'Shadow softness multiplier, 0.2–2.',
  thickness: 'Apparent sheet thickness, 0.1–1.',
  subdivisions: 'Mesh detail. Use 0 for automatic selection or 8–72 for a fixed setting.',
  debug:
    '0 beauty, 1 wireframe, 2 normals, 3 UV, 4 height, 5 adhesion, 6 stretch, 7 bending, 8 shadows, 9 collisions, 10 timing, 11 visibility, 12 transmission.',
} satisfies Record<keyof Settings, string>

export const utilities = {
  createNote: ['(options?: Partial<Note>)', 'Build a complete Note with defaults.'],
  createText: ['(text: string, options?: Partial<Block>)', 'Build a Block for text or a task.'],
  formats: ['Record<Format, [width, height]>', 'Read-only dimensions in local pixels.'],
  colors: ['[name, hex][]', 'Built-in palette of named paper colors.'],
  stock: ['typeof stock', 'Base material coefficients indexed by paper name.'],
  defaults: ['Settings', 'Base settings merged with note.paper.'],
  stack: ['(notes)', 'Returns one Support per note in back-to-front order.'],
  contact: ['(note)', 'Reads the bonded fraction. An omitted value means full contact.'],
  adhesion: ['(note)', 'Effective grip after wear, contact and surface effects.'],
  lifetime: ['(note)', 'Estimated hold time in seconds. Infinity means aging is inactive.'],
  motion: ['()', 'Creates mutable motion state for one note.'],
  advance: [
    '(motion, note, dt, phase?, held?)',
    'Advances motion in place. Supply seconds and use small time steps.',
  ],
  surface: ['(note, motion)', 'Builds the curved sheet. Call at(x, y) for a position and normal.'],
  pullCorner: ['(motion, note, x, y)', 'Updates the bend state for a corner pull.'],
  edgeAt: ['(note, x, y, reach, project?)', 'Finds a nearby rim direction or returns null.'],
  materialPoint: ['(at, width, height, x, y)', 'Maps a projected point back into material coordinates.'],
  pullEdge: [
    '(note, direction, travel, speed?, cosine?)',
    'Returns the fold, remaining bond, threshold and force for an edge pull.',
  ],
  pressContact: [
    '(amount, dt, pressure, sweep)',
    'Computes a new bonded fraction after pressing or rubbing the paper.',
  ],
  rigidity: ['(base, settings, dx, dy)', 'Evaluates bending rigidity along a direction.'],
  spring: ['(x, v, omega, zeta, dt)', 'Returns the next displacement and velocity of a damped spring.'],
  remember: ['(state, bend, dt, settings)', 'Updates creep and plastic strain in place.'],
  cohesive: ['(opening, peakOpening, gc, critical?)', 'Evaluates adhesive damage, traction and work.'],
  kendall: [
    '(gc, cosTheta, extensional)',
    'Computes the peel force per width from adhesion, angle and stiffness.',
  ],
  impact: ['(before, after)', 'Contact time within a step, or Infinity if separated at the end.'],
  solveShell: [
    '(note, mesh, support?, prev?, dt?, resolution?)',
    'Solves contact and deformation. Returns a sampler and state, or undefined when no correction is needed. Resolution is 8 or 16.',
  ],
  compareImages: [
    '(a, b)',
    'Compares matching Pixels buffers using image similarity, linear RGB and perceptual color error.',
  ],
  fitPaper: [
    '(reference, initial, render)',
    'Asynchronously fits Settings to a reference image using your rendering callback.',
  ],
  bakeVisibility: ['(note, backend?)', 'Returns a Promise of Visibility. Choose auto, cpu or webgpu.'],
  visibilityAt: ['(map, u, v)', 'Samples the visibility map at normalized coordinates in [0, 1].'],
} satisfies Fields<Omit<typeof import('../../src'), 'StickyNote' | 'Fastener'>>

const support = {
  anchor: ['number', 'Optional height under the glue strip.'],
  elevation: ['number', 'Height above the board.'],
  below: ['(x: number, y: number) => number', 'Height of the underlying surface at a local point.'],
} satisfies Fields<Support>
const visibility = {
  values: ['Float32Array', 'Visibility samples on a 17 × 17 grid.'],
  backend: ["'cpu' | 'webgpu'", 'Backend used to bake the map.'],
} satisfies Fields<Visibility>
const point = {
  vertex: ['number', 'Vertex index.'],
  time: ['number', 'Time of impact within the step.'],
  load: ['number', 'Normal load.'],
  stuck: ['boolean', 'Static contact state.'],
} satisfies Fields<ContactPoint>
const shell = {
  points: ['Float64Array', 'Solved positions.'],
  gaps: ['Float64Array', 'Signed support gaps.'],
  contacts: ['ContactPoint[]', 'Contact manifold.'],
  x: ['number', 'Sheet origin x.'],
  y: ['number', 'Sheet origin y.'],
  format: ['string', 'Format of the solved sheet.'],
} satisfies Fields<ShellState>
const pixels = {
  width: ['number', 'Image width.'],
  height: ['number', 'Image height.'],
  data: ['ImageData["data"]', 'RGBA channels in row order.'],
} satisfies Fields<Pixels>
export const tables: Record<string, Rows> = {
  StickyNoteProps: props,
  Fastener: fastener,
  StickyNoteHandle: methods,
  Note: note,
  Block: block,
  Stroke: stroke,
  Photo: photo,
  Settings: Object.fromEntries(
    Object.entries(settings).map(([key, description]) => [key, ['number', description]]),
  ),
  Utilities: utilities,
  Support: support,
  ShellState: shell,
  ContactPoint: point,
  Visibility: visibility,
  Pixels: pixels,
}
export const initial: Record<string, Record<string, unknown>> = {
  Note: createNote(),
  Block: createText(''),
  Settings: defaults,
}
