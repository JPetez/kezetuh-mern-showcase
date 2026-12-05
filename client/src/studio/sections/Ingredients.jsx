import { useEffect, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, DataTable, Empty, Field, Icon, Money, Numeric, PageActions, Panel, Quantity, SelectField, TextField } from '../ui.jsx';
import { amt, dateOnly, dt, money, perBig, plain, rate, today } from '../format.js';
import { Spark, fdObject, iby } from '../records.jsx';
import AmountField, { useAmount } from '../AmountField.jsx';

/* Stock & Purchases: what is on hand and what it is worth, the purchase history, and optional expiry tracking. */
const bigUnit = { g: 'kg', ml: 'l' };
let view = { tab: 'inventory', ingredient: '', from: '', to: '' }; // kept while moving between pages, as the live Studio keeps it

function IngredientForm({ i, canFixCost }) {
  const [unit, setUnit] = useState(i?.unit || 'g');
  const stock = useAmount(0, unit), paidFor = useAmount(unit === 'each' ? 1 : 1000, unit);
  const minimum = useAmount(i?.minimum || 0, unit), target = useAmount(i?.target || 0, unit);
  const [paid, setPaid] = useState(i && canFixCost ? Math.round(i.unitCost * (unit === 'each' ? 1 : 1000) * 100) / 100 : 0);
  const each = paidFor.base > 0 ? Math.round((Number(paid) / paidFor.base) * 1e6) / 1e6 : 0;
  const unitName = u => u === 'each' ? 'piece' : u;
  const costFields = (
    <>
      <div><label htmlFor="f-paid">Price you paid (₹)</label><input id="f-paid" type="number" min="0" step="0.01" value={paid} inputMode="decimal" required onChange={e => setPaid(e.target.value)} /></div>
      <AmountField name="paidFor" label="For this much" unit={unit} amount={paidFor} />
      <input type="hidden" name="unitCost" id="f-unitCost" value={String(each)} />
      <p className="hint full" id="unit-cost-note">{each > 0 ? <>That is {rate(each)} per <span className="unit">{unitName(unit)}</span>{perBig(each, unit)}. Later purchases go in with the Buy button.</> : 'Example: ₹200 for 1 kg of flour. Later purchases go in with the Buy button.'}</p>
    </>
  );
  const more = (
    <>
      <AmountField name="minimum" label="Remind me at or below" unit={unit} amount={minimum} />
      <AmountField name="target" label="Restock up to" unit={unit} amount={target} />
      <Field name="supplier" label="Supplier" value={i?.supplier || ''} />
      <Field name="purchaseDate" label="Planned purchase date" value={i?.purchaseDate?.slice(0, 10) || ''} type="date" />
    </>
  );
  const changeUnit = u => {
    setUnit(u);
    for (const a of [stock, minimum, target]) a.reset(a.base, u);
    paidFor.reset(u === 'each' ? 1 : 1000, u);
  };
  return (
    <div className="form-grid">
      <Field name="name" label="Ingredient name" value={i?.name || ''} required />
      <SelectField name={i ? undefined : 'unit'} label="Measured in" value={unit} disabled={!!i} onChange={e => changeUnit(e.target.value)}>
        <option value="g">Grams (g / kg)</option><option value="ml">Millilitres (ml / l)</option><option value="each">Pieces (each)</option>
      </SelectField>
      {i ? <input type="hidden" name="unit" value={unit} /> : null}
      {!i ? <><AmountField name="stock" label="How much you have now" unit={unit} amount={stock} full />{costFields}</>
        : <><p className="hint full">In stock now: <strong>{amt(i.stock, unit)}</strong>. Use Stock Count to correct it, or Buy to add more.</p>
          {canFixCost ? costFields : <p className="hint full">Average cost: <strong>{rate(i.unitCost)} per <span className="unit">{unitName(unit)}</span></strong>{perBig(i.unitCost, unit)}. It updates by itself each time you record a purchase.</p>}</>}
      {i ? more : <details className="versions full"><summary>More options</summary><div className="form-grid">{more}</div></details>}
    </div>
  );
}

function PurchaseForm({ i }) {
  const { state, summary } = useStudio();
  const qty = useAmount(i.unit === 'each' ? 1 : 1000, i.unit);
  const [cost, setCost] = useState(0);
  const w = summary.wallets, short = Math.max(0, Number(cost || 0) - Math.max(0, w.restock));
  return (
    <div className="form-grid">
      <AmountField name="qty" label="Quantity bought" unit={i.unit} amount={qty} />
      <Numeric name="cost" label="Total paid (₹)" value={0} onInput={e => setCost(e.target.value)} />
      <Field name="date" label="Purchase date" value={today()} type="date" required />
      <Field name="supplier" label="Supplier" value={i.supplier || ''} />
      {state.expiryTracking ? <Field name="expires" label="Use-by date (optional)" type="date" /> : null}
      {state.finance.enabled ? <>
        <div className="full warning" id="funding-preview">{short ? `This needs ${money(short)} from retained profit. ${money(w.profit)} is available. Your approval is required.` : `Covered by the restocking fund (${money(w.restock)} available).`}</div>
        <label className="check full"><input type="checkbox" name="useProfit" /> I approve using retained profit for the amount beyond this fund.</label>
      </> : <p className="hint full">Set opening balances in Money & shopping to track the funding source of new spending.</p>}
    </div>
  );
}

function CountForm({ i }) {
  const stock = useAmount(i.stock, i.unit);
  return <div className="form-grid"><AmountField name="stock" label="Actual stock" unit={i.unit} amount={stock} /><TextField name="reason" label="Reason for adjustment" /></div>;
}

/* An ingredient's movements: purchases, production, counts, each with the running balance. */
function Movements({ i, rows }) {
  const kinds = { opening: 'Opening balance', purchase: 'Purchase', production: 'Production', purchase_reversal: 'Purchase reversed', 'stock.adjust': 'Stock count' };
  return (
    <>
      <p className="muted">Plus is stock coming in, minus is stock going out.</p>
      <div className="movement-table"><div className="table-wrap"><table>
        <thead><tr>{['When', 'Movement', 'In / out', 'Cost / ' + (i.unit === 'each' ? 'piece' : i.unit), 'Value', 'Balance', 'Note'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((m, k) => {
          const L = ['When', 'Movement', 'In / out', 'Cost / ' + (i.unit === 'each' ? 'piece' : i.unit), 'Value', 'Balance', 'Note'];
          return (
            <tr key={k}>
              <td data-label={L[0]}>{dt(m.date)}</td>
              <td data-label={L[1]}>{kinds[m.type] || plain(m.type).replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())}</td>
              <td data-label={L[2]}>{m.qty > 0 ? '+' : ''}{amt(m.qty, i.unit)}</td>
              <td data-label={L[3]}>{rate(m.unitCost)}</td><td data-label={L[4]}>{money(m.value)}</td><td data-label={L[5]}>{amt(m.balance, i.unit)}</td>
              <td data-label={L[6]}>{m.runId ? <Button action="run.view" id={m.runId} cls="small">Run</Button> : null}{m.orderId ? <Button action="order.view" id={m.orderId} cls="small">Order</Button> : null}{m.reverses ? 'Reverses an earlier entry' : plain(m.reason).replace(/^Recorded /, '')}</td>
            </tr>
          );
        })}</tbody>
      </table></div></div>
    </>
  );
}

export default function Ingredients() {
  const { state, summary, data, api, register, mutate, openForm, confirmAction, askAgain } = useStudio();
  const [v, setV] = useState(view);
  useEffect(() => { view = v; }, [v]);
  const usedIngredient = i => state.purchases.some(p => p.ingredientId === i.id) || (state.adjustments || []).some(x => x.ingredientId === i.id && x.from !== x.to) || summary.stock.find(x => x.id === i.id)?.consumedValue > 0;

  useEffect(() => { register({
    'ingredient.new': () => openForm({ title: 'Add ingredient', body: <IngredientForm canFixCost />, save: f => saveIngredient(f) }),
    'ingredient.edit': id => { const i = iby(state, id); openForm({ title: 'Edit ingredient', body: <IngredientForm i={i} canFixCost={!usedIngredient(i)} />, save: f => saveIngredient(f, i, !usedIngredient(i)) }); },
    'purchase.new': id => { const i = iby(state, id); openForm({ title: 'Purchase · ' + i.name, body: <PurchaseForm i={i} />, save: f => {
      if (!(Number(f.get('cost')) > 0)) askAgain('free', 'Total paid is ₹0. Press Save again if this stock was free.');
      return mutate('purchase.add', { ...fdObject(f), ingredientId: id, useProfit: f.has('useProfit') });
    } }); },
    'stock.adjust': id => openForm({ title: 'Count ingredient stock', body: <CountForm i={iby(state, id)} />, save: f => mutate('stock.adjust', { ...fdObject(f), ingredientId: id }) }),
    'ingredient.remove': id => confirmAction('Remove ingredient', 'This removes an ingredient that was added by mistake. It is only possible while the ingredient has no purchases, recipes or stock history. The removal is noted in Change history.', 'ingredient.delete', { id }, true),
    'purchase.reverse': id => confirmAction('Reverse purchase', 'This takes the quantity back out of stock, restores the earlier average cost and returns the money to your funds. It is only possible while none of this purchase has been used. To correct a mistake, reverse it and then enter the purchase again.', 'purchase.reverse', { id }, true),
    'stock.tab': id => setV(x => ({ ...x, tab: id })),
    'stock.purchaseFilter': () => setV(x => ({ ...x, ingredient: document.getElementById('purchase-ingredient').value, from: document.getElementById('purchase-from').value, to: document.getElementById('purchase-to').value })),
    'stock.timeline': async id => { const rows = await api('/api/admin/stock-movements?ingredientId=' + encodeURIComponent(id)); const i = iby(state, id); openForm({ title: 'Movements · ' + i.name, wide: true, save: null, body: <Movements i={i} rows={rows} /> }); },
    'expiry.toggle': () => confirmAction(state.expiryTracking ? 'Turn expiry tracking off' : 'Enable optional expiry tracking',
      state.expiryTracking ? 'Dates are kept, but stock use will no longer exclude expired batches.' : 'Dates remain optional. Expired dated batches will not be used in new production.', 'settings.expiry', { enabled: !state.expiryTracking }),
    'batch.expiry': id => openForm({ title: 'Set optional use-by date', body: <div className="form-grid"><Field name="expires" label="Use by (leave empty to stop tracking)" value={state.batches.find(b => b.id === id).expires} type="date" /></div>, save: f => mutate('batch.expiry', { ...fdObject(f), id }) }),
    'batch.discard': id => openForm({ title: 'Discard ingredient stock', body: <div className="form-grid"><Numeric name="qty" label="Quantity discarded" value={0} step="0.001" /><TextField name="reason" label="Reason" /></div>, save: f => mutate('batch.discard', { ...fdObject(f), id }) })
  }); });

  async function saveIngredient(f, i, canFixCost) {
    const d = fdObject(f);
    delete d.paidFor;
    const each = Number(d.unitCost);
    if (d.unitCost !== undefined && bigUnit[d.unit] && each >= 20) askAgain('cost' + each, 'That works out to ' + money(each * 1000) + ' per ' + bigUnit[d.unit] + '. Press Save again if that is right.');
    if (i) {
      delete d.unitCost;
      if (canFixCost && Math.abs(each - i.unitCost) > 1e-9) await mutate('ingredient.cost', { id: i.id, unitCost: each });
    }
    await mutate('ingredient.save', { ...d, id: i?.id });
  }

  const stock = summary.stock, unitRate = value => <span className="money fit-number">{rate(value)}</span>;
  const purchases = state.purchases.filter(p => (!v.ingredient || p.ingredientId === v.ingredient) && (!v.from || p.date.slice(0, 10) >= v.from) && (!v.to || p.date.slice(0, 10) <= v.to));
  const removable = item => !state.purchases.some(p => p.ingredientId === item.id) && !state.recipes.some(r => (r.items || []).some(l => l.ingredientId === item.id))
    && !(state.stockMovements || []).some(m => m.ingredientId === item.id && !['opening', 'purchase', 'purchase_reversal'].includes(m.type)) && !(state.adjustments || []).some(x => x.ingredientId === item.id && x.from !== x.to);

  let content;
  if (v.tab === 'inventory') {
    const columns = [{ label: 'Ingredient' }, { label: 'On hand', numeric: true }, { label: 'Avg cost', numeric: true }, { label: 'Stock value', numeric: true }, { label: 'Restock level', numeric: true }, { label: 'Actions' }];
    const rows = stock.map(item => {
      const alert = summary.shopping.find(e => e.id === item.id), low = Boolean(alert?.low || alert?.urgent);
      const fill = item.target > 0 ? Math.max(0, Math.min(100, (item.stock / item.target) * 100)) : 0;
      return [
        <><Button action="stock.timeline" id={item.id} cls="text-button">{item.name}</Button>{' '}
          {item.priceHistory.length > 1 ? <Spark values={item.priceHistory.map(p => p.price)} label={'Purchase unit price for ' + item.name} /> : null}
          {item.priceAlert ? <small className="negative">Latest price is over 15% above the 90-day average.</small> : null}
          {low ? <small><span className="pill low_stock">{alert.urgent ? 'Essential' : 'Low stock'}</span></small> : null}
          {item.target > 0 ? <div className={'stockbar' + (low ? ' low' : '')} aria-hidden="true"><span style={{ width: fill + '%' }}></span></div> : null}</>,
        <>{amt(item.stock, item.unit)}{' '}<small>Available {amt(item.stock - item.expired - item.reserved, item.unit)}</small><small>Reserved {amt(item.reserved, item.unit)}</small>{item.expired ? <small>Expired: {amt(item.expired, item.unit)}</small> : null}</>,
        bigUnit[item.unit] ? <><span className="money fit-number"><Money value={item.unitCost * 1000} /></span><small>per {bigUnit[item.unit]}</small></> : <>{unitRate(item.unitCost)}<small>each</small></>,
        <><Money value={item.remainingValue} />{' '}<small>Bought <Money value={item.purchaseValue} /></small><small>Used <Money value={item.consumedValue} /></small></>,
        <>{amt(item.minimum, item.unit)}<small>Target: {amt(item.target, item.unit)}</small></>,
        <div className="actions">{' '}<Button action="purchase.new" id={item.id} cls="small">Buy</Button>{' '}<Button action="ingredient.edit" id={item.id} cls="small">Edit</Button>{' '}
          <Button action="stock.adjust" id={item.id} cls="small">Stock count</Button>{' '}{removable(item) ? <Button action="ingredient.remove" id={item.id} cls="text-button">Remove</Button> : null}{' '}</div>
      ];
    });
    content = <Panel title="Inventory">{stock.length ? <div className="inventory-table"><DataTable columns={columns} rows={rows} caption="Ingredient inventory and stock values" /></div>
      : <Empty title="No ingredients yet" text="Add opening stock, then record purchases to restock." action="ingredient.new" label="New ingredient" icon="ingredients" />}</Panel>;
  } else {
    const columns = [{ label: 'Ingredient' }, { label: 'Recorded' }, { label: 'Quantity', numeric: true }, { label: 'Total paid', numeric: true }, { label: 'Expiry' }, { label: 'Actions' }];
    const rows = purchases.slice().reverse().map(p => [
      <><Button action="stock.timeline" id={p.ingredientId} cls="text-button">{p.name}</Button>{' '}{p.supplier ? <small>{p.supplier}</small> : null}</>,
      <><span className="nowrap">{dt(p.recordedAt || p.date)}</span>{' '}{dateOnly(p.recordedAt || p.date) !== dateOnly(p.date) ? <small>Bought {dateOnly(p.date)}</small> : null}{p.timeEstimated ? <small>Time estimated</small> : null}</>,
      amt(p.qty, p.unit), <><Money value={p.cost} /><small>{unitRate(p.cost / p.qty)} / {p.unit}</small></>,
      <span className="nowrap">{p.expires ? dateOnly(p.expires) : 'Not tracked'}</span>, <Button action="purchase.reverse" id={p.id} cls="text-button">Reverse</Button>
    ]);
    content = <Panel title="Purchase history">{rows.length ? <div className="purchase-table"><DataTable columns={columns} rows={rows} caption="Filtered ingredient purchases" /></div>
      : <div className="empty"><Icon name="ingredients" /><h3>No matching purchases</h3><p>Adjust the filters or buy ingredients from Inventory.</p><Button action="stock.tab" id="inventory" cls="primary">Open inventory</Button></div>}</Panel>;
  }
  const batches = state.expiryTracking ? state.batches.filter(b => b.remaining !== 0) : [];

  return (
    <>
      <PageActions><Button action="ingredient.new" cls="primary">New ingredient</Button></PageActions>
      <div className="filters filterbar" role="group" aria-label="Stock views">
        {[['inventory', 'Inventory'], ['purchases', 'Purchases']].map(([value, label]) => <Button key={value} action="stock.tab" id={value} cls={'small' + (v.tab === value ? ' active' : '')} aria-pressed={v.tab === value}>{label}</Button>)}
      </div>
      {v.tab === 'purchases' ? (
        <div className="filterbar" role="group" aria-label="Filter purchases">
          <div><label htmlFor="purchase-ingredient">Ingredient</label><select id="purchase-ingredient" defaultValue={v.ingredient}><option value="">All ingredients</option>{state.ingredients.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
          <div><label htmlFor="purchase-from">From</label><input id="purchase-from" type="date" defaultValue={v.from} /></div>
          <div><label htmlFor="purchase-to">To</label><input id="purchase-to" type="date" defaultValue={v.to} /></div>
          <Button action="stock.purchaseFilter">Apply</Button>
        </div>
      ) : null}
      {content}
      <Panel title="Expiry tracking" action={<Button action="expiry.toggle" aria-pressed={!!state.expiryTracking} aria-label="Optional expiry tracking">{state.expiryTracking ? 'Turn off' : 'Enable'}</Button>}>
        <p>{state.expiryTracking ? 'Expired batches are excluded from usable stock.' : 'Expiry tracking is off; dates are optional.'}</p>
      </Panel>
      {state.expiryTracking ? (
        <Panel title="Ingredient batches">
          {batches.length ? <DataTable columns={[{ label: 'Ingredient' }, { label: 'Remaining', numeric: true }, { label: 'Use by' }, { label: 'Actions' }]} caption="Ingredient batch expiry dates"
            rows={batches.map(b => [<><strong>{iby(state, b.ingredientId)?.name}</strong><small>{b.note}</small></>, <Quantity value={b.remaining} />, b.expires ? dateOnly(b.expires) : 'Not tracked',
              <div className="actions">{' '}<Button action="batch.expiry" id={b.id} cls="small">Set date</Button>{' '}{b.remaining > 0 ? <Button action="batch.discard" id={b.id} cls="small danger">Discard</Button> : null}{' '}</div>])} />
            : <div className="empty"><Icon name="ingredients" /><h3>No remaining batches</h3><p>Record an ingredient purchase to add stock.</p><Button action="stock.tab" id="inventory" cls="primary">Open inventory</Button></div>}
        </Panel>
      ) : null}
    </>
  );
}
