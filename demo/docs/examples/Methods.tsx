import { useRef } from 'react'
import { StickyNote, createText } from '../../../src'
import type { StickyNoteHandle } from '../../../src'

export default function Actions() {
  const ref = useRef<StickyNoteHandle>(null)
  return (
    <div>
      <div
        style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}
      >
        <button onClick={() => ref.current?.edit(0)}>Edit</button>
        <button onClick={() => ref.current?.addText(true)}>Add task</button>
        <button onClick={() => ref.current?.peel()}>Peel</button>
        <button onClick={() => ref.current?.restick()}>Re-stick</button>
        <button onClick={() => ref.current?.press()}>Press</button>
      </div>
      <div style={{ position: 'relative', width: 280, height: 328, margin: 'auto' }}>
        <StickyNote
          ref={ref}
          defaultValue={{
            y: 32,
            angle: 3,
            color: '#d0b6ff',
            curl: 34,
            blocks: [createText('This weekend', { size: 36 })],
          }}
        />
      </div>
    </div>
  )
}
