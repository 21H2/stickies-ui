import {launch} from './browser.mjs'
const browser = await launch()
const p = await browser.newPage()
p.on('pageerror', console.error)
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text())
})
await p.goto('http://127.0.0.1:5173/?playground')
await p.waitForSelector('.sk-note')
await p.evaluate(() => document.fonts.ready)
for (const [width, height] of [
  [1440, 940],
  [1280, 800],
  [390, 844],
]) {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(300)
  await p.screenshot({ path: '/tmp/sticky' + width + '.png' })
}
await browser.close()
