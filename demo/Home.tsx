import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Copy, Check, ArrowUpRight } from 'lucide-react'
import { StickyNote, stack, createText } from '../src'
import { samples } from './samples'
import './home.css'

const grid: Record<string, number[]> = {
  hero: [46, 32],
  todo: [359, 30],
  hills: [27, 370],
  flower: [361, 345],
  drag: [107, 588],
}
function examples() {
  return samples().map((note) => ({ ...note, x: grid[note.id][0], y: grid[note.id][1] }))
}

function Collection() {
  const stage = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [notes, setNotes] = useState(examples)
  const [changed, setChanged] = useState(false)
  const [generation, setGeneration] = useState(0)
  useLayoutEffect(() => {
    const node = stage.current!
    const observer = new ResizeObserver(() => setWidth(node.clientWidth))
    observer.observe(node)
    setWidth(node.clientWidth)
    return () => observer.disconnect()
  }, [])
  const zoom = width / 670
  const support = useMemo(() => stack(notes), [notes])
  function activate(id: string) {
    setNotes((prev) => {
      const picked = prev.find((item) => item.id === id)!
      return [...prev.filter((item) => item !== picked), picked]
    })
  }
  function reset() {
    setNotes(examples())
    setGeneration((g) => g + 1)
    setChanged(false)
  }
  return (
    <div className="examples" ref={stage} aria-label="Interactive notes">
      <div className="papers" style={{ transform: `scale(${zoom})` }}>
        {width > 0 &&
          notes.map((item, index) => (
            <StickyNote
              key={generation + item.id}
              value={item}
              zoom={zoom}
              support={support[index]}
              onActivate={() => activate(item.id)}
              onChange={(next) => {
                setChanged(true)
                setNotes((prev) => prev.map((n) => (n.id === item.id ? { ...next, id: item.id } : n)))
              }}
            />
          ))}
      </div>
      {changed && (
        <button type="button" className="reset" onClick={reset}>
          Reset notes
        </button>
      )}
    </div>
  )
}

const github = 'https://github.com/21H2/stickies-ui'
const npm = 'https://www.npmjs.com/package/stickies-ui'
const command = 'npm install stickies-ui'
const snippet = `import { StickyNote, createText } from 'stickies-ui'
import 'stickies-ui/style.css'

export function Reminder() {
  return (
    <div style={{ position: 'relative', minHeight: 320 }}>
      <StickyNote defaultValue={{
        x: 16, y: 16, angle: -4,
        blocks: [createText('Water the plants')]
      }} />
    </div>
  )
}`

function CopyText({ example = false }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const text = example ? snippet : command
  const field = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (state === 'manual') field.current?.select()
    if (state === 'copied') {
      const timer = window.setTimeout(() => setState('idle'), 2000)
      return () => window.clearTimeout(timer)
    }
  }, [state])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('manual')
    }
  }
  return (
    <div className="copy">
      <button
        type="button"
        aria-label={example ? 'Copy React example' : 'Copy install command'}
        onClick={copy}
      >
        {example ? 'Copy React example' : <code>{command}</code>}
        {state === 'copied' ? <Check size={16} /> : <Copy size={15} />}
      </button>
      <span role="status">{state === 'copied' ? 'Copied' : ''}</span>
      {state === 'manual' && (
        <textarea aria-label="Select and copy" rows={example ? 12 : 1} ref={field} readOnly value={text} />
      )}
    </div>
  )
}

function FeatureNote({ kind }: { kind: 'peel' | 'write' }) {
  const [key, reset] = useState(0)
  const [changed, change] = useState(false)
  const peel = kind === 'peel'
  return (
    <div className="specimen">
      <StickyNote
        key={key}
        onChange={() => change(true)}
        defaultValue={
          peel
            ? {
                angle: -6,
                color: '#ffd3b2',
                curl: 44,
                seed: 75,
                blocks: [createText('Peel here', { size: 52, y: 66, align: 'center' })],
                strokes: [
                  {
                    d: 'M108 146 Q107 208 213 214 M191 193 Q197 204 216 214 L190 228',
                    width: 3.8,
                    color: '#332a22',
                  },
                ],
              }
            : {
                angle: 5,
                color: '#d7c9ff',
                attachment: 'Tape',
                curl: 14,
                seed: 15,
                blocks: [
                  createText('Sunday', { x: 32, y: 26, size: 47 }),
                  ...['Buy flowers', 'Call Mum', 'Bake bread'].map((text, i) =>
                    createText(text, { x: 72, y: 98 + i * 45, size: 33, width: 194, checked: i === 0 }),
                  ),
                ],
              }
        }
      />
      {changed && (
        <button
          type="button"
          className="reset"
          onClick={() => {
            reset(key + 1)
            change(false)
          }}
        >
          Reset note
        </button>
      )}
    </div>
  )
}

export default function Home() {
  return (
    <main className="home" id="top">
      <nav aria-label="Main">
        <a href={npm}>
          stickies-ui <span>v1.0.0</span>
          <ArrowUpRight />
        </a>
        <a href="#features">Features</a>
        <a href="?playground">Playground</a>
        <a href="?lab">Paper lab</a>
        <a href="#usage">Get started</a>
      </nav>
      <section className="hero">
        <div className="intro">
          <h1>Stickies</h1>
          <p>Sticky notes for React. Drag, peel, and edit them right on the page.</p>
          <CopyText />
          <a href={github}>
            View on GitHub <ArrowUpRight />
          </a>
        </div>
        <Collection />
      </section>
      <section className="feature" id="features">
        <FeatureNote kind="peel" />
        <div>
          <h2>Peel and place</h2>
          <p>
            Peel from any edge. Let go halfway and the paper holds its curl. Grab it again to keep peeling, or
            press it flat.
          </p>
          <a href="?lab">
            Explore the paper lab <ArrowUpRight />
          </a>
        </div>
      </section>
      <section className="feature">
        <div>
          <h2>Text and checklists</h2>
          <p>
            Double-click a word to change it, or tick off a task. In the playground you can draw, add images,
            and choose from six paper formats.
          </p>
          <a href="?playground">
            Open the playground <ArrowUpRight />
          </a>
        </div>
        <FeatureNote kind="write" />
      </section>
      <section className="feature install" id="usage">
        <div>
          <h2>Use with React</h2>
          <p>
            Install the package, import the stylesheet once, and place a note inside a positioned parent. Use
            React 18 or later.
          </p>
          <a href={github + '#use-the-package'}>
            Read the docs <ArrowUpRight />
          </a>
        </div>
        <div>
          <pre>
            <code>{snippet}</code>
          </pre>
          <CopyText example />
        </div>
      </section>
      <footer>
        <a href={npm}>
          npm <ArrowUpRight />
        </a>
        <a href={github}>
          GitHub <ArrowUpRight />
        </a>
        <a href={github + '/issues'}>
          Issues <ArrowUpRight />
        </a>
        <a href="#top">Back to top ↑</a>
      </footer>
    </main>
  )
}
