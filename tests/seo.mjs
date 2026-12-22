import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { host, pages, pathFor, portfolio } from '../demo/docs/pages.ts'

// Check the built HTML, or the deployed responses when HOME_URL is provided.
async function get(path, type) {
  if (!process.env.HOME_URL) {
    const file = type === 'text/html' ? (path === '/' ? '/index' : path) + '.html' : path
    return readFile('site' + file)
  }
  const response = await fetch(new URL(path, process.env.HOME_URL), { redirect: 'manual' })
  assert.equal(response.status, 200, path)
  assert.ok(response.headers.get('content-type')?.startsWith(type), path)
  assert.doesNotMatch(response.headers.get('x-robots-tag') || '', /noindex/i, path)
  return Buffer.from(await response.arrayBuffer())
}

const robots = String(await get('/robots.txt', 'text/plain'))
assert.ok(robots.includes('Sitemap: ' + host + '/sitemap.xml'))
assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/im)
const sitemap = String(await get('/sitemap.xml', 'application/xml'))
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url)
const expected = ['/', ...pages.map(pathFor), '/playground', '/lab'].map((path) => host + path)
assert.deepEqual(urls.sort(), expected.sort())

const titles = new Set()
const descriptions = new Set()
await Promise.all(
  urls.map(async (url) => {
    const path = new URL(url).pathname
    const html = String(await get(path, 'text/html'))
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), path)
    assert.ok(html.includes('<meta property="og:url" content="' + url + '">'), path)
    assert.ok(html.includes('<meta property="og:image" content="' + host + '/stickies-ui.png">'), path)
    assert.ok(html.includes('href="/favicon.ico"'), path)
    assert.doesNotMatch(html, /<meta name="robots"[^>]*noindex/i, path)
    const title = html.match(/<title>(.+?)<\/title>/)?.[1]
    const description = html.match(/<meta name="description" content="(.+?)">/)?.[1]
    assert.ok(title && description && html.includes('<h1>'), path)
    titles.add(title)
    descriptions.add(description)
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1])
    const graph = schema['@graph']
    assert.equal(graph[0].url, url)
    assert.equal(graph[0].author.url, portfolio)
    if (path === '/') {
      const site = graph.find((node) => node['@type'] === 'WebSite')
      assert.equal(site?.name, 'Stickies UI')
      assert.equal(site.url, url)
    }
  }),
)
assert.equal(titles.size, urls.length)
assert.equal(descriptions.size, urls.length)
assert.ok((await get('/favicon.ico', 'image/')).length)
assert.ok((await get('/stickies-ui.png', 'image/png')).length)
console.log('Sitemap, robots.txt, favicon, social image and metadata for ' + urls.length + ' pages OK')
