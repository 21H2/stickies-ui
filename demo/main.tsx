import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/standard.css'
import '../src/style.css'

const params = new URLSearchParams(location.search)
const root = createRoot(document.getElementById('root')!)
async function openPage() {
  if (params.has('lab') || params.has('playground')) {
    await import('./ui.css')
    const { default: Page } = await (params.has('lab') ? import('./Lab') : import('./Board'))
    root.render(<Page />)
  } else {
    const { default: Home } = await import('./Home')
    root.render(<Home />)
  }
}
openPage()
