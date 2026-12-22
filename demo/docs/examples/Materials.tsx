import { useState } from 'react'
import { StickyNote, createText, createNote } from '../../../src'

export default function PaperSettings() {
  const [note, setNote] = useState(() =>
    createNote({
      color: '#ffd0b3',
      wind: 20,
      curl: 28,
      attachment: 'Clip',
      y: 42,
      paper: { fiberAngle: 40, grain: 0.024 },
      blocks: [createText('In the breeze', { y: 102, size: 37, align: 'center' })],
    }),
  )
  return (
    <div>
      <label>
        Wind{' '}
        <input
          type="range"
          min="0"
          max="100"
          value={note.wind}
          onChange={(e) => setNote({ ...note, wind: Number(e.target.value) })}
        />{' '}
        {note.wind}
      </label>
      <div style={{ position: 'relative', width: 280, height: 340 }}>
        <StickyNote value={note} onChange={setNote} />
      </div>
    </div>
  )
}
