/* The chosen product and everything about the choice (size, custom amount, slabs, add-in, variety,
   Mixed and Assorted pieces), as one state with one reducer. The rules are the live storefront's:
   `normalize` is its updateSize()/renderMixed() bookkeeping, run after every change, so a choice can
   never end up in a state the live site would not allow. */
const C = () => window.KezetuhChoices, Cu = () => window.KezetuhCustom;

export const initialState = {
  selectedId: '', category: 'brownies', size: 0, customAmount: null, customBy: 'amount', slabCut: false, slabCount: 1,
  addin: '', variety: '', baking: '', fruit: 'Cherry', mix: {}, mixes: {}, nextBase: {},
  mixedCounts: null, mixedSize: 0, mixedFor: '', mixedOpen: {}, assortedOpen: false, previewMode: 'quantity'
};

export const optionsFor = p => p.flavours || (p.eggless ? ['Regular', 'Eggless'] : []);

export function customQuote(s, p) {
  if (s.customAmount == null) return null;
  try { return Cu().quote(p, s.customAmount, s.customBy === 'pieces'); }
  catch (e) { return { error: e.message }; }
}

export function currentOption(s, p, products) {
  const ch = C(), opts = optionsFor(p), base = opts.length ? s.baking : '';
  if (ch.isCombo(p)) return ch.format(p, {
    baking: s.baking,
    counts: Object.fromEntries(ch.comboKinds(p, products).filter(k => s.mixedCounts?.[k.id]).map(k => [k.label, s.mixedCounts[k.id]]))
  });
  if (s.addin === '__mixed' && ch.hasChoices(p)) return ch.format(p, { baking: base, addin: '', variety: s.variety, mixed: s.mixedCounts });
  return p.id === 'cakes-4' || ch.isMix(p)
    ? ch.format(p, { baking: s.baking, fruit: s.fruit, pieces: s.mix })
    : ch.hasChoices(p) ? ch.format(p, { baking: base, addin: s.addin, variety: s.variety }) : base;
}

/* The live site's updateSize() and renderMixed() corrections, in their order. */
export function normalize(s, p, products) {
  if (!p) return s;
  const ch = C(), cu = Cu();
  s = { ...s };
  if (s.addin === '__mixed' && (s.slabCut || s.customAmount)) { s.addin = ''; s.mixedCounts = null; }
  if (ch.isCombo(p) && (!s.mixedCounts || s.mixedSize !== s.size || s.mixedFor !== p.id)) {
    s.mixedCounts = ch.comboDefault(p, s.size, products); s.mixedSize = s.size; s.mixedFor = p.id;
  }
  const choc = cu.chocolate(p), canSlab = !ch.isCombo(p) && ((choc && p.slab !== false) || cu.slab(p)), onlySlab = canSlab && p.pieces === false;
  if (!canSlab) s.slabCut = false;
  if (onlySlab) s.slabCut = true;
  if (s.slabCut && !choc) s.customAmount = null;
  const limits = s.slabCut && !choc ? null : cu.spec(p), custom = limits ? customQuote(s, p) : null;
  if (!limits) s.customAmount = null;
  const weight = choc ? (custom && !custom.error ? custom.amount : cu.amount(p.sizes[s.size])?.amount) || 0 : 0;
  const slabTop = choc ? cu.slabMax(weight || 50) : 10;
  s.slabCount = Math.min(Math.max(1, s.slabCount), slabTop);
  if (custom && !custom.error) s.size = custom.size;
  const mixedOn = ch.isCombo(p) || (s.addin === '__mixed' && ch.mixedOn(p));
  if (mixedOn && (!s.mixedCounts || s.mixedSize !== s.size || s.mixedFor !== p.id)) {
    s.mixedCounts = ch.isCombo(p) ? ch.comboDefault(p, s.size, products) : { Plain: ch.capacity(p, s.size) };
    s.mixedSize = s.size; s.mixedFor = p.id; s.mixedOpen = {};
  }
  return s;
}

/* Grams or pieces for a custom amount; `grams` carries the current amount across a unit switch. */
function customSetup(s, p, grams) {
  const limits = Cu().spec(p), pieces = limits.pieces;
  s = { ...s };
  if (!pieces) s.customBy = 'amount';
  const start = grams ?? limits.sizes[0].amount * 3;
  if (s.customBy === 'pieces') s.customAmount = Math.min(pieces.max, Math.max(pieces.min, Math.round(start / pieces.weight)));
  else {
    let value = Math.round(start / limits.step) * limits.step;
    while (grams == null && limits.sizes.some(x => x.amount === value)) value += limits.step;
    s.customAmount = Math.min(limits.max, Math.max(limits.min, value));
  }
  return s;
}

const piecesFor = (p, size) => C().piecesOf(C().defaultMix(p, size), p);
const mixUsed = mix => Object.values(mix).reduce((n, list) => n + list.length, 0);

export function makeReducer(ctx) {
  return function reducer(state, a) {
    const products = ctx.products, find = id => products.find(p => p.id === id);
    let s = state, p = find(s.selectedId);
    const ch = C();
    switch (a.type) {
      case 'select': {
        const np = a.product;
        s = { ...s, selectedId: np.id, category: s.category === 'offer' && a.inOffer ? 'offer' : (a.category ?? np.group) };
        if (a.reset !== false) {
          const mix = ch.isMix(np) ? piecesFor(np, 0) : {};
          Object.assign(s, { size: 0, customAmount: null, slabCut: false, slabCount: 1, mix, mixes: { 0: mix }, addin: '', variety: '', fruit: ch.fruits[0], assortedOpen: false });
        }
        const kinds = ch.varietiesFor(np);
        if (!kinds.some(k => k[0] === s.variety)) s.variety = kinds[0]?.[0] || '';
        s.baking = optionsFor(np)[0] || '';
        return normalize(s, np, products);
      }
      case 'category': return { ...s, category: a.category };
      case 'size': {
        s = { ...s, slabCount: 1, customAmount: null, size: a.size };
        if (ch.isMix(p)) { const mixes = { ...s.mixes }; s.mix = mixes[a.size] || (mixes[a.size] = piecesFor(p, a.size)); s.mixes = mixes; }
        return normalize(s, p, products);
      }
      case 'customStart': return normalize(customSetup({ ...s, slabCount: 1 }, p), p, products);
      case 'customBy': {
        if (a.by === s.customBy) return s;
        const q = customQuote(s, p);
        return normalize(customSetup({ ...s, customBy: a.by }, p, q && !q.error ? q.amount : null), p, products);
      }
      case 'customAmount': return normalize({ ...s, customAmount: a.value === '' ? NaN : Number(a.value) }, p, products);
      case 'cut': {
        s = { ...s, slabCut: a.slab };
        if (a.slab && !Cu().chocolate(p)) s.customAmount = null;
        return normalize(s, p, products);
      }
      case 'slabs': return normalize({ ...s, slabCount: s.slabCount + a.step }, p, products);
      case 'variety': return normalize({ ...s, variety: a.variety }, p, products);
      case 'addin': return normalize({ ...s, addin: a.addin, mixedCounts: a.addin === '__mixed' ? { Plain: ch.capacity(p, s.size) } : null, mixedSize: s.size }, p, products);
      case 'baking': return normalize({ ...s, baking: a.value }, p, products);
      case 'fruit': return { ...s, fruit: a.fruit };
      case 'mixedStep': {
        const cap = ch.capacity(p, s.size), counts = { ...s.mixedCounts }, used = Object.values(counts).reduce((x, v) => x + v, 0);
        if (a.step > 0 && used >= cap) return s;
        counts[a.key] = Math.max(0, (counts[a.key] || 0) + a.step);
        if (!counts[a.key]) delete counts[a.key];
        return normalize({ ...s, mixedCounts: counts }, p, products);
      }
      case 'mixedGroup': return { ...s, mixedOpen: { ...s.mixedOpen, [a.group]: a.open } };
      case 'toppingStep': {
        if (a.step > 0 && mixUsed(s.mix) >= ch.capacity(p, s.size)) return s;
        const mix = structuredClone(s.mix), list = mix[a.topping] || (mix[a.topping] = []);
        if (a.step > 0) list.push(list.at(-1) || s.nextBase[a.topping] || ch.basesFor(p, a.topping)[0]);
        else list.pop();
        if (!list.length) delete mix[a.topping];
        return { ...s, mix, mixes: { ...s.mixes, [s.size]: mix } };
      }
      case 'pieceBase': {
        const mix = structuredClone(s.mix);
        if (mix[a.topping]) { mix[a.topping][a.index] = a.value; return { ...s, mix, mixes: { ...s.mixes, [s.size]: mix } }; }
        return { ...s, nextBase: { ...s.nextBase, [a.topping]: a.value }, mixes: { ...s.mixes, [s.size]: mix } };
      }
      case 'assortedReset': { const mix = piecesFor(p, s.size); return { ...s, mix, mixes: { ...s.mixes, [s.size]: mix } }; }
      case 'assortedOpen': return { ...s, assortedOpen: a.open };
      case 'preview': return { ...s, previewMode: a.mode };
      case 'patchProduct': Object.assign(p, a.patch); return { ...s };
      default: return s;
    }
  };
}
