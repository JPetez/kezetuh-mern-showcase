/* Copies the live Studio's stylesheets out of site-live/manage.html, word for word and in the same order
   (its own styles, then /quantity.css, then the styles after it), so the React Studio looks exactly like it.
   Runs before every build; re-run after site-live is refreshed. */
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('../../site-live/manage.html', import.meta.url), 'utf8');
const at = html.indexOf('<link rel="stylesheet" href="/quantity.css">');
const styles = part => [...part.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const head = '/* Generated from site-live/manage.html by scripts/studio-css.mjs. Do not edit; change the live Studio instead. */\n';
writeFileSync(new URL('../src/studio/studio-before.css', import.meta.url), head + styles(html.slice(0, at)));
writeFileSync(new URL('../src/studio/studio-after.css', import.meta.url), head + styles(html.slice(at)));
console.log('studio styles copied');
