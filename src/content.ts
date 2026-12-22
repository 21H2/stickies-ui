import { formats } from './model.ts'
import type { Note, Block } from './model.ts'
export const fonts = {
  Hand: 'Caveat, cursive',
  Marker: '"Permanent Marker", cursive',
  Print: 'Kalam, cursive',
  Sans: 'system-ui, sans-serif',
}

// Ink belongs to the paper. Repainting at a new zoom must reproduce each mark.
function pen(seed: number) {
  let state = seed | 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return state / 2147483648
  }
}

function writeLine(
  c: CanvasRenderingContext2D,
  block: Block,
  line: string,
  x: number,
  y: number,
  seed: number,
) {
  // Keep shaping, bidirectional layout and combined marks intact for complex scripts.
  if (block.font === 'Sans' || /[^\x20-\x7e\u00a0-\u024f\u2010-\u2027]/.test(line)) {
    c.fillText(line, x, y)
    return
  }
  const random = pen(seed)
  const em = block.size
  const strength = block.font === 'Marker' ? 0.75 : 1
  const slope = random() * 0.029
  const phase = random() * Math.PI
  const width = c.measureText(line).width
  let offset = 0
  for (let i = 0; i < line.length; i++) {
    const letter = line[i]
    const w = c.measureText(letter).width
    const drift = (offset - width / 2) * slope + em * 0.044 * Math.sin(phase + (offset / em) * 1.45)
    c.save()
    c.translate(x + offset + w / 2 + random() * em * 0.014, y + strength * (drift + random() * em * 0.036))
    c.rotate(strength * random() * 0.095)
    c.transform(1 + random() * 0.042, 0, random() * 0.063, 1 + random() * 0.068, 0, 0)
    c.globalAlpha *= 0.955 + random() * 0.045
    c.fillText(letter, -w / 2, 0)
    c.restore()
    // Advance by the shaped pair so the line stays aligned with the DOM editor.
    const next = line[i + 1]
    if (next) offset += c.measureText(letter + next).width - c.measureText(next).width
  }
}

/** Rasterize ink once per edit. Paper and glue are shaded independently of the ink. */
export function paint(n: Note, source: HTMLCanvasElement, node: HTMLElement, density: number) {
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
  for (const [i, b] of n.blocks.entries()) {
    if (String(i) === node.dataset.edit) continue
    const em = b.size
    const seed = Math.imul((n.seed ?? 42) + 19, 2654435761) ^ Math.imul(i + 1, 1597334677)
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
      if (b.font === 'Sans') c.roundRect(-em * 1.08, em * 0.23, em * 0.7, em * 0.7, em * 0.1)
      else {
        const random = pen(seed)
        c.save()
        c.translate(-em * 0.73, em * 0.58)
        c.rotate(random() * 0.1)
        const side = em * 0.34
        const wobble = () => side * random() * 0.09
        c.moveTo(-side, -side * 0.86)
        c.quadraticCurveTo(-side + wobble(), 0, -side + wobble(), side)
        c.quadraticCurveTo(0, side + wobble(), side, side + wobble())
        c.quadraticCurveTo(side + wobble(), 0, side + wobble(), -side)
        c.quadraticCurveTo(0, -side + wobble(), -side * 1.05, -side)
        c.restore()
      }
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
      writeLine(c, b, line, x, y + baseline, seed ^ Math.imul(row, 2246822519))
      if (b.checked) {
        c.beginPath()
        c.moveTo(x - 3, y + em * 0.66)
        c.quadraticCurveTo(x + length * 0.55, y + em * 0.46, x + length + 3, y + em * 0.49)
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
