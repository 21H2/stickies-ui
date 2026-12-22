import type { ReactNode } from 'react'

export function WorkspaceHeader({ lab = false, children }: { lab?: boolean; children: ReactNode }) {
  return (
    <header className="workspace-header">
      <a className="brand" href="/" aria-label="Stickies home">
        stickies-ui
      </a>
      <nav aria-label="Workspace">
        {lab ? <a href="/playground">Playground</a> : <span aria-current="page">Playground</span>}
        {lab ? <span aria-current="page">Paper lab</span> : <a href="/lab">Paper lab</a>}
      </nav>
      <div className="right">
        {lab && <a href="/docs/settings">Docs</a>}
        {children}
      </div>
    </header>
  )
}
