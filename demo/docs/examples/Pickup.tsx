import { useState } from 'react'
import { StickyNote, createNote, createText } from '../../../src'

export default function Placement() {
  const [click, setClick] = useState(true)
  const [note, setNote] = useState(() =>
    createNote({
      format: 'Flag',
      y: 68,
      x: 24,
      color: '#ffbc76',
      blocks: [
        createText('Move me', { x: 12, width: 180, y: 12, size: 36, align: 'center' }),
      ],
    }),
  )
  return (
    <div style={{ position: 'relative', width: 280, height: 220, textAlign: 'center' }}>
      <label>
        <input
          type="checkbox"
          checked={click}
          onChange={(e) => setClick(e.target.checked)}
        />
        Click to place
      </label>
      <StickyNote value={note} onChange={setNote} pickup={click ? 'click' : 'drag'} />
      <output style={{ display: 'block', marginTop: 165 }}>
        x {Math.round(note.x)} · y {Math.round(note.y)} · {Math.round(note.angle)}°
      </output>
    </div>
  )
}
