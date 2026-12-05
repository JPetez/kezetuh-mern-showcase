import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { asset, offerList, offerRow } from './catalog.js';
import { money, img, productPath, slug, pack, Priced, Badge } from './helpers.jsx';
import { initialState, makeReducer } from './productState.js';
import { Stage, Detail, viewOf, productPhoto } from './ProductPanel.jsx';
import { OrderView, loadCart, storeCart, addToCart } from './Order.jsx';
import { startEnhancers } from './legacy.js';

const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollTo = (id, block = 'start') => document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block });
/* Old in-page links (#menu, #order, #offers) still work; they now lead to real addresses. */
const hashPath = { '#home': '/', '#menu': '/menu', '#order': '/order', '#offers': '/offers' };

export default function Storefront({ data }) {
  const { site, groups, products, menuError } = data;
  const navigate = useNavigate(), location = useLocation();
  const [, setSiteVersion] = useState(0);
  const ctx = useRef({ products }).current;
  const [s, dispatch] = useReducer(makeReducer(ctx), initialState);
  const selected = products.find(p => p.id === s.selectedId);
  const [cart, setCartState] = useState(loadCart);
  const busy = useRef(false);
  const [toast, setToast] = useState({ text: '', show: false });
  const toastTimer = useRef(0);
  const notify = useCallback(text => {
    setToast({ text, show: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, show: false })), 2600);
  }, []);
  const setCart = useCallback(next => { setCartState(next); storeCart(next); }, []);
  const order = location.pathname === '/order';
  const count = cart.reduce((n, x) => n + x.qty, 0);

  const select = useCallback((p, opts = {}) => dispatch({ type: 'select', product: p, reset: opts.reset, category: opts.category, inOffer: offerList(site, products).includes(p) }), [site, products]);

  /* ---------- the address bar decides what is shown ---------- */
  useEffect(() => {
    const m = location.pathname.match(/^\/menu(?:\/([\w-]+))?(?:\/([\w-]+))?\/?$/);
    if (m?.[2]) {
      const p = products.find(p => p.group === m[1] && slug(p.name) === m[2]);
      if (p && p.id !== s.selectedId) select(p);
      if (p) requestAnimationFrame(() => scrollTo('stage-panel', 'center'));
    } else if (m?.[1]) {
      const p = products.find(p => p.group === m[1]);
      if (p && selected?.group !== m[1]) select(p);
      requestAnimationFrame(() => scrollTo('menu'));
    } else if (m) requestAnimationFrame(() => scrollTo('menu'));
    else if (location.pathname === '/offers') showOffer(true);
    else if (!selected && products[0]) select(products[0]);
    if (order) window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = order ? 'Your box — Kezetuh' : 'Kezetuh — Home baked. Heart made.';
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (hashPath[location.hash]) navigate(hashPath[location.hash] + location.search, { replace: true });
    const onClick = e => {
      const a = e.target.closest?.('a[href^="#"]');
      if (!a || e.defaultPrevented || document.documentElement.classList.contains('site-editing')) return;
      const to = hashPath[a.getAttribute('href')];
      if (!to) return;
      e.preventDefault();
      if (to === '/offers') showOffer(true);
      else navigate(to + location.search);
      if (to === '/menu' && location.pathname === '/menu') scrollTo('menu');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  function showOffer(scroll) {
    const list = offerList(site, products);
    if (!list.length) { if (scroll) scrollTo('menu'); return; }
    if (list.length === 1) { select(list[0], { category: list[0].group }); navigate(productPath(list[0]) + location.search); return; }
    select(list.includes(selected) ? selected : list[0], { category: 'offer', reset: !list.includes(selected) });
    dispatch({ type: 'category', category: 'offer' });
    if (location.pathname !== '/offers') navigate('/offers' + location.search);
    if (scroll) requestAnimationFrame(() => scrollTo('menu'));
  }

  /* ---------- the owner's settings, painted onto the page before it is first shown ---------- */
  const storeObs = useRef(null);
  const storeRun = useCallback(() => {
    const obs = storeObs.current;
    obs.disconnect();
    try { window.KezetuhSite.paintStore(document, site); } catch {}
    if (Object.keys(site.storeWords || {}).length || Object.keys(site.storeLook || {}).length || document.body.hasAttribute('data-kz-words') || document.documentElement.classList.contains('site-editing'))
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }, [site]);
  useLayoutEffect(() => {
    window.KezetuhOfferInfo = x => {
      const list = offerList(site, products), C = window.KezetuhChoices, pcts = list.map(p => C.discountFor(p)), best = Math.max(0, ...pcts),
        same = pcts.every(v => v === best), word = window.KezetuhSite.plain(x.badgeWord || 'Off');
      return { href: '#offers', chip: !best ? '' : same && !(x.offerItems || []).length && Number(x.offerPercent) === best ? best + '% ' + word + ' Everything' : same ? best + '% ' + word : 'Up To ' + best + '% ' + word };
    };
    document.body.classList.add('storefront-theme');
    window.KezetuhSite.paint(site);
    window.KezetuhSite.paintOffer(site, document);
    storeObs.current = new MutationObserver(() => storeRun());
    storeRun();
    startEnhancers();
    window.KezetuhApp = { pack };
    return () => storeObs.current?.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* Studio previews in a frame (Edit The Storefront, the banner editor): their tools load only there. */
  const api = useRef({});
  Object.assign(api.current, {
    site, products, storeRun, notifySite: () => setSiteVersion(v => v + 1),
    selected: () => products.find(p => p.id === ctx.selectedId), size: () => ctx.size, customAmount: () => ctx.customAmount,
    patchSelected: patch => dispatch({ type: 'patchProduct', patch })
  });
  ctx.selectedId = s.selectedId; ctx.size = s.size; ctx.customAmount = s.customAmount;
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if ((q.has('offerPreview') || q.has('siteEdit')) && window.parent !== window) import('./editorBridge.js').then(m => m.startEditor(api.current));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- the floating "View order" bar steps aside while it would cover Add To Your Box ---------- */
  const bar = useRef(null);
  useEffect(() => {
    let frame = 0;
    const aside = () => {
      frame = 0;
      const b = bar.current, add = document.getElementById('add-main');
      if (!b || !add || b.hidden) { b?.classList.remove('fb-aside'); return; }
      const a = add.getBoundingClientRect(), top = innerHeight - b.offsetHeight - 32;
      b.classList.toggle('fb-aside', a.width > 0 && a.bottom > top && a.top < innerHeight);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(aside); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    queue();
    return () => { removeEventListener('scroll', queue); removeEventListener('resize', queue); };
  });
  useEffect(() => { document.body.classList.toggle('has-box', !order && count > 0); }, [order, count]);

  /* AI assistants in the browser can read the menu and stage a box (never send it), as on the live site. */
  useEffect(() => {
    if (!document.modelContext?.registerTool) return;
    const lifecycle = new AbortController(), { resolve, total } = window.Kezetuh;
    const tools = [
      { name: 'read_bakery_menu', title: 'Read Kezetuh menu', description: 'Read products, INR prices, sizes and supported options.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true }, execute: () => ({ products }) },
      { name: 'add_treats_to_box', title: 'Add treats to your box', description: 'Stage menu selections in the visible order box. Does not send or confirm an order.',
        inputSchema: { type: 'object', properties: { items: { type: 'array', minItems: 1, maxItems: 30, items: { type: 'object', properties: { id: { type: 'string' }, size: { type: 'integer', minimum: 0 }, option: { type: 'string', description: 'Fruit cake: Regular · Cherry (or another menu fruit), or Eggless · fruit. Assorted: Regular · Nuts × 2, Oreo × 2 (counts total 4/8/16 by size). Other products use their listed option.' }, qty: { type: 'integer', minimum: 1, maximum: 99 } }, required: ['id', 'size', 'option', 'qty'], additionalProperties: false } } }, required: ['items'], additionalProperties: false },
        annotations: { readOnlyHint: false },
        execute: input => {
          if (!input || !Array.isArray(input.items) || !input.items.length || input.items.length > 30) throw Error('Provide 1–30 menu selections.');
          let staged = loadCart();
          for (const raw of input.items) staged = addToCart(staged, { ...raw, option: resolve(raw).option });
          setCart(staged); notify('Your box has been updated.');
          return { items: staged.length, subtotal: total(staged) };
        } }
    ];
    for (const tool of tools) { try { Promise.resolve(document.modelContext.registerTool(tool, { signal: lifecycle.signal })).catch(() => {}); } catch {} }
    return () => lifecycle.abort();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- the menu ---------- */
  const category = s.category, C = window.KezetuhChoices;
  const listing = category === 'offer' ? offerList(site, products) : products.filter(p => p.group === category);
  const heading = category === 'offer' ? { name: window.KezetuhSite.plain(site.offerTitle) || 'Offers', subtitle: window.KezetuhSite.plain(site.offerMessage) } : groups.find(g => g.id === category) || { name: '', subtitle: '' };
  const v = selected ? viewOf(s, selected, products, site) : null;
  const photoDialog = useRef(null), photoLarge = useRef(null);
  const enlarge = () => {
    const el = photoLarge.current;
    el.decoding = 'async';
    el.src = productPhoto(selected, s.size, v.option, s.slabCut, s.fruit);
    photoDialog.current.showModal();
  };
  const addMain = () => {
    try {
      if (busy.current) throw Error('Please wait for your enquiry to finish saving.');
      const Cu = window.KezetuhCustom, custom = v.custom;
      const item = { id: selected.id, size: s.size, qty: s.slabCut && !Cu.chocolate(selected) ? s.slabCount : 1, option: v.option, ...(s.slabCut ? { slab: true } : {}), ...(s.slabCut && Cu.chocolate(selected) ? { slabs: s.slabCount } : {}) };
      if (custom?.error) throw Error(custom.error);
      if (custom) { item.size = custom.size; if (custom.pieces != null) item.customPieces = custom.pieces; else if (!custom.listed) item.custom = custom.amount; }
      setCart(addToCart(cart, item));
      notify('A little joy added to your box.');
    } catch (e) { notify(e.message); }
  };
  const chooseCategory = id => {
    if (id === 'offer') { showOffer(false); return; }
    const p = products.find(p => p.group === id);
    select(p, { category: id });
    navigate('/menu/' + id + location.search, { replace: true });
  };
  const chooseProduct = p => {
    select(p, { category: category === 'offer' ? 'offer' : p.group });
    if (category === 'offer') dispatch({ type: 'category', category: 'offer' });
    navigate(productPath(p) + location.search);
  };
  const pct = p => C.discountFor(p);

  return (
    <>
      <a className="skip" href="#menu">Skip to menu</a>
      <div className="ribbon">A little box. A whole lot of happiness.</div>
      <header>
        <a className="wordmark" href="#home" aria-label="Kezetuh home">Kezetuh<span>Home Bakes</span></a>
        <nav aria-label="Main navigation"><a href="#menu">The sweet menu</a><a href="https://www.instagram.com/kezetuh/" target="_blank" rel="noopener noreferrer" className="insta">@kezetuh ↗</a><a className="bag" href="#order">Your box <span className="bag-count">{count}</span></a></nav>
      </header>
      <main id="home-view" hidden={order}>
        <OfferBanner onOpen={() => { if (!document.documentElement.classList.contains('offer-preview')) showOffer(true); }} />
        <Hero />
        <div className="ticker" aria-hidden="true"><div>BROWNIE BLISS <b>✦</b> CAKE CRAVINGS <b>✦</b> COOKIE COMFORT <b>✦</b> CHOCOLATE LOVE <b>✦</b> BROWNIE BLISS <b>✦</b> CAKE CRAVINGS <b>✦</b> COOKIE COMFORT <b>✦</b> CHOCOLATE LOVE <b>✦</b></div></div>
        <section id="menu" className="menu-section">
          <div className="section-heading"><div><span className="eyebrow">THE GOOD STUFF</span><h2>Follow your <em>cravings.</em></h2></div><p>Choose a treat. Take a closer look.<br />Make a little box of joy.</p></div>
          <div id="categories" className="categories" role="group" aria-label="Choose a menu category">
            {offerRow(site, products) ? (
              <button type="button" data-category="offer" aria-label="Offers" title="Offers" aria-pressed={category === 'offer'} onClick={() => chooseCategory('offer')}>
                <span className="category-emoji offer-emoji" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h8l10 10-7 7L4 11z" /><circle cx="8" cy="8.5" r="1.6" /></svg></span>
                <span className="category-name">Offers</span>
              </button>) : null}
            {groups.map(g => (
              <button type="button" key={g.id} data-category={g.id} aria-label={g.name} title={g.name} aria-pressed={g.id === category} onClick={() => chooseCategory(g.id)}>
                <span className="category-emoji" aria-hidden="true"><img src={img('/assets/category-icons/' + g.id + '.png')} alt="" width="192" height="192" decoding="async" /></span>
                <span className="category-name">{g.name}</span>
              </button>))}
          </div>
          <div className="studio-layout">
            {selected ? <Stage s={s} p={selected} v={v} dispatch={dispatch} onEnlarge={enlarge} /> : <div className="stage-panel" id="stage-panel" hidden></div>}
            {selected ? <Detail s={s} p={selected} v={v} products={products} site={site} dispatch={dispatch} onAdd={addMain} /> : (
              <div className="product-detail"><span className="eyebrow" id="detail-category"></span><h3 id="detail-name">{menuError || 'Our menu is being updated.'}</h3><p id="detail-description">{menuError ? 'Refresh this page when your connection is back.' : 'Please check back soon.'}</p><button className="button primary add-main" id="add-main" disabled>Add to your box <span>+</span></button></div>
            )}
          </div>
          <div className="listing-heading"><h3 id="category-title">{heading.name}</h3><p id="category-subtitle">{heading.subtitle}</p></div>
          <div id="products" className="products">
            {selected ? listing.map((p, i) => (
              <article key={p.id + category} className={'product ' + (selected.id === p.id ? 'selected' : '')} style={{ '--tint': asset(p).tint, animationDelay: i * 35 + 'ms' }}>
                <button className="product-image" type="button" data-product={p.id} aria-label={'Choose ' + p.name} onClick={() => chooseProduct(p)}>
                  <img src={p.id === 'cakes-4' ? productPhoto(p, selected.id === p.id ? s.size : 0, C.format(p, { baking: 'Regular', fruit: s.fruit }), false, s.fruit) : asset(p).photo} alt={p.name + ' menu image'} loading="lazy" decoding="async" width="600" height="480" />
                  <Badge pct={pct(p)} site={site} /><span className="card-tag">TAKE A BITE</span>
                </button>
                <div className="product-info"><h4>{p.name}</h4><div><strong className="card-price">From <Priced amount={C.isCombo(p) ? C.comboFrom(p, products) : p.prices[0]} pct={pct(p)} /></strong>
                  <button type="button" data-product={p.id} onClick={() => chooseProduct(p)}>Choose ↗</button></div></div>
              </article>)) : null}
          </div>
          <p className="menu-footnote">Prices in Indian rupees. Final price, availability and delivery arrangements are confirmed when you enquire.</p>
        </section>
        <section className="order-strip"><span className="strip-heart">♡</span><div><span className="eyebrow">BIG DAYS. LITTLE CRAVINGS.</span><h2>Good things come<br />in <em>bakery boxes.</em></h2></div><a className="button light" href="#order">Put your box together ↗</a></section>
      </main>
      <OrderView hidden={!order} cart={cart} setCart={setCart} site={site} notify={notify} busy={busy} />
      <Footer />
      <div id="toast" role="status" aria-live="polite" className={toast.show ? 'show' : undefined}>{toast.text}</div>
      <a id="floating-box" ref={bar} href="#order" hidden={order || !count} aria-label="View your box">
        <span className="fb-sum"><span className="bag-count">{count}</span><span className="fb-text"><span className="bag-noun">{window.KezetuhSite.plain(count === 1 ? site.barOne : site.barMany)}</span> · <b id="floating-total">{money(window.Kezetuh.total(cart))}</b></span></span>
        <span className="fb-go">View order →</span>
      </a>
      <Credits />
      <dialog id="photo-dialog" ref={photoDialog} className="photo-dialog" onClick={e => e.target === photoDialog.current && photoDialog.current.close()}>
        <button className="dialog-close" aria-label="Close product image" onClick={() => photoDialog.current.close()}>×</button>
        <img id="photo-large" ref={photoLarge} alt={selected ? selected.name + (selected.id === 'cakes-4' ? ' · ' + s.fruit : '') + ' · ' + selected.sizes[s.size] : ''} />
        <div className="photo-dialog-caption"><h2 id="photo-title">{selected ? selected.name + (selected.id === 'cakes-4' ? ' · ' + s.fruit : '') : ''}</h2><p id="photo-portion">{v ? (s.customAmount != null ? v.custom?.label || '' : v.qText) : ''}</p></div>
      </dialog>
    </>
  );
}

/* Parts whose words and pictures come from the owner's settings: drawn once, then painted by the
   live site's own painters (KezetuhSite.paint / paintOffer), so they look exactly as the settings say. */
const OfferBanner = ({ onOpen }) => (
  <section id="offer-banner" className="offer-banner" hidden aria-label="Offer" onClick={e => { e.preventDefault(); onOpen(); }}>
    <div className="offer-card"><div className="offer-media"><img alt="" decoding="async" /></div><div className="offer-body"><div className="offer-words"><p className="offer-eyebrow"></p><h2 className="offer-title"></h2><p className="offer-message"></p><div className="offer-chips"></div><a className="button primary offer-button" href="#offers"></a></div><div className="offer-pics"></div></div></div>
  </section>
);
const Hero = () => (
  <section className="hero" id="home">
    <div className="hero-copy"><span className="eyebrow">FROM THE KEZETUH KITCHEN</span><h1>A little sweet.<br />A lot of <em>love.</em></h1><p>Fudgy middles, buttery crumbs and <br />all the things worth saving room for.</p><a className="button primary" href="#menu">Find your happy bite <span>↗</span></a><div className="handnote">Give in to the craving.</div></div>
    <div className="hero-art"><img className="hero-main" src={img('/assets/kezetuh-dessert-table.webp')} alt="A Kezetuh Home Bakes dessert table with cakes, brownies, blondies, cupcakes, chocolates, dream cake and assorted cookies" fetchPriority="high" decoding="async" width="1254" height="1254" /></div>
  </section>
);
const Footer = () => (
  <footer>
    <div className="footer-main">
      <span className="footer-brand"><a className="footer-stamp-link" href="/admin" aria-label="Kezetuh"><img className="footer-stamp" src={img('/assets/brand/logo-stamp.webp')} alt="Kezetuh logo" width="240" height="240" loading="eager" decoding="async" /></a><a className="wordmark" href="#home">Kezetuh<span>HOME BAKED. HEART MADE.</span></a></span>
      <p>A little sweetness.<br />A whole lot of love.</p>
      <div><a href="https://wa.me/918838627201" target="_blank" rel="noopener noreferrer">WhatsApp · +91 88386 27201 ↗</a><a href="mailto:kezetuh@gmail.com">kezetuh@gmail.com ↗</a><button id="footer-credits" onClick={() => document.getElementById('credits-dialog').showModal()}>About our menu images</button></div>
    </div>
    <div className="footer-bottom"><span>© <span id="year">{new Date().getFullYear()}</span> Kezetuh Home Bakes</span><span>Made for your sweet moments.</span></div>
  </footer>
);
function Credits() {
  const ref = useRef(null);
  return (
    <dialog id="credits-dialog" ref={ref} onClick={e => {
      if (e.target !== ref.current) return;
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }}>
      <button className="dialog-close" aria-label="Close credits" onClick={() => ref.current.close()}>×</button>
      <span className="eyebrow">A CLOSER LOOK AT YOUR TREATS</span>
      <h2>About our menu images</h2>
      <p>Our menu images are illustrative, and every order is baked individually. Piece previews show the selected count. Cake and chocolate sizes are visual comparisons, not measured dimensions. Packaging and each bake’s finish may vary.</p>
      <div id="credits-list"><article>Product images are illustrative food photography created for this menu. The Kezetuh brand artwork was supplied by the bakery.</article></div>
    </dialog>
  );
}
