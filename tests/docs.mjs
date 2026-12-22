import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const base = process.env.HOME_URL || 'http://127.0.0.1:5173/'
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(10000)
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(text) {
          window.copied = text
        },
      },
    }),
  )
  const button = (name) => page.getByRole('button', { name, exact: true })
  const goto = async (path) => {
    const res = await page.goto(new URL(path, base).href)
    assert.equal(res.status(), 200, path)
    await page.waitForSelector('.doc-nav')
    await page.waitForFunction(() => document.documentElement.dataset.ready === 'true')
    await page.evaluate(() => document.fonts.ready)
  }
  await goto('/docs')
  const paths = await page
    .locator('.doc-nav nav a')
    .evaluateAll((nodes) => nodes.map((a) => a.getAttribute('href')))
  assert.equal(paths.length, 11)
  for (const path of paths) {
    if (path !== '/docs') await goto(path)
    if (process.env.CHECK_SSG) {
      assert.equal(
        await page.locator('link[rel=canonical]').getAttribute('href'),
        'https://stickies.umesh.lol' + path,
      )
      const html = await (await page.request.get(new URL(path, base).href)).text()
      assert.ok(html.includes('<article>') && html.includes('<h1>') && html.includes('application/ld+json'))
    }
    const demo = await page.locator('.doc-stage').count()
    if (demo) await button('Code').click()
    await button('Copy code').click()
    const source = await page.locator('pre code').textContent()
    assert.equal(await page.evaluate(() => window.copied), source, path)
    assert.ok(source.includes("from 'stickies-ui'") && !source.includes('../src'))
    if (process.env.DOCS_OUT)
      await writeFile(process.env.DOCS_OUT + '/' + path.split('/').pop() + '.tsx', source)
    if (demo) {
      await button('Preview').click()
      await button('Reset').click()
    }
    if (path === '/docs') {
      await button('pnpm').click()
      await button('Copy install command').click()
      assert.equal(await page.evaluate(() => window.copied), 'pnpm add stickies-ui')
      const check = page.getByRole('checkbox', { name: 'Call Sam' })
      await check.click()
      assert.equal(await check.getAttribute('aria-checked'), 'true')
    }
    if (path.endsWith('sticky-note')) {
      assert.equal(await page.locator('dt').count(), 19)
      await page.getByLabel('Shape').selectOption('Wide')
      await page.getByRole('combobox', { name: 'Paper' }).selectOption('Kraft')
      await page.locator('.sk-Kraft').waitFor()
      assert.equal(await page.locator('.sk-note').evaluate((n) => n.offsetWidth), 310)
    }
    if (path.endsWith('fastener')) {
      for (const name of ['Clip', 'Pin', 'Tape', 'None']) {
        await button(name).click()
        assert.equal(
          await page.locator('.doc-stage .sk-' + name.toLowerCase()).count(),
          name === 'None' ? 0 : 1,
        )
      }
    }
    if (path.endsWith('methods')) {
      await button('Edit').click()
      await page.getByLabel('Edit note').fill('Edited')
      await page.keyboard.press('Escape')
      await page.getByText('Edited', { exact: true }).waitFor()
    }
    if (path.endsWith('tools')) {
      await button('text').click()
      await page.locator('.sk-note').click({ position: { x: 90, y: 100 } })
      await page.getByLabel('Edit note').waitFor()
      await page.keyboard.press('Escape')
    }
    await page.setViewportSize({ width: 320, height: 780 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, path)
    await page.setViewportSize({ width: 1280, height: 840 })
    console.log(path, 'OK')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('searchbox').fill('onCommit')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/docs/sticky-note#stickynoteprops-onCommit')
  await page.locator('#stickynoteprops-onCommit[data-target]').waitFor()
  assert.ok(
    await page
      .locator('#stickynoteprops-onCommit')
      .evaluate((el) => el.getBoundingClientRect().top < innerHeight),
  )
  assert.deepEqual(errors, [])
  console.log('Search, field links, live controls, copy and mobile layouts OK')
} finally {
  await browser.close()
}
