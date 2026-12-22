import { formats } from './model.ts'
import type { Note } from './model.ts'

export type Direction = readonly [number, number]
export type Fold = {
  dx: number
  dy: number
  front: number
  angle: number
  radius: number
  strain?: number
  recovery?: number
  source?: (x: number, y: number) => number[]
  initial?: (x: number, y: number) => number[]
  initialMix?: number
}

export const contact = (n: Note) => n.contact ?? 1

/** Boundary vertices in material coordinates, including the die-cut edges. */
export function outline(n: Note): Direction[] {
  const [w, h] = formats[n.format]
  if (n.format === 'Bookmark')
    return [
      [0, 0],
      [w, 0],
      [w, h],
      [w / 2, h * 0.89],
      [0, h],
    ]
  if (n.format === 'Flag')
    return [
      [0, 0],
      [w, 0],
      [w * 0.91, h / 2],
      [w, h],
      [0, h],
    ]
  if (n.format === 'Divider')
    return [
      [0, 29],
      [16, 29],
      [25, 0],
      [116, 0],
      [125, 29],
      [w, 29],
      [w, h],
      [0, h],
    ]
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ]
}

export function edgeAt(
  n: Note,
  x: number,
  y: number,
  reach: number,
  project?: (x: number, y: number) => number[],
): Direction | null {
  const points = outline(n)
  let nearest = reach,
    result: Direction | null = null
  function direction(i: number) {
    const [x0, y0] = points[i],
      [x1, y1] = points[(i + 1) % points.length]
    const l = Math.hypot(x1 - x0, y1 - y0)
    return [(y0 - y1) / l, (x1 - x0) / l]
  }
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i],
      [bx, by] = points[(i + 1) % points.length]
    const [dx, dy] = direction(i)
    // Project the actual curved edge under wind or a resting curl.
    const slices = project ? 12 : 1
    let last = project ? project(ax, ay) : [ax, ay]
    for (let j = 1; j <= slices; j++) {
      const u = ax + ((bx - ax) * j) / slices,
        v = ay + ((by - ay) * j) / slices
      const end = project ? project(u, v) : [u, v]
      const ex = end[0] - last[0],
        ey = end[1] - last[1]
      const f = Math.max(0, Math.min(1, ((x - last[0]) * ex + (y - last[1]) * ey) / (ex * ex + ey * ey || 1)))
      const distance = Math.hypot(last[0] + f * ex - x, last[1] + f * ey - y)
      if (distance <= nearest) {
        nearest = distance
        result = [dx, dy]
      }
      last = end
    }
  }
  if (!result) return null
  let closest = reach * 1.8
  for (let i = 0; i < points.length; i++) {
    const [a, b] = points[i]
    const [u, v] = project ? project(a, b) : [a, b]
    const d = Math.hypot(x - u, y - v)
    if (d >= closest) continue
    closest = d
    const [px, py] = direction((i + points.length - 1) % points.length)
    const [qx, qy] = direction(i)
    const len = Math.hypot(px + qx, py + qy)
    if (len > 0.01) result = [(px + qx) / len, (py + qy) / len]
  }
  return result
}

export function strip(n: Note, [dx, dy]: Direction) {
  const [w, h] = formats[n.format]
  const depth = (h * n.coverage) / 100
  const start = Math.max(0, -dy) * (h - depth)
  const a = w * Math.abs(dx),
    b = depth * Math.abs(dy)
  const end = start + a + b
  // CDF of the projection of the rectangular glue band onto the pull axis.
  // The diagonal front meets only a small part of the glue at a corner.
  function released(front: number) {
    const t = front - start
    if (t <= 0) return 0
    if (t >= a + b) return 1
    if (Math.min(a, b) < 1e-6) return t / (a + b)
    const square = (v: number) => Math.max(0, v) ** 2
    return Math.min(1, Math.max(0, (t * t - square(t - a) - square(t - b)) / (2 * a * b)))
  }
  function frontAt(amount: number) {
    if (amount <= 0) return start
    if (amount >= 1) return end
    const r = Math.min(amount, 1 - amount)
    const x = r * Math.max(a, b) + Math.min(a, b) * 0.5
    const distance = x < Math.min(a, b) ? Math.sqrt(2 * a * b * r) : x
    return amount < 0.5 ? start + distance : end - distance
  }
  return { start, end, released, frontAt }
}

/** Signed distance to the moving crease, positive on the lifted side. */
export function distanceFromFront(f: Fold, w: number, h: number, x: number, y: number) {
  return f.front - f.dx * (x - (f.dx < 0 ? w : 0)) - f.dy * (y - (f.dy < 0 ? h : 0))
}
export function rolledPoint(f: Fold, w: number, h: number, x: number, y: number) {
  const d = distanceFromFront(f, w, h, x, y)
  if (d <= 0 || f.angle <= 0) return [x, y, 0, 0, 0, 1]
  const length = d * (1 + (f.strain ?? 0))
  const theta = Math.min(f.angle, length / f.radius)
  const straight = length - f.radius * theta
  const c = Math.cos(theta),
    s = Math.sin(theta)
  const shift = d - (f.radius * s + straight * c)
  const z = f.radius * (1 - c) + straight * s
  return [x + shift * f.dx, y + shift * f.dy, z, f.dx * s, f.dy * s, c]
}
export function restFold(n: Note): Fold | null {
  if (n.back || n.fallen || contact(n) >= 1 || !n.physics) return null
  const [dx, dy] = n.peelFrom ?? [0, 1]
  const remaining = contact(n)
  const front = strip(n, [dx, dy]).frontAt(1 - remaining)
  const angle = (0.19 + 0.3 * remaining) * Math.min(1, (1 - remaining) * 8)
  return { front, dx, dy, angle, radius: Math.max(16, front * 1.5) }
}

/** Find the frontmost preimage of a screen point. Seed Newton with a
 * coarse grid so that a turned-over flap can win over the sheet below. */
export function materialPoint(
  at: (x: number, y: number) => number[],
  w: number,
  h: number,
  x: number,
  y: number,
) {
  const bound = (v: number, max: number) => Math.min(max, Math.max(0, v))
  let best = [x, y],
    depth = -Infinity
  function solve(u: number, v: number) {
    for (let i = 0; i < 10; i++) {
      const p = at(u, v),
        dx = x - p[0],
        dy = y - p[1]
      if (dx * dx + dy * dy < 0.0004) {
        if (p[2] > depth) {
          best = [u, v]
          depth = p[2]
        }
        break
      }
      const du = u < w - 0.02 ? 0.01 : -0.01,
        dv = v < h - 0.02 ? 0.01 : -0.01
      const q = at(u + du, v),
        r = at(u, v + dv)
      const a = (q[0] - p[0]) / du,
        b = (q[1] - p[1]) / du,
        c = (r[0] - p[0]) / dv,
        d = (r[1] - p[1]) / dv
      const det = a * d - b * c
      if (Math.abs(det) < 1e-6) break
      u = bound(u + (d * dx - c * dy) / det, w)
      v = bound(v + (a * dy - b * dx) / det, h)
    }
  }
  solve(bound(x, w), bound(y, h))
  for (let j = 0; j <= 8; j++)
    for (let i = 0; i <= 8; i++) {
      const u = (i * w) / 8,
        v = (j * h) / 8,
        p = at(u, v)
      if (p[2] > depth - 0.01 && Math.hypot(p[0] - x, p[1] - y) < Math.max(w, h) / 6) solve(u, v)
    }
  return best
}

// Resolve the roll in material space from the captured point to the current
// pointer. The adhesive model supplies the available length. The crease can
// pivot anywhere along the edge, including on long, narrow stock.
export function guideFold(n: Note, fold: Fold, u: number, v: number, x: number, y: number) {
  const [w, h] = formats[n.format]
  const distance = Math.hypot(x - u, y - v)
  if (distance < 0.01) return fold
  const dx = (x - u) / distance,
    dy = (y - v) / distance
  const inset = dx * (u - (dx < 0 ? w : 0)) + dy * (v - (dy < 0 ? h : 0))
  const available = Math.max(
    0,
    fold.front - (fold.dx * (u - (fold.dx < 0 ? w : 0)) + fold.dy * (v - (fold.dy < 0 ? h : 0))),
  )
  const length = Math.max(distance * 0.8, available)
  const radius = Math.max(0.001, Math.min(fold.radius, length * 0.235))
  const arc = length * (1 + (fold.strain ?? 0))
  let low = 0,
    high = Math.min(Math.PI - 0.05, arc / radius)
  for (let i = 0; i < 15; i++) {
    const angle = 0.5 * (low + high)
    const travel = length - radius * Math.sin(angle) - (arc - radius * angle) * Math.cos(angle)
    if (travel < distance) low = angle
    else high = angle
  }
  return { ...fold, dx, dy, front: inset + length, radius, angle: (high + low) * 0.5 }
}
