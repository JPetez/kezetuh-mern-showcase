/* Copies the live business data into MongoDB from the newest nightly D1 backup (.sql), then checks
   that every collection holds exactly as many records as the backup.

   Usage:  npm run import:d1                (newest .sql in D1_BACKUP_DIR)
           npm run import:d1 -- path/to.sql (a specific backup)

   Safe to run again: each run replaces the imported collections with the backup's contents.
   Row 2 of the old table is the Studio PIN lock (a salted hash, never the PIN itself); it goes to meta.pin,
   which the Studio never downloads. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { connect } from '../src/db.js';
import { collections, models, Meta, Upload } from '../src/models/index.js';

export function readBackup(sql) {
  const unquote = s => s.replace(/''/g, "'");
  const row = sql.match(/INSERT INTO "business" \("id","revision","data","updated_at"\) VALUES\(1,(\d+),'((?:[^']|'')*)','((?:[^']|'')*)'\)/);
  if (!row) throw new Error('No business data (row 1) found in this backup.');
  const uploads = [...sql.matchAll(/INSERT INTO "uploads" \("id","type","name","created_at"\) VALUES\('((?:[^']|'')*)','((?:[^']|'')*)','((?:[^']|'')*)','((?:[^']|'')*)'\)/g)]
    .map(m => ({ id: unquote(m[1]), type: unquote(m[2]), name: unquote(m[3]), createdAt: new Date(unquote(m[4])) }));
  const pinRow = sql.match(/INSERT INTO "business" \("id","revision","data","updated_at"\) VALUES\(2,\d+,'((?:[^']|'')*)'/);
  const pin = pinRow ? JSON.parse(unquote(pinRow[1])) : null;
  return { revision: Number(row[1]), updatedAt: unquote(row[3]), state: JSON.parse(unquote(row[2])), uploads, pin };
}

export function assertStagingDatabase(name) {
  if (name !== 'kezetuh_staging') {
    throw new Error(`Refusing D1 import: target database must be exactly "kezetuh_staging" (received "${name || '(none)'}").`);
  }
}

export async function importState({ state, revision, updatedAt, uploads, pin }) {
  const report = {};
  for (const name of collections) {
    const list = Array.isArray(state[name]) ? state[name] : [];
    // Records without an id (none expected) get a stable one from their place in the list.
    const docs = list.map((r, i) => ({ ...r, id: String(r.id ?? `${name}-${i}`), order: i }));
    await models[name].deleteMany({});
    if (docs.length) await models[name].insertMany(docs, { ordered: true });
    report[name] = { backup: list.length, mongo: await models[name].countDocuments() };
  }
  const meta = Object.entries(state).filter(([k, v]) => !collections.includes(k) && !(Array.isArray(v) && k === 'applied'));
  await Meta.deleteMany({});
  await Meta.insertMany([
    ...meta.map(([key, value]) => ({ key, value })),
    { key: 'applied', value: state.applied || [] },
    { key: 'import', value: { from: 'cloudflare-d1', revision, updatedAt, at: new Date().toISOString() } },
    { key: 'revision', value: revision },
    ...(pin ? [{ key: 'pin', value: pin }] : [])
  ]);
  report.meta = { backup: meta.length + 3 + (pin ? 1 : 0), mongo: await Meta.countDocuments() };
  await Upload.deleteMany({});
  if (uploads.length) await Upload.insertMany(uploads);
  report.uploads = { backup: uploads.length, mongo: await Upload.countDocuments() };
  return report;
}

function newestBackup(dir) {
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).map(f => join(dir, f));
  if (!files.length) throw new Error('No .sql backups in ' + dir);
  return files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('import-from-d1.mjs')) {
  const file = process.argv[2] || newestBackup(process.env.D1_BACKUP_DIR || './backups/data');
  console.log('Reading', file);
  const backup = readBackup(readFileSync(file, 'utf8'));
  await connect();
  assertStagingDatabase(mongoose.connection.name);
  const report = await importState(backup);
  console.table(report);
  const bad = Object.entries(report).filter(([, r]) => r.backup !== r.mongo);
  await mongoose.disconnect();
  if (bad.length) { console.error('Counts differ for:', bad.map(([k]) => k).join(', ')); process.exit(1); }
  console.log(`All counts match (backup revision ${backup.revision}, saved ${backup.updatedAt}).`);
}
