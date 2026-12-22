import { forwardRef, useContext, useLayoutEffect, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { createNote, createText, formats } from './model'
import type { Note, Tool, Typeface, Block } from './model'
import { schedule, unschedule, watch } from './scheduler'
import { carry } from './carry'
import { FoldPose } from './pose'
import { grasp, stepGrasp } from './grasp'
import type { Grasp } from './grasp'
import { surface } from './sheet'
import { spring, remember } from './mechanics'
import { settings } from './settings'
import { bakeVisibility } from './visibility'
import type { Visibility } from './visibility'
import { contact, edgeAt, restFold, materialPoint, guideFold } from './contact'
import type { Support } from './stack'
import { fonts } from './content'
import type { Direction, Fold } from './contact'
import { advance, clamp, lifetime, motion, pullEdge, pressContact } from './physics'
import { Fastener, grain, shape } from './Paper'

export type StickyNoteHandle = {
  peel: () => void
  restick: () => void
  press: () => void
  edit: (index?: number) => void
  addText: (list?: boolean) => void
}
export type StickyNoteProps = {
  value?: Note
  defaultValue?: Partial<Note>
  onChange?: (next: Note) => void
  onActivate?: () => void
  onCommit?: () => void
  onFall?: () => void
  onLife?: (remaining: number) => void
  onToolDone?: () => void
  tool?: Tool
  ink?: string
  penSize?: number
  font?: Typeface
  fontSize?: number
  zoom?: number
  support?: Support
  pickup?: 'drag' | 'click'
  readOnly?: boolean
  className?: string
  style?: CSSProperties
}
import { renderPaper, releasePaper, invalidateInk } from './renderer'
type Gesture = {
  mode: 'drag' | 'draw' | 'peel' | 'image' | 'press' | 'carry'
  from?: Direction
  original?: Note
  pressure?: number
  started?: number
  top?: boolean
  lastX?: number
  memory?: { plastic: number; creep: number }
  startFold?: Fold | null
  material?: number[]
  startSurface?: (x: number, y: number) => number[]
  lastClientX?: number
  lastClientY?: number
  speed?: number
  lastTime?: number
  lastTravel?: number
  startX: number
  startY: number
  x: number
  y: number
  index: number
  moved: boolean
  id: number
}
export const StickyNote = forwardRef<StickyNoteHandle, StickyNoteProps>(function StickyNote(
  {
    value,
    defaultValue,
    onChange,
    onActivate,
    onCommit,
    onFall,
    onLife,
    onToolDone,
    tool = 'select',
    ink = '#222222',
    penSize = 3,
    font = 'Hand',
    fontSize = 28,
    zoom = 1,
    support,
    pickup = 'drag',
    readOnly = false,
    className = '',
    style,
  },
  ref,
) {
  const [local, setLocal] = useState(() => createNote(defaultValue))
  const n = value ?? local
  const [w, h] = formats[n.format]
  const [cw, ch] = n.canvas ?? [w, h]
  const scale = Math.min(w / cw, h / ch)
  const [edit, setEdit] = useState<number | null>(null)
  const [held, setHeld] = useState(false)
  const hand = useRef<ReturnType<typeof carry> | null>(null)
  const grip = useRef<Grasp | undefined>(undefined)
  const swingFrame = useRef(0)
  const ignoreDoubleClick = useRef(0)
  useEffect(
    () => () => {
      hand.current?.close()
      cancelAnimationFrame(swingFrame.current)
    },
    [],
  )
  const [falling, setFalling] = useState(false)
  const [marks, setMarks] = useState<(Note & { stamp: number })[]>([])
  const stamp = useRef(0),
    canvas = useRef<HTMLCanvasElement>(null)
  const [resources, loaded] = useState(0)
  const [settling, settle] = useState(false)
  const [turning, turn] = useState(false)
  const [pressing, setPressing] = useState(false)
  const manual = useRef<Fold | null>(null)
  const manualFrame = useRef(0)
  const angularRate = useRef(0)
  const ao = useRef<Visibility | undefined>(undefined)
  const project = useRef<((x: number, y: number) => number[]) | undefined>(undefined)
  const loose = contact(n) === 0
  const release = useRef<(e: globalThis.PointerEvent) => void>(() => {})
  const track = useRef<(e: globalThis.PointerEvent) => void>(() => {})
  const capture = useRef<AbortController | null>(null)
  useEffect(() => () => capture.current?.abort(), [])
  function watchPointer(id: number) {
    capture.current?.abort()
    const events = new AbortController()
    capture.current = events
    const options = { capture: true, signal: events.signal }
    // React can move the note to the top of its stack during pointerdown.
    // Native capture may be lost on reparenting. Always accept the final
    // coordinates on the window, even if there was no intervening move.
    function finish(e: globalThis.PointerEvent) {
      if (e.pointerId !== id) return
      events.abort()
      release.current(e)
    }
    function outside(e: globalThis.PointerEvent) {
      if (e.pointerId === gesture.current?.id && !el.current?.contains(e.target as Node)) track.current(e)
    }
    window.addEventListener('pointerup', finish, options)
    window.addEventListener('pointercancel', finish, options)
    window.addEventListener('pointermove', outside, options)
  }
  const lifted = contact(n) < 1
  useEffect(() => () => cancelAnimationFrame(manualFrame.current), [])
  const previousBack = useRef(n.back)
  const [visible, show] = useState(true)
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  useEffect(() => watch(el.current!, show), [])
  const [writing, write] = useState(false)
  const editing = edit !== null || writing
  function draw() {
    const dst = canvas.current,
      node = el.current
    if (!dst || !node || !visible || n.fallen) return
    const note = latest.current,
      m = sim.current

    const result = renderPaper(
      dst,
      note,
      manual.current || grip.current ? { ...m, manual: manual.current, grip: grip.current } : m,
      node,
      zoom,
      grip.current?.held ? undefined : support,
      manual.current || grip.current ? undefined : ao.current,
    )
    if (!result) {
      node.classList.remove('sk-rendered')
      return
    }
    project.current = result.at
    node.classList.add('sk-rendered')
    const lift = Math.max(0, result.lift)
    node.style.setProperty('--lift', String(lift))
    node.style.setProperty('--bottom', String(result.edge / h))
    const handle = node.querySelector<HTMLElement>('.sk-curl')
    if (handle) {
      const [u, v] = result.tip
      handle.style.left = u - 13 + 'px'
      handle.style.top = v - 13 + 'px'
    }
  }
  const pose = useContext(FoldPose)
  const previousPose = useRef(pose)
  useLayoutEffect(() => {
    if (pose) manual.current = pose
    else if (previousPose.current && !gesture.current) relax()
    previousPose.current = pose
  }, [pose])
  const redraw = useRef(draw)
  redraw.current = draw
  useLayoutEffect(() => {
    if (visible) draw()
    else if (canvas.current) releasePaper(canvas.current)
  }, [
    n,
    editing,
    resources,
    pose,
    held,
    className,
    turning,
    falling,
    tool,
    pressing,
    zoom,
    support?.elevation ? support : undefined,
    edit,
    visible,
  ])
  useEffect(() => {
    const dst = canvas.current
    let mounted = true
    document.fonts.ready.then(() => {
      if (mounted) {
        invalidateInk()
        loaded((i) => i + 1)
      }
    })
    return () => {
      if (dst) releasePaper(dst)
      mounted = false
    }
  }, [])
  useLayoutEffect(() => {
    if (n.back !== previousBack.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sheet.current?.animate(
        [
          { transform: 'perspective(850px) rotateY(88deg)' },
          { transform: 'perspective(850px) rotateY(-6deg)', offset: 0.77 },
          { transform: 'none' },
        ],
        { duration: 360, easing: 'ease-out' },
      )
    }
    previousBack.current = n.back
  }, [n.back])
  const el = useRef<HTMLDivElement>(null),
    sheet = useRef<HTMLDivElement>(null)
  const sim = useRef(motion()),
    gesture = useRef<Gesture | null>(null)
  const latest = useRef(n)
  latest.current = n
  function patch(diff: Partial<Note>) {
    const next = { ...latest.current, ...diff }
    latest.current = next
    if (!value) setLocal(next)
    onChange?.(next)
  }
  function updateBlock(i: number, diff: Partial<Block>) {
    patch({ blocks: latest.current.blocks.map((b, j) => (j === i ? { ...b, ...diff } : b)) })
  }
  function imprint() {
    if (n.imprint && !n.back && n.coverage > 0) {
      const mark = { ...n, stamp: ++stamp.current }
      setMarks((prev) => [...prev.slice(-5), mark])
    }
  }
  function stopManual() {
    cancelAnimationFrame(manualFrame.current)
    manual.current = null
  }
  function relax() {
    const start = manual.current
    stopManual()
    if (!start || !n.physics || reduced) {
      redraw.current()
      return
    }
    const end = restFold(latest.current)
    const time = performance.now()
    const rate = angularRate.current
    const frame = (now: number) => {
      const dt = Math.max(0, (now - time) / 1000)
      const target = end?.angle ?? 0
      const [angle, speed] = spring(start.angle - target, rate, 15, 0.86, dt)
      const [mix] = spring(1, 0, 18, 1, Math.max(0, dt - 0.075))
      angularRate.current = speed
      const t = clamp(mix, 0, 1)
      manual.current =
        dt >= 0.52
          ? null
          : {
              ...start,
              angle: Math.max(0, target + angle),
              strain: (start.strain ?? 0) * t,
              recovery: 1 - t,
              source: undefined,
              // Blend an interrupted pickup into the returning roll before
              // transitioning back to its final shape.
              initial: start.source ?? start.initial,
              initialMix: (start.source ? (start.recovery ?? 0) : (start.initialMix ?? 0)) * t,
            }
      redraw.current()
      if (manual.current) manualFrame.current = requestAnimationFrame(frame)
      else if (sim.current.creep > 0.0005) settle(true)
    }
    manual.current = start
    manualFrame.current = requestAnimationFrame(frame)
  }
  function peel() {
    if (n.fallen || falling) return
    stopManual()
    imprint()
    setEdit(null)
    setFalling(true)
    sim.current.releasing = true
  }
  function restick() {
    stopManual()
    sim.current = { ...motion(), plastic: sim.current.plastic }
    setFalling(false)
    patch({ fallen: false, back: false, contact: 1, peelFrom: undefined, cycles: n.cycles + 1 })
    onLife?.(1)
    onCommit?.()
  }
  function addText(list = false, x = 18, y?: number) {
    const previous = n.blocks.at(-1)
    const size = Math.min(fontSize, ch * 0.34, cw * 0.24)
    const left = clamp(x + (list ? size : 0), list ? size + 5 : 4, Math.max(8, cw - 55))
    const startY =
      n.format === 'Divider' ? 36 : n.format === 'Flag' ? Math.max(4, (ch - size * 1.14) / 2) : ch * 0.15
    const top = clamp(y ?? (previous ? previous.y + previous.size * 1.3 : startY), 3, ch - size * 1.24)
    const block = createText('', {
      x: left,
      y: top,
      size,
      font,
      color: ink,
      width: cw - left - 6,
      checked: list ? false : undefined,
    })
    patch({ back: false, canvas: [cw, ch], blocks: [...n.blocks, block] })
    setEdit(n.blocks.length)
  }
  useImperativeHandle(ref, () => ({
    peel,
    restick,
    press: () => {
      if (lifted && !readOnly) restick()
    },
    addText,
    edit: (i = 0) => (n.blocks[i] ? setEdit(i) : addText()),
  }))
  const callbacks = useRef({ patch, onFall, onLife, imprint })
  callbacks.current = { patch, onFall, onLife, imprint }
  const moving = !!(
    visible &&
    !reduced &&
    n.physics &&
    !lifted &&
    n.wind > 0 &&
    !editing &&
    !n.back &&
    !n.fallen
  )
  const bake =
    visible && !moving && !held && !turning && !falling && !n.fallen && !settling && !!n.paper?.occlusion
  useEffect(() => {
    ao.current = undefined
    if (canvas.current) delete canvas.current.dataset.ao
    if (!bake) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const map = await bakeVisibility(latest.current)
      if (cancelled) return
      ao.current = map
      if (canvas.current) canvas.current.dataset.ao = map.backend
      redraw.current()
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [
    bake,
    n.format,
    n.curl,
    n.seed,
    n.material,
    n.contact,
    n.coverage,
    n.physics,
    n.depth,
    n.back,
    n.peelFrom,
    n.paper?.humidity,
    n.paper?.lift,
    n.paper?.radius,
    n.paper?.bending,
    n.paper?.anisotropy,
    n.paper?.fiberAngle,
    n.paper?.stretch,
  ])
  const active =
    falling ||
    (!n.fallen && n.physics && (moving || lifetime(n) < Infinity || (visible && !reduced && settling)))
  useEffect(() => {
    if (moving) settle(true)
  }, [moving])
  useEffect(() => {
    const node = el.current
    if (!node) return

    if (!falling && !hand.current) {
      node.style.translate = ''
      node.style.rotate = ''
      node.style.opacity = ''
    }
    if (!active) {
      if (n.fallen) sim.current = { ...motion(), plastic: sim.current.plastic }
      if (!n.fallen) {
        const previous = sim.current
        sim.current = { ...motion(), plastic: previous.plastic, creep: previous.creep }
        callbacks.current.onLife?.(1)
        if (previous.time > 0 || previous.dropping) redraw.current()
      }
      return
    }
    let accumulator = 0,
      last = performance.now(),
      progress = -1
    const phase = (n.seed ?? 0) * 0.232 + n.x * 0.031 + n.y * 0.017
    const step = 1 / 160
    const prev = { ...sim.current }
    function tick(now: number) {
      const m = sim.current,
        note = latest.current
      const dt = clamp((now - last) / 1000, 0, 0.16)
      last = now
      if ((hand.current || gesture.current?.original || manual.current) && !m.releasing) {
        schedule(tick)
        return
      }
      const before = m.releasing
      accumulator += dt
      const input = moving ? note : { ...note, wind: 0 }
      while (accumulator >= step) {
        Object.assign(prev, m)
        advance(m, input, step, phase, gesture.current?.mode === 'drag')
        accumulator -= step
      }
      if (!before && m.releasing) {
        callbacks.current.imprint()
        setFalling(true)
      }
      if (visible && !reduced && (moving || settling || m.peel > 0 || m.releasing)) {
        const f = accumulator / step
        const q = m.q,
          r = m.r
        m.q = prev.q + (q - prev.q) * f
        m.r = prev.r + (r - prev.r) * f
        redraw.current()
        m.q = q
        m.r = r
      }
      if (
        !moving &&
        settling &&
        !m.releasing &&
        !m.grabbing &&
        Math.abs(m.q) +
          Math.abs(m.r) +
          Math.abs(m.v) +
          Math.abs(m.s) +
          Math.abs(m.creep) * 12 +
          Math.abs(m.pull) +
          Math.abs(m.pullSpeed) +
          Math.abs(m.axis - Math.PI / 4) <
          0.008
      ) {
        settle(false)
      }
      if (progress !== Math.floor(m.damage * 100)) {
        progress = Math.floor(m.damage * 100)
        callbacks.current.onLife?.(Math.max(0, 1 - m.damage))
      }
      if (m.dropping) {
        if (!reduced) {
          node!.style.translate = m.x + 'px ' + m.y + 'px'
          node!.style.rotate = m.angle + 'deg'
        }
        const end = reduced ? 0.16 : 2.2
        node!.style.opacity = String(clamp((end - m.fallTime) * 5, 0, 1))
        if (m.fallTime >= end) {
          setFalling(false)
          callbacks.current.patch({ fallen: true, contact: 1, peelFrom: undefined })
          callbacks.current.onFall?.()
          return
        }
      }
      schedule(tick)
    }
    schedule(tick)
    return () => unschedule(tick)
  }, [
    active,
    n.fallen,
    falling,
    n.lifetime,
    n.physics,
    n.attachment,
    n.back,
    moving,
    settling,
    visible,
    reduced,
  ])
  useEffect(() => {
    if (!falling) {
      sim.current.damage = 0
      sim.current.peel = 0
      callbacks.current.onLife?.(1)
    }
  }, [n.attachment, n.lifetime, n.back])
  function offset(dx: number, dy: number) {
    const a = (n.angle * Math.PI) / 180
    return [
      (dx * Math.cos(a) + dy * Math.sin(a)) / (zoom * n.scale),
      (dy * Math.cos(a) - dx * Math.sin(a)) / (zoom * n.scale),
    ]
  }
  function localPoint(e: { clientX: number; clientY: number }) {
    const rect = el.current!.getBoundingClientRect()
    const [x, y] = offset(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2)
    return [x + w / 2, y + h / 2]
  }
  function point(e: { clientX: number; clientY: number }) {
    const [px, py] = localPoint(e)
    const [x, y] = project.current ? materialPoint(project.current, w, h, px, py) : [px, py]
    return [Math.round((x - w / 2) / scale + cw / 2), Math.round((y - h / 2) / scale + ch / 2)]
  }
  function erase(e: PointerEvent | globalThis.PointerEvent) {
    const target = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest('[data-path]') as HTMLElement | null
    if (target && el.current?.contains(target))
      patch({ strokes: n.strokes.filter((_, i) => i !== Number(target.dataset.path)) })
  }
  const fold = !['Flag', 'Bookmark'].includes(n.format)
  const r = fold ? Math.min((Math.min(w, h) * n.curl) / 100, h * (1 - n.coverage * 0.01)) : 0
  function edge(e: PointerEvent | globalThis.PointerEvent): Direction | null {
    if (
      pickup === 'click' ||
      e.altKey ||
      tool !== 'select' ||
      n.back ||
      loose ||
      !n.physics ||
      editing ||
      readOnly
    )
      return null
    if ((e.target as HTMLElement).closest('.sk-curl')) return [-Math.SQRT1_2, -Math.SQRT1_2]
    const [x, y] = localPoint(e)
    const reach = Math.min(
      Math.min(w, h) * 0.22,
      Math.max(11, (e.pointerType === 'touch' ? 20 : 15) / (zoom * n.scale)),
    )
    return edgeAt(n, x, y, reach, project.current ?? surface(n, sim.current).at) ?? edgeAt(n, x, y, reach)
  }
  function pickUp(g: Gesture, original: Note, fromPeel = false) {
    const node = el.current!
    const page = sheet.current!
    const [x, y] = [g.x, g.y]
    const [u, v] = g.material ?? (project.current ? materialPoint(project.current, w, h, x, y) : [x, y])
    const previous = grip.current
    const motion = grasp(x, y, u, v)
    if (previous) {
      Object.assign(motion, previous, { x, y, u, v, held: true })
    }
    const animate = original.physics && !reduced
    // Keep the caught bend in the hand until the user actually places it.
    if (g.startFold && !fromPeel) manual.current = g.startFold
    if (animate) grip.current = motion
    if (manual.current && !fromPeel) cancelAnimationFrame(manualFrame.current)
    cancelAnimationFrame(swingFrame.current)
    swingFrame.current = 0
    page.style.transformOrigin = x + 'px ' + y + 'px'
    node.style.setProperty('--press-x', x + 'px')
    node.style.setProperty('--press-y', y + 'px')
    node.style.setProperty('--grip-size', clamp(17 / (zoom * n.scale), 10, 46) + 'px')
    node.removeAttribute('data-rim')
    g.mode = 'drag'
    setHeld(true)
    let last = performance.now()
    function frame(now: number) {
      swingFrame.current = 0
      const active = stepGrasp(motion, w, h, clamp((now - last) * 0.001, 0.001, 0.055))
      last = now
      const landed = !active && !motion.held
      if (landed) {
        grip.current = undefined
        page.style.transform = ''
        page.style.transformOrigin = ''
      } else {
        page.style.transform = 'rotate(' + motion.swing + 'rad) scale(' + (1 + 0.058 * motion.lift) + ')'
      }
      redraw.current()
      if (active) swingFrame.current = requestAnimationFrame(frame)
    }
    function wake() {
      if (!animate || swingFrame.current) return
      last = performance.now()
      swingFrame.current = requestAnimationFrame(frame)
    }
    wake()
    hand.current = carry({
      node,
      note: original,
      grip: motion,
      zoom,
      id: g.id,
      startX: g.startX,
      startY: g.startY,
      wake,
      move() {
        if (!original.back && contact(original) > 0 && !fromPeel) imprint()
        g.moved = true
      },
      finish(position) {
        capture.current?.abort()
        gesture.current = null
        hand.current = null
        motion.held = false
        if (position && g.moved && animate && motion.lift < 0.12) motion.rise = Math.max(7, motion.rise)
        if (!animate) page.style.transformOrigin = ''
        wake()
        setHeld(false)
        if (!position) {
          if (manual.current && !g.original) relax()
          if (g.original) {
            stopManual()
            Object.assign(sim.current, g.memory)
            patch({ contact: undefined, peelFrom: undefined, ...g.original })
          }
          return
        }
        if (g.moved) {
          ignoreDoubleClick.current = performance.now() + 280
          const stick = !original.back
          patch({
            ...position,
            ...(stick ? { cycles: original.cycles + 1, contact: 1, peelFrom: undefined } : {}),
          })
          sim.current.damage = 0
          sim.current.peel = 0
        }
        if (manual.current) relax()
        onCommit?.()
      },
    })
  }
  function applyPressure(g: Gesture, seconds: number, sweep = 0) {
    const old = contact(latest.current)
    if (old === 1) return
    const next = pressContact(old, seconds, g.pressure || 0.5, sweep)
    sim.current.damage = 0
    sim.current.peel = 0
    patch({
      contact: next,
      ...(next === 1 ? { peelFrom: undefined, cycles: latest.current.cycles + 1 } : {}),
    })
    if (next === 1) onLife?.(1)
  }
  function hold(g: Gesture) {
    let last = performance.now()
    function frame(now: number) {
      if (gesture.current !== g || contact(latest.current) === 1) return
      if (now - (g.started ?? now) > 115) {
        g.mode = 'press'
        manual.current = null
        setPressing(true)
        applyPressure(g, clamp((now - last) * 0.001, 0, 0.07))
      }
      last = now
      manualFrame.current = requestAnimationFrame(frame)
    }
    manualFrame.current = requestAnimationFrame(frame)
  }
  function beginPaper(e: PointerEvent<HTMLDivElement>, from: Direction | null) {
    const startFold = manual.current ?? restFold(n)
    stopManual()
    if (startFold) manual.current = startFold
    if (!startFold) angularRate.current = 0
    const [x, y] = localPoint(e)
    const tip = (e.target as HTMLElement).closest('.sk-curl')
    el.current?.style.setProperty('--press-x', x + 'px')
    el.current?.style.setProperty('--press-y', y + 'px')
    const g: Gesture = {
      memory: { creep: sim.current.creep, plastic: sim.current.plastic },
      startFold,
      startSurface: project.current,
      material: tip ? [w, h] : project.current ? materialPoint(project.current, w, h, x, y) : [x, y],
      mode: from ? 'peel' : 'carry',
      from: from ?? undefined,
      original: n,
      x,
      y,
      startX: e.clientX,
      startY: e.clientY,
      index: -1,
      moved: false,
      id: e.pointerId,
      pressure: e.pressure,
      started: performance.now(),
      top: y <= Math.max(18, (h * n.coverage) / 100),
      lastX: 0,
    }
    gesture.current = g
    watchPointer(e.pointerId)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (lifted && !from) hold(g)
  }
  function movePaper(g: Gesture, e: PointerEvent | globalThis.PointerEvent, a: number, b: number) {
    const original = g.original!
    const wasLifted = contact(original) < 1
    const sweep = Math.abs(a - (g.lastX ?? 0)) / w
    g.lastX = a
    g.pressure = e.pressure
    if (wasLifted && g.mode !== 'press' && !g.moved) {
      if (g.top && Math.abs(a) > Math.abs(b) * 1.5 && !g.from && !loose) {
        g.mode = 'press'
        setPressing(true)
      } else {
        cancelAnimationFrame(manualFrame.current)
      }
    }
    // A pull away from the paper lifts it as a whole. An inward or
    // tangential pull can turn freely, regardless of the aspect ratio.
    if (
      !g.moved &&
      g.mode === 'peel' &&
      g.from &&
      !g.startFold &&
      a * g.from[0] + b * g.from[1] < -0.1 * Math.hypot(a, b)
    )
      g.mode = 'carry'
    if (g.mode === 'press') {
      manual.current = null
      el.current?.style.setProperty('--press-x', g.x + a + 'px')
      el.current?.style.setProperty('--press-y', g.y + b + 'px')
      applyPressure(
        g,
        0,
        g.top ? sweep : Math.hypot(e.movementX, e.movementY) / (zoom * n.scale * Math.max(w, h)),
      )
    } else if (g.mode === 'carry') {
      cancelAnimationFrame(manualFrame.current)
      pickUp(g, original)
      hand.current!.follow(e.clientX, e.clientY)
    } else {
      const from = g.from!
      const travel = Math.hypot(a, b)
      const dt = Math.max(8, e.timeStamp - (g.lastTime ?? e.timeStamp - 16))
      const rate = (Math.abs(travel - (g.lastTravel ?? 0)) * 1000) / dt
      g.speed = (g.speed ?? 0) * 0.73 + Math.min(2200, rate) * 0.27
      g.lastTime = e.timeStamp
      g.lastTravel = travel
      const alignment = (a * from[0] + b * from[1]) / Math.max(1, travel)
      const { fold: base, remaining } = pullEdge(original, from, travel, reduced ? 0 : g.speed, alignment)
      if (!g.moved) turn(true)
      const [u, v] = g.material!
      const fold = guideFold(original, base, u, v, g.x + a, g.y + b)
      // Blend from the actual shape visible at pointerdown. This also
      // captures an interrupted release, including an oblique partial curl.
      const blend = clamp(travel / (g.startFold ? 56 : 28), 0, 1)
      if (g.startSurface && blend < 1) {
        fold.source = g.startSurface
        fold.recovery = 1 - blend * blend * (3 - 2 * blend)
      }
      angularRate.current = clamp(
        ((fold.angle - (manual.current?.angle ?? g.startFold?.angle ?? 0)) * 1000) / dt,
        -5,
        5,
      )
      if (!reduced) remember(sim.current, fold.angle, Math.min(0.08, dt * 0.001), settings(n))
      manual.current = fold
      const current = contact(latest.current)
      // Once torn free the glue stays released, even when the hand retraces its path.
      if (remaining < current) {
        patch({ contact: remaining, peelFrom: [fold.dx, fold.dy], attachment: 'None' })
      }
      if (remaining === 0) {
        imprint()
        turn(false)
        pickUp(g, original, true)
        hand.current!.follow(e.clientX, e.clientY)
      } else redraw.current()
    }
    g.moved = true
  }
  function finishPaper(g: Gesture, cancelled: boolean) {
    if (g.mode === 'press' || !g.moved) cancelAnimationFrame(manualFrame.current)
    if (g.mode !== 'press' && !g.moved && !cancelled && g.startFold) {
      manual.current = g.startFold
      relax()
    }
    if (cancelled) {
      stopManual()
      Object.assign(sim.current, g.memory)
      patch({ contact: undefined, peelFrom: undefined, ...g.original! })
    } else if (g.mode === 'peel' && g.moved) {
      const heldFor = Math.max(0, (performance.now() - (g.lastTime ?? performance.now())) / 1000)
      if (!reduced && manual.current) remember(sim.current, manual.current.angle, heldFor, settings(n))
      angularRate.current *= Math.exp(-heldFor * 16)
      relax()
    }
    setPressing(false)
    setHeld(false)
    turn(false)
    gesture.current = null
    onCommit?.()
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (readOnly || falling || e.button !== 0 || gesture.current) return
    const target = e.target as HTMLElement
    if (target.closest('textarea,button')) return
    onActivate?.()
    const from = edge(e)
    if (from || (pickup !== 'click' && lifted && !n.back && tool === 'select')) {
      beginPaper(e, from)
      return
    }
    const [x, y] = point(e)
    const block = target.closest<HTMLElement>('[data-block]')
    const photo = target.closest<HTMLElement>('[data-photo]')
    const index = Number(photo?.dataset.photo ?? -1)
    const mode = n.back
      ? 'drag'
      : tool === 'draw' || tool === 'eraser'
        ? 'draw'
        : photo && tool === 'text'
          ? 'image'
          : 'drag'
    if (!n.back && mode === 'drag' && (tool === 'text' || tool === 'list')) {
      // Keep the browser's pointer focus step from blurring the new editor.
      e.preventDefault()
      if (block && tool === 'text') setEdit(Number(block.dataset.block))
      else addText(tool === 'list', x - 6, y - fontSize * 0.54)
      onToolDone?.()
      return
    }
    if (mode === 'draw' || mode === 'image') write(true)
    if (mode === 'draw') {
      if (tool === 'eraser') erase(e)
      else
        patch({
          canvas: [cw, ch],
          strokes: [...n.strokes, { d: 'M' + x + ' ' + y + 'l.01 0', color: ink, width: penSize }],
        })
    }
    const origin = n.images[index] ?? n
    gesture.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      x: mode === 'image' ? origin.x : n.x,
      y: mode === 'image' ? origin.y : n.y,
      index,
      moved: false,
      id: e.pointerId,
    }
    watchPointer(e.pointerId)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (mode === 'drag') {
      const g = gesture.current
      ;[g.x, g.y] = localPoint(e)
      pickUp(g, n)
    }
  }
  function move(e: PointerEvent | globalThis.PointerEvent) {
    const g = gesture.current
    if (!g) {
      if (e.pointerType === 'mouse' && !falling) {
        if (edge(e)) el.current?.setAttribute('data-rim', '')
        else el.current?.removeAttribute('data-rim')
      }
      return
    }
    if (g.id !== e.pointerId) return
    const dx = e.clientX - g.startX,
      dy = e.clientY - g.startY
    const [a, b] = offset(dx, dy)
    g.lastClientX = e.clientX
    g.lastClientY = e.clientY
    if (!g.moved && Math.hypot(dx, dy) < 3 && g.mode !== 'draw') return
    if (g.mode === 'drag') {
      hand.current?.follow(e.clientX, e.clientY)
      return
    }
    if (g.original) {
      movePaper(g, e, a, b)
      return
    }
    if (g.mode === 'image') {
      patch({
        images: n.images.map((p, i) =>
          i === g.index
            ? {
                ...p,
                x: clamp(g.x + a / scale, 10 - p.width, cw - 10),
                y: clamp(g.y + b / scale, 10 - p.height, ch - 10),
              }
            : p,
        ),
      })
    } else if (tool === 'eraser') erase(e)
    else {
      const [x, y] = point(e)
      const strokes = latest.current.strokes.slice()
      const last = strokes.length - 1
      if (last >= 0) {
        strokes[last] = { ...strokes[last], d: strokes[last].d + 'L' + x + ' ' + y }
        patch({ strokes })
      }
    }
    g.moved = true
  }
  function up(e: PointerEvent | globalThis.PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    if (
      e.type === 'pointerup' &&
      !hand.current?.floating &&
      (g.mode === 'drag' || g.mode === 'peel' || g.mode === 'carry') &&
      (e.clientX !== g.lastClientX || e.clientY !== g.lastClientY) &&
      (g.moved || Math.hypot(e.clientX - g.startX, e.clientY - g.startY) >= 3)
    ) {
      move(e)
    }
    if (g.mode === 'drag') {
      const current = hand.current
      if (!current || current.floating) return
      if (e.type === 'pointerup' && pickup === 'click' && !current.moved) {
        current.latch()
        return
      }
      current.end(e.type !== 'pointerup')
      return
    }
    if (g.original) {
      finishPaper(g, e.type !== 'pointerup')
      return
    }
    gesture.current = null
    setHeld(false)
    turn(false)
    write(false)
    onCommit?.()
  }
  release.current = up
  track.current = move
  const vars = {
    ...style,
    width: w,
    height: h,
    left: n.x,
    top: n.y,
    transform: 'scale(' + n.scale + ') rotate(' + n.angle + 'deg)',
    '--paper': n.color,
    '--shape': shape(n.format, w, h, 0),
    '--grain': grain(),
    '--glue': grain(true),
    display: n.fallen && !falling ? 'none' : undefined,
  } as CSSProperties
  return (
    <>
      {marks.map((m) => (
        <div
          key={m.stamp}
          className="sk-imprint"
          style={{
            ...vars,
            left: m.x,
            top: m.y,
            transform: 'scale(' + m.scale + ') rotate(' + m.angle + 'deg)',
            display: 'block',
            zIndex: 0,
          }}
          onAnimationEnd={() => setMarks((old) => old.filter((v) => v !== m))}
        >
          <div className="sk-glue" style={{ height: m.coverage + '%' }} />
        </div>
      ))}
      <div
        ref={el}
        className={[
          'sk-note',
          'sk-' + n.material,
          n.depth ? 'sk-depth' : '',
          n.shadow ? 'sk-shadow-on' : '',
          held ? 'sk-held' : '',
          falling ? 'sk-falling' : '',
          turning ? 'sk-turning' : '',
          pressing ? 'sk-pressing' : '',
          loose ? 'sk-loose' : '',
          className,
        ].join(' ')}
        data-edit={edit ?? undefined}
        data-tool={tool}
        data-pickup={pickup}
        data-contact={contact(n).toFixed(4)}
        aria-description={
          pickup === 'click'
            ? 'Click to pick up, click again to place. Q and E rotate. Escape cancels.'
            : lifted
              ? 'Drag to move. Hold to stick or press Space.'
              : 'Drag to move. Pull an edge inward to peel. Rotate with Q or E while holding.'
        }
        onPointerLeave={() => el.current?.removeAttribute('data-rim')}
        style={vars}
        tabIndex={readOnly ? -1 : 0}
        aria-label={n.format + ' sticky note'}
        role="group"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => {
          if (
            readOnly ||
            pickup === 'click' ||
            performance.now() < ignoreDoubleClick.current ||
            tool !== 'select' ||
            (e.target as HTMLElement).closest('button,textarea,.sk-curl')
          )
            return
          if (n.back) {
            patch({ back: false })
            return
          }
          const [x, y] = point(e)
          const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-block]')
          if (b) setEdit(Number(b.dataset.block))
          else addText(false, x - 5, y - 14)
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || readOnly) return
          if (e.key === ' ' && lifted) {
            e.preventDefault()
            restick()
            return
          }
          if (e.key === 'Enter') {
            onActivate?.()
            n.blocks.length && !n.back ? setEdit(0) : addText()
          }
          if (e.key.startsWith('Arrow')) {
            e.preventDefault()
            onActivate?.()
            patch({
              x: n.x + (e.key === 'ArrowRight' ? 8 : e.key === 'ArrowLeft' ? -8 : 0),
              y: n.y + (e.key === 'ArrowDown' ? 8 : e.key === 'ArrowUp' ? -8 : 0),
            })
            onCommit?.()
          }
        }}
      >
        {held && <div className="sk-grip" aria-hidden="true" />}
        {pressing && <div className="sk-pressure" aria-hidden="true" />}
        <div ref={sheet} className="sk-sheet">
          {n.shadow && <div className="sk-shadow" />}
          <div className="sk-page">
            <canvas ref={canvas} className="sk-mesh" width={w * 2} height={h * 2} aria-hidden="true" />
            {n.depth && <div className="sk-edge" />}
            <div className="sk-mask">
              <div className="sk-surface" />
              {n.back ? (
                <div className="sk-glue" style={{ height: n.coverage + '%' }} />
              ) : (
                <>
                  {n.depth && <div className="sk-strip" style={{ height: n.coverage + '%' }} />}
                  <div className={'sk-face sk-' + n.pattern} />
                  <div
                    className="sk-content"
                    style={{
                      width: cw,
                      height: ch,
                      left: (w - cw) / 2,
                      top: (h - ch) / 2,
                      transform: 'scale(' + scale + ')',
                    }}
                  >
                    {n.images.map((p, i) => (
                      <img
                        onLoad={() => {
                          invalidateInk()
                          loaded((i) => i + 1)
                        }}
                        crossOrigin="anonymous"
                        key={i}
                        alt="Note attachment"
                        className="sk-photo"
                        draggable={false}
                        data-photo={i}
                        src={p.src}
                        style={{ left: p.x, top: p.y, width: p.width, height: p.height }}
                      />
                    ))}
                    {n.blocks.map((b, i) => (
                      <div
                        key={i}
                        className="sk-block"
                        data-block={i}
                        style={{
                          color: b.color,
                          left: b.x,
                          top: b.y,
                          width: b.width,
                          fontSize: b.size,
                          fontFamily: fonts[b.font],
                          textAlign: b.align,
                          transform: 'rotate(' + (b.angle ?? 0) + 'deg)',
                        }}
                      >
                        {b.checked !== undefined && (
                          <button
                            className="sk-check"
                            aria-label={b.text || 'Task'}
                            role="checkbox"
                            aria-checked={b.checked}
                            disabled={readOnly}
                            onClick={() => {
                              onActivate?.()
                              updateBlock(i, { checked: !b.checked })
                              onCommit?.()
                            }}
                          >
                            {b.checked && (
                              <svg viewBox="0 0 28 28">
                                <path
                                  d="M2 13 Q5 15 9 22 Q18 8 26 3"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3.4"
                                  strokeLinecap="round"
                                />
                              </svg>
                            )}
                          </button>
                        )}
                        {i === edit && !readOnly ? (
                          <textarea
                            autoFocus
                            aria-label="Edit note"
                            rows={1}
                            value={b.text}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => updateBlock(i, { text: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.nativeEvent.isComposing) return
                              if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey)))
                                e.currentTarget.blur()
                              else if (e.key === 'Enter' && b.checked !== undefined && !e.shiftKey) {
                                e.preventDefault()
                                if (!b.text || b.y + b.size * 2.45 > ch) e.currentTarget.blur()
                                else addText(true, b.x - fontSize, b.y + b.size * 1.27)
                              }
                            }}
                            onBlur={() => {
                              if (!latest.current.blocks[i]?.text)
                                patch({ blocks: latest.current.blocks.filter((_, j) => i !== j) })
                              setEdit((v) => (v === i ? null : v))
                              onCommit?.()
                            }}
                          />
                        ) : (
                          <span className={b.checked ? 'sk-done' : ''}>{b.text}</span>
                        )}
                      </div>
                    ))}
                    <svg className="sk-draw" width={cw} height={ch}>
                      {n.strokes.map((s, i) => (
                        <path
                          key={i}
                          data-path={i}
                          d={s.d}
                          fill={s.fill ?? 'none'}
                          stroke={s.color}
                          strokeWidth={s.width}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          pointerEvents={tool === 'eraser' ? 'stroke' : 'none'}
                        />
                      ))}
                    </svg>
                  </div>
                </>
              )}
            </div>
            {r > 0 && !lifted && n.physics && tool === 'select' && !editing && (
              <span className="sk-curl" title="Pull corner" />
            )}
            {!n.back && !falling && <Fastener type={n.attachment} />}
          </div>
        </div>
      </div>
    </>
  )
})
