import { useId } from 'react'
import type { Attachment, Format } from './model'

let texture: string, glue: string
export function grain(adhesive = false) {
  if (typeof document === 'undefined') return ''
  if (adhesive ? glue : texture) return adhesive ? glue : texture
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')!
  c.width = c.height = 200
  let seed = 2342
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (adhesive) {
    for (let i = 0; i < 8000; i++) {
      const x = rand() * 200,
        y = rand() * 200,
        r = rand() * 1.2
      ctx.fillStyle = 'rgba(100,84,35,.3)'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,.66)'
      ctx.fillRect(x - r * 0.85, y - r * 0.85, r, r)
    }
    return (glue = 'url(' + c.toDataURL() + ')')
  }
  const data = ctx.createImageData(200, 200)
  for (let i = 0; i < data.data.length; i += 4) {
    const v = rand() * 255
    data.data.set([v, v, v, 255], i)
  }
  ctx.putImageData(data, 0, 0)
  for (let i = 0; i < 420; i++) {
    ctx.strokeStyle = rand() > 0.5 ? '#fff8' : '#0006'
    const x = rand() * 200,
      y = rand() * 200
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + rand() * 7 - 3, y + rand() * 7 - 3)
    ctx.stroke()
  }
  return (texture = 'url(' + c.toDataURL() + ')')
}

export function Fastener({ type }: { type: Attachment }) {
  const id = useId().replaceAll(':', '')
  if (type === 'None') return null
  if (type === 'Pin')
    return (
      <span className="sk-pin">
        <i />
      </span>
    )
  if (type === 'Tape') return <span className="sk-tape" style={{ backgroundImage: grain() }} />
  const wire =
    'M11 22V9C11 -1 26 -1 26 9V48C26 62 5 62 5 48V13C5 2 20 2 20 13V45C20 51 12 51 12 45L12 18'
  return (
    <svg className="sk-clip" viewBox="0 0 32 64" fill="none">
      <defs>
        <linearGradient id={id} x2=".23" y2=".95">
          {['#393638', '#fff', '#727378', '#dbdfdf', '#67686d', '#fff', '#4c4b51'].map((c, i) => (
            <stop key={i} offset={i / 6} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <path d={wire} stroke="#484849" strokeWidth="3.5" strokeLinecap="round" />
      <path d={wire} stroke={'url(#' + id + ')'} strokeWidth="2.8" strokeLinecap="round" />
      <path d={wire} stroke="white" strokeOpacity=".54" strokeWidth=".8" transform="translate(-.65)" />
    </svg>
  )
}
export function shape(format: Format, w: number, h: number, r: number) {
  const top =
    format === 'Divider'
      ? 'M0 29 H12 Q16 29 17 24 L23 6 Q25 0 30 0 H110 Q115 0 118 6 L124 24 Q126 29 131 29 H' + w
      : 'M0 0 H' + w
  if (format === 'Flag') return 'polygon(0 0,100% 0,91% 50%,100% 100%,0 100%)'
  if (format === 'Bookmark') return 'polygon(0 0,100% 0,100% 100%,50% 89%,0 100%)'
  return (
    'path("' +
    top +
    ' V' +
    (h - r) +
    ' Q' +
    (w - r * 0.15) +
    ' ' +
    (h - r * 0.29) +
    ' ' +
    (w - r) +
    ' ' +
    h +
    ' H0Z")'
  )
}
