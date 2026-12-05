/* A throwaway MongoDB filled from the newest nightly backup, on its own (no web server), for trying the
   Cloudflare Workers build locally: start this, then `wrangler dev --var MONGODB_URI:<the address it prints>`.
   Nothing is saved when it stops. The Studio PIN is cleared unless KEEP_PIN=1. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { readBackup, importState } from './import-from-d1.mjs';
import { setPin } from '../src/store.js';

const dir = process.env.D1_BACKUP_DIR || './backups/data';
const file = readdirSync(dir).filter(f => f.endsWith('.sql')).map(f => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
const port = Number(process.env.DB_PORT) || 27018;
const mongo = await MongoMemoryServer.create({ instance: { port, ip: '127.0.0.1' } });
const uri = mongo.getUri('kezetuh');
await mongoose.connect(uri);
const report = await importState(readBackup(readFileSync(file, 'utf8')));
if (!process.env.KEEP_PIN) await setPin(null);
await mongoose.disconnect();
console.log('Demo data from', file, '-', report.products.mongo, 'products,', report.orders.mongo, 'orders');
console.log('MONGODB_URI=' + uri);
