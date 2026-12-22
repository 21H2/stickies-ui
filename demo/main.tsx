import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/standard.css'
import '../src/style.css'
import { docsTitle, pages, pathFor, workspaceTitles } from './docs/pages'

const params = new URLSearchParams(location.search)
const path = location.pathname.replace(/\/$/, '')
const root = createRoot(document.getElementById('root')!)
async function openPage() {
  const docs = pages.find((p) => pathFor(p) === path) ?? (params.has('docs') ? pages[0] : undefined)
  const lab = path === '/lab' || params.has('lab')
  if (docs) {
    const { default: Docs } = await import('./docs/Docs')
    document.title = docsTitle(docs)
    root.render(<Docs page={docs} />)
  } else if (lab || path === '/playground' || params.has('playground')) {
    await import('./ui.css')
    const { default: Page } = await (lab ? import('./Lab') : import('./Board'))
    document.title = lab ? workspaceTitles.lab : workspaceTitles.playground
    root.render(<Page />)
  } else {
    const { default: Home } = await import('./Home')
    root.render(<Home />)
  }
}
openPage()
