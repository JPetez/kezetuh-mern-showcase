import { Router } from 'express';
import { models, getMeta, plain } from '../models/index.js';

/* The same public view of a product the live site serves, field for field and default for default,
   so the storefront receives exactly the same menu. */
export const publicProduct = ({ id, name, group, category, description, sizes, prices, eggless, flavours, tint, photo, photos,
  pieceImages, slabImages, barImages, sizeImages, varieties, addins, custom, pieceWeight, boxGrams, slab, pieces, mixed, combo,
  comboOff, discount, mix, quantityCorners }) => ({
  quantityCorners, discount: discount || null, ...(mix ? { mix } : {}), id, name, group, category, description, sizes, prices,
  eggless, flavours, tint, photo, photos: photos || {}, pieceImages: pieceImages || {}, slabImages: slabImages || {},
  barImages: barImages || {}, sizeImages: sizeImages || {}, varieties, addins, custom, pieceWeight, boxGrams: boxGrams || null,
  slab: slab !== false, pieces: pieces !== false, mixed: mixed === true, combo: combo === true, comboOff: comboOff || []
});

export const catalog = Router();

export async function catalogData() {
  const products = (await models.products.find({ active: { $ne: false } }).sort({ order: 1 }).lean()).map(plain);
  return { products: products.map(publicProduct), site: globalThis.KezetuhSite.merge(await getMeta('site', {})) };
}

catalog.get('/catalog', async (req, res) => res.set('Cache-Control', 'no-store').json(await catalogData()));
