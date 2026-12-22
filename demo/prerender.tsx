import { renderToString } from 'react-dom/server'
import Home from './Home'
import Docs from './docs/Docs'
import {
  pages,
  pathFor,
  host,
  author,
  portfolio,
  repo,
  registry,
  docsTitle,
  workspaceTitles,
} from './docs/pages'
import metadata from '../package.json'
const { version } = metadata

const person = { '@type': 'Person', name: author, url: portfolio }
const website = {
  '@type': 'WebSite',
  '@id': host + '/#website',
  url: host + '/',
  name: 'Stickies UI',
  alternateName: ['Stickies', 'stickies-ui'],
  author: person,
}
const library = {
  '@type': 'SoftwareSourceCode',
  name: 'Stickies UI',
  codeRepository: repo,
  url: host + '/',
  programmingLanguage: 'TypeScript',
  runtimePlatform: 'React',
  version,
  author: person,
  sameAs: registry,
  subjectOf: { '@type': 'TechArticle', url: host + '/docs' },
}
const imageAlt = 'Stickies UI for React with five interactive paper notes'
const image = host + '/stickies-ui.png'
const routes = [
  {
    path: '/',
    title: 'Stickies UI – Interactive sticky notes for React',
    description:
      'Add editable sticky notes to React apps with drag and drop, realistic paper curls, drawing and checklists. Try the playground and copy working code.',
    body: renderToString(<Home />),
    style: 'demo/Home.tsx',
  },
  ...pages.map((page) => ({
    path: pathFor(page),
    title: docsTitle(page),
    description: page.description,
    body: renderToString(<Docs page={page} />),
    style: 'demo/docs/Docs.tsx',
  })),
  {
    path: '/playground',
    title: workspaceTitles.playground,
    description:
      'Customize React sticky notes, write checklists, draw and export JSX. Try different attachments, shapes, colors and paper textures.',
    body: '',
    style: 'demo/ui.css',
  },
  {
    path: '/lab',
    title: workspaceTitles.lab,
    description:
      'Experiment with paper materials, adhesion, lighting and bending in an interactive React scene. Save the settings for your own notes.',
    body: '',
    style: 'demo/ui.css',
  },
]
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export function renderSite(template: string, manifest: Record<string, { css?: string[] }>) {
  const files: Record<string, string> = {}
  for (const { path, title, description, body, style } of routes) {
    const url = host + path
    const docs = path.startsWith('/docs')
    const data = docs
      ? {
          '@type': 'TechArticle',
          headline: title,
          description,
          url,
          author: person,
          image,
          about: library,
          isPartOf: website,
        }
      : path === '/'
        ? { ...library, description, image }
        : {
            '@type': 'WebApplication',
            name: title,
            url,
            description,
            author: person,
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Web',
            image,
          }
    const crumbs = [{ name: 'Stickies UI', item: host + '/' }]
    if (docs) crumbs.push({ name: 'Documentation', item: host + '/docs' })
    if (path !== '/' && path !== '/docs') crumbs.push({ name: title.split(' |')[0], item: url })
    const schema = {
      '@context': 'https://schema.org',
      '@graph': [
        data,
        ...(path === '/' ? [website] : []),
        ...(crumbs.length > 1
          ? [
              {
                '@type': 'BreadcrumbList',
                itemListElement: crumbs.map((crumb, i) => ({
                  '@type': 'ListItem',
                  position: i + 1,
                  ...crumb,
                })),
              },
            ]
          : []),
      ],
    }
    const styles = (manifest[style]?.css ?? [])
      .map((file) => '<link rel="stylesheet" crossorigin href="/' + file + '">')
      .join('\n')
    const head = `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}">
    <meta name="robots" content="max-image-preview:large">
    <meta name="author" content="${author}">
    <link rel="author" href="${portfolio}">
    <link rel="canonical" href="${url}">
    <meta property="og:site_name" content="Stickies UI">
    <meta property="og:type" content="${docs ? 'article' : 'website'}">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${escape(title)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${imageAlt}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escape(title)}">
    <meta name="twitter:description" content="${escape(description)}">
    <meta name="twitter:image" content="${image}">
    <meta name="twitter:image:alt" content="${imageAlt}">
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>
    ${styles}`
    const content =
      body ||
      renderToString(
        <main>
          <h1>{title.split(' |')[0]}</h1>
          <p>{description}</p>
          <p>Enable JavaScript to use the interactive workspace.</p>
          <a href="/docs">Stickies UI documentation</a>
        </main>,
      )
    files[(path === '/' ? 'index' : path.slice(1)) + '.html'] = template
      .replace(/<title>.*?<\/title>/, () => head)
      .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>')
  }
  files['sitemap.xml'] =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    routes.map(({ path }) => '  <url><loc>' + host + path + '</loc></url>').join('\n') +
    '\n</urlset>\n'
  files['robots.txt'] = 'User-agent: *\nAllow: /\n\nSitemap: ' + host + '/sitemap.xml\n'
  return files
}
