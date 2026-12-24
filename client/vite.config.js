import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { headFor, pageFor } from './src/lib/seo.js';

// While developing, fills in the page's title and description. The build does this in
// scripts/prerender.js instead, once for every page.
const seo = {
  name: 'termwise-seo',
  apply: 'serve',
  transformIndexHtml(html, { originalUrl = '/' }) {
    const path = originalUrl.split('?')[0];
    return html.replace('<!--seo-->', () => headFor(path, pageFor(path), 'http://localhost:5173'));
  },
};

export default defineConfig({
  plugins: [react(), seo],
  server: {
    port: 5173,
    strictPort: true, // The API only accepts the address in CLIENT_URL.
    proxy: { '/api': process.env.API_URL || 'http://localhost:5050' },
  },
});
