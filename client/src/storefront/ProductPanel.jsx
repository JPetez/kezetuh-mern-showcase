import { useEffect, useLayoutEffect, useRef } from 'react';
import { Priced, Badge, Stepper, img, pack, sizeText } from './helpers.jsx';
import { asset } from './catalog.js';
import { currentOption, customQuote, optionsFor } from './productState.js';

/* The picture stage and the detail column of the chosen product. Same elements, ids and classes as the
   live page after its script has run, so the live stylesheets apply unchanged. */
export function productPhoto(p, index, option, slab, fruit) {
  const C = window.KezetuhChoices;
  const flavour = p.id === 'cakes-4' ? C.parse(p, option).fruit || fruit : '';
  const key = C.photoKey(p, option, slab);
  const path = (flavour && C.fruitPhoto(flavour, index)) || (key ? p.photos?.[key] || C.defaultPhoto(p, key) || asset(p).photo : asset(p).photo);
  return img(path);
}

export function viewOf(s, p, products, site) {
  const C = window.KezetuhChoices, Cu = window.KezetuhCustom;
  const option = currentOption(s, p, products);
  const choc = Cu.chocolate(p), canSlab = !C.isCombo(p) && ((choc && p.slab !== false) || Cu.slab(p)), onlySlab = canSlab && p.pieces === false;
  const limits = s.slabCut && !choc ? null : Cu.spec(p), custom = limits ? customQuote(s, p) : null;
  const weight = choc ? (custom && !custom.error ? custom.amount : Cu.amount(p.sizes[s.size])?.amount) || 0 : 0;
  const slabTop = choc ? Cu.slabMax(weight || 50) : 10, times = s.slabCut && !choc ? Math.min(Math.max(1, s.slabCount), slabTop) : 1;
  const nutsExtra = g => C.extra(p, option, g ?? (Cu.amount(p.sizes[s.size])?.amount || 0));
  const baseNow = C.isCombo(p) ? C.comboPrice(p, s.size, option, products) : p.prices[s.size];
  const q = pack(p, s.size, s.slabCut);
  const chocText = choc && weight ? (s.slabCut ? Cu.slabText(weight, s.slabCount) : Cu.barText(weight)) : '';
  const qText = times > 1 ? q.text.replace('1 whole slab', times + ' whole slabs').replace(/1 (small|large|rectangular) box$/, times + ' $1 boxes') : q.text;
  const qNote = times > 1 ? p.sizes[s.size] + ' each · ' + times + ' uncut slabs, one per box.' : q.note;
  const mixedOn = C.isCombo(p) || (s.addin === '__mixed' && C.mixedOn(p));
  const cap = C.capacity(p, s.size);
  const mixedUsed = s.mixedCounts ? Object.values(s.mixedCounts).reduce((a, b) => a + b, 0) : 0;
  const mixUsed = Object.values(s.mix).reduce((n, list) => n + list.length, 0);
  const addDisabled = mixedOn ? mixedUsed !== cap : C.isMix(p) ? mixUsed !== cap : !!custom?.error;
  return {
    option, choc, canSlab, onlySlab, limits, custom, weight, slabTop, times, nutsExtra, baseNow, chocText, qText, qNote, mixedOn, cap, mixedUsed, mixUsed, addDisabled,
    pct: C.discountFor(p),
    caption: (custom && !custom.error ? custom.label : qText) + (chocText ? ' · ' + chocText : ''),
    note: custom
      ? custom.error || custom.label + (chocText ? ' · ' + chocText : '') + (custom.roughPieces ? ' · about ' + custom.roughPieces + ' pieces' : '') + ' · estimate, we’ll confirm'
      : chocText ? Cu.label('g', weight) + ' · ' + chocText + '.' : qNote,
    photo: productPhoto(p, s.size, option, s.slabCut, s.fruit)
  };
}

export function Stage({ s, p, v, dispatch, onEnlarge }) {
  const panel = useRef(null), poster = useRef(null);
  const tint = asset(p).tint;
  // The box preview is drawn by the live site's own quantity renderer.
  useLayoutEffect(() => {
    if (s.previewMode !== 'quantity' || !panel.current) return;
    const cq = v.custom, Cu = window.KezetuhCustom;
    const custom = cq && !cq.error ? {
      label: cq.pieces != null ? 'about ' + Cu.label('g', cq.amount) : cq.label,
      amount: cq.unit === 'g' ? cq.amount : null,
      pieces: cq.unit === 'piece' ? cq.amount : cq.pieces ?? (cq.roughPieces ? Math.max(1, Math.round(cq.roughPieces)) : null)
    } : null;
    window.KezetuhQuantity.render(panel.current, p, s.size, v.photo, {
      fruit: s.fruit, counts: window.KezetuhChoices.countsOf(s.mix), pieces: s.mix, custom, slab: s.slabCut, slabs: s.slabCount,
      option: v.option, mixed: s.addin === '__mixed' ? s.mixedCounts : null, combo: window.KezetuhChoices.isCombo(p) ? s.mixedCounts : null
    });
  });
  // The photo glides in once it has loaded, as on the live site.
  useEffect(() => {
    const el = poster.current;
    if (s.previewMode !== 'photo' || !el || el.getAttribute('src') === v.photo) return;
    el.classList.remove('image-arrive');
    el.onload = () => requestAnimationFrame(() => el.classList.add('image-arrive'));
    el.src = v.photo;
  }, [s.previewMode, v.photo]);
  const alt = p.name + (p.id === 'cakes-4' ? ' · ' + s.fruit : '') + ' · ' + p.sizes[s.size];
  return (
    <div className="stage-panel" id="stage-panel" style={{ '--product-tint': tint }}>
      <div className="stage-top"><span className="pill">FRESH FROM OUR MENU</span><span id="stage-type">Made for your sweet moments</span></div>
      <div className="preview-switch" role="group" aria-label="Product preview">
        <button type="button" data-preview="quantity" aria-pressed={s.previewMode === 'quantity'} onClick={() => dispatch({ type: 'preview', mode: 'quantity' })}>Quantity</button>
        <button type="button" data-preview="photo" aria-pressed={s.previewMode === 'photo'} onClick={() => dispatch({ type: 'preview', mode: 'photo' })}>Food photo</button>
      </div>
      <div id="quantity-preview" ref={panel} className="quantity-preview" role="img" hidden={s.previewMode !== 'quantity'}></div>
      <button className="product-photo-view" id="photo-open" type="button" aria-label={'Enlarge ' + p.name + ' image'} hidden={s.previewMode !== 'photo'} onClick={onEnlarge}>
        <img id="stage-poster" ref={poster} alt={alt} width="900" height="900" decoding="async" />
        <span className="photo-expand" aria-hidden="true">↗</span>
      </button>
      <div className="stage-bottom"><span id="pack-caption" aria-live="polite">{v.caption}</span><span>Made to share. Or keep.</span></div>
    </div>
  );
}

function MixedChoices({ s, p, v, products, dispatch }) {
  const C = window.KezetuhChoices, list = useRef(null);
  const combo = C.isCombo(p);
  const kinds = combo
    ? C.comboKinds(p, products).map(k => [k.id, k.label, window.KezetuhQuantity?.comboPicture?.(k) || '', k.name, k.addin ? 'With ' + k.addin : C.addinsFor(k.product).length ? 'Plain' : '', k.variety ? k.product.id : '', k.product.name])
    : C.mixedKinds(p).map(k => [k, k, window.KezetuhQuantity?.mixedPiece?.(p, { option: v.option }, k) || '', k, '', '', '']);
  const counts = s.mixedCounts || {}, full = v.mixedUsed >= v.cap;
  const tile = ([k, label, photo, main, sub]) => {
    const n = counts[k] || 0;
    return (
      <div className="mix-choice" key={k}>
        {photo ? <img src={img(photo)} alt={label} width="56" height="56" decoding="async" /> : null}
        <span className="mix-name"><b className={'fit-line' + (sub ? '' : ' two')}>{main}</b>{sub ? <small>{sub}</small> : null}</span>
        <Stepper value={n} label={label + ' pieces'} minusLabel={'One fewer ' + label} plusLabel={'One more ' + label} canMinus={!!n} canPlus={!full} data={{ 'data-mixed': k }}
          onStep={step => dispatch({ type: 'mixedStep', key: k, step })} />
      </div>
    );
  };
  const groups = [...new Set(kinds.map(k => k[5]).filter(Boolean))];
  // Long names stay on one line where they can (down to 85% size), else use two lines; never cut short.
  useLayoutEffect(() => {
    list.current?.querySelectorAll('.mix-name > b').forEach(b => {
      b.style.fontSize = ''; b.style.whiteSpace = '';
      const fullSize = parseFloat(getComputedStyle(b).fontSize), two = b.classList.contains('two');
      let size = fullSize;
      if (two) {
        b.style.whiteSpace = 'nowrap';
        while (b.scrollWidth > b.clientWidth + 0.5 && size > Math.max(10, fullSize * 0.85)) { size -= 0.5; b.style.fontSize = size + 'px'; }
        if (b.scrollWidth <= b.clientWidth + 0.5) return;
        b.style.whiteSpace = ''; size = fullSize; b.style.fontSize = '';
      }
      while ((b.scrollWidth > b.clientWidth + 0.5 || (two && b.getBoundingClientRect().height > parseFloat(getComputedStyle(b).lineHeight) * 2 + 1)) && size > 10) { size -= 0.5; b.style.fontSize = size + 'px'; }
    });
  });
  return (
    <div id="mixed-choices" ref={list} className={kinds.length > 3 ? 'many' : undefined}>
      {kinds.filter(k => !k[5]).map(tile)}
      {groups.map(g => {
        const rows = kinds.filter(k => k[5] === g), n = rows.reduce((a, k) => a + (counts[k[0]] || 0), 0), open = s.mixedOpen[g] ?? n > 0;
        return (
          <details className="mix-group" data-group={g} key={g} open={open} onToggle={e => e.currentTarget.open !== open && dispatch({ type: 'mixedGroup', group: g, open: e.currentTarget.open })}>
            <summary><span>{rows[0][6]}</span><small>{n ? n + ' chosen' : rows.length + ' choices'}</small></summary>
            <div className="mix-group-list">{rows.map(tile)}</div>
          </details>
        );
      })}
    </div>
  );
}

function AssortedChoices({ s, p, v, dispatch }) {
  const C = window.KezetuhChoices, full = v.mixUsed >= v.cap;
  return (
    <div id="assorted-choices">
      {C.mixFlavours(p).map(t => {
        const list = s.mix[t] || [], shown = list.length ? list : [s.nextBase[t] || C.basesFor(p, t)[0]], photo = C.toppingPhoto(t, shown[0], p);
        return (
          <div className="mix-choice" key={t}>
            <img src={img(photo)} alt={t + ' brownie'} width="56" height="56" decoding="async" />
            <span>{t}</span>
            <Stepper value={list.length} label={t + ' pieces'} minusLabel={'Remove one ' + t + ' brownie'} plusLabel={'Add one ' + t + ' brownie'} canMinus={!!list.length} canPlus={!full} data={{ 'data-topping': t }}
              onStep={step => dispatch({ type: 'toppingStep', topping: t, step })} />
            <div className="mix-bases" role="group" aria-label={t + ': the brownie for each piece'}>
              {shown.map((b, i) => (
                <select key={i} data-piece={t} data-index={i} aria-label={t + ' ' + (list.length ? 'piece ' + (i + 1) : 'pieces') + ': brownie'} value={b}
                  onChange={e => dispatch({ type: 'pieceBase', topping: t, index: i, value: e.target.value })}>
                  {C.basesFor(p, t).map(x => <option key={x}>{x}</option>)}
                </select>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Detail({ s, p, v, products, site, dispatch, onAdd }) {
  const C = window.KezetuhChoices, Cu = window.KezetuhCustom, detail = useRef(null), rest = useRef(null), amount = useRef(null);
  const opts = optionsFor(p), nuts = C.addinsFor(p), kinds = C.varietiesFor(p), [nutsLabel, noneLabel] = C.addinLabels(p);
  const custom = v.custom;
  const desk = typeof matchMedia === 'function' && matchMedia('(min-width:761px)').matches;
  const startCustom = () => {
    // Remember the panel's height so the custom view can hold it.
    if (detail.current && s.customAmount == null) rest.current = detail.current.offsetHeight;
    dispatch({ type: 'customStart' });
    requestAnimationFrame(() => { amount.current?.focus(); amount.current?.select(); });
  };
  const price = custom
    ? custom.error ? '—' : <Priced amount={custom.price + (custom.unit === 'g' ? v.nutsExtra(custom.amount) : 0)} pct={v.pct} prefix="≈ " />
    : <Priced amount={v.baseNow + v.nutsExtra()} pct={v.pct} times={v.times} />;
  const limits = v.limits, pieces = limits?.pieces, byPieces = s.customBy === 'pieces';
  return (
    <div ref={detail} className={'product-detail' + (custom ? ' is-custom' : '') + (custom?.error ? ' custom-error' : '')}
      style={custom && rest.current && desk ? { minHeight: rest.current + 'px' } : undefined}>
      <span className="eyebrow" id="detail-category">{p.category.toUpperCase()}<Badge pct={v.pct} site={site} /></span>
      <h3 id="detail-name">{p.name}</h3>
      <p id="detail-description">{p.description}</p>
      <div className="size-heading"><label>Your size</label><span id="detail-price" aria-live="polite">{price}</span></div>
      <div id="sizes" className={'sizes' + (limits ? ' has-custom' : '')} role="group" aria-label="Product size">
        {p.sizes.map((x, i) => <button type="button" key={i} data-size={i} aria-pressed={!custom && i === s.size} onClick={() => dispatch({ type: 'size', size: i })}>{sizeText(x)}</button>)}
        {limits ? <button type="button" data-size="custom" aria-pressed={!!custom} onClick={startCustom}>Custom</button> : null}
      </div>
      <div id="custom-wrap" className="custom-wrap" hidden={!custom}>
        <input id="custom-amount" ref={amount} type="number" inputMode="numeric" aria-label="Custom amount"
          min={limits ? (byPieces ? pieces?.min : limits.min) : undefined} max={limits ? (byPieces ? pieces?.max : limits.max) : undefined} step={limits ? (byPieces ? 1 : limits.step) : undefined}
          value={Number.isFinite(s.customAmount) ? s.customAmount : ''} onChange={e => dispatch({ type: 'customAmount', value: e.target.value })} />
        <div id="custom-units" className="custom-units" role="group" aria-label="Grams or pieces">
          {limits ? [['amount', limits.unit === 'g' ? 'Grams' : 'Pieces'], ...(pieces ? [['pieces', 'Pieces']] : [])].map(([value, text]) =>
            <button type="button" key={value} data-by={value} aria-pressed={value === s.customBy} onClick={() => dispatch({ type: 'customBy', by: value })}>{text}</button>) : null}
        </div>
      </div>
      <div id="cut-wrap" className="cut-wrap" hidden={!v.canSlab || v.onlySlab}>
        <span className="cut-label" id="cut-label">How you want it</span>
        <div id="cut-units" className="custom-units" role="group" aria-labelledby="cut-label">
          <button type="button" data-cut="pieces" aria-pressed={!s.slabCut} onClick={() => dispatch({ type: 'cut', slab: false })}>{v.choc ? 'Bars' : 'Cut Pieces'}</button>
          <button type="button" data-cut="slab" aria-pressed={s.slabCut} onClick={() => dispatch({ type: 'cut', slab: true })}>{v.choc ? 'Slabs' : 'Whole Slab'}</button>
          <div id="slab-count" className="slab-stepper" role="group" aria-label="Number of slabs" hidden={!s.slabCut}>
            <button type="button" data-slabs="-1" aria-label="One slab fewer" disabled={s.slabCount <= 1} onClick={() => dispatch({ type: 'slabs', step: -1 })}>−</button>
            <output id="slab-n" aria-live="polite">{s.slabCount}</output>
            <button type="button" data-slabs="1" aria-label="One slab more" disabled={s.slabCount >= v.slabTop} onClick={() => dispatch({ type: 'slabs', step: 1 })}>+</button>
          </div>
        </div>
      </div>
      <div id="variety-wrap" className="cut-wrap" hidden={!kinds.length}>
        <span className="cut-label" id="variety-label">{p.group === 'brownies' ? 'Brownie' : 'Variety'}</span>
        <div id="variety-units" className="custom-units" role="group" aria-labelledby="variety-label">
          {kinds.map(([val, t]) => <button type="button" key={val} data-variety={val} aria-pressed={val === s.variety} aria-label={val} onClick={() => dispatch({ type: 'variety', variety: val })}>{t}</button>)}
        </div>
      </div>
      <div className="option-row">
        <div id="option-wrap" hidden={!opts.length}>
          <label htmlFor="detail-option" id="option-label">{p.flavours ? 'Chocolate' : 'Baking option'}</label>
          <select id="detail-option" value={s.baking} onChange={e => dispatch({ type: 'baking', value: e.target.value })}>{opts.map(o => <option key={o}>{o}</option>)}</select>
        </div>
        <div id="addin-wrap" hidden={!nuts.length}>
          <label htmlFor="addin-option" id="addin-label">{nutsLabel}</label>
          <select id="addin-option" value={s.addin} onChange={e => dispatch({ type: 'addin', addin: e.target.value })}>
            {[['', noneLabel], ...nuts.map(a => [a, a]), ...(C.mixedOn(p) ? [['__mixed', 'Mixed']] : [])].map(([val, t]) => <option key={val} value={val}>{t}</option>)}
          </select>
        </div>
      </div>
      <div id="fruit-wrap" hidden={p.id !== 'cakes-4'}>
        <label htmlFor="fruit-option">Fruit flavour</label>
        <select id="fruit-option" value={s.fruit} onChange={e => dispatch({ type: 'fruit', fruit: e.target.value })}>{C.fruits.map(f => <option key={f}>{f}</option>)}</select>
      </div>
      <fieldset id="mixed-wrap" hidden={!v.mixedOn}>
        <legend>Your Mix</legend>
        <p id="mixed-count" aria-live="polite">{v.mixedOn ? (v.mixedUsed === v.cap ? v.cap + ' pieces · Ready to add' : v.mixedUsed + ' of ' + v.cap + ' pieces · Choose ' + (v.cap - v.mixedUsed) + ' more') : ''}</p>
        <details id="mixed-editor" open><summary>Edit Mix</summary>{v.mixedOn ? <MixedChoices s={s} p={p} v={v} products={products} dispatch={dispatch} /> : <div id="mixed-choices"></div>}</details>
      </fieldset>
      <fieldset id="assorted-wrap" hidden={!C.isMix(p)}>
        <legend>Your brownie mix</legend>
        <p id="assorted-count" aria-live="polite">{C.isMix(p) ? (v.mixUsed === v.cap ? v.cap + ' pieces · Ready to add' : v.mixUsed + ' of ' + v.cap + ' pieces · Choose ' + (v.cap - v.mixUsed) + ' more') : ''}</p>
        <details id="assorted-editor" open={s.assortedOpen} onToggle={e => e.currentTarget.open !== s.assortedOpen && dispatch({ type: 'assortedOpen', open: e.currentTarget.open })}>
          <summary>Edit mix</summary>
          <p className="mix-hint">Remove a piece to make room for another flavour.</p>
          {C.isMix(p) ? <AssortedChoices s={s} p={p} v={v} dispatch={dispatch} /> : <div id="assorted-choices"></div>}
          <button type="button" id="assorted-clear" className="mix-clear" onClick={() => dispatch({ type: 'assortedReset' })}>Reset to default</button>
        </details>
      </fieldset>
      <div className="pack-note" id="pack-note">{v.note}</div>
      <button className="button primary add-main" id="add-main" disabled={v.addDisabled} onClick={onAdd}>Add to your box <span>+</span></button>
      <p className="preview-note">Photo-based previews show your portion; each bake’s finish may vary. <button id="show-credits" onClick={() => document.getElementById('credits-dialog').showModal()}>About our images</button></p>
      <p id="custom-estimate" className="preview-note custom-estimate">{custom && !custom.error ? custom.label + (custom.roughPieces ? ' · about ' + custom.roughPieces + ' pieces' : '') + '. An estimate; we’ll confirm the final price.' : ''}</p>
    </div>
  );
}
