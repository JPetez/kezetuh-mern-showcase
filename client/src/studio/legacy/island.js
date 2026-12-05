/* The code moved over from the live Studio (the product editor, and Settings / Offers), each fetched and made once on first need.
   Both are handed a stand-in that always calls the Studio's newest context (the Studio refreshes `context` each time it draws). */
export const context = {};
const forward = new Proxy({}, { get: (_, key) => (...args) => context[key](...args) });

/* The product editor also holds the photo framer, which every photo picker in the Studio goes through,
   so it is made whenever either part is first needed. */
let products = null;
export const productEditor = () => (products ||= import('./productEditor.js').then(m => m.createProductEditor(forward)));

let site = null, made = null;
export function siteEditor() {
  return (site ||= Promise.all([productEditor(), import('./siteEditor.js')]).then(([, m]) => (made = m.createSiteEditor(forward))));
}
export const siteEditorLoaded = () => made;
