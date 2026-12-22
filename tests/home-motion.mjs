import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const original = process.env.HOME_URL || 'http://127.0.0.1:5173/'
  const now = Date.now()
  await page.clock.install({ time: new Date(now) })
  await page.clock.pauseAt(new Date(now + 5000))
  const note = page.locator('.examples .sk-note').filter({ hasText: 'Daisies' })
  const preview = page.locator('.examples .demonstration')
  const reset = page.getByRole('button', { name: 'Reset notes' })
  async function advance(ms) {
    await page.clock.fastForward(ms)
    // Let the browser present the new React frame without advancing the demo clock.
    await page.waitForTimeout(80)
  }
  async function open() {
    await page.goto(original)
    await page.waitForSelector('.examples .sk-rendered')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(200)
  }
  async function start() {
    await open()
    const from = await note.boundingBox()
    await advance(900)
    await advance(530)
    await preview.waitFor({ timeout: 2500 })
    assert.ok(await preview.evaluate((el) => el.classList.contains('corner')))
    assert.equal(await reset.count(), 0)
    return from
  }
  const position = () => note.evaluate((el) => [el.style.left, el.style.top, el.style.transform])
  async function staysStopped() {
    const dropped = await position()
    await advance(13000)
    await advance(900)
    assert.equal(await preview.count(), 0)
    assert.deepEqual(await position(), dropped)
  }
  const from = await start()
  const tip = await note.locator('.sk-curl').boundingBox()
  assert.ok(tip.x < from.x + from.width - 60, 'Corner did not peel')
  await advance(1000)
  assert.ok((await note.boundingBox()).x < from.x - 90)
  assert.equal(await page.locator('.demonstration.corner').count(), 0)
  await advance(960)
  assert.equal(await page.locator('.demonstration.body').count(), 1)
  await advance(1000)
  assert.equal(await preview.count(), 0)
  assert.equal(await reset.count(), 0)
  assert.deepEqual(await note.boundingBox(), from)
  await advance(8500)
  await advance(930)
  assert.equal(await preview.count(), 1)
  console.log('Peel, placement, return and idle replay OK')

  const box = await note.boundingBox()
  const x = box.x + box.width * 0.35,
    y = box.y + box.height * 0.35
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 56, y - 24, { steps: 5 })
  await page.mouse.up()
  const moved = await note.boundingBox()
  assert.ok(
    Math.abs(moved.x - box.x - 56) < 2 && Math.abs(moved.y - box.y + 24) < 2,
    'Drag must start at the displayed position',
  )
  await staysStopped()
  await reset.click()
  await staysStopped()
  console.log('Pointer takeover, placement and reset OK')

  await page.setViewportSize({ width: 390, height: 844 })
  await start()
  const point = await note.locator('.sk-curl').boundingBox()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, dx = 0, dy = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [{ x: point.x + point.width / 2 + dx, y: point.y + point.height / 2 + dy }],
    })
  await touch('touchStart')
  assert.equal(await preview.count(), 0)
  const caught = await note.locator('.sk-curl').boundingBox()
  assert.ok(Math.hypot(caught.x - point.x, caught.y - point.y) < 3, 'Corner jumped at touch handoff')
  await touch('touchMove', -15, -14)
  await touch('touchEnd')
  await staysStopped()
  console.log('Touch takeover during peel OK')

  await start()
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await preview.waitFor({ state: 'detached', timeout: 2500 })
  await advance(14000)
  assert.equal(await preview.count(), 0)
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForTimeout(200)
  await advance(900)
  await advance(610)
  assert.equal(await preview.count(), 1)
  const check = page.getByRole('checkbox', { name: 'Get ice' })
  await check.tap()
  assert.equal(await check.getAttribute('aria-checked'), 'true')
  await staysStopped()
  console.log('Offscreen pause and cancellation from a different note OK')

  await open()
  await page.locator('.examples .sk-note').first().focus()
  await advance(900)
  await advance(970)
  assert.equal(await preview.count(), 0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open()
  await advance(900)
  await advance(970)
  assert.equal(await preview.count(), 0)
  assert.deepEqual(errors, [])
  console.log('Keyboard cancellation and reduced motion OK')
} finally {
  await browser.close()
}
