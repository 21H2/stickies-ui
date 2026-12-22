import { rigidity } from './mechanics.ts'
import { settings, variation } from './settings.ts'
import { surface, stock } from './sheet.ts'
import type { Note } from './model.ts'
import type { Support } from './stack.ts'

type Mesh = ReturnType<typeof surface>
export type ContactPoint = { vertex: number; time: number; load: number; stuck: boolean }
export type ShellState = {
  points: Float64Array
  gaps: Float64Array
  contacts: ContactPoint[]
  x: number
  y: number
  format: string
}

// Exact time of impact of a segment against a linearly moving support plane.
// Gaps are relative heights, so the same test handles moving sheets.
export function impact(before: number, after: number) {
  if (after > 0) return Infinity
  return before <= 0 ? 0 : before / (before - after)
}

// Orthogonal Procrustes projection of a 3×2 deformation gradient F onto
// the Stiefel manifold, R = F(FᵀF)^(-1/2). One local step per right triangle.
function project(
  p: Float64Array,
  rhs: Float64Array,
  diag: Float64Array,
  i: number,
  j: number,
  k: number,
  h: number,
  v: number,
) {
  let a = 0,
    b = 0,
    c = 0
  for (let u = 0; u < 3; u++) {
    const x = (p[j + u] - p[i + u]) / h,
      y = (p[k + u] - p[i + u]) / v
    a += x * x
    b += x * y
    c += y * y
  }
  const s = Math.sqrt(Math.max(1e-12, a * c - b * b))
  const inv = 1 / (s * Math.sqrt(a + c + 2 * s))
  for (let u = 0; u < 3; u++) {
    const x = (p[j + u] - p[i + u]) / h,
      y = (p[k + u] - p[i + u]) / v
    const ex = h * ((c + s) * x - b * y) * inv,
      ey = v * ((a + s) * y - b * x) * inv
    rhs[i + u] += p[j + u] - ex + p[k + u] - ey
    rhs[j + u] += p[i + u] + ex
    rhs[k + u] += p[i + u] + ey
  }
  diag[i / 3] += 2
  diag[j / 3]++
  diag[k / 3]++
}

// A coarse residual field over the developable solution. Keeping the two
// separate preserves the analytic fold, even when its radius is sub-cell.
export function solveShell(
  n: Note,
  mesh: Mesh,
  support?: Support,
  prev?: ShellState,
  dt = 1 / 60,
  resolution: 8 | 16 = 16,
) {
  const { w, h, fixed } = mesh
  const t = settings(n),
    seed = variation(n)
  const cols = resolution,
    rows = resolution,
    stride = cols + 1,
    count = stride * (rows + 1)
  const dx = w / cols,
    dy = (h - fixed) / rows
  if (dy < 0.01 || mesh.fold || !n.depth || !n.physics || (!t.humidity && !support?.elevation)) return
  const p = new Float64Array(3 * count),
    base = p.slice(),
    goal = p.slice(),
    rhs = p.slice()
  const diag = new Float64Array(count),
    gaps = diag.slice(),
    lambda = new Float64Array(count * 2)
  const height = support?.anchor ?? support?.elevation ?? 0
  const floor = (x: number, y: number) => (support?.below(x, y) ?? 0) - height
  const humid = t.humidity * (n.material === 'Transparent' ? 0.08 : n.material === 'Kraft' ? 0.65 : 1)
  for (let j = 0, i = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++, i += 3) {
      const x = k * dx,
        y = fixed + j * dy
      const v = mesh.at(x, y)
      for (let a = 0; a < 3; a++) base[i + a] = goal[i + a] = v[a]
      const edge = Math.min(x, w - x, h - y)
      const waves =
        Math.sin(x * 0.087 + y * 0.095 + seed * 18) + 0.42 * Math.cos(x * 0.183 - y * 0.127 + seed * 11)
      goal[i + 2] += humid * (1.48 + waves) * Math.exp(-edge / 18) * Math.min(1, j / 3)
    }
  p.set(goal)
  const D = stock[n.material][1]
  const compliance = [rigidity(D, t, 1, 0), rigidity(D, t, 0, 1)].map((d) => 0.0016 / d / (60 * dt) ** 2)
  const weight = (i: number) => (i < stride ? 0 : 1)
  // XPBD projection of the second differences of normal displacement.
  // Energy 1/2 D |κ-κ_rest|². Multipliers persist across solver iterations.
  function hinge(i: number, step: number, axis: number) {
    const a = 3 * (i - step) + 2,
      b = 3 * i + 2,
      c = 3 * (i + step) + 2
    const C = p[a] - 2 * p[b] + p[c] - (base[a] - 2 * base[b] + base[c])
    const key = 2 * i + axis,
      alpha = compliance[axis],
      wa = weight(i - step)
    const dl = (-C - alpha * lambda[key]) / (wa + 5 + alpha)
    lambda[key] += dl
    p[a] += wa * dl
    p[b] -= 2 * dl
    p[c] += dl
  }
  const contacts: ContactPoint[] = []
  const old = prev?.format === n.format && prev.gaps.length === count ? prev : undefined
  const mu = { Glass: 0.36, Wall: 0.58, Wood: 0.49, Fabric: 0.72 }[n.surface]
  const angle = (n.angle * Math.PI) / 180,
    cs = Math.cos(angle),
    sn = Math.sin(angle)
  const mx = old ? (n.x - old.x) / n.scale : 0,
    my = old ? (n.y - old.y) / n.scale : 0
  const tether = 1.6 + 120 * t.stretch
  for (let iter = 0; iter < 5; iter++) {
    diag.fill(tether)
    for (let a = 0; a < p.length; a++) rhs[a] = goal[a] * tether
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < cols; k++) {
        const a = (j * stride + k) * 3,
          b = a + 3 * stride
        project(p, rhs, diag, a, a + 3, b, dx, dy)
        project(p, rhs, diag, b + 3, b, a + 3, -dx, -dy)
      }
    // Damped Jacobi step of the global projective dynamics solve.
    for (let a = 3 * stride; a < p.length; a++) p[a] += 0.8 * (rhs[a] / diag[Math.floor(a / 3)] - p[a])
    for (let i = stride; i < count; i++) {
      if (i % stride > 0 && i % stride < cols) hinge(i, 1, 0)
      if (i < count - stride) hinge(i, stride, 1)
    }
    for (let i = stride; i < count; i++) {
      const a = i * 3
      const gap = p[a + 2] - floor(p[a], p[a + 1])
      const time = impact(old?.gaps[i] ?? 0, gap)
      gaps[i] = Math.max(0, gap)
      if (time === Infinity) continue
      let stuck = false
      if (old) {
        const u = (p[a] - old.points[a] + mx * cs + my * sn) * (1 - time)
        const v = (p[a + 1] - old.points[a + 1] + my * cs - mx * sn) * (1 - time)
        const slip = Math.hypot(u, v)
        stuck = slip <= -mu * gap
        const f = stuck ? 1 : (-0.74 * mu * gap) / slip
        p[a] -= f * u
        p[a + 1] -= f * v
      }
      p[a + 2] = Math.max(p[a + 2], floor(p[a], p[a + 1]))
      if (iter === 4) contacts.push({ vertex: i, time, load: -gap, stuck })
    }
  }
  function displace(x: number, y: number, v: number[]) {
    if (y <= fixed) return v
    const u = x / dx,
      b = (y - fixed) / dy
    const i = Math.min(cols - 1, Math.max(0, Math.floor(u))),
      j = Math.min(rows - 1, Math.max(0, Math.floor(b)))
    const a = (i + j * stride) * 3
    for (let k = 0; k < 3; k++) {
      const l = a + k,
        r = l + 3 * stride
      const top = (p[l] - base[l]) * (1 - u + i) + (p[l + 3] - base[l + 3]) * (u - i)
      const bottom = (p[r] - base[r]) * (1 - u + i) + (p[r + 3] - base[r + 3]) * (u - i)
      v[k] += top * (1 - b + j) + bottom * (b - j)
    }
    return v
  }
  const sample = (x: number, y: number) => displace(x, y, mesh.at(x, y))
  function at(x: number, y: number) {
    const v = sample(x, y)
    if (y > fixed) v[2] = Math.max(v[2], floor(v[0], v[1]))
    return v
  }
  return {
    at,
    sample,
    displace,
    height,
    state: { points: p, gaps, contacts, x: n.x, y: n.y, format: n.format },
  }
}
