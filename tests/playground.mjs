import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 870 } })
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text())
  })
  p.setDefaultTimeout(5500)
  await p.goto('http://127.0.0.1:5173/?playground')
  await p.waitForSelector('.sk-note')
  await p.evaluate(() => document.fonts.ready)
  const ink = await p.evaluate(async () => {
    const { paint } = await import('/src/content.ts')
    const { createNote, createText } = await import('/src/model.ts')
    const canvas = document.createElement('canvas')
    const container = document.createElement('div')
    const draw = (font, seed, text = 'Jo’s picnic') => {
      paint(createNote({ seed, blocks: [createText(text, { font })] }), canvas, container, 1)
      return canvas.toDataURL()
    }
    const hands = ['Hand', 'Print', 'Marker']
    return {
      repeatable: hands.every((font) => draw(font, 123) === draw(font, 123)),
      varied: hands.every((font) => draw(font, 123) !== draw(font, 1)),
      typeset: draw('Sans', 123) === draw('Sans', 1),
      shaped: draw('Hand', 123, 'ملاحظة') === draw('Hand', 1, 'ملاحظة'),
    }
  })
  assert.deepEqual(ink, { repeatable: true, varied: true, typeset: true, shaped: true })
  console.log('Stable handwriting, seed variation and text shaping OK')
  const button = (name) => p.getByRole('button', { name, exact: true })
  const toggle = (name) => p.getByRole('switch', { name, exact: true })
  const hero = p.locator('.sk-note').filter({ hasText: 'Save me' })
  const box = () => hero.boundingBox()
  const drag = async (x, y, dx, dy) => {
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx, y + dy, { steps: 10 })
    await p.mouse.up()
  }
  const b = await box()
  await drag(b.x + 105, b.y + 131, -60, 40)
  const moved = await box()
  assert.ok(Math.abs(moved.x - b.x + 60) < 3, 'drag ' + JSON.stringify([b, moved]))
  await button('Undo').click()
  assert.ok(Math.abs((await box()).x - b.x) < 1)
  console.log('drag and undo OK')
  await p.getByText('Save me', { exact: true }).dblclick()
  await p.locator('textarea').fill('Test')
  await p.keyboard.press('Escape')
  await p.getByText('Test', { exact: true }).waitFor()
  await p.getByRole('checkbox', { name: 'Pick up film' }).click()
  assert.equal(await p.getByRole('checkbox', { name: 'Pick up film' }).getAttribute('aria-checked'), 'false')
  console.log('typing and checklist OK')
  await button('Tools').click()
  await button('Draw (D)').click()
  const paper = p.locator('.sk-note').filter({ hasText: 'Test' })
  const count = await paper.locator('.sk-draw path').count()
  await drag(b.x + 80, b.y + 110, 90, 90)
  assert.equal(await paper.locator('.sk-draw path').count(), count + 1)
  await button('Tools').click()
  await button('Select (V)').click()
  const corner = await paper.locator('.sk-curl').boundingBox()
  await p.mouse.move(corner.x + 14, corner.y + 14)
  await p.mouse.down()
  await p.mouse.move(corner.x - 61, corner.y - 76, { steps: 12 })
  const changed = await paper.locator('.sk-curl').boundingBox()
  assert.ok(changed.x < corner.x - 12, 'curl drag ' + JSON.stringify([corner, changed]))
  await p.screenshot({ path: '/tmp/sticky-curl.png' })
  console.log('drawing and curling OK')
  await p.mouse.up()
  await p.waitForFunction(
    ({ tip, x }) => Math.abs(tip.getBoundingClientRect().x - x) < 2,
    { tip: await paper.locator('.sk-curl').elementHandle(), x: corner.x },
    { timeout: 2500 },
  )
  await toggle('Wind simulation').click()
  await p.waitForTimeout(400)
  assert.ok(await paper.evaluate((e) => Number(e.style.getPropertyValue('--lift')) > 1))
  await p.screenshot({ path: '/tmp/sticky-wind.png' })
  console.log(
    'fps',
    await p.evaluate(async () => {
      let t = performance.now()
      let i = 0
      while (performance.now() - t < 1000) {
        await new Promise(requestAnimationFrame)
        i++
      }
      return i
    }),
  )
  await toggle('Wind simulation').click()
  await button('Customize').click()
  await button('Physics').click()
  await toggle('Show back').click()
  await p.waitForTimeout(500)
  await p.screenshot({ path: '/tmp/sticky-back.png' })
  await toggle('Show back').click()
  await button('Peel & drop').click()
  await button('Re-stick 1 note').click()
  await p.getByText('Test', { exact: true }).waitFor()
  console.log('wind, back, fall, recovery OK')
  await button('Add note').click()
  await p.locator('textarea').fill('New!')
  await p.keyboard.press('Escape')
  await p.locator('input[type=file]').setInputFiles({
    name: 'sample.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="40" height="40" fill="red"/></svg>',
    ),
  })
  await p.locator('.sk-photo').waitFor()
  await p.waitForTimeout(450)
  await p.reload()
  await p.getByText('New!', { exact: true }).waitFor()
  await p.getByText('Test', { exact: true }).waitFor()
  await p.locator('.sk-photo').waitFor()
  console.log('add, image and local persistence OK')
  await button('Library').click()
  await p.getByRole('dialog').getByRole('button', { name: 'Bookmark' }).click()
  await p.locator('textarea').fill('Read')
  await p.keyboard.press('Escape')
  await button('Get code').click()
  assert.match(await p.locator('pre').innerText(), /Read/)
  await button('Close dialog').click()
  await button('Customize').click()
  await button('Physics').click()
  await toggle('Age adhesive').click()
  await p.getByLabel('Base hold time').press('Home')
  await button('Re-stick 1 note').waitFor({ timeout: 5500 })
  await button('Re-stick 1 note').click()
  await toggle('Age adhesive').click()
  console.log('bookmark, code and automatic release OK')
  await p.setViewportSize({ width: 390, height: 844 })
  if (!(await button('Appearance').isVisible())) await button('Customize').click()
  await button('Appearance').click()
  await button('Lilac').click()
  await button('Close').click()
  assert.equal(errors.length, 0)
  console.log('mobile customization OK')
} finally {
  await browser.close()
}
