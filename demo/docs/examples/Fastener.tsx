import { useState } from 'react'
import { Fastener } from '../../../src'
import type { Attachment } from '../../../src'

const types: Attachment[] = ['Pin', 'Tape', 'Clip', 'None']

export default function Swatch() {
  const [type, setType] = useState<Attachment>('Tape')
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        {types.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => setType(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div
        style={{
          position: 'relative',
          width: 244,
          padding: '68px 0',
          background: '#ffcad6',
          margin: '54px auto 26px',
          textAlign: 'center',
          transform: 'rotate(-4deg)',
          boxShadow: '2px 5px 10px #0002',
        }}
      >
        <Fastener type={type} />
        Studio notes
      </div>
    </div>
  )
}
