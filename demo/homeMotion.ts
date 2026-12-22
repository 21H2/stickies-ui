import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { formats, pullEdge, spring } from '../src'
import { guideFold } from '../src/contact'
import type { Fold } from '../src/contact'
import type { Item } from './samples'

type Preview = { note: Item; fold: Fold | null; grip: 'corner' | 'body' | null }

function ease(t: number) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

function peel(note: Item, amount: number) {
  if (amount < 0.01) return null
  const [w, h] = formats[note.format]
  const distance = 184 * amount
  const axis = [-Math.SQRT1_2, -Math.SQRT1_2] as const
  const { fold } = pullEdge(note, axis, distance)
  const shift = distance * Math.SQRT1_2
  return {
    ...guideFold(note, fold, w, h, w - shift, h - shift),
    recovery: 1 - ease(distance / 60),
  }
}

// Work in sheet coordinates so the same gesture fits every layout. The real
// note renders each pose, including the corner hit area and the paper shadow.
function pose(note: Item, ms: number): Preview {
  const returning = ms >= 2050
  const t = returning ? ms - 2050 : ms
  const move = ease((t - (returning ? 90 : 535)) / (returning ? 760 : 850))
  const travel = returning ? 1 - move : move
  const arc = Math.sin(Math.PI * move)
  const drop = (t - (returning ? 850 : 1385)) / 1000
  const lift = drop < 0 ? ease(t / (returning ? 180 : 550)) : spring(1, 0, 18, 0.72, drop)[0]
  const fold = returning ? null : peel(note, ease(t / 620) * (1 - 0.55 * move) * lift)
  return {
    note: {
      ...note,
      x: note.x - travel * 182 + (returning ? -20 : 24) * arc,
      y: note.y - travel * 157 - (returning ? 34 : 10) * arc - lift * 9,
      angle: note.angle + travel * 11 + (returning ? -7 : 6) * arc,
      scale: note.scale * (1 + lift * 0.065),
    },
    fold,
    grip: drop >= 0 ? null : returning ? 'body' : 'corner',
  }
}

export function useHomeMotion(
  stage: RefObject<HTMLDivElement | null>,
  original: Item,
  takeOver: (note: Item) => void,
) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const displayed = useRef(preview)
  useLayoutEffect(() => {
    displayed.current = preview
  }, [preview])

  useLayoutEffect(() => {
    const node = stage.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const events = new AbortController()
    const { signal } = events
    let visible = false
    let timer = 0
    let frame = 0

    function play() {
      const start = performance.now()
      function tick(now: number) {
        const elapsed = now - start
        if (elapsed >= 3400) {
          setPreview(null)
          timer = window.setTimeout(play, 8500)
          return
        }
        setPreview(pose(original, elapsed))
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
    function pause() {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
    function sync() {
      if (signal.aborted) return
      pause()
      setPreview(null)
      if (visible && !document.hidden && !reduced.matches) timer = window.setTimeout(play, 900)
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.45
        sync()
      },
      { threshold: 0.45 },
    )
    observer.observe(node)
    reduced.addEventListener('change', sync, { signal })
    document.addEventListener('visibilitychange', sync, { signal })

    function dispose() {
      pause()
      observer.disconnect()
      events.abort()
    }
    // Stop before the note handles the event. Only commit the pose actually
    // visible to the visitor, never a queued frame or a simulated pointerup.
    function interrupt(e: Event) {
      if (!(e.target instanceof Element) || !e.target.closest('.home .sk-note')) return
      dispose()
      if (displayed.current) takeOver(displayed.current.note)
      setPreview(null)
    }
    for (const type of ['pointerdown', 'pointermove', 'focusin', 'keydown', 'click']) {
      document.addEventListener(type, interrupt, { capture: true, signal })
    }
    return dispose
  }, [stage, original, takeOver])

  return preview
}
