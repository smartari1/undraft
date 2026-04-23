import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from '@hono/node-server/serve-static';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { createDIMiddleware } from './middleware/di.js';
import { auth } from './routes/auth.js';
import { projects } from './routes/projects.js';
import { versions } from './routes/versions.js';
import { comments } from './routes/comments.js';
import { analytics } from './routes/analytics.js';
import { textEdits } from './routes/text-edits.js';
import { v1 } from './routes/v1.js';
import { keys } from './routes/keys.js';
import { deviceAuth } from './routes/device-auth.js';
import { serve } from './routes/serve.js';
import { injectSEOMeta, ROBOTS_TXT, generateSitemap } from './lib/seo-meta.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = new Hono();

// DI middleware — must be before routes
app.use('*', createDIMiddleware());

// Global middleware — CORS on all routes so the overlay works cross-origin in dev
app.use('*', cors({
  origin: (origin) => origin || '*',
  credentials: true,
}));

// Health check
app.get('/health', (c) => c.json({ status: 'ok' }));

// Serve overlay.js (built by packages/overlay)
app.get('/overlay.js', async (c) => {
  const candidates = [
    resolve(__dirname, '../../overlay/dist/overlay.js'),
    resolve(process.cwd(), 'packages/overlay/dist/overlay.js'),
  ];
  for (const p of candidates) {
    try {
      const content = await readFile(p, 'utf-8');
      return c.text(content, 200, { 'Content-Type': 'application/javascript' });
    } catch { /* try next */ }
  }
  console.error('Overlay not found at:', candidates.join(', '));
  return c.text('// Overlay not built yet', 404);
});

// API routes (core — OSS)
app.route('/api/auth', auth);
app.route('/api/projects', projects);
app.route('/api/projects/:slug/versions', versions);
app.route('/api/projects/:slug/comments', comments);
app.route('/api/projects/:slug/analytics', analytics);
app.route('/api/projects/:slug/text-edits', textEdits);
app.route('/api/keys', keys);
app.route('/api/v1/auth/device', deviceAuth);
app.route('/api/v1', v1);

// SEO: robots.txt and sitemap.xml
app.get('/robots.txt', (c) => c.text(ROBOTS_TXT, 200, { 'Content-Type': 'text/plain' }));
app.get('/sitemap.xml', (c) => c.text(generateSitemap(), 200, { 'Content-Type': 'application/xml' }));

// Blog static files (Astro output)
app.get('/blog', (c) => c.redirect('/blog/', 301));
app.use('/blog/*', serveStatic({
  root: './packages/blog/dist',
  rewriteRequestPath: (path) => path.replace(/^\/blog/, ''),
}));

// Public serving (no /api prefix)
app.route('/', serve);

// Dashboard static assets
app.use('/assets/*', serveStatic({ root: './packages/dashboard/dist' }));
app.use('/undraft-logo.png', serveStatic({ root: './packages/dashboard/dist', rewriteRequestPath: () => '/undraft-logo.png' }));

// Dashboard SPA fallback — injects per-route SEO meta tags for crawlers
app.get('*', async (c) => {
  const candidates = [
    resolve(__dirname, '../../dashboard/dist/index.html'),
    resolve(process.cwd(), 'packages/dashboard/dist/index.html'),
  ];
  for (const p of candidates) {
    try {
      let html = await readFile(p, 'utf-8');
      html = injectSEOMeta(html, new URL(c.req.url).pathname);
      return c.html(html);
    } catch { /* try next */ }
  }
  return c.text('Dashboard not found', 404);
});

export default app;
export { app };
