import { useState } from 'react';
import { money } from './format.js';

/* Lookups and small pieces several Studio sections share (same rules as the live Studio). */
export const pby = (state, id) => state.products.find(p => p.id === id);
export const iby = (state, id) => state.ingredients.find(i => i.id === id);
export const recipeBy = (state, id) => state.recipes.find(r => r.id === id);
export const runBy = (state, id) => state.productionRuns.find(r => r.id === id);
export const versionLabel = r => r.version + (r.imported ? ' (imported)' : '') + (r.inactive ? ' · inactive' : '');
export const recipeKey = (p, s, option = '') => {
  option = String(option).trim();
  return p + ':' + Number(s) + (option && option !== 'Regular' ? ':' + encodeURIComponent(option) : '');
};
/* "Classic Fudge · 500 g · Regular" for a run, recipe or plan. */
export const runLabel = (state, r) => {
  const line = r.orderId ? state.orders.find(o => o.id === r.orderId)?.items[r.lineIndex] : r;
  return (pby(state, r.productId)?.name || 'Product') + ' · ' + (line?.customAmount != null && line.sizeLabel ? line.sizeLabel : pby(state, r.productId)?.sizes[r.size] || '') + ' · ' + (r.option || 'Regular');
};
export const stallStats = v => ({
  revenue: v.items.reduce((n, l) => n + l.sold * l.price, 0),
  cost: v.items.reduce((n, l) => n + l.sold * l.unitCost, 0),
  expense: v.fee + v.transport + v.other + v.items.reduce((n, l) => n + l.waste * l.unitCost, 0),
  remaining: v.items.reduce((n, l) => n + l.qty - l.sold - l.waste, 0)
});

/* A tiny line chart of values over time. */
export function Spark({ values, label }) {
  if (!values.length) return <span className="muted">No history</span>;
  const max = Math.max(...values, 1), min = Math.min(...values, 0), y = v => 32 - ((v - min) / (max - min || 1)) * 28;
  const points = values.map((v, i) => `${values.length === 1 ? 60 : (i / (values.length - 1)) * 120},${y(v)}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 120 36" role="img" aria-label={label}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
      {values.length === 1 ? <circle cx="60" cy={y(values[0])} r="3" fill="currentColor" /> : null}
    </svg>
  );
}

/* Which fund pays for new spending, and whether retained profit is needed (shown live as the amount is typed). */
export function useFunding(state, summary, account = 'restock') {
  const [amount, setAmount] = useState(0);
  const w = summary.wallets, short = Math.max(0, Number(amount || 0) - Math.max(0, w[account]));
  const fields = state.finance.enabled ? (
    <>
      <div className="full warning" id="funding-preview">
        {short ? `This needs ${money(short)} from retained profit. ${money(w.profit)} is available. Your approval is required.`
          : `Covered by the ${account === 'restock' ? 'restocking' : 'operating'} fund (${money(w[account])} available).`}
      </div>
      <label className="check full"><input type="checkbox" name="useProfit" /> I approve using retained profit for the amount beyond this fund.</label>
    </>
  ) : <p className="hint full">Set opening balances in Money & shopping to track the funding source of new spending.</p>;
  return { fields, onAmount: e => setAmount(e.target.value) };
}

export function download(text, name, type) {
  const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
export const fdObject = f => Object.fromEntries(f.entries());

/* The saved default recipe for a product, size and option (the one production uses). */
export const savedRecipe = (state, p, s, option = '') => state.recipes.find(r => (r.familyId || r.id) === recipeKey(p, s, option) && (!r.version || r.version === 'default') && !r.inactive);
/* The first line that has no recipe yet, or none. */
export const missingRecipe = (state, items) => items.find(l => !savedRecipe(state, l.productId, l.size, l.option)) || null;
