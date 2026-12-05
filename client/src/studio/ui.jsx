import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import { money, qty } from './format.js';
import { useStudio } from './StudioContext.jsx';

/* The Studio's building blocks, written once as components. Each produces exactly the markup the live
   Studio's string helpers produce (panel, metric, studioTable, studioEmpty…), so its stylesheet applies unchanged. */
const ICONS = new Set(['menu', 'close', 'refresh', 'bell', 'bell-off', 'external', 'overview', 'orders', 'stalls', 'production', 'recipes', 'ingredients', 'products', 'reports', 'finance', 'history', 'reminders', 'offers', 'empty']);
export const Icon = ({ name }) => <svg className="ui-icon" aria-hidden="true" focusable="false"><use href={'#ui-' + (ICONS.has(name) ? name : 'empty')}></use></svg>;

/* A button that runs a Studio action (data-action / data-id are kept, as the live Studio has them). */
export function Button({ children, action, id = '', cls = 'secondary', ...rest }) {
  const { act } = useStudio();
  return <button type="button" className={cls} data-action={action} data-id={id} onClick={e => act(action, id, e.currentTarget)} {...rest}>{children}</button>;
}
export const Panel = ({ title, action = null, children }) => (
  <section className="panel"><div className="panel-head"><h2>{title}</h2>{action}</div>{children}</section>
);
export const Metric = ({ label, value, note = '', feature = false }) => (
  <div className={'metric ' + (feature ? 'feature' : '')}><span className="label">{label}</span><strong>{value}</strong><small>{typeof note === 'string' ? note.replaceAll(' · ', ' · ') : note}</small></div>
);
export const Money = ({ value }) => <span className="money fit-number">{money(value)}</span>;
export const Quantity = ({ value }) => <span className="quantity fit-number">{qty(value)}</span>;
export const Intro = ({ text, children }) => <div className="intro"><p>{text}</p>{children}</div>;
export const Pill = ({ text }) => (
  <span className={'pill ' + String(text).toLowerCase().replaceAll(' ', '_')}>
    {text === 'ready' ? 'Ready to fulfil' : String(text).charAt(0).toUpperCase() + String(text).slice(1).replaceAll('_', ' ')}
  </span>
);
export const Empty = ({ title, text, action, label, icon = 'empty' }) => (
  <div className="empty"><Icon name={icon} /><h3>{title}</h3><p>{text}</p>{action ? <Button action={action} cls="primary">{label}</Button> : null}</div>
);
export const Totals = ({ entries }) => <div className="stall-totals">{entries.map(([label, value], i) => <span key={i}>{label}<b>{value}</b></span>)}</div>;

/* A table: column labels carried onto each cell (data-label) for the phone card layout, as improveTables() does. */
export function Table({ labels, rows, caption, numeric = [] }) {
  return (
    <div className="table-wrap">
      <table role="table">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup"><tr role="row">{labels.map((l, i) => <th key={i} scope="col" role="columnheader" className={numeric.includes(i) ? 'num' : undefined}>{l}</th>)}</tr></thead>
        <tbody role="rowgroup">
          {rows.map((cells, r) => (
            <tr role="row" key={r}>{cells.map((cell, i) => (
              <td key={i} role="cell" data-label={labels[i] || ''} {...(numeric.includes(i) ? { className: 'num', 'data-numeric': 'true' } : {})}>{cell}</td>
            ))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* The buttons at the top right of a page (New order, New reminder…), placed in the header like the live Studio. */
export function PageActions({ children }) {
  const el = document.getElementById('page-actions');
  return el ? createPortal(children, el) : null;
}

/* An order's due date in the past, while it is still open. */
export const Overdue = ({ due, open = true }) => open && due && new Date(due) < new Date() ? <> · <b className="overdue">Overdue</b></> : null;

/* Form fields, as the live Studio's field(), selectField() and textField(). "(g)" "(ml)" "(each)" in a label are set as units. */
const unitLabel = label => String(label).split(/\((g|ml|each)\)/).map((part, i) => i % 2 ? <Fragment key={i}>(<span className="unit">{part}</span>)</Fragment> : part);
export const Field = ({ name, label, value = '', type = 'text', full = false, ...rest }) => (
  <div className={full ? 'full' : ''}><label htmlFor={'f-' + name}>{unitLabel(label)}</label><input id={'f-' + name} name={name} type={type} defaultValue={value} {...rest} /></div>
);
export const SelectField = ({ name, label, children, full = false, ...rest }) => (
  <div className={full ? 'full' : ''}><label htmlFor={'f-' + name}>{label}</label><select id={'f-' + name} name={name} {...rest}>{children}</select></div>
);
export const TextField = ({ name, label, value = '' }) => (
  <div className="full"><label htmlFor={'f-' + name}>{label}</label><textarea id={'f-' + name} name={name} defaultValue={value}></textarea></div>
);
/* A money or amount box: 0 or more, to the paisa unless a step is given, always required (live Studio's numeric()). */
export const Numeric = ({ name, label, value = 0, step = '0.01', ...rest }) => <Field name={name} label={label} value={value} type="number" min="0" step={step} required {...rest} />;

/* A table described by columns ({ label, numeric }), as the live studioDataTable(). */
export const DataTable = ({ columns, rows, caption }) => (
  <div className="table-wrap"><table role="table"><caption className="sr-only">{caption}</caption>
    <thead role="rowgroup"><tr role="row">{columns.map(c => <th key={c.label} scope="col" role="columnheader" className={c.numeric ? 'num' : undefined}>{c.label}</th>)}</tr></thead>
    <tbody role="rowgroup">{rows.map((cells, r) => <tr role="row" key={r}>{cells.map((cell, i) => <td key={i} role="cell" data-label={columns[i].label} {...(columns[i].numeric ? { className: 'num', 'data-numeric': 'true' } : {})}>{cell}</td>)}</tr>)}</tbody>
  </table></div>
);
/* A plain table (the live table() helper), with labels on its cells for phones. */
export const PlainTable = ({ heads, rows }) => (
  <div className="table-wrap"><table><thead><tr>{heads.map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((cells, r) => <tr key={r}>{cells.map((c, i) => <td key={i} data-label={heads[i]}>{c}</td>)}</tr>)}</tbody></table></div>
);
