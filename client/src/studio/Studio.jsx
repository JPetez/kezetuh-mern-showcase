import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStudio } from './StudioContext.jsx';
import FormDialog from './FormDialog.jsx';
import { Button, Icon } from './ui.jsx';
import { dt, qty } from './format.js';
import { enableAlarm, notifyDevice, sound } from './alarms.js';
import { runLabel } from './records.jsx';
import { polish } from './polish.js';
import { context as islandContext, siteEditor, siteEditorLoaded } from './legacy/island.js';

/* The Studio's frame: sidebar, phone menu, header and the section shown. Same markup as the live Studio.
   Each section's code is loaded only when it is opened, so the Studio starts quickly on a phone. */
export const pages = [
  ['overview', 'overview', 'Overview', 'Overview'], ['orders', 'orders', 'Orders', 'Orders'], ['stalls', 'stalls', 'Daily stalls', 'Daily Stalls'],
  ['production', 'production', 'Production', 'Production'], ['recipes', 'recipes', 'Recipes & costs', 'Recipes & Costs'],
  ['ingredients', 'ingredients', 'Stock & purchases', 'Stock & Purchases'], ['products', 'products', 'Products', 'Products'], ['offers', 'offers', 'Offers', 'Offers'],
  ['reports', 'reports', 'Profit & loss', 'Profit & Loss'], ['finance', 'finance', 'Money & shopping', 'Money & Shopping'],
  ['history', 'history', 'Change history', 'Change History'], ['reminders', 'reminders', 'Reminders', 'Reminders'], ['settings', 'settings', 'Settings', 'Settings']
];
/* A section's code is fetched when it is first opened. After an update the old file is gone, so a Studio left
   open reloads once to pick up the new version instead of failing. */
const load = get => lazy(() => get().then(m => { sessionStorage.removeItem('kz-studio-reloaded'); return m; }, e => {
  if (!sessionStorage.getItem('kz-studio-reloaded')) { sessionStorage.setItem('kz-studio-reloaded', '1'); location.reload(); return new Promise(() => {}); }
  throw e;
}));
const sections = {
  overview: load(() => import('./sections/Overview.jsx')),
  history: load(() => import('./sections/History.jsx')),
  reminders: load(() => import('./sections/Reminders.jsx')),
  reports: load(() => import('./sections/Reports.jsx')),
  finance: load(() => import('./sections/Finance.jsx')),
  stalls: load(() => import('./sections/Stalls.jsx')),
  ingredients: load(() => import('./sections/Ingredients.jsx')),
  recipes: load(() => import('./sections/Recipes.jsx')),
  production: load(() => import('./sections/Production.jsx')),
  orders: load(() => import('./sections/Orders.jsx')),
  products: load(() => import('./sections/Products.jsx'))
};
const Classic = load(() => import('./sections/Classic.jsx'));

/* A section that fails to draw shows a message in its place; the rest of the Studio keeps working. */
class SectionGuard extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="panel"><div className="empty"><Icon name="empty" /><h3>This page could not open</h3><p>{this.state.error.message || 'Something went wrong.'}</p>
        <button type="button" className="primary" onClick={() => location.reload()}>Reload Studio</button></div></section>
    );
  }
}

const viewFromHash = () => (pages.some(p => p[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'overview');
const wide = () => typeof matchMedia !== 'function' || !matchMedia('(max-width:1000px)').matches;

export default function Studio() {
  const studio = useStudio();
  const { data, state, reload, notice, setNotice, toast, synced, say, registerFallback, mutate, blocked, setBlocked, handoff, form } = studio;
  Object.assign(islandContext, studio);
  useEffect(() => { registerFallback({
    'workflow.ack': () => mutate('migration.ack', {}),
    'order.view': id => { handoff.current.order = id; location.hash = 'orders'; },
    'recipe.missing': () => { handoff.current.recipe = blocked; setBlocked(null); location.hash = 'recipes'; }
  }); });
  const [view, setView] = useState(viewFromHash);
  const [desk, setDesk] = useState(wide);
  const navDialog = useRef(null), menuButton = useRef(null), alarmBox = useRef(null);
  const [alarmOn, setAlarmOn] = useState(false);
  const [alarm, setAlarm] = useState(null);
  const latest = useRef({});
  latest.current = { state, summary: data?.summary, alarmOn, alarm, editing: !!form, revision: data?.revision };

  /* Order alarms (every 15 s, once alarms are on): an order coming due rings until it is acknowledged or snoozed.
     Purchase reminders and the day's shopping list notify once per session. Same rules as the live Studio. */
  useEffect(() => {
    const check = () => {
      const { state, summary, alarmOn, alarm, editing } = latest.current;
      if (!state || !alarmOn || alarm || editing) return;
      const t = Date.now();
      const o = state.orders.find(o => ['in_process', 'scheduled', 'confirmed', 'ready'].includes(o.status) && o.preferredDate !== '' && o.alarmAck !== o.due
        && t >= Date.parse(o.snoozeUntil || o.due) - (!o.snoozeUntil ? o.remindMinutes * 60000 : 0));
      if (o) {
        setAlarm({ id: o.id, title: o.customer, copy: dt(o.due) + ' IST · ' + o.items.map(l => l.name + ' × ' + l.qty).join(', '), timer: setInterval(sound, 6000) });
        sound();
        notifyDevice('Kezetuh order reminder', o.customer + ' · ' + dt(o.due), o.id);
        return;
      }
      for (const r of state.reminders.filter(r => !r.done && Date.parse(r.due) <= t)) {
        const key = 'kezetuh-reminded-' + r.id;
        if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, '1'); sound(); notifyDevice('Kezetuh purchase reminder', r.title, r.id); setNotice('Purchase reminder: ' + r.title + ' — open Reminders to mark it done.'); }
      }
      const shoppingKey = 'kezetuh-shopping-' + new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (summary.shopping.length && !sessionStorage.getItem(shoppingKey)) { sessionStorage.setItem(shoppingKey, '1'); notifyDevice('Kezetuh purchase list', summary.shopping.length + ' ingredients need attention.', 'shopping'); }
    };
    const ring = setInterval(check, 15000);
    /* Records refresh quietly every minute, unless a form is open or a box is being typed in. */
    let busy = false;
    const poll = setInterval(async () => {
      if (document.hidden || latest.current.editing || busy || document.activeElement?.matches('input,select,textarea')) return;
      busy = true;
      try { await reload(); } catch (e) { setNotice(e.message); } finally { busy = false; }
    }, 60000);
    return () => { clearInterval(ring); clearInterval(poll); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (alarm && !alarmBox.current.open) alarmBox.current.showModal(); }, [alarm]);
  const dismissAlarm = async snooze => {
    try { await mutate('order.alarm', { id: alarm.id, snooze }); clearInterval(alarm.timer); alarmBox.current.close(); setAlarm(null); }
    catch (e) { setNotice(e.message); }
  };

  useEffect(() => {
    const onHash = () => { setView(viewFromHash()); navDialog.current?.open && navDialog.current.close(); };
    addEventListener('hashchange', onHash);
    const mq = typeof matchMedia === 'function' ? matchMedia('(max-width:1000px)') : null;
    const onMq = () => setDesk(wide());
    mq?.addEventListener('change', onMq);
    return () => { removeEventListener('hashchange', onHash); mq?.removeEventListener('change', onMq); };
  }, []);
  useEffect(() => { reload().catch(e => say(e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The owner's Studio colours, fonts and name, from the settings.
  useLayoutEffect(() => {
    if (!state) return;
    const S = window.KezetuhSite, site = S.merge(state.site), look = S.studioLook(site), style = document.documentElement.style;
    for (const name of look.names) { if (look.vars[name]) style.setProperty(name, look.vars[name]); else style.removeProperty(name); }
    let link = document.getElementById('kz-studio-fonts');
    if (look.fontsUrl && !link) { link = document.createElement('link'); link.id = 'kz-studio-fonts'; link.rel = 'stylesheet'; document.head.append(link); }
    if (link && link.getAttribute('href') !== look.fontsUrl) { if (look.fontsUrl) link.setAttribute('href', look.fontsUrl); else link.remove(); }
    let sheet = document.getElementById('kz-studio-style');
    if (look.css && !sheet) { sheet = document.createElement('style'); sheet.id = 'kz-studio-style'; document.head.append(sheet); }
    if (sheet && sheet.textContent !== look.css) sheet.textContent = look.css;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', look.vars['--wine'] || '#6c1e1f');
    document.title = S.plain(site.bakeryName) + ' Studio · Business';
  }, [state?.site]); // eslint-disable-line react-hooks/exhaustive-deps

  // The live Studio's finishing touches run after every redraw, before the page is shown.
  useLayoutEffect(() => { polish(); });
  useEffect(() => {
    let frame = 0;
    const queue = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; polish(); }); };
    addEventListener('resize', queue, { passive: true });
    document.fonts?.ready.then(queue);
    const obs = new MutationObserver(queue);
    obs.observe(document.getElementById('main'), { childList: true, subtree: true, characterData: true });
    return () => { removeEventListener('resize', queue); obs.disconnect(); };
  }, []);

  const site = state ? window.KezetuhSite.merge(state.site) : null;
  // The owner's own Studio wording (Settings → Studio Wording) applies on every page, so its code starts as soon as any is saved.
  useEffect(() => { if (Object.keys(site?.studioWords || {}).length) siteEditor(); }, [state?.site]); // eslint-disable-line react-hooks/exhaustive-deps
  const island = view === 'offers' || view === 'settings';
  const name = site ? window.KezetuhSite.plain(site.bakeryName) : 'Kezetuh';
  const Brand = ({ tag }) => <><b className="brand-initial">{name.slice(0, 1)}</b>{name.slice(1)}{tag}</>;
  const title = pages.find(p => p[0] === view)[3];
  const Section = view === 'production' && blocked ? RecipeRequired : sections[view] || Classic;
  useEffect(() => { if (view !== 'production') setBlocked(null); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const time = synced && synced.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  const tools = (
    <div className="header-actions">
      <button type="button" id="enable-alarm" className="icon" aria-label={alarmOn ? 'Alarms on for this session' : 'Enable alarms'} aria-pressed={alarmOn}
        title={alarmOn ? 'Alarms on. Keep Studio open for sound.' : 'Alarms off. Enable for this session.'}
        onClick={() => enableAlarm().then(() => { setAlarmOn(true); say('Keep this app open for sound; use Calendar when closed.'); }).catch(e => setNotice(e.message))}><Icon name={alarmOn ? 'bell' : 'bell-off'} /></button>
      <span id="sync-status" aria-live="off" data-time={time || undefined}
        title={synced ? synced.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : undefined}>{synced ? 'Updated ' + time : 'Not synced'}</span>
      <button type="button" id="refresh" className="icon" aria-label="Refresh records" title="Refresh records" onClick={() => reload().catch(e => say(e.message))}><Icon name="refresh" /></button>
    </div>
  );
  const navLinks = pages.map(([id, icon, label]) => (
    <a key={id} href={'#' + id} data-nav={id} aria-current={id === view ? 'page' : 'false'}><b aria-hidden="true"><Icon name={icon} /></b>{label}</a>
  ));
  const openNav = () => { navDialog.current.showModal(); menuButton.current.setAttribute('aria-expanded', 'true'); document.body.classList.add('nav-open'); };

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Symbols />
      <aside className="sidebar">
        <a className="brand" href="/admin" aria-label="Kezetuh Business Studio"><Brand tag={<span>Business studio</span>} /></a>
        <div className="nav-label">Your bakery</div>
        <nav id="nav" aria-label="Management">{navLinks}</nav>
        <div className="side-foot">
          <a href="/" target="_blank" rel="noopener">Visit your storefront <svg className="ui-icon" aria-hidden="true" focusable="false"><use href="#ui-external" /></svg></a>
          <a href="/cdn-cgi/access/logout" target="_top">Sign out</a>
          <span>Madurai · INR · India time</span>
        </div>
      </aside>
      <div className="mobile-brandbar">
        <button type="button" className="icon" id="mobile-menu" ref={menuButton} aria-label="Open studio menu" aria-controls="nav-dialog" aria-expanded="false" title="Open studio menu" onClick={openNav}><Icon name="menu" /></button>
        <a href="/admin"><img src={window.KezetuhImageUrl?.('/assets/kezetuh-brand.jpg') || '/assets/kezetuh-brand.jpg'} alt="" /><strong><Brand /></strong>{' '}<span>Business studio</span></a>
        {!desk ? tools : null}
      </div>
      <div className="workspace">
        <header>
          <div><span className="eyebrow">Kezetuh / Business</span><h1 id="page-title">{title}</h1></div>
          <div id="page-actions" className="page-actions"></div>
          {desk ? tools : null}
        </header>
        <div id="notice" role="status" hidden={!notice}>{notice}</div>
        <main id="main" tabIndex="-1" data-page={view} aria-busy={!data}>
          {data ? island ? <SiteIsland view={view} /> : <><WorkflowBanners /><SectionGuard key={view}><Suspense fallback={<Skeleton />}><Section view={view} /></Suspense></SectionGuard></> : <><span className="sr-only" role="status">Loading Studio</span><Skeleton /></>}
        </main>
      </div>
      <FormDialog />
      <dialog id="alarm-dialog" ref={alarmBox} aria-labelledby="alarm-title" aria-describedby="alarm-copy" onCancel={e => e.preventDefault()}>
        <span className="eyebrow">Order reminder</span>
        <h2 id="alarm-title">{alarm?.title}</h2>
        <p id="alarm-copy">{alarm?.copy}</p>
        <div className="dialog-actions">
          <button type="button" id="snooze-alarm" className="secondary" onClick={() => dismissAlarm(true)}>Snooze 10 min</button>
          <button type="button" id="dismiss-alarm" className="primary" onClick={() => dismissAlarm(false)}>Acknowledge</button>
        </div>
      </dialog>
      <div id="toast" role="status" aria-atomic="true" className={toast.show ? 'show' : undefined}>{toast.text}</div>
      <dialog id="nav-dialog" ref={navDialog} aria-labelledby="studio-nav-title"
        onClose={() => { menuButton.current.setAttribute('aria-expanded', 'false'); document.body.classList.remove('nav-open'); menuButton.current.focus(); }}
        onClick={e => {
          if (e.target === navDialog.current) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) navDialog.current.close(); }
          else if (e.target.closest('#mobile-sections a')) navDialog.current.close();
        }}>
        <div className="dialog-head">
          <div><span className="eyebrow">Kezetuh Business</span><h2 id="studio-nav-title"><Brand /></h2></div>
          <button type="button" className="icon" id="close-nav" aria-label="Close navigation" title="Close navigation" onClick={() => navDialog.current.close()}><Icon name="close" /></button>
        </div>
        <nav id="mobile-sections" aria-label="All sections">{navLinks}</nav>
        <a className="secondary" href="/" target="_blank" rel="noopener">Visit storefront <svg className="ui-icon" aria-hidden="true" focusable="false"><use href="#ui-external" /></svg></a>
        <a className="secondary" href="/cdn-cgi/access/logout" target="_top">Sign out</a>
      </dialog>
    </>
  );
}

/* Settings and Offers: the live Studio's own code draws these pages into #main (React leaves it empty here), redraws them
   when the records change from elsewhere, and clears #main again when another page opens. */
function SiteIsland({ view }) {
  const { revision } = useStudio();
  const shown = useRef('');
  useLayoutEffect(() => {
    let on = true;
    siteEditor().then(ed => { if (on && (shown.current !== view || ed.drawn() !== revision)) { shown.current = view; ed.render(); } });
    return () => { on = false; };
  }, [view, revision]);
  useLayoutEffect(() => () => { document.getElementById('main')?.replaceChildren(); siteEditorLoaded()?.leave(); }, []);
  return null;
}

/* Notices shown above every section: a stock record that needs checking, and the one-time records update. */
function WorkflowBanners() {
  const { state } = useStudio(), m = state.workflowMigration;
  return (
    <>
      {(state.stockWarnings || []).map((w, i) => <div className="warning" role="alert" key={i}>Stock reconciliation: {w.name} cached {qty(w.cached)}; movement balance {qty(w.derived)}. Inventory uses the movement balance. Review the timeline.</div>)}
      {m && !m.acknowledged && (m.recipes || m.runs || m.movements) ? (
        <div className="warning"><strong>Your existing records are preserved.</strong> {m.recipes} default recipes, {m.runs} historical runs and {m.movements} movement rows were migrated. Imported opening balances and estimated allocations are labelled.<Button action="workflow.ack" cls="small">Got it</Button></div>
      ) : null}
    </>
  );
}

/* A batch or order whose product has no recipe yet: production waits for it (as the live Studio's blockMissing). */
function RecipeRequired() {
  const { state, blocked } = useStudio();
  return (
    <section className="panel"><div className="panel-head"><h2>Recipe required</h2></div>
      <p>This product has no recipe yet. Create it on the Recipes page before starting production.</p>
      <p><strong>{runLabel(state, blocked)}</strong></p>
      <Button action="recipe.missing" cls="primary">Create recipe on Recipes page</Button>
    </section>
  );
}

const Skeleton = () => (
  <>
    <div className="metrics" aria-hidden="true" data-studio-skeleton>
      {[0, 1, 2, 3].map(i => <div className="metric" key={i}><span className="skeleton skeleton-title"></span><span className="skeleton skeleton-number"></span><span className="skeleton skeleton-caption"></span></div>)}
    </div>
    <div className="grid" aria-hidden="true" data-studio-skeleton>
      {[0, 1].map(i => <section className="panel skeleton-stack" key={i}><div className="skeleton skeleton-title"></div><div className="skeleton skeleton-row"></div><div className="skeleton skeleton-row"></div><div className="skeleton skeleton-row"></div></section>)}
    </div>
  </>
);

/* The Studio's icon set, as on the live page. */
const Symbols = () => (
  <svg className="sr-only" xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      <symbol id="ui-menu" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></symbol>
      <symbol id="ui-close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></symbol>
      <symbol id="ui-refresh" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></symbol>
      <symbol id="ui-bell" viewBox="0 0 24 24"><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></symbol>
      <symbol id="ui-bell-off" viewBox="0 0 24 24"><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742" /><path d="m2 2 20 20" /><path d="M8.668 3.01A6 6 0 0 1 18 8c0 2.687.77 4.653 1.707 6.05" /></symbol>
      <symbol id="ui-external" viewBox="0 0 24 24"><path d="M14 3h7v7M21 3 10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" /></symbol>
      <symbol id="ui-overview" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></symbol>
      <symbol id="ui-orders" viewBox="0 0 24 24"><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 11h8M8 16h5" /><rect x="8" y="2" width="8" height="4" rx="1" /></symbol>
      <symbol id="ui-stalls" viewBox="0 0 24 24"><path d="m3 9 2-6h14l2 6M3 9v2a3 3 0 0 0 6 0V9m0 0v2a3 3 0 0 0 6 0V9m0 0v2a3 3 0 0 0 6 0V9M5 14v7h14v-7M9 21v-6h6v6" /></symbol>
      <symbol id="ui-production" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 8h18M7 5.5h.01M11 5.5h.01M8 17h8M9 12v2M15 12v2" /></symbol>
      <symbol id="ui-recipes" viewBox="0 0 24 24"><path d="M4 3h13a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V3Zm0 15a3 3 0 0 1 3-3h13M8 7h8M8 11h5" /></symbol>
      <symbol id="ui-ingredients" viewBox="0 0 24 24"><path d="m3 7 9-4 9 4-9 4-9-4Zm0 0v10l9 4 9-4V7M12 11v10M7.5 5l9 4" /></symbol>
      <symbol id="ui-products" viewBox="0 0 24 24"><path d="M4 9h16l1 12H3L4 9ZM8 9V7a4 4 0 0 1 8 0v2" /></symbol>
      <symbol id="ui-reports" viewBox="0 0 24 24"><path d="M3 3v18h18M7 15l4-5 4 2 6-7M17 5h4v4" /></symbol>
      <symbol id="ui-finance" viewBox="0 0 24 24"><path d="M20 8V5a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h15v12H6a3 3 0 0 1-3-3V6M21 13h-5v4h5" /></symbol>
      <symbol id="ui-history" viewBox="0 0 24 24"><path d="M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2" /></symbol>
      <symbol id="ui-offers" viewBox="0 0 24 24"><path d="M3 4h8l10 10-7 7L4 11z" /><circle cx="8" cy="8.5" r="1.6" /></symbol>
      <symbol id="ui-settings" viewBox="0 0 24 24"><path d="M4 7h9m4 0h3M4 12h3m4 0h9M4 17h11m4 0h1" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="17" r="2" /></symbol>
      <symbol id="ui-reminders" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 11h18m-13 5 3 3 5-5" /></symbol>
      <symbol id="ui-empty" viewBox="0 0 24 24"><path d="m3 8 3-5h12l3 5v12H3V8Zm0 0h5l2 4h4l2-4h5" /></symbol>
    </defs>
  </svg>
);
