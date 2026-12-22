import { StickyNote, createText } from '../../../src'

export default function FirstNote() {
  return (
    <div style={{ position: 'relative', width: 280, height: 300 }}>
      <StickyNote
        defaultValue={{
          y: 10,
          angle: -5,
          attachment: 'Pin',
          curl: 23,
          blocks: [
            createText('Friday', { x: 32, y: 32, size: 47 }),
            createText('Buy flowers', {
              x: 71,
              y: 108,
              width: 192,
              size: 32,
              checked: true,
            }),
            createText('Call Sam', {
              x: 71,
              y: 158,
              width: 192,
              size: 32,
              checked: false,
            }),
          ],
        }}
      />
    </div>
  )
}
