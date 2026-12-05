import { Router } from 'express';
import { createHash } from 'node:crypto';
import { mutate } from '../store.js';
import { sameOrigin } from '../auth.js';
import { checkout as placeOrder } from '../../../shared/business/workflow.js';

/* A customer's order enquiry, checked and priced by the same business logic as live. */
export const checkout = Router();

/* What the customer sees after ordering (same fields as live). */
export const receipt = o => ({
  reference: o.reference, total: o.revenue, menuSubtotal: Math.max(0, o.revenue - (o.deliveryFee || 0)),
  items: o.items.map(({ name, sizeLabel, qty, price, option, priceEstimated, listPrice, discountPercent }) =>
    ({ name, sizeLabel, qty, price, option: option || '', priceEstimated: !!priceEstimated, ...(discountPercent ? { listPrice, discountPercent } : {}) })),
  deliveryDistrict: o.deliveryDistrict || '', deliveryPending: !!o.deliveryPending, deliveryFee: o.deliveryFee || 0, discount: o.discount || 0
});

checkout.post('/checkout', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Invalid request origin.' });
  const input = req.body;
  if (!input || typeof input.requestId !== 'string' || !/^[-a-zA-Z0-9]{20,100}$/.test(input.requestId)) return res.status(400).json({ error: 'Invalid checkout reference.' });
  // Rate limit by a daily hash of the visitor's address; the address itself is never stored.
  const ip = req.get('CF-Connecting-IP') || req.ip || 'unknown';
  const hash = createHash('sha256').update(ip + new Date().toISOString().slice(0, 10)).digest('hex');

  const { result } = await mutate(state => {
    const existing = state.orders.find(o => o.checkoutId === input.requestId);
    if (existing) return { save: false, result: { status: 200, body: receipt(existing) } };
    state.checkoutRate = (state.checkoutRate || []).filter(r => Date.now() - r.at < 3600000);
    if (state.checkoutRate.filter(r => r.hash === hash).length >= 10 || state.checkoutRate.length >= 200)
      return { save: false, result: { status: 429, body: { error: 'Too many enquiries. Please try again later or contact the bakery directly.' } } };
    placeOrder(state, input);
    state.checkoutRate.push({ hash, at: Date.now() });
    return { result: { status: 201, body: receipt(state.orders.at(-1)) } };
  });
  res.status(result.status).json(result.body);
});
