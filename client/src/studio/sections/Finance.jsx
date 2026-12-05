import { useEffect, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Field, Money, Numeric, PageActions, Panel, Pill, Quantity, SelectField, Table, TextField, Totals } from '../ui.jsx';
import { amt, dateOnly, plain, today } from '../format.js';
import { fdObject } from '../records.jsx';

/* Money & Shopping: the three funds, the next purchases worked out from stock, and the money ledger. */
const FundOptions = () => <><option value="restock">Restocking fund</option><option value="operating">Operating costs</option><option value="profit">Retained profit</option></>;

function MoneyForm() {
  const [kind, setKind] = useState('investment');
  return (
    <div className="form-grid">
      <SelectField name="kind" label="Entry type" value={kind} onChange={e => setKind(e.target.value)}>
        <option value="investment">Add owner investment</option><option value="equipment">Equipment / reinvestment</option><option value="personal">Personal withdrawal</option><option value="transfer">Move between funds</option>
      </SelectField>
      <Numeric name="amount" label="Amount (₹)" />
      <Field name="date" label="Date" value={today()} type="date" required />
      <div hidden={kind !== 'investment'}><label htmlFor="f-account">Investment goes to</label><select id="f-account" name="account"><FundOptions /></select></div>
      <div hidden={kind !== 'transfer'}><label htmlFor="f-from">Transfer from</label><select id="f-from" name="from"><FundOptions /></select></div>
      <div hidden={kind !== 'transfer'}><label htmlFor="f-to">Transfer to</label><select id="f-to" name="to"><FundOptions /></select></div>
      <TextField name="note" label="Item / reason" />
      <p className="hint full">Equipment and personal withdrawals use retained profit. Investments add cash; transfers move a budget between funds without changing total cash.</p>
    </div>
  );
}

export default function Finance() {
  const { state, summary, register, mutate, openForm, confirmAction } = useStudio();
  const funds = summary.wallets, enabled = state.finance.enabled;
  useEffect(() => { register({
    'finance.open': () => openForm({
      title: 'Set opening available money',
      body: <><p className="hint">Split the money currently available between these funds. Do not enter old revenue totals. Existing unfulfilled-order deposits are added separately as held money.</p>
        <div className="form-grid"><Numeric name="restock" label="For ingredient restocking (₹)" /><Numeric name="operating" label="For operating costs (₹)" /><Numeric name="profit" label="Retained profit (₹)" /></div></>,
      save: f => mutate('finance.open', fdObject(f))
    }),
    'finance.entry': () => openForm({ title: 'Record money movement', body: <MoneyForm />, save: f => mutate('finance.add', fdObject(f)) }),
    'money.remove': id => confirmAction('Remove money entry', 'This takes the entry out of your funds as if it had never been recorded.', 'money.delete', { id }, true),
    'recipe.stock': () => { location.hash = 'ingredients'; }
  }); });
  const negative = enabled && ['restock', 'operating', 'profit'].some(k => funds[k] < 0);
  return (
    <>
      <PageActions>{enabled ? <Button action="finance.entry" cls="primary">New entry</Button> : <Button action="finance.open" cls="primary">Set opening balances</Button>}</PageActions>
      {negative ? <div className="warning">A fund is below zero; review the ledger and add investment or transfer funds before spending.</div> : null}
      {enabled ? (
        <Panel title="Funds">
          <Totals entries={[['Available cash', <Money value={funds.cash - funds.held} />], ['Restocking', <Money value={funds.restock} />], ['Operating', <Money value={funds.operating} />], ['Retained profit', <Money value={funds.profit} />]]} />
          <p className="hint">Customer deposits held: <Money value={funds.held} />; excluded from available cash.</p>
          <details className="versions"><summary>How funds are allocated</summary>
            <p className="muted">Paid completed orders and stall sales replenish funds using saved ingredient and production costs.</p>
            <p className="muted">Review and transfer legacy production costs from Operating if they lack an ingredient split.</p>
          </details>
        </Panel>
      ) : <div className="warning">Enter today’s available cash across the three funds; earlier transactions will not be counted again.</div>}
      <Panel title="Next purchases">
        {summary.shopping.length ? <>
          <p className="hint">Estimates share one restocking budget; confirm prices before buying.</p>
          <div className="shopping-cards">
            {summary.shopping.map(item => (
              <article className={'shopping-item ' + (item.urgent ? 'urgent' : '')} key={item.id}>
                <div className="panel-head"><h3>{item.name}</h3><Pill text={item.urgent ? 'Essential' : item.low ? 'Low stock' : 'Planned'} /></div>
                <p>Buy {amt(item.buy, item.unit)} · <Money value={item.estimate} /></p>
                <small>{amt(item.stock - item.expired, item.unit)} usable · <Quantity value={item.reserved} /> reserved</small>
                {!item.priceKnown ? <p className="negative">Record a price to budget this purchase.</p>
                  : enabled ? <>
                    <p>Within budget: {amt(item.budgetQty, item.unit)} / <Money value={item.budgetCost} /></p>
                    {item.profitNeeded ? <p className={item.urgent ? 'negative' : 'muted'}>{item.urgent ? 'Essential stock: ' : ''}<Money value={item.profitNeeded} /> beyond the restocking budget.</p> : null}
                  </> : <p>Set opening balances to calculate your budget.</p>}
                <Button action="purchase.new" id={item.id} cls="small">Record purchase</Button>
              </article>
            ))}
          </div>
        </> : <Empty title="No stock shortages" text="Review stock levels before planning your next batch." action="recipe.stock" label="Open stocks" icon="ingredients" />}
      </Panel>
      {enabled ? (
        <Panel title="Money ledger">
          {state.money.length ? <Table labels={['Entry', 'Cash', 'Restock', 'Operating', 'Profit', 'Held']} caption="Money fund movements" numeric={[1, 2, 3, 4, 5]}
            rows={state.money.slice().reverse().map(e => [
              <><strong>{e.label}</strong><small>{dateOnly(e.date)}{e.note ? ' · ' + plain(e.note) : ''}</small>{['investment', 'transfer', 'equipment', 'personal'].includes(e.kind) ? <Button action="money.remove" id={e.id} cls="text-button entry-remove">Remove</Button> : null}</>,
              ...['cash', 'restock', 'operating', 'profit', 'held'].map(k => <span className={(e.changes[k] || 0) < 0 ? 'negative' : ''}><Money value={e.changes[k]} /></span>)
            ])} /> : <Empty title="No money entries" text="Record an investment, transfer or withdrawal." action="finance.entry" label="New entry" icon="finance" />}
        </Panel>
      ) : null}
    </>
  );
}
