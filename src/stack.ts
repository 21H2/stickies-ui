import type { Note } from './model.ts'
import { formats } from './model.ts'
import { surface, elastic } from './sheet.ts'
import { solveShell } from './shell.ts'
import { settings } from './settings.ts'
import { outline } from './contact.ts'

export type Support = { anchor?: number; elevation: number; below: (x: number, y: number) => number }
type Layer = {
  left: number
  right: number
  top: number
  bottom: number
  height: (x: number, y: number) => number
}
/** Back to front support planes. A rigid offset keeps the upper glue strip
 * planar and limits penetration without increasing in-plane strain. */
export function stack(notes: readonly Note[]): Support[] {
  const cells = new Map<string, Layer[]>()
  const visit = (l: number, r: number, t: number, b: number, fn: (key: string) => void) => {
    for (let x = Math.floor(l / 192); x <= Math.floor(r / 192); x++)
      for (let y = Math.floor(t / 192); y <= Math.floor(b / 192); y++) fn(x + ',' + y)
  }
  return notes.map((n) => {
    const [w, h] = formats[n.format]
    const a = (n.angle * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a),
      scale = n.scale
    const cx = n.x + w / 2,
      cy = n.y + h / 2
    const rx = ((Math.abs(c) * w + Math.abs(s) * h) * scale) / 2
    const ry = ((Math.abs(s) * w + Math.abs(c) * h) * scale) / 2
    const nearby = new Set<Layer>()
    visit(cx - rx, cx + rx, cy - ry, cy + ry, (key) => cells.get(key)?.forEach((o) => nearby.add(o)))
    const candidates = [...nearby].filter(
      (o) => o.left < cx + rx && o.right > cx - rx && o.top < cy + ry && o.bottom > cy - ry,
    )
    function below(x: number, y: number) {
      if (!candidates.length) return 0
      const px = cx + scale * ((x - w / 2) * c - (y - h / 2) * s)
      const py = cy + scale * ((y - h / 2) * c + (x - w / 2) * s)
      let high = 0
      for (const other of candidates) high = Math.max(high, other.height(px, py))
      return high / scale
    }
    const mesh = surface(n, elastic())
    const polygon = outline(n)
    let elevation = 0,
      anchor = 0
    if (candidates.length) {
      for (let i = 0; i <= 12; i++)
        for (let j = 0; j <= 12; j++) {
          const [x, y, z] = mesh.at((w * i) / 12, (h * j) / 12)
          elevation = Math.max(elevation, below(x, y) - z)
          if ((h * j) / 12 <= mesh.fixed) anchor = Math.max(anchor, below(x, y))
          if (j === 0) anchor = Math.max(anchor, below(x, mesh.fixed))
        }
    }
    const support = { elevation, anchor, below }
    let shape: ReturnType<typeof solveShell> | null = null
    const thickness = settings(n).thickness
    function height(x: number, y: number) {
      const u = ((x - cx) * c + (y - cy) * s) / scale + w / 2,
        v = ((y - cy) * c - (x - cx) * s) / scale + h / 2
      if (u < 0 || v < 0 || u > w || v > h) return 0
      let inside = false
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [ax, ay] = polygon[i],
          [bx, by] = polygon[j]
        if (ay > v !== by > v && u < ((bx - ax) * (v - ay)) / (by - ay) + ax) inside = !inside
      }
      if (!inside) return 0
      // Only evaluate overlapping layers. The projected nodes already
      // include support, so querying them must not recurse down the stack.
      if (shape === null) shape = solveShell(n, mesh, support)
      return ((shape?.sample ?? mesh.at)(u, v)[2] + (shape?.height ?? elevation) + thickness) * scale
    }
    if (!n.fallen) {
      const layer = { left: cx - rx, right: cx + rx, top: cy - ry, bottom: cy + ry, height }
      visit(layer.left, layer.right, layer.top, layer.bottom, (key) => {
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key)!.push(layer)
      })
    }
    return support
  })
}
