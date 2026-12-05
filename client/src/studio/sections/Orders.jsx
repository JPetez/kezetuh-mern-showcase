import { useEffect, useRef, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Field, Icon, Metric, Money, Numeric, Overdue, PageActions, Panel, Pill, PlainTable, Quantity, SelectField, TextField } from '../ui.jsx';
import { amt, dt, localTime, money, today, utc } from '../format.js';
import { fdObject, iby, missingRecipe, savedRecipe } from '../records.jsx';
import LineEditor, { lineValue, newLine } from '../LineEditor.jsx';
import { UsageForm, usageValue } from './Production.jsx';

/* Orders: website enquiries and orders taken by phone, from enquiry to fulfilled, with payments. */
let filter = 'all'; // kept while moving between pages, as the live Studio keeps it
const statusName = s => (s === 'in_process' ? 'In process' : s === 'ready' ? 'In production' : s[0].toUpperCase() + s.slice(1));
const groups = { all: { label: 'All' }, pending: { label: 'Pending', statuses: ['in_process', 'scheduled'] }, baking: { label: 'Baking', statuses: ['confirmed', 'ready'] }, completed: { label: 'Completed', statuses: ['completed'] }, cancelled: { label: 'Cancelled', statuses: ['cancelled'] } };

function OrderLines({ start, linesRef }) {
  const { state } = useStudio();
  const [lines, setLines] = useState(() => (start?.length ? start : [{}]).map(l => newLine(state, l)));
  linesRef.current = lines;
  return (
    <div className="full">
      <h3 className="section-label">Order items</h3>
      <div id="order-lines">
        {lines.map((l, k) => <LineEditor key={k} state={state} line={l} allowCustom onChange={next => setLines(ls => ls.map((x, j) => j === k ? next : x))} onRemove={() => setLines(ls => ls.filter((_, j) => j !== k))} />)}
      </div>
      <button type="button" className="secondary" data-action="form.line" onClick={() => setLines(ls => [...ls, newLine(state, {})])}>+ Add item</button>
    </div>
  );
}

const usageNeeded = (state, items) => {
  const m = new Map();
  for (const l of items) {
    const r = savedRecipe(state, l.productId, l.size, l.option);
    for (const u of r?.items || []) m.set(u.ingredientId, (m.get(u.ingredientId) || 0) + (u.qty / r.yield) * l.qty * (l.customScale || 1));
  }
  return [...m].map(([ingredientId, qty]) => ({ ingredientId, qty }));
};
const IngredientUse = ({ state, rows }) => rows?.length
  ? <PlainTable heads={['Ingredient', 'Used', 'Saved cost']} rows={rows.map(u => { const i = iby(state, u.ingredientId); return [u.name || i?.name, amt(u.qty, u.unit || i?.unit), u.unitCost !== undefined ? money(u.qty * u.unitCost) : 'Legacy cost snapshot']; })} />
  : <p className="muted">No ingredient usage recorded yet. Manual recipe costs alone do not deduct stock.</p>;

function Payments({ o }) {
  const { state } = useStudio();
  const records = (state.payments || []).filter(p => p.orderId === o.id);
  return (
    <>
      <p>Received {money(o.paid)} · Refunded {money(o.refunded)}{o.status === 'cancelled' ? ' · Still to refund ' + money(o.paid) : ''}</p>
      {records.length ? <div className="table-wrap"><table><thead><tr>{['Date', 'Receipt / refund', 'Method', 'Note'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>
        {records.map(p => <tr key={p.id}><td data-label="Date">{dt(p.date)}</td><td data-label="Receipt / refund" className={p.amount < 0 ? 'negative' : 'positive'}>{money(p.amount)}</td><td data-label="Method">{p.method}</td><td data-label="Note">{p.note}</td></tr>)}
      </tbody></table></div> : <p className="muted">No detailed payment entries. Any existing payment total is retained.</p>}
    </>
  );
}

/* The order window: items, totals, cost, the next step, ingredients and payments. */
function OrderView({ id }) {
  const { state, costs } = useStudio();
  const o = state.orders.find(o => o.id === id);
  if (!o) return null;
  const cost = l => costs[savedRecipe(state, l.productId, l.size, l.option)?.id] ?? null;
  const estimated = o.items.reduce((n, l) => n + (cost(l) || 0) * l.qty * (l.customScale || 1), 0) + o.extraCost, missing = o.items.some(l => cost(l) === null);
  const S = window.KezetuhSite, district = o.deliveryDistrict ? S.districts.find(n => S.districtKey(n) === o.deliveryDistrict) || o.deliveryDistrict : 'Not recorded';
  const fee = o.deliveryPending ? 'Fee to be confirmed' : o.deliveryFee ? 'Fee ' + money(o.deliveryFee) : o.deliveryDistrict ? 'Free' : 'Not recorded';
  const removable = !o.paid && !o.baked && o.cost === undefined && ['in_process', 'scheduled', 'cancelled'].includes(o.status) && !(state.payments || []).some(p => p.orderId === o.id) && !(state.productionRuns || []).some(r => r.orderId === o.id);
  return (
    <>
      <div className="intro order-intro"><div><Pill text={o.status} /><p>{dt(o.due)} IST · {o.phone}</p><p>Delivery: {district} · {fee}</p></div><a className="secondary" href={'/api/admin/calendar/' + o.id}>Save calendar alarm</a></div>
      <PlainTable heads={['Product', 'Qty', 'Price']} rows={o.items.map(l => [<>{l.name}<small>{l.sizeLabel} {l.option || ''}</small></>, l.qty, money(l.price * l.qty)])} />
      {o.deliveryFee || o.discount ? <p className="muted" style={{ marginTop: '12px' }}>{[o.deliveryFee ? 'Delivery charge ' + money(o.deliveryFee) : '', o.discount ? 'Discount −' + money(o.discount) : ''].filter(Boolean).join(' · ')}</p> : null}
      <div className="metrics" style={{ gridTemplateColumns: 'repeat(2,1fr)', marginTop: '24px' }}>
        <Metric label="Order total" value={money(o.revenue)} note={'Paid ' + money(o.paid)} />
        <Metric label={o.cost !== undefined ? 'Saved production cost' : 'Estimated production cost'} value={o.cost !== undefined ? money(o.cost) : missing ? 'Add recipes' : money(estimated)} note={o.cost !== undefined ? 'Recipe + extra fulfilment cost' : 'Based on current ingredient costs'} />
      </div>
      <p className="muted" style={{ marginTop: '16px' }}>{o.notes || 'No additional notes.'}</p>
      <div className="actions" style={{ marginTop: '24px' }}>
        <Button action="order.edit" id={id}>Edit order</Button>
        {['in_process', 'scheduled'].includes(o.status) ? <Button action="order.confirm" id={id} cls="primary">Confirm order</Button> : null}
        {o.status === 'confirmed' ? <Button action="order.ready" id={id} cls="primary">Start production</Button> : null}
        {o.status === 'ready' ? <Button action="order.complete" id={id} cls="primary">Complete order</Button> : null}
        {o.baked && !o.noRecipe ? <Button action="production.order" id={id}>Correct ingredient usage</Button> : null}
        <Button action="order.payment" id={id}>Payments / refund</Button>
        {!['completed', 'cancelled'].includes(o.status) ? <Button action="order.cancel" id={id} cls="danger">Cancel order</Button> : null}
        {removable ? <Button action="order.remove" id={id} cls="text-button" style={{ marginLeft: 'auto' }}>Remove order</Button> : null}
      </div>
      <p className="hint">Website enquiries appear automatically. Confirm after agreeing the order with the customer. Calendar alarms need importing into your device calendar.</p>
      <Panel title={o.baked ? 'Ingredients used' : 'Recipe requirements'}><IngredientUse state={state} rows={o.usage || usageNeeded(state, o.items)} /></Panel>
      <Panel title="Payment history"><Payments o={o} /></Panel>
    </>
  );
}

export default function Orders() {
  const { state, register, mutate, openForm, confirmAction, askAgain, setBlocked, handoff } = useStudio();
  const [f, setF] = useState(filter);
  useEffect(() => { filter = f; }, [f]);
  const checks = (form, o) => {
    const phone = String(form.get('phone') || '').trim();
    if (phone && phone.replace(/\D/g, '').length < 7) throw Error('Enter a valid phone number, or leave it empty.');
    const due = utc(form.get('due'));
    if (new Date(due) < Date.now() - 864e5 && due !== o?.due) askAgain('due' + due, 'That date has already passed. Press Save again to keep it.');
  };
  const orderForm = o => {
    const locked = o && (!['in_process', 'scheduled', 'confirmed'].includes(o.status) || state.productionRuns?.some(r => r.orderId === o.id && r.status !== 'cancelled'));
    if (locked) return openForm({
      title: 'Edit order',
      body: <div className="form-grid"><Field name="customer" label="Customer" value={o.customer || ''} required /><Field name="phone" label="Phone / WhatsApp" value={o.phone || ''} type="tel" />
        <Field name="due" label="Due date & time (India)" value={localTime(o.due)} type="datetime-local" required /><Numeric name="remindMinutes" label="Alarm this many minutes before" value={o.remindMinutes ?? 60} />
        <p className="hint full">{['completed', 'cancelled'].includes(o.status) ? 'This order is ' + o.status + ', so its items and charges stay as recorded.' : 'Baking has started, so the items and charges stay as recorded.'} Use Payments / Refund for money.</p>
        <input type="hidden" name="paid" value={o.paid} /><TextField name="notes" label="Notes / pickup details" value={o.notes} /></div>,
      save: form => { checks(form, o); return mutate('order.save', { ...fdObject(form), id: o.id, due: utc(form.get('due')), items: o.items }); }
    });
    const linesRef = { current: null };
    openForm({
      title: o ? 'Edit order' : 'Schedule an order',
      body: <div className="form-grid">
        <Field name="customer" label="Customer" value={o?.customer || ''} required /><Field name="phone" label="Phone / WhatsApp" value={o?.phone || ''} type="tel" />
        <Field name="due" label="Due date & time (India)" value={localTime(o?.due)} type="datetime-local" required />
        <OrderLines start={o?.items} linesRef={linesRef} />
        <Numeric name="deliveryFee" label="Delivery charge (₹)" value={o?.deliveryFee || 0} /><Numeric name="discount" label="Discount (₹)" value={o?.discount || 0} />
        {o ? <input type="hidden" name="paid" value={o.paid} /> : <Numeric name="paid" label="Payment received (₹)" value={0} />}
        <TextField name="notes" label="Notes / pickup details" value={o?.notes} />
        <details className="versions full"><summary>More options</summary><div className="form-grid">
          <Numeric name="remindMinutes" label="Alarm this many minutes before" value={o?.remindMinutes ?? 60} /><Numeric name="extraCost" label="Extra cost (₹)" value={o?.extraCost || 0} />
          <p className="field-note full">Extra cost is what you spend on this order beyond the recipe, such as a delivery rider or special box.</p></div></details>
      </div>,
      save: form => { checks(form, o); return mutate('order.save', { ...fdObject(form), id: o?.id, due: utc(form.get('due')), items: linesRef.current.map(l => lineValue(state, l)) }); }
    });
  };
  const view = id => openForm({ title: 'Order · ' + state.orders.find(o => o.id === id).customer, save: null, body: <OrderView id={id} /> });

  useEffect(() => { register({
    'order.new': () => orderForm(),
    'order.view': id => view(id),
    'order.edit': id => orderForm(state.orders.find(o => o.id === id)),
    'order.filter': id => setF(id),
    'order.confirm': id => confirmAction('Update order', 'Confirm this scheduled order?', 'order.status', { id, status: 'confirmed' }),
    'order.complete': id => {
      const o = state.orders.find(o => o.id === id), unpaid = o ? Math.max(0, o.revenue - (o.refunded || 0) - (o.paid || 0)) : 0;
      confirmAction('Update order', (unpaid > 0 ? money(unpaid) + ' is still unpaid. You can record the payment later. ' : '') + 'Mark this order as fulfilled and include its sale and saved cost in profit?', 'order.status', { id, status: 'completed' });
    },
    /* Start production: each item needs a recipe first; then the run opens on Production. */
    'order.ready': async id => {
      const o = state.orders.find(o => o.id === id), m = missingRecipe(state, o.items);
      if (m) { setBlocked({ ...m, from: 'orders', orderId: id }); location.hash = 'production'; return; }
      const result = await mutate('run.start', { orderId: id });
      const runs = result.state.productionRuns;
      handoff.current.run = (runs.find(r => r.orderId === id && ['draft', 'in_progress'].includes(r.status)) || runs.find(r => r.orderId === id && r.status === 'completed'))?.id;
      location.hash = 'production';
    },
    'order.cancel': id => confirmAction('Cancel order', 'A baked order’s production cost will be recorded as a loss. Ingredients already used will not return to stock.', 'order.status', { id, status: 'cancelled' }, true),
    'order.remove': id => confirmAction('Remove order', 'This permanently removes the order from your records. Use it only for test entries or orders entered by mistake; cancel a real order instead so it stays in your history. The removal is noted in Change history.', 'order.delete', { id }, true),
    'order.payment': id => {
      const o = state.orders.find(o => o.id === id);
      openForm({
        title: 'Payments · ' + o.customer,
        body: <><div className="form-grid">
          <SelectField name="kind" label="Entry type">{o.status === 'cancelled' ? null : <option value="payment">Payment / deposit received</option>}<option value="refund">Refund paid to customer</option></SelectField>
          <Numeric name="amount" label="Amount (₹)" value={0} />
          <SelectField name="method" label="Payment method">{['UPI', 'Cash', 'Bank transfer', 'Other'].map(v => <option key={v}>{v}</option>)}</SelectField>
          <Field name="date" label="Date" value={today()} type="date" required /><TextField name="note" label="Reference / reason" /></div><Payments o={o} /></>,
        save: form => mutate('order.payment.add', { ...fdObject(form), id })
      });
    },
    /* Correct an order's ingredients: its production run if it has one, else the correction form. */
    'production.order': id => {
      const run = state.productionRuns.find(r => r.orderId === id && r.status !== 'cancelled');
      if (run) { handoff.current.run = run.id; location.hash = 'production'; return; }
      const o = state.orders.find(o => o.id === id), ref = { current: null };
      openForm({
        title: 'Correct production usage', label: 'Save correction',
        body: <UsageForm rowsRef={ref} start={o.usage || []}
          intro={<><p className="warning">Enter the total quantity actually used, not the extra amount. Only the difference changes stock. Saved costs, related sales and leftover values are corrected together. The saved recipe stays unchanged.</p>
            <p className="hint"><strong>Saved recipe quantities are already filled in.</strong> Review them, edit only if production used more or less, then start production. Stock, ingredient cost and the order cost update together automatically. Add an ingredient for a substitution or extra usage.</p></>}
          after={<><p className="field-note">Type amounts in g or kg (ml or l); 1000 g and above is shown as kg.</p><div className="full"><label htmlFor="f-reason">Reason for correction</label><textarea id="f-reason" name="reason"></textarea></div></>} />,
        save: form => mutate('production.adjust', { id, usage: usageValue(ref.current), reason: form.get('reason') })
      });
    }
  }); });
  /* Opened from elsewhere (Overview's View, the stock timeline's Order button). */
  useEffect(() => { const id = handoff.current.order; if (id) { handoff.current.order = null; view(id); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const group = groups[f] || { label: statusName(f), statuses: [f] };
  const list = state.orders.filter(o => !group.statuses || group.statuses.includes(o.status)).sort((a, b) => b.created.localeCompare(a.created));
  const filterBar = (
    <div className="filters filterbar" role="group" aria-label="Filter orders">
      {Object.keys(groups).map(value => <Button key={value} action="order.filter" id={value} cls={'small' + (value === f ? ' active' : '')} aria-pressed={value === f}>{groups[value].label}</Button>)}
    </div>
  );
  const actions = <PageActions><Button action="order.new" cls="primary">New order</Button></PageActions>;
  if (!list.length) return <>{actions}{filterBar}<section className="panel" aria-label="Orders">
    {!state.orders.length ? <Empty title="No orders yet" text="Website enquiries and orders appear here." action="order.new" label="New order" icon="orders" />
      : <div className="empty"><Icon name="orders" /><h3>No matching orders</h3><p>Choose another status to see your orders.</p><Button action="order.filter" id="all" cls="primary">Show all orders</Button></div>}
  </section></>;
  return (
    <>
      {actions}{filterBar}
      <section className="panel" aria-label="Orders">
        <div className="table-wrap">
          <table role="table">
            <caption className="sr-only">Orders filtered by {group.label}</caption>
            <thead role="rowgroup"><tr role="row">
              <th scope="col" role="columnheader">Customer</th><th scope="col" role="columnheader">Selection</th><th scope="col" role="columnheader" className="num">Total / balance</th>
              <th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Actions</th>
            </tr></thead>
            <tbody role="rowgroup">
              {list.map(o => {
                const tone = o.status === 'cancelled' ? 'negative' : ['ready', 'completed'].includes(o.status) ? 'positive' : 'pending';
                return (
                  <tr role="row" key={o.id}>
                    <td role="cell" className="order-who" data-label="Customer"><strong>{o.customer}</strong>{' '}
                      <small>{[o.reference, o.source || 'Manual'].filter(Boolean).join(' · ')}</small><small>{o.preferredDate === '' ? 'Date to confirm' : dt(o.due) + ' IST'}<Overdue due={o.preferredDate === '' ? '' : o.due} open={!['completed', 'cancelled'].includes(o.status)} /></small></td>
                    <td role="cell" data-label="Selection"><div>{o.items.map((it, k) => <div key={k}>{' '}<strong>{it.name}</strong> × <Quantity value={it.qty} />{' '}<small>{[it.sizeLabel, it.option].filter(Boolean).join(' · ')}</small>{' '}</div>)}</div></td>
                    <td role="cell" className="num" data-numeric="true" data-label="Total / balance"><Money value={o.revenue - o.refunded} />{' '}
                      <small style={{ whiteSpace: 'normal', minWidth: 0 }}>{o.status === 'cancelled' ? <>Refund due <Money value={o.paid} /></> : <>Balance <Money value={Math.max(0, o.revenue - o.refunded - o.paid)} /></>}</small></td>
                    <td role="cell" data-label="Status"><span className="pill" data-tone={tone}>{statusName(o.status)}</span></td>
                    <td role="cell" data-label="Actions"><div className="actions"><Button action="order.view" id={o.id} cls="small" aria-label={'Manage order ' + (o.reference || o.customer)}>Manage</Button></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
