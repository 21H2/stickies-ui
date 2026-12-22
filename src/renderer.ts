import { batchSize, afterFrame } from './scheduler'
import type { Note } from './model'
import type { Support } from './stack'
import type { Motion } from './physics'
import { solveShell } from './shell'
import type { ShellState } from './shell'
import { visibilityAt } from './visibility'
import type { Visibility } from './visibility'
import { carriedSurface } from './grasp'
import { surface } from './sheet'
import { settings, variation } from './settings'
import { paint } from './content'
import { fibres, vertex, fragment } from './material'
import { quad, resolve } from './shadows'
import { contact } from './contact'

type Cache = {
  shell?: ShellState
  note: Note
  texture: WebGLTexture
  version: number
  density: number
  edit?: string
}
let version = 0
export function invalidateInk() {
  version++
}
const stride = 11
const stats = { frames: 0, triangles: 0, draws: 0, liveTextures: 0, batches: 0, gpuMs: 0, queries: 0 }
const flat = new WeakSet<HTMLCanvasElement>()
type Request = [
  HTMLCanvasElement,
  Note,
  Motion,
  HTMLElement,
  number,
  Support | undefined,
  Visibility | undefined,
]
export function counters() {
  return { ...stats }
}
function renderer() {
  const transfer =
    typeof OffscreenCanvas !== 'undefined' && typeof ImageBitmapRenderingContext !== 'undefined'
  const canvas = transfer ? new OffscreenCanvas(1, 1) : document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  const ink = document.createElement('canvas')
  const timer =
    import.meta.env.DEV && location.search.includes('measure')
      ? gl.getExtension('EXT_disjoint_timer_query_webgl2')
      : null
  const queries: WebGLQuery[] = []
  function startTiming() {
    if (!timer) return
    while (queries.length && gl!.getQueryParameter(queries[0], gl!.QUERY_RESULT_AVAILABLE)) {
      const q = queries.shift()!
      if (!gl!.getParameter(timer.GPU_DISJOINT_EXT)) {
        stats.gpuMs += gl!.getQueryParameter(q, gl!.QUERY_RESULT) / 1e6
        stats.queries++
      }
      gl!.deleteQuery(q)
    }
    if (queries.length > 32) return
    const q = gl!.createQuery()!
    gl!.beginQuery(timer.TIME_ELAPSED_EXT, q)
    return q
  }
  function endTiming(q: WebGLQuery | undefined) {
    if (q) {
      gl!.endQuery(timer.TIME_ELAPSED_EXT)
      queries.push(q)
    }
  }
  let tile: { x: number; y: number; size: number } | null = null
  function size(dst: HTMLCanvasElement, w: number, h: number) {
    if (dst.width !== w) dst.width = w
    if (dst.height !== h) dst.height = h
  }

  function link(v: string, f: string) {
    const p = gl!.createProgram()!
    for (const [type, src] of [
      [gl!.VERTEX_SHADER, v],
      [gl!.FRAGMENT_SHADER, f],
    ] as const) {
      const sh = gl!.createShader(type)!
      gl!.shaderSource(sh, src)
      gl!.compileShader(sh)
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS))
        throw Error(gl!.getShaderInfoLog(sh) ?? 'Paper shader failed')
      gl!.attachShader(p, sh)
      gl!.deleteShader(sh)
    }
    gl!.linkProgram(p)
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) throw Error(gl!.getProgramInfoLog(p) ?? 'Link failed')
    const locations: Record<string, WebGLUniformLocation | null> = {}
    return {
      use: () => gl!.useProgram(p),
      loc: (name: string) => (locations[name] ??= gl!.getUniformLocation(p, name)),
    }
  }
  const sheet = link(vertex, fragment),
    ground = link(quad, resolve)
  const loc = sheet.loc
  const eb = gl.createBuffer()
  const entries = new WeakMap<HTMLCanvasElement, Cache>()
  const indices = new Map<number, WebGLBuffer>()
  const data = new Float32Array((72 + 1) ** 2 * stride)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, stride * 4, i * 12)
  }
  gl.disableVertexAttribArray(3)
  gl.enableVertexAttribArray(5)
  gl.vertexAttribPointer(5, 2, gl.FLOAT, false, stride * 4, 36)
  gl.enableVertexAttribArray(4)
  gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride * 4, 32)
  function texture(unit: number, repeat = false) {
    const tex = gl!.createTexture()!
    gl!.activeTexture(gl!.TEXTURE0 + unit)
    gl!.bindTexture(gl!.TEXTURE_2D, tex)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR)
    if (!repeat) {
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    }
    return tex
  }
  texture(1, true)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, fibres())
  gl.generateMipmap(gl.TEXTURE_2D)
  const shadowMap = texture(2)
  const fbo = gl.createFramebuffer(),
    depthBuffer = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowMap, 0)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuffer)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  sheet.use()
  gl.uniform1i(loc('fiber'), 1)
  ground.use()
  gl.uniform1i(ground.loc('blocker'), 2)
  let mapWidth = 0,
    mapHeight = 0
  const release = (dst: HTMLCanvasElement) => {
    const old = entries.get(dst)
    if (old) {
      gl.deleteTexture(old.texture)
      entries.delete(dst)
      stats.liveTextures--
    }
  }
  function indexBuffer(grid: number) {
    let b = indices.get(grid)
    if (!b) {
      b = gl!.createBuffer()!
      const cells = new Uint16Array(grid * grid * 6)
      let k = 0
      for (let j = 0; j < grid; j++)
        for (let i = 0; i < grid; i++) {
          const a = j * (grid + 1) + i,
            c = a + grid + 1
          cells[k++] = a
          cells[k++] = c
          cells[k++] = a + 1
          cells[k++] = c
          cells[k++] = c + 1
          cells[k++] = a + 1
        }
      gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, b)
      gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, cells, gl!.STATIC_DRAW)
      indices.set(grid, b)
    } else gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, b)
  }
  const render = (
    dst: HTMLCanvasElement,
    n: Note,
    m: Motion,
    node: HTMLElement,
    zoom: number,
    support?: Support,
    ao?: Visibility,
  ) => {
    const base = surface(n, m)
    const mesh = m.grip ? carriedSurface(base, m.grip) : base
    const { w, h, fold, fixed } = mesh
    const t = settings(n),
      debug = t.debug
    const screen = Math.max(0.25, Math.min(3.5, (devicePixelRatio || 1) * zoom * n.scale))
    const active =
      m.dropping ||
      m.grip ||
      m.manual ||
      n.wind ||
      Math.abs(m.v) + Math.abs(m.s) > 0.05 ||
      node.classList.contains('sk-held')
    const thumbnail = !!active && !m.grip && screen < 0.85 && !t.subdivisions && !support?.elevation
    const ratio = Math.max(
      0.24,
      Math.min(active ? 1.65 : 3.5, screen * (m.grip ? 1.45 : active ? 0.97 : 2.15)),
    )
    const density = Math.min(4, Math.max(0.5, Math.ceil(screen * 4) / 2))
    let cache = entries.get(dst)
    gl.activeTexture(gl.TEXTURE0)
    if (!cache) {
      cache = { note: n, texture: texture(0), version: -1, density }
      entries.set(dst, cache)
      stats.liveTextures++
    }
    gl.bindTexture(gl.TEXTURE_2D, cache.texture)
    const last = cache.note
    if (
      cache.edit !== node.dataset.edit ||
      cache.version !== version ||
      cache.density !== density ||
      last.seed !== n.seed ||
      last.blocks !== n.blocks ||
      last.strokes !== n.strokes ||
      last.images !== n.images ||
      last.format !== n.format ||
      last.canvas !== n.canvas ||
      last.back !== n.back
    ) {
      paint(n, ink, node, density)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, ink)
      gl.generateMipmap(gl.TEXTURE_2D)
      cache.note = n
      cache.edit = node.dataset.edit
      cache.version = version
      cache.density = density
    }
    const shell =
      m.dropping || m.releasing || m.grip || node.classList.contains('sk-held')
        ? undefined
        : solveShell(n, mesh, support, cache.shell, 1 / 60, thumbnail ? 8 : 16)
    cache.shell = shell?.state
    const at = shell?.at ?? mesh.at
    const curvature = fold
      ? Math.min(2, (fold.angle * 16) / fold.radius)
      : Math.min(2, Math.abs(m.q) + (mesh.arc * t.lift) / (48 * t.radius))
    const target = (thumbnail ? 14 : active ? 19 : 32) * Math.sqrt(screen) * (1 + 0.42 * curvature)
    const grid = Math.max(8, Math.min(72, Math.round(t.subdivisions || Math.ceil(target / 4) * 4)))
    const elevation =
      (shell?.height ?? support?.elevation ?? 0) +
      (m.dropping
        ? 24
        : (contact(n) === 0 ? 9 : 0) + Math.max(0, m.grip?.lift ?? 0) * Math.min(49, Math.max(w, h) * 0.18))
    let k = 0,
      lift = 0,
      overX = 0,
      overY = 0
    const refine = !t.subdivisions && !thumbnail
    // Equidistribute samples by accumulated normal variation. Probe both
    // rims and interior lines so oblique creases receive extra vertices.
    const axis = (length: number, horizontal: boolean) => {
      const knots = [0],
        samples = 32
      if (refine)
        for (let i = 1; i <= samples; i++) {
          let turn = 0
          for (const q of [0, 0.25, 0.5, 0.75, 1]) {
            const a = horizontal
              ? mesh.at((w * (i - 1)) / samples, h * q)
              : mesh.at(w * q, (h * (i - 1)) / samples)
            const b = horizontal ? mesh.at((w * i) / samples, h * q) : mesh.at(w * q, (h * i) / samples)
            turn = Math.max(turn, Math.hypot(b[3] - a[3], b[4] - a[4], b[5] - a[5]))
          }
          knots.push(knots[i - 1] + 1 + 6 * turn)
        }
      return (fraction: number) => {
        if (!refine || fraction <= 0 || fraction >= 1) return length * fraction
        const s = knots[samples] * fraction
        const i = knots.findIndex((v) => v >= s)
        return (length * (i - 1 + (s - knots[i - 1]) / (knots[i] - knots[i - 1]))) / samples
      }
    }
    const sx = axis(w, true),
      sy = axis(h, false)
    const columns = Array.from({ length: grid + 1 }, (_, i) => sx(i / grid))
    let seam = 0
    if (!fold && fixed > 0 && fixed < h) {
      // Snap a row to the glue boundary without crossing its neighbors.
      for (let j = 1; j < grid; j++)
        if (Math.abs(sy(j / grid) - fixed) < Math.abs(sy(seam / grid) - fixed)) seam = j
      seam = Math.max(1, seam)
    }
    for (let j = 0; j <= grid; j++) {
      const y = seam && j === seam ? fixed : sy(j / grid)
      for (let i = 0; i <= grid; i++) {
        const x = columns[i]
        const v = mesh.at(x, y)
        const z = v[2]
        shell?.displace(x, y, v)
        const below = support?.below(v[0], v[1]) ?? 0
        if (shell && y > fixed) v[2] = Math.max(v[2], below - shell.height)
        for (let a = 0; a < 6; a++) data[k++] = v[a]
        data[k++] = x / w
        data[k++] = y / h
        data[k++] = below
        // Split off the residual displacement for the GPU. Both light and
        // camera passes evaluate it in the same material coordinates.
        const dz = v[2] - z
        data[k++] = dz
        data[k++] = ao ? visibilityAt(ao, x / w, y / h) : 1
        lift = Math.max(lift, v[2])
        overX = Math.max(overX, -v[0], v[0] - w)
        overY = Math.max(overY, -v[1], v[1] - h)
      }
    }
    const angle = ((t.light - n.angle) * Math.PI) / 180
    const lx = 0.64 * Math.cos(angle),
      ly = 0.64 * Math.sin(angle)
    const spread = t.lightSize * t.softness
    const zmax = Math.max(0, lift + elevation)
    const space = (dir: number, over: number) =>
      Math.ceil(
        (over +
          Math.min(
            m.manual ? 150 : m.grip ? 115 : active ? 80 : 230,
            Math.sqrt(zmax) * 4 + zmax * (Math.abs(dir) + spread * 0.82) + 5,
          )) /
          8,
      ) * 8
    const px = space(lx, overX),
      py = space(ly, overY)
    const width = w + 2 * px,
      height = h + 2 * py
    const rw = tile?.size ?? Math.round(width * ratio),
      rh = tile?.size ?? Math.round(height * ratio)
    if (!tile && (canvas.width !== rw || canvas.height !== rh)) {
      canvas.width = rw
      canvas.height = rh
    }
    dst.style.width = width + 'px'
    dst.style.height = height + 'px'
    dst.style.left = -px + 'px'
    dst.style.top = -py + 'px'
    function destination() {
      if (tile) {
        gl!.viewport(tile.x, tile.y, rw, rh)
        gl!.enable(gl!.SCISSOR_TEST)
        gl!.scissor(tile.x, tile.y, rw, rh)
      } else gl!.viewport(0, 0, rw, rh)
    }
    destination()
    indexBuffer(grid)
    // Keep fully displaced positions until the diagnostics have been measured.
    if (debug === 6 || debug === 7) {
      const err = new Float32Array((grid + 1) ** 2 * 2)
      for (let a = 0; a < k; a += stride) {
        for (const step of [stride, stride * (grid + 1)]) {
          const b = a + step
          if (b >= k || (step === stride && (a / stride) % (grid + 1) === grid)) continue
          const length = Math.hypot((data[b + 6] - data[a + 6]) * w, (data[b + 7] - data[a + 7]) * h)
          const measured = Math.hypot(data[b] - data[a], data[b + 1] - data[a + 1], data[b + 2] - data[a + 2])
          const j = (a / stride) * 2
          err[j] = Math.max(err[j], Math.abs(measured / length - 1))
          err[j + 1] = Math.max(
            err[j + 1],
            Math.hypot(data[b + 3] - data[a + 3], data[b + 4] - data[a + 4], data[b + 5] - data[a + 5]),
          )
        }
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, eb)
      gl.bufferData(gl.ARRAY_BUFFER, err, gl.STREAM_DRAW)
      gl.enableVertexAttribArray(3)
      gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 8, 0)

      gl.bindBuffer(gl.ARRAY_BUFFER, gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING))
    } else gl.disableVertexAttribArray(3)
    for (let a = 0; a < k; a += stride) data[a + 2] -= data[a + 9]
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, k), gl.DYNAMIC_DRAW)
    sheet.use()
    const shadow = n.shadow || debug === 8
    const rgb = parseInt(n.color.slice(1), 16)
    gl.uniform3f(loc('color'), (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255)
    gl.uniform2f(loc('size'), w, h)
    gl.uniform2f(loc('padding'), px, py)
    gl.uniform2f(loc('light'), lx, ly)
    gl.uniform1f(loc('pitch'), m.roll)
    gl.uniform1f(loc('elevation'), elevation)
    gl.uniform1f(loc('thickness'), t.thickness)
    gl.uniform1f(loc('glue'), n.coverage / 100)
    gl.uniform1f(loc('depth'), +n.depth)
    gl.uniform1f(loc('seed'), variation(n))
    gl.uniform1f(loc('grain'), t.grainScale)
    gl.uniform1f(loc('intensity'), t.grain)
    gl.uniform1f(loc('ambient'), t.ambient)
    gl.uniform1f(loc('roughness'), t.roughness)
    gl.uniform1f(loc('penumbra'), t.lightSize)
    gl.uniform1f(loc('fiberAngle'), (t.fiberAngle * Math.PI) / 180)
    gl.uniform1f(loc('exposure'), t.exposure)
    gl.uniform1f(loc('occlusion'), t.occlusion)
    gl.uniform2f(loc('medium'), t.absorption, t.scattering)
    gl.uniform1f(loc('grid'), grid)
    gl.uniform1i(loc('debug'), debug)
    gl.uniform1i(loc('shadow'), +shadow)
    gl.uniform1i(loc('flip'), +n.back)
    gl.uniform1i(loc('format'), ['Square', 'Flag', 'Bookmark', 'Divider'].indexOf(n.format))
    gl.uniform1i(
      loc('material'),
      ['Paper', 'Recycled', 'Kraft', 'Vellum', 'Transparent', 'Glossy'].indexOf(n.material),
    )
    gl.uniform1i(loc('pattern'), ['Plain', 'Lined', 'Grid', 'Dots'].indexOf(n.pattern))
    const triangles = grid * grid * 2
    const issue = (pass: number) => {
      gl.uniform1i(loc('pass'), pass)
      gl.drawElementsInstanced(gl.TRIANGLES, triangles * 3, gl.UNSIGNED_SHORT, 0, pass === 2 ? 2 : 1)
      stats.draws++
      stats.triangles += triangles * (pass === 2 ? 2 : 1)
    }
    const q = tile ? undefined : startTiming()
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (shadow) {
      gl.activeTexture(gl.TEXTURE2)
      if (mapWidth !== rw || mapHeight !== rh) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh)
        mapWidth = rw
        mapHeight = rh
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.disable(gl.SCISSOR_TEST)
      gl.viewport(0, 0, rw, rh)
      gl.uniform1i(loc('blocker'), 0)
      gl.enable(gl.DEPTH_TEST)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      issue(1)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      destination()
      gl.generateMipmap(gl.TEXTURE_2D)
      ground.use()
      gl.disable(gl.DEPTH_TEST)
      gl.uniform1f(ground.loc('softness'), spread)
      gl.uniform1f(ground.loc('ratio'), ratio)
      gl.uniform1f(
        ground.loc('opacity'),
        n.material === 'Transparent' ? 0.33 : n.material === 'Vellum' ? 0.64 : 1,
      )
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      stats.draws++
      stats.triangles++
      sheet.use()
      gl.uniform1i(loc('blocker'), 2)
    }
    if (debug !== 8) {
      gl.enable(gl.DEPTH_TEST)
      issue(n.depth && n.material !== 'Transparent' && n.material !== 'Vellum' && t.thickness > 0 ? 2 : 0)
    }
    endTiming(q)
    if (tile) gl.disable(gl.SCISSOR_TEST)
    else if ('transferToImageBitmap' in canvas && !flat.has(dst))
      dst.getContext('bitmaprenderer')!.transferFromImageBitmap(canvas.transferToImageBitmap())
    else {
      size(dst, rw, rh)
      const copy = dst.getContext('2d')!
      copy.globalCompositeOperation = 'copy'
      copy.drawImage(canvas, 0, 0, dst.width, dst.height)
    }
    stats.frames++
    return { at, lift, edge: at(0, h)[1], tip: at(w, h) }
  }
  // Pack active thumbnail outputs into a single GPU surface. The shadow
  // attachment and readback are reused across the whole frame.
  const pending: Request[] = []
  function batch() {
    if (!pending.length) return
    const cols = Math.ceil(Math.sqrt(pending.length))
    const rows = Math.ceil(pending.length / cols)
    const pixels = Math.min(
      480,
      Math.max(64, Math.ceil((pending[0][4] * 350 * (devicePixelRatio || 1)) / 16) * 16),
    )
    if (canvas.width !== cols * pixels) canvas.width = cols * pixels
    if (canvas.height !== rows * pixels) canvas.height = rows * pixels
    const q = startTiming()
    for (let i = 0; i < pending.length; i++) {
      tile = { x: (i % cols) * pixels, y: (rows - 1 - Math.floor(i / cols)) * pixels, size: pixels }
      render(...pending[i])
    }
    tile = null
    endTiming(q)
    const image = 'transferToImageBitmap' in canvas ? canvas.transferToImageBitmap() : canvas
    for (let i = 0; i < pending.length; i++) {
      const dst = pending[i][0]
      size(dst, pixels, pixels)
      const copy = dst.getContext('2d')!
      copy.globalCompositeOperation = 'copy'
      copy.drawImage(
        image,
        (i % cols) * pixels,
        Math.floor(i / cols) * pixels,
        pixels,
        pixels,
        0,
        0,
        pixels,
        pixels,
      )
    }
    if ('close' in image) image.close()
    pending.length = 0
    stats.batches++
  }
  function submit(...args: Request) {
    const [dst, n, m] = args
    if (batchSize >= 4 && flat.has(dst) && n.wind && !m.dropping && !m.manual && !m.grip) {
      pending.push([dst, n, { ...m }, args[3], args[4], args[5], args[6]])
      afterFrame(batch)
      const { w, h, at } = surface(n, m)
      const tip = at(w, h),
        bottom = at(0, h)
      return { at, lift: Math.max(tip[2], bottom[2]), tip, edge: bottom[1] }
    }
    return render(...args)
  }
  return { render: submit, release }
}
let shared: ReturnType<typeof renderer> | undefined
export function releasePaper(dst: HTMLCanvasElement) {
  shared?.release(dst)
}
export function renderPaper(
  dst: HTMLCanvasElement,
  n: Note,
  m: Motion,
  node: HTMLElement,
  zoom = 1,
  support?: Support,
  ao?: Visibility,
) {
  if (zoom < 0.85 && !dst.dataset.initialized) flat.add(dst)
  dst.dataset.initialized = '1'
  if (shared === undefined) shared = renderer()
  return shared?.render(dst, n, m, node, zoom, support, ao)
}
