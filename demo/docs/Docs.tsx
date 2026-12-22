import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { Copy, Check, Search } from 'lucide-react'
import { formats } from '../../src'
import { author, portfolio, registry, repo, pages, pathFor, groups } from './pages'
import type { Page } from './pages'
import { tables, initial } from './reference'
import './docs.css'

const components = import.meta.glob<ComponentType>('./examples/*.tsx', { eager: true, import: 'default' })
const sources = import.meta.glob<string>('./examples/*.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
})
const packages = { npm: 'npm install', pnpm: 'pnpm add', yarn: 'yarn add', bun: 'bun add' }
const fieldId = (table: string, key: string) => table.toLowerCase() + '-' + key
const fieldLinks = pages.flatMap((page) =>
  page.tables.flatMap((name) =>
    Object.entries(tables[name]).map(([key, [type, help]]) => ({
      href: pathFor(page) + '#' + fieldId(name, key),
      label: key,
      name,
      search: [key, type, help].join(' ').toLowerCase(),
    })),
  ),
)

function Navigation({ page }: { page: Page }) {
  const [query, search] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const q = query.trim().toLowerCase()
  const hits = pages.filter((p) =>
    (p.title + ' ' + p.description + ' ' + p.tables.join(' ')).toLowerCase().includes(q),
  )
  const fields = fieldLinks
    .filter((f) => f.search.includes(q))
    .sort((a, b) => Number(b.label.toLowerCase() === q) - Number(a.label.toLowerCase() === q))
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key !== '/' ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        (e.target as Element)?.closest('input,textarea,select,[contenteditable]')
      )
        return
      e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <aside className="doc-nav">
      <label className="doc-search">
        <Search size={15} />
        <input
          ref={input}
          type="search"
          placeholder="Search docs"
          aria-label="Search docs"
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') search('')
            if (e.key === 'Enter' && q) {
              const exact = fields.find((f) => f.label.toLowerCase() === q)
              const target = exact?.href ?? (hits[0] ? pathFor(hits[0]) : fields[0]?.href)
              if (target) {
                search('')
                location.href = target
              }
            }
          }}
        />
        {!query && <kbd>/</kbd>}
      </label>
      <select
        aria-label="Documentation page"
        value={pathFor(page)}
        onChange={(e) => (location.href = e.target.value)}
      >
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {pages
              .filter((p) => p.group === group)
              .map((p) => (
                <option key={p.slug} value={pathFor(p)}>
                  {p.title}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <nav
        aria-label="Documentation"
        className={q ? 'searching' : ''}
        onClick={(e) => {
          if ((e.target as Element).closest('a')) search('')
        }}
      >
        {q ? (
          <>
            {!hits.length && !fields.length && <p>No matching pages or fields.</p>}
            {hits.map((p) => (
              <a key={p.slug} href={pathFor(p)}>
                {p.title}
              </a>
            ))}
            {fields.map((f) => (
              <a key={f.href} href={f.href}>
                <code>{f.label}</code> <small>{f.name}</small>
              </a>
            ))}
          </>
        ) : (
          groups.map((group) => (
            <div key={group}>
              <strong>{group}</strong>
              {pages
                .filter((p) => p.group === group)
                .map((p) => (
                  <a key={p.slug} href={pathFor(p)} aria-current={page === p ? 'page' : undefined}>
                    {p.title}
                  </a>
                ))}
            </div>
          ))
        )}
      </nav>
    </aside>
  )
}

function CopyButton({ text, label = 'Copy code' }: { text: string; label?: string }) {
  const [status, set] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (status === 'manual') area.current?.select()
    if (status === 'Copied') {
      const timer = setTimeout(() => set(''), 1800)
      return () => clearTimeout(timer)
    }
  }, [status])
  return (
    <div className="doc-copy">
      <button
        type="button"
        aria-label={label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set('Copied')
          } catch {
            set('manual')
          }
        }}
      >
        {status === 'Copied' ? <Check size={15} /> : <Copy size={15} />}
        <span aria-live="polite">{status === 'Copied' ? 'Copied' : 'Copy'}</span>
      </button>
      {status === 'manual' && (
        <textarea
          readOnly
          aria-label="Select and copy"
          ref={area}
          rows={5}
          value={text}
          onBlur={() => set('')}
        />
      )}
    </div>
  )
}

function Code({ text }: { text: string }) {
  const tokens = text.split(
    /('[^'\n]*'|"[^"\n]*"|\b(?:import|from|return|export|default|function|type|const|async|await|true|false)\b|\b\d+(?:\.\d+)?\b)/g,
  )
  return (
    <pre tabIndex={0}>
      <code>
        {tokens.map((token, i) =>
          i % 2 === 0 ? (
            token
          ) : (
            <span key={i} className={/^['"]/.test(token) ? 'str' : /^\d/.test(token) ? 'num' : 'kw'}>
              {token}
            </span>
          ),
        )}
      </code>
    </pre>
  )
}
function Install() {
  const [manager, choose] = useState<keyof typeof packages>('npm')
  const command = packages[manager] + ' stickies-ui'
  return (
    <>
      <h2>Installation</h2>
      <p>Requires React and React DOM 18 or later.</p>
      <div className="doc-bar">
        {(Object.keys(packages) as (keyof typeof packages)[]).map((m) => (
          <button key={m} aria-pressed={manager === m} onClick={() => choose(m)}>
            {m}
          </button>
        ))}
      </div>
      <div className="doc-command">
        <code>{command}</code>
        <CopyButton text={command} label="Copy install command" />
      </div>
      <h2>Your first note</h2>
      <p>
        Import the stylesheet once. Give the note a positioned parent with room to move. Try checking off a
        task or peeling the bottom corner.
      </p>
    </>
  )
}

function Example({ name }: { name: string }) {
  const [showCode, show] = useState(false)
  const [revision, reset] = useState(0)
  const file = './examples/' + name + '.tsx'
  const Preview = components[file]
  const source =
    "'use client'\n\nimport 'stickies-ui/style.css'\n" +
    sources[file].replaceAll("'../../../src'", "'stickies-ui'").trim()
  return (
    <div className="doc-example">
      <div className="doc-bar">
        <button aria-pressed={!showCode} onClick={() => show(false)}>
          Preview
        </button>
        <button aria-pressed={showCode} onClick={() => show(true)}>
          Code
        </button>
        <button
          className="doc-reset"
          onClick={() => {
            reset((v) => v + 1)
            show(false)
          }}
        >
          Reset
        </button>
        <CopyButton text={source} />
      </div>
      <div hidden={showCode} className="doc-stage" data-paper-viewport="">
        <Preview key={revision} />
      </div>
      <div hidden={!showCode}>
        <Code text={source} />
      </div>
    </div>
  )
}

function Reference({ name }: { name: string }) {
  const hideDefaults = [
    'Utilities',
    'Fastener',
    'Photo',
    'Stroke',
    'Support',
    'ShellState',
    'ContactPoint',
    'Visibility',
    'Pixels',
  ].includes(name)
  return (
    <section className="doc-table">
      <h2 id={name}>
        {name === 'StickyNoteProps' || name === 'Fastener'
          ? 'Props'
          : name === 'StickyNoteHandle'
            ? 'Methods'
            : name === 'Utilities'
              ? 'Exports'
              : name}
      </h2>
      {name === 'StickyNoteProps' && (
        <p>
          All props are optional. Use <code>defaultValue</code> to let the component manage its state. For a
          controlled note, pass both <code>value</code> and <code>onChange</code>. See the{' '}
          <a href="/docs/note">Note fields</a> for paper and content options.
        </p>
      )}
      {name === 'Settings' && (
        <p>
          The values below are the library defaults. Ranges correspond to the controls in the{' '}
          <a href="/lab">paper lab</a>.
        </p>
      )}
      {name === 'Block' && (
        <p>
          Pass text to <code>createText</code> as its first argument. Supply any other fields in the optional
          second argument.
        </p>
      )}
      <dl>
        {Object.entries(tables[name]).map(([key, [type, description, fallback]]) => {
          const value = initial[name]?.[key]
          const display =
            fallback ??
            (value === undefined || key === 'text' ? undefined : Array.isArray(value) ? '[]' : String(value))
          const id = fieldId(name, key)
          return (
            <div key={key} id={id}>
              <dt>
                <a href={'#' + id}>
                  <code>{key}</code>
                </a>
              </dt>
              <dd>
                <code>{type}</code>
                {!hideDefaults && display !== undefined && (
                  <span>
                    Default <code>{display}</code>
                  </span>
                )}
                <p>{description}</p>
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
const utilityExample = `import { advance, createNote, motion, surface } from 'stickies-ui'

const note = createNote({ curl: 30, wind: 20 })
const state = motion()
advance(state, note, 1 / 160)
const mesh = surface(note, state)
const [x, y, z] = mesh.at(mesh.w, mesh.h)`
const modelExample = `import { createNote, createText } from 'stickies-ui'

const note = createNote({
  format: 'Wide',
  color: '#a3ecc3',
  blocks: [createText('Plan the weekend')],
})`
function Guide({ slug }: { slug: string }) {
  switch (slug) {
    case '':
      return (
        <>
          <h2>Using the component</h2>
          <p>
            Choose Code to see the full example. In a React Server Components project, keep the interactive
            example in a client component. Save changes with{' '}
            <a href="/docs/sticky-note#stickynoteprops-onChange">onChange</a> if they should survive a reload.
          </p>
          <p>
            To design a note visually, open the <a href="/playground">playground</a> and select Get code. The{' '}
            <a href="/lab">paper lab</a> exports material settings as JSON.
          </p>
        </>
      )
    case 'interaction':
      return (
        <>
          <h2>Moving and peeling</h2>
          <p>
            Drag the middle or hold Alt while grabbing an edge. With click placement, click once to lift and
            again to drop. Use the wheel, Q and E, or a second finger to rotate while holding. Shift with Q or
            E adjusts one degree at a time. Escape cancels.
          </p>
          <p>
            Pull an edge inward to peel it. Release partway to keep the fold, then pick up at that point.
            Press or rub the glue strip to reattach.
          </p>
          <h2>Keyboard controls</h2>
          <p>
            Tab to a note. Use the arrow keys to move it, Space to press it down and Enter to edit. Escape
            ends editing. Enter in a checklist adds a task when space allows.
          </p>
          <h2>Playground shortcuts</h2>
          <p>
            V selects, P picks and places, H pans, N adds a note, T writes, D draws and L adds a task. The
            playground saves changes in this browser. Choose More and Export JSON to keep a separate copy.
          </p>
          <p>
            The editor works without WebGL 2 using flat paper. Reduced motion limits flutter and shortens
            release animations.
          </p>
        </>
      )
    case 'sticky-note':
      return (
        <>
          <h2>Managing state</h2>
          <p>
            The example feeds each change back to the same note. Use <a href="/docs/methods">ref methods</a>{' '}
            for actions such as editing or re-sticking. Set <code>readOnly</code> for a display-only note.
          </p>
        </>
      )
    case 'fastener':
      return (
        <>
          <h2>Positioning</h2>
          <p>
            The fastener is decorative and uses absolute positioning. Place it in a relatively positioned
            parent. For a working attachment that prevents timed falls, set <code>attachment</code> on the{' '}
            <a href="/docs/note#note-attachment">note itself</a>.
          </p>
        </>
      )
    case 'content':
      return (
        <>
          <h2>Handwriting</h2>
          <p>
            Hand, Print and Marker vary the angle, height and ink of individual Latin letters. Keep the same{' '}
            <code>seed</code> to reproduce the writing on another render. Choose Sans for even lettering.
            Lines with complex scripts keep their natural shaping.
          </p>
        </>
      )
    case 'tools':
      return (
        <>
          <h2>Choosing a tool</h2>
          <p>
            The <code>tool</code> prop selects the active interaction. Set <code>onToolDone</code> to return
            to select mode after inserting text or a checklist item. Use the text tool to move images. The
            eraser removes whole strokes.
          </p>
          <p>
            Set the defaults for new marks with{' '}
            <a href="/docs/sticky-note#stickynoteprops-ink">ink, penSize, font and fontSize</a>.
          </p>
        </>
      )
    case 'stacking':
      return (
        <>
          <h2>Layer order</h2>
          <p>
            Pass the notes to <code>stack</code> in render order, back to front. Recompute the supports after
            a move. If your app reorders notes, give each a stable ID and use it for the React key.
          </p>
        </>
      )
    case 'note':
    case 'utilities': {
      const text = slug === 'note' ? modelExample : utilityExample
      return (
        <>
          <div className="doc-bar">
            <span>TypeScript</span>
            <CopyButton text={text} />
          </div>
          <Code text={text} />
          {slug === 'note' ? (
            <>
              <h2>Formats</h2>
              <dl className="doc-sizes">
                {Object.entries(formats).map(([key, [w, h]]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>
                      {w} × {h} px
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p>
              Use seconds for simulation time. The example advances one step and samples the bottom-right
              corner in local coordinates. Use the package’s TypeScript declarations for the full return
              types.
            </p>
          )}
        </>
      )
    }
  }
  return null
}

export default function Docs({ page }: { page: Page }) {
  const index = pages.indexOf(page)
  useEffect(() => {
    document.documentElement.dataset.ready = 'true'
    const highlight = () => {
      document.querySelector('.doc-table [data-target]')?.removeAttribute('data-target')
      const field = document.getElementById(location.hash.slice(1))
      field?.setAttribute('data-target', '')
      field?.scrollIntoView()
    }
    highlight()
    window.addEventListener('hashchange', highlight)
    return () => window.removeEventListener('hashchange', highlight)
  }, [page])
  return (
    <div className="documentation">
      <header>
        <a className="doc-brand" href="/">
          stickies-ui
        </a>
        <a href="/docs" aria-current="page">
          Docs
        </a>
        <a href="/playground">Playground</a>
        <a href="/lab">Paper lab</a>
        <a href={repo}>GitHub</a>
      </header>
      <div className="doc-body">
        <Navigation page={page} />
        <main>
          <article>
            <h1>{page.title}</h1>
            <p className="doc-intro">{page.description}</p>
            {!page.slug && <Install />}
            {page.example && <Example name={page.example} />}
            <Guide slug={page.slug} />
            {page.tables.map((name) => (
              <Reference key={name} name={name} />
            ))}
          </article>
          <nav aria-label="More documentation" className="doc-next">
            {index > 0 && (
              <a href={pathFor(pages[index - 1])}>
                <small>Previous</small>
                {pages[index - 1].title}
              </a>
            )}
            {index < pages.length - 1 && (
              <a href={pathFor(pages[index + 1])}>
                <small>Next</small>
                {pages[index + 1].title}
              </a>
            )}
          </nav>
          <footer>
            <a href={registry}>npm</a>
            <a href={repo}>GitHub</a>
            <a href={portfolio}>By {author}</a>
          </footer>
        </main>
      </div>
    </div>
  )
}
