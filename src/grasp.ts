import { spring } from './mechanics.ts'
import type { Note } from './model.ts'
import { formats } from './model.ts'
import type { surface } from './sheet.ts'

export function grasp(x: number, y: number, u = x, v = y) {
  return {
    x,
    y,
    u,
    v,
    lift: 0,
    rise: 0,
    swing: 0,
    spin: 0,
    lean: 0,
    leanRate: 0,
    pitch: 0,
    pitchRate: 0,
    vx: 0,
    vy: 0,
    held: true,
  }
}
export type Grasp = ReturnType<typeof grasp>

export function steer(g: Grasp, dx: number, dy: number, dt: number) {
  const f = -Math.expm1(-dt * 24)
  g.vx += (Math.max(-2, Math.min(2, dx / (dt * 850))) - g.vx) * f
  g.vy += (Math.max(-2, Math.min(2, dy / (dt * 850))) - g.vy) * f
}

export function stepGrasp(g: Grasp, w: number, h: number, dt: number) {
  const dx = g.x / w - 0.5,
    dy = g.y / h - 0.5
  const target = g.held ? 1 : 0
  function follow(x: number, v: number, to: number, k: number, zeta: number) {
    const [next, velocity] = spring(x - to, v, k, zeta, dt)
    return [next + to, velocity]
  }
  // The grip is kinematic. The free part lags in the plane, pitches out
  // of plane and swings around the grip according to its lever arm.
  const torque = (0.105 - 0.24 * dy) * g.vx + 0.21 * dx * g.vy - 0.15 * dx
  ;[g.swing, g.spin] = follow(g.swing, g.spin, target * Math.max(-0.29, Math.min(0.29, torque)), 16, 0.54)
  ;[g.lean, g.leanRate] = follow(g.lean, g.leanRate, target * (0.23 * dx + 0.14 * g.vx), 17, 0.62)
  ;[g.pitch, g.pitchRate] = follow(g.pitch, g.pitchRate, target * (0.28 * dy - 0.065 + 0.11 * g.vy), 19, 0.56)
  ;[g.lift, g.rise] = follow(g.lift, g.rise, target, g.held ? 22 : 25, 0.77)
  g.vx *= Math.exp(-dt * 11)
  g.vy *= Math.exp(-dt * 11)
  return (
    Math.abs(g.lift - target) +
      Math.abs(g.rise) * 0.05 +
      Math.abs(g.swing + target * 0.15 * dx) +
      Math.abs(g.spin) * 0.06 +
      Math.abs(g.lean - target * 0.23 * dx) +
      Math.abs(g.pitch - target * (0.28 * dy - 0.065)) +
      0.06 * (Math.abs(g.leanRate) + Math.abs(g.pitchRate)) >
    0.001
  )
}

// World-space translation that preserves the pointer's material anchor
// when the user adds rotation about an off-center grip.
export function placement(n: Note, x: number, y: number, dx: number, dy: number, degrees: number) {
  const [w, h] = formats[n.format]
  const a = (n.angle * Math.PI) / 180,
    b = a + (degrees * Math.PI) / 180
  const c = Math.cos(a) - Math.cos(b),
    s = Math.sin(a) - Math.sin(b)
  return {
    x: n.x + dx + n.scale * ((x - w / 2) * c - (y - h / 2) * s),
    y: n.y + dy + n.scale * ((x - w / 2) * s + (y - h / 2) * c),
    angle: ((((n.angle + degrees + 180) % 360) + 360) % 360) - 180,
  }
}

export function carriedSurface(mesh: ReturnType<typeof surface>, g: Grasp) {
  const { w, h } = mesh
  const anchor = mesh.at(g.u, g.v)
  const gain = Math.max(0, g.lift)
  const pin = g.held ? 1 : Math.min(1, gain)
  const radius = Math.max(w, h)
  const curvature = (0.8 * gain) / radius
  const cx = Math.cos(g.pitch),
    sx = Math.sin(g.pitch)
  const cy = Math.cos(g.lean),
    sy = Math.sin(g.lean)
  // Integrate the tangent along a cylindrical sag, then orient the
  // resulting local frame. Rotate normals with the same frame.
  const at = (x: number, y: number) => {
    const [px, py, pz, nx, ny, nz] = mesh.at(x, y)
    const X = px - anchor[0],
      Y = py - anchor[1],
      Z = pz - anchor[2]
    const theta = curvature * Y
    const c = Math.cos(theta),
      s = Math.sin(theta)
    const along = (curvature > 1e-6 ? s / curvature : Y) + Z * s
    const depth = (curvature > 1e-6 ? (c - 1) / curvature : 0) + Z * c
    const z = along * sx + depth * cx
    const ny1 = ny * c + nz * s,
      nz1 = nz * c - ny * s
    const nz2 = ny1 * sx + nz1 * cx
    return [
      anchor[0] + (g.x - anchor[0]) * pin + X * cy - z * sy,
      anchor[1] + (g.y - anchor[1]) * pin + along * cx - depth * sx,
      anchor[2] + X * sy + z * cy,
      nx * cy - nz2 * sy,
      ny1 * cx - nz1 * sx,
      nx * sy + nz2 * cy,
    ]
  }
  return { ...mesh, at }
}
