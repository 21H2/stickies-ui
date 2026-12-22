import test from 'node:test'
import assert from 'node:assert/strict'
import { createNote } from '../src/model.ts'
import { defaults } from '../src/settings.ts'
import { motion, pullEdge } from '../src/physics.ts'
import { surface, pullCorner } from '../src/sheet.ts'
import { impact, solveShell } from '../src/shell.ts'
import { materialPoint } from '../src/contact.ts'
import { stack } from '../src/stack.ts'
import { spring, rigidity, remember, cohesive, kendall } from '../src/mechanics.ts'
import { compareImages, fitPaper } from '../src/calibration.ts'
import { bakeVisibility } from '../src/visibility.ts'

const near = (a, b, e = 1e-7) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`)
test('spring preserves velocity across substeps in all damping regimes', () => {
  for (const damping of [0.3, 1, 1.8]) {
    const [x, v] = spring(1, 3, 14, damping, 0.12)
    const [u, w] = spring(...spring(1, 3, 14, damping, 0.05), 14, damping, 0.07)
    near(x, u)
    near(v, w)
  }
})
test('rotating the fiber direction swaps both principal rigidities', () => {
  const r = { ...defaults, fiberAngle: 90 }
  near(rigidity(1, r, 1, 0), rigidity(1, defaults, 0, 1))
  near(rigidity(1, r, 0, 1), defaults.anisotropy)
  assert.ok(
    pullEdge(createNote(), [0, 1], 20).threshold < pullEdge(createNote({ paper: r }), [0, 1], 20).threshold,
  )
})
test('sub-yield bends recover while an overload leaves permanent set', () => {
  const m = motion()
  remember(m, 0.4, 1, defaults)
  assert.ok(m.creep > 0)
  near(m.plastic, 0)
  remember(m, 2.55, 1, defaults)
  const residual = m.plastic
  assert.ok(residual > 0)
  remember(m, 0, 20, defaults)
  near(m.creep, 0)
  near(m.plastic, residual)
})
test('cohesive work matches traction and unloading retains damage', () => {
  const gc = 42
  let area = 0
  for (let i = 0; i < 1000; i++) area += cohesive((i + 0.5) / 1000, 0, gc).traction / 1000
  near(area, gc)
  near(cohesive(1, 1, gc).work, gc)
  assert.ok(cohesive(0.15, 0.8, gc).traction < cohesive(0.15, 0, gc).traction)
  near(cohesive(0.15, 1, gc).traction, 0)
  const p = kendall(gc, -0.65, 1e5)
  near(p * 1.65 + (p * p) / 2e5, gc)
  const n = createNote()
  let last = 1
  for (let i = 0; i <= 120; i++) {
    const next = pullEdge(n, [0, 1], i).remaining
    assert.ok(next <= last)
    last = next
  }
  near(last, 0)
})
test('inverse projection selects the turned-over tip above the base', () => {
  const n = createNote(),
    m = motion()
  pullCorner(m, n, 195, 139)
  const { at, w, h } = surface(n, m)
  const p = at(w - 2, h - 2)
  const [u, v] = materialPoint(at, w, h, p[0], p[1])
  near(u, w - 2, 0.03)
  near(v, h - 2, 0.03)
})
test('shell pins the strip and resolves swept supports, static and kinetic friction', () => {
  near(impact(8, -2), 0.8)
  assert.equal(impact(-2, 5), Infinity)
  const n = createNote({ curl: 0, paper: { humidity: 0.65 } })
  const mesh = surface(n, motion())
  const plane = { elevation: 12, anchor: 0, below: (_, y) => (y > 100 ? 12 : 0) }
  const first = solveShell(n, mesh, plane)
  assert.equal(first.at(30, mesh.fixed)[2], 0)
  const next = solveShell(n, mesh, plane, first.state)
  assert.ok(next.state.contacts.some((c) => c.stuck))
  const dragged = solveShell({ ...n, x: 30 }, mesh, plane, first.state)
  assert.ok(dragged.state.contacts.some((c) => !c.stuck))
  for (let y = 0; y <= 280; y += 7)
    for (let x = 0; x <= 280; x += 7) {
      const p = dragged.at(x, y)
      assert.ok(p.every(Number.isFinite))
      assert.ok(p[2] >= plane.below(...p))
    }
})
test('spatial hash includes rotated neighbors and ignores fallen sheets', () => {
  const lower = createNote({ angle: 15, x: -30, y: -20 })
  const upper = createNote()
  assert.ok(stack([lower, upper])[1].below(100, 100) > 0)
  assert.equal(stack([{ ...lower, fallen: true }, upper])[1].below(100, 100), 0)
  assert.equal(stack([lower, { ...upper, x: 400 }])[1].elevation, 0)
})
test('ambient visibility is unity for planar stock and changes under a curl', async () => {
  const n = createNote({ curl: 0, paper: { humidity: 0, lift: 0 } })
  const flat = await bakeVisibility(n, 'cpu')
  assert.ok(flat.values.every((v) => v === 1))
  const curled = await bakeVisibility({ ...n, curl: 55, paper: {} }, 'cpu')
  assert.ok(Math.min(...curled.values) < 0.85)
})
test('linear and perceptual errors agree on identical images and fitting improves a synthetic target', async () => {
  const image = (t) => ({
    width: 1,
    height: 1,
    data: Uint8ClampedArray.from([150 * t.exposure, 80, 40, 255]),
  })
  const target = image({ ...defaults, exposure: 0.68 })
  const s = compareImages(target, target)
  near(s.ssim, 1)
  near(s.oklab, 0)
  near(s.rmse, 0)
  const { before, after, paper } = await fitPaper(target, defaults, image)
  assert.ok(before.loss > after.loss)
  near(after.loss, 0)
  near(paper.exposure, 0.68)
})
