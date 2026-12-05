import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/* The few site files the server reads itself (pages it fills in before sending, and version stamps).
   On a Node host they come from disk; on Cloudflare Workers there is no disk, so the Worker entry bundles
   them and sets globalThis.KZ_FILES ({ 'live/index.html': '…', 'web/admin.html': '…' }) before the app loads. */
const bundled = () => globalThis.KZ_FILES;
const onDisk = rel => { try { return fileURLToPath(new URL(rel, import.meta.url)); } catch { return null; } };
export const liveDir = onDisk('../../site-live');
export const webDir = onDisk('../../client/dist');
const dirs = { live: liveDir, web: webDir };

/* A file as text: where is 'live' (site-live, the copy of the live build) or 'web' (the React build). */
export function readText(where, name) {
  const files = bundled();
  if (files) {
    const text = files[where + '/' + name];
    if (text === undefined) throw Error('Not bundled: ' + where + '/' + name);
    return text;
  }
  return readFileSync(dirs[where] + '/' + name, 'utf8');
}
export function hasFile(where, name) {
  const files = bundled();
  if (files) return files[where + '/' + name] !== undefined;
  return !!dirs[where] && existsSync(dirs[where] + '/' + name);
}
