import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Check,
  Plus,
  Layers,
  Blend,
  StickyNote as NoteIcon,
  FlipHorizontal2,
  Trash2,
  Copy,
  X,
  Wind,
  RotateCw,
  MoveDiagonal2,
  Grip,
  Timer,
  ArrowDownToLine,
  Square,
  ScanLine,
} from 'lucide-react'
import { colors, formats, Fastener, adhesion, lifetime } from '../src'
import type { Note, Format, Material, Pattern, Attachment } from '../src'

export function IconButton({
  label,
  children,
  active,
  onClick,
  disabled = false,
}: {
  label: string
  children: ReactNode
  active?: boolean
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      className={'icon' + (active ? ' active' : '')}
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
export function Toggle({
  label,
  checked,
  change,
}: {
  label: string
  checked: boolean
  change: () => void
}) {
  return (
    <button role="switch" aria-label={label} aria-checked={checked} onClick={change} className="switch">
      <i />
    </button>
  )
}
function Row({ children, label, icon }: { children: ReactNode; label: string; icon?: ReactNode }) {
  return (
    <div className="row">
      <span>
        {icon}
        {label}
      </span>
      {children}
    </div>
  )
}
function Range({
  label,
  value,
  set,
  min = 0,
  max = 100,
  unit = '%',
  icon,
}: {
  label: string
  value: number
  set: (v: number) => void
  min?: number
  max?: number
  unit?: string
  icon?: ReactNode
}) {
  return (
    <div className="range">
      <Row label={label} icon={icon}>
        <output>
          {value}
          {unit}
        </output>
      </Row>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </div>
  )
}
function Select({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: string[]
  change: (v: string) => void
}) {
  return (
    <div className="select">
      {label === 'Material' && <i className={'sample ' + value} />}
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown />
    </div>
  )
}
export const types = Object.keys(formats) as Format[]
export function Thumb({ format, index }: { format: Format; index: number }) {
  return (
    <div className="mini-shadow">
      <div
        className={'mini ' + format}
        style={{ backgroundColor: colors[[0, 4, 2, 3, 5, 1][index]][1] }}
      />
    </div>
  )
}
export function Inspector({
  n,
  patch,
  reset,
  copy,
  remove,
  peel,
  restick,
  life,
  close,
}: {
  n: Note
  patch: (diff: Partial<Note>) => void
  reset: () => void
  copy: () => void
  remove: () => void
  peel: () => void
  restick: () => void
  life: number
  close: () => void
}) {
  const [physics, setPhysics] = useState(false),
    [all, setAll] = useState(false)
  const locked = n.attachment !== 'None'
  const curl = n.format !== 'Flag' && n.format !== 'Bookmark'
  const duration = lifetime(n)
  const fasteners = (
    <section>
      <h3>Attachment</h3>
      <div className="fasteners">
        {(['None', 'Pin', 'Tape', 'Clip'] as Attachment[]).map((a) => (
          <button
            key={a}
            aria-pressed={n.attachment === a}
            className={n.attachment === a ? 'chosen' : ''}
            onClick={() => patch({ attachment: a })}
          >
            <div className="mini-fast sk-shadow-on">
              {a === 'None' ? <span className="nothing" /> : <Fastener type={a} />}
            </div>
            {a}
          </button>
        ))}
      </div>
    </section>
  )
  return (
    <aside>
      <div className="aside-top">
        <h2>Customize</h2>
        <IconButton label="Reset note style" onClick={reset}>
          <RotateCcw />
        </IconButton>
        <span className="mobile">
          <IconButton label="Close" onClick={close}>
            <X />
          </IconButton>
        </span>
      </div>
      <div className="segments">
        {['Appearance', 'Physics'].map((t, i) => (
          <button key={t} aria-pressed={physics === !!i} onClick={() => setPhysics(!!i)}>
            {t}
          </button>
        ))}
      </div>
      <div className="scroll" key={String(physics)}>
        {n.fallen && (
          <section>
            <button className="primary full" onClick={restick}>
              Re-stick note
            </button>
          </section>
        )}
        {!physics ? (
          <>
            <section>
              <h3>Note type</h3>
              <div className="types">
                {types.map((f, i) => (
                  <button
                    key={f}
                    aria-pressed={n.format === f}
                    className={n.format === f ? 'chosen' : ''}
                    onClick={() =>
                      patch({
                        format: f,
                        canvas:
                          n.canvas ??
                          (n.blocks.length || n.images.length || n.strokes.length
                            ? formats[n.format]
                            : undefined),
                      })
                    }
                  >
                    <Thumb format={f} index={i} />
                    {f}
                  </button>
                ))}
              </div>
            </section>
            <section className="color-section">
              <h3>
                Color
                <button className="muted" onClick={() => setAll(!all)}>
                  {colors.find((c) => c[1] === n.color)?.[0] ?? n.color}
                  {all ? <ChevronUp /> : <ChevronDown />}
                </button>
              </h3>
              <div className="colors">
                {colors.slice(0, all ? 28 : 13).map(([name, c]) => (
                  <button
                    title={name}
                    key={name}
                    aria-label={name}
                    aria-pressed={n.color === c}
                    style={{ background: c }}
                    className={c === n.color ? 'swatch picked' : 'swatch'}
                    onClick={() => patch({ color: c })}
                  >
                    {n.color === c && <Check />}
                  </button>
                ))}
                {!all && (
                  <button
                    className="swatch multi"
                    title="More colors"
                    aria-label="More colors"
                    onClick={() => setAll(true)}
                  >
                    <Plus />
                  </button>
                )}
              </div>
              {all && (
                <label className="custom">
                  <input
                    type="color"
                    value={n.color}
                    onChange={(e) => patch({ color: e.target.value })}
                  />
                  Custom color <code>{n.color}</code>
                </label>
              )}
            </section>
            <section className="material">
              <Row label="Material">
                <Select
                  label="Material"
                  value={n.material}
                  options={['Paper', 'Recycled', 'Kraft', 'Vellum', 'Transparent', 'Glossy']}
                  change={(v) => patch({ material: v as Material })}
                />
              </Row>
              <Row label="Pattern">
                <Select
                  label="Pattern"
                  value={n.pattern}
                  options={['Plain', 'Lined', 'Grid', 'Dots']}
                  change={(v) => patch({ pattern: v as Pattern })}
                />
              </Row>
            </section>
            {fasteners}
            <section>
              <h3>Effects</h3>
              <Row label="Shadow" icon={<Blend />}>
                <Toggle label="Shadow" checked={n.shadow} change={() => patch({ shadow: !n.shadow })} />
              </Row>
              <Row label="Depth" icon={<Layers />}>
                <Toggle label="Depth" checked={n.depth} change={() => patch({ depth: !n.depth })} />
              </Row>
              {curl && (
                <>
                  <Row label="Page curl" icon={<NoteIcon />}>
                    <Toggle
                      label="Page curl"
                      checked={!!n.curl}
                      change={() => patch({ curl: n.curl ? 0 : 18 })}
                    />
                  </Row>
                  {!!n.curl && (
                    <Range label="Curl size" value={n.curl} max={85} set={(curl) => patch({ curl })} />
                  )}
                </>
              )}
            </section>
            <section>
              <Range
                label="Rotation"
                icon={<RotateCw />}
                min={-180}
                max={180}
                unit="°"
                value={Math.round(n.angle)}
                set={(angle) => patch({ angle })}
              />
              <Range
                label="Size"
                icon={<MoveDiagonal2 />}
                min={40}
                max={190}
                value={Math.round(n.scale * 100)}
                set={(v) => patch({ scale: v / 100 })}
              />
            </section>
          </>
        ) : (
          <>
            <section>
              <Row label="Simulate physics" icon={<SlidersHorizontal />}>
                <Toggle
                  label="Simulate physics"
                  checked={n.physics}
                  change={() => patch({ physics: !n.physics })}
                />
              </Row>
              <Range
                label="Wind"
                value={n.wind}
                icon={<Wind />}
                set={(wind) => patch({ wind, physics: true })}
              />
              <p>Gusts bend the free edge. Try a lighter material or a narrower glue strip.</p>
            </section>
            <section>
              <h3>
                Adhesion <span className="muted">{Math.round(adhesion(n) * 100)}% grip</span>
              </h3>
              <p>Pull any edge to peel. Hold the paper down or rub across the glue strip to stick it back.</p>
              <Row label="Surface">
                <Select
                  label="Surface"
                  value={n.surface}
                  options={['Glass', 'Wood', 'Wall', 'Fabric']}
                  change={(v) => patch({ surface: v as Note['surface'] })}
                />
              </Row>
              <Range
                label="Glue strength"
                icon={<Grip />}
                value={n.tack}
                set={(tack) => patch({ tack })}
              />
              <Range
                label="Glue coverage"
                icon={<ScanLine />}
                value={n.coverage}
                set={(coverage) => patch({ coverage })}
              />
              <Row label="Show back" icon={<FlipHorizontal2 />}>
                <Toggle label="Show back" checked={n.back} change={() => patch({ back: !n.back })} />
              </Row>
              <Row label="Leave imprint" icon={<Square />}>
                <Toggle
                  label="Leave imprint"
                  checked={n.imprint}
                  change={() => patch({ imprint: !n.imprint })}
                />
              </Row>
              <Row label={'Re-sticks · ' + n.cycles}>
                <button className="muted" onClick={() => patch({ cycles: 0 })}>
                  Renew glue <RotateCcw />
                </button>
              </Row>
            </section>
            {fasteners}
            <section>
              <Row label="Age adhesive" icon={<Timer />}>
                <Toggle
                  label="Age adhesive"
                  checked={n.lifetime > 0}
                  change={() => patch({ lifetime: n.lifetime ? 0 : 30, physics: true })}
                />
              </Row>
              {n.lifetime > 0 && (
                <Range
                  label="Base hold time"
                  min={2}
                  max={180}
                  unit="s"
                  value={n.lifetime}
                  set={(lifetime) => patch({ lifetime })}
                />
              )}
              <p>
                {n.contact===0?"Loose. Hold the note down to reattach it.":locked
                  ? 'Remove the attachment to allow a fall.'
                  : !n.physics
                    ? 'Physics is paused.'
                    : n.back
                      ? 'Flip to the front to resume.'
                      : n.fallen
                        ? 'The note has fallen.'
                        : isFinite(duration)
                          ? 'Estimated fall in ' +
                            Math.ceil(duration * life) +
                            's. Simulated time depends on grip and wind.'
                          : 'Aging is off. The note stays attached while it has grip.'}
              </p>
              {!n.fallen && (
                <button className="outline full" onClick={peel}>
                  <ArrowDownToLine />
                  Peel & drop
                </button>
              )}
            </section>
          </>
        )}
        <section className="actions">
          <button onClick={() => patch({ back: !n.back })}>
            <FlipHorizontal2 />
            {n.back ? 'Show front' : 'Flip note'}
          </button>
          <button onClick={copy}>
            <Copy />
            Duplicate
          </button>
          <IconButton label="Delete note" onClick={remove}>
            <Trash2 />
          </IconButton>
        </section>
      </div>
    </aside>
  )
}
