import catalog from '../../shared/business/catalog.json' with { type: 'json' };
import { collections, models, Meta } from './models/index.js';
import { initial, upgrade } from '../../shared/business/workflow.js';

/* The business logic (shared/business) works on one plain `state` object, exactly as on the live site.
   This module builds that object from MongoDB and, after an action, writes back only the records that
   changed: one product, one order, a few stock movements, never the whole business.

   A `revision` counter in meta still moves by one on every save, so two saves at the same moment
   cannot both win: the slower one is retried on the fresh records (see `mutate`). */
const stripRecord = ({ _id, order, createdAt, updatedAt, ...rest }) => rest;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NOT_STATE = new Set(['revision', 'pin', 'import']);

export class Conflict extends Error {}

/* The records as last read, kept while their revision stamp is unchanged. Every save moves the stamp
   (value and updatedAt of the revision row), so asking for that one row tells whether anything changed:
   most requests (the Studio opening, its refresh every minute) then skip reading every collection,
   which keeps each request well inside Cloudflare Workers' CPU allowance. Records edited by hand in the
   database without a save are picked up after the next save (or a restart). */
let cached = null;
/* A copy of records as MongoDB keeps them: a field set to undefined is not stored, an undefined list entry becomes null. */
const asStored = v => Array.isArray(v) ? v.map(x => x === undefined ? null : asStored(x))
  : v && typeof v === 'object' && !(v instanceof Date) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, asStored(x)]))
  : v;
/* Drops the kept copy (after editing the database by hand, or in tests). */
export const forgetCache = () => { cached = null; };
async function readAll() {
  const stamp = await Meta.findOne({ key: 'revision' }, { value: 1, updatedAt: 1 }).lean();
  const key = stamp ? stamp.value + '|' + +new Date(stamp.updatedAt || 0) : '';
  if (key && cached?.key === key) return structuredClone(cached.raw);
  const raw = await Promise.all([
    Promise.all(collections.map(name => models[name].find().sort({ order: 1 }).lean())),
    Meta.find().lean()
  ]);
  cached = key ? { key, raw: structuredClone(raw) } : null;
  return raw;
}

export async function load() {
  const [lists, metas] = await readAll();
  const meta = Object.fromEntries(metas.map(m => [m.key, m.value]));
  let state;
  if (!metas.some(m => m.key === 'revision')) {
    // A brand-new database: start from the built-in menu, as the live site does.
    state = { ...initial(catalog), darkChocolateCard: true, forestCakes: true, forestUpdate1: true, blondieOriginals: true };
  } else {
    state = Object.fromEntries(Object.entries(meta).filter(([k]) => !NOT_STATE.has(k)));
    collections.forEach((name, i) => { state[name] = lists[i].map(stripRecord); });
  }
  const before = structuredClone(state);
  state = upgrade(state);
  freshPhotos(state);
  globalThis.KezetuhSite.useLists(state.site);
  return { revision: Number(meta.revision) || 0, state, before };
}

/* Built-in photos the live loader keeps pointing at the newest originals (same rules as the Worker). */
function freshPhotos(state) {
  for (const p of state.products) {
    const fresh = catalog.find(c => c.id === p.id);
    if (!fresh) continue;
    if (/^\/assets\/products\//.test(p.photo || '') || (p.id === 'brownies-0' && ['/assets/photos/brownies-0.webp', '/media/4e8b1410-1b7a-49e2-96ed-3654ae138cfb.png'].includes(p.photo))) p.photo = fresh.photo;
    if (['brownies-4', 'cakes-4'].includes(p.id)) {
      if (p.photo === '/assets/photos/' + p.id + '.webp' || (p.id === 'cakes-4' && ['/assets/fruits/cherry-2.webp', '/assets/fruits/cherry-2-v2.webp'].includes(p.photo))) p.photo = fresh.photo;
      if (p.id === 'cakes-4' && p.description === 'Choose your fruit flavour in the order notes.') p.description = fresh.description;
      if (p.id === 'brownies-4' && p.description === 'Nuts, peanut butter, caramel, Nutella, Lotus Biscoff, triple chocolate & choco chip.') p.description = fresh.description;
    }
  }
}

/* Claims the next revision, then writes what changed between `before` and `state`. */
export async function save(state, before, revision) {
  let claimed;
  try {
    // A fresh database has no revision yet: the first save creates it (upsert); a clash on that insert is a conflict too.
    claimed = (await Meta.updateOne({ key: 'revision', value: revision }, { $set: { value: revision + 1 } }, { upsert: revision === 0 })).matchedCount + (revision === 0 ? 1 : 0) > 0;
  } catch (e) {
    if (e.code === 11000) throw new Conflict('Records changed while saving.');
    throw e;
  }
  if (!claimed) throw new Conflict('Records changed while saving.');

  for (const name of collections) {
    const now = state[name] || [], old = before?.[name] || [];
    const oldById = new Map(old.map((r, i) => [r.id, { r, i }]));
    const ops = [];
    now.forEach((r, i) => {
      const prev = oldById.get(r.id);
      if (!prev || prev.i !== i || !same(prev.r, r)) ops.push({ replaceOne: { filter: { id: r.id }, replacement: { ...r, order: i }, upsert: true } });
    });
    const keep = new Set(now.map(r => r.id));
    const gone = old.filter(r => !keep.has(r.id)).map(r => r.id);
    if (gone.length) ops.push({ deleteMany: { filter: { id: { $in: gone } } } });
    if (ops.length) await models[name].bulkWrite(ops, { ordered: true });
  }
  const metaOps = Object.entries(state)
    .filter(([k]) => !collections.includes(k) && !NOT_STATE.has(k) && !same(state[k], before?.[k]))
    .map(([key, value]) => ({ updateOne: { filter: { key }, update: { $set: { value } }, upsert: true } }));
  if (metaOps.length) await Meta.bulkWrite(metaOps);
  // Stamped again now the writes are done, so a read made half-way through the save is never kept;
  // this server keeps what it has just written under that stamp, so its next load needs no full read.
  const done = new Date();
  await Meta.updateOne({ key: 'revision', value: revision + 1 }, { $set: { updatedAt: done } }, { timestamps: false });
  cached = {
    key: revision + 1 + '|' + +done,
    raw: asStored([
      collections.map(name => state[name] || []),
      [...Object.entries(state).filter(([k]) => !collections.includes(k) && !NOT_STATE.has(k)).map(([key, value]) => ({ key, value })), { key: 'revision', value: revision + 1 }]
    ])
  };
  return revision + 1;
}

/* Loads, lets `change` edit the state, then saves what changed. `change` returns { result, save };
   save: false answers without writing (a repeated request, a refusal). On a clash with another save it
   starts again from the fresh records, up to four times. */
export async function mutate(change) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, before, revision } = await load();
    const { result, save: write = true } = await change(state, revision);
    if (!write) return { result, state, revision };
    try {
      return { result, state, revision: await save(state, before, revision) };
    } catch (e) {
      if (!(e instanceof Conflict)) throw e;
    }
  }
  throw Object.assign(new Error('The bakery is busy saving something else. Please try again.'), { status: 409, expose: true });
}

export const getPin = () => Meta.findOne({ key: 'pin' }).lean().then(r => r?.value || null);
export const setPin = pin => pin ? Meta.updateOne({ key: 'pin' }, { $set: { value: pin } }, { upsert: true }) : Meta.deleteOne({ key: 'pin' });
