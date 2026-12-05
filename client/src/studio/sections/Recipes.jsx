import { useEffect, useRef, useState } from 'react';
import { useStudio } from '../StudioContext.jsx';
import { Button, DataTable, Empty, Icon, Money, PageActions, Panel, Pill, PlainTable, Quantity } from '../ui.jsx';
import { amt, dateOnly, money, qty } from '../format.js';
import { iby, pby, recipeBy, recipeKey, savedRecipe, versionLabel } from '../records.jsx';
import { buildOption, optionControls, optionParts } from '../LineEditor.jsx';
import { QtyPair } from '../AmountField.jsx';

/* Recipes & Costs: each product size's recipe, its cost per unit and its versions. */
const stockRule = 'Saving or editing a recipe never touches stock. Only confirmed production moves ingredient stock; purchases, returns and stock corrections have their own movement entries.';
const bigUnit = { g: 'kg', ml: 'l' };
const overheadKeys = ['packaging', 'labour', 'electricity', 'gas', 'other'];

/* Cost per unit: ingredients (or a sub-recipe's cost) for the batch over its yield, plus overheads per unit. */
export const calcRecipe = (state, summary, r) => (r.items || []).reduce((n, l) => n + l.qty * (l.recipeId ? summary.recipeDetails?.[l.recipeId]?.cost || 0 : iby(state, l.ingredientId)?.unitCost || 0), 0) / (Number(r.yield) || 1)
  + overheadKeys.reduce((n, k) => n + Number(r[k] || 0), 0);

const fromRecipe = r => ({
  productId: r.productId, size: Number(r.size) || 0, option: r.option || '', yield: r.yield || 1,
  items: (r.items || []).map(l => ({ ...l, qty: String(l.qty ?? 1) })),
  packaging: r.packaging || 0, labour: r.labour || 0, electricity: r.electricity || 0, gas: r.gas || 0, other: r.other || 0, note: r.note || '', id: r.id
});

/* The recipe editor. `formRef` hands the current draft to the save. */
function RecipeForm({ start, formRef, onSelection }) {
  const { state, summary, retitle } = useStudio();
  const drafts = useRef(new Map());
  const [r, setR] = useState(() => fromRecipe(start));
  formRef.current = r;
  const p = pby(state, r.productId), existing = !!r.id;
  useEffect(() => { retitle(existing ? 'Recipe & costs' : 'Create default recipe'); }, [existing]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = patch => setR(x => ({ ...x, ...patch }));
  /* Another product, size or option: keep this draft, then open that selection's draft, saved recipe or a new one. */
  const select = (productId, size, option) => {
    drafts.current.set(recipeKey(r.productId, r.size, r.option), r);
    const next = drafts.current.get(recipeKey(productId, size, option)) || savedRecipe(state, productId, size, option) || { productId, size, option, items: [], yield: 1 };
    setR(fromRecipe(next));
    onSelection?.();
  };
  const parts = optionParts(p, r.option || '');
  const pick = (cls, list, value, label, key) => (
    <select className={cls} aria-label={label} value={value} onChange={e => setOpt(key, e.target.value)}>
      {(list.includes(value) ? list : [...list, value]).map(v => <option key={v} value={v}>{v}</option>)}
    </select>
  );
  const setOpt = (key, value) => { const v = buildOption(p, { ...parts, [key]: value }, { size: r.size }); select(r.productId, r.size, v === 'Regular' ? '' : v); };
  const optionUi = optionControls(p, parts, pick, setOpt);
  const itemRate = l => l.recipeId ? summary.recipeDetails?.[l.recipeId]?.cost || 0 : iby(state, l.ingredientId)?.unitCost || 0;
  const ingredients = r.items.reduce((n, l) => n + Number(l.qty || 0) * itemRate(l), 0);
  const yieldQty = Number(r.yield) || 1, overheads = overheadKeys.reduce((n, k) => n + Number(r[k] || 0), 0);
  const batch = ingredients + overheads * yieldQty, cost = batch / yieldQty, price = p?.prices[r.size] || 0;
  const num = (name, label) => <div><label htmlFor={'f-' + name}>{label}</label><input id={'f-' + name} name={name} type="number" min="0" step="0.01" required value={r[name]} onChange={e => set({ [name]: e.target.value })} /></div>;
  const setItem = (k, patch) => set({ items: r.items.map((l, j) => j === k ? { ...l, ...patch } : l) });

  return (
    <>
      <p className="hint">{stockRule}</p>
      <div className="form-grid">
        <div><label htmlFor="f-productId">Product</label><select id="f-productId" name="productId" value={r.productId} onChange={e => select(e.target.value, 0, '')}>
          {state.products.map(x => <option key={x.id} value={x.id}>{x.name} · {x.category}</option>)}</select></div>
        <div><label htmlFor="f-size">Selling size</label><select id="f-size" name="size" value={r.size} onChange={e => {
          const size = Number(e.target.value), option = window.KezetuhChoices.isMix(p) ? r.option.split(' · ')[0] : r.option;
          select(r.productId, size, option);
        }}>{(p?.sizes || []).map((s, i) => <option key={i} value={i}>{s}</option>)}</select></div>
        <div className="full" id="recipe-option-cell" hidden={!optionUi}>
          <label>Recipe option</label><input type="hidden" id="f-option" name="option" value={r.option} />
          <div className="line-option-ui" id="recipe-option-ui">{optionUi}</div>
          <p className="field-note">Each option keeps its own recipe and is used for matching orders.</p>
        </div>
        <div><label htmlFor="f-yield">Makes (units)</label><input id="f-yield" name="yield" type="number" min="0" step="any" required value={r.yield} onChange={e => set({ yield: e.target.value })} /></div>
        <div className="full">
          <h3>Batch ingredients</h3>
          {!state.ingredients.length ? <div className="warning">No ingredients in stock yet — add them on Stock & purchases first. <Button action="recipe.stock" cls="small">Go to Stock & purchases</Button></div> : null}
          <div id="recipe-lines">
            {r.items.map((l, k) => {
              const i = iby(state, l.ingredientId), c = Number(l.qty || 0) * itemRate(l), sub = l.recipeId && recipeBy(state, l.recipeId);
              return (
                <div className="line-row recipe-row" key={k}>
                  {l.recipeId ? <><input type="hidden" className="recipe-reference" value={l.recipeId} /><div><label>Sub-recipe</label><strong>{pby(state, sub?.productId)?.name} · {sub?.version}</strong></div></>
                    : <div><label>Ingredient</label><select className="recipe-ingredient" value={l.ingredientId} onChange={e => setItem(k, { ingredientId: e.target.value })}>
                      {state.ingredients.map(x => <option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}</select></div>}
                  <div><label>Batch quantity</label>
                    {l.recipeId ? <input type="number" className="recipe-qty" step="any" min=".001" required value={l.qty} onChange={e => setItem(k, { qty: e.target.value })} />
                      : <QtyPair cls="recipe-qty" min=".001" unit={i?.unit || 'g'} value={l.qty} onChange={v => setItem(k, { qty: v })} />}
                  </div>
                  <div className="recipe-line-cost"><strong>{money(c)}</strong><small>{i ? 'On hand: ' + amt(i.stock, i.unit) : 'Sub-recipe cost / unit'}</small>{i && Number(l.qty) > i.stock ? <Pill text="low stock" /> : null}</div>
                  <button type="button" className="small remove-line" aria-label="Remove ingredient" title="Remove ingredient" onClick={() => set({ items: r.items.filter((_, j) => j !== k) })}><Icon name="close" /></button>
                </div>
              );
            })}
          </div>
          {state.ingredients.length ? <button type="button" className="secondary" data-action="form.ingredient" onClick={() => set({ items: [...r.items, { ingredientId: state.ingredients[0].id, qty: '1' }] })}>+ Ingredient</button> : null}
        </div>
        {num('packaging', 'Packaging per unit (₹)')}{num('labour', 'Labour per unit (₹)')}
        <details className="versions full" open={!!(r.electricity || r.gas || r.other || r.note) || undefined}>
          <summary>More options</summary>
          <div className="form-grid">{num('electricity', 'Electricity per unit (₹)')}{num('gas', 'Gas per unit (₹)')}{num('other', 'Other cost per unit (₹)')}
            <div className="full"><label htmlFor="f-note">Note about this recipe</label><textarea id="f-note" name="note" value={r.note} onChange={e => set({ note: e.target.value })}></textarea></div></div>
        </details>
        {existing ? <div className="warning full"><strong>This changes the default for all future production. Save as a new version instead?</strong>
          <div><label htmlFor="f-saveMode">Save choice</label><select id="f-saveMode" name="saveMode"><option value="mod">Save as a new version</option><option value="default">Confirm change to default for future production</option></select></div></div> : null}
        <div className="full recipe-totals" id="recipe-result" aria-live="polite">
          <div className="totals-grid">
            <span>Ingredients <b>{money(ingredients)}</b></span><span>Overheads / batch <b>{money(overheads * yieldQty)}</b></span><span>Batch cost <b>{money(batch)}</b></span>
            <span>Cost / unit <b>{money(cost)}</b></span><span>Selling price <b>{money(price)}</b></span><span>Profit / unit <b>{money(price - cost)}</b></span>
            <span>Margin <b>{qty(price ? ((price - cost) / price) * 100 : 0)}%</b></span>
          </div>
        </div>
      </div>
    </>
  );
}

/* Two versions side by side, per selling unit so different batch sizes compare fairly. */
function Compare({ family }) {
  const { state, summary } = useStudio();
  const rows = state.recipes.filter(r => r.familyId === family);
  const [a, setA] = useState(rows[0].id), [b, setB] = useState(rows.at(-1).id);
  const ra = recipeBy(state, a), rb = recipeBy(state, b), da = summary.recipeDetails[ra.id], db = summary.recipeDetails[rb.id];
  const ids = [...new Set([...da.ingredients, ...db.ingredients].map(u => u.ingredientId))];
  const opts = rows.map(r => <option key={r.id} value={r.id}>{versionLabel(r)} · {dateOnly(r.createdAt)}</option>);
  return (
    <>
      <div className="form-grid">
        <div><label htmlFor="f-compareA">First version</label><select id="f-compareA" name="compareA" value={a} onChange={e => setA(e.target.value)}>{opts}</select></div>
        <div><label htmlFor="f-compareB">Second version</label><select id="f-compareB" name="compareB" value={b} onChange={e => setB(e.target.value)}>{opts}</select></div>
      </div>
      <div id="version-diff">
        <p>Ingredient quantities per selling unit, so different batch yields remain comparable.</p>
        <PlainTable heads={['Ingredient', 'First / unit', 'Second / unit', 'Difference']} rows={ids.map(id => {
          const qa = (da.ingredients.find(u => u.ingredientId === id)?.qty || 0) / ra.yield, qb = (db.ingredients.find(u => u.ingredientId === id)?.qty || 0) / rb.yield;
          return [iby(state, id).name, qty(qa), qty(qb), qty(qb - qa) + ' ' + iby(state, id).unit];
        })} />
        <p>Cost / unit: {money(da.cost)} → {money(db.cost)}. Difference: <strong>{money(db.cost - da.cost)}</strong>.</p>
      </div>
    </>
  );
}

export default function Recipes() {
  const { state, summary, costs, register, mutate, openForm, confirmAction, handoff } = useStudio();
  const openRecipe = (r, afterSave) => {
    const formRef = { current: null };
    const existing = !!r.id;
    openForm({
      title: existing ? 'Recipe & costs' : 'Create default recipe',
      body: <RecipeForm start={r} formRef={formRef} />,
      save: async f => {
        const d = formRef.current;
        const payload = { productId: d.productId, size: Number(d.size), option: d.option, yield: d.yield, packaging: d.packaging, labour: d.labour, electricity: d.electricity, gas: d.gas, other: d.other, note: d.note,
          items: d.items.map(l => ({ ...(l.recipeId ? { recipeId: l.recipeId } : { ingredientId: l.ingredientId }), qty: Number(l.qty) })), confirmDefault: f.get('saveMode') === 'default' };
        await mutate(d.id && f.get('saveMode') !== 'default' ? 'recipe.version.create' : 'recipe.save', payload);
        afterSave?.();
      }
    });
  };
  useEffect(() => { register({
    'recipe.new': () => { const pid = state.products[0].id; openRecipe(savedRecipe(state, pid, 0) || { productId: pid, size: 0 }); },
    'recipe.edit': id => openRecipe(recipeBy(state, id)),
    'recipe.stock': () => { location.hash = 'ingredients'; },
    'version.promote': id => confirmAction('Set as default', 'Use this recipe for all future production? The previous default will remain as an inactive version.', 'recipe.version.promote', { id }),
    'version.compare': family => openForm({ title: 'Compare recipe versions', save: null, body: <Compare family={family} /> }),
    'recipe.remove': id => confirmAction('Remove recipe', 'This removes the recipe and all of its versions. It is only possible for a recipe that has never been used in production. The removal is noted in Change history.', 'recipe.delete', { id }, true)
  }); });

  /* From "Recipe required": create it, then go back to where the batch or order was started. */
  useEffect(() => {
    const m = handoff.current.recipe;
    if (!m) return;
    handoff.current.recipe = null;
    openRecipe({ productId: m.productId, size: Number(m.size) || 0, option: m.option || '', yield: 1, items: [] }, () => { if (m.from) location.hash = m.from; });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const families = [...new Set(state.recipes.map(r => r.familyId || r.id))];
  if (!families.length) return <><PageActions><Button action="recipe.new" cls="primary">New recipe</Button></PageActions>
    <Panel title="Recipes"><Empty title="No recipes yet" text="Add ingredients in Stocks, then create a reusable recipe." action="recipe.new" label="New recipe" icon="recipes" /></Panel></>;
  const columns = [{ label: 'Version' }, { label: 'Created' }, { label: 'Batch yield', numeric: true }, { label: 'Cost / unit', numeric: true }, { label: 'Source' }, { label: 'Actions' }];
  const row = r => [
    <><strong>{versionLabel(r)}</strong>{' '}{r.locked ? <Pill text="locked" /> : null}<small>{r.note}</small></>,
    dateOnly(r.createdAt), <Quantity value={r.yield} />, <Money value={costs[r.id] ?? calcRecipe(state, summary, r)} />,
    r.createdFrom?.runId ? <Button action="run.view" id={r.createdFrom.runId} cls="small">View run</Button> : 'Recipe editor',
    <div className="actions">{' '}<Button action="recipe.edit" id={r.id} cls="small">Edit / calculate</Button>{' '}{r.version !== 'default' ? <Button action="version.promote" id={r.id} cls="small">Set as default</Button> : null}{' '}</div>
  ];
  return (
    <>
      <PageActions><Button action="recipe.new" cls="primary">New recipe</Button></PageActions>
      <div className="hint">Recipe edits leave stock unchanged; confirmed production deducts ingredients.</div>
      {families.map(family => {
        const versions = state.recipes.filter(r => (r.familyId || r.id) === family);
        const current = versions.find(r => r.version === 'default' && !r.inactive) || versions[0], product = pby(state, current.productId);
        const others = versions.filter(r => r !== current), title = product?.name || 'Product';
        return (
          <Panel key={family} title={title} action={<div className="actions"><Button action="version.compare" id={family} cls="small">Compare versions</Button>
            {(state.productionRuns || []).some(run => versions.some(v => v.id === run.recipeId)) ? null : <Button action="recipe.remove" id={current.id} cls="text-button">Remove recipe</Button>}</div>}>
            <p className="muted">{[product?.sizes[current.size], current.option || 'Standard / Regular'].filter(Boolean).join(' · ')}</p>
            <div className="stall-totals" aria-label="Recipe totals">
              <span>Batch yield<b><Quantity value={current.yield} /></b></span>
              <span>Cost / unit<b><Money value={costs[current.id] ?? calcRecipe(state, summary, current)} /></b></span>
              <span>Versions<b><Quantity value={versions.length} /></b></span>
            </div>
            <details className="versions" open><summary>Selected version</summary><DataTable columns={columns} rows={[row(current)]} caption={title + ' selected recipe'} /></details>
            {others.length ? <details className="versions"><summary>{qty(others.length)} other {others.length === 1 ? 'version' : 'versions'}</summary><DataTable columns={columns} rows={others.map(row)} caption={title + ' other recipe versions'} /></details> : null}
          </Panel>
        );
      })}
    </>
  );
}
