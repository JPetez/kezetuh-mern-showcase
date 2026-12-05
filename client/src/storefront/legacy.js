/* The live site's own scripts, in the order its page loads them. They attach KezetuhImageUrl,
   KezetuhSite, KezetuhChoices, KezetuhCustom, Kezetuh, KezetuhAssets and KezetuhQuantity to window;
   the React storefront uses them unchanged so every price, picture and setting matches the live site. */
import '../../../site-live/image-cache.js';
import '../../../shared/legacy/site-settings.js';
import '../../../shared/legacy/custom-options.js';
import '../../../shared/legacy/custom-size.js';
import '../../../shared/legacy/menu.js';
import '../../../site-live/assets-data.js';
import '../../../shared/legacy/quantity.js';

/* The page enhancers (custom dropdowns, one-line text fitting) scan the document as it loads, so
   they are started once the page has been drawn. */
export const startEnhancers = () => Promise.all([
  import('../../../site-live/pickers.js'),
  import('../../../site-live/fit-lines.js')
]);
