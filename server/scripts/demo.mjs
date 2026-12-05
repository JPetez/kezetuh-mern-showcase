/* Starts the showcase with bundled catalog data in a temporary MongoDB.
   Everything is discarded when this process stops. The local Studio uses a demo identity. */
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import catalog from '../../shared/business/catalog.json' with { type: 'json' };
import { initial } from '../../shared/business/workflow.js';
import { collections, models, Meta } from '../src/models/index.js';
import { createApp } from '../src/app.js';

process.env.STUDIO_DEV_EMAIL ||= 'demo@localhost';

const mongo = await MongoMemoryServer.create();
await mongoose.connect(mongo.getUri('kezetuh_showcase'));

const state = initial(catalog);
for (const name of collections) {
  const records = state[name] || [];
  if (records.length) await models[name].insertMany(records.map((record, order) => ({ ...record, order })));
}
const metadata = Object.entries(state)
  .filter(([key]) => !collections.includes(key))
  .map(([key, value]) => ({ key, value }));
await Meta.insertMany([...metadata, { key: 'revision', value: 1 }]);

const port = Number(process.env.API_PORT) || 4000;
const server = createApp().listen(port, () => {
  console.log(`Kezetuh showcase API on http://localhost:${port}`);
  console.log('Temporary catalog data is discarded when the demo stops.');
});

async function shutdown() {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
