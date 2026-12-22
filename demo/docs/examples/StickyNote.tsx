import { useState } from 'react'
import { StickyNote, createNote, createText, formats } from '../../../src'
import type { Format, Material } from '../../../src'

export default function Paper() {
  const [note, setNote] = useState(() =>
    createNote({
      color: '#a5d8ff',
      angle: 4,
      curl: 24,
      canvas: [280, 280],
      blocks: [createText('A little reminder', { size: 36, y: 106, align: 'center' })],
    }),
  )
  const [width, height] = formats[note.format]
  return (
    <div>
      <div
        style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}
      >
        <label>
          Shape{' '}
          <select
            value={note.format}
            onChange={(e) =>
              setNote({
                ...note,
                format: e.target.value as Format,
                x: 0,
                y: 0,
              })
            }
          >
            {Object.keys(formats).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Paper{' '}
          <select
            value={note.material}
            onChange={(e) => setNote({ ...note, material: e.target.value as Material })}
          >
            {['Paper', 'Kraft', 'Recycled', 'Vellum', 'Glossy', 'Transparent'].map(
              (m) => (
                <option key={m}>{m}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Curl{' '}
          <input
            type="range"
            min="0"
            max="85"
            value={note.curl}
            onChange={(e) => setNote({ ...note, curl: Number(e.target.value) })}
          />
        </label>
      </div>
      <div style={{ display: 'grid', placeItems: 'center', height: 348 }}>
        <div style={{ position: 'relative', width, height }}>
          <StickyNote value={note} onChange={setNote} />
        </div>
      </div>
    </div>
  )
}
