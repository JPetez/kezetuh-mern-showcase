import { createHash } from 'node:crypto';
import { load } from './store.js';
import { catalogData } from './routes/catalog.js';
import { readText } from './files.js';
export { liveDir } from './files.js';

/* The pages the live site serves, from site-live/ (an exact copy of its build). */
const read = f => readText('live', f);

/* Cache-busting versions of the built-in pictures (from image-cache.js, as the live Worker reads them).
   Its first line is window.KezetuhImageVersions={…}; (plain JSON after the =). */
export const imageVersions = (() => {
  try { const line = read('image-cache.js').split('\n')[0]; return JSON.parse(line.slice(line.indexOf('=') + 1).replace(/;\s*$/, '')); } catch { return {}; }
})();

let version;
/* Lets an open Studio notice that a newer one has been published. */
export const studioVersion = () => version ??= createHash('sha256')
  .update(read('manage.html')).update(read('pickers.js')).update(read('custom-size.js')).update(read('custom-options.js'))
  .digest('hex').slice(0, 12);

const attr = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/* The storefront page carries the owner's settings inside it, so wording and photos are right from the
   first moment (no flash of the defaults) — the same rewrite the live Worker does. */
export async function storefrontHtml(origin) {
  const { state } = await load();
  const site = globalThis.KezetuhSite.merge(state.site), saved = state.site || {};
  let html = read('index.html');
  const offerPicture = site.offerImage || (site.offerFestival && site.offerFestival !== 'none' ? '/assets/festivals/' + site.offerFestival + '.webp' : '');
  const preload = offerPicture ? '<link rel="preload" as="image" href="' + attr(offerPicture + (imageVersions[offerPicture] ? '?v=' + imageVersions[offerPicture] : '')) + '">' : '';
  html = html.replace('<head>', '<head>' + preload + '<script>window.KezetuhSiteSaved=' + JSON.stringify(saved).replace(/</g, '\\u003c') + '</script>');
  if (saved.heroImage) html = html.replace(/(<img class="hero-main" src=")[^"]*"/, '$1' + attr(site.heroImage) + '"');
  if (saved.shareImage) html = html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*"/g, '$1' + attr(origin + site.shareImage) + '"');
  if (saved.logo) html = html.replace(/(<img class="footer-stamp" src=")[^"]*"/, '$1' + attr(site.logo) + '"');
  return html;
}

/* The React storefront's page, with the menu and settings put inside it (window.KezetuhCatalog) and the
   offer picture preloaded, so the first paint is already the real, finished page. */
export async function reactHtml() {
  const catalog = await catalogData();
  const site = catalog.site;
  let html = readText('web', 'index.html');
  const offerPicture = site.offerImage || (site.offerFestival && site.offerFestival !== 'none' ? '/assets/festivals/' + site.offerFestival + '.webp' : '');
  const preload = offerPicture ? '<link rel="preload" as="image" href="' + attr(offerPicture + (imageVersions[offerPicture] ? '?v=' + imageVersions[offerPicture] : '')) + '">' : '';
  return html.replace('<head>', '<head>' + preload + '<script>window.KezetuhCatalog=' + JSON.stringify(catalog).replace(/</g, '\\u003c') + '</script>');
}
