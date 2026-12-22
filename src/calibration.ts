import type { Settings } from './settings.ts'

export type Pixels = Pick<ImageData, 'data' | 'width' | 'height'>
const decode = Array.from({ length: 256 }, (_, i) => {
  const x = i / 255
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
})

function sample(p: Pixels, i: number) {
  // Composite both images onto identical white backing in linear light.
  const a = p.data[i + 3] / 255
  const r = decode[p.data[i]] * a + 1 - a,
    g = decode[p.data[i + 1]] * a + 1 - a,
    b = decode[p.data[i + 2]] * a + 1 - a
  const l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b)
  const m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739696 * b)
  const s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b)
  return [
    r,
    g,
    b,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
    1.9779985 * l - 2.42859221 * m + 0.45059371 * s,
    0.02590404 * l + 0.78277177 * m - 0.80867577 * s,
  ]
}

export function compareImages(a: Pixels, b: Pixels) {
  const { width: w, height: h } = a
  if (
    !w ||
    !h ||
    w !== b.width ||
    h !== b.height ||
    a.data.length !== w * h * 4 ||
    b.data.length !== w * h * 4
  )
    throw Error('Expected matching nonempty RGBA images')
  let error = 0,
    delta = 0,
    ssim = 0,
    blocks = 0
  for (let y = 0; y < h; y += 8)
    for (let x = 0; x < w; x += 8) {
      let u = 0,
        v = 0,
        uu = 0,
        vv = 0,
        uv = 0,
        n = 0
      for (let j = y; j < Math.min(y + 8, h); j++)
        for (let k = x; k < Math.min(x + 8, w); k++) {
          const i = (j * w + k) * 4,
            p = sample(a, i),
            q = sample(b, i)
          for (let c = 0; c < 3; c++) error += (p[c] - q[c]) ** 2
          delta += Math.hypot(p[4] - q[4], p[5] - q[5], p[6] - q[6])
          u += p[3]
          v += q[3]
          uu += p[3] ** 2
          vv += q[3] ** 2
          uv += p[3] * q[3]
          n++
        }
      u /= n
      v /= n
      const luminance = (2 * u * v + 0.0001) / (u * u + v * v + 0.0001)
      ssim += (luminance * (2 * (uv / n - u * v) + 0.0009)) / (uu / n - u * u + vv / n - v * v + 0.0009)
      blocks++
    }
  const rmse = Math.sqrt(error / (3 * w * h)),
    oklab = delta / (w * h)
  ssim = Math.min(1, ssim / blocks)
  return { rmse, oklab, ssim, loss: oklab + 0.25 * rmse + 0.12 * (1 - ssim) }
}

// Bounded pattern search against the real renderer. Every accepted step
// improves the same objective. The caller controls alignment and lighting.
export async function fitPaper(
  reference: Pixels,
  initial: Settings,
  render: (t: Settings) => Pixels | Promise<Pixels>,
) {
  let paper = { ...initial }
  const before = compareImages(reference, await render(paper))
  let after = before
  for (const scale of [1, 0.5, 0.25, 0.125]) {
    for (const [key, step, min, max] of [
      ['exposure', 0.32, 0.4, 1.8],
      ['absorption', 0.48, 0.2, 2.4],
      ['scattering', 0.48, 0.2, 2.4],
      ['roughness', 0.24, 0.12, 1],
    ] as const) {
      const start = paper
      for (const sign of [-1, 1]) {
        const value = Math.max(min, Math.min(max, start[key] + sign * step * scale))
        const next = { ...start, [key]: +value.toFixed(4) }
        const score = compareImages(reference, await render(next))
        if (score.loss < after.loss) {
          paper = next
          after = score
        }
      }
    }
  }
  return { paper, before, after }
}
