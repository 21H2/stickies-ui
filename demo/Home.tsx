import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { StickyNote, stack, createText } from '../src'
import { samples } from './samples'
import type { Item } from './samples'
import { useHomeMotion } from './homeMotion'
import { FoldPose } from '../src/pose'
import { author, portfolio } from './docs/pages'
import './home.css'

const grid: Record<string, number[]> = {
  hero: [46, 32],
  todo: [359, 30],
  hills: [27, 370],
  flower: [361, 345],
  drag: [90, 609],
}
function examples() {
  return samples().map((note) => {
    const [x, y] = grid[note.id]
    return { ...note, x, y }
  })
}

function Collection() {
  const stage = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [initial] = useState(examples)
  const [notes, setNotes] = useState(initial)
  const [changed, setChanged] = useState(false)
  const [generation, setGeneration] = useState(0)
  useLayoutEffect(() => {
    const node = stage.current!
    const observer = new ResizeObserver(() => setWidth(node.clientWidth))
    observer.observe(node)
    setWidth(node.clientWidth)
    return () => observer.disconnect()
  }, [])
  const takeOver = useCallback((note: Item) => {
    setNotes((prev) => [...prev.filter((n) => n.id !== note.id), note])
    setChanged(true)
  }, [])
  const preview = useHomeMotion(
    stage,
    initial.find((note) => note.id === 'flower')!,
    takeOver,
  )
  const zoom = width / 670
  const support = useMemo(() => stack(notes), [notes])
  function activate(id: string) {
    setNotes((prev) => {
      const picked = prev.find((item) => item.id === id)!
      return [...prev.filter((item) => item !== picked), picked]
    })
  }
  function reset() {
    setNotes(initial)
    setGeneration((g) => g + 1)
    setChanged(false)
  }
  return (
    <div className="examples" ref={stage} aria-label="Interactive notes">
      <div className="papers" style={{ transform: `scale(${zoom})` }}>
        {width > 0 &&
          notes.map((item, index) => {
            const demo = preview?.note.id === item.id ? preview : null
            return (
              <FoldPose.Provider key={generation + item.id} value={demo?.fold ?? null}>
                <StickyNote
                  value={demo?.note ?? item}
                  className={demo ? 'demonstration ' + (demo.grip ?? '') : ''}
                  zoom={zoom}
                  support={support[index]}
                  onActivate={() => activate(item.id)}
                  onChange={(next) => {
                    setChanged(true)
                    setNotes((prev) => prev.map((n) => (n.id === item.id ? { ...next, id: item.id } : n)))
                  }}
                />
              </FoldPose.Provider>
            )
          })}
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
                blocks: [createText('Peel a corner', { size: 44, y: 105, align: 'center' })],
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
        <a href={npm}>stickies-ui</a>
        <a href="#features">Features</a>
        <a href="/docs">Docs</a>
        <a href="/playground">Playground</a>
        <a href="/lab">Paper lab</a>
        <a href="#usage">Get started</a>
      </nav>
      <section className="hero">
        <div className="intro">
          <h1>Stickies</h1>
          <p>Interactive sticky notes for React. Drag a note, peel a corner, or double-click to write.</p>
          <CopyText />
          <a href={github}>View on GitHub</a>
        </div>
        <Collection />
      </section>
      <section className="feature" id="features">
        <FeatureNote kind="peel" />
        <div>
          <h2>Peel and place</h2>
          <p>
            Pull from any edge and let go halfway. The paper holds its curl until you pick it up again or
            press it flat.
          </p>
          <a href="/lab">Explore the paper lab</a>
        </div>
      </section>
      <section className="feature">
        <div>
          <h2>Text and checklists</h2>
          <p>
            Edit a list or check off a task here. Open the playground to draw, add images, or try a different
            paper size.
          </p>
          <a href="/playground">Open the playground</a>
        </div>
        <FeatureNote kind="write" />
      </section>
      <section className="feature install" id="usage">
        <div>
          <h2>Use with React</h2>
          <p>
            Install stickies-ui in a React 18 or later project. Import the stylesheet once and put each note
            inside a positioned parent.
          </p>
          <a href="/docs">Read the docs</a>
        </div>
        <div>
          <pre>
            <code>{snippet}</code>
          </pre>
          <CopyText example />
        </div>
      </section>
      <footer>
        <a href={npm}>npm</a>
        <a href={github}>GitHub</a>
        <a href={github + '/issues'}>Issues</a>
        <a href={portfolio}>By {author}</a>
      </footer>
    </main>
  )
}
