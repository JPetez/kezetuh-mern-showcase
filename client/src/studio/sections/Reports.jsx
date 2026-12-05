import { Fragment, useEffect, useRef, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Field, Icon, Metric, Money, Numeric, PageActions, Panel, Quantity, Table, TextField, Totals } from '../ui.jsx';
import { dateOnly, money, pct, qty, rate, today } from '../format.js';
import { Spark, download, recipeBy, recipeKey, runLabel, stallStats, useFunding } from '../records.jsx';
import ProfitTrend from '../ProfitTrend.jsx';

/* Profit & Loss: figures for a chosen period, the sales ledger, costs, waste, price changes and per-product results. */
let period = { from: '', to: '' }; // kept while moving between pages, as the live Studio keeps it

function ExpenseForm() {
  const { state, summary } = useStudio(), funding = useFunding(state, summary, 'operating');
  return (
    <div className="form-grid">
      <Field name="category" label="Category" required />
      <Numeric name="amount" label="Amount (₹)" onInput={funding.onAmount} />
      <Field name="date" label="Date" value={today()} type="date" required />
      <TextField name="note" label="Description" />
      {funding.fields}
    </div>
  );
}

export default function Reports() {
  const { state, summary, register, mutate, openForm, confirmAction } = useStudio();
  const [range, setRange] = useState(period);
  // The date boxes are read when Apply is pressed: the Studio's date picker fills them itself.
  const fromBox = useRef(null), toBox = useRef(null);
  useEffect(() => { period = range; }, [range]);
  const day = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const inLedger = row => (!range.from || day(row.date) >= range.from) && (!range.to || day(row.date) <= range.to);
  const within = d => (!range.from || String(d).slice(0, 10) >= range.from) && (!range.to || String(d).slice(0, 10) <= range.to);

  useEffect(() => { register({
    'expense.new': () => openForm({ title: 'Record a business expense', body: <ExpenseForm />, save: f => mutate('expense.add', { ...Object.fromEntries(f.entries()), useProfit: f.has('useProfit') }) }),
    'expense.delete': id => confirmAction('Delete expense', 'Remove this expense from the business records and profit report?', 'expense.delete', { id }),
    'report.filter': () => { let from = fromBox.current.value, to = toBox.current.value; if (from && to && from > to) [from, to] = [to, from]; setRange({ from, to }); },
    'report.clear': () => setRange({ from: '', to: '' }),
    'report.csv': () => {
      const cell = v => '"' + String(v).replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"';
      const csv = [['Date', 'Type', 'Description', 'Revenue INR', 'Cost INR', 'Expense INR', 'Profit INR'],
        ...summary.ledger.filter(inLedger).map(r => [r.date, r.type, r.name, r.revenue, r.cost, r.expense, r.revenue - r.cost - r.expense])].map(r => r.map(cell).join(',')).join('\r\n');
      download(csv, 'Kezetuh-profit-loss.csv', 'text/csv');
    },
    'recipe.stock': () => { location.hash = 'ingredients'; }
  }); });

  /* ---------- the period's figures ---------- */
  const rows = summary.ledger.filter(inLedger);
  const sums = rows.reduce((t, r) => ({ revenue: t.revenue + r.revenue, cost: t.cost + r.cost, expense: t.expense + r.expense }), { revenue: 0, cost: 0, expense: 0 });
  const profit = sums.revenue - sums.cost - sums.expense;
  const gained = rows.reduce((t, r) => t + Math.max(0, r.revenue - r.cost - r.expense), 0), lost = rows.reduce((t, r) => t + Math.max(0, r.cost + r.expense - r.revenue), 0);
  const max = Math.max(1, sums.revenue, sums.cost, sums.expense, gained, lost);
  const contributions = summary.profitability || [];
  const expenses = state.expenses.filter(e => !e.sourceLotId && !e.voided);

  /* ---------- production, waste and prices ---------- */
  const runs = state.productionRuns.filter(r => r.status === 'completed' && within(r.completedAt));
  const groups = new Map();
  for (const r of runs) { const k = recipeKey(r.productId, r.size, r.option); groups.set(k, [...(groups.get(k) || []), r]); }
  const productionCost = runs.reduce((n, r) => n + (r.costSnapshot?.batchCost || 0), 0);
  const outputWaste = runs.reduce((n, r) => n + (r.costSnapshot?.batchCost || 0) * (r.actualYield === 0 ? 1 : r.wastage / Math.max(1, (r.actualYield || 0) + r.wastage)), 0);
  const ingredientWaste = -state.stockMovements.filter(m => within(m.date) && m.qty < 0 && ['batch.discard', 'stock.adjust'].includes(m.type)).reduce((n, m) => n + m.value, 0);
  const stallWaste = state.stalls.filter(s => s.status !== 'void' && within(s.date)).reduce((n, s) => n + s.items.reduce((t, l) => t + l.waste * l.unitCost, 0), 0);
  const leftoverWaste = state.expenses.filter(e => e.sourceLotId && !e.voided && within(e.date)).reduce((n, e) => n + e.amount, 0);
  const waste = outputWaste + ingredientWaste + stallWaste + leftoverWaste;
  const inflation = state.ingredients.flatMap(i => {
    const p = state.purchases.filter(p => p.ingredientId === i.id && within(p.date)).sort((a, b) => a.date.localeCompare(b.date));
    if (p.length < 2) return [];
    const first = p[0].cost / p[0].qty, last = p.at(-1).cost / p.at(-1).qty, delta = last - first;
    const impacts = state.recipes.filter(r => r.version === 'default' && !r.inactive).flatMap(r => {
      const u = summary.recipeDetails[r.id].ingredients.find(u => u.ingredientId === i.id);
      return u ? [runLabel(state, r) + ': ' + money((u.qty / r.yield) * delta) + '/unit'] : [];
    });
    return [{ i, first, last, delta, impacts }];
  });
  const perf = new Map();
  for (const r of runs) {
    const k = r.recipeId || 'legacy', p = perf.get(k) || { r, units: 0, expected: 0, cost: 0, count: 0 };
    p.units += r.actualYield || 0; p.expected += r.expectedYield; p.cost += r.costSnapshot?.batchCost || 0; p.count++;
    perf.set(k, p);
  }
  const periodStalls = state.stalls.filter(s => s.status !== 'void' && within(s.date));
  const noRuns = <div className="empty"><Icon name="production" /><h3>No completed runs</h3><p>Complete production to see costs and yield.</p><a className="primary" href="#production">Open production</a></div>;

  return (
    <>
      <PageActions><div className="actions"><Button action="expense.new" cls="primary">New expense</Button>{' '}<Button action="report.csv">Export CSV</Button><a href="/api/admin/export" className="secondary">Backup records</a></div></PageActions>
      <div className="filterbar" role="group" aria-label="Report date range">
        <div key={'f' + range.from}><label htmlFor="report-from">From</label><input type="date" id="report-from" ref={fromBox} defaultValue={range.from} /></div>
        <div key={'t' + range.to}><label htmlFor="report-to">To</label><input type="date" id="report-to" ref={toBox} defaultValue={range.to} /></div>
        <Button action="report.filter">Apply dates</Button><Button action="report.clear">All time</Button>
      </div>
      <div className="metrics">
        <Metric label="Profit / loss" value={money(profit)} note="Recorded costs · before tax" feature />
        <Metric label="Sales" value={money(sums.revenue)} note="Completed orders and stalls" />
        <Metric label="Cost of sales" value={money(sums.cost)} note="Saved production costs" />
        <Metric label="Expenses and waste" value={money(sums.expense)} note="Excludes stock purchases" />
      </div>
      <Panel title="Profit trend"><ProfitTrend from={range.from} to={range.to} /></Panel>
      <Panel title="Sales ledger">
        {rows.length ? <Table labels={['Entry', 'Date', 'Revenue', 'Cost', 'Expense', 'Profit']} caption="Sales in selected period" numeric={[2, 3, 4, 5]}
          rows={rows.slice().reverse().map(r => [<><strong>{r.type}</strong><small>{r.name}</small></>, dateOnly(r.date), <Money value={r.revenue} />, <Money value={r.cost} />, <Money value={r.expense} />, <Money value={r.revenue - r.cost - r.expense} />])} />
          : <Empty title="No sales in this period" text="Completed orders and stall sales appear here." action="report.clear" label="Show all time" icon="reports" />}
      </Panel>
      <div className="grid">
        <Panel title="Sales and costs">
          <div className="report-bars">
            {[['Sales', sums.revenue, ''], ['Cost', sums.cost, 'cost'], ['Expenses', sums.expense, 'cost'], ['Profit', gained, 'profit'], ['Loss', lost, 'loss']].map(([label, value, tone]) => (
              <div className="bar-row" key={label}><span>{label}</span><div className="bar"><i className={tone} style={{ width: (Math.abs(value) / max) * 100 + '%' }}></i></div>
                <strong className={tone === 'loss' && value > 0 ? 'negative' : tone === 'profit' && value > 0 ? 'positive' : undefined}><Money value={value} /></strong></div>
            ))}
          </div>
        </Panel>
        <Panel title="Stock and cash">
          {[['Ingredient inventory', summary.inventory], ['Finished leftovers', summary.leftoverValue], ['All-time purchases', summary.purchases]].map(([label, value]) => (
            <div className="row-card" key={label}><span className="grow">{label}</span><strong><Money value={value} /></strong></div>
          ))}
          <p className="muted">Current balances; unaffected by the date filter.</p>
        </Panel>
      </div>
      <Panel title="Other expenses">
        {expenses.length ? <Table labels={['Expense', 'Date', 'Amount', 'Actions']} caption="All other business expenses" numeric={[2]}
          rows={expenses.slice().reverse().map(e => [<><strong>{e.category}</strong><small>{e.note}</small></>, dateOnly(e.date), <Money value={e.amount} />, <div className="actions"><Button action="expense.delete" id={e.id} cls="text-button">Remove</Button></div>])} />
          : <Empty title="No other expenses" text="Record costs not already included in orders or stalls." action="expense.new" label="New expense" icon="finance" />}
      </Panel>
      <Panel title="Product contribution">
        <p className="muted">All time; shared business expenses are included in overall profit.</p>
        {contributions.length ? <Table labels={['Product / size', 'Units sold', 'Revenue', 'Cost', 'Contribution']} caption="All-time product contribution" numeric={[1, 2, 3, 4]}
          rows={contributions.map(c => [<><strong>{c.name}</strong><small>{c.sizeLabel}</small></>, <Quantity value={c.qty} />, <Money value={c.revenue} />, <Money value={c.cost} />, <span className={c.profit < 0 ? 'negative' : 'positive'}><Money value={c.profit} /></span>])} />
          : <Empty title="No completed sales" text="Complete an order or record stall sales." action="order.new" label="New order" icon="reports" />}
      </Panel>
      <Panel title="Production exports">
        <div className="actions"><a className="secondary" href="/api/admin/export.csv?kind=runs">Production runs CSV</a><a className="secondary" href="/api/admin/export.csv?kind=movements">Stock movements CSV</a></div>
      </Panel>
      <Panel title="Unit cost over time">
        {groups.size ? [...groups.values()].map(group => {
          group.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
          return (
            <div className="row-card" key={group[0].id}><div className="grow"><strong>{runLabel(state, group[0])}</strong>
              <Spark values={group.map(r => r.costSnapshot?.unitCost || 0)} label="Actual production cost per usable unit" />
              <p>{group.map((r, i) => <Fragment key={r.id}>{i ? ' · ' : ''}{dateOnly(r.completedAt)}: {r.costSnapshot?.unitCost === null ? 'No usable yield' : <Money value={r.costSnapshot?.unitCost} />}</Fragment>)}</p>
            </div></div>
          );
        }) : noRuns}
      </Panel>
      <Panel title="Yield variance">
        {runs.length ? <Table labels={['Run', 'Expected', 'Actual usable', 'Variance', 'Cost / unit']} caption="Production yield variance, worst first" numeric={[1, 2, 3, 4]}
          rows={runs.slice().sort((a, b) => a.actualYield / a.expectedYield - b.actualYield / b.expectedYield).map(r => [
            <Button action="run.view" id={r.id} cls="text-button plain-case">{runLabel(state, r)}</Button>, <Quantity value={r.expectedYield} />, <Quantity value={r.actualYield} />,
            pct(((r.actualYield - r.expectedYield) / r.expectedYield) * 100), r.costSnapshot?.unitCost === null ? 'No usable output' : <Money value={r.costSnapshot?.unitCost} />
          ])} /> : noRuns}
      </Panel>
      <Panel title="Waste in selected period">
        <Totals entries={[['Total waste', <Money value={waste} />], ['Production output', <Money value={outputWaste} />], ['Ingredients', <Money value={ingredientWaste} />], ['Stalls and leftovers', <Money value={stallWaste + leftoverWaste} />]]} />
        <p className="muted">{productionCost ? qty((waste / productionCost) * 100) + '% of production cost.' : 'No production cost in this period.'}</p>
        <p className="hint">Waste is already included in recorded costs; this report does not deduct it again.</p>
      </Panel>
      <Panel title="Ingredient price changes">
        {inflation.length ? <Table labels={['Ingredient', 'First / latest price', 'Change', 'Product impact']} caption="Ingredient price changes in selected period" numeric={[1, 2]}
          rows={inflation.map(x => [x.i.name, <><span className="money fit-number">{rate(x.first)}</span> / <span className="money fit-number">{rate(x.last)}</span></>,
            x.first ? <><Quantity value={(x.delta / x.first) * 100} />%</> : 'New price', x.impacts.map((t, i) => <span key={i}>{i ? <br /> : null}{t}</span>)])} />
          : <Empty title="Not enough price history" text="Record two purchases per ingredient to compare prices." action="recipe.stock" label="Open stocks" icon="ingredients" />}
      </Panel>
      <Panel title="Recipe performance">
        {perf.size ? <Table labels={['Family / version', 'Runs', 'Expected / actual', 'Cost / usable unit', 'Yield']} caption="Recipe version performance" numeric={[1, 2, 3, 4]}
          rows={[...perf.values()].map(x => [<><strong>{runLabel(state, x.r)}</strong><small>{x.r.recipeSnapshot?.version || recipeBy(state, x.r.recipeId)?.version || 'Imported'}</small></>,
            <Quantity value={x.count} />, <><Quantity value={x.expected} /> / <Quantity value={x.units} /></>, x.units ? <Money value={x.cost / x.units} /> : 'No usable output', <><Quantity value={(x.units / x.expected) * 100} />%</>])} />
          : noRuns}
      </Panel>
      <Panel title="Stall profitability">
        {periodStalls.length ? <>
          <p className="hint">Unsold value remains inventory until sold or discarded.</p>
          <Table labels={['Stall', 'Revenue', 'Sold cost', 'Waste', 'Expenses', 'Unsold value', 'After unsold exposure']} caption="Stalls in selected period" numeric={[1, 2, 3, 4, 5, 6]}
            rows={periodStalls.map(st => {
              const s = stallStats(st), unsold = st.items.reduce((n, l) => n + Math.max(0, l.qty - l.sold - l.waste) * l.unitCost, 0), w = st.items.reduce((n, l) => n + l.waste * l.unitCost, 0);
              return [st.name, <Money value={s.revenue} />, <Money value={s.cost} />, <Money value={w} />, <Money value={st.fee + st.transport + st.other} />, <Money value={unsold} />, <Money value={s.revenue - s.cost - s.expense - unsold} />];
            })} />
        </> : <Empty title="No stalls in this period" text="Choose another date range or record a stall." action="stall.new" label="New stall" icon="stalls" />}
      </Panel>
      <Panel title="Re-price alerts">
        {summary.reprice.length ? <>
          <Table labels={['Product', 'Baseline margin', 'Current margin', 'Current cost']} caption="Current menu margin alerts" numeric={[1, 2, 3]}
            rows={summary.reprice.map(x => [runLabel(state, x), <><Quantity value={x.baseline} />%</>, <span className="negative"><Quantity value={x.margin} />%</span>, <Money value={x.cost} />])} />
          <p className="hint">A margin drop over 5 percentage points triggers an alert; changing the selling price resets its baseline.</p>
        </> : <Empty title="No re-price alerts" text="Current margins have no flagged drops." action="recipe.stock" label="Review stocks" icon="reports" />}
      </Panel>
    </>
  );
}
