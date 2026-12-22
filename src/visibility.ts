import { elastic, surface } from './sheet.ts'
import { solveShell } from './shell.ts'
import { outline } from './contact.ts'
import type { Note } from './model.ts'

export const cells = 16
const side = cells + 1,
  count = side * side
export type Visibility = { values: Float32Array; backend: 'cpu' | 'webgpu' }

export function visibilityAt(map: Visibility, u: number, v: number) {
  const x = u * cells,
    y = v * cells,
    i = Math.min(cells - 1, Math.floor(x)),
    j = Math.min(cells - 1, Math.floor(y))
  const a = i + j * side,
    s = x - i,
    t = y - j,
    f = map.values
  return ((1 - s) * f[a] + s * f[a + 1]) * (1 - t) + ((1 - s) * f[a + side] + s * f[a + side + 1]) * t
}

function samples(n: Note) {
  const mesh = surface(n, elastic())
  const { w, h } = mesh
  const at = solveShell(n, mesh)?.at ?? mesh.at
  const input = new Float32Array(count * 8)
  const polygon = outline(n)
  for (let i = 0; i < count; i++) {
    const x = (w * (i % side)) / cells,
      y = (h * Math.floor(i / side)) / cells
    const v = at(x, y)
    let inside = false
    for (let a = 0, b = polygon.length - 1; a < polygon.length; b = a++) {
      const [u, r] = polygon[a],
        [s, t] = polygon[b]
      if (r > y - 0.001 !== t > y - 0.001 && x - 0.001 < ((s - u) * (y - 0.001 - r)) / (t - r) + u)
        inside = !inside
    }
    input.set([v[0], v[1], v[2], +(inside || x === 0 || y === 0)], i * 4)
    const sign = v[5] < 0 ? -1 : 1
    input.set([v[3] * sign, v[4] * sign, v[5] * sign, 0], (i + count) * 4)
  }
  return input
}

// Cosine-weighted quadrature with actual ray/triangle intersections. The
// board is an infinite plane. This path is for rest-state bakes, never ticks.
export function traceCPU(p: Float32Array) {
  const values = new Float32Array(count)
  const triangles: number[][] = []
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const a = (j * side + i) * 4,
        b = a + 4,
        c = a + 4 * side,
        d = c + 4
      for (const [u, v, w] of [
        [a, b, c],
        [d, c, b],
      ]) {
        if (p[u + 3] + p[v + 3] + p[w + 3] < 2) continue
        triangles.push([
          p[u],
          p[u + 1],
          p[u + 2],
          p[v] - p[u],
          p[v + 1] - p[u + 1],
          p[v + 2] - p[u + 2],
          p[w] - p[u],
          p[w + 1] - p[u + 1],
          p[w + 2] - p[u + 2],
        ])
      }
    }
  for (let i = 0; i < count; i++) {
    const a = 4 * i,
      b = 4 * count + a
    const nx = p[b],
      ny = p[b + 1],
      nz = p[b + 2],
      k = 1 / (1 + nz)
    const x = p[a] + nx * 0.12,
      y = p[a + 1] + ny * 0.12,
      z = p[a + 2] + nz * 0.12
    ray: for (let j = 0; j < 32; j++) {
      const r = Math.sqrt((j + 0.5) / 32),
        u = r * Math.cos(j * 2.39996323),
        v = r * Math.sin(j * 2.39996323)
      const w = Math.sqrt(1 - r * r),
        d = w - (nx * u + ny * v) * k
      const dx = u + d * nx,
        dy = v + d * ny,
        dz = nz * w - nx * u - ny * v
      if (dz < 0 && z >= 0) continue
      for (const tri of triangles) {
        const hx = dy * tri[8] - dz * tri[7],
          hy = dz * tri[6] - dx * tri[8],
          hz = dx * tri[7] - dy * tri[6]
        const det = tri[3] * hx + tri[4] * hy + tri[5] * hz
        if (Math.abs(det) < 1e-6) continue
        const sx = x - tri[0],
          sy = y - tri[1],
          sz = z - tri[2]
        const f = (sx * hx + sy * hy + sz * hz) / det
        if (f < 0 || f > 1) continue
        const qx = sy * tri[5] - sz * tri[4],
          qy = sz * tri[3] - sx * tri[5],
          qz = sx * tri[4] - sy * tri[3]
        const g = (dx * qx + dy * qy + dz * qz) / det
        if (g >= 0 && f + g <= 1 && (tri[6] * qx + tri[7] * qy + tri[8] * qz) / det > 0.05) continue ray
      }
      values[i] += 1 / 32
    }
  }
  return values
}

export async function bakeVisibility(
  n: Note,
  backend: 'auto' | 'cpu' | 'webgpu' = 'auto',
): Promise<Visibility> {
  const data = samples(n)
  if (backend !== 'cpu' && typeof navigator !== 'undefined' && 'gpu' in navigator) {
    try {
      const { traceGPU } = await import('./webgpu.ts')
      return { backend: 'webgpu', values: await traceGPU(data, cells) }
    } catch (error) {
      if (backend === 'webgpu') throw error
    }
  }
  if (backend === 'webgpu') throw Error('WebGPU is unavailable')
  return { backend: 'cpu', values: traceCPU(data) }
}
