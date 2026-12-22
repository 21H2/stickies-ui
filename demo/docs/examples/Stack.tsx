import { useState } from 'react'
import { StickyNote, createNote, createText, stack } from '../../../src'

export default function Stack() {
  const [notes, setNotes] = useState(() =>
    ['Ideas', 'Sketches'].map((text, i) =>
      createNote({
        format: 'Mini',
        color: i ? '#ffadbd' : '#ffed78',
        x: 4 + i * 98,
        y: 20 + i * 82,
        angle: i ? 6 : -4,
        blocks: [createText(text, { width: 144, size: 30, align: 'center' })],
      }),
    ),
  )
  const supports = stack(notes)
  return (
    <div style={{ position: 'relative', width: 284, height: 300 }}>
      {notes.map((note, i) => (
        <StickyNote
          key={i}
          value={note}
          support={supports[i]}
          onChange={(next) => setNotes((old) => old.map((n, j) => (j === i ? next : n)))}
        />
      ))}
    </div>
  )
}
