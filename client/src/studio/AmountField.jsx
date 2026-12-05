import { useRef, useState } from 'react';

/* An amount typed in g or kg (ml or l, or pieces): the saved value is always the small unit, and 1000 g or more
   is shown as kg once the box is left (live Studio's amountField/wireAmounts). */
const bigUnit = { g: 'kg', ml: 'l' };
const unitsFor = unit => bigUnit[unit] ? [[unit, 1], [bigUnit[unit], 1000]] : [[unit === 'each' ? 'pieces' : unit, 1]];
const shownFor = (base, unit) => { const big = unitsFor(unit).length > 1 && base >= 1000; return { shown: String(Number((base / (big ? 1000 : 1)).toFixed(6))), factor: big ? 1000 : 1 }; };

export function useAmount(value, unit) {
  const [base, setBase] = useState(Number(value) || 0);
  const [view, setView] = useState(() => shownFor(Number(value) || 0, unit));
  return { base, setBase, view, setView, reset: (b, u) => { setBase(b); setView(shownFor(b, u)); } };
}

export default function AmountField({ name, label, unit, amount, full = false, onAmount }) {
  const { base, setBase, view, setView } = amount;
  const keep = (shown, factor) => { const b = Math.round((Number(shown) || 0) * factor * 1e6) / 1e6; setBase(b); onAmount?.(b); return b; };
  const tidy = (shown, factor) => { const b = keep(shown, factor); if (factor === 1 && unitsFor(unit).length > 1 && b >= 1000) setView(shownFor(b, unit)); };
  return (
    <div className={full ? 'full' : ''}>
      <label htmlFor={'a-' + name}>{label}</label>
      <div className="amount-field" data-unit={unit}>
        <input id={'a-' + name} className="amount-value" type="number" min="0" step="any" inputMode="decimal" required value={view.shown}
          onChange={e => { setView(v => ({ ...v, shown: e.target.value })); keep(e.target.value, view.factor); }} onBlur={() => tidy(view.shown, view.factor)} />
        <select className="amount-unit" aria-label={label + ' unit'} data-kz-inline value={String(view.factor)}
          onChange={e => { const f = Number(e.target.value); setView(v => ({ ...v, factor: f })); tidy(view.shown, f); }}>
          {unitsFor(unit).map(([n, f]) => <option key={f} value={f}>{n}</option>)}
        </select>
        <input type="hidden" name={name} value={base} />
      </div>
    </div>
  );
}

/* A quantity in g or kg beside its hidden saved value (the live Studio's qty-pair). */
export function QtyPair({ unit, value, onChange, cls = 'recipe-qty', min = '0', label = 'Quantity', realLabel }) {
  const units = ({ g: 'kg', ml: 'l' })[unit] ? [[unit, 1], [({ g: 'kg', ml: 'l' })[unit], 1000]] : [[unit === 'each' ? 'pieces' : unit, 1]];
  const view = (v, keepFactor) => { const a = Number(v) || 0, f = keepFactor ?? (units.length > 1 && a >= 1000 ? 1000 : 1); return { shown: v === '' ? '' : String(Number((a / f).toFixed(6))), factor: f }; };
  const [s, setS] = useState(() => view(value));
  const last = useRef({ value, unit });
  // A new unit, or an amount changed from outside (scaling, Omit): show it afresh.
  if (last.current.unit !== unit || String(last.current.value) !== String(value)) { last.current = { value, unit }; const next = view(value); if (next.shown !== s.shown || next.factor !== s.factor) setS(next); }
  const write = (shown, factor) => { const v = shown === '' ? '' : String(Math.round(Number(shown) * factor * 1e6) / 1e6); last.current.value = v; onChange(v); return v; };
  const tidy = (shown, factor) => { const v = write(shown, factor); if (factor === 1 && units.length > 1 && Number(v) >= 1000) setS(view(v)); };
  return (
    <span className="qty-pair">
      <input type="number" className={cls + ' qty-real'} step="any" min={min} required tabIndex="-1" aria-hidden="true" aria-label={realLabel} value={value} readOnly />
      <input className="qty-shown" type="number" min="0" step="any" inputMode="decimal" required aria-label={label} value={s.shown}
        onChange={e => { setS(x => ({ ...x, shown: e.target.value })); write(e.target.value, s.factor); }} onBlur={() => tidy(s.shown, s.factor)} />
      <select className="qty-unit" aria-label="Unit" data-kz-inline value={String(s.factor)} onChange={e => { const f = Number(e.target.value); setS(x => ({ ...x, factor: f })); tidy(s.shown, f); }}>
        {units.map(([n, f]) => <option key={f} value={f}>{n}</option>)}
      </select>
    </span>
  );
}

