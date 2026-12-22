import { useState } from 'react'
import { fitPaper, motion, formats } from '../src'
import type { Note, Settings } from '../src'
import { renderPaper, releasePaper } from '../src/renderer'

export function Calibration({
  note,
  node,
  apply,
}: {
  note: Note
  node: () => HTMLElement
  apply: (t: Settings) => void
}) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  async function calibrate(file: File) {
    setBusy(true)
    setStatus('Reading reference…')
    const dst = document.createElement('canvas')
    try {
      const bitmap = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      const c = canvas.getContext('2d', { willReadFrequently: true })!
      c.globalCompositeOperation = 'copy'
      c.drawImage(bitmap, 0, 0, 128, 128)
      bitmap.close()
      const reference = c.getImageData(0, 0, 128, 128)
      const [w, h] = formats[note.format]
      let pass = 0
      const initial = { ...(note.paper as Settings), debug: 0, occlusion: 0 }
      const result = await fitPaper(reference, initial, async (paper) => {
        if (pass % 4 === 0) {
          setStatus('Fitting stock and exposure… ' + pass + '/33')
          await new Promise(requestAnimationFrame)
        }
        pass++
        if (
          !renderPaper(
            dst,
            { ...note, wind: 0, shadow: false, paper },
            motion(),
            node(),
            0.5 / devicePixelRatio,
          )
        )
          throw Error('Calibration requires WebGL 2.')
        const sx = dst.width / parseFloat(dst.style.width),
          sy = dst.height / parseFloat(dst.style.height)
        c.drawImage(
          dst,
          -parseFloat(dst.style.left) * sx,
          -parseFloat(dst.style.top) * sy,
          w * sx,
          h * sy,
          0,
          0,
          128,
          128,
        )
        return c.getImageData(0, 0, 128, 128)
      })
      const { before, after, paper } = result
      apply(paper)
      setStatus(
        'Loss ' +
          before.loss.toFixed(4) +
          ' → ' +
          after.loss.toFixed(4) +
          ' · SSIM ' +
          after.ssim.toFixed(3) +
          ' · ΔOK ' +
          after.oklab.toFixed(4) +
          ' · linear RMSE ' +
          after.rmse.toFixed(4),
      )
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Could not read reference')
    } finally {
      releasePaper(dst)
      setBusy(false)
    }
  }
  return (
    <details className="reference">
      <summary>Reference calibration</summary>
      <p>
        Use a square image cropped to the paper edges, with matching artwork and light. Fitting uses a still
        sheet with shadows and ambient occlusion off.
      </p>
      <input
        aria-label="Reference image"
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void calibrate(file)
          e.target.value = ''
        }}
      />
      <p role="status">{status}</p>
    </details>
  )
}
