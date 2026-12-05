import { useStudio } from '../StudioContext.jsx';
import { Button, Empty, Icon, Metric, Money, Overdue, PageActions, Panel, Quantity } from '../ui.jsx';
import { amt, dt, money, qty } from '../format.js';
import ProfitTrend from '../ProfitTrend.jsx';

/* Overview: the figures, the next orders, the stall, low stock and the profit trend. */
export default function Overview() {
  const { state, summary } = useStudio();
  const upcoming = state.orders.filter(o => !['completed', 'cancelled'].includes(o.status)).sort((a, b) => a.due.localeCompare(b.due));
  const openStall = state.stalls.find(s => s.status === 'open');
  const stockAlerts = summary.shopping.filter(i => i.low || i.urgent);
  const leftovers = state.lots.reduce((t, lot) => t + lot.remaining, 0);
  const listCount = qty(summary.shopping.length) + ' ' + (summary.shopping.length === 1 ? 'item' : 'items') + ' on the purchase list.';

  const nextOrders = upcoming.length ? upcoming.slice(0, 5).map(order => {
    const due = new Date(order.due), hasDate = order.preferredDate !== '' && Number.isFinite(due.getTime());
    return (
      <div className="row-card" key={order.id}>
        <div className="date-tile" aria-hidden="true">
          {hasDate ? <>{due.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric' })}<small>{due.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short' })}</small></> : <Icon name="reminders" />}
        </div>
        <div className="grow">
          <strong>{order.customer}</strong>
          <p>{hasDate ? dt(order.due) + ' IST' : 'Date to confirm'}{hasDate ? <Overdue due={order.due} /> : null}</p>
          <p><Money value={order.revenue} /></p>
        </div>
        <Button action="order.view" id={order.id} cls="small" aria-label={'View order for ' + order.customer}>View</Button>
      </div>
    );
  }) : <Empty title="No upcoming orders" text="New enquiries and confirmed orders appear here." action="order.new" label="New order" icon="orders" />;

  return (
    <>
      <PageActions><Button action="order.new" cls="primary">New order</Button></PageActions>
      <div className="metrics">
        <Metric label="Profit / loss" value={money(summary.profit)} note="All time · recorded costs" feature />
        <Metric label="Sales" value={money(summary.revenue)} note="Orders and stall sales" />
        <Metric label="Orders to fulfil" value={qty(upcoming.length)} note={<>To collect: <Money value={summary.unpaid} /></>} />
        <Metric label="Ingredient stock" value={money(summary.inventory)} note="Current recorded value" />
      </div>
      {!state.ingredients.length ? <div className="warning">Add ingredients and recipes to calculate costs.</div> : null}
      <div className="grid">
        <Panel title="Next up" action={<a className="small" href="#orders">View all orders</a>}>{nextOrders}</Panel>
        <div className="overview-side">
          <Panel title="Stall">
            <div className="row-card"><div className="grow"><strong>{openStall ? openStall.name : 'No stall open'}</strong><p>{openStall ? 'Record sales as they happen.' : 'Open a stall to record sales.'}</p></div><a className="small" href="#stalls">{openStall ? 'Manage stall' : 'Open stalls'}</a></div>
            <div className="row-card"><div className="grow"><strong><Quantity value={leftovers} /> leftover units</strong><p>Stock value <Money value={summary.leftoverValue} /></p></div><a className="small" href="#stalls">Review</a></div>
          </Panel>
          <Panel title="Low stock" action={<a className="small" href="#reminders">Purchase list</a>}>
            {stockAlerts.length ? <>
              {stockAlerts.slice(0, 3).map(item => (
                <div className="row-card" key={item.id || item.name}>
                  <div className="grow"><strong>{item.name}</strong><p>{item.stock < 0 ? 'Short by ' + amt(Math.round(-item.stock * 10) / 10, item.unit) : amt(Math.round(item.stock * 10) / 10, item.unit) + ' on hand'}</p></div>
                  <span className={'pill ' + (item.urgent ? 'essential' : 'low_stock')}>{item.urgent ? 'Essential' : 'Low stock'}</span>
                </div>
              ))}
              <p className="muted">{listCount}</p>
            </> : (
              <div className="row-card"><div className="grow"><strong>{state.ingredients.length ? 'No stock alerts' : 'Stock not set up'}</strong><p>{state.ingredients.length ? listCount : 'Add ingredients before recording production.'}</p></div><a className="small" href="#ingredients">Open stocks</a></div>
            )}
          </Panel>
          <div className="checklist" aria-label="Quick links">
            <a href="#ingredients">Stocks and purchases <Icon name="ingredients" /></a>
            <a href="#recipes">Recipes and costs <Icon name="recipes" /></a>
            <a href="#products">Website products <Icon name="products" /></a>
          </div>
        </div>
      </div>
      <Panel title="Profit trend" action={<a className="small" href="#reports">View reports</a>}><ProfitTrend /></Panel>
    </>
  );
}
