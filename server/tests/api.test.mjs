import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { readBackup, importState } from '../scripts/import-from-d1.mjs';
import { createApp } from '../src/app.js';
import { models, Meta } from '../src/models/index.js';
import { setPin, load, forgetCache } from '../src/store.js';

const dir = process.env.D1_BACKUP_DIR || './backups/data';
const newest = readdirSync(dir).filter(f => f.endsWith('.sql')).map(f => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
const backup = readBackup(readFileSync(newest, 'utf8'));
let mongo, app, origin;

before(async () => {
  process.env.STUDIO_DEV_EMAIL = 'owner@test';
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await importState(backup);
  await setPin(null);
  app = createApp();
  origin = 'http://127.0.0.1';
});
after(async () => { await mongoose.disconnect(); await mongo.stop(); });

const post = (path, body) => request(app).post(path).set('Host', '127.0.0.1').set('Origin', origin).send(body);

test('Checkout prices a Mixed Brownies box exactly as the storefront does, saves one order, and a repeat is not doubled', async () => {
  const before = await models.orders.countDocuments();
  const mixed = backup.state.products.find(p => p.combo && p.group === 'brownies');
  const C = globalThis.KezetuhChoices, products = backup.state.products.filter(p => p.active);
  const option = C.format(mixed, { baking: 'Regular', counts: Object.fromEntries(C.comboKinds(mixed, products).slice(0, 2).map(k => [k.label, 2])) });
  const requestId = randomUUID();
  const S = globalThis.KezetuhSite, site = S.merge(backup.state.site);
  const deliveryDistrict = Object.keys(site.deliveryRates || {}).find(k => site.deliveryRates[k]?.available);
  assert.ok(deliveryDistrict, 'the shop delivers somewhere');
  const body = { requestId, customer: 'Test Customer', phone: '9876543210', due: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10), notes: '', deliveryDistrict,
    items: [{ id: mixed.id, size: 0, qty: 1, option }] };
  const first = await post('/api/checkout', body);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(first.body.items[0].price, C.comboPrice(mixed, 0, option, products));
  const again = await post('/api/checkout', body);
  assert.equal(again.status, 200);
  assert.equal(again.body.reference, first.body.reference);
  assert.equal(await models.orders.countDocuments(), before + 1);
});

test('A checkout from another site is refused', async () => {
  const res = await request(app).post('/api/checkout').set('Host', '127.0.0.1').set('Origin', 'https://evil.example').send({ requestId: randomUUID() });
  assert.equal(res.status, 403);
});

test('Studio state matches the records, and a Studio action changes only the record it touches', async () => {
  const state = await request(app).get('/api/admin/state').expect(200);
  assert.equal(state.body.state.products.length, backup.state.products.length);
  assert.ok(state.body.summary && state.body.costs);
  assert.ok(!('pin' in state.body.state), 'the PIN lock never reaches the Studio');

  const p = state.body.state.products.find(p => p.id === 'brownies-1');
  const other = await models.products.findOne({ id: 'brownies-0' }).lean();
  const res = await post('/api/admin/action', { requestId: randomUUID(), revision: state.body.revision, type: 'product.save', data: { ...p, description: 'Golden and buttery.' } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.revision, state.body.revision + 1);
  assert.equal((await models.products.findOne({ id: 'brownies-1' }).lean()).description, 'Golden and buttery.');
  assert.deepEqual((await models.products.findOne({ id: 'brownies-0' }).lean()).updatedAt, other.updatedAt, 'untouched product not rewritten');
});

test('Two devices saving from the same old revision both succeed, one after the other', async () => {
  const { body } = await request(app).get('/api/admin/state').expect(200);
  const rev = body.revision;
  const p0 = body.state.products.find(p => p.id === 'cupcakes-0'), p1 = body.state.products.find(p => p.id === 'cupcakes-1');
  const [a, b] = await Promise.all([
    post('/api/admin/action', { requestId: randomUUID(), revision: rev, type: 'product.save', data: { ...p0, description: 'From the phone.' } }),
    post('/api/admin/action', { requestId: randomUUID(), revision: rev, type: 'product.save', data: { ...p1, description: 'From the laptop.' } })
  ]);
  assert.equal(a.status, 200, JSON.stringify(a.body));
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.equal((await models.products.findOne({ id: 'cupcakes-0' }).lean()).description, 'From the phone.');
  assert.equal((await models.products.findOne({ id: 'cupcakes-1' }).lean()).description, 'From the laptop.');
  assert.equal((await Meta.findOne({ key: 'revision' }).lean()).value, rev + 2);
});

test('The PIN lock works as live: locked without it, unlocked with the right PIN, paused after five wrong tries', async () => {
  const set = await post('/api/admin/pin', { action: 'set', pin: '4321' });
  assert.equal(set.status, 200);
  assert.equal((await request(app).get('/api/admin/state')).status, 423);
  const wrong = await post('/api/admin/pin', { action: 'unlock', pin: '0000' });
  assert.match(wrong.body.error, /Wrong PIN\. 4 tries left/);
  const right = await post('/api/admin/pin', { action: 'unlock', pin: '4321' });
  assert.equal(right.status, 200);
  const cookie = right.headers['set-cookie'][0].split(';')[0];
  assert.equal((await request(app).get('/api/admin/state').set('Cookie', cookie)).status, 200);
  for (let i = 0; i < 5; i++) await post('/api/admin/pin', { action: 'unlock', pin: '1111' });
  assert.match((await post('/api/admin/pin', { action: 'unlock', pin: '4321' })).body.error, /Too many wrong tries/);
  await setPin(null);
});

test('The storefront page carries the saved settings, and the Studio page is private', async () => {
  const page = await request(app).get('/').expect(200);
  assert.match(page.text, /window\.KezetuhCatalog=\{"products":\[/, 'the React storefront arrives with the menu inside it');
  assert.ok(!/window\.KezetuhCatalog=[^<]*<\//.test(page.text.replace(/<\/script>/g, '')), 'no raw tag breaks out of the script');
  await request(app).get('/menu/brownies/mixed-brownies').expect(200);
  const classic = await request(app).get('/classic/').expect(200);
  assert.match(classic.text, /window\.KezetuhSiteSaved=/);
  const studio = await request(app).get('/admin').expect(200);
  assert.equal(studio.headers['cache-control'], 'private,no-store');
  delete process.env.STUDIO_DEV_EMAIL;
  assert.equal((await request(app).get('/api/admin/state')).status, 503);
  process.env.STUDIO_DEV_EMAIL = 'owner@test';
});

test('Uploads accept real images only and are served back at /media', async () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  const res = await request(app).post('/api/admin/upload').set('Host', '127.0.0.1').set('Origin', origin).attach('file', png, 'dot.png').expect(200);
  assert.match(res.body.url, /^\/media\/[\w-]+\.png$/);
  await request(app).get(res.body.url).expect(200);
  const fake = await request(app).post('/api/admin/upload').set('Host', '127.0.0.1').set('Origin', origin).attach('file', Buffer.from('hello'), 'x.png');
  assert.equal(fake.status, 400);
});

test('The kept copy of the records always matches a fresh read: after a save, and after two saves at once', async () => {
  const same = async label => {
    const kept = await load();
    forgetCache();
    const fresh = await load();
    assert.equal(kept.revision, fresh.revision, label + ': revision');
    assert.deepEqual(kept.state, fresh.state, label + ': records');
  };
  await load();
  const state0 = (await request(app).get('/api/admin/state').set('Host', '127.0.0.1')).body;
  const reminder = (title, revision) => post('/api/admin/action', { type: 'reminder.save', data: { title, due: new Date(Date.now() + 864e5).toISOString() }, revision, requestId: randomUUID() });
  assert.equal((await reminder('kept copy 1', state0.revision)).status, 200);
  await same('after a save');
  const now = (await request(app).get('/api/admin/state').set('Host', '127.0.0.1')).body;
  const [a, b] = await Promise.all([reminder('kept copy 2', now.revision), reminder('kept copy 3', now.revision)]);
  assert.deepEqual([a.status, b.status], [200, 200], 'both saves land (the second is retried on the newer records)');
  await same('after two saves at once');
  const titles = (await load()).state.reminders.map(r => r.title);
  for (const t of ['kept copy 1', 'kept copy 2', 'kept copy 3']) assert.ok(titles.includes(t), t + ' saved');
});
