import { useEffect, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, DataTable, Icon, Intro, Metric, Money, Numeric, PageActions, Panel, Pill, PlainTable, Quantity, SelectField, TextField } from '../ui.jsx';
import { amt, dt, money, pct, plain, qty } from '../format.js';
import { iby, recipeBy, runBy, runLabel, savedRecipe } from '../records.jsx';
import { QtyPair } from '../AmountField.jsx';

/* Production: every bake from an order or a stall, and one run's three steps — review the recipe, confirm
   (stock is deducted), complete (usable output and wastage). */
let view = { filter: 'all', selected: '', step: 1 }; // kept while moving between pages, as the live Studio keeps it
const overheadKeys = ['packaging', 'labour', 'electricity', 'gas', 'other'];

/* Ingredient rows with g/kg boxes: "total actually used" (live usageRow / getUsage). */
export function UsageRows({ rows, setRows }) {
  const { state } = useStudio();
  return (
    <div id="actual-usage">
      {rows.map((u, k) => (
        <div className="usage-row" key={k}>
          <select aria-label="Ingredient used" className="usage-ingredient" value={u.ingredientId} onChange={e => setRows(rows.map((x, j) => j === k ? { ...x, ingredientId: e.target.value } : x))}>
            {state.ingredients.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
          </select>
          <QtyPair cls="usage-qty" label="Actual quantity used" realLabel="Actual quantity used" unit={iby(state, u.ingredientId)?.unit || 'g'} value={u.qty} onChange={v => setRows(rows.map((x, j) => j === k ? { ...x, qty: v } : x))} />
          {u.removable ? <button type="button" className="small" data-action="usage.remove" onClick={() => setRows(rows.filter((_, j) => j !== k))}>Remove</button> : null}
        </div>
      ))}
    </div>
  );
}

/* "Enter the total actually used": a run's or stall line's ingredients, corrected. */
export function UsageForm({ intro, start, rowsRef, after }) {
  const { state, say } = useStudio();
  const [rows, setRows] = useState(() => start.map(u => ({ ingredientId: u.ingredientId, qty: String(u.qty ?? 0) })));
  rowsRef.current = rows;
  return (
    <>
      {intro}
      <UsageRows rows={rows} setRows={setRows} />
      <button type="button" className="secondary" data-action="usage.add" onClick={() => {
        if (!state.ingredients.length) { say('Add ingredients first.'); return; }
        setRows([...rows, { ingredientId: state.ingredients[0].id, qty: '0', removable: true }]);
      }}>+ Ingredient used</button>
      {after}
    </>
  );
}
export const usageValue = rows => rows.map(r => ({ ingredientId: r.ingredientId, qty: Number(r.qty) }));

export default function Production() {
  const { state, summary, register, mutate, openForm, say, handoff } = useStudio();
  const [v, setV] = useState(() => {
    const run = handoff.current.run;
    handoff.current.run = null;
    return run ? { ...view, selected: run, step: 1 } : view;
  });
  useEffect(() => { view = v; }, [v]);
  const set = patch => setV(x => ({ ...x, ...patch }));

  const available = (r, id) => {
    const i = summary.stock.find(i => i.id === id);
    if (!i) return 0;
    const line = !r.startedAt && (r.orderId ? state.orders.find(o => o.id === r.orderId)?.items[r.lineIndex] : state.plans.find(p => p.id === r.planId));
    const recipe = line && savedRecipe(state, line.productId, line.size, line.option);
    const own = recipe ? ((summary.recipeDetails?.[recipe.id]?.ingredients || []).find(u => u.ingredientId === id)?.qty * line.qty) / recipe.yield || 0 : 0;
    return i.stock - i.expired - i.reserved + own;
  };
  const usageOf = r => r.review?.usage || r.usage;

  useEffect(() => { register({
    'run.filter': id => set({ filter: id, selected: '' }),
    'run.back': () => set({ selected: '' }),
    'run.view': id => set({ selected: id, step: 1 }),
    'run.step1': () => set({ step: 1 }),
    'run.adjust': id => {
      const r = runBy(state, id), ref = { current: null };
      openForm({
        title: 'Adjust actual ingredient use',
        body: <UsageForm rowsRef={ref} start={r.usage} intro={<p>Enter total actually used. Only the difference moves stock, with a separate movement row and a new mod version. The default stays unchanged.</p>}
          after={<div className="full"><label htmlFor="f-reason">Reason</label><textarea id="f-reason" name="reason"></textarea></div>} />,
        save: f => mutate('production.adjust', { runId: id, usage: usageValue(ref.current), reason: f.get('reason') })
      });
    },
    'run.cancel': id => openForm({
      title: 'Cancel production run',
      body: <><p>This adds reversing stock entries. Use this only when the recorded consumption should be returned to inventory. For ingredients physically wasted, keep the run and complete it with the actual usable yield.</p><TextField name="reason" label="Cancellation reason" /></>,
      save: f => mutate('run.cancel', { id, reason: f.get('reason') })
    }),
    'order.skipRecipe': () => { location.href = '/admin#orders'; }
  }); });

  const selected = v.selected && runBy(state, v.selected);
  if (selected) return <RunReview r={selected} step={selected.status === 'draft' ? v.step : 3} setStep={step => set({ step })} usageOf={usageOf} available={available} />;

  const groups = { all: { label: 'All' }, planned: { label: 'Planned', statuses: ['draft', 'confirmed'] }, in_progress: { label: 'Baking', statuses: ['in_progress'] }, completed: { label: 'Completed', statuses: ['completed'] }, cancelled: { label: 'Cancelled', statuses: ['cancelled'] } };
  const group = groups[v.filter] || { statuses: [v.filter] };
  const list = state.productionRuns.filter(r => !group.statuses || group.statuses.includes(r.status));
  const labels = { all: 'All', draft: 'Draft', confirmed: 'Confirmed', in_progress: 'Baking', completed: 'Completed', cancelled: 'Cancelled' };
  const actions = <PageActions><a className="primary" href="#orders">Open orders</a>{' '}<a className="secondary" href="#stalls">Open stalls</a></PageActions>;
  const filters = (
    <div className="filters filterbar" role="group" aria-label="Filter production">
      {Object.keys(groups).map(value => <Button key={value} action="run.filter" id={value} cls={'small' + (v.filter === value ? ' active' : '')} aria-pressed={v.filter === value}>{groups[value].label}</Button>)}
    </div>
  );
  if (!list.length) return <>{actions}{filters}<Panel title="Production runs">
    {state.productionRuns.length
      ? <div className="empty"><Icon name="production" /><h3>No matching runs</h3><p>Choose another status to see production runs.</p><Button action="run.filter" id="all" cls="primary">Show all runs</Button></div>
      : <div className="empty"><Icon name="production" /><h3>No production runs yet</h3><p>Confirm an order, then choose Start production.</p><a className="primary" href="#orders">Open orders</a></div>}
  </Panel></>;
  const columns = [{ label: 'Product / source' }, { label: 'Status' }, { label: 'Recipe version' }, { label: 'Expected / actual', numeric: true }, { label: 'Batch cost', numeric: true }, { label: 'Actions' }];
  return (
    <>
      {actions}{filters}
      <Panel title="Production runs">
        <DataTable columns={columns} caption="Production runs" rows={list.slice().reverse().map(r => {
          const source = r.orderId ? state.orders.find(o => o.id === r.orderId)?.reference : state.stalls.find(s => s.id === r.stallId)?.name;
          return [
            <><strong>{runLabel(state, r)}</strong><small>{source}{r.allocationEstimated ? ' · Imported allocation estimate' : ''}</small></>,
            <span className={'pill ' + r.status}>{labels[r.status] || r.status}</span>,
            r.recipeSnapshot?.version || recipeBy(state, r.recipeId)?.version || 'Imported',
            <><Quantity value={r.expectedYield} /> / {r.actualYield === null ? '—' : <Quantity value={r.actualYield} />}</>,
            <Money value={r.costSnapshot?.batchCost} />,
            <div className="actions"><Button action="run.view" id={r.id} cls="small">Review</Button></div>
          ];
        })} />
      </Panel>
    </>
  );
}

function RunReview({ r, step, setStep, usageOf, available }) {
  const { state, summary, mutate, register, openForm, say } = useStudio();
  const recipe = r.recipeSnapshot || recipeBy(state, r.recipeId);
  /* Step 1's editable copy of the ingredients and the scale. */
  const [scale, setScale] = useState(String(r.review?.scaleFactor ?? r.scaleFactor));
  const [rows, setRows] = useState(() => usageOf(r).map(u => ({ ingredientId: u.ingredientId, qty: String(u.qty) })));
  const [note, setNote] = useState(r.review?.note || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shortOk, setShortOk] = useState(false);
  const [touched, setTouched] = useState(false);
  useEffect(() => { setRows(usageOf(r).map(u => ({ ingredientId: u.ingredientId, qty: String(u.qty) }))); setScale(String(r.review?.scaleFactor ?? r.scaleFactor)); }, [r.id, r.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { register({
    'run.omit': id => setRows(rs => rs.map(x => x.ingredientId === id ? { ...x, qty: '0' } : x)),
    'run.addIngredient': () => {
      const free = state.ingredients.filter(i => !rows.some(x => x.ingredientId === i.id));
      if (!free.length) { say('All stock ingredients are already listed.'); return; }
      openForm({
        title: 'Add ingredient to this run',
        body: <><SelectField name="ingredientId" label="Ingredient">{free.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</SelectField><Numeric name="qty" label="Quantity" value={1} step="any" /></>,
        save: f => { setRows(rs => [...rs, { ingredientId: f.get('ingredientId'), qty: String(Number(f.get('qty'))) }]); }
      });
    }
  }); });

  /* Costs of the reviewed run (live reviewCosts). */
  const c = recipe ? (() => {
    const sc = Number(r.review?.scaleFactor ?? r.scaleFactor), yieldQty = sc * recipe.yield;
    const ingredient = usageOf(r).reduce((n, u) => n + u.qty * (iby(state, u.ingredientId)?.unitCost || 0), 0);
    const perUnit = recipe.customScale ? overheadKeys.reduce((n, k) => n + Number(recipe[k] || 0), 0)
      : summary.recipeDetails?.[recipe.id]?.overheadPerUnit ?? overheadKeys.reduce((n, k) => n + Number(recipe[k] || 0), 0);
    const overheads = perUnit * yieldQty;
    return { yieldQty, ingredient, overheads, batch: ingredient + overheads, unit: (ingredient + overheads) / yieldQty };
  })() : null;

  const submit = async (e, run) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try { await run(new FormData(e.target)); say('Production saved.'); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const changeScale = value => {
    const old = Number(scale), next = Number(value);
    if (next > 0 && old > 0) setRows(rs => rs.map(x => ({ ...x, qty: String((Number(x.qty) * next) / old) })));
    setScale(value);
  };
  const subtotal = rows.reduce((n, x) => n + Number(x.qty || 0) * (iby(state, x.ingredientId)?.unitCost || 0), 0);
  const savedQty = id => usageOf(r).find(u => u.ingredientId === id)?.qty;
  const ingredientUse = rowsIn => rowsIn?.length ? <PlainTable heads={['Ingredient', 'Used', 'Saved cost']} rows={rowsIn.map(u => { const i = iby(state, u.ingredientId); return [u.name || i?.name, amt(u.qty, u.unit || i?.unit), u.unitCost !== undefined ? money(u.qty * u.unitCost) : 'Legacy cost snapshot']; })} />
    : <p className="muted">No ingredient usage recorded yet. Manual recipe costs alone do not deduct stock.</p>;

  return (
    <>
      <Intro text={runLabel(state, r)}><Button action="run.back">All production</Button></Intro>
      <ol className="run-steps" aria-label="Production steps">{['Recipe review', 'Confirm', 'Complete'].map((s, i) => <li key={s} aria-current={step === i + 1 ? 'step' : undefined}>{i + 1}. {s}</li>)}</ol>
      <p><Pill text={r.status} /> · {r.recipeSnapshot?.version || recipe?.version || 'Imported recipe'} · {r.imported ? 'Imported historical run' : r.id.slice(0, 8)}</p>
      {r.status === 'draft' ? (step === 1 ? (
        <form id="run-review-form" className="panel" data-run={r.id} onInput={() => setTouched(true)} onSubmit={e => submit(e, async () => {
          await mutate('run.review', { id: r.id, scaleFactor: Number(scale), usage: rows.map(x => ({ ingredientId: x.ingredientId, qty: Number(x.qty) })), note });
          setStep(2);
        })}>
          <h2>Step 1 — Recipe review</h2>
          <p>Review quantities before stock is deducted. Changes save a separate mod version for this run.</p>
          <div className="form-grid">
            <div><label htmlFor="f-scaleFactor">Multiply by</label><input id="f-scaleFactor" name="scaleFactor" type="number" min="0.001" step="any" required value={scale} onChange={e => changeScale(e.target.value)} /></div>
            <div className="full"><label htmlFor="f-note">Note about any changes (optional)</label><textarea id="f-note" name="note" value={note} onChange={e => setNote(e.target.value)}></textarea></div>
          </div>
          <div id="run-usage">
            <div className="table-wrap"><table><thead><tr>{['Ingredient', 'Required quantity', 'On hand / available', 'Cost today', ''].map((h, k) => <th key={k}>{h}</th>)}</tr></thead>
              <tbody>{rows.map(x => {
                const i = iby(state, x.ingredientId), q = Number(x.qty || 0), short = q > available(r, i.id);
                return (
                  <tr className={'run-ingredient' + (touched && short ? ' shortage' : '')} data-ingredient={i.id} key={i.id}>
                    <td data-label="Ingredient">{i.name} ({i.unit})</td>
                    <td data-label="Required quantity"><QtyPair cls="run-qty" label={i.name + ' quantity'} realLabel={i.name + ' quantity'} unit={i.unit} value={x.qty} onChange={val => setRows(rs => rs.map(y => y.ingredientId === i.id ? { ...y, qty: val } : y))} /></td>
                    <td data-label="On hand / available">{amt(i.stock, i.unit)} / {amt(available(r, i.id), i.unit)}{savedQty(i.id) > available(r, i.id) ? <Pill text="shortage" /> : null}</td>
                    <td data-label="Cost today" className="run-line-cost">{money(q * i.unitCost)}</td>
                    <td data-label=""><Button action="run.omit" id={i.id} cls="small">Omit</Button></td>
                  </tr>
                );
              })}</tbody></table></div>
          </div>
          <p><Button action="run.addIngredient" id={r.id} cls="small">+ Ingredient</Button></p>
          <div id="run-cost-preview" className="hint">{touched ? 'Ingredient subtotal: ' + money(subtotal) + '. Changes will be saved as a separate mod version when confirmed.' : ''}</div>
          <p id="run-error" className="error" role="alert">{error}</p>
          <button className="primary" type="submit" disabled={busy}>Continue to confirmation</button>
        </form>
      ) : (
        <Panel title="Step 2 — Confirm">
          <div className="metrics">
            <Metric label="Ingredients" value={money(c.ingredient)} /><Metric label="Packaging / labour / other" value={money(c.overheads)} note="Includes electricity and gas" />
            <Metric label="Batch cost" value={money(c.batch)} /><Metric label="Cost per unit" value={money(c.unit)} /><Metric label="Expected output" value={qty(c.yieldQty)} />
            <Metric label="Margin vs price" value={pct(r.price ? ((r.price - c.unit) / r.price) * 100 : 0)} note={money(r.price) + ' selling price'} />
          </div>
          {usageOf(r).some(u => u.qty > available(r, u.ingredientId)) ? <div className="warning">This run exceeds available stock. Confirmation may create negative stock or use reserved quantities. You can note why below.</div> : null}
          <form id="run-confirm-form" data-run={r.id} onSubmit={e => submit(e, async f => {
            let why = String(f.get('reason') || '').trim();
            if (!why && usageOf(r).some(u => u.qty > available(r, u.ingredientId))) {
              if (!shortOk) { setShortOk(true); throw Error('Stock is short for this run. Press Confirm again to go ahead.'); }
              why = 'Shortage accepted';
            }
            await mutate('run.confirm', { id: r.id, reason: why });
            setStep(3);
          })}>
            <TextField name="reason" label="Shortage / override reason" value={r.review?.reason || ''} />
            <p id="run-error" className="error" role="alert">{error}</p>
            <div className="actions"><Button action="run.step1" id={r.id}>Back to recipe</Button><button type="submit" className="primary" disabled={busy}>Confirm production · deduct stock</button></div>
          </form>
        </Panel>
      )) : r.status === 'in_progress' ? (
        <Panel title="Step 3 — Complete">
          <p>Stock has been deducted. Record usable output separately from wasted output; costs are spread over usable units.</p>
          <form id="run-complete-form" data-run={r.id} onSubmit={e => submit(e, f => mutate('run.complete', { id: r.id, actualYield: Number(f.get('actualYield')), wastage: Number(f.get('wastage')), reason: f.get('reason') }))}>
            <div className="form-grid"><Numeric name="actualYield" label="Actual usable yield" value={r.expectedYield} step="1" /><Numeric name="wastage" label="Wasted output units" value={0} step="1" /><TextField name="reason" label="Completion note" /></div>
            <p id="run-error" className="error" role="alert">{error}</p>
            <button type="submit" className="primary" disabled={busy}>Complete production</button>
          </form>
        </Panel>
      ) : (
        <Panel title="Production result">
          <div className="metrics">
            <Metric label="Expected / actual" value={qty(r.expectedYield) + ' / ' + qty(r.actualYield ?? 0)} />
            <Metric label="Yield variance" value={pct((((r.actualYield ?? 0) - r.expectedYield) / r.expectedYield) * 100)} />
            <Metric label="True cost / usable unit" value={r.costSnapshot?.unitCost === null ? 'No usable output' : money(r.costSnapshot?.unitCost)} />
            <Metric label="Wasted output" value={qty(r.wastage)} />
          </div>
        </Panel>
      )}
      {['in_progress', 'completed'].includes(r.status) ? <Panel title="Recorded ingredient use">{ingredientUse(r.usage)}<Button action="run.adjust" id={r.id}>Adjust actual usage</Button></Panel> : null}
      {r.status !== 'cancelled' ? <div className="actions"><Button action="run.cancel" id={r.id} cls="secondary">Cancel run / reverse movements</Button></div> : null}
      <Panel title="Run history">
        <PlainTable heads={['When', 'Change', 'Reason']} rows={(r.history || []).map(h => [dt(h.date), plain(h.status || h.action).replace(/^./, ch => ch.toUpperCase()), h.reason || ''])} />
      </Panel>
    </>
  );
}
