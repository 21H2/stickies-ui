import { Hand, MousePointerClick, Wind, LayoutGrid, Check } from 'lucide-react'
import { Fragment, useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { StickyNote, createNote, createText, colors, stock, formats } from '../src'
import type { Note } from '../src'
import { counters } from '../src/renderer'
import { defaults } from '../src/settings'
import type { Settings } from '../src/settings'
import { samples } from './samples'
import { WorkspaceHeader } from './WorkspaceHeader'
import './lab.css'
import { Calibration } from './Calibration'
const controls: [keyof Settings, string, number, number, number][] = [
  ['radius', 'Curl radius', 0.55, 2, 0.05],
  ['lift', 'Corner lift', 0, 1.7, 0.05],
  ['bending', 'Bending compliance', 0.25, 2, 0.05],
  ['stretch', 'Stretch compliance', 0, 0.008, 0.0005],
  ['damping', 'Damping', 0.6, 2, 0.05],
  ['fiberAngle', 'Fiber angle', -90, 90, 1],
  ['anisotropy', 'Stiffness ratio', 0.5, 4, 0.05],
  ['humidity', 'Humidity', 0, 1, 0.01],
  ['memory', 'Delayed recovery', 0, 0.6, 0.01],
  ['yieldAngle', 'Yield angle (rad)', 0.5, 3, 0.05],
  ['exposure', 'Exposure', 0.4, 1.8, 0.01],
  ['absorption', 'Absorption', 0.2, 2.4, 0.01],
  ['scattering', 'Scattering', 0.2, 2.4, 0.01],
  ['roughness', 'Roughness', 0.12, 1, 0.02],
  ['grainScale', 'Grain scale', 0.4, 3, 0.1],
  ['grain', 'Grain intensity', 0, 0.04, 0.001],
  ['light', 'Light azimuth', -180, 180, 1],
  ['lightSize', 'Light size', 0.1, 1.4, 0.02],
  ['ambient', 'Ambient light', 0.25, 0.85, 0.01],
  ['softness', 'Shadow softness', 0.2, 2, 0.05],
  ['thickness', 'Thickness', 0.1, 1, 0.05],
  ['subdivisions', 'Subdivisions (0 auto)', 0, 72, 4],
]
const modes = [
  'Beauty',
  'Wireframe',
  'Surface normals',
  'UV',
  'Height',
  'Adhesion',
  'Stretch error',
  'Bending error',
  'Shadows',
  'Collision boundaries',
  'Frame timing',
  'Ambient visibility',
  'Transmission',
]
function Sample({
  n,
  coverage,
  seed,
  wind,
  t,
  zoom,
  change,
  material,
  curl,
  pickup,
  layer,
  activate,
}: {
  material: Note['material']
  curl: number
  pickup: 'drag' | 'click'
  layer: number
  activate: () => void
  n: Note
  coverage: number
  seed: number
  wind: number
  t: Settings
  zoom: number
  change: (n: Note) => void
}) {
  const value = useMemo(
    () => ({ ...n, material, curl, coverage, seed, wind, paper: t }),
    [n, material, curl, coverage, seed, wind, t],
  )
  return (
    <StickyNote
      zoom={zoom}
      pickup={pickup}
      onActivate={activate}
      style={{ zIndex: layer }}
      value={value}
      onChange={change}
    />
  )
}
export default function Lab() {
  useEffect(() => {
    Object.assign(window, { paperCounters: counters })
  }, [])
  const params = new URLSearchParams(location.search)
  const count = Math.min(100, Math.max(1, Number(params.get('count')) || 1))
  const cols = Math.ceil(Math.sqrt(count))
  const [t, set] = useState(defaults)
  const [seed, setSeed] = useState(12)
  const [curl, setCurl] = useState(31)
  const [material, setMaterial] = useState<Note['material']>('Paper')
  const [coverage, cover] = useState(20)
  const [wind, blow] = useState(0)
  const [format, setFormat] = useState<Note['format']>('Square')
  const [pickup, mode] = useState<'drag' | 'click'>('drag')
  const [order, sort] = useState(() => Array.from({ length: count }, (_, i) => i))
  const [active, select] = useState(0)
  function activate(i: number) {
    select(i)
    sort((list) => (list.at(-1) === i ? list : [...list.filter((j) => j !== i), i]))
  }
  const [notes, setNotes] = useState(() =>
    Array.from({ length: count }, (_, i) =>
      createNote({
        x: (i % cols) * 304,
        y: Math.floor(i / cols) * 304,
        color: colors[i % 6][1],
        curl: 16,
        angle: Math.sin(i * 34.92) * 2,
        blocks: [
          createText('Field notes', { size: 36, x: 25, y: 64 }),
          createText('Soft light, slow mornings.', { size: 23, x: 25, y: 124 }),
        ],
        strokes: samples()[0].strokes.slice(0, 2),
      }),
    ),
  )
  const [width, height] = formats[format]
  const strideX = width + 24,
    strideY = height + 24
  const bed = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const node = bed.current!
    const measure = () => setArea({ width: node.clientWidth, height: node.clientHeight })
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    measure()
    return () => observer.disconnect()
  }, [])
  const [manualZoom, scale] = useState<number | null>(null)
  const zoom =
    manualZoom ??
    Math.max(
      0.15,
      Math.min(
        count === 1 ? 1.55 : 1,
        (area.width - 24) / (cols * strideX),
        (area.height - (area.width <= 620 ? 94 : 138)) / (Math.ceil(count / cols) * strideY),
      ),
    )
  function arrange(f: Note['format']) {
    const [w, h] = formats[f]
    setFormat(f)
    scale(null)
    sort(Array.from({ length: count }, (_, i) => i))
    setNotes((old) =>
      old.map((n, i) => ({
        ...n,
        format: f,
        canvas: n.canvas ?? [280, 280],
        x: (i % cols) * (w + 24),
        y: Math.floor(i / cols) * (h + 24),
        angle: Math.sin(i * 34.92) * 2,
        contact: 1,
        peelFrom: undefined,
      })),
    )
  }
  const scene = useRef<HTMLDivElement>(null)
  const [backend, backendName] = useState('')
  useEffect(() => {
    const canvas = scene.current?.querySelector('canvas')
    if (!canvas) return
    const update = () => backendName(canvas.dataset.ao ?? '')
    const observer = new MutationObserver(update)
    observer.observe(canvas, { attributes: true, attributeFilter: ['data-ao'] })
    return () => observer.disconnect()
  }, [])
  const [timing, report] = useState('')
  useEffect(() => {
    if (t.debug !== 10) return
    let last = performance.now(),
      id = 0,
      times: number[] = []
    function tick(now: number) {
      times.push(now - last)
      last = now
      if (times.length >= 30) {
        report((times.reduce((a, b) => a + b) / times.length).toFixed(1) + ' ms / frame')
        times = []
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [t.debug])
  const loose = (notes[active]?.contact ?? 1) < 1
  const preset = { format, material, curl, coverage, seed, paper: { ...t, debug: 0 } }
  const groups: Record<string, string> = {
    Zoom: 'Scene',
    'Curl radius': 'Mechanics',
    Exposure: 'Optics',
    'Light azimuth': 'Lighting',
    Thickness: 'Geometry',
  }
  return (
    <div className="lab">
      <WorkspaceHeader lab>
        <button onClick={() => location.reload()} aria-label="Restore defaults">
          Reset
        </button>
        <a
          className="primary"
          aria-label="Save paper settings"
          download="paper.json"
          href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(preset, null, 2))}
        >
          Save<span>settings</span>
        </a>
      </WorkspaceHeader>
      <div className="testbed" ref={bed} data-paper-viewport="" data-pickup={pickup}>
        <div className="lab-guide" aria-live="polite">
          <span className="ready">
            {pickup === 'click'
              ? 'Click a note, then click where it should go'
              : 'Drag to move · Pull an edge inward to peel'}
          </span>
          <span className="carrying">
            {pickup === 'click' ? 'Click to place' : 'Release to place'} · Wheel or Q/E to rotate · Esc to
            cancel
          </span>
          <span className="touch-guide">
            {pickup === 'click'
              ? 'Tap to pick up, then tap to place'
              : 'Drag to move · Twist with a second finger'}
          </span>
          <span className="peeling">Pull farther to lift off · Release to leave a fold</span>
        </div>
        <div
          className="specimen"
          ref={scene}
          style={{
            transform: 'scale(' + zoom + ')',
            width: cols * strideX - 24,
            height: Math.ceil(count / cols) * strideY - 24,
          }}
        >
          {notes.map((n, i) => (
            <Sample
              key={i}
              n={n}
              pickup={pickup}
              material={material}
              curl={curl}
              layer={order.indexOf(i) + 1}
              activate={() => activate(i)}
              zoom={zoom}
              coverage={coverage}
              seed={seed + i}
              wind={wind}
              t={t}
              change={(v) => setNotes((old) => old.map((o, j) => (i === j ? v : o)))}
            />
          ))}
        </div>
        <div data-paper-controls="" className="lab-tools" role="toolbar" aria-label="Paper interaction">
          <button aria-pressed={pickup === 'drag'} onClick={() => mode('drag')}>
            <Hand /> Drag
          </button>
          <button aria-pressed={pickup === 'click'} onClick={() => mode('click')}>
            <MousePointerClick /> Pick &amp; place
          </button>
          <button
            title="Toggle wind"
            aria-pressed={wind > 0}
            onClick={() => {
              blow(wind ? 0 : 62)
              if (t.debug === 11) set({ ...t, debug: 0 })
            }}
          >
            <Wind /> Breeze
          </button>
          <button title="Restore layout" aria-label="Restore layout" onClick={() => arrange(format)}>
            <LayoutGrid />
          </button>
          {loose && (
            <button
              className="stick"
              onClick={() =>
                setNotes((old) =>
                  old.map((n, i) =>
                    i === active ? { ...n, contact: 1, peelFrom: undefined, cycles: n.cycles + 1 } : n,
                  ),
                )
              }
            >
              <Check /> Stick
            </button>
          )}
        </div>
        {t.debug === 10 && <output>{timing}</output>}
      </div>
      <div className="cal">
        <h2>Paper settings</h2>
        <nav aria-label="Sheet count" className="sheet-count">
          {[1, 10, 50, 100].map((i) => (
            <a key={i} aria-current={i === count ? 'page' : undefined} href={'/lab?count=' + i}>
              {i} {i === 1 ? 'sheet' : 'sheets'}
            </a>
          ))}
        </nav>
        <h3>Shape</h3>
        <div className="stock" role="group" aria-label="Shape">
          {(['Square', 'Wide', 'Flag', 'Bookmark', 'Mini', 'Divider'] as const).map((f) => (
            <button key={f} aria-pressed={format === f} onClick={() => arrange(f)}>
              {f}
            </button>
          ))}
        </div>
        <h3>Material</h3>
        <div className="stock" role="group" aria-label="Material">
          {(Object.keys(stock) as Note['material'][]).map((m) => (
            <button key={m} aria-pressed={material === m} onClick={() => setMaterial(m)}>
              {m}
            </button>
          ))}
        </div>
        <label className="view-mode">
          View
          <select
            aria-label="View"
            value={t.debug}
            onChange={(e) => {
              const debug = +e.target.value
              if (debug === 11) blow(0)
              set({ ...t, debug, occlusion: debug === 11 ? 1 : t.occlusion })
            }}
          >
            {modes.map((m, i) =>
              i === 11 && count > 1 ? null : (
                <option value={i} key={m}>
                  {m}
                </option>
              ),
            )}
          </select>
        </label>
        {count === 1 && (
          <>
            <label className="bake">
              <input
                type="checkbox"
                checked={!!t.occlusion}
                onChange={(e) => {
                  if (e.target.checked) blow(0)
                  set({ ...t, occlusion: +e.target.checked, debug: t.debug === 11 ? 0 : t.debug })
                }}
              />{' '}
              Ray-traced AO {t.occlusion ? backend || ' · waiting for rest' : ''}
            </label>
            {format === 'Square' && (
              <Calibration
                note={{ ...notes[0], material, curl, coverage, seed, paper: t }}
                node={() => scene.current!.querySelector('.sk-note')!}
                apply={(v) => {
                  blow(0)
                  set(v)
                }}
              />
            )}
          </>
        )}
        {(
          [
            ['Zoom', zoom, 0.15, 3, 0.05, scale],
            ['Wind', wind, 0, 100, 1, blow],
            ['Corner curl %', curl, 0, 85, 1, setCurl],
            ['Glue strip %', coverage, 0, 100, 1, cover],
            ['Seed', seed, 0, 150, 1, setSeed],
            ...controls.map(([key, label, min, max, step]) => [
              label,
              t[key],
              min,
              max,
              step,
              (v: number) => set({ ...t, [key]: v }),
            ]),
          ] as [string, number, number, number, number, (v: number) => void][]
        ).map(([label, value, min, max, step, change]) => (
          <Fragment key={label}>
            {groups[label] && <h3>{groups[label]}</h3>}
            <label>
              {label}
              <span className="readout">{+value.toFixed(4)}</span>
              <input
                type="range"
                aria-label={label}
                {...{ value, min, max, step }}
                onChange={(e) => change(+e.target.value)}
              />
            </label>
          </Fragment>
        ))}
      </div>
    </div>
  )
}
