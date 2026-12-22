import test from 'node:test'
import assert from 'node:assert/strict'
import { createNote, formats } from '../src/model.ts'
import { motion, advance, lifetime, adhesion } from '../src/physics.ts'
import { surface, pullCorner, stock, segments } from '../src/sheet.ts'
function run(n, m, seconds) {
  for (let i = 0; i < Math.round(seconds * 180); i++) advance(m, n, 1 / 180)
  return m
}
function near(a, b, tol = 1e-7) {
  assert.ok(Math.abs(a - b) < tol, `${a} expected ${b} ± ${tol}`)
}
const delta = (a, b) => a.slice(0, 3).map((x, i) => x - b[i])
test('Glued rows stay on the wall, free segments keep their length', () => {
  for (const material of Object.keys(stock)) {
    for (const format of Object.keys(formats)) {
      const n = createNote({ wind: 95, material, format, coverage: 23 })
      const m = run(n, motion(), 1.13)
      const { at, w, fixed, span } = surface(n, m)
      for (let x = 0; x <= w; x += 12) {
        assert.deepEqual(at(x, fixed).slice(0, 3), [x, fixed, 0])
      }
      for (let i = 0; i < segments; i++) {
        const y = fixed + (i * span) / segments
        const a = at(0, y),
          b = at(0, y + span / segments),
          c = at(w, y)
        near(Math.hypot(...delta(a, b)), span / segments)
        near(Math.hypot(...delta(a, c)), w)
      }
    }
  }
})
test('Pulled, wind-loaded sheet preserves local lengths and perpendicular axes through the curl', () => {
  const n = createNote({ wind: 100, curl: 14 })
  const m = run(n, motion(), 0.27)
  pullCorner(m, n, 153, 108)
  const { at, w, h } = surface(n, m)
  const eps = 1e-4
  for (let x = 1.27; x < w; x += 5)
    for (let y = 0.23; y < h; y += 4) {
      const p = at(x, y)
      const u = delta(at(x + eps, y), p).map((d) => d / eps)
      const v = delta(at(x, y + eps), p).map((d) => d / eps)
      near(Math.hypot(...u), 1, 1e-5)
      near(Math.hypot(...v), 1, 1e-5)
      near(
        u.reduce((s, d, i) => s + d * v[i], 0),
        0,
        1e-5,
      )
    }
})
test('Corner tracks fingertip, exposes reverse surface, then returns to rest', () => {
  const n = createNote()
  const m = motion()
  pullCorner(m, n, 195, 139)
  const tip = surface(n, m).at(280, 280)
  near(tip[0], 195, 0.05)
  near(tip[1], 139, 0.05)
  assert.ok(tip[5] < 0)
  m.grabbing = false
  run(n, m, 1.6)
  near(m.pull, 0, 0.001)
  near(m.axis, Math.PI / 4, 0.001)
})
test('Stiffer paper deflects less and motion damps when air stops', () => {
  const n = createNote({ wind: 70 })
  const b = run(n, motion(), 0.25)
  const k = run({ ...n, material: 'Kraft' }, motion(), 0.25)
  assert.ok(b.q > k.q && k.q > 0)
  run({ ...n, wind: 0 }, b, 1)
  near(b.q, 0, 0.001)
})
test('Adhesion wears, attachments protect, timed release ends in descent', () => {
  const n = createNote({ tack: 100, coverage: 20, surface: 'Glass', lifetime: 2 })
  near(lifetime(n), 2)
  assert.ok(adhesion({ ...n, cycles: 10 }) < adhesion(n))
  assert.ok(lifetime({ ...n, wind: 90 }) < lifetime(n))
  assert.ok(lifetime({ ...n, coverage: 10 }) < lifetime(n))
  for (const attachment of ['Pin', 'Tape', 'Clip'])
    assert.equal(lifetime({ ...n, attachment }), Infinity)
  const m = run(n, motion(), 1.9)
  assert.ok(!m.dropping && m.peel > 0)
  run(n, m, 1)
  assert.ok(m.dropping && m.y > 50 && m.vy > 0)
})
