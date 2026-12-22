import test from 'node:test'
import assert from 'node:assert/strict'
import { createNote, formats } from '../src/model.ts'
import { grasp, steer, stepGrasp, placement, carriedSurface } from '../src/grasp.ts'
import { guideFold, rolledPoint } from '../src/contact.ts'
import { elastic, surface } from '../src/sheet.ts'

test('all four edges track angled pulls for landscape, portrait and die-cut formats', () => {
  for (const format of Object.keys(formats)) {
    const n = createNote({ format })
    const [w, h] = formats[format]
    for (const [u, v, dx, dy] of [
      [w * 0.5, 0, 1, 1],
      [w * 0.5, h, 1, -1],
      [0, h * 0.5, 1, -0.25],
      [w, h * 0.5, -1, 0.5],
      [0, h * 0.5, 0, -1],
      [w * 0.5, 0, -1, 0],
    ]) {
      const x = u + dx * 28,
        y = v + dy * 28
      const fold = guideFold(n, { angle: 2, dx, dy, front: 42, radius: 19 }, u, v, x, y)
      const p = rolledPoint(fold, w, h, u, v)
      assert.ok(Math.hypot(p[0] - x, p[1] - y) < 0.02, format)
    }
  }
})
test('the grip remains stationary during swing and returns to rest after placement', () => {
  const n = createNote({ format: 'Wide' })
  const m = surface(n, elastic())
  const g = grasp(62, 156)
  steer(g, 55, -30, 0.03)
  for (let i = 0; i < 22; i++) {
    stepGrasp(g, m.w, m.h, 1 / 60)
    const p = carriedSurface(m, g).at(g.u, g.v)
    assert.ok(Math.hypot(p[0] - g.x, p[1] - g.y) < 1e-5)
  }
  assert.ok(g.lift > 0.95)
  g.held = false
  for (let i = 0; i < 70; i++) stepGrasp(g, m.w, m.h, 1 / 60)
  assert.ok(Math.abs(g.lift) + Math.abs(g.swing) + Math.abs(g.pitch) < 0.0001)
})
test('rotating a scaled note around an off-center hold preserves the grab point', () => {
  const n = createNote({ x: 18, y: 21, format: 'Flag', scale: 1.7, angle: 41 })
  function anchor(note) {
    const a = (note.angle * Math.PI) / 180
    return [
      note.x + note.scale * (-85 * Math.cos(a) + 14 * Math.sin(a)),
      note.y + note.scale * (-85 * Math.sin(a) - 14 * Math.cos(a)),
    ]
  }
  for (const angle of [-810, -180, -67, 12, 90, 280, 900]) {
    const after = placement(n, 27, 23, 37, -90, angle)
    const [u, v] = anchor(n),
      [x, y] = anchor({ ...n, ...after })
    assert.ok(Math.hypot(x - u - 37, y - v + 90) < 1e-6)
  }
})
