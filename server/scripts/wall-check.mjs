/* Wall-clock time per request through the Workers-style setup (a fresh database connection per request).
   CPU time is at most this, so anything under 10 ms fits the Workers free plan's CPU allowance.
   Needs scripts/db-demo.mjs running. Usage: node scripts/wall-check.mjs */
import express from 'express';
import { createApp } from '../src/app.js';
import { perRequest } from '../src/db.js';

process.env.STUDIO_DEV_EMAIL = 'studio@localhost';
let spent = [];
const site = express();
site.use((req, res, next) => { const t = performance.now(); res.on('finish', () => spent.push(performance.now() - t)); next(); });
site.use(perRequest('mongodb://127.0.0.1:27018/kezetuh'));
site.use(createApp());
const srv = site.listen(8799);
const B = 'http://127.0.0.1:8799';
const report = (name) => { spent.sort((a, b) => a - b); console.log(name.padEnd(30), 'median', spent[spent.length >> 1].toFixed(1), 'ms   slowest', spent.at(-1).toFixed(1), 'ms'); spent = []; };
for (const p of ['/api/health', '/api/catalog', '/', '/api/admin/state', '/admin-next']) {
  await (await fetch(B + p)).arrayBuffer(); spent = [];
  for (let i = 0; i < 20; i++) await (await fetch(B + p)).arrayBuffer();
  report(p);
}
const saves = [];
for (let i = 0; i < 10; i++) {
  const st = await (await fetch(B + '/api/admin/state')).json(); spent = [];
  await (await fetch(B + '/api/admin/action', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: B },
    body: JSON.stringify({ type: 'reminder.save', data: { title: 'speed test', due: new Date(Date.now() + 864e5).toISOString() }, revision: st.revision, requestId: crypto.randomUUID() }) })).arrayBuffer();
  saves.push(...spent);
}
spent = saves; report('/api/admin/action (a save)');
srv.close(); process.exit(0);
