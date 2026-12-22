import {launch} from './browser.mjs'
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1300, height: 850 } })
page.on('pageerror', console.error)
await page.goto('http://127.0.0.1:5173/?playground')
await page.waitForSelector('.sk-rendered')
await page.getByRole('switch', { name: 'Wind simulation' }).click()
await page.waitForTimeout(500)
console.log(
  await page.evaluate(async () => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const t = performance.now()
    let i = 0
    while (performance.now() - t < 2000) {
      await new Promise(requestAnimationFrame)
      i++
    }
    return [name, i / 2]
  }),
)
await page.screenshot({ path: '/tmp/sticky-new.png' })
await browser.close()
