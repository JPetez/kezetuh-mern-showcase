import mongoose from 'mongoose';
import { AsyncLocalStorage } from 'node:async_hooks';

/* The old site kept the whole business in one JSON document. Here every list in it becomes its own
   collection, one document per record, keyed by the record's own `id` so links between records
   (an order's productId, a run's recipeId) keep working unchanged.

   Schemas are open (strict: false) on purpose: every field the old site saved is kept exactly,
   and fields get tightened one model at a time as each part of the Studio is rebuilt. */
export const collections = [
  'products', 'ingredients', 'recipes', 'purchases', 'orders', 'stalls', 'lots', 'expenses',
  'adjustments', 'reminders', 'payments', 'audit', 'batches', 'money', 'plans', 'productionRuns',
  'stockMovements', 'stockWarnings'
];

/* On Cloudflare Workers a database connection belongs to the request that opened it, so the Worker opens one
   per request and runs the request inside requestDb.run(connection, …). Every model below then works on that
   request's connection; on a Node host (no request connection) they use the one shared connection as usual. */
export const requestDb = new AsyncLocalStorage();
function bound(name, schema) {
  const shared = mongoose.models[name] || mongoose.model(name, schema);
  return new Proxy(shared, {
    get(target, key) {
      const conn = requestDb.getStore();
      const model = conn ? conn.models[name] || conn.model(name, schema) : target;
      const value = model[key];
      return typeof value === 'function' ? value.bind(model) : value;
    }
  });
}

const modelName = name => name[0].toUpperCase() + name.slice(1);

function recordModel(name) {
  const schema = new mongoose.Schema(
    { id: { type: String, required: true, unique: true }, order: { type: Number, index: true } },
    { strict: false, minimize: false, collection: name, versionKey: false, timestamps: true }
  );
  return bound(modelName(name), schema);
}

export const models = Object.fromEntries(collections.map(name => [name, recordModel(name)]));

/* Everything in the old document that is not a list: site settings, finance, migration flags. */
const metaSchema = new mongoose.Schema(
  { key: { type: String, required: true, unique: true }, value: mongoose.Schema.Types.Mixed },
  { collection: 'meta', minimize: false, versionKey: false, timestamps: true }
);
export const Meta = bound('Meta', metaSchema);

/* Uploaded photos: the files stay in Cloudflare R2; this is the list of what was uploaded. */
const uploadSchema = new mongoose.Schema(
  { id: { type: String, required: true, unique: true }, type: String, name: String, createdAt: Date },
  { collection: 'uploads', versionKey: false }
);
export const Upload = bound('Upload', uploadSchema);

export async function getMeta(key, fallback = null) {
  const row = await Meta.findOne({ key }).lean();
  return row ? row.value : fallback;
}

/* A record as the old code expects it: without Mongo's own bookkeeping fields. */
export function plain(doc) {
  if (!doc) return doc;
  const { _id, order, createdAt, updatedAt, ...rest } = doc;
  return rest;
}
