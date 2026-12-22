import { formats } from './model.ts'
import type { Note } from './model.ts'
export const fonts = {
  Hand: 'Caveat, cursive',
  Marker: '"Permanent Marker", cursive',
  Print: 'Kalam, cursive',
  Sans: 'system-ui, sans-serif',
}



/** Rasterize ink once per edit. Paper and glue are shaded independently of the ink. */
export function paint(n: Note, source: HTMLCanvasElement, node: HTMLElement,density:number) {
  const [w, h] = formats[n.format],
    [cw, ch] = n.canvas ?? [w, h]
  const sc = Math.min(w / cw, h / ch)
  source.width = density * w
  source.height = density * h
  const c = source.getContext('2d')!
  c.scale(density, density)
  c.translate((w - cw * sc) / 2, (h - ch * sc) / 2)
  c.scale(sc, sc)
  node.querySelectorAll<HTMLImageElement>('.sk-photo').forEach((img, i) => {
    const p = n.images[i]
    if (img.naturalWidth && p) c.drawImage(img, p.x, p.y, p.width, p.height)
  })
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const [i,b] of n.blocks.entries()) {
    if(String(i)===node.dataset.edit)continue
    const em = b.size
    c.save()
    c.translate(b.x, b.y)
    c.rotate(((b.angle || 0) * Math.PI) / 180)
    c.font = (b.font === 'Hand' ? 600 : 400) + ' ' + em + 'px ' + fonts[b.font]
    c.strokeStyle = c.fillStyle = b.color
    const metrics = c.measureText('Ag')
    const baseline = (em * 1.14 + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
    if (b.checked !== undefined) {
      c.lineWidth = 1.8
      c.beginPath()
      c.roundRect(-em * 1.08, em * 0.23, em * 0.7, em * 0.7, em * 0.1)
      c.stroke()
      if (b.checked) {
        c.beginPath()
        c.moveTo(-em, em * 0.48)
        c.lineTo(-em * 0.82, em * 0.75)
        c.lineTo(-em * 0.26, em * 0.12)
        c.lineWidth = 2.7
        c.stroke()
        c.globalAlpha = 0.68
      }
    }
    let row = 0
    function print(line: string) {
      const length = c.measureText(line).width
      const x = b.align === 'center' ? (b.width - length) / 2 : 0
      const y = row++ * em * 1.14
      c.fillText(line, x, y + baseline)
      if (b.checked) {
        c.beginPath()
        c.moveTo(x - 3, y + em * 0.66)
        c.lineTo(x + length, y + em * 0.49)
        c.lineWidth = 2
        c.stroke()
      }
    }
    for (const line of b.text.split('\n')) {
      let part = ''
      for (const word of line.split(/(\s+)/)) {
        if (part && c.measureText(part + word).width > b.width) {
          print(part.trimEnd())
          part = ''
        }
        for (const char of word) {
          if (part && c.measureText(part + char).width > b.width) {
            print(part)
            part = ''
          }
          part += char
        }
      }
      print(part.trimEnd())
    }
    c.restore()
  }
  for (const s of n.strokes) {
    const p = new Path2D(s.d)
    if (s.fill) {
      c.fillStyle = s.fill
      c.fill(p)
    }
    c.strokeStyle = s.color
    c.lineWidth = s.width
    c.stroke(p)
  }
}

