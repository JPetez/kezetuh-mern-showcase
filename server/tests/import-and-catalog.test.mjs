import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { readBackup, importState, assertStagingDatabase } from '../scripts/import-from-d1.mjs';
import { createApp } from '../src/app.js';
import { models, Meta } from '../src/models/index.js';

const dir = process.env.D1_BACKUP_DIR || './backups/data';
const newest = readdirSync(dir).filter(f => f.endsWith('.sql')).map(f => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
const backup = readBackup(readFileSync(newest, 'utf8'));

test('D1 command-line import only accepts the dedicated staging database', () => {
  assert.doesNotThrow(() => assertStagingDatabase('kezetuh_staging'));
  for (const name of ['kezetuh', 'production', 'test', '', undefined]) {
    assert.throws(() => assertStagingDatabase(name), /target database must be exactly "kezetuh_staging"/);
  }
});

let mongo, app;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});
after(async () => { await mongoose.disconnect(); await mongo.stop(); });

test('The nightly backup imports with every record accounted for; the PIN lock stays out of the business records', async () => {
  const report = await importState(backup);
  for (const [name, r] of Object.entries(report)) assert.equal(r.mongo, r.backup, name);
  assert.equal(report.products.mongo, backup.state.products.length);
  assert.equal(await Meta.countDocuments({ key: { $in: ['salt', 'hash', 'secret'] } }), 0);
  if (backup.pin) assert.equal((await Meta.findOne({ key: 'pin' }).lean()).value.hash, backup.pin.hash);
  // A record keeps its id and every field it had.
  const first = backup.state.products[0];
  const saved = await models.products.findOne({ id: first.id }).lean();
  assert.deepEqual(saved.prices, first.prices);
  assert.equal(saved.name, first.name);
});

test('The menu API serves the same published products, in the same order, with the same prices', async () => {
  const res = await request(app).get('/api/catalog').expect(200);
  const live = backup.state.products.filter(p => p.active);
  assert.deepEqual(res.body.products.map(p => p.id), live.map(p => p.id));
  assert.deepEqual(res.body.products.map(p => p.prices), live.map(p => p.prices));
  assert.ok(!('active' in res.body.products[0]), 'internal fields stay private');
  assert.ok(res.body.site && typeof res.body.site === 'object');
});

test('Health check reports the database', async () => {
  const res = await request(app).get('/api/health').expect(200);
  assert.deepEqual(res.body, { ok: true, db: 'connected' });
});
