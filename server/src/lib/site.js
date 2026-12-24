import { readFileSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { hasSession } from '../middleware/auth.js';

// Serves the built React app: one HTML file per page, plus robots.txt and sitemap.xml.
export function createSite(dist, siteUrl) {
  const read = (file) => readFileSync(path.join(dist, 'pages', file), 'utf8').replaceAll('%SITE_URL%', siteUrl);
  const load = (file) => {
    const visitor = read(file);
    // People who are logged in get the page without the visitors' content, which would flash.
    return { visitor, member: visitor.replace(/<div id="root">[\s\S]*<\/div><!--\/root-->/, '<div id="root"></div><!--/root-->') };
  };
  const pages = new Map(Object.entries(JSON.parse(readFileSync(path.join(dist, 'pages', 'pages.json'), 'utf8'))).map(([url, { file, index }]) => [url, { ...load(file), index }]));
  const today = load('today.html');
  const missing = load('404.html');

  const router = express.Router();
  router.use(compression());

  router.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  });
  router.get('/sitemap.xml', (req, res) => {
    const urls = [...pages].filter(([, page]) => page.index).map(([url]) => `  <url><loc>${siteUrl}${url}</loc></url>`);
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  });

  // The files in dist/pages are only sent under their real address, never as /pages/login.html.
  const files = express.static(dist, {
    index: false,
    redirect: false,
    setHeaders(res, file) {
      // Names in assets change with their content, so browsers may keep them for a year.
      const built = path.relative(dist, file).startsWith('assets');
      res.set('Cache-Control', built ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
    },
  });
  router.use((req, res, next) => (req.path.startsWith('/pages') ? next() : files(req, res, next)));

  router.get('/{*path}', (req, res) => {
    const clean = req.path.replace(/(.)\/+$/, '$1');
    if (clean !== req.path && pages.has(clean)) return res.redirect(301, clean + req.originalUrl.slice(req.path.length));
    const signedIn = hasSession(req);
    // One page serves every subject or deck: /subjects/<id> is listed as /subjects/:id.
    const listed = clean.replace(/^(\/[a-z]+)\/[a-f\d]{24}$/, '$1/:id');
    const page = signedIn && clean === '/' ? today : pages.get(listed);
    res.set({ 'Cache-Control': 'no-cache', Vary: 'Cookie' });
    if (!page?.index) res.set('X-Robots-Tag', 'noindex');
    return res.status(page ? 200 : 404).type('html').send((page ?? missing)[signedIn ? 'member' : 'visitor']);
  });
  return router;
}
