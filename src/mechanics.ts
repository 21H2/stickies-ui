import type { Settings } from './settings.ts'

// Directional Kirchhoff–Love rigidity d⊗d : D : d⊗d. The stock value is
// the transverse rigidity. Assume a common thickness and Poisson ratio .28.
export function rigidity(base: number, t: Settings, dx: number, dy: number) {
  const a = (t.fiberAngle * Math.PI) / 180
  const u = (dx * Math.cos(a) + dy * Math.sin(a)) ** 2
  const v = (dy * Math.cos(a) - dx * Math.sin(a)) ** 2
  const ratio = Math.max(0.2, t.anisotropy)
  const D12 = 0.28,
    D66 = 0.36 * Math.sqrt(ratio)
  return (base * (ratio * u * u + 2 * (D12 + 2 * D66) * u * v + v * v)) / Math.max(0.05, t.bending)
}

// Exact transition of x'' + 2ζω x' + ω² x = 0, including critical damping.
export function spring(x: number, v: number, omega: number, zeta: number, dt: number) {
  const a = omega * zeta
  const d = a * a - omega * omega
  let c, s
  if (Math.abs(d) < 1e-8) {
    c = Math.exp(-a * dt)
    s = dt * c
  } else if (d > 0) {
    const b = Math.sqrt(d)
    const slow = Math.exp((-a + b) * dt),
      fast = Math.exp((-a - b) * dt)
    c = (slow + fast) / 2
    s = (slow - fast) / (2 * b)
  } else {
    const b = Math.sqrt(-d),
      decay = Math.exp(-a * dt)
    c = decay * Math.cos(b * dt)
    s = (decay * Math.sin(b * dt)) / b
  }
  return [c * x + s * (v + a * x), c * v - s * (omega * omega * x + a * v)]
}

// One internal variable for delayed recovery, one for irreversible set.
// Bend and yield are integrated curvature (radians) over the active strip.
export function remember(state: { creep: number; plastic: number }, bend: number, dt: number, t: Settings) {
  const delta = bend - state.plastic
  const excess = Math.max(0, Math.abs(delta) - t.yieldAngle)
  state.plastic = Math.min(0.55, state.plastic + Math.sign(delta) * excess * -Math.expm1(-dt * 0.55))
  state.creep +=
    (t.memory * Math.max(0, bend - state.plastic) - state.creep) *
    -Math.expm1(-dt / (bend > 0.1 ? 0.46 : 1.15))
}

// Bilinear traction-separation envelope. Area under the curve is Gc.
// Unloading follows the secant from the largest previous opening.
export function cohesive(opening: number, peakOpening: number, gc: number, critical = 1) {
  const peak = 0.24 * critical
  const d = Math.max(0, opening, peakOpening)
  const damage = d <= peak ? 0 : d >= critical ? 1 : (critical * (d - peak)) / (d * (critical - peak))
  const stiffness = (2 * gc) / (critical * peak)
  const traction = stiffness * (1 - damage) * Math.max(0, opening)
  const work =
    d <= peak
      ? 0.5 * stiffness * d * d
      : gc * (1 - Math.max(0, critical - d) ** 2 / (critical * (critical - peak)))
  return { damage, traction, work }
}

// Force per width P from G = P(1-cos θ) + P²/(2Et).
export function kendall(gc: number, cosTheta: number, extensional: number) {
  const a = 1 - Math.max(-1, Math.min(1, cosTheta))
  return gc <= 0 ? 0 : (2 * gc) / (a + Math.sqrt(a * a + (2 * gc) / extensional))
}
