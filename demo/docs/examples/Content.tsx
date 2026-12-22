import { StickyNote, createText } from '../../../src'

const sun =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#ffbf50"/></svg>'

export default function Postcard() {
  return (
    <div style={{ position: 'relative', width: 280, height: 300 }}>
      <StickyNote
        defaultValue={{
          color: '#d6edff',
          y: 10,
          angle: -5,
          blocks: [createText('Sunday walk', { y: 194, size: 38, align: 'center' })],
          images: [
            {
              src: 'data:image/svg+xml,' + encodeURIComponent(sun),
              x: 157,
              y: 43,
              width: 70,
              height: 70,
            },
          ],
          strokes: [
            {
              d: 'M24 167 L109 66 L185 167 L219 125 L257 167 Z',
              color: '#234633',
              fill: '#77c8a2',
              width: 3,
            },
          ],
        }}
      />
    </div>
  )
}
