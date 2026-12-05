import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Icon, Money, PageActions, Panel } from '../ui.jsx';
import { pby } from '../records.jsx';
import { productEditor } from '../legacy/island.js';

/* Products: the website menu as cards, with the product editor (moved over unchanged from the live Studio). */

/* A product is removable only while nothing refers to it (orders, recipes, stalls, lots, plans, production). */
const unused = (state, id) => {
  const used = l => l.productId === id;
  return !state.orders.some(o => o.items.some(used)) && !state.recipes.some(used) && !state.stalls.some(v => v.items.some(used))
    && !(state.lots || []).some(used) && !(state.plans || []).some(used) && !(state.productionRuns || []).some(used);
};

/* The cheapest box of a Mixed product at one size: its cheapest piece, filled. */
function comboStart(state, p, i) {
  const C = window.KezetuhChoices, kinds = C.comboKinds(p, state.products);
  return kinds.length ? Math.round(Math.min(...kinds.map(k => C.comboPiece(k, p, i))) * C.comboCount(p, i)) : 0;
}

export default function Products() {
  const { state, register, confirmAction } = useStudio();
  const [filter, setFilter] = useState('');
  useEffect(() => { register({
    'product.new': async () => (await productEditor()).productForm(),
    'product.edit': async id => (await productEditor()).productForm(pby(state, id)),
    'product.remove': id => confirmAction('Remove product',
      'This removes a product that was added by mistake, and takes it off the storefront. A product with orders, recipes or stall records cannot be removed; untick Published On Website to hide it instead.',
      'product.delete', { id }, true)
  }); });
  // Typing in the search keeps the cursor where it was, as the live Studio does after redrawing.
  const search = useRef(null), caret = useRef(null);
  useLayoutEffect(() => { if (caret.current !== null && search.current) { search.current.focus(); search.current.setSelectionRange(caret.current, caret.current); caret.current = null; } });
  const list = state.products.filter(p => (p.name + ' ' + p.category).toLowerCase().includes(filter.toLowerCase()));
  const C = window.KezetuhChoices;
  return (
    <>
      <PageActions><Button action="product.new" cls="primary">New product</Button></PageActions>
      <div className="filterbar">
        <input id="product-search" ref={search} placeholder="Search products" aria-label="Search products" value={filter}
          onChange={e => { caret.current = e.target.selectionStart; setFilter(e.target.value); }} />
        <a href="/" className="secondary" target="_blank" rel="noopener">View storefront <Icon name="external" /></a>
      </div>
      {!list.length ? (
        <Panel title="Products">
          <Empty title={state.products.length ? 'No matching products' : 'No products yet'}
            text={state.products.length ? 'Try a different product name or category.' : 'Create a product to add it to your menu.'}
            action="product.new" label="New product" icon="products" />
        </Panel>
      ) : (
        <div className="catalog">{list.map(p => (
          <article className="product-card" key={p.id}>
            <img className="product-image" src={window.KezetuhImageUrl?.(p.photo) || p.photo} alt={p.name} loading="lazy" decoding="async" width="900" height="900" />
            <div className="body">
              <span className="eyebrow">{p.category}</span><h3>{p.name}</h3>
              <div className="price-list">{p.prices.map((price, index) => (
                <p className="price-line" key={index}><span className="muted">{p.sizes[index]}</span>
                  {C?.isCombo?.(p) ? <span className="from-price"><small>From</small> <Money value={comboStart(state, p, index)} /></span> : <Money value={price} />}</p>
              ))}</div>
              <span className="pill" data-tone={p.active ? 'positive' : 'neutral'}>{p.active ? 'Published' : 'Hidden'}</span>
              {C?.discountFor(p) ? <span className="pill" data-tone="pending">{C.discountFor(p)}% Off</span> : null}
              <div className="actions"><Button action="product.edit" id={p.id} cls="small">Edit product</Button>
                {unused(state, p.id) ? <Button action="product.remove" id={p.id} cls="text-button" style={{ marginLeft: 'auto' }}>Remove</Button> : null}</div>
            </div>
          </article>
        ))}</div>
      )}
    </>
  );
}
