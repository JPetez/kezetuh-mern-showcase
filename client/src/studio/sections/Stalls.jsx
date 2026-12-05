import { useEffect, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Field, Money, Numeric, PageActions, Panel, Pill, Quantity, Table, TextField, Totals } from '../ui.jsx';
import { amt, dateOnly, money, today } from '../format.js';
import { fdObject, iby, missingRecipe, pby, stallStats } from '../records.jsx';
import LineEditor, { lineValue, newLine } from '../LineEditor.jsx';
import { UsageForm, usageValue } from './Production.jsx';

/* Daily Stalls: each stall's batches, sales and result, the leftovers to carry over, and planned batches. */
function StallForm() {
  const { state, summary } = useStudio();
  const [costs, setCosts] = useState({ fee: 0, transport: 0, other: 0 });
  const total = costs.fee + costs.transport + costs.other, w = summary.wallets, short = Math.max(0, total - Math.max(0, w.operating));
  const cost = key => e => setCosts(c => ({ ...c, [key]: Number(e.target.value || 0) }));
  return (
    <div className="form-grid">
      <Field name="name" label="Stall / location" required />
      <Field name="date" label="Stall date" value={today()} type="date" required />
      <Numeric name="fee" label="Stall fee (₹)" onInput={cost('fee')} />
      <Numeric name="transport" label="Transport (₹)" onInput={cost('transport')} />
      <details className="versions full"><summary>More options</summary><div className="form-grid"><Numeric name="other" label="Other stall expenses (₹)" onInput={cost('other')} /><TextField name="notes" label="Notes" /></div></details>
      <p className="hint full">Available, unexpired leftovers will be brought into this stall automatically. Return any unused carried line if you do not take it.</p>
      {state.finance.enabled ? <>
        <div className="full warning" id="funding-preview">{short ? `This needs ${money(short)} from retained profit. ${money(w.profit)} is available. Your approval is required.` : `Covered by the operating fund (${money(w.operating)} available).`}</div>
        <label className="check full"><input type="checkbox" name="useProfit" /> I approve using retained profit for the amount beyond this fund.</label>
      </> : <p className="hint full">Set opening balances in Money & shopping to track the funding source of new spending.</p>}
    </div>
  );
}

/* One product line for a fresh or planned stall batch; the line is read when the form is saved. */
function BatchForm({ intro, lineRef, draft }) {
  const { state } = useStudio();
  const [line, setLine] = useState(() => newLine(state, draft));
  lineRef.current = line;
  return <>{intro}<div id="order-lines"><LineEditor state={state} line={line} onChange={setLine} removable={false} /></div></>;
}

const IngredientUsage = ({ state, rows }) => rows?.length ? (
  <div className="table-wrap"><table><thead><tr><th>Ingredient</th><th>Used</th><th>Saved cost</th></tr></thead><tbody>
    {rows.map((u, i) => { const ing = iby(state, u.ingredientId); return <tr key={i}><td data-label="Ingredient">{u.name || ing?.name}</td><td data-label="Used">{amt(u.qty, u.unit || ing?.unit)}</td><td data-label="Saved cost">{u.unitCost !== undefined ? money(u.qty * u.unitCost) : 'Legacy cost snapshot'}</td></tr>; })}
  </tbody></table></div>
) : <p className="muted">No ingredient usage recorded yet. Manual recipe costs alone do not deduct stock.</p>;

export default function Stalls() {
  const { state, register, mutate, openForm, confirmAction, setBlocked, handoff } = useStudio();
  /* A batch needs a recipe; without one the Production page asks for it first (as the live Studio does). */
  const needsRecipe = line => { const m = missingRecipe(state, [line]); if (m) { setBlocked({ ...m, from: 'stalls' }); location.hash = 'production'; } return !!m; };
  const startRun = async x => {
    if (needsRecipe(x)) return;
    const result = await mutate('run.start', x);
    handoff.current.run = result.state.productionRuns.at(-1).id;
    location.hash = 'production';
  };
  useEffect(() => { register({
    'stall.new': () => openForm({ title: 'Start a daily stall', body: <StallForm />, save: f => mutate('stall.create', { ...fdObject(f), useProfit: f.has('useProfit') }) }),
    'stall.produce': id => {
      const ref = { current: null };
      openForm({ title: 'Plan a fresh batch', label: 'Review production', body: <BatchForm lineRef={ref} />, save: () => startRun({ ...lineValue(state, ref.current), stallId: id }) });
    },
    'plan.new': id => {
      const ref = { current: null };
      openForm({ title: 'Plan a stall batch', body: <BatchForm lineRef={ref} intro={<p>Ingredients will be reserved for this batch.</p>} />,
        save: () => { const line = lineValue(state, ref.current); if (needsRecipe(line)) return; return mutate('plan.save', { ...line, stallId: id }); } });
    },
    'plan.bake': id => { const p = state.plans.find(p => p.id === id); return startRun({ ...p, stallId: p.stallId, planId: p.id }); },
    'plan.cancel': id => confirmAction('Cancel batch plan', 'Release the reserved ingredients?', 'plan.cancel', { id }),
    'stall.sales': (id, b) => {
      const s = state.stalls.find(s => s.id === b.dataset.stall), l = s.items.find(l => l.id === id);
      openForm({
        title: 'Sales · ' + l.name,
        body: <><p className="hint">Available: {l.qty} × {l.sizeLabel}. Enter cumulative totals for this line, not just the latest sale.</p>
          <div className="form-grid"><Numeric name="sold" label="Total sold" value={l.sold} step="1" /><Numeric name="waste" label="Damaged / wasted units" value={l.waste} step="1" /><Numeric name="price" label="Selling price per unit (₹)" value={l.price} /></div></>,
        save: f => mutate('stall.sales', { ...fdObject(f), stallId: s.id, id })
      });
    },
    'stall.return': (id, b) => confirmAction('Return carried stock', 'Return this entire unused line to the leftover pool?', 'stall.removeCarry', { stallId: b.dataset.stall, id }),
    'stall.close': id => openForm({
      title: 'Close this stall',
      body: <div className="form-grid"><p className="hint full">Sales become final. Unsold products will be available to carry into the next stall. Check the sold and waste quantities before closing.</p><Field name="expires" label="Leftover use-by date (optional)" type="date" /></div>,
      save: f => mutate('stall.close', { ...fdObject(f), id })
    }),
    'stall.remove': id => confirmAction('Remove stall', 'This removes a stall that was added by mistake. Its fee and transport cost go back to your funds, and any leftovers it carried return to Leftovers.', 'stall.delete', { id }, true),
    'stall.void': id => confirmAction('Void stall entry', 'This removes the stall from profit, restores its consumed ingredients and returns carried stock. Only do this for an incorrect entry, not food already made or sold. Later use of its leftovers will block voiding.', 'stall.void', { id }, true),
    'lot.discard': id => openForm({
      title: 'Discard leftover stock',
      body: <div className="form-grid"><Numeric name="qty" label="Quantity to remove" value={1} /><TextField name="reason" label="Reason" /></div>,
      save: f => mutate('lot.discard', { ...fdObject(f), id })
    }),
    'stall.usage': id => {
      const st = state.stalls.find(s => s.id === id);
      openForm({
        title: 'Ingredients · ' + st.name, save: null,
        body: st.items.map(l => (
          <Panel key={l.id} title={l.name + ' × ' + l.qty}>
            {l.sourceLotId ? <p>Carried stock: ingredients were deducted when first baked.</p>
              : <><IngredientUsage state={state} rows={l.usage} /><Button action="production.stall" id={l.id} cls="small" data-stall={st.id}>Correct usage</Button></>}
          </Panel>
        ))
      });
    },
    /* Correct a stall line's ingredients: its production run if it has one, else the correction form. */
    'production.stall': (id, b) => {
      const run = state.productionRuns.find(r => r.stallId === b.dataset.stall && r.lineId === id);
      if (run) { handoff.current.run = run.id; location.hash = 'production'; return; }
      const line = state.stalls.find(s => s.id === b.dataset.stall).items.find(l => l.id === id), ref = { current: null };
      openForm({
        title: 'Correct production usage', label: 'Save correction',
        body: <UsageForm rowsRef={ref} start={line.usage || []}
          intro={<><p className="warning">Enter the total quantity actually used, not the extra amount. Only the difference changes stock. Saved costs, related sales and leftover values are corrected together. The saved recipe stays unchanged.</p>
            <p className="hint"><strong>Saved recipe quantities are already filled in.</strong> Review them, edit only if production used more or less, then start production. Stock, ingredient cost and the order cost update together automatically. Add an ingredient for a substitution or extra usage.</p></>}
          after={<><p className="field-note">Type amounts in g or kg (ml or l); 1000 g and above is shown as kg.</p><div className="full"><label htmlFor="f-reason">Reason for correction</label><textarea id="f-reason" name="reason"></textarea></div></>} />,
        save: f => mutate('production.adjust', { stallId: b.dataset.stall, lineId: id, usage: usageValue(ref.current), reason: f.get('reason') })
      });
    }
  }); });

  const stalls = state.stalls.slice().reverse().filter(s => s.status !== 'void');
  const leftovers = state.lots.filter(l => l.remaining > 0);
  const plans = (state.plans || []).filter(p => p.status === 'planned');
  const removable = st => !st.items.some(l => !l.sourceLotId || l.sold || l.waste) && !(state.productionRuns || []).some(r => r.stallId === st.id) && !(state.plans || []).some(p => p.stallId === st.id) && !(state.lots || []).some(l => l.sourceStallId === st.id);

  return (
    <>
      <PageActions><Button action="stall.new" cls="primary">New stall</Button></PageActions>
      {stalls.length ? stalls.map(st => {
        const sums = stallStats(st), profit = sums.revenue - sums.cost - sums.expense, open = st.status === 'open';
        return (
          <section className="stall-card" key={st.id}>
            <div className="stall-heading"><div><h2>{st.name}</h2><p>{dateOnly(st.date)} · {st.notes || 'Daily stall'}</p></div><Pill text={st.status} /></div>
            <div className="actions stall-actions">
              {open ? <><Button action="stall.produce" id={st.id} cls="primary">New batch</Button><Button action="stall.close" id={st.id} cls="small">Close stall</Button></> : null}
              <Button action="stall.usage" id={st.id} cls="small">Ingredients used</Button>
              <Button action="stall.void" id={st.id} cls="small danger">Void entry</Button>
              {removable(st) ? <Button action="stall.remove" id={st.id} cls="text-button">Remove</Button> : null}
            </div>
            {st.items.length ? <Table labels={['Product / size', 'Brought', 'Sold', 'Waste', 'Left', 'Cost / sale', 'Actions']} caption={st.name + ' stock and sales'} numeric={[1, 2, 3, 4, 5]}
              rows={st.items.map(l => [
                <><strong>{l.name}</strong><small>{l.sizeLabel} {l.option || ''} · {l.sourceLotId ? 'Carried over' : 'Freshly made'}</small></>,
                <Quantity value={l.qty} />, <Quantity value={l.sold} />, <Quantity value={l.waste} />, <Quantity value={l.qty - l.sold - l.waste} />,
                <><Money value={l.unitCost} /> / <Money value={l.price} /></>,
                <div className="actions">{open ? <><Button action="stall.sales" id={l.id} cls="small" data-stall={st.id}>Sales</Button>
                  {l.sourceLotId && !l.sold && !l.waste ? <Button action="stall.return" id={l.id} cls="small" data-stall={st.id}>Return</Button> : null}</> : null}</div>
              ])} />
              : <Empty title="No batches yet" text="Add a batch to record stock and sales." icon="stalls" />}
            <Totals entries={[['Sales', <Money value={sums.revenue} />], ['Sold recipe cost', <Money value={sums.cost} />], ['Expenses and waste', <Money value={sums.expense} />],
              ['Profit / loss', <span className={profit >= 0 ? 'positive' : 'negative'}><Money value={profit} /></span>]]} />
          </section>
        );
      }) : <Panel title="Stalls"><Empty title="No stalls yet" text="Start a stall to record batches, sales and leftovers." action="stall.new" label="New stall" icon="stalls" /></Panel>}
      <Panel title="Leftovers">
        {leftovers.length ? <Table labels={['Product', 'Remaining', 'Expiry', 'Stock value', 'Actions']} caption="Leftover products" numeric={[1, 3]}
          rows={leftovers.map(lot => [
            <><strong>{lot.name}</strong><small>{lot.sizeLabel}</small></>, <Quantity value={lot.remaining} />,
            <>{lot.expires ? dateOnly(lot.expires) : 'Not set'}{lot.expires && lot.expires < today() ? <small className="negative">Expired; excluded from carryover.</small> : null}</>,
            <Money value={lot.remaining * lot.unitCost} />, <div className="actions"><Button action="lot.discard" id={lot.id} cls="small danger">Discard</Button></div>
          ])} /> : <Empty title="No leftovers" text="Unsold stock appears here when a stall closes." action="stall.new" label="New stall" icon="stalls" />}
      </Panel>
      <Panel title="Planned batches" action={<div className="actions">{state.stalls.filter(s => s.status === 'open').map(s => <Button key={s.id} action="plan.new" id={s.id} cls="small" aria-label={'Plan batch for ' + s.name}>Plan batch</Button>)}</div>}>
        <p className="muted">Reserves stock; deducted when production is confirmed.</p>
        {plans.length ? <Table labels={['Stall / product', 'Quantity', 'Actions']} caption="Planned stall batches" numeric={[1]}
          rows={plans.map(plan => [
            <><strong>{state.stalls.find(s => s.id === plan.stallId)?.name}</strong>{' '}<small>{pby(state, plan.productId)?.name} · {pby(state, plan.productId)?.sizes[plan.size]} · {plan.option || 'Standard / Regular'}</small></>,
            <Quantity value={plan.qty} />,
            <div className="actions"><Button action="plan.bake" id={plan.id} cls="small">Record baking</Button>{' '}<Button action="plan.cancel" id={plan.id} cls="small danger">Cancel plan</Button></div>
          ])} /> : <p className="muted">No planned batches.</p>}
      </Panel>
    </>
  );
}
