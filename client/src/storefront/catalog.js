/* The menu and the owner's settings, set up exactly as the live storefront does on start.
   The server puts the menu into the page itself (window.KezetuhCatalog), so the storefront draws at once
   with the real menu; it is fetched only if the page arrived without it. */
export async function loadCatalog() {
  const K = window.Kezetuh;
  let menuError = '';
  try {
    let catalog = window.KezetuhCatalog;
    if (!catalog) {
      const r = await fetch('/api/catalog', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw Error('Menu temporarily unavailable.');
      catalog = await r.json();
    }
    window.KezetuhSiteNow = catalog.site || null;
    if (!Array.isArray(catalog.products)) throw Error('Invalid menu response.');
    K.products.splice(0, K.products.length, ...catalog.products);
    for (const p of catalog.products) window.KezetuhAssets[p.id] = { tint: p.tint, photo: p.photo };
    K.groups = K.groups.filter(g => catalog.products.some(p => p.group === g.id));
  } catch {
    menuError = 'We could not load the current menu. Please refresh to try again.';
    K.products.splice(0);
    K.groups = [];
  }
  const site = window.KezetuhSite.merge(window.KezetuhSiteNow || window.KezetuhSiteSaved);
  window.KezetuhSite.useLists(site);
  for (const g of K.groups) {
    g.name = window.KezetuhSite.plain(site['cat_' + g.id + '_name'] || g.name);
    g.subtitle = window.KezetuhSite.plain(site['cat_' + g.id + '_subtitle'] || g.subtitle);
  }
  for (const p of K.products) {
    const g = K.groups.find(g => g.id === p.group);
    if (g) p.category = g.name;
  }
  return { site, groups: K.groups, products: K.products, menuError };
}

export const asset = p => ({ ...window.KezetuhAssets[p.id], photo: window.KezetuhImageUrl?.(window.KezetuhAssets[p.id].photo) || window.KezetuhAssets[p.id].photo });

/* Festival offers: the products ticked in the Studio, else every product on discount now. */
export const offerList = (site, products) => {
  const items = Array.isArray(site.offerItems) ? site.offerItems : [];
  const C = window.KezetuhChoices;
  return items.length ? products.filter(p => items.includes(p.id)) : products.filter(p => C.discountFor(p) > 0);
};
export const offerRow = (site, products) => window.KezetuhSite.offerShowing(site) && offerList(site, products).length > 1;
