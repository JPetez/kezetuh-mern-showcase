import { existsSync, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Upload } from './models/index.js';

/* Uploaded photos, served at /media/<id>.
   Workers use their explicitly bound R2 bucket. Node hosts write to UPLOAD_DIR and can optionally read an
   explicitly configured MEDIA_DIR. Never fall back to another environment's media folder. */
const bucket = () => globalThis.KZ_MEDIA;
const onDisk = () => { try { return fileURLToPath(new URL('../uploads', import.meta.url)); } catch { return null; } };
export const uploadDir = process.env.UPLOAD_DIR || onDisk();
const mediaDirs = () => [uploadDir, process.env.MEDIA_DIR].filter(Boolean);
const validId = id => /^[\w-]+\.(png|jpg|webp|glb)$/.test(id);
const longCache = { 'Cache-Control': 'public,max-age=31536000,immutable', 'X-Content-Type-Options': 'nosniff' };

export async function serveMedia(req, res) {
  const id = req.params.id;
  if (!validId(id)) return res.status(404).send('Not found');
  if (bucket()) {
    const obj = await bucket().get(id);
    if (!obj) return res.status(404).send('Not found');
    res.set({ ...longCache, 'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream' });
    return res.send(Buffer.from(await obj.arrayBuffer()));
  }
  const dir = mediaDirs().find(d => existsSync(join(d, id)));
  if (!dir) return res.status(404).send('Not found');
  res.set(longCache);
  res.sendFile(id, { root: dir });
}

/* The same checks as live: PNG, JPEG or WebP by their first bytes (never by the file name), at most 20 MB. */
export function imageType(bytes) {
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78) return { type: 'image/png', ext: 'png' };
  if (bytes[0] === 255 && bytes[1] === 216) return { type: 'image/jpeg', ext: 'jpg' };
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

export async function storeUpload(bytes, name) {
  const kind = imageType(bytes);
  if (!kind) throw Object.assign(new Error('Use a PNG, JPEG or WebP image.'), { status: 400, expose: true });
  const id = randomUUID() + '.' + kind.ext;
  if (bucket()) await bucket().put(id, bytes, { httpMetadata: { contentType: kind.type } });
  else {
    mkdirSync(uploadDir, { recursive: true });
    await writeFile(join(uploadDir, id), bytes);
  }
  await Upload.create({ id, type: kind.type, name: String(name || '').slice(0, 200), createdAt: new Date() });
  return { url: '/media/' + id, type: kind.type };
}
