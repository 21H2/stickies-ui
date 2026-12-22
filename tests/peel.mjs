import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { createNote } from '../src/model.ts'
import { pullEdge } from '../src/physics.ts'
const browser = await launch()
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 900 }, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e))
  const n = { ...createNote({ x: 215, y: 175, curl: 0, angle: 0 }), id: 'pull' }
  await p.addInitScript((n) => {
    if (!localStorage.getItem('stickies-playground-v1'))
      localStorage.setItem('stickies-playground-v1', JSON.stringify([n]))
  }, n)
  await p.goto('http://127.0.0.1:5173/?playground')
  const paper = p.locator('.sk-note')
  await paper.waitFor()
  await p.waitForTimeout(400)
  async function point(x, y) {
    const b = await paper.boundingBox()
    return [b.x + (b.width * x) / 280, b.y + (b.height * y) / 280]
  }
  const contact = async () => Number(await paper.getAttribute('data-contact'))
  const hold = async (x, y, time) => {
    await p.mouse.move(...(await point(x, y)))
    await p.mouse.down()
    await p.waitForTimeout(time)
    await p.mouse.up()
  }
  for (const [name, x, y, dx, dy] of [
    ['top', 140, 3, 0, 1],
    ['right', 277, 140, -1, 0],
    ['bottom', 140, 277, 0, -1],
    ['left', 3, 140, 1, 0],
    ['TL', 3, 3, 1, 1],
    ['TR', 277, 3, -1, 1],
    ['BL', 3, 277, 1, -1],
    ['BR', 277, 277, -1, -1],
  ]) {
    const length = Math.hypot(dx, dy)
    const { threshold } = pullEdge(n, [dx / length, dy / length], 0)
    await p.mouse.move(...(await point(x, y)))
    await p.mouse.down()
    const travel =
      (threshold * (name === 'bottom' ? 0.87 : name === 'BL' || name === 'BR' ? 0.76 : 0.57)) / length
    await p.mouse.move(...(await point(x + travel * dx, y + travel * dy)), { steps: 12 })
    const amount = await contact()
    console.log(name, amount)
    if (['top', 'BR', 'right'].includes(name)) await p.screenshot({ path: '/tmp/peel-' + name + '.png' })
    assert.ok(amount > 0 && amount < 1, name + ' partial')
    await p.mouse.up()
    await p.waitForTimeout(380)
    assert.equal(await contact(), amount, 'partial retained')
    await hold(140, 90, 850)
    assert.equal(await contact(), 1, name + ' hold')
  }
  await p.mouse.move(...(await point(140, 5)))
  await p.mouse.down()
  await p.mouse.move(...(await point(140, 196)), { steps: 16 })
  await p.mouse.up()
  assert.equal(await contact(), 1, 'fully peeled note sticks on release')
  await p.waitForTimeout(380)
  await p.screenshot({ path: '/tmp/peel-loose.png' })
  const start = await paper.boundingBox()
  await p.mouse.move(...(await point(140, 140)))
  await p.mouse.down()
  await p.mouse.move(...(await point(197, 170)), { steps: 6 })
  await p.mouse.up()
  assert.equal(await contact(), 1, 'moving places the note')
  assert.ok((await paper.boundingBox()).x > start.x + 40, 'loose moved')
  // Leave a small bond so pressure and rubbing can be tested independently.
  await p.mouse.move(...(await point(140, 4)))
  await p.mouse.down()
  await p.mouse.move(...(await point(140, 57)), { steps: 8 })
  await p.mouse.up()
  assert.ok((await contact()) < 0.45, 'partially peeled again')
  await p.waitForTimeout(380)
  await hold(140, 30, 245)
  assert.ok((await contact()) > 0 && (await contact()) < 1, 'partial press')
  await p.mouse.move(...(await point(40, 29)))
  await p.mouse.down()
  await p.mouse.move(...(await point(260, 29)), { steps: 18 })
  await p.mouse.up()
  assert.equal(await contact(), 1, 'rub')
  console.log('detach, reposition and press OK')
  await p.getByRole('button', { name: 'Undo', exact: true }).click()
  assert.ok((await contact()) < 1, 'undo pressure')
  await p.waitForTimeout(500)
  await p.reload()
  await paper.waitFor()
  assert.ok((await contact()) < 1, 'reload pressure')
  await p.waitForTimeout(400)
  const cdp = await p.context().newCDPSession(p)
  async function touch(type, x, y) {
    const [u, v] = await point(x, y)
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: u, y: v, force: 0.6 }],
    })
  }
  await touch('touchStart', 140, 25)
  await p.waitForTimeout(900)
  await touch('touchEnd', 0, 0)
  assert.equal(await contact(), 1, 'touch pressure')
  await touch('touchStart', 140, 4)
  await touch('touchMove', 140, 50)
  await touch('touchEnd', 0, 0)
  await p.waitForTimeout(300)
  assert.ok((await contact()) < 1, 'touch peel')
  assert.deepEqual(errors, [])
  console.log('undo, reload, touch OK')
} finally {
  await browser.close()
}
