/* Custom dropdowns and date pickers for the storefront and the Studio.

   Every native <select>, date and date-time input on the page, including ones
   added later, is given a custom control. The native element stays in the page
   as the source of truth (value, events, validation), so the code that reads
   and writes it does not change; it is only hidden from view.

   The date picker follows the HBBC management system's design: a centred
   dd-mm-yyyy field that opens a box the width of the field, stepping
   year -> month -> day. */
(() => {
  if (typeof document === 'undefined' || window.KezetuhPickers) return;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = n => String(n).padStart(2, '0');
  const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const chevron = '<svg class="kz-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  const style = document.createElement('style');
  style.textContent = `
.kz-native { position: absolute !important; width: 1px !important; height: 1px !important; min-height: 0 !important; padding: 0 !important; margin: 0 !important; border: 0 !important; opacity: 0 !important; pointer-events: none !important; }
.kz-control { position: relative; display: block; width: 100%; min-width: 0; }
.kz-control.kz-inline { display: inline-block; width: auto; vertical-align: middle; }
.kz-control[hidden] { display: none !important; }
.kz-trigger { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; margin: 0; cursor: pointer; text-align: left; text-transform: none; font: inherit; color: inherit; -webkit-tap-highlight-color: transparent; }
.kz-trigger > span { min-width: 0; overflow: hidden; text-overflow: clip; white-space: nowrap; }
.kz-trigger.kz-date { justify-content: center; text-align: center; }
.kz-trigger.kz-empty > span { opacity: .6; }
.kz-trigger:disabled { cursor: not-allowed; opacity: .6; }
.kz-chevron { flex: 0 0 auto; opacity: .7; transition: transform .15s; }
.kz-open > .kz-trigger .kz-chevron { transform: rotate(180deg); }
@keyframes kzPopIn { from { opacity: 0; transform: scale(.95) translateY(-4px); } to { opacity: 1; transform: none; } }
.kz-pop { position: fixed; z-index: 10000; box-sizing: border-box; min-width: 120px; max-height: 320px; overflow: auto; overscroll-behavior: contain; padding: 6px; border: 1px solid var(--border, var(--line, #d7c3a5)); border-radius: 10px; background: var(--surface, #fffaf2); color: var(--ink, #432b24); box-shadow: 0 12px 32px rgb(67 43 36 / 18%); transform-origin: top center; animation: kzPopIn .18s ease; font: 400 14px/1.4 var(--font-body, var(--sans, system-ui, sans-serif)); text-align: left; }
.kz-option { display: block; width: 100%; padding: 9px 10px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: left; text-transform: none; cursor: pointer; white-space: normal; }
.kz-option:hover, .kz-option.kz-active { background: var(--panel-cream, #f1dfb9); }
.kz-option[aria-selected="true"] { background: var(--wine, #6c1e1f); color: #fff; font-weight: 600; }
.kz-option:disabled { opacity: .45; cursor: default; }
.kz-cal { padding: 26px 14px 14px; max-height: 380px; }
.kz-close { position: absolute; top: 1px; right: 6px; padding: 2px 6px; border: 0; background: none; color: var(--muted, #7c6954); font-size: 18px; line-height: 1; cursor: pointer; }
.kz-nav { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 10px; }
.kz-nav-label { flex: 1; min-width: 0; text-align: center; font-size: 13px; font-weight: 700; color: var(--wine, #6c1e1f); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kz-nav-btn { padding: 4px 10px; border: 1px solid var(--border, var(--line, #d7c3a5)); border-radius: 6px; background: none; color: var(--wine, #6c1e1f); font: inherit; font-size: 14px; line-height: 1; cursor: pointer; text-transform: none; }
.kz-nav-btn:hover { background: var(--panel-cream, #f1dfb9); }
.kz-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.kz-narrow .kz-grid { grid-template-columns: repeat(3, 1fr); }
.kz-cell { padding: 9px 4px; border: 1px solid transparent; border-radius: 6px; background: none; color: inherit; font: inherit; font-size: 13px; text-align: center; cursor: pointer; }
.kz-cell:hover { background: var(--panel-cream, #f1dfb9); }
.kz-cell.kz-selected, .kz-day.kz-selected { background: var(--wine, #6c1e1f); border-color: var(--wine, #6c1e1f); color: #fff; font-weight: 700; }
.kz-cell:disabled, .kz-day:disabled { color: #cbbfb0; cursor: default; background: none; }
.kz-days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
.kz-dow { display: flex; align-items: center; justify-content: center; height: 22px; font-size: 11px; font-weight: 700; color: var(--muted, #7c6954); }
.kz-day { display: flex; align-items: center; justify-content: center; height: 32px; padding: 0; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
.kz-day:hover { background: var(--panel-cream, #f1dfb9); }
.kz-day.kz-today:not(.kz-selected) { box-shadow: inset 0 0 0 1px var(--wine, #6c1e1f); }
.kz-time { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border, var(--line, #d7c3a5)); }
.kz-time .kz-step { display: flex; align-items: center; gap: 2px; }
.kz-time .kz-nav-btn { padding: 4px 7px; }
.kz-time b { min-width: 2.2em; text-align: center; font-size: 14px; }
.kz-done { margin-left: 6px; padding: 6px 12px; border: 0; border-radius: 6px; background: var(--wine, #6c1e1f); color: #fff; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
`;
  document.head.append(style);

  let open = null; // { control, pop, close }
  function closeOpen() { if (open) { const o = open; open = null; o.pop.remove(); o.control.classList.remove('kz-open'); o.trigger.setAttribute('aria-expanded', 'false'); } }

  /* The box opens under its field at the field's width, flipping above when
     there is no room. It lives inside an open dialog so it is not hidden
     behind the dialog's top layer. */
  function place(trigger, pop, minWidth) {
    const host = trigger.closest('dialog[open]') || document.body;
    if (pop.parentElement !== host) host.append(pop);
    const r = trigger.getBoundingClientRect(), width = Math.max(r.width, minWidth);
    pop.style.width = width + 'px';
    pop.classList.toggle('kz-narrow', width < 220);
    const h = pop.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    pop.style.left = Math.max(8, Math.min(r.left, vw - width - 8)) + 'px';
    let top = r.bottom + 4;
    if (top + h > vh - 8) top = r.top - h - 4 > 8 ? r.top - h - 4 : Math.max(8, vh - h - 8);
    pop.style.top = top + 'px';
  }

  function fire(native) {
    native.dispatchEvent(new Event('input', { bubbles: true }));
    native.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* A custom control takes the look of the native one it replaces. */
  function wrap(native, kind) {
    const look = getComputedStyle(native), parent = native.parentElement;
    const inline = native.hasAttribute('data-kz-inline') || parent && native.offsetWidth > 0 && native.offsetWidth < parent.clientWidth * 0.85 && !/^(grid|inline-grid)$/.test(getComputedStyle(parent).display) && look.display !== 'block';
    const control = document.createElement('span');
    control.className = 'kz-control' + (inline ? ' kz-inline' : '');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'kz-trigger' + (kind === 'select' ? '' : ' kz-date');
    trigger.setAttribute('aria-haspopup', kind === 'select' ? 'listbox' : 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    for (const name of ['border', 'borderRadius', 'padding', 'minHeight', 'background', 'fontSize', 'fontFamily', 'lineHeight', 'color', 'marginTop', 'marginBottom']) trigger.style[name] = look[name];
    if (inline) trigger.style.minWidth = native.offsetWidth + 'px';
    trigger.innerHTML = '<span></span>' + (kind === 'select' ? chevron : '');
    control.append(trigger);
    native.after(control);
    native.classList.add('kz-native');
    native.tabIndex = -1;
    native.setAttribute('aria-hidden', 'true');
    const label = native.getAttribute('aria-label') || (native.id && document.querySelector('label[for="' + native.id + '"]')?.textContent.trim());
    if (label) trigger.setAttribute('aria-label', label);
    return { control, trigger, text: trigger.firstChild };
  }

  // ------------------------------------------------------------ dropdown
  /* A long choice is never cut short with "…": its text is set smaller, half a pixel at a time, down to 10px. */
  const fitter = typeof ResizeObserver === 'function' ? new ResizeObserver(list => list.forEach(entry => fitText(entry.target))) : null;
  function fitText(span) {
    if (!span || !span.clientWidth) return;
    span.style.fontSize = '';
    let size = parseFloat(getComputedStyle(span).fontSize);
    while (span.scrollWidth > span.clientWidth + 0.5 && size > 10) { size -= 0.5; span.style.fontSize = size + 'px'; }
  }
  function enhanceSelect(native) {
    const ui = wrap(native, 'select');
    fitter?.observe(ui.text);
    const sync = () => {
      const option = native.selectedOptions[0];
      const text = option ? option.textContent : '';
      if (ui.text.textContent !== text) { ui.text.textContent = text; fitText(ui.text); }
      if (ui.control.hidden !== native.hidden) ui.control.hidden = native.hidden;
      if (ui.trigger.disabled !== native.disabled) ui.trigger.disabled = native.disabled;
    };
    const show = () => {
      if (open?.control === ui.control) return closeOpen();
      closeOpen();
      const pop = document.createElement('div');
      pop.className = 'kz-pop';
      pop.setAttribute('role', 'listbox');
      pop.innerHTML = [...native.options].map((o, i) => `<button type="button" class="kz-option" role="option" data-index="${i}" aria-selected="${o.selected}" ${o.disabled ? 'disabled' : ''}>${escape(o.textContent)}</button>`).join('');
      pop.addEventListener('click', e => {
        const choice = e.target.closest('.kz-option');
        if (!choice) return;
        const index = Number(choice.dataset.index), changed = native.selectedIndex !== index;
        closeOpen();
        native.selectedIndex = index;
        sync();
        if (changed) fire(native);
        ui.trigger.focus();
      });
      pop.addEventListener('keydown', e => {
        const items = [...pop.querySelectorAll('.kz-option:not(:disabled)')], at = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus(); }
        else if (e.key === 'Escape') { e.preventDefault(); closeOpen(); ui.trigger.focus(); }
      });
      place(ui.trigger, pop, 120);
      open = { control: ui.control, trigger: ui.trigger, pop, min: 120 };
      ui.control.classList.add('kz-open');
      ui.trigger.setAttribute('aria-expanded', 'true');
      (pop.querySelector('[aria-selected="true"]') || pop.querySelector('.kz-option'))?.focus({ preventScroll: true });
      pop.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    };
    ui.trigger.addEventListener('click', show);
    ui.trigger.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (open?.control !== ui.control) show(); } });
    new MutationObserver(sync).observe(native, { childList: true, subtree: true, attributes: true });
    native._kzSync = sync;
    sync();
  }

  // --------------------------------------------------------- date picker
  function enhanceDate(native) {
    const withTime = native.type === 'datetime-local';
    const ui = wrap(native, 'date');
    const parse = () => {
      const m = String(native.value).match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
      return m ? { y: +m[1], m: +m[2], d: +m[3], h: m[4] == null ? 12 : +m[4], min: m[5] == null ? 0 : +m[5] } : null;
    };
    const format = v => {
      if (!v) return '';
      const date = pad(v.d) + '-' + pad(v.m) + '-' + v.y;
      if (!withTime) return date;
      return date + ', ' + (v.h % 12 || 12) + ':' + pad(v.min) + ' ' + (v.h < 12 ? 'am' : 'pm');
    };
    const sync = () => {
      const text = format(parse()) || (withTime ? 'dd-mm-yyyy, --:--' : 'dd-mm-yyyy');
      if (ui.text.textContent !== text) ui.text.textContent = text;
      ui.trigger.classList.toggle('kz-empty', !native.value);
      if (ui.control.hidden !== native.hidden) ui.control.hidden = native.hidden;
      if (ui.trigger.disabled !== native.disabled) ui.trigger.disabled = native.disabled;
    };
    const show = () => {
      if (open?.control === ui.control) return closeOpen();
      closeOpen();
      const now = new Date(), value = parse();
      const state = value ? { ...value } : { y: 0, m: 0, d: 0, h: 12, min: 0 };
      const min = (native.min || '').slice(0, 10), max = (native.max || '').slice(0, 10);
      /* An empty date opens on this year's months (or the nearest year allowed); the year list is one tap back. */
      if (!value) { const minY = Number((native.min || '').slice(0, 4)), maxY = Number((native.max || '').slice(0, 4)); state.y = Math.min(maxY || 9999, Math.max(minY || 0, now.getFullYear())); }
      let panel = value ? 'day' : 'month', yearStart = (value?.y || state.y || now.getFullYear()) - 3;
      const pop = document.createElement('div');
      pop.className = 'kz-pop kz-cal';
      pop.setAttribute('role', 'dialog');
      const commit = final => {
        if (!state.y || !state.m || !state.d) return;
        const iso = state.y + '-' + pad(state.m) + '-' + pad(state.d) + (withTime ? 'T' + pad(state.h) + ':' + pad(state.min) : '');
        const changed = native.value !== iso;
        native.value = iso;
        sync();
        if (changed) fire(native);
        if (final) { closeOpen(); ui.trigger.focus(); }
      };
      const draw = () => {
        const narrow = pop.classList.contains('kz-narrow');
        let html = '<button type="button" class="kz-close" data-act="close" aria-label="Close">&times;</button>';
        if (panel === 'year') {
          html += `<div class="kz-nav"><button type="button" class="kz-nav-btn" data-act="years" data-by="-12" aria-label="Earlier years">‹</button><span class="kz-nav-label">${yearStart}–${yearStart + 11}</span><button type="button" class="kz-nav-btn" data-act="years" data-by="12" aria-label="Later years">›</button></div><div class="kz-grid">`;
          for (let y = yearStart; y < yearStart + 12; y++) {
            const off = (min && y < +min.slice(0, 4)) || (max && y > +max.slice(0, 4));
            html += `<button type="button" class="kz-cell${state.y === y ? ' kz-selected' : ''}" data-act="year" data-v="${y}" ${off ? 'disabled' : ''}>${y}</button>`;
          }
          html += '</div>';
        } else if (panel === 'month') {
          html += `<div class="kz-nav"><button type="button" class="kz-nav-btn" data-act="panel" data-v="year">‹ ${state.y}</button><span class="kz-nav-label">Select Month</span></div><div class="kz-grid">`;
          for (let m = 1; m <= 12; m++) {
            const key = state.y + '-' + pad(m), off = (min && key < min.slice(0, 7)) || (max && key > max.slice(0, 7));
            html += `<button type="button" class="kz-cell${state.m === m ? ' kz-selected' : ''}" data-act="month" data-v="${m}" ${off ? 'disabled' : ''}>${MONTHS[m - 1]}</button>`;
          }
          html += '</div>';
        } else {
          const first = new Date(state.y, state.m - 1, 1).getDay(), total = new Date(state.y, state.m, 0).getDate();
          const today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
          html += `<div class="kz-nav"><button type="button" class="kz-nav-btn" data-act="panel" data-v="month">‹ ${MONTHS[state.m - 1]}</button><span class="kz-nav-label">${(narrow ? MONTHS : MONTHS_FULL)[state.m - 1]} ${state.y}</span></div><div class="kz-days">`;
          for (const d of ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']) html += `<span class="kz-dow">${d}</span>`;
          for (let i = 0; i < first; i++) html += '<span></span>';
          for (let d = 1; d <= total; d++) {
            const iso = state.y + '-' + pad(state.m) + '-' + pad(d), off = (min && iso < min) || (max && iso > max);
            html += `<button type="button" class="kz-day${state.d === d ? ' kz-selected' : ''}${iso === today ? ' kz-today' : ''}" data-act="day" data-v="${d}" ${off ? 'disabled' : ''}>${d}</button>`;
          }
          html += '</div>';
          if (withTime) {
            html += `<div class="kz-time"><span class="kz-step"><button type="button" class="kz-nav-btn" data-act="hour" data-by="-1" aria-label="Earlier hour">‹</button><b>${state.h % 12 || 12}</b><button type="button" class="kz-nav-btn" data-act="hour" data-by="1" aria-label="Later hour">›</button></span>:<span class="kz-step"><button type="button" class="kz-nav-btn" data-act="minute" data-by="-5" aria-label="Earlier minutes">‹</button><b>${pad(state.min)}</b><button type="button" class="kz-nav-btn" data-act="minute" data-by="5" aria-label="Later minutes">›</button></span><button type="button" class="kz-nav-btn" data-act="ampm">${state.h < 12 ? 'am' : 'pm'}</button><button type="button" class="kz-done" data-act="done">Done</button></div>`;
          }
        }
        pop.innerHTML = html;
      };
      pop.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        e.stopPropagation();
        const act = b.dataset.act, v = Number(b.dataset.v), by = Number(b.dataset.by);
        if (act === 'close' || act === 'done') { if (act === 'done') commit(false); closeOpen(); ui.trigger.focus(); return; }
        if (act === 'years') yearStart += by;
        else if (act === 'panel') panel = b.dataset.v;
        else if (act === 'year') { state.y = v; state.m = 0; state.d = 0; panel = 'month'; }
        else if (act === 'month') { state.m = v; state.d = 0; panel = 'day'; }
        else if (act === 'day') { state.d = v; if (!withTime) return commit(true); commit(false); }
        else if (act === 'hour') { state.h = (state.h + by + 24) % 24; commit(false); }
        else if (act === 'minute') { state.min = (Math.round(state.min / 5) * 5 + by + 60) % 60; commit(false); }
        else if (act === 'ampm') { state.h = (state.h + 12) % 24; commit(false); }
        draw();
        place(ui.trigger, pop, 250);
      });
      pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeOpen(); ui.trigger.focus(); } });
      place(ui.trigger, pop, 250);
      draw();
      place(ui.trigger, pop, 250);
      open = { control: ui.control, trigger: ui.trigger, pop, min: 250 };
      ui.control.classList.add('kz-open');
      ui.trigger.setAttribute('aria-expanded', 'true');
    };
    ui.trigger.addEventListener('click', show);
    native._kzSync = sync;
    sync();
  }

  // ------------------------------------------------------------- wiring
  function scan() {
    /* A page that is being closed has nothing left to enhance. */
    try {
      if (!document.defaultView || !document.documentElement.isConnected) return;
      scanNow();
    } catch { /* never let a picker break the page */ }
  }
  function scanNow() {
    for (const native of document.querySelectorAll('select:not(.kz-native):not([multiple]),input[type="date"]:not(.kz-native),input[type="datetime-local"]:not(.kz-native)')) {
      try { native.tagName === 'SELECT' ? enhanceSelect(native) : enhanceDate(native); } catch { /* leave the native control in place */ }
    }
    for (const native of document.querySelectorAll('.kz-native')) native._kzSync?.();
  }
  let queued = false;
  const queue = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; scan(); }); } };
  new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled'] });
  /* Code that sets a value directly raises no event of its own; it nearly always
     runs inside one of these, so the labels are refreshed afterwards. */
  for (const type of ['input', 'change', 'click', 'reset']) document.addEventListener(type, queue, true);
  document.addEventListener('pointerdown', e => { if (open && !open.pop.contains(e.target) && !open.control.contains(e.target)) closeOpen(); }, true);
  /* The box follows its field when the page or form scrolls, and closes only
     once the field has scrolled out of view. */
  document.addEventListener('scroll', e => {
    if (!open || (e.target instanceof Node && open.pop.contains(e.target))) return;
    const r = open.trigger.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) closeOpen(); else place(open.trigger, open.pop, open.min);
  }, { capture: true, passive: true });
  window.addEventListener('resize', closeOpen, { passive: true });
  /* Escape closes the open box only, not the form it sits in. */
  document.addEventListener('keydown', e => {
    if (!open || e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    const trigger = open.trigger; closeOpen(); trigger.focus();
  }, true);
  window.KezetuhPickers = { scan, close: closeOpen };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();
