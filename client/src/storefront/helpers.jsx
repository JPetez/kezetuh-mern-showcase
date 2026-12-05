/* Small pieces shared across the storefront, written once instead of as repeated HTML strings. */
export const money = n => '₹' + n.toLocaleString('en-IN');
export const img = path => window.KezetuhImageUrl?.(path) || path;
export const slug = s => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* A product's own address: /menu/brownies/mixed-brownies. */
export const productPath = p => '/menu/' + p.group + '/' + slug(p.name);

/* A price, with the old one struck through before it when a discount applies. */
export function Priced({ amount, pct, prefix = '', times = 1 }) {
  const C = window.KezetuhChoices;
  if (!pct) return <span className="now">{prefix}{money(amount * times)}</span>;
  return <><s className="was">{money(amount * times)}</s><span className="now">{prefix}{money(C.discounted(amount, pct) * times)}</span></>;
}

export function Badge({ pct, site }) {
  return pct ? <span className="offer-badge">{pct}% {window.KezetuhSite.plain(site.badgeWord || 'Off')}</span> : null;
}

/* The size buttons' wording, as on the live site. */
export const sizeText = s => s.replace(/^Pack of (\d+)$/, '$1 pieces').replace('Dozen', '12 pieces')
  .replace('Mini · ', '').replace('Medium · ', '').replace('Large · ', '');

/* What a size holds: pieces, boxes and the line under the picture (live site's pack()). */
export function pack(p, s, slab) {
  const q = window.KezetuhQuantity.spec(p, s), label = p.sizes[s];
  if (p.group === 'brownies' && q.type === 'pieces') {
    const boxName = q.split ? 'box' : q.perBox === 4 ? 'small box' : q.perBox === 16 ? 'large box' : 'rectangular box',
      boxes = n => (n > 1 ? n + ' ' + boxName.replace(/box$/, 'boxes') : 'one ' + boxName);
    if (slab) return { pieces: 0, boxes: 1, text: '1 whole slab · 1 ' + boxName, note: label + ' · one uncut slab in one ' + boxName + '.' };
    return { pieces: q.count, boxes: q.boxes, text: q.count + ' pieces · ' + (q.boxes > 1 ? boxes(q.boxes) : '1 ' + boxName), note: label + ' · ' + q.count + ' pieces in ' + boxes(q.boxes) + '.' };
  }
  if (p.group === 'dream') return { text: label + ' · 1 cake tin', note: 'One dreamy cake. A larger tin with every size up.' };
  if (q.type === 'pieces') return { pieces: q.count, boxes: q.boxes, text: q.count + ' ' + (q.count === 1 ? 'piece' : 'pieces'), note: q.count === 1 ? 'Your own little moment of joy.' : 'Your ' + q.count + '-piece selection.' };
  return { text: label, note: p.group === 'cakes' ? 'A celebration, sized just for you.' : 'A little chocolate goes a long way.' };
}

/* − n + : the stepper used for Mixed and Assorted pieces, slabs and cart quantities. */
export function Stepper({ className = 'mix-stepper', value, onStep, label, minusLabel, plusLabel, canMinus, canPlus, data = {}, as: Out = 'output', ...rest }) {
  return (
    <div className={className} {...rest}>
      <button type="button" {...data} data-step="-1" aria-label={minusLabel} disabled={!canMinus} onClick={() => onStep(-1)}>−</button>
      <Out aria-label={label}>{value}</Out>
      <button type="button" {...data} data-step="1" aria-label={plusLabel} disabled={!canPlus} onClick={() => onStep(1)}>+</button>
    </div>
  );
}
