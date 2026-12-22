import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { dirname } from 'node:path'

const staging = await mkdtemp('node_modules/.stickies-site-')
try {
  await build({
    configFile: false,
    plugins: [react()],
    logLevel: 'warn',
    publicDir: false,
    build: {
      ssr: 'demo/prerender.tsx',
      outDir: staging,
      rolldownOptions: { output: { entryFileNames: 'render.mjs' } },
    },
  })
  const { renderSite } = await import(pathToFileURL(staging + '/render.mjs').href)
  const template = await readFile('site/index.html', 'utf8')
  const manifest = JSON.parse(await readFile('site/.vite/manifest.json', 'utf8'))
  const files = renderSite(template, manifest)
  for (const [name, content] of Object.entries(files)) {
    const path = 'site/' + name
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, content)
  }
  console.log('Wrote ' + Object.keys(files).length + ' static pages and search files')
} finally {
  await rm(staging, { recursive: true, force: true })
}
