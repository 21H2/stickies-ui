import type { Grasp } from './grasp.ts'
import { cohesive, kendall, rigidity } from './mechanics.ts'
import { elastic, bend, stock } from './sheet.ts'
import { contact, strip } from './contact.ts'
import type { Direction, Fold } from './contact.ts'
import { settings } from './settings.ts'
import { formats } from './model.ts'
import type { Note } from './model.ts'

const grip = { Glass: 1, Wood: 0.84, Wall: 0.74, Fabric: 0.42 }
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
function tack(n: Note) {
  const wear = 0.22 + 0.78 * Math.exp(-n.cycles * 0.06)
  return clamp((n.tack / 100) * grip[n.surface] * wear * Math.sqrt(n.coverage / 20), 0, 1)
}
export function adhesion(n: Note) {
  return tack(n) * contact(n)
}
export function lifetime(n: Note) {
  if (!n.physics || n.attachment !== 'None' || n.back || contact(n) === 0) return Infinity
  const strength = adhesion(n)
  if (strength === 0) return 0
  if (!n.lifetime) return Infinity
  return (n.lifetime * strength) / (1 + 0.8 * (n.wind / 100) ** 2)
}

export function motion() {
  return {
    ...elastic(),
    grip: undefined as Grasp | undefined,
    time: 0,
    trail: 0,
    damage: 0,
    dropping: false,
    releasing: false,
    y: 0,
    vy: 0,
    x: 0,
    vx: 0,
    angle: 0,
    spin: 0,
    roll: 0,
    omega: 0,
    fallTime: 0,
  }
}
export type Motion = ReturnType<typeof motion>
/** dt in seconds. Incremental release, followed by gravity and aerodynamic drag. */
export function advance(m: Motion, n: Note, dt: number, phase = 0, held = false) {
  const t = (m.time += dt) + phase
  const wind = n.wind / 100
  const air = wind * (2.48 + 1.15 * Math.sin(t * 3.2) + 0.52 * Math.sin(t * 6.7) + 0.4 * Math.sin(t * 12.3))
  if (!m.dropping) {
    const duration = lifetime(n)
    if (!held && duration !== Infinity) m.damage = duration === 0 ? 1 : m.damage + dt / duration
    if (m.damage >= 1) m.releasing = true
    m.peel = m.releasing ? Math.min(1, m.peel + dt * 3.65) : clamp((m.damage - 0.82) / 0.2, 0, 0.9)
    m.trail *= Math.exp(-dt * 15)
    bend(m, n, dt, air + m.peel * 2.5 + m.trail, held, false)
    if (m.peel === 1) {
      m.dropping = true
      m.vx = wind * 80
      m.vy = 18
      m.omega = 1.3 + m.q
      m.spin = 0.62
    }
  } else {
    m.fallTime += dt
    // Relative air speed projected onto the face and tangent. Units here
    // use a scene scale of 180 screen pixels per metre for the fall.
    const pitch = m.roll + m.q * 0.55
    const normal = Math.sin(pitch),
      tangent = Math.cos(pitch)
    const speed = m.vy / 180
    const pressure = (0.5 * 1.2 * speed * Math.abs(speed)) / stock[n.material][0]
    m.vy += 180 * (9.81 - pressure * (0.095 + 1.13 * Math.abs(normal) ** 3)) * dt
    m.vx += (air * 165 - 145 * normal * tangent * pressure - m.vx * 2.6) * dt
    m.omega += (pressure * 0.85 * normal * tangent - 3.6 * m.omega - 10 * m.roll) * dt
    m.roll += m.omega * dt
    m.spin += (0.6 * air - 0.7 * m.spin - 0.006 * m.vx) * dt
    m.angle += (m.spin * dt * 180) / Math.PI
    m.x += m.vx * dt
    m.y += m.vy * dt
    bend(m, n, dt, -speed * normal * 0.32, false, true)
  }
}

/** Quasi-static peel. Pointer travel supplies bending displacement plus
 * work against the portion of adhesive swept by the moving peel front. */
export function pullEdge(n: Note, from: Direction, travel: number, speed = 0, cosine = 1) {
  const [w, h] = formats[n.format]
  const [dx, dy] = from
  const band = strip(n, from)
  const bonded = contact(n)
  const initial = bonded < 1 ? band.frontAt(1 - bonded) : 0
  const grip = tack(n)
  const compliance = settings(n)
  const flex = Math.pow(rigidity(stock[n.material][1], compliance, dx, dy) / 0.00016, 0.23)
  // Project the direction onto a bounded peel angle. Convert the energy
  // release rate (J/m²) to line force, normalized to the 180° case.
  const Et = 1.8e5 * flex * flex
  const gc = 48 * grip
  const force = kendall(gc, -clamp(cosine, 0.05, 1), Et)
  const angleLoad = grip ? force / kendall(gc, -1, Et) : 0
  const rate = 1 + 0.065 * Math.log1p(clamp(speed, 0, 2000) / 360)
  const freeCost = 0.84 + 0.06 * flex
  const resistance = grip * angleLoad * rate * (0.17 * Math.min(w, h) + (0.115 * w * n.coverage) / 20)
  const fastener = { None: 0, Clip: 16, Tape: 27, Pin: 42 }[n.attachment]
  function cost(front: number) {
    const sweep = Math.max(0, band.released(front) - (1 - bonded))
    const tension = Math.min(
      1,
      Math.max(0, front - Math.max(initial, band.start)) /
        Math.min(38, Math.max(1, band.end - Math.max(initial, band.start))),
    )
    const free = Math.max(0, Math.min(front, band.start) - initial)
    return (
      free * freeCost +
      (front - initial - free) * (0.42 + 0.075 * flex) +
      resistance * sweep +
      cohesive(tension, tension, grip * 17).work +
      tension * fastener
    )
  }
  let lo = initial,
    hi = band.end
  const threshold = cost(hi)
  if (travel >= threshold) lo = hi
  else
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) * 0.5
      if (cost(mid) > travel) hi = mid
      else lo = mid
    }
  const remaining = Math.min(bonded, 1 - band.released(lo))
  // Match the projected displacement to the hand on the free part.
  // As the grip loads up the front lags behind and the flap bends more.
  const radius = Math.min((15 * flex + lo * 0.235) * compliance.radius, Math.max(2, lo * 0.335))
  const target = Math.min(0.88 * lo + 6, travel + initial * 0.38)
  let low = 0,
    high = Math.min(2.72, lo / radius)
  for (let i = 0; i < 16; i++) {
    const theta = (low + high) * 0.5
    const displacement = lo - radius * Math.sin(theta) - (lo - radius * theta) * Math.cos(theta)
    if (displacement < target) low = theta
    else high = theta
  }
  const fold: Fold = {
    front: lo,
    dx,
    dy,
    radius,
    angle: low,
    strain: compliance.stretch * Math.min(1, travel / 80),
  }
  return { fold, remaining, threshold, force: force * rate }
}

/** Holding pressure and rubbing both increase the bonded area. */
export function pressContact(amount: number, dt: number, pressure: number, sweep: number) {
  return Math.min(1, amount + dt * (1.05 + 1.25 * clamp(pressure, 0, 1)) + sweep * 0.94)
}
