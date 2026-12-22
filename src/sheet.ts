import { rigidity as plateRigidity, spring, remember } from './mechanics.ts'
import { settings, variation } from './settings.ts'
import { formats } from './model.ts'
import { restFold, rolledPoint } from './contact.ts'
import type { Fold } from './contact.ts'
import type { Note } from './model.ts'

// SI units. A square spans 76 mm. The other formats use the same scale.
// Effective area density (kg/m²), flexural rigidity per unit width (N m).
export const stock = {
  Paper: [0.08, 0.00016],
  Recycled: [0.096, 0.00023],
  Vellum: [0.067, 0.00011],
  Glossy: [0.116, 0.00032],
  Kraft: [0.125, 0.00044],
  Transparent: [0.06, 0.000065],
} as const
const metre = 0.076 / 280
export const segments = 24
const ds = 1 / segments
const basis = Array.from({ length: segments }, (_, i) => {
  const u = (i + 0.5) * ds
  return [2 * u - u * u, Math.sin(Math.PI * u)]
})
export function elastic() {
  return {
    creep: 0,
    plastic: 0,
    q: 0,
    v: 0,
    r: 0,
    s: 0,
    peel: 0,
    turn: 0,
    turnRate: 0,
    pull: 0,
    axis: Math.PI / 4,
    pullSpeed: 0,
    axisSpeed: 0,
    grabbing: false,
    manual: null as Fold | null,
  }
}
export type Elastic = ReturnType<typeof elastic>
export function dimensions(n: Note, m: Elastic) {
  const [w, h] = formats[n.format]
  const fixed = h * n.coverage * 0.01 * (1 - m.peel)
  const ax = Math.cos(m.axis),
    ay = Math.sin(m.axis)
  const length = Math.max(0, Math.min(w, h) * n.curl * 0.01 * Math.SQRT1_2 + m.pull)
  const arc = n.format === 'Bookmark' || n.format === 'Flag' ? 0 : Math.min(length, (h - fixed) * ay, w * ax)
  const corner = arc / ay,
    across = arc / ax
  // The fold occupies a triangle at the end of the last straight section.
  // Intersecting cylindrical bends would require stretching the sheet.
  const span = Math.max(0, h - fixed - corner)
  return { w, h, fixed, corner, across, span, arc, ax, ay }
}

function roll(arc: number, turn: number) {
  const maxTurn = Math.max(0.01, Math.min(3.1, Math.sqrt(arc / 35) * 2.82 + turn))
  const radius = Math.min(12, (arc / maxTurn) * 0.77)
  return { maxTurn, radius }
}
// Solve inverse cylindrical projection for the fingertip, in paper coordinates.
export function pullCorner(m: Elastic, n: Note, x: number, y: number) {
  const { w, h } = dimensions(n, m)
  const dx = Math.max(0, w - x),
    dy = Math.max(0, h - y)
  const goal = Math.hypot(dx, dy)
  m.axis = goal > 1 ? Math.min(1.38, Math.max(0.19, Math.atan2(dy, dx))) : Math.PI / 4
  let lo = 0,
    hi = Math.min(w, h)
  for (let i = 0; i < 15; i++) {
    const arc = (lo + hi) / 2
    const { maxTurn, radius } = roll(arc, m.turn)
    const projected = radius * Math.sin(maxTurn) + (arc - maxTurn * radius) * Math.cos(maxTurn)
    if (arc - projected < goal) lo = arc
    else hi = arc
  }
  m.pull = lo - Math.min(w, h) * n.curl * 0.01 * Math.SQRT1_2
  m.pullSpeed = m.axisSpeed = 0
  m.grabbing = true
}

/** Two-mode inextensible beam. Integrate virtual work at the center of each
 * section. The tangents determine the coordinates, never the other way round. */
export function bend(m: Elastic, n: Note, dt: number, air: number, held: boolean, free: boolean) {
  const { span, corner } = dimensions(n, m)
  const [rho, base] = stock[n.material]
  const config = settings(n)
  const D = plateRigidity(base, config, 0, 1)
  remember(m, Math.max(0, m.q) + Math.max(0, m.pull) * 0.02, dt, config)
  if (!m.grabbing) {
    const k = 330 * Math.sqrt(D / 0.00016)
    const radial = spring(m.pull, m.pullSpeed, Math.sqrt(k), 0.95 * config.damping, dt)
    const angular = spring(m.axis - Math.PI / 4, m.axisSpeed, Math.sqrt(k), 0.95 * config.damping, dt)
    m.pull = radial[0]
    m.pullSpeed = radial[1]
    m.axis = Math.PI / 4 + angular[0]
    m.axisSpeed = angular[1]
  }
  const L = span * metre
  const drag = 1.2
  const force = 0.5 * drag * air * Math.abs(air)
  const target = Math.min(0.29, force * 0.025) * (n.curl ? 1 : 0)
  const flutter = spring(m.turn - target, m.turnRate, Math.sqrt(160), 0.514 * config.damping, dt)
  m.turn = target + flutter[0]
  m.turnRate = flutter[1]
  if (!n.physics || L < 0.006) {
    m.q = m.r = m.v = m.s = 0
    return
  }
  // q and r are tangent angles in radians. K is the integral of B'ᵀ B'.
  const rigidity = D / L
  let f = -rigidity * ((4 * m.q) / 3 + (4 * m.r) / Math.PI)
  let g = -rigidity * ((4 * m.q) / Math.PI + (Math.PI ** 2 / 2) * m.r)
  let a = 0,
    b = 0,
    c = 0,
    dy = 0,
    dz = 0,
    ey = 0,
    ez = 0
  const dl = L * ds
  for (let i = 0; i <= segments; i++) {
    const tip = i === segments
    const [p, u] = tip ? [1, 0] : basis[i]
    const angle = m.q * p + m.r * u
    const sy = Math.sin(angle),
      cz = Math.cos(angle)
    const dx = tip ? corner * metre : dl
    const jy = -0.5 * dx * sy,
      jz = 0.5 * dx * cz
    dy += jy * p
    dz += jz * p
    ey += jy * u
    ez += jz * u
    const mass = rho * dx
    a += mass * (dy * dy + dz * dz)
    b += mass * (dy * ey + dz * ez)
    c += mass * (ey * ey + ez * ez)
    const normalSpeed = (dz * m.v + ez * m.s) * cz - (dy * m.v + ey * m.s) * sy
    const incident = air * cz - normalSpeed
    const pressure = 0.5 * drag * incident * Math.abs(incident) * dx
    const fy = (free ? 0 : mass * 9.81) - pressure * sy
    const fz = pressure * cz + (held ? 1.1 * dx : 0)
    f += fy * dy + fz * dz
    g += fy * ey + fz * ez
    dy += jy * p
    dz += jz * p
    ey += jy * u
    ez += jz * u
  }
  // Implicit bending stiffness and damping stabilize short, stiff formats.
  const damping = dt * (dt + 0.011 * config.damping) * rigidity
  const decay = 1 + dt * 5 * config.damping
  const rhs1 = a * m.v + b * m.s + dt * f,
    rhs2 = b * m.v + c * m.s + dt * g
  a = a * decay + (damping * 4) / 3
  b = b * decay + (damping * 4) / Math.PI
  c = c * decay + (damping * Math.PI ** 2) / 2
  const det = a * c - b * b
  m.v = (c * rhs1 - b * rhs2) / det
  m.s = (a * rhs2 - b * rhs1) / det
  m.q += m.v * dt
  m.r += m.s * dt
  if (!free) {
    if (m.q < 0) {
      m.q = 0
      m.v = Math.max(0, -m.v * 0.12)
    }
    if (m.r < -0.62 * m.q) {
      m.r = -0.62 * m.q
      m.s = Math.max(m.s, 0)
    }
  }
  if (Math.abs(m.q) > 1.45) {
    m.q = Math.sign(m.q) * 1.45
    m.v = 0
  }
  if (Math.abs(m.r) > 0.55) {
    m.r = Math.sign(m.r) * 0.55
    m.s = 0
  }
}

/** Orthogonal material coordinates. Each section is a rigid rectangle.
 * The corner is wrapped around an oblique cylinder by arc length, followed
 * by a flat flap tangent to that cylinder. The returned z points at the viewer. */
export function surface(
  n: Note,
  m: Elastic,
): ReturnType<typeof dimensions> & {
  at: (x: number, y: number) => number[]
  fold: Fold | null
} {
  const d = dimensions(n, m)
  const { w, h, fixed, span, arc, ax, ay } = d
  const fold = m.manual ?? (m.peel > 0 ? null : restFold(n))
  if (fold) {
    // Ease between the rest geometry and the hand-driven roll at the
    // ends of a gesture. Both are evaluated at the same material point.
    const recovery = fold.recovery ?? 0
    const rest = recovery > 0 && m.manual ? (fold.source ?? surface(n, { ...m, manual: null }).at) : undefined
    const at = (x: number, v: number): number[] => {
      const p = rolledPoint(fold, w, h, x, v)
      if (fold.initial && fold.initialMix) {
        const previous = fold.initial(x, v)
        for (let i = 0; i < 6; i++) p[i] += (previous[i] - p[i]) * fold.initialMix
      }
      if (rest) {
        const q = rest(x, v)
        for (let i = 0; i < 6; i++) p[i] += (q[i] - p[i]) * recovery
        const size = Math.hypot(p[3], p[4], p[5]) || 1
        for (let i = 3; i < 6; i++) p[i] /= size
      }
      return p
    }
    return { ...d, arc: 0, at, fold }
  }
  const config = settings(n)
  const seed = variation(n)
  const pulling = m.grabbing || Math.abs(m.pull) > 0.01
  // Built-in rest curvature is distributed over the free length. It vanishes
  // along the adhesive tangent and the left and right developable patches
  // meet a common terminal plane. The two patches cannot overlap.
  const rest =
    n.depth && !pulling && n.physics
      ? ((0.066 + 0.038 * seed) * config.lift + m.creep + m.plastic) * (1 - m.peel)
      : 0
  const leftSize = Math.min(arc * (0.4 + 0.22 * seed), (w - d.across) * Math.SQRT1_2)
  const step = span / segments
  let y = fixed,
    z = 0
  const stations = basis.map(([p, u], i) => {
    const angle = p * m.q + u * m.r + rest * ((i + 0.5) / segments) ** 2,
      co = Math.cos(angle),
      si = Math.sin(angle)
    const row = { y, z, co, si }
    y += co * step
    z += si * step
    return row
  })
  const C = Math.cos(m.q + rest),
    S = Math.sin(m.q + rest)
  const { maxTurn, radius } = roll(arc, m.turn)
  function at(x: number, v: number) {
    if (v <= fixed) return [x, v, 0, 0, 0, 1]
    if (v < fixed + span) {
      const i = Math.min(segments - 1, Math.floor((v - fixed) / step))
      const row = stations[i],
        a = v - fixed - i * step
      return [x, row.y + row.co * a, row.z + row.si * a, 0, -row.si, row.co]
    }
    let along = v - fixed - span,
      lift = 0,
      nx = 0,
      ny = 0,
      nz = 1
    const s = (x - w) * ax + (v - h) * ay + arc
    const left = (v - h - x) * Math.SQRT1_2 + leftSize
    if (!pulling && (s > 0 || left > 0) && arc > 0) {
      const sign = s > 0 ? 1 : -1
      const r = sign === 1 ? arc : leftSize
      const a = sign === 1 ? ax : Math.SQRT1_2,
        b = sign === 1 ? ay : Math.SQRT1_2
      const distance = sign === 1 ? s : left
      // Isometric cone sector. In polar material coordinates the angular
      // unit tangent and the straight generator stay orthogonal and unit length.
      const line = sign === 1 ? (w - x) * b - (h - v) * a : x * b - (h - v) * a
      const alongLine = r * 3 + line
      const radial = Math.hypot(alongLine, distance)
      const turn = Math.min(
        2.86,
        (((sign === 1 ? 0.042 : 0.031) * r * config.lift) / config.radius) * (0.91 + seed * 0.19) + m.turn,
      )
      const k = Math.min(1, Math.atan(1 / 3) / Math.max(0.001, turn))
      const phi = Math.atan2(distance, alongLine) / k
      const sin = Math.sin(phi),
        diff = 1 - Math.cos(phi),
        c = Math.sqrt(1 - k * k)
      const dl = radial * (1 - k * k * diff) - alongLine,
        ds = radial * k * sin - distance
      x += sign * (a * ds - b * dl)
      along += b * ds + a * dl
      lift = radial * k * c * diff
      const nl = k * c * diff,
        ns = -c * sin
      nx = sign * (a * ns - b * nl)
      ny = b * ns + a * nl
      nz = 1 - c * c * diff
    } else if (s > 0 && radius > 0) {
      const theta = Math.min(s / radius, maxTurn)
      const tail = s - radius * theta
      const sin = Math.sin(theta),
        cos = Math.cos(theta)
      const shift = radius * sin + tail * cos - s
      x += shift * ax
      along += shift * ay
      lift = radius * (1 - cos) + tail * sin
      nx = -sin * ax
      ny = -sin * ay
      nz = cos
    }
    return [x, y + along * C - lift * S, z + along * S + lift * C, nx, ny * C - nz * S, ny * S + nz * C]
  }
  return { ...d, at, fold }
}
