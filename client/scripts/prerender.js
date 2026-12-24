// Runs after `vite build`. Writes one HTML file per page to dist/pages, each with its own
// title and description. Public pages also get their full content, so search engines and
// link previews can read them without running JavaScript.
process.env.NODE_ENV = 'production';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { headFor, NOT_FOUND, PAGES, TODAY } from '../src/lib/seo.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const template = await readFile(path.join(dist, 'index.html'), 'utf8');
const font = (await readdir(path.join(dist, 'assets'))).find((name) => /^instrument-sans-latin-wght-normal.*\.woff2$/.test(name));
const preload = font ? `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin />\n    ` : '';

// Its own cache folder, so a build never disturbs a dev server that is running.
const cacheDir = path.join(dist, '.prerender');
const vite = await createServer({ root, cacheDir, optimizeDeps: { noDiscovery: true }, mode: 'production', appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false } });
try {
  const { render } = await vite.ssrLoadModule('/src/prerender.jsx');
  const list = [
    ...Object.entries(PAGES).map(([url, page]) => ({ url, page, file: `${url.slice(1).replace('/:', '-') || 'home'}.html`, content: page.index })),
    { url: '/', page: TODAY, file: 'today.html' },
    { url: '/404', page: NOT_FOUND, file: '404.html', content: true },
  ];
  await rm(path.join(dist, 'pages'), { recursive: true, force: true });
  await mkdir(path.join(dist, 'pages'));
  for (const { url, page, file, content } of list) {
    // The server swaps %SITE_URL% for CLIENT_URL, so one build works on any address.
    const html = template
      .replace('<!--seo-->', () => preload + headFor(url, page, '%SITE_URL%'))
      .replace('<div id="root"></div>', () => `<div id="root">${content ? render(url) : ''}</div>`);
    await writeFile(path.join(dist, 'pages', file), html);
  }
  await writeFile(
    path.join(dist, 'pages', 'pages.json'),
    JSON.stringify(Object.fromEntries(list.filter(({ page }) => page !== TODAY && page !== NOT_FOUND).map(({ url, file, page }) => [url, { file, index: Boolean(page.index) }])), null, 2),
  );
  await rm(path.join(dist, 'index.html'));
  console.log(`Wrote ${list.length} pages.`);
} finally {
  await vite.close();
  await rm(cacheDir, { recursive: true, force: true });
}
