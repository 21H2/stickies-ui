import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const p = await browser.newPage()
  p.on('pageerror', console.error)
  p.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text())
  })
  await p.goto('http://127.0.0.1:5173/?lab')
  const result = await p.evaluate(async () => {
    const { createNote } = await import('/src/model.ts')
    const { bakeVisibility } = await import('/src/visibility.ts')
    const n = createNote({ curl: 42 })
    const a = await bakeVisibility(n, 'cpu')
    const b = await bakeVisibility(n, (await navigator.gpu?.requestAdapter()) ? 'webgpu' : 'auto')
    return {
      backend: b.backend,
      min: Math.min(...b.values),
      max: Math.max(...b.values),
      error: Math.max(...a.values.map((v, i) => Math.abs(v - b.values[i]))),
    }
  })
  console.log(result)
  assert.ok(result.min < 0.95 && result.max === 1 && result.error <= 1 / 32)
} finally {
  await browser.close()
}
