import { money } from './format.js';
import { Empty, Money } from './ui.jsx';
import { useStudio } from './StudioContext.jsx';

/* The monthly profit chart (bars above zero for profit, below for loss) and its table, as in the live Studio. */
export default function ProfitTrend({ from = '', to = '' }) {
  const { summary } = useStudio();
  const months = new Map();
  for (const entry of summary.ledger) {
    const date = new Date(entry.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    if ((from && date < from) || (to && date > to)) continue;
    const month = date.slice(0, 7);
    months.set(month, (months.get(month) || 0) + entry.revenue - entry.cost - entry.expense);
  }
  const rows = [...months].sort(([a], [b]) => a.localeCompare(b));
  if (!rows.length) return <Empty title="No profit history" text="Complete an order or record stall sales." action="order.new" label="New order" icon="reports" />;
  const maximum = Math.max(1, ...rows.map(([, v]) => Math.abs(v)));
  const monthLabel = m => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', year: '2-digit' });
  const baseline = 104, minimumWidth = Math.max(320, rows.length * 64);
  const description = rows.map(([m, v]) => `${monthLabel(m)}: ${money(v)}`).join('; ');
  return (
    <>
      <p className="muted">Above zero is profit; below is loss.</p>
      <div className="trend-chart" tabIndex="0" role="region" aria-label="Monthly profit chart; scroll horizontally for more months" style={{ overflowX: 'auto', maxWidth: '100%' }}>
        <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label={'Monthly profit and loss. ' + description} width="100%" height="240" style={{ display: 'block', minWidth: minimumWidth + 'px', height: '240px' }}>
          <line x1="0" x2="100%" y1="24" y2="24" className="chart-grid" />
          <line x1="0" x2="100%" y1={baseline} y2={baseline} stroke="var(--muted)" strokeWidth="1" />
          <line x1="0" x2="100%" y1="184" y2="184" className="chart-grid" />
          <text x="4" y="96">0</text>
          {rows.map(([month, value], index) => {
            const x = (((index + 0.5) / rows.length) * 100).toFixed(4), height = (Math.abs(value) / maximum) * 80, y = value >= 0 ? baseline - height : baseline;
            const label = `${monthLabel(month)} · ${value < 0 ? 'Loss' : 'Profit'} ${money(Math.abs(value))}`;
            return (
              <g key={month}>
                <g className="chart-point" tabIndex="0" role="img" aria-label={label}>
                  <title>{label}</title>
                  <rect className="chart-hit" x={((index / rows.length) * 100).toFixed(4) + '%'} y="24" width={(100 / rows.length).toFixed(4) + '%'} height="160" />
                  {value === 0 ? <circle cx={x + '%'} cy={baseline} r="2" fill="var(--muted)" />
                    : <rect x={x + '%'} y={y} width="24" height={height} rx="4" transform="translate(-12 0)" className={value < 0 ? 'chart-negative' : 'chart-positive'} />}
                  <text className="chart-value" x={x + '%'} y="16" textAnchor="middle">{label}</text>
                </g>
                <text x={x + '%'} y="212" textAnchor="middle">{monthLabel(month)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <details className="versions">
        <summary>Monthly figures</summary>
        <div className="table-wrap">
          <table role="table">
            <caption className="sr-only">Monthly profit and loss</caption>
            <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Month</th><th scope="col" role="columnheader" className="num">Profit / loss</th></tr></thead>
            <tbody role="rowgroup">{rows.map(([m, v]) => <tr role="row" key={m}><td role="cell" data-label="Month">{monthLabel(m)}</td><td role="cell" data-label="Profit / loss" className={'num ' + (v < 0 ? 'negative' : 'positive')} data-numeric="true"><Money value={v} /></td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </>
  );
}
