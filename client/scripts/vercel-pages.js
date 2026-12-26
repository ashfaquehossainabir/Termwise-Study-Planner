// Runs on Vercel after the build: does the job server/src/lib/site.js does on Render.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const site = (process.env.SITE_URL || '').replace(/\/$/, '');
if (!site) throw new Error('Set SITE_URL to your Vercel address.');

const pages = Object.entries(JSON.parse(await readFile(path.join(dist, 'pages', 'pages.json'), 'utf8')));
for (const file of [...pages.map(([, page]) => page.file), 'today.html']) {
  const full = path.join(dist, 'pages', file);
  await writeFile(full, (await readFile(full, 'utf8')).replaceAll('%SITE_URL%', site));
}
await writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\n`);
const urls = pages.filter(([, p]) => p.index).map(([url]) => `<url><loc>${site}${url}</loc></url>`).join('');
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
