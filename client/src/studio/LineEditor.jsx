import { rate } from './format.js';
import { pby } from './records.jsx';
import { Icon } from './ui.jsx';

/* One product line (product, size or custom amount, quantity, price, options, slab), as the live Studio's
   lineHtml()/wireLines(): same markup and classes, same price rules. Used by stall batches, plans and orders.
   `line` is { productId, size: number|'custom', qty, price, custom, by, option, slab, slabs }. */
const C = () => window.KezetuhChoices, K = () => window.KezetuhCustom;
const spec = p => { try { return K()?.spec(p) || null; } catch { return null; } };
const quote = (p, amount, pieces) => { try { return K().quote(p, amount, pieces); } catch (e) { return { error: e.message }; } };

export function newLine(state, l = {}) {
  const pid = l.productId || state.products[0]?.id, p = pby(state, pid);
  const custom = l.customAmount != null || l.customPieces != null;
  const line = {
    productId: pid, size: custom ? 'custom' : Number(l.size || 0), qty: l.qty || 1,
    price: l.price ?? p?.prices[l.size || 0] ?? 0, custom: l.customPieces ?? l.customAmount ?? '', by: l.customPieces != null ? 'pieces' : 'amount',
    option: l.option ?? '', slab: !!l.slab, slabs: l.slabs || 1
  };
  return { ...line, option: optionFor(p, line.option, line.size === 'custom' ? 0 : line.size) };
}

/* The option text the controls stand for (live readOption), starting from a saved option. */
export function optionFor(p, option = '', size = 0) {
  const ch = C();
  if (!p || !ch) return '';
  if (p.id === 'cakes-4') { const c = ch.parse(p, option); return (c.baking || 'Regular') + ' · ' + (c.fruit || ch.fruits[0]); }
  if (ch.isMix(p)) {
    const mix = option.split(' · ').slice(1).join(' · ') || ch.format(p, { baking: '', counts: ch.defaultMix(p, size) }).replace(/^ · /, '');
    return (option.split(' · ')[0] || 'Regular') + ' · ' + mix;
  }
  const list = p.flavours?.length ? p.flavours : p.eggless ? ['Regular', 'Eggless'] : null;
  if (ch.hasChoices?.(p)) {
    const c = ch.parse(p, option), kinds = ch.varietiesFor?.(p) || [];
    return ch.format(p, { baking: list ? c.baking || list[0] : '', addin: c.mixed ? '' : c.addin, variety: kinds.length ? c.variety || kinds[0][0] : '', mixed: c.mixed ? c.mixed.counts : null });
  }
  return list ? option || list[0] : '';
}

/* The line as the server takes it (live getLines). */
export const lineValue = (state, l) => ({
  productId: l.productId,
  ...(l.size === 'custom' ? (l.by === 'pieces' ? { size: 0, customPieces: Number(l.custom) } : { size: 0, customAmount: Number(l.custom) }) : { size: Number(l.size) }),
  qty: Number(l.qty), price: Number(l.price), option: l.option,
  ...(l.slab ? { slab: true, ...(K().chocolate(pby(state, l.productId)) ? { slabs: Number(l.slabs) } : {}) } : {})
});

export default function LineEditor({ state, line, onChange, allowCustom = false, removable = true, onRemove }) {
  const ch = C(), p = pby(state, line.productId);
  const set = patch => onChange({ ...line, ...patch });
  const discounted = v => ch.discounted(v, ch.discountFor(p));
  /* A listed size's price with any add-in, discounted as on the storefront (live nutsPrice). */
  const listedPrice = (size, option) => discounted(p.prices[size] + (ch.hasChoices?.(p) ? ch.extra(p, option, K().amount(p.sizes[size])?.amount || 0) : 0));

  // Custom amount: limits, starting amount and its price (live paintCustom).
  const isCustom = line.size === 'custom', limits = isCustom && spec(p), pieces = limits && line.by === 'pieces' ? limits.pieces : null;
  const q = isCustom && limits && line.custom !== '' ? quote(p, line.custom, !!pieces) : null;
  const customStart = (by = line.by) => {
    const lim = spec(p), pc = lim && by === 'pieces' ? lim.pieces : null;
    if (!lim) return '';
    let start = lim.sizes[0].amount * 3;
    while (lim.sizes.some(s => s.amount === start)) start += lim.step;
    return pc ? Math.min(pc.max, Math.max(pc.min, Math.round(start / pc.weight))) : Math.min(start, lim.max);
  };
  const withCustom = (patch) => {
    const next = { ...line, ...patch };
    const lim = spec(p), pc = lim && next.by === 'pieces' ? lim.pieces : null, qq = lim && next.custom !== '' ? quote(p, next.custom, !!pc) : null;
    if (qq && !qq.error) next.price = qq.price;
    onChange(next);
  };
  const note = q ? q.error || q.label + (q.roughPieces ? ' (about ' + q.roughPieces + ' pieces)' : '') + ' at ' +
    rate(limits.sizes.find(s => s.index === q.size).price / limits.sizes.find(s => s.index === q.size).amount) + ' per ' + (limits.unit === 'g' ? 'g' : 'piece') + (q.capped ? ', kept at the next size’s price' : '') : '';

  // Slab: plain brownies in a listed size, or chocolate cast as slabs (live paintSlab).
  const choc = K().chocolate(p), slabOk = choc || (!isCustom && K().slab(p, Number(line.size)));

  // Options (live optionControl / readOption).
  const parts = optionParts(p, line.option);
  const setOption = (key, value) => {
    const next = { ...parts, [key]: value }, option = buildOption(p, next, line);
    onChange({ ...line, option, ...(key === 'addin' && !isCustom ? { price: listedPrice(Number(line.size), option) } : {}) });
  };
  const pick = (cls, list, value, label, key) => (
    <select className={cls} aria-label={label} value={value} onChange={e => setOption(key, e.target.value)}>
      {(list.includes(value) ? list : [...list, value]).map(v => <option key={v} value={v}>{v}</option>)}
    </select>
  );
  const optionUi = optionControls(p, parts, pick, setOption);

  return (
    <div className="line-row order-line" data-custom={allowCustom ? '1' : undefined}>
      <div><label>Product</label>
        <select className="line-product" value={line.productId} onChange={e => {
          const np = pby(state, e.target.value);
          onChange({ ...line, productId: np.id, size: 0, custom: '', by: 'amount', slab: false, price: ch.discounted(np.prices[0], ch.discountFor(np)), option: optionFor(np, '', 0) });
        }}>
          {state.products.map(x => <option key={x.id} value={x.id}>{x.name} · {x.category}</option>)}
        </select></div>
      <div><label>Size</label>
        <select className="line-size" value={String(line.size)} onChange={e => {
          const v = e.target.value;
          const option = ch.isMix(p) ? optionFor(p, line.option.split(' · ')[0], v === 'custom' ? 0 : Number(v)) : line.option;
          if (v === 'custom') { withCustom({ size: 'custom', custom: customStart(), option, slab: choc && line.slab }); return; }
          onChange({ ...line, size: Number(v), option, price: listedPrice(Number(v), option), slab: line.slab && (choc || K().slab(p, Number(v))) });
        }}>
          {(p?.sizes || []).map((s, i) => <option key={i} value={i}>{s}</option>)}
          {allowCustom && spec(p) ? <option value="custom">Custom</option> : null}
        </select></div>
      <div><label>Quantity</label><input className="line-qty" type="number" min="1" step="1" value={line.qty} required onChange={e => set({ qty: e.target.value })} /></div>
      <div><label>Price / unit ₹</label><input className="line-price" type="number" min="0" step=".01" value={line.price} required onChange={e => set({ price: e.target.value })} /></div>
      <div className="line-custom-row"><label>Custom amount</label><div className="line-custom-fields">
        <input className="line-custom" type="number" inputMode="numeric" aria-label="Custom amount" hidden={!isCustom} value={line.custom}
          min={limits ? (pieces ? pieces.min : limits.min) : undefined} max={limits ? (pieces ? pieces.max : limits.max) : undefined} step={limits ? (pieces ? 1 : limits.step) : undefined}
          onChange={e => withCustom({ custom: e.target.value })} />
        <select className="line-custom-by" aria-label="Grams or pieces" hidden={!limits || !limits.pieces} value={line.by}
          onChange={e => withCustom({ by: e.target.value, custom: customStart(e.target.value) })}><option value="amount">Grams</option><option value="pieces">Pieces</option></select>
        <small className="line-custom-note field-note" hidden={!isCustom}>{note}</small>
      </div></div>
      <div className="line-option-cell" hidden={!optionUi}><label>Option</label><input type="hidden" className="line-option" value={line.option} /><div className="line-option-ui">{optionUi}</div></div>
      <div className="line-slab-cell" hidden={!slabOk}>
        <label className="check"><input type="checkbox" className="line-slab" checked={slabOk && line.slab} onChange={e => set({ slab: e.target.checked })} /> <span className="line-slab-text">{choc ? 'Cast as slabs instead of bars' : 'Whole slab, not cut into pieces'}</span></label>
        <label className="line-slabs-wrap" hidden={!(choc && line.slab)}>Number of slabs <input className="line-slabs" type="number" min="1" max="20" step="1" value={line.slabs} inputMode="numeric" onChange={e => set({ slabs: e.target.value })} /></label>
      </div>
      <button type="button" className="small remove-line" aria-label="Remove item" title="Remove item" hidden={!removable} onClick={onRemove}><Icon name="close" /></button>
    </div>
  );
}

/* The option's parts, for its dropdowns. */
export function optionParts(p, option) {
  const ch = C();
  if (!p) return {};
  if (p.id === 'cakes-4') { const c = ch.parse(p, option); return { baking: c.baking || 'Regular', fruit: c.fruit || ch.fruits[0] }; }
  if (ch.isMix(p)) return { baking: option.split(' · ')[0] || 'Regular', mix: option.split(' · ').slice(1).join(' · ') };
  const list = p.flavours?.length ? p.flavours : p.eggless ? ['Regular', 'Eggless'] : null;
  if (ch.hasChoices?.(p)) {
    const c = ch.parse(p, option);
    return { one: list ? c.baking || list[0] : '', variety: c.variety || (ch.varietiesFor?.(p) || [])[0]?.[0] || '', addin: c.mixed ? '__mixed' : c.addin || '', mixed: c.mixed ? c.mixed.counts : null, mixedText: c.mixed ? option.split(' · ').pop() : '' };
  }
  return { one: list ? option || list[0] : '' };
}
export function buildOption(p, x, line) {
  const ch = C();
  if (p.id === 'cakes-4') return x.baking + ' · ' + x.fruit;
  if (ch.isMix(p)) return x.baking + ' · ' + x.mix;
  if (ch.hasChoices?.(p)) {
    const mixed = x.addin === '__mixed' ? (x.mixed || { Plain: ch.capacity(p, line.size === 'custom' ? 0 : Number(line.size) || 0) }) : null;
    return ch.format(p, { baking: x.one, addin: mixed ? '' : x.addin, variety: x.variety, mixed });
  }
  return x.one || '';
}
export function optionControls(p, x, pick, setOption) {
  const ch = C();
  if (!p || !ch) return null;
  if (p.id === 'cakes-4') return <>{pick('opt-baking', ch.baking(p), x.baking, 'Baking option', 'baking')}{pick('opt-fruit', ch.fruits, x.fruit, 'Fruit flavour', 'fruit')}</>;
  if (ch.isMix(p)) return <>{pick('opt-baking', ch.baking(p), x.baking, 'Baking option', 'baking')}<small className="opt-mix field-note" data-mix={x.mix}>Brownie mix: {x.mix.replace(/ × /g, ' × ')}</small></>;
  const list = p.flavours?.length ? p.flavours : p.eggless ? ['Regular', 'Eggless'] : null;
  if (ch.hasChoices?.(p)) {
    const kinds = ch.varietiesFor?.(p) || [], [addLabel, noneLabel] = ch.addinLabels(p), addins = ch.addinsFor(p);
    const parts = <>
      {list ? pick('opt-one', list, x.one, 'Option', 'one') : null}
      {kinds.length ? <select className="opt-variety" aria-label="Brownie" value={x.variety} onChange={e => setOption('variety', e.target.value)}>{kinds.map(([v]) => <option key={v} value={v}>{v}</option>)}</select> : null}
      {addins.length ? <>
        <select className="opt-addin" aria-label={addLabel} value={x.addin} onChange={e => setOption('addin', e.target.value)}>
          {[['', noneLabel], ...addins.map(a => [a, a]), ...(x.mixed || ch.mixedOn?.(p) ? [['__mixed', 'Mixed']] : [])].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        {x.mixed ? <small className="opt-mixed field-note" data-mixed={JSON.stringify(x.mixed)}>{x.mixedText}</small> : null}
      </> : null}
    </>;
    return list || kinds.length || addins.length ? parts : null;
  }
  return list ? pick('opt-one', list, x.one, 'Option', 'one') : null;
}
