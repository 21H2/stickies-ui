import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const p = await b.newPage({ viewport: { width: 1220, height: 850 }, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:5173/?lab&count=10')
  await p.waitForSelector('.sk-rendered')
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(500)
  const note = p.locator('.sk-note').first()
  const bbox = () => note.boundingBox()
  const { x, y, width: w, height: h } = await bbox()
  const A = x + w * 0.35,
    B = y + h * 0.32
  const snapshot = async (name) => {
    if (process.env.PREVIEW) await p.screenshot({ path: '/tmp/' + name + '.png' })
  }
  await snapshot('ten')
  const frames = () => p.evaluate(() => window.paperCounters().frames)
  const initial = await frames()
  await p.mouse.move(A, B)
  await p.mouse.down()
  await p.waitForTimeout(245)
  const hold = await note.locator('.sk-sheet').evaluate((n) => n.style.transform)
  console.log('grip', hold)
  assert.ok(hold.includes('scale(1.0'))
  await p.mouse.move(A + w * 1.12, B + h * 0.81, { steps: 10 })
  await p.waitForTimeout(80)
  console.log('rendered during 10 moves + hold', (await frames()) - initial)
  const grip = async () => note.locator('.sk-grip').boundingBox()
  const verify = async (x, y) => {
    const g = await grip()
    assert.ok(Math.hypot(g.x + g.width / 2 - x, g.y + g.height / 2 - y) < 2)
    assert.ok(
      await p.evaluate(
        ([x, y]) =>
          document.elementFromPoint(x, y)?.closest('.sk-note') === document.querySelector('.sk-held'),
        [x, y],
      ),
    )
  }
  await verify(A + w * 1.12, B + h * 0.81)
  await p.keyboard.press('e')
  await p.mouse.wheel(0, 100)
  await p.waitForTimeout(75)
  await verify(A + w * 1.12, B + h * 0.81)
  const angle = Number(await note.getAttribute('data-rotation'))
  assert.ok(angle > 15)
  await snapshot('carried')
  await p.mouse.up()
  assert.ok((await note.getAttribute('style')).includes('rotate(' + angle + 'deg)'))
  await p.waitForTimeout(800)
  assert.equal(await note.locator('.sk-sheet').evaluate((n) => n.style.transform), '')
  const idle = await frames()
  await p.waitForTimeout(300)
  assert.equal(await frames(), idle)
  await p.getByRole('button', { name: 'Restore layout' }).click()
  await p.getByRole('button', { name: 'Pick & place' }).click()
  await p.mouse.click(A, B)
  assert.ok(await note.evaluate((n) => n.hasAttribute('data-floating')))
  await p.mouse.move(A + 113, B + 43, { steps: 5 })
  await verify(A + 113, B + 43)
  await p.keyboard.press('Escape')
  assert.ok(Math.abs((await bbox()).x - x) < 1)
  await p.mouse.click(A, B)
  await p.mouse.move(A + 110, B + 105, { steps: 6 })
  await p.mouse.click(A + 110, B + 105)
  assert.equal(await p.locator('.sk-held').count(), 0)
  assert.ok(Math.abs((await bbox()).x - x - 110) < 1)
  console.log('click to place and Escape OK')
  await p.getByRole('button', { name: 'Restore layout' }).click()
  await p.getByRole('button', { name: 'Drag', exact: true }).click()
  await p.waitForTimeout(500)
  const cdp = await p.context().newCDPSession(p)
  const touch = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  await touch('touchStart', [A, B])
  await touch('touchMove', [A + 30, B + 20])
  await touch('touchStart', [A + 30, B + 20], [A + 120, B + 20])
  await touch('touchMove', [A + 30, B + 20], [A + 100, B + 90])
  await p.waitForTimeout(100)
  assert.ok(Number(await note.getAttribute('data-rotation')) > 35)
  await touch('touchEnd')
  await p.waitForTimeout(560)
  assert.equal(await p.locator('.sk-held').count(), 0)
  console.log('touch rotate OK')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.reload()
  await p.waitForSelector('.sk-rendered')
  await p.waitForTimeout(500)
  await snapshot('ten-mobile')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
