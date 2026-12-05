/* How the Studio writes money, amounts and dates (identical to the live Studio). */
export const money = n => {
  const v = Math.abs(Number(n || 0)), paise = Math.round(v * 100) % 100 !== 0;
  return (Number(n || 0) < 0 ? '−₹' : '₹') + v.toLocaleString('en-IN', paise ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
};
export const qty = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
export const rate = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 6 }).replace(/(\.\d)$/, m => m + '0');
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
export const dt = v => v
  ? new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', ...(new Date(v).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' })
  : '—';
export const dateOnly = v => v ? new Date(v).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const localTime = v => { const d = new Date(v || Date.now() + 3600000); return new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 16); };
export const utc = v => new Date(v + '+05:30').toISOString();
const bigUnit = { g: 'kg', ml: 'l' };
/* An amount with its unit, in kg or l from 1000 g or 1000 ml. */
export const amt = (value, unit) => {
  const n = Number(value) || 0, big = bigUnit[unit];
  return big && Math.abs(n) >= 1000 ? qty(n / 1000) + ' ' + big : qty(n) + ' ' + (unit || '');
};
export const perBig = (each, unit) => (bigUnit[unit] ? ' (' + money(each * 1000) + ' per ' + bigUnit[unit] + ')' : '');
export const pct = v => Math.round((Number(v) || 0) * 10) / 10 + '%';

/* Record names written for people (order.save → Order saved). */
const plainNames = {
  'order.save': 'Order saved', 'order.status': 'Order status changed', 'order.payment.add': 'Payment recorded', 'order.alarm': 'Alarm updated', 'order.remove': 'Order removed',
  'stall.create': 'Stall created', 'stall.produce': 'Stall batch baked', 'stall.sales': 'Stall sales', 'stall.close': 'Stall closed', 'stall.void': 'Stall voided', 'stall.delete': 'Stall removed',
  'site.save': 'Settings saved', 'product.delete': 'Product removed', 'money.delete': 'Money entry removed', 'stall.return': 'Stall return', 'purchase.add': 'Purchase recorded',
  'purchase.reverse': 'Purchase reversed', 'ingredient.save': 'Ingredient saved', 'ingredient.remove': 'Ingredient removed', 'recipe.save': 'Recipe saved', 'recipe.remove': 'Recipe removed',
  'product.save': 'Product saved', 'offers.save': 'Offers saved', 'reminder.save': 'Reminder saved', 'reminder.done': 'Reminder done', 'reminder.remove': 'Reminder removed',
  'finance.open': 'Funds opened', 'finance.add': 'Money entry', 'expense.add': 'Expense recorded', 'expense.delete': 'Expense deleted', 'run.start': 'Production started',
  'run.review': 'Recipe reviewed', 'run.confirm': 'Production confirmed', 'run.complete': 'Production completed', 'run.cancel': 'Production cancelled', 'plan.save': 'Batch planned',
  'plan.cancel': 'Plan cancelled', 'production.adjust': 'Usage corrected', 'stock.adjust': 'Stock counted', 'migration.ack': 'Update acknowledged',
  RunOrder: 'Order production', RunStall: 'Stall production', in_progress: 'Baking'
};
export const plain = t => String(t ?? '').replace(
  /\b(?:order|stall|purchase|ingredient|recipe|product|reminder|finance|expense|run|plan|production|stock|migration|batch|lot|version|workflow|expiry)\.[a-zA-Z.]+\b|\bRun(?:Order|Stall)\b|\bin_progress\b/g,
  m => plainNames[m] || m.replace(/[._]/g, ' ')
);
