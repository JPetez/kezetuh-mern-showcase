import express from 'express';
import { loadLegacy } from './lib/legacy.js';
import { hasFile, readText, webDir } from './files.js';
import { dbState } from './db.js';
import { catalog } from './routes/catalog.js';
import { checkout } from './routes/checkout.js';
import { admin } from './routes/admin.js';
import { studioOnly } from './auth.js';
import { serveMedia } from './media.js';
import { liveDir, storefrontHtml, reactHtml, imageVersions } from './pages.js';

/* The whole site as one Express app. It does not listen or connect by itself, so the same app runs
   locally, on a Node host or in tests.

   The storefront is the React app (client/dist); the Studio page and the site's pictures still come from
   site-live/ (an exact copy of the live build) until the Studio moves to React too. */
export function createApp() {
  loadLegacy();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    next();
  });

  app.get('/api/health', (req, res) => res.json({ ok: true, db: dbState() }));
  app.use('/api/admin', express.json({ limit: '200kb' }), admin);
  app.use('/api', express.json({ limit: '24kb' }), catalog, checkout);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  app.get('/media/:id', serveMedia);

  app.get(['/studio-login'], (req, res) => res.redirect(302, '/admin'));
  app.get(['/admin', '/admin/', '/manage', '/manage/', '/manage.html'], studioOnly({ page: true }),
    (req, res) => res.set('Cache-Control', 'private,no-store').type('html').send(readText('live', 'manage.html')));

  /* The storefront is the React app. Its page arrives with the menu and settings inside it, so the first
     paint is already the real page. Every storefront address (/, /menu/…, /order, /offers) is the same page;
     React shows the right part. */
  if (hasFile('web', 'index.html')) {
    const reactPage = async (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(await reactHtml());
    app.get(['/', '/index.html', '/order', '/order/', '/offers', '/menu', '/menu/*rest'], reactPage);
    // On Workers the built files are served by Cloudflare before the app is reached (wrangler.jsonc assets).
    if (webDir) app.use('/app', express.static(webDir + '/app', { maxAge: '1y', immutable: true }));
  }
  // The React Studio, beside the current one at /admin until every section has moved (same sign-in and PIN).
  if (hasFile('web', 'admin.html'))
    app.get(['/admin-next', '/admin-next/'], studioOnly({ page: true }), (req, res) => res.set('Cache-Control', 'private,no-store').type('html').send(readText('web', 'admin.html')));
  // The old storefront page, kept for side-by-side checks until the switch-over.
  app.get(['/classic', '/classic/'], async (req, res) =>
    res.set('Cache-Control', 'no-cache').type('html').send(await storefrontHtml(`${req.protocol}://${req.get('host')}`)));

  // The site's pictures, scripts and styles (on Workers, Cloudflare serves these itself before the app is reached).
  if (!globalThis.KZ_FILES) app.use(express.static(liveDir, {
    index: false,
    setHeaders(res, path) {
      const file = '/' + path.slice(liveDir.length + 1).replace(/\\/g, '/');
      if (/\.(html|js|css)$/.test(file)) res.set('Cache-Control', 'no-cache');
      else if (imageVersions[file]) res.set('Cache-Control', res.req.query.v === imageVersions[file] ? 'public,max-age=31536000,immutable' : 'public,max-age=0,must-revalidate');
    }
  }));

  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
    if (!err.status || err.status >= 500) console.error('Kezetuh request failed', req.path, err?.message);
    // Business rule messages (e.g. "Choose exactly 4 pieces") reach the user, as on the live site.
    res.status(err.status || 400).json({ error: err.message || 'Unable to save. Please try again.' });
  });
  return app;
}
