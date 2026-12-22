import { useEffect, useState, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Moon,
  Sun,
  CodeXml,
  Wind,
  Plus,
  Minus,
  Maximize,
  Undo2,
  Redo2,
  MousePointer2,
  MousePointerClick,
  Type,
  Pencil,
  ListChecks,
  Image as Picture,
  Hand,
  Ellipsis,
  Trash2,
  RotateCcw,
  Copy,
  X,
  Check,
  SlidersHorizontal,
  Eraser,
  FlipHorizontal2,
  Download,
  ArrowDownToLine,
} from 'lucide-react'
import '@fontsource-variable/dm-sans/index.css'
import { StickyNote, formats, createNote, colors, stack } from '../src'
import type { StickyNoteHandle, Tool, Note, Typeface, Format } from '../src'
import { IconButton, Inspector, Toggle, types, Thumb } from './Inspector'
import { makeItem, samples } from './samples'
import type { Item } from './samples'
import '../src/style.css'
import './ui.css'

const key = 'stickies-playground-v1'
function init(): Item[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (saved?.length) return saved
  } catch {}
  return samples()
}
function Logo() {
  return (
    <svg
      width="35"
      height="36"
      viewBox="0 0 39 39"
      fill="none"
      stroke="#222"
      strokeWidth="2.4"
      strokeLinejoin="round"
    >
      <path fill="#fff6cc" d="M4 9L29 3L35 29L10 35Z" />
      <path fill="#ffe360" d="M9 4L36 8L33 27L23 34L5 31Z" />
      <path fill="#fff7c9" d="M23 34L24 25L33 27Z" />
    </svg>
  )
}
type Modal = 'Library' | 'Docs' | 'Get code' | 'Reset board' | 'Clear board'
const inkColors = ['#222222', '#ca3447', '#2758bd', '#187256', '#ffffff']
const toolbar = [
  ['select', 'Select (V)', MousePointer2],
  ['place', 'Pick & place (P)', MousePointerClick],
  ['hand', 'Pan (H)', Hand],
  ['text', 'Text (T)', Type],
  ['draw', 'Draw (D)', Pencil],
  ['list', 'Checklist (L)', ListChecks],
] as const
type Mode = Tool | 'hand' | 'place'
function App() {
  const [items, setItems] = useState(init),
    [id, setId] = useState(items[0].id)
  const itemsRef = useRef(items)
  const supports = useMemo(() => stack(items), [items])
  const n = items.find((i) => i.id === id) ?? items[0]
  const noteRefs = useRef(new Map<string, StickyNoteHandle>())
  const [tool, setTool] = useState<Mode>('select'),
    [ink, setInk] = useState(inkColors[0]),
    [pen, setPen] = useState(3)
  const [font, setFont] = useState<Typeface>('Hand'),
    [fontSize, setSize] = useState(28)
  const [dark, setDark] = useState(() => localStorage.getItem('stickies-theme') === 'dark'),
    [menu, setMenu] = useState(false),
    [mobile, setMobile] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null),
    [copied, setCopied] = useState(false)
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState([0, 0]),
    [fit, setFit] = useState(1)
  const [notice, setNotice] = useState(''),
    noticeTimer = useRef(0)
  const [progress, setProgress] = useState<Record<string, number>>({})
  const board = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null)
  const past = useRef<Item[][]>([]),
    future = useRef<Item[][]>([])
  const [revision, refresh] = useState(0)
  const panStart = useRef<number[] | null>(null)
  const scale = zoom * fit
  function toast(text: string) {
    setNotice(text)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 3000)
  }
  function update(next: Item[]) {
    itemsRef.current = next
    setItems(next)
  }
  const saved = useRef(items)
  function saveBoard() {
    try {
      localStorage.setItem(key, JSON.stringify(itemsRef.current))
    } catch {
      toast('Storage full. Export the board to keep your edits.')
    }
  }
  function commit() {
    const current = itemsRef.current
    if (saved.current === current) return
    past.current = [...past.current.slice(-39), saved.current]
    future.current = []
    saved.current = current
    saveBoard()
    refresh((x) => x + 1)
  }
  function history(undo: boolean) {
    const [from, to] = undo ? [past.current, future.current] : [future.current, past.current]
    const next = from.pop()
    if (!next) return
    to.push(itemsRef.current)
    saved.current = next
    update(next)
    refresh((x) => x + 1)
    if (!next.find((i) => i.id === id)) setId(next[0].id)
  }
  useEffect(() => {
    const timer = setTimeout(saveBoard, 300)
    window.addEventListener('pagehide', saveBoard)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', saveBoard)
    }
  }, [items])
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect: r }]) =>
      setFit(Math.max(0.24, Math.min((r.width - 20) / 710, (r.height - 155) / 630, 1.5))),
    )
    observer.observe(board.current!)
    return () => observer.disconnect()
  }, [])
  function patch(diff: Partial<Note>, which = n.id, save = true) {
    update(itemsRef.current.map((item) => (item.id === which ? { ...item, ...diff, id: item.id } : item)))
    if (save) commit()
  }
  function resetStyle() {
    const {
      format,
      color,
      angle,
      scale,
      curl,
      attachment,
      material,
      pattern,
      shadow,
      depth,
      coverage,
      tack,
      physics,
      wind,
      surface,
      cycles,
      lifetime,
      imprint,
    } = samples().find((i) => i.id === n.id) ?? createNote()
    patch({
      format,
      color,
      angle,
      scale,
      curl,
      attachment,
      material,
      pattern,
      shadow,
      depth,
      coverage,
      tack,
      physics,
      wind,
      surface,
      cycles,
      lifetime,
      imprint,
      back: false,
      contact: 1,
      peelFrom: undefined,
      fallen: false,
    })
  }
  function center() {
    setPan([0, 0])
    setZoom(1)
  }
  function activate(which: string) {
    setId(which)
    setMenu(false)
    const current = itemsRef.current
    if (current.at(-1)?.id !== which)
      update([...current.filter((i) => i.id !== which), current.find((i) => i.id === which)!])
  }
  function add(format: Format = 'Square', duplicate = false) {
    const i = items.length
    const item = duplicate
      ? { ...n, id: crypto.randomUUID(), x: n.x + 30, y: n.y + 30, fallen: false }
      : makeItem(format, i)
    if (!duplicate) {
      item.x -= pan[0] / scale
      item.y -= pan[1] / scale
    }
    if (!duplicate && format === 'Square') item.color = colors[0][1]
    setId(item.id)
    update([...itemsRef.current, item])
    commit()
    setModal(null)
    setMenu(false)
    setTool('select')
    setMobile(false)
    if (!duplicate) requestAnimationFrame(() => noteRefs.current.get(item.id)?.addText())
  }
  function remove() {
    const next = items.filter((i) => i.id !== n.id)
    if (!next.length) next.push(makeItem('Square', 0))
    update(next)
    setId(next.at(-1)!.id)
    commit()
    setMenu(false)
  }
  function setMode(mode: Mode) {
    setTool(mode)
    setMenu(false)
    if (n.back && mode !== 'select' && mode !== 'hand') patch({ back: false })
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.isComposing) return
      if (e.key === 'Escape') {
        setModal(null)
        setMenu(false)
        setMobile(false)
        setTool('select')
        return
      }
      if ((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]') || modal) return
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault()
          history(!e.shiftKey)
        }
        if (e.key === 'd') {
          e.preventDefault()
          add(n.format, true)
        }
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') remove()
      if (e.key === 'n') add()
      const choice = toolbar.find(([, label]) => label.endsWith('(' + e.key.toUpperCase() + ')'))
      if (choice) setMode(choice[0])
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  async function attach(file?: File) {
    if (!file) return
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const c = document.createElement('canvas')
      const k = Math.min(1, 900 / Math.max(img.width, img.height))
      c.width = img.width * k
      c.height = img.height * k
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      const [w, h] = n.canvas ?? formats[n.format],
        s = Math.min((w * 0.76) / img.width, (h * 0.7) / img.height)
      const width = img.width * s,
        height = img.height * s
      patch({
        images: [
          ...n.images,
          {
            src: c.toDataURL('image/webp', 0.88),
            x: (w - width) / 2,
            y: (h - height) / 2,
            width,
            height,
          },
        ],
        canvas: [w, h],
        back: false,
      })
      setTool('text')
      toast('Drag the image with the text tool to move it.')
    } catch {
      toast('Choose a readable image file.')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' }))
    a.download = 'stickies.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const windy = items.some((i) => i.wind && i.physics)
  function gust() {
    update(items.map((i) => ({ ...i, wind: windy ? 0 : 62, physics: true })))
    commit()
  }
  const { id: _id, ...props } = n
  const code =
    modal !== 'Get code'
      ? ''
      : `import { StickyNote } from 'stickies-ui'
import 'stickies-ui/style.css'

export function MyNote() {
  return (
    <div style={{ position: 'relative', minHeight: 360 }}>
      <StickyNote defaultValue={${JSON.stringify({ ...props, x: 32, y: 32, fallen: false }, null, 2).replaceAll('\n', '\n      ')}} />
    </div>
  )
}`
  const fallen = items.filter((i) => i.fallen)
  const selected = noteRefs.current.get(n.id)
  const bonded = n.contact ?? 1
  return (
    <div className={'app' + (dark ? ' dark' : '') + (mobile ? ' open' : '')} data-revision={revision}>
      <header>
        <button
          className="brand"
          onClick={() => {
            center()
            setModal(null)
          }}
        >
          <Logo />
          Stickies
        </button>
        <span className="version">v1.0</span>
        <nav>
          {['Playground', 'Library', 'Docs'].map((t) => (
            <button
              key={t}
              aria-current={t === (modal ?? 'Playground') ? 'page' : undefined}
              onClick={() => setModal(t === 'Playground' ? null : (t as Modal))}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="right">
          <IconButton
            label={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => {
              setDark(!dark)
              localStorage.setItem('stickies-theme', dark ? 'light' : 'dark')
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </IconButton>
          <i />
          <button
            className="primary"
            onClick={() => {
              setCopied(false)
              setModal('Get code')
            }}
          >
            <CodeXml />
            Get code
          </button>
        </div>
      </header>
      <main>
        <div
          ref={board}
          data-paper-viewport=""
          className={'board ' + (tool === 'hand' ? 'panning' : '')}
          onPointerDown={(e) => {
            setMenu(false)
            if ((e.target as HTMLElement).closest('button,input,select,.panel,.sk-note,.palette,.toolbar'))
              return
            panStart.current = [e.clientX - pan[0], e.clientY - pan[1]]
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (panStart.current) setPan([e.clientX - panStart.current[0], e.clientY - panStart.current[1]])
          }}
          onPointerUp={() => (panStart.current = null)}
          onPointerCancel={() => (panStart.current = null)}
          style={{ backgroundPosition: pan[0] + 'px ' + pan[1] + 'px' }}
        >
          <div
            className="world"
            style={{ transform: 'translate(' + pan[0] + 'px,' + pan[1] + 'px) scale(' + scale + ')' }}
          >
            {items.map((item, index) => (
              <StickyNote
                key={item.id}
                ref={(el) => {
                  if (el) noteRefs.current.set(item.id, el)
                  else noteRefs.current.delete(item.id)
                }}
                value={item}
                support={supports[index]}
                tool={tool === 'hand' || tool === 'place' ? 'select' : tool}
                pickup={tool === 'place' ? 'click' : 'drag'}
                zoom={scale}
                ink={ink}
                penSize={pen}
                font={font}
                fontSize={fontSize}
                onChange={(v) => patch(v, item.id, false)}
                onCommit={commit}
                onActivate={() => activate(item.id)}
                onToolDone={() => setTool('select')}
                onFall={() => {
                  commit()
                  setId(item.id)
                }}
                onLife={(remaining) => setProgress((p) => ({ ...p, [item.id]: remaining }))}
              />
            ))}
          </div>
          <div className="top-left panel">
            <IconButton label="Undo" disabled={!past.current.length} onClick={() => history(true)}>
              <Undo2 />
            </IconButton>
            <IconButton label="Redo" disabled={!future.current.length} onClick={() => history(false)}>
              <Redo2 />
            </IconButton>
            <i />
            <IconButton label="Board menu" active={menu} onClick={() => setMenu(!menu)}>
              <Ellipsis />
            </IconButton>
            {menu && (
              <div className="popup">
                <button
                  onClick={() => {
                    patch({ back: !n.back })
                    setMenu(false)
                  }}
                >
                  <FlipHorizontal2 />
                  Flip note
                </button>
                <button onClick={() => add(n.format, true)}>
                  <Copy />
                  Duplicate note
                </button>
                <button onClick={remove}>
                  <Trash2 />
                  Delete note
                </button>
                <button
                  onClick={() => {
                    selected?.peel()
                    setMenu(false)
                  }}
                >
                  <ArrowDownToLine />
                  Peel & drop
                </button>
                <hr />
                <button
                  onClick={() => {
                    setMenu(false)
                    download()
                  }}
                >
                  <Download />
                  Export JSON
                </button>
                {(['Reset board', 'Clear board'] as Modal[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setMenu(false)
                      setModal(t)
                    }}
                  >
                    <RotateCcw />
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="top-right panel">
            <Wind />
            <button onClick={gust}>Wind</button>
            <Toggle label="Wind simulation" checked={windy} change={gust} />
          </div>
          <div className="mobile customize panel">
            <IconButton label="Customize" onClick={() => setMobile(true)}>
              <SlidersHorizontal />
            </IconButton>
          </div>
          {(tool === 'place' || tool === 'select') && (
            <div className={'placement-hint panel' + (tool === 'place' ? ' shown' : '')} aria-live="polite">
              <span className="pick">{tool === 'place' ? 'Click to pick up · Click to place' : ''}</span>
              <span className="place">
                {tool === 'place' ? 'Click' : 'Release'} to place · Q/E to rotate · Esc to cancel
              </span>
              <span className="twist">
                {tool === 'place' ? 'Tap to pick up · Tap to place' : 'Twist with a second finger'}
              </span>
            </div>
          )}
          {tool === 'select' && !n.back && !n.fallen && fallen.length === 0 && (
            <div className={'bond-hint panel' + (bonded < 1 ? ' shown' : '')} aria-hidden="true">
              {bonded === 1 ? (
                'Pull an edge to peel'
              ) : (
                <>
                  <span className="bond-track">
                    <i style={{ width: bonded * 100 + '%' }} />
                  </span>
                  <strong>
                    {bonded === 0 ? 'Loose' : Math.max(1, Math.min(99, Math.round(bonded * 100))) + '% stuck'}
                  </strong>
                  <button className="stick-here" onClick={() => selected?.press()}>
                    Stick here
                  </button>
                </>
              )}
            </div>
          )}
          {notice && <div className="toast">{notice}</div>}
          {fallen.length > 0 && (
            <button
              className="return primary"
              onClick={() => {
                for (const f of fallen) noteRefs.current.get(f.id)?.restick()
              }}
            >
              Re-stick {fallen.length} {fallen.length === 1 ? 'note' : 'notes'}
            </button>
          )}
          <div className="toolbar panel">
            {toolbar.map(([mode, title, Icon]) => (
              <IconButton key={mode} label={title} active={tool === mode} onClick={() => setMode(mode)}>
                <Icon fill={mode === 'select' ? 'currentColor' : 'none'} />
              </IconButton>
            ))}
            <IconButton label="Add image" onClick={() => input.current?.click()}>
              <Picture />
            </IconButton>
            <input
              ref={input}
              type="file"
              hidden
              accept="image/*"
              onChange={(e) => {
                attach(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <i />
            <button className="add" title="New note (N)" onClick={() => add()}>
              <Plus />
              <span>Add note</span>
            </button>
            {['draw', 'eraser', 'text', 'list'].includes(tool) && (
              <div className="palette panel">
                {inkColors.map((c) => (
                  <button
                    key={c}
                    className={ink === c ? 'picked' : ''}
                    style={{ background: c }}
                    aria-label={'Ink ' + c}
                    onClick={() => {
                      setInk(c)
                      if (tool === 'eraser') setTool('draw')
                    }}
                  />
                ))}
                {tool === 'draw' || tool === 'eraser' ? (
                  <>
                    <input
                      type="range"
                      aria-label="Stroke width"
                      min="1"
                      max="14"
                      value={pen}
                      onChange={(e) => setPen(+e.target.value)}
                    />
                    <IconButton
                      label="Erase stroke"
                      active={tool === 'eraser'}
                      onClick={() => setTool(tool === 'draw' ? 'eraser' : 'draw')}
                    >
                      <Eraser />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <select
                      aria-label="Font"
                      value={font}
                      onChange={(e) => setFont(e.target.value as Typeface)}
                    >
                      {['Hand', 'Print', 'Marker', 'Sans'].map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Font size"
                      value={fontSize}
                      onChange={(e) => setSize(+e.target.value)}
                    >
                      {[14, 18, 22, 28, 32, 38, 46, 56].map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="zoom panel">
            <IconButton label="Zoom out" onClick={() => setZoom(Math.max(0.3, zoom - 0.1))}>
              <Minus />
            </IconButton>
            <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <IconButton label="Zoom in" onClick={() => setZoom(Math.min(3, zoom + 0.1))}>
              <Plus />
            </IconButton>
            <i />
            <IconButton label="Recenter board" onClick={center}>
              <Maximize />
            </IconButton>
          </div>
        </div>
        {mobile && <div className="backdrop mobile" onClick={() => setMobile(false)} />}
        <Inspector
          n={n}
          patch={(v) => patch(v)}
          reset={resetStyle}
          copy={() => add(n.format, true)}
          remove={remove}
          life={progress[n.id] ?? 1}
          close={() => setMobile(false)}
          peel={() => {
            selected?.peel()
            setMobile(false)
          }}
          restick={() => selected?.restick()}
        />
      </main>
      {modal && (
        <div
          className="backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null)
          }}
        >
          <div className="dialog" role="dialog" aria-modal="true" aria-label={modal}>
            <div className="dialog-heading">
              <h2>{modal}</h2>
              <IconButton label="Close dialog" onClick={() => setModal(null)}>
                <X />
              </IconButton>
            </div>
            {modal === 'Get code' ? (
              <>
                <p>
                  Use the local <code>stickies-ui</code> package in a React app. This example includes your
                  selected note, artwork and physics settings.
                </p>
                <pre>{code}</pre>
                <button
                  className="primary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(code)
                      setCopied(true)
                    } catch {
                      const r = document.createRange()
                      r.selectNodeContents(document.querySelector('pre')!)
                      getSelection()?.removeAllRanges()
                      getSelection()?.addRange(r)
                    }
                  }}
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? 'Copied' : 'Copy JSX'}
                </button>
              </>
            ) : modal === 'Library' ? (
              <>
                <p>Choose a format to add a fresh note to your board.</p>
                <div className="types gallery">
                  {types.map((f, i) => (
                    <button key={f} onClick={() => add(f)}>
                      <Thumb format={f} index={i} />
                      {f}
                    </button>
                  ))}
                </div>
                <h3>Materials</h3>
                <div className="types gallery">
                  {['Paper', 'Recycled', 'Kraft', 'Vellum', 'Transparent', 'Glossy'].map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        patch({ material: m as Note['material'] })
                        setModal(null)
                      }}
                    >
                      <i className={'sample ' + m} />
                      {m}
                    </button>
                  ))}
                </div>
                <p>Choose a material to apply it to the selected note.</p>
              </>
            ) : modal === 'Docs' ? (
              <>
                <h3>Working on the board</h3>
                <p>
                  Click a note to customize it. Drag the center to move it. Pull any edge or corner to peel,
                  even with the resting curl off. Stop partway to leave some glue attached or keep pulling to
                  free the note. Carry it to a new position and release to stick it. Hold a partial fold down
                  or rub across its top strip. Space also presses down a focused note. Double-click to write
                  or edit.
                </p>
                <p>
                  Choose Pick &amp; place (P) to click a note and then its destination. While holding it, use
                  the wheel, Q/E or a second finger to rotate. Escape cancels placement. Hold Alt to grab an
                  edge without peeling. Use T for text, D to draw, L for a checklist, V to select, H to pan
                  and N for a new note. Use Enter for another task and Escape to finish. The image button adds
                  a picture to the active note. Move pictures with the text tool.
                </p>
                <h3>Paper and physics</h3>
                <p>
                  Open Physics to inspect the adhesive, adjust grip and switch on aging. Each move wears the
                  simulated glue. Fasteners resist a deliberate pull and prevent timed falls. Peel & drop
                  releases even a pinned note. Re-stick returns fallen notes.
                </p>
                <p>
                  Open the <a href="?lab">Paper lab</a> to tune stock, lighting and bending, inspect the mesh
                  or fit a reference photo.
                </p>
                <h3>React API</h3>
                <p>
                  Build the package with <code>npm run library</code> and install the folder locally. Import
                  the stylesheet once. Use <code>defaultValue</code> for a standalone note or{' '}
                  <code>value</code> with <code>onChange</code> to own its state. Get code exports a complete
                  example.
                </p>
                <p>Changes stay in this browser. Export JSON from the board menu for a snapshot.</p>
              </>
            ) : (
              <>
                <p>
                  {modal === 'Reset board'
                    ? 'Restore the original five notes?'
                    : 'Replace the board with one blank note?'}
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    const next = modal === 'Reset board' ? samples() : [makeItem('Square', 0)]
                    update(next)
                    setId(next[0].id)
                    commit()
                    setModal(null)
                    center()
                    setTool('select')
                  }}
                >
                  {modal}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
const root = createRoot(document.getElementById('root')!)
if (new URLSearchParams(location.search).has('lab'))
  import('./Lab').then(({ default: Lab }) => root.render(<Lab />))
else root.render(<App />)
