import type { Note } from './model'
import { formats } from './model'
import { placement, steer } from './grasp'
import type { Grasp } from './grasp'

type Options = {
  node: HTMLElement
  note: Note
  zoom: number
  grip: Grasp
  id: number
  startX: number
  startY: number
  wake: () => void
  move: () => void
  finish: (position: ReturnType<typeof placement> | null) => void
}

// Only the held note follows the pointer. Keep preview transforms out of
// React state so a pointer sample can't invalidate a whole board of notes.
export function carry({ node, note, zoom, grip, id, startX, startY, wake, move, finish }: Options) {
  const events = new AbortController()
  const options = { signal: events.signal, capture: true, passive: false }
  let x = startX,
    y = startY,
    degrees = 0,
    last = performance.now()
  let secondary: number | undefined,
    previousAngle = 0
  let floating = false,
    moved = false
  const [w, h] = formats[note.format]
  const viewport = node.closest<HTMLElement>('[data-paper-viewport]')?.getBoundingClientRect()
  const origin = node.getBoundingClientRect()
  const cx = origin.left + origin.width / 2,
    cy = origin.top + origin.height / 2
  const project = () => {
    const result = placement(note, grip.x, grip.y, (x - startX) / zoom, (y - startY) / zoom, degrees)
    if (viewport) {
      // Leave enough paper on the work surface to grab again at any zoom.
      const margin = Math.min(40, w * zoom * note.scale * 0.35, h * zoom * note.scale * 0.35)
      result.x = Math.max(
        note.x + (viewport.left + margin - cx) / zoom,
        Math.min(result.x, note.x + (viewport.right - margin - cx) / zoom),
      )
      result.y = Math.max(
        note.y + (viewport.top + margin - cy) / zoom,
        Math.min(result.y, note.y + (viewport.bottom - margin - cy) / zoom),
      )
    }
    return result
  }
  function preview() {
    if (!moved) {
      move()
      moved = true
    }
    const result = project()
    node.style.translate = result.x - note.x + 'px ' + (result.y - note.y) + 'px'
    node.style.rotate = degrees + 'deg'
    node.dataset.rotation = String(Math.round(result.angle))
    wake()
  }
  function follow(u: number, v: number) {
    const now = performance.now()
    const a = ((note.angle + degrees) * Math.PI) / 180
    const dx = (u - x) / (zoom * note.scale),
      dy = (v - y) / (zoom * note.scale)
    steer(
      grip,
      dx * Math.cos(a) + dy * Math.sin(a),
      dy * Math.cos(a) - dx * Math.sin(a),
      Math.max(0.008, (now - last) / 1000),
    )
    x = u
    y = v
    last = now
    preview()
  }
  function close() {
    events.abort()
    node.style.translate = ''
    node.style.rotate = ''
    delete node.dataset.rotation
    delete node.dataset.floating
  }
  function end(cancel = false) {
    if (events.signal.aborted) return
    close()
    finish(cancel ? null : project())
  }
  function latch() {
    floating = true
    node.dataset.floating = ''
    preview()
  }
  function rotate(delta: number) {
    degrees += delta
    preview()
  }
  window.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) return
      event.preventDefault()
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX
      rotate(Math.max(-12, Math.min(12, delta * (event.deltaMode ? 2 : 0.12))))
    },
    options,
  )
  window.addEventListener(
    'keydown',
    (event) => {
      const key = event.key.toLowerCase()
      if (event.metaKey || event.ctrlKey || !['escape', 'q', 'e', 'enter', ' '].includes(key)) return
      event.preventDefault()
      event.stopPropagation()
      if (key === 'escape') end(true)
      else if (key === 'enter' || key === ' ') end()
      else rotate((key === 'q' ? -1 : 1) * (event.shiftKey ? 1 : 10))
    },
    options,
  )
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (floating) {
        if (
          e.button !== 0 ||
          (e.target as HTMLElement).closest('button,input,select,a,summary,textarea,[data-paper-controls]')
        ) {
          end(true)
          return
        }
        e.preventDefault()
        e.stopPropagation()
        follow(e.clientX, e.clientY)
        end()
      } else if (e.pointerType === 'touch' && e.pointerId !== id && secondary === undefined) {
        e.preventDefault()
        e.stopPropagation()
        secondary = e.pointerId
        previousAngle = Math.atan2(e.clientY - y, e.clientX - x)
      }
    },
    options,
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (floating) {
        if (e.pointerType === 'mouse') follow(e.clientX, e.clientY)
        e.stopPropagation()
      } else if (e.pointerId === secondary) {
        e.stopPropagation()
        const angle = Math.atan2(e.clientY - y, e.clientX - x)
        rotate((Math.atan2(Math.sin(angle - previousAngle), Math.cos(angle - previousAngle)) * 180) / Math.PI)
        previousAngle = angle
      }
    },
    options,
  )
  const removeFinger = (e: PointerEvent) => {
    if (e.pointerId === secondary) secondary = undefined
  }
  window.addEventListener('pointerup', removeFinger, options)
  window.addEventListener('pointercancel', removeFinger, options)
  window.addEventListener('blur', () => end(true), { signal: events.signal })
  return {
    follow,
    end,
    latch,
    close,
    get floating() {
      return floating
    },
    get moved() {
      return moved
    },
  }
}
