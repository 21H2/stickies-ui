import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error))
  page.setDefaultTimeout(15000)
  // Observe both copy actions without touching the developer's clipboard.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(value) {
          if (window.denyClipboard) throw new Error('denied')
          window.copied = value
        },
      },
    })
  })
  await page.goto(process.env.HOME_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('.sk-rendered')
  await page.evaluate(() => document.fonts.ready)
  assert.ok(
    await page.evaluate(() =>
      [...document.fonts].some(
        (face) => face.family.includes('Archivo Variable') && face.status === 'loaded',
      ),
    ),
    'The bundled Archivo font should load',
  )
  assert.equal(await page.locator('main a svg').count(), 0)
  assert.ok(
    await page.locator('h1,h2').evaluateAll((headings) =>
      headings.every((el) => {
        const style = getComputedStyle(el)
        return (
          style.fontStyle === 'normal' &&
          style.fontFamily.includes('Archivo Variable') &&
          Number(style.fontWeight) < 500 &&
          parseFloat(style.fontSize) <= (el.tagName === 'H1' ? 76 : 32)
        )
      }),
    ),
  )
  const notes = page.locator('.examples .sk-note')
  assert.equal(await notes.count(), 5)
  for (const width of [1440, 840, 824, 820, 390, 320, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    await page.waitForFunction(() => {
      const sheets = [...document.querySelectorAll('.examples .sk-note')]
      return (
        sheets.length === 5 &&
        sheets.every((sheet) => {
          const rect = sheet.getBoundingClientRect()
          return rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth
        }) &&
        document.documentElement.scrollWidth === innerWidth
      )
    })
  }
  const install = page.getByRole('button', { name: 'Copy install command' })
  await install.click()
  assert.equal(await page.evaluate(() => window.copied), 'npm install stickies-ui')
  assert.equal(
    await page.getByRole('link', { name: 'View on GitHub' }).getAttribute('href'),
    'https://github.com/21H2/stickies-ui',
  )
  await page.getByRole('link', { name: 'Get started' }).click()
  await page.getByRole('button', { name: 'Copy React example' }).click()
  assert.equal(await page.evaluate(() => window.copied), await page.locator('pre code').textContent())
  await page.evaluate(() => {
    window.denyClipboard = true
  })
  await install.click()
  assert.equal(await page.getByLabel('Select and copy').inputValue(), 'npm install stickies-ui')
  await page.evaluate(() => window.scrollTo(0, 0))
  const flag = notes.filter({ hasText: 'Drag me' })
  const start = await flag.boundingBox()
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(start.x + start.width / 2 - 115, start.y + start.height / 2 + 50)
  await page.mouse.up()
  const dropped = await flag.boundingBox()
  assert.ok(Math.abs(start.x - dropped.x - 115) < 2 && Math.abs(dropped.y - start.y - 50) < 2)
  await page.getByRole('button', { name: 'Reset notes' }).click()
  assert.ok(Math.abs((await flag.boundingBox()).x - start.x) < 2)
  const check = page.getByRole('checkbox', { name: 'Pick colors' })
  await check.click()
  assert.equal(await check.getAttribute('aria-checked'), 'true')
  assert.equal(await page.evaluate(() => localStorage.getItem('stickies-playground-v1')), null)
  await page.getByRole('link', { name: 'Playground', exact: true }).click()
  await page.waitForSelector('.app .sk-rendered')
  await page.getByRole('link', { name: 'Stickies home' }).click()
  await page.getByRole('link', { name: 'Paper lab', exact: true }).click()
  await page.waitForSelector('.cal')
  await page.getByRole('link', { name: 'Playground', exact: true }).click()
  await page.waitForSelector('.app .sk-rendered')
  assert.deepEqual(errors, [])
  console.log('Home layouts, drag, reset, checklist, storage isolation and navigation OK')
} finally {
  await browser.close()
}
