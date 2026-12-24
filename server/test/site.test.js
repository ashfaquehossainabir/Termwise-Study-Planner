import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';

process.env.JWT_SECRET ||= 'test-secret-test-secret-test-secret-1234';
const { createSite } = await import('../src/lib/site.js');

const dist = mkdtempSync(path.join(tmpdir(), 'termwise-site-'));
after(() => rmSync(dist, { recursive: true }));
const page = (name) => `<head><link rel="canonical" href="%SITE_URL%/${name}"></head><div id="root"><p>${name} content</p></div><!--/root-->`;
mkdirSync(path.join(dist, 'pages'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(path.join(dist, 'assets/app.js'), 'ok');
for (const name of ['home', 'login', 'tasks', 'today', '404']) writeFileSync(path.join(dist, 'pages', `${name}.html`), page(name));
writeFileSync(path.join(dist, 'pages/pages.json'), JSON.stringify({ '/': { file: 'home.html', index: true }, '/login': { file: 'login.html', index: true }, '/tasks': { file: 'tasks.html', index: false } }));
const app = express().use(cookieParser()).use(createSite(dist, 'https://study.example'));

test('public pages carry their content and address', async () => {
  const { text, headers } = await request(app).get('/').expect(200);
  assert.match(text, /home content/);
  assert.match(text, /https:\/\/study\.example\/home/);
  assert.equal(headers['x-robots-tag'], undefined);
});

test('people with a session get an empty shell to load the app into', async () => {
  const { text } = await request(app).get('/').set('Cookie', 'termwise_session=x').expect(200);
  assert.match(text, /example\/today/);
  assert.match(text, /<div id="root"><\/div>/);
});

test('pages behind the login and unknown addresses stay out of search results', async () => {
  assert.equal((await request(app).get('/tasks').expect(200)).headers['x-robots-tag'], 'noindex');
  assert.equal((await request(app).get('/nothing').expect(404)).headers['x-robots-tag'], 'noindex');
  await request(app).get('/pages/login.html').expect(404);
  await request(app).get('/assets/gone.js').expect(404);
});

test('a trailing slash redirects to the one real address', async () => {
  const { headers } = await request(app).get('/login/?a=1').expect(301);
  assert.equal(headers.location, '/login?a=1');
});

test('the sitemap lists only public pages, and robots.txt points to it', async () => {
  const { text } = await request(app).get('/sitemap.xml').expect(200).expect('Content-Type', /xml/);
  assert.deepEqual([...text.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]), ['https://study.example/', 'https://study.example/login']);
  assert.match((await request(app).get('/robots.txt').expect(200)).text, /Sitemap: https:\/\/study\.example\/sitemap\.xml/);
});

test('built files are cached for a year', async () => {
  assert.match((await request(app).get('/assets/app.js').expect(200)).headers['cache-control'], /immutable/);
});
