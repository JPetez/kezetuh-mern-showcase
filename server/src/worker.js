/* The whole site on Cloudflare Workers: the same Express app as on a Node host, served through Workers' own
   Node HTTP support. Pictures, scripts and styles are served by Cloudflare directly (wrangler.jsonc assets);
   pages, /api and /media reach the app. MONGODB_URI is a Worker secret (wrangler secret put MONGODB_URI). */
import './worker-setup.js';
import { httpServerHandler } from 'cloudflare:node';
import express from 'express';
import { createApp } from './app.js';
import { perRequest } from './db.js';

const site = express();
site.disable('x-powered-by');
// Each request opens its own database connection (Workers do not let one request use another's).
site.use(perRequest());
site.use(createApp());
site.listen(8080);

export default httpServerHandler({ port: 8080 });
