import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { createNote } from '../src/model.ts'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(
    (n) => {
      if (!localStorage.getItem('stickies-playground-v1'))
        localStorage.setItem('stickies-playground-v1', JSON.stringify([n]))
    },
    { ...createNote({ x: 180, y: 180, format: 'Wide', curl: 32 }), id: 'quick' },
  )
  await page.goto('http://127.0.0.1:5173/?playground')
  const note = page.locator('.sk-note')
  await page.waitForSelector('.sk-rendered')
  const cdp = await page.context().newCDPSession(page)
  const send = (type, x, y) =>
    cdp.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
    })
  const origin = await note.boundingBox()
  const x = origin.x + origin.width * 0.5,
    y = origin.y + origin.height * 0.5
  await send('mousePressed', x, y)
  await send('mouseReleased', x + 130, y + 85)
  await page.waitForTimeout(100)
  const dropped = await note.boundingBox()
  console.log('no move between down and up', dropped.x - origin.x, dropped.y - origin.y)
  assert.ok(Math.abs(dropped.x - origin.x - 130) < 2 && Math.abs(dropped.y - origin.y - 85) < 2)
  assert.equal(await note.getAttribute('data-contact'), '1.0000')
  await page.waitForTimeout(650)
  const scale = dropped.width / 310
  let anchor = dropped
  const point = (u, v) => [anchor.x + u * scale, anchor.y + v * scale]
  const tip = async () => note.locator('.sk-curl').boundingBox()
  const originalTip = await tip()
  await page.mouse.move(originalTip.x + originalTip.width / 2, originalTip.y + originalTip.height / 2)
  await page.mouse.down()
  await page.mouse.move(...point(194, 150), { steps: 10 })
  const curled = await tip()
  assert.ok(curled.x < originalTip.x - 40)
  await page.mouse.up()
  await page.waitForTimeout(46)
  const interrupted = await tip()
  await page.mouse.move(interrupted.x + interrupted.width / 2, interrupted.y + interrupted.height / 2)
  await page.mouse.down()
  const a = await tip()
  await page.mouse.move(
    interrupted.x + interrupted.width / 2 - 3.5,
    interrupted.y + interrupted.height / 2 - 1,
  )
  const b = await tip()
  const jump = Math.hypot(a.x - b.x, a.y - b.y)
  console.log('regrab displacement', jump)
  assert.ok(jump < 12)
  await page.mouse.up()
  await page.waitForTimeout(650)
  anchor = await note.boundingBox()
  await page.mouse.move(...point(3, 95))
  await page.mouse.down()
  await page.mouse.move(...point(115, 164), { steps: 8 })
  assert.ok(Number(await note.getAttribute('data-contact')) < 1)
  await page.mouse.up()
  await page.waitForTimeout(450)
  const before = await note.boundingBox()
  await send('mousePressed', ...point(180, 90))
  await send('mouseReleased', ...point(95, 45))
  await page.waitForTimeout(150)
  assert.ok(Math.abs((await note.boundingBox()).x - before.x + 85 * scale) < 2)
  assert.equal(await note.getAttribute('data-contact'), '1.0000')
  await page.reload()
  await page.waitForSelector('.sk-rendered')
  assert.equal(await note.getAttribute('data-contact'), '1.0000')
  assert.deepEqual(errors, [])
  console.log('wide sheet, oblique edge and release OK')
} finally {
  await browser.close()
}
