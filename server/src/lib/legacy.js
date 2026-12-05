/* The pricing, sizes, box and settings rules are plain browser scripts that attach themselves to
   globalThis (KezetuhSite, KezetuhCustom, KezetuhChoices, Kezetuh). They are shared word for word
   with the storefront, so the server prices an order exactly as the customer saw it.
   The business logic (shared/business) imports the ones it needs itself; menu.js is added here. */
import '../../../shared/legacy/site-settings.js';
import '../../../shared/legacy/custom-size.js';
import '../../../shared/legacy/custom-options.js';
import '../../../shared/legacy/menu.js';

export function loadLegacy() {
  return globalThis;
}
