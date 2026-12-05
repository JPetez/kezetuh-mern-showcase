import { Router } from 'express';
import multer from 'multer';
import { load, mutate } from '../store.js';
import { studioOnly, sameOrigin } from '../auth.js';
import { pinApi, pinGate } from './pin.js';
import { storeUpload } from '../media.js';
import { apply, summary, versionCost, stockTimeline } from '../../../shared/business/workflow.js';
import { studioVersion } from '../pages.js';

/* Every Studio API the live site has, answering the same way. */
export const admin = Router();
const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
const costs = state => Object.fromEntries(state.recipes.map(v => [v.id, versionCost(state, v)]));
const bad = (status, error) => Object.assign(new Error(error), { status, expose: true });

admin.use(studioOnly(), noStore);
admin.all('/pin', pinApi);
admin.use(pinGate);

admin.get('/state', async (req, res) => {
  const { revision, state } = await load();
  res.json({ revision, state, studio: studioVersion(), summary: summary(state), costs: costs(state) });
});

/* One Studio action (save a product, confirm an order, record a purchase…), applied by the same business
   logic as live. Two devices no longer block each other: an action is applied to the newest records,
   whatever the device last saw; a request sent twice is still applied once (requestId). */
admin.post('/action', async (req, res) => {
  if (!sameOrigin(req)) throw bad(403, 'Invalid request origin.');
  const a = req.body;
  if (!a || typeof a !== 'object') throw bad(400, 'Invalid action.');
  if (!a.requestId || typeof a.requestId !== 'string' || a.requestId.length > 100) throw bad(400, 'Missing operation reference.');
  const { state, revision } = await mutate(state => {
    if (state.applied.includes(a.requestId)) return { save: false };
    apply(state, { ...a, actor: req.studio.email || 'Admin' });
    state.applied = [...state.applied.slice(-199), a.requestId];
    return {};
  });
  res.json({ revision, state, summary: summary(state), costs: costs(state) });
});

admin.get('/stock-movements', async (req, res) => {
  const { state } = await load();
  res.json(stockTimeline(state, req.query.ingredientId));
});

admin.get('/export.csv', async (req, res) => {
  const { state } = await load(), runs = req.query.kind === 'runs', rows = runs ? state.productionRuns : state.stockMovements;
  const columns = runs
    ? ['id', 'orderId', 'stallId', 'productId', 'size', 'option', 'recipeId', 'status', 'scaleFactor', 'expectedYield', 'actualYield', 'wastage', 'startedAt', 'completedAt', 'usage', 'costSnapshot']
    : ['id', 'date', 'ingredientId', 'type', 'qty', 'unit', 'unitCost', 'value', 'runId', 'orderId', 'stallId', 'purchaseId', 'reason', 'reverses'];
  // Quoted, and a leading = + @ - is defused so a spreadsheet never runs a cell as a formula.
  const cell = v => '"' + String(v && typeof v === 'object' ? JSON.stringify(v) : v ?? '').replaceAll('"', '""').replace(/^([=+@-])/, '\t$1') + '"';
  res.set({ 'Content-Type': 'text/csv;charset=utf-8', 'Content-Disposition': `attachment; filename="Kezetuh-${runs ? 'production-runs' : 'stock-movements'}.csv"` });
  res.send([columns.join(','), ...rows.map(r => columns.map(k => cell(r[k])).join(','))].join('\r\n'));
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });
admin.post('/upload', (req, res, next) => sameOrigin(req) ? next() : next(bad(403, 'Invalid origin.')), (req, res, next) => {
  upload.single('file')(req, res, err => err ? next(bad(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400, 'Choose a file under 20 MB.')) : next());
}, async (req, res) => {
  if (!req.file) throw bad(400, 'Choose a file under 20 MB.');
  res.json(await storeUpload(new Uint8Array(req.file.buffer), req.file.originalname));
});

const icse = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
const stamp = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
function calendar(state, id) {
  const o = state.orders.find(o => o.id === id), reminder = state.reminders.find(o => o.id === id);
  if (!o && !reminder) return null;
  const r = o || reminder, title = o ? 'Kezetuh order: ' + o.customer : r.title;
  const desc = o ? o.items.map(i => i.name + ' ' + i.sizeLabel + ' × ' + i.qty).join('\n') + '\n' + o.notes : 'Purchase reminder';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kezetuh//Business//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + r.id + '@kezetuh',
    'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(r.due), 'DTEND:' + stamp(new Date(Date.parse(r.due) + 30 * 60000)), 'SUMMARY:' + icse(title),
    'DESCRIPTION:' + icse(desc), 'BEGIN:VALARM', 'TRIGGER:-PT' + Math.round(o?.remindMinutes || 0) + 'M', 'ACTION:DISPLAY', 'DESCRIPTION:' + icse(title),
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
admin.get('/calendar/:id', async (req, res) => {
  const { state } = await load(), cal = calendar(state, req.params.id);
  if (!cal) throw bad(404, 'Not found');
  res.set({ 'Content-Type': 'text/calendar;charset=utf-8', 'Content-Disposition': 'attachment; filename="Kezetuh-reminder.ics"' }).send(cal);
});

admin.get('/export', async (req, res) => {
  const { revision, state } = await load();
  res.set({ 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="Kezetuh-business-backup.json"' })
    .send(JSON.stringify({ revision, state }, null, 2));
});
