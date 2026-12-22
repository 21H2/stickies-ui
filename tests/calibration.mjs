import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 790 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5173/?lab')
  await page.waitForSelector('.sk-rendered')
  await page.evaluate(() => document.fonts.ready)
  const set = async (label, v) =>
    page.getByLabel(label, { exact: true }).evaluate((el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, v)
  await page.getByLabel('View').selectOption('11')
  await page.waitForSelector('canvas[data-ao]', { timeout: 15000 })
  console.log('baked with', await page.locator('canvas').getAttribute('data-ao'))
  await page.getByRole('checkbox', { name: /Ray-traced/ }).uncheck()
  await set('Exposure', 0.68)
  await page.waitForTimeout(400)
  const reference = await page.locator('.sk-note').screenshot()
  await set('Exposure', 1)
  await page.locator('summary').click()
  await page
    .getByLabel('Reference image')
    .setInputFiles({ name: 'reference.png', mimeType: 'image/png', buffer: reference })
  const out = page.locator('.reference [role=status]')
  await page.waitForFunction(
    () => document.querySelector('.reference [role=status]').textContent.startsWith('Loss'),
    undefined,
    { timeout: 20000 },
  )
  const text = await out.innerText()
  const [before, after] = text.match(/[\d.]+/g).map(Number)
  const exposure = Number(await page.getByLabel('Exposure', { exact: true }).inputValue())
  console.log(text, 'exposure', exposure)
  assert.ok(after < before * 0.5 && Math.abs(exposure - 0.68) < 0.09)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
