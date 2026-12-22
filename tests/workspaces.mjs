import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const link = (name) => page.getByRole('link', { name, exact: true })
  const base = process.env.HOME_URL || 'http://127.0.0.1:5173/'
  async function checkLayout(toolbar) {
    await page.waitForSelector('.sk-rendered')
    await page.evaluate(() => document.fonts.ready)
    const client = await page.context().newCDPSession(page)
    await client.send('DOM.enable')
    await client.send('CSS.enable')
    const { root } = await client.send('DOM.getDocument')
    for (const selector of [
      '.brand',
      toolbar === '.toolbar' ? '.toolbar > button' : 'h2',
      '.workspace-header .right .primary',
    ]) {
      const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector })
      const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId })
      assert.ok(
        fonts.some((font) => font.isCustomFont && font.familyName.startsWith('Archivo')),
        selector,
      )
    }
    await client.detach()
    for (const width of [1280, 1024, 768, 700, 480, 390, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      const clipped = await page
        .locator('.workspace-header :is(button, a), ' + toolbar + ' button')
        .evaluateAll((nodes) =>
          nodes
            .filter((node) => {
              const r = node.getBoundingClientRect()
              return r.width > 0 && (r.x < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < 0)
            })
            .map((node) => node.getAttribute('aria-label') || node.textContent),
        )
      assert.deepEqual(clipped, [], 'Clipped controls at ' + width + 'px on ' + toolbar + ': ' + clipped)
    }
  }
  await page.goto(base + '?playground')
  await checkLayout('.toolbar')
  await button('Board menu').click()
  await button('Dark mode').click()
  await page.waitForSelector('.app.dark')
  await button('Customize').click()
  await button('Physics').click()
  await button('Close').click()
  await button('Board menu').click()
  await button('Light mode').click()
  await button('Board menu').click()
  await button('Duplicate note').click()
  assert.equal(await page.locator('.sk-note').count(), 6)
  await button('Undo').click()
  await button('Board menu').click()
  await link('Paper lab').click()
  await page.waitForSelector('.cal')
  await page.setViewportSize({ width: 1280, height: 800 })
  await checkLayout('.lab-tools')
  await button('Wide').click()
  await button('Kraft').click()
  const zoom = page.getByLabel('Zoom', { exact: true })
  await zoom.press('Home')
  assert.equal(await zoom.inputValue(), '0.15')
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.waitForTimeout(120)
  assert.equal(await zoom.inputValue(), '0.15')
  await button('Restore layout').click()
  assert.ok(Number(await zoom.inputValue()) > 1)
  const save = link('Save paper settings')
  const paper = JSON.parse(decodeURIComponent((await save.getAttribute('href')).split(',')[1]))
  assert.equal(paper.format, 'Wide')
  assert.equal(paper.material, 'Kraft')
  await link('Playground').click()
  await page.waitForSelector('.app .sk-rendered')
  await link('Paper lab').click()
  await page.waitForSelector('.lab .sk-rendered')
  assert.deepEqual(errors, [])
  console.log('Archivo rendering, responsive controls, dark mode, navigation, zoom and paper settings OK')
} finally {
  await browser.close()
}
