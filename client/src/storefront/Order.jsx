import { useEffect, useMemo, useRef, useState } from 'react';
import { money, pack } from './helpers.jsx';
import { productPhoto } from './ProductPanel.jsx';

/* The box (cart), kept in the browser exactly as the live site keeps it (localStorage "kezetuh-box"),
   so a box started on the old site is still there on the new one. */
export function loadCart() {
  const { resolve } = window.Kezetuh;
  try {
    const cart = JSON.parse(localStorage.getItem('kezetuh-box') || '[]');
    if (!Array.isArray(cart)) return [];
    return cart.filter(x => { try { resolve(x); return true; } catch { return false; } });
  } catch { return []; }
}
export function storeCart(cart) {
  try { localStorage.setItem('kezetuh-box', JSON.stringify(cart)); } catch {}
}
/* Adds a choice, merging it with the same choice already in the box (live site's add()). */
export function addToCart(cart, item) {
  const { resolve } = window.Kezetuh;
  item = { ...item, option: resolve(item).option };
  resolve(item);
  const next = cart.map(x => ({ ...x }));
  const found = next.find(x => x.id === item.id && x.size === item.size && x.option === item.option && !!x.slab === !!item.slab &&
    (x.slabs ?? 1) === (item.slabs ?? 1) && (x.custom ?? null) === (item.custom ?? null) && (x.customPieces ?? null) === (item.customPieces ?? null));
  if (found) {
    if (found.qty + item.qty > 99) throw Error('Maximum 99 per selection.');
    found.qty += item.qty;
  } else next.push({ ...item });
  return next;
}

function deliveryChoice(site, key) {
  const row = site.deliveryRates?.[key];
  if (!key) return { key, row: null, fee: null, pending: false, label: 'Choose district' };
  if (!row?.available) return { key, row, fee: null, pending: false, label: 'Delivery unavailable' };
  if (!row.chargeEnabled) return { key, row, fee: 0, pending: false, label: 'Free' };
  if (row.fee == null) return { key, row, fee: null, pending: true, label: 'Fee to be confirmed' };
  return { key, row, fee: Number(row.fee), pending: false, label: money(Number(row.fee)) };
}

/* The WhatsApp / email message, worded exactly as the live site words it. */
function enquiryText(result, { name, date, notes, phone }) {
  const S = window.KezetuhSite;
  return 'Hello Kezetuh! I would like to request an order.\n\n' +
    result.items.map(l => '• ' + l.name + ' (' + l.sizeLabel + (l.option ? ', ' + l.option : '') + ') × ' + l.qty + ' = ' + money(l.price * l.qty) +
      (l.discountPercent ? ' (' + l.discountPercent + '% off, was ' + money(l.listPrice * l.qty) + ')' : '')).join('\n') +
    '\nDelivery district: ' + S.districts.find(n => S.districtKey(n) === result.deliveryDistrict) +
    (result.deliveryPending ? '\nDelivery fee: To be confirmed' : result.deliveryFee ? '\nDelivery fee: ' + money(result.deliveryFee) : '\nDelivery fee: Free') +
    (result.discount ? '\nDiscount: ' + money(result.discount) : '') +
    (result.items.some(l => l.priceEstimated) ? '\nCustom amounts are priced as estimates until you confirm.' : '') +
    '\n\nMenu subtotal: ' + money(result.menuSubtotal) +
    (result.deliveryPending ? '\nTotal: To be confirmed after delivery fee' : '\nTotal: ' + money(result.total)) +
    '\nName: ' + name + '\nRequested date: ' + (date || 'To be discussed') + '\nNotes: ' + (notes || 'None') +
    '\nOrder reference: ' + result.reference + '\nContact: ' + phone +
    '\nPlease confirm availability, final price and collection/delivery arrangements.';
}

export function OrderView({ hidden, cart, setCart, site, notify, busy }) {
  const { resolve, total } = window.Kezetuh, S = window.KezetuhSite;
  const [district, setDistrict] = useState('');
  const [status, setStatus] = useState({ text: '' });
  const form = useRef(null);
  const delivery = deliveryChoice(site, district);
  const least = Number(site.minOrder) || 0, sum = total(cart), short = cart.length && !site.closed ? Math.max(0, least - sum) : 0;
  const shortText = short > 0 ? 'Add ' + money(short) + ' more to order. The minimum order is ' + money(least) + '.' : '';
  // Shown in the status line: the shop being closed, a minimum not reached, or what checkout says.
  const statusText = site.closed ? S.plain(site.closedMessage) : status.saved ? null : status.text || shortText;
  const submitOff = busy.current || !cart.length || site.closed || short > 0 || !delivery.key || !delivery.row?.available;
  const districts = useMemo(() => S.districts.map(n => { const k = S.districtKey(n), r = site.deliveryRates?.[k] || { available: true }; return { n, k, ok: r.available }; }), [site]);

  const change = (i, delta) => { if (busy.current) return; setCart(cart.map((x, j) => j === i ? { ...x, qty: Math.min(99, Math.max(1, x.qty + delta)) } : x)); };
  const remove = i => { if (busy.current) return; setCart(cart.filter((_, j) => j !== i)); notify('Treat removed from your box.'); };

  async function submit(e) {
    e.preventDefault();
    if (busy.current || site.closed) return;
    const f = form.current, name = f['customer-name'].value.trim(), phone = f['customer-phone'].value.trim(), date = f['order-date'].value, notes = f['order-notes'].value.trim();
    if (!name || !cart.length) return;
    if (!delivery.key || !delivery.row?.available) { setStatus({ text: 'Choose a district where delivery is available.' }); return; }
    const email = e.nativeEvent.submitter?.value === 'email';
    const details = { customer: name, phone, date, notes, deliveryDistrict: delivery.key, items: cart.map(x => ({ ...x })), channel: email ? 'email' : 'whatsapp' };
    const fingerprint = JSON.stringify({ ...details, channel: '' });
    // The same enquiry keeps the same reference across retries, so it is never saved twice.
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem('kezetuh-checkout') || 'null'); } catch {}
    if (!saved || saved.fingerprint !== fingerprint) saved = { fingerprint, requestId: crypto.randomUUID() };
    try { sessionStorage.setItem('kezetuh-checkout', JSON.stringify(saved)); } catch {}
    busy.current = true;
    setStatus({ text: 'Saving your enquiry…' });
    let popup = null;
    try { popup = email ? null : window.open('about:blank', '_blank'); if (popup) popup.opener = null; } catch {}
    try {
      const response = await fetch('/api/checkout', { signal: AbortSignal.timeout(20000), method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...details, requestId: saved.requestId }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Unable to save. Please try again.');
      const text = enquiryText(result, { name, date, notes, phone });
      const url = email ? 'mailto:' + site.email + '?subject=' + encodeURIComponent('Kezetuh enquiry ' + result.reference) + '&body=' + encodeURIComponent(text)
        : 'https://wa.me/' + site.whatsapp + '?text=' + encodeURIComponent(text);
      setStatus({ saved: { reference: result.reference, url, email } });
      if (email) location.href = url;
      else if (popup) { try { popup.location.replace(url); } catch { popup.close(); } }
    } catch (err) {
      popup?.close();
      setStatus({ text: ['TimeoutError', 'AbortError', 'TypeError', 'SyntaxError'].includes(err.name)
        ? 'Connection interrupted. Try again; the same enquiry reference will prevent a duplicate.'
        : err.message || 'Connection lost. Try again to save the same enquiry.' });
    } finally {
      busy.current = false;
    }
  }
  const startNew = () => {
    if (busy.current) return;
    try { sessionStorage.removeItem('kezetuh-checkout'); } catch {}
    setCart([]); form.current.reset(); setDistrict(''); setStatus({ text: '' });
    location.hash = 'menu';
  };
  useEffect(() => { const el = form.current?.['order-date']; if (el) el.min = S.earliestDate(site); }, [site]);

  const summary = delivery.key
    ? delivery.pending ? 'Delivery fee for this district will be confirmed with you.'
      : delivery.fee === 0 ? 'Free delivery in ' + S.districts.find(n => S.districtKey(n) === delivery.key) : 'Delivery across Tamil Nadu · ' + delivery.label + ' delivery fee'
    : 'Deliverable across Tamil Nadu · Free delivery in Madurai';

  return (
    <main id="order-view" hidden={hidden}>
      <section className="order-page">
        <a href="#menu" className="back-link">← Back to the sweet menu</a>
        <div className="section-heading"><div><span className="eyebrow">YOUR LITTLE COLLECTION OF JOY</span><h1>Your box of <em>happiness.</em></h1></div></div>
        <div className="order-layout">
          <div className="order-panel">
            <div className="panel-heading"><h2>Your treats</h2><a href="#menu">Add more +</a></div>
            <div id="cart-items">
              {!cart.length
                ? <div className="empty"><span aria-hidden="true">♡</span><h3>A little room for joy.</h3><p>Your box is waiting for something sweet.</p><a className="button primary" href="#menu">Explore the menu ↗</a></div>
                : cart.map((item, i) => {
                  const r = resolve(item);
                  return (
                    <article className="cart-item" key={i}>
                      <img decoding="async" src={productPhoto(r.p, r.size, r.option, !!r.slab, '')} alt={r.p.name + ' menu image'} />
                      <div>
                        <div className="cart-line"><h3>{r.p.name}</h3><strong>{r.discount ? <s className="was">{money(r.listPrice * r.qty)}</s> : null}{money(r.price * r.qty)}</strong></div>
                        <p className="cart-meta">{r.label.replace(/(\d) (g|kg|pieces?)\b/g, '$1 $2')}{r.option ? ' · ' + r.option : ''}<br />{r.estimate ? 'Estimated price, to be confirmed' : pack(r.p, r.size, r.slab).text}</p>
                        <div className="cart-bottom">
                          <div className="quantity">
                            <button type="button" data-change={i} data-delta="-1" aria-label={'Decrease ' + r.p.name + ' quantity'} disabled={r.qty === 1} onClick={() => change(i, -1)}>−</button>
                            <span>{r.qty}</span>
                            <button type="button" data-change={i} data-delta="1" aria-label={'Increase ' + r.p.name + ' quantity'} disabled={r.qty === 99} onClick={() => change(i, 1)}>+</button>
                          </div>
                          <button className="remove" type="button" data-remove={i} aria-label={'Remove ' + r.p.name} onClick={() => remove(i)}>Remove</button>
                        </div>
                      </div>
                    </article>
                  );
                })}
            </div>
            <div id="cart-total">
              {cart.length ? <><div className="total-row"><span>Menu subtotal</span><strong>{money(sum)}</strong></div>
                {short > 0 ? <p className="min-note">Add {money(short)} more to reach the {money(least)} minimum.</p> : null}</> : null}
            </div>
          </div>
          <form id="order-form" ref={form} className="details-panel" onSubmit={submit}>
            <span className="eyebrow">THE FINISHING TOUCHES</span><h2>Make it yours.</h2>
            <label htmlFor="customer-name">Your name</label><input id="customer-name" name="customer-name" autoComplete="name" required maxLength="100" placeholder="What should we call you?" />
            <label htmlFor="customer-phone">Phone / WhatsApp number</label><input id="customer-phone" name="customer-phone" type="tel" autoComplete="tel" required minLength="7" maxLength="25" placeholder="Your contact number" />
            <label htmlFor="delivery-district">Delivery district</label>
            <select id="delivery-district" required value={district} onChange={e => setDistrict(e.target.value)}>
              <option value="">Choose a Tamil Nadu district</option>
              {districts.map(d => <option key={d.k} value={d.k} disabled={!d.ok}>{d.n}{d.ok ? '' : ' · Unavailable'}</option>)}
            </select>
            <p id="delivery-summary" className="delivery-summary" aria-live="polite">{summary}</p>
            <label htmlFor="order-date">Preferred date <span>(optional)</span></label><input id="order-date" name="order-date" type="date" />
            <label htmlFor="order-notes">A little note <span>(optional)</span></label><textarea id="order-notes" name="order-notes" rows="4" maxLength="1500" placeholder="Cake message, gift preferences, allergies or delivery questions…"></textarea>
            <div className="checkout-subtotal"><span>Menu subtotal</span><strong id="form-total">{money(sum)}</strong></div>
            <div className="checkout-subtotal delivery-total"><span>Delivery fee</span><strong id="form-delivery">{delivery.label}</strong></div>
            <button className="button whatsapp" type="submit" name="channel" value="whatsapp" disabled={submitOff}>Order on WhatsApp <span>↗</span></button>
            <button className="button email" type="submit" name="channel" value="email" disabled={submitOff}>Order by email <span>↗</span></button>
            <p className="checkout-note">Proceeding saves your enquiry and contact details with Kezetuh, then opens your chosen app. Review and send the message. We’ll confirm availability and the final total.</p>
            <p id="checkout-status" role="status">
              {status.saved && !site.closed
                ? <>Enquiry <strong>{status.saved.reference}</strong> saved. Review and send your message. <a target="_blank" rel="noopener noreferrer" href={status.saved.url}>Open {status.saved.email ? 'email' : 'WhatsApp'} ↗</a> <button type="button" id="new-enquiry" onClick={startNew}>Start a new enquiry</button></>
                : statusText}
            </p>
            <a className="contact-email" href="mailto:kezetuh@gmail.com">kezetuh@gmail.com</a>
          </form>
        </div>
      </section>
    </main>
  );
}
