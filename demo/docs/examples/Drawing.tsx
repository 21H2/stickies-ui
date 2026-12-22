import { useState } from 'react'
import { StickyNote, createText } from '../../../src'
import type { Tool } from '../../../src'

const tools: Tool[] = ['draw', 'eraser', 'text', 'list', 'select']

export default function Sketch() {
  const [tool, choose] = useState<Tool>('draw')
  const [ink, setInk] = useState('#244dc1')
  return (
    <div>
      <div
        style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}
      >
        {tools.map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={t === tool}
            onClick={() => choose(t)}
          >
            {t}
          </button>
        ))}
        <input
          aria-label="Ink"
          type="color"
          value={ink}
          onChange={(e) => setInk(e.target.value)}
        />
      </div>
      <div style={{ position: 'relative', width: 280, height: 318, margin: 'auto' }}>
        <StickyNote
          tool={tool}
          ink={ink}
          penSize={4}
          onToolDone={() => choose('select')}
          defaultValue={{
            y: 28,
            pattern: 'Dots',
            color: '#c3fbe6',
            blocks: [createText('Draw a flower', { size: 32, y: 20, align: 'center' })],
          }}
        />
      </div>
    </div>
  )
}
