/* The live Studio's Settings and Offers pages, Edit The Storefront, the Studio PIN panel and the Studio wording editor,
   moved over word for word from the current Studio so every control, preview and save behaves exactly as it does there.
   These pages draw themselves into #main (React leaves #main empty for them) and answer their own buttons
   (draft.*, store.*, settings.*, offers.*); every other button goes to the React Studio through ctx.act.
   Generated once from the live manage.html; edit it like any other module from here on. */
import { flushSync } from 'react-dom';

export function createSiteEditor(ctx) {
  const S = () => ctx.current()?.state;
  const V = () => location.hash.slice(1);
  const toast = t => ctx.say(t);
  const notice = t => ctx.setNotice(t || '');
  const api = (path, body) => ctx.api(path, body);
  async function mutate(type, d) {
    const result = await ctx.mutate(type, d);
    render();
    return result;
  }
  async function reload(renderNow = true) {
    await ctx.reload();
    notice('');
    if (renderNow) render();
  }
  const $ = id => document.getElementById(id),
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    money = n => {
      const v = Math.abs(Number(n || 0)), paise = Math.round(v * 100) % 100 !== 0;
      return (Number(n || 0) < 0 ? '−₹' : '₹') + v.toLocaleString('en-IN', paise ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
    },
    qty = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  const imageUrl = src => window.KezetuhImageUrl?.(src) || src;
  const pby = id => S().products.find(p => p.id === id);
  const button = (label, action, id = '', cls = 'secondary', extra = '') =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${esc(id)}" ${extra}>${label}</button>`;
  const panel = (title, content, action = '') =>
    `<section class="panel"><div class="panel-head"><h2>${title}</h2>${action}</div>${content}</section>`;
  function field(name, label, value = '', type = 'text', extra = '', full = false) {
    label = String(label).replace(/\((g|ml|each)\)/g, '(<span class="unit">$1</span>)');
    return `<div class="${full ? 'full' : ''}"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`;
  }
  function improveTables() {
    document.querySelectorAll('#main table,#form-fields table').forEach(t => {
      const h = [...t.querySelectorAll('thead th')].map(th => th.textContent);
      t.querySelectorAll('tbody tr').forEach(row => [...row.cells].forEach((td, i) => { td.dataset.label = h[i] || ''; }));
    });
  }
  /* Redrawing without flicker: pictures already on screen are moved into the new markup instead of being created again. */
  function keepImages(from, into) {
    if (!from || !into) return;
    const old = new Map();
    for (const img of from.querySelectorAll('img[src]')) {
      const k = img.getAttribute('src');
      if (!old.has(k)) old.set(k, []);
      old.get(k).push(img);
    }
    for (const img of into.querySelectorAll('img[src]')) {
      const keep = old.get(img.getAttribute('src'))?.shift();
      if (!keep) continue;
      for (const a of [...keep.attributes]) if (!img.hasAttribute(a.name)) keep.removeAttribute(a.name);
      for (const a of [...img.attributes]) keep.setAttribute(a.name, a.value);
      img.replaceWith(keep);
    }
  }
  function swapIn(el, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    keepImages(el, t.content);
    el.replaceChildren(t.content);
  }
  function studioPageActions(markup = '') {
    const container = $('page-actions');
    container.innerHTML = markup.trim();
    container.hidden = false;
  }
  /* The live openForm(title, html, save, label), on the React dialog: drawn at once, so the code below can wire it straight away. */
  function openForm(title, html, save, label = 'Save') {
    flushSync(() => ctx.openForm({ title, html, save, label }));
    const editor = $('editor');
    if (!editor.open) editor.showModal();
    editor.scrollTop = 0;
    $('form-fields').scrollTop = 0;
  }
  const workflowBanners = () => {
    const state = S(), m = state.workflowMigration;
    return (state.stockWarnings || []).map(w => `<div class="warning" role="alert">Stock reconciliation: ${esc(w.name)} cached ${qty(w.cached)}; movement balance ${qty(w.derived)}. Inventory uses the movement balance. Review the timeline.</div>`).join('') +
      (m && !m.acknowledged && (m.recipes || m.runs || m.movements)
        ? `<div class="warning"><strong>Your existing records are preserved.</strong> ${m.recipes} default recipes, ${m.runs} historical runs and ${m.movements} movement rows were migrated. Imported opening balances and estimated allocations are labelled.${button('Got it', 'workflow.ack', '', 'small')}</div>`
        : '');
  };
  /* The live render(), for these two pages only (the rest of the Studio is React). */
  function render() {
    const view = V();
    if (!S()) return;
    if (view !== 'offers' && view !== 'settings') {
      if ($('store-editor')?.open) storeRefresh();
      return;
    }
    const main = $('main');
    const sideAt = document.querySelector('.offers-side')?.scrollTop || 0;
    studioPageActions();
    const keepOffers = view === 'offers' && main.dataset.page === 'offers' && $('offers-body') && $('offer-preview');
    if (keepOffers) offersRefresh();
    else swapIn(main, view === 'offers' ? offersPage() : settingsPage());
    main.querySelectorAll(':scope > .warning').forEach(w => w.remove());
    main.insertAdjacentHTML('afterbegin', workflowBanners());
    improveTables();
    if (view === 'offers') {
      offersAfterRender();
      const side = document.querySelector('.offers-side');
      if (side && sideAt) side.scrollTop = sideAt;
    } else if (view === 'settings') fitLines($('main'));
    if (view === 'settings' && settingsDraft)
      for (const group of new Set(KezetuhSite.fields.filter(f => f.tab === settingsTab).map(f => f.group))) settingsGroupRemember(group);
    if (['settings', 'offers'].includes(view) && settingsDraft) draftRemember();
    historyButtons();
    if (document.querySelector('.rich-edit')) {
      richFontsLoad();
      document.querySelectorAll('.rich-edit').forEach(richShowFont);
    }
    if ($('store-editor')?.open) storeRefresh();
    render.revision = ctx.current()?.revision;
  }
  /* The live action() steps for these pages. */
  async function action(a, id) {
    if (a === 'draft.undo') { draftGo(-1); return true; }
    if (a === 'draft.redo') { draftGo(1); return true; }
    if (a === 'draft.reset') {
      if (Object.keys(storeProducts).length) {
        storeProducts = {};
        $('se-frame')?.contentWindow?.location.reload();
      }
      settingsDraft = structuredClone(siteNow());
      offerDraft = {};
      offerFreeSel = '';
      render();
      if ($('store-editor')?.open) storeRefresh();
      draftRemember();
      toast('Back to what is saved. Undo brings your changes back.');
      return true;
    }
    if (a.startsWith('store.')) return storeAction(a, id);
    if (a.startsWith('settings.')) return settingsAction(a, id);
    if (a.startsWith('offers.')) return offersAction(a, id);
    return false;
  }
  /* Buttons drawn by these pages (plain HTML, not React): their own actions here, anything else to the React Studio. */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-action]');
    if (!b || Object.keys(b).some(k => k.startsWith('__reactProps'))) return;
    const a = b.dataset.action, id = b.dataset.id;
    const run = /^(draft|store|settings|offers)\./.test(a) ? action(a, id).then(done => done || ctx.act(a, id, b)) : ctx.act(a, id, b);
    Promise.resolve(run).catch(err => {
      if ($('editor').open) $('form-error').textContent = err.message;
      else notice(err.message);
    });
  });

  /* ---- From the live Studio, unchanged except where it read the page-wide records (now S()) or the page (now V()). ---- */
  let settingsTab = "store",
    settingsDraft = null,
    settingsBusy = false;
  let storeProducts = {};
  const siteNow = () => KezetuhSite.merge(S().site),
    settingsDirty = () =>
      !!settingsDraft &&
      (KezetuhSite.fields.some((f) => !KezetuhSite.same(settingsDraft[f.key], siteNow()[f.key])) || Object.keys(storeProducts).length > 0);
  /* Font, colour, weight and underline for one piece of wording, tucked under it. */
  /* Word-style editing: select letters or words, then bold, italic, underline, a colour, a font or a size for just those.
   The box shows the result; what is saved is the wording with its marks ({{c=…;f=…;s=…}}words{{/}}, **bold**, *italic*, __underline__). */
  const richIcon = (d) =>
    `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  function richBox(f, id, value) {
    const single = f.kind === "text",
      cmd = (c, face, name, cls = "") =>
        `<button type="button" class="rich-tool${cls}" data-rich-cmd="${c}" aria-label="${name}" title="${name}">${face}</button>`;
    return `<div class="rich-box"><div class="rich-bar" role="toolbar" aria-label="Formatting for the selected words">${cmd("bold", "<b>B</b>", "Bold")}${cmd("italic", "<i>I</i>", "Italic")}${cmd("underline", "<u>U</u>", "Underline")}<label class="rich-tool rich-colour" title="Colour of the selected words"><span aria-hidden="true">A</span><i></i><input type="color" data-rich-colour value="#8a3b2f" aria-label="Colour of the selected words"></label><i class="rich-sep" aria-hidden="true"></i>${cmd("smaller", "<span>A</span><small>−</small>", "Smaller")}${cmd("bigger", "<span>A</span><small>+</small>", "Larger")}<i class="rich-sep" aria-hidden="true"></i>${cmd("clear", richIcon("M4 7h11M9 7l-3 13M15 15l5 5M20 15l-5 5"), "Clear formatting")}<select class="rich-font" data-rich-font data-kz-inline aria-label="Font of the selected words">${((o) => `<option value="" selected>${esc(o ? o + " (Original)" : "Original")}</option>`)(richOrigFont(f))}${Object.keys(
      KezetuhSite.fonts,
    )
      .filter((n) => n !== richOrigFont(f))
      .map((n) => `<option value="${esc(n)}">${esc(n)}</option>`)
      .join(
        "",
      )}</select></div><div id="${id}" class="rich-edit${single ? " single" : ""}" style="font-family:${esc(KezetuhSite.fonts[richOrigFont(f)]?.css || "inherit")}" contenteditable="true" role="textbox" aria-multiline="${!single}" aria-label="${esc(f.label)}" data-rich="${f.key}" spellcheck="true">${KezetuhSite.rich(value)}</div></div>`;
  }
  let richRange = null;
  /* The design's own font for a wording box (its whole-text font if one is chosen in Font & Style). */
  const richOrigFont = (f) =>
    (settingsDraft && KezetuhSite.fonts[settingsDraft["font_" + f.key]] ? settingsDraft["font_" + f.key] : "") ||
    KezetuhSite.originalFonts["font_" + f.key] ||
    "";
  /* The font list shows the font where the cursor is: a font given to those words, else the wording's own. */
  function richShowFont(ed) {
    const pick = ed?.closest(".rich-box")?.querySelector("[data-rich-font]");
    if (!pick) return;
    const sel = getSelection();
    let at = sel.rangeCount && ed.contains(sel.anchorNode) ? sel.anchorNode : null;
    if (!at) {
      const w = document.createTreeWalker(ed, 4);
      let n;
      while ((n = w.nextNode()) && !n.nodeValue.trim());
      at = n;
    }
    let key = "";
    for (let x = at?.nodeType === 3 ? at.parentElement : at; x && x !== ed; x = x.parentElement) {
      const fam = x.style?.fontFamily || x.getAttribute?.("face");
      if (fam) {
        key = richFontKey(fam);
        break;
      }
    }
    const orig = pick.options[0]?.textContent.replace(/ \(Original\)$/, "") || "";
    if (key === orig) key = "";
    for (const o of pick.options) {
      const on = o.value === key;
      if (on !== o.hasAttribute("selected")) o.toggleAttribute("selected", on);
    }
    pick.value = key;
  }
  document.addEventListener("selectionchange", () => {
    const sel = getSelection();
    if (!sel.rangeCount) return;
    const r = sel.getRangeAt(0),
      ed =
        r.commonAncestorContainer.nodeType === 1
          ? r.commonAncestorContainer.closest?.(".rich-edit")
          : r.commonAncestorContainer.parentElement?.closest(".rich-edit");
    if (ed) {
      richRange = { ed, range: r.cloneRange() };
      richShowFont(ed);
    }
  });
  const richRestore = (ed) => {
    if (!richRange || richRange.ed !== ed) return false;
    ed.focus();
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(richRange.range);
    return !richRange.range.collapsed;
  };
  /* The colour, font and size as the reader sees them, read back from the box. */
  const richHex = (c) => {
    c = String(c || "")
      .trim()
      .toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(c)) return c;
    if (/^#[0-9a-f]{3}$/.test(c)) return "#" + [...c.slice(1)].map((x) => x + x).join("");
    const m = c.match(/\d+(\.\d+)?/g);
    return /^rgb/.test(c) && m
      ? "#" +
          m
            .slice(0, 3)
            .map((v) => Math.round(+v).toString(16).padStart(2, "0"))
            .join("")
      : "";
  };
  const richFontKey = (css) => {
    const first = String(css).split(",")[0].replace(/["']/g, "").trim().toLowerCase();
    return Object.entries(KezetuhSite.fonts).find(([, v]) => v.css.split(",")[0].replace(/["']/g, "").trim().toLowerCase() === first)?.[0] || "";
  };
  function richRead(ed) {
    const px = parseFloat((ed.ownerDocument.defaultView || window).getComputedStyle(ed).fontSize) || 16,
      runs = [],
      push = (t, f) => {
        const last = runs.at(-1);
        if (last && JSON.stringify(last.f) === JSON.stringify(f)) last.t += t;
        else runs.push({ t, f });
      };
    /* Read from the marks themselves (tags and their styles), nearest first, up to the box. */
    const fmt = (el) => {
      const f = { b: false, i: false, u: false, c: "", f: "", s: 0 };
      let pct = 1,
        size = 0;
      for (let x = el; x && x !== ed; x = x.parentElement) {
        const st = x.style || {},
          tag = x.nodeName,
          w = st.fontWeight;
        if (!f.b && (tag === "B" || tag === "STRONG" || w === "bold" || +w >= 600)) f.b = true;
        if (!f.i && (tag === "I" || tag === "EM" || st.fontStyle === "italic")) f.i = true;
        if (!f.u && (tag === "U" || /underline/.test((st.textDecoration || "") + " " + (st.textDecorationLine || "")))) f.u = true;
        if (!f.c && (st.color || x.getAttribute?.("color"))) f.c = richHex(st.color || x.getAttribute("color"));
        if (!f.f && (st.fontFamily || x.getAttribute?.("face"))) f.f = richFontKey(st.fontFamily || x.getAttribute("face"));
        if (!size && st.fontSize) {
          if (/%$/.test(st.fontSize)) pct *= parseFloat(st.fontSize) / 100;
          else if (/px$/.test(st.fontSize)) size = (parseFloat(st.fontSize) / px) * pct;
        }
      }
      const pc = Math.round((size || pct) * 20) * 5;
      f.s = pc >= 50 && pc !== 100 ? Math.min(300, pc) : 0;
      return f;
    };
    const walk = (node, first) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) {
          if (n.textContent) push(n.textContent.replace(/\u00a0/g, " "), fmt(n.parentElement));
        } else if (n.nodeName === "BR") push("\n", {});
        else if (n.nodeType === 1) {
          const block = /^(DIV|P)$/.test(n.nodeName);
          if (block && runs.length && !runs.at(-1).t.endsWith("\n")) push("\n", {});
          walk(n);
        }
      }
    };
    walk(ed);
    let out = "";
    for (const r of runs)
      for (const [k, part] of r.t.split("\n").entries()) {
        if (k) out += "\n";
        if (!part) continue;
        const lead = part.match(/^\s*/)[0],
          tail = part.match(/\s*$/)[0],
          core = part.trim();
        if (!core) {
          out += part;
          continue;
        }
        let w = core.replace(/[*_]/g, "");
        if (r.f.u) w = "__" + w + "__";
        if (r.f.i) w = "*" + w + "*";
        if (r.f.b) w = "**" + w + "**";
        const spec = [r.f.c && "c=" + r.f.c, r.f.f && "f=" + r.f.f, r.f.s && "s=" + r.f.s].filter(Boolean).join(";");
        out += lead + (spec ? "{{" + spec + "}}" + w + "{{/}}" : w) + tail;
      }
    return ed.classList.contains("single") ? out.replace(/\n+/g, " ").trim() : out.replace(/\n{3,}/g, "\n\n").trim();
  }
  /* After an edit: the draft follows the box, and Save shows there is something to save (without redrawing the box). */
  /* Where the cursor is, as a count of characters, so the box can be drawn again and the cursor put back. */
  const richCaret = (ed) => {
    const sel = getSelection();
    if (!sel.rangeCount || !ed.contains(sel.anchorNode)) return -1;
    const r = document.createRange();
    r.selectNodeContents(ed);
    r.setEnd(sel.anchorNode, sel.anchorOffset);
    return r.toString().length;
  };
  function richCaretTo(ed, at) {
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    let n,
      left = at;
    while ((n = w.nextNode())) {
      if (left <= n.length) {
        const r = document.createRange();
        r.setStart(n, left);
        r.collapse(true);
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        return;
      }
      left -= n.length;
    }
    ed.focus();
  }
  function richChanged(ed) {
    if (!settingsDraft) return;
    const was = V() === "offers" ? offersDirty() : settingsDirty();
    settingsDraft[ed.dataset.rich] = richRead(ed);
    const dirty = V() === "offers" ? offersDirty() : settingsDirty();
    /* The first change shows the unsaved note: the page is drawn again with the cursor where it was. */
    if ($("store-editor")?.open && ed.closest("#store-editor")) {
      storeSend();
      const save = document.querySelector('#se-actions [data-action="settings.save"]');
      if (save) {
        save.disabled = !dirty;
        save.textContent = dirty ? "Save settings" : "Saved";
      }
      return;
    }
    if (was !== dirty && V() === "settings") {
      const key = ed.dataset.rich,
        at = richCaret(ed);
      render();
      const again = document.querySelector('[data-rich="' + key + '"]');
      if (again) {
        again.focus();
        if (at >= 0) richCaretTo(again, at);
      }
      return;
    }
    const save = document.querySelector('#page-actions [data-action="settings.save"],#page-actions [data-action="offers.save"]');
    if (save) {
      save.disabled = !dirty;
      save.textContent = dirty ? (V() === "offers" ? "Save offers" : "Save settings") : "Saved";
    }
    if ($("offers-side-save")) $("offers-side-save").innerHTML = offerSaveBar();
    historyButtons();
  }
  /* With nothing selected, the change is made to the whole wording. */
  function richApply(ed, how) {
    if (!richRestore(ed)) {
      ed.focus();
      const all = document.createRange();
      all.selectNodeContents(ed);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(all);
      richRange = { ed, range: all.cloneRange() };
    }
    document.execCommand("styleWithCSS", false, true);
    how();
    richChanged(ed);
    ed.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function richSize(ed, dir) {
    richApply(ed, () => {
      const px = parseFloat(getComputedStyle(ed).fontSize),
        sel = getSelection(),
        at = sel.anchorNode?.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode,
        now = parseFloat(getComputedStyle(at || ed).fontSize) / px,
        next = Math.min(3, Math.max(0.5, Math.round((now + dir * 0.1) * 20) / 20));
      /* The browser marks the words with its largest size; that mark is then set to the size wanted, in place, so the words keep their other styles and stay selected. */
      document.execCommand("fontSize", false, "7");
      const size = Math.round(next * px * 10) / 10 + "px";
      ed.querySelectorAll('font[size="7"],[style*="xxx-large"]').forEach((el) => {
        el.querySelectorAll('[style*="font-size"]').forEach((x) => (x.style.fontSize = ""));
        if (el.nodeName === "FONT") {
          const span = document.createElement("span");
          span.style.fontSize = size;
          for (const a of ["color", "face"]) if (el.getAttribute(a)) span.style[a === "face" ? "fontFamily" : "color"] = el.getAttribute(a);
          span.append(...el.childNodes);
          el.replaceWith(span);
        } else el.style.fontSize = size;
      });
      const kept = getSelection();
      if (kept.rangeCount) richRange = { ed, range: kept.getRangeAt(0).cloneRange() };
    });
  }
  document.addEventListener("mousedown", (e) => {
    if (e.target.closest(".rich-bar button")) e.preventDefault();
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rich-cmd]");
    if (!b) return;
    const ed = b.closest(".rich-box").querySelector(".rich-edit"),
      c = b.dataset.richCmd;
    if (c === "smaller" || c === "bigger") richSize(ed, c === "bigger" ? 1 : -1);
    else if (c === "clear") richApply(ed, () => document.execCommand("removeFormat"));
    else richApply(ed, () => document.execCommand(c));
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset?.richColour === undefined) return;
    const ed = t.closest(".rich-box")?.querySelector(".rich-edit");
    if (!ed) return;
    t.closest(".rich-colour").style.setProperty("--pick", t.value);
    richApply(ed, () => document.execCommand("foreColor", false, t.value));
  });
  document.addEventListener("change", (e) => {
    const t = e.target,
      ed = t.closest?.(".rich-box")?.querySelector(".rich-edit");
    if (!ed) return;
    if (t.dataset.richColour !== undefined) {
      t.closest(".rich-colour").style.setProperty("--pick", t.value);
      richApply(ed, () => document.execCommand("foreColor", false, t.value));
    } else if (t.dataset.richFont !== undefined) {
      if (t.value === "") {
        richApply(ed, () => {
          const sel = getSelection();
          if (!sel.rangeCount) return;
          const r = sel.getRangeAt(0);
          ed.querySelectorAll('[style*="font-family"],font[face]').forEach((el) => {
            if (r.intersectsNode(el)) {
              el.style.fontFamily = "";
              el.removeAttribute("face");
            }
          });
        });
      } else {
        const font = KezetuhSite.fonts[t.value];
        richFontsLoad();
        richApply(ed, () => document.execCommand("fontName", false, font.css));
      }
      richShowFont(ed);
    }
  });
  document.addEventListener("input", (e) => {
    const ed = e.target.closest?.(".rich-edit");
    if (ed) richChanged(ed);
  });
  document.addEventListener("paste", (e) => {
    const ed = e.target.closest?.(".rich-edit");
    if (!ed) return;
    e.preventDefault();
    const text = (e.clipboardData?.getData("text/plain") || "").replace(/\r\n/g, "\n");
    document.execCommand("insertText", false, ed.classList.contains("single") ? text.replace(/\n+/g, " ") : text);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.closest?.(".rich-edit.single")) e.preventDefault();
  });
  /* Every listed font, so the box can show any font picked for part of the wording (a font file is only fetched when used). */
  function richFontsLoad() {
    if ($("rich-fonts")) return;
    const link = document.createElement("link");
    link.id = "rich-fonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?" +
      Object.values(KezetuhSite.fonts)
        .filter((f) => f.load)
        .map((f) => "family=" + f.load)
        .join("&") +
      "&display=swap";
    document.head.append(link);
  }
  /* Buttons: where the words sit inside, which way they run (across, up or down) and a tilt. */
  function settingsButtonText(al, dir, tilt) {
    if (!al) return "";
    const a = settingsDraft[al.key] || "",
      d = settingsDraft[dir.key] || "",
      t = Number(settingsDraft[tilt.key]) || 0,
      lines = { left: "M4 6h16M4 10h10M4 14h16M4 18h10", center: "M4 6h16M7 10h10M4 14h16M7 18h10", right: "M4 6h16M10 10h10M4 14h16M10 18h10" };
    return `<div class="setting-align"><label>Text In Button</label><div class="seg align-seg" role="group" aria-label="${esc(al.label)}"><button type="button" data-action="settings.pick" data-id="${al.key}:" aria-pressed="${a === ""}"><span class="fit-line">Original</span></button>${["left", "center", "right"].map((k) => `<button type="button" data-action="settings.pick" data-id="${al.key}:${k}" aria-pressed="${a === k}" aria-label="${k === "center" ? "Centre" : k[0].toUpperCase() + k.slice(1)}">${richIcon(lines[k])}</button>`).join("")}</div></div>
  <div class="setting-align"><label>Text Direction</label><div class="seg" role="group" aria-label="${esc(dir.label)}">${[
    ["", "Across"],
    ["up", "Up"],
    ["down", "Down"],
  ]
    .map(
      ([k, n]) =>
        `<button type="button" data-action="settings.pick" data-id="${dir.key}:${k}" aria-pressed="${d === k}"><span class="fit-line">${n}</span></button>`,
    )
    .join("")}</div></div>
  <div class="setting-align"><label for="s-${tilt.key}">Text Tilt</label><div class="pe-slide"><input id="s-${tilt.key}" type="range" min="-45" max="45" step="1" value="${t}" data-setting="${tilt.key}"><output>${t > 0 ? "+" : ""}${t}°</output></div></div>`;
  }
  /* Edit The Storefront: the real storefront, full size, in a frame. A tap on any text opens its controls beside it (the same controls
   as in Settings: a text with its own setting opens that setting; any other text gets its words and look, kept in Edit On The Page);
   a held drag moves it. Move Around lets the page work as usual to reach other parts. */
  let storeView = "desktop",
    storeMode = "edit",
    storeSel = null,
    storeTimer = 0;
  /* Words typed on the page: they go to the same setting as the field in the side (and in Settings), as they are typed. */
  function storeTyped(info, done) {
    const el = $("se-frame")?.contentDocument?.querySelector("[data-kz-typing]");
    if (el && info.field) {
      const f = KezetuhSite.fields.find((v) => v.key === info.field);
      if (f) {
        let v = f.marks ? richRead(el) : el.textContent.replace(/\s+/g, " ").trim();
        if (f.kind === "text") v = v.replace(/\n+/g, " ").trim();
        settingsDraft[f.key] = v;
        const box = document.querySelector('#se-side [data-rich="' + f.key + '"]');
        if (box && document.activeElement !== box) box.innerHTML = KezetuhSite.rich(v);
        const inp = document.querySelector('#se-side [data-setting="' + f.key + '"]');
        if (inp && document.activeElement !== inp) inp.value = v;
      }
    } else if (el && !info.dynamic) {
      const w = { ...(settingsDraft.storeWords || {}) },
        v = el.textContent.replace(/\s+/g, " ").trim();
      if (v && v !== info.text) w[info.key] = v;
      else delete w[info.key];
      settingsDraft.storeWords = w;
      const inp = document.querySelector("#se-side [data-store-words]");
      if (inp && document.activeElement !== inp) inp.value = v;
    }
    storeSaveState();
    clearTimeout(historyTimer);
    historyTimer = setTimeout(draftRemember, 500);
    if (done) storeSend();
  }
  /* A product's name, description or pieces typed on the page: kept until Save Settings, which saves the product too. */
  function storeProductPatch(id, patch) {
    const p = pby(id);
    if (!p) return;
    storeProducts[id] = { ...(storeProducts[id] || {}), ...patch };
    storeSaveState();
    const what = patch.pieceWeight ? "Piece weight " + patch.pieceWeight + " g" : patch.name ? "Name" : "Description";
    toast(what + " changed for " + p.name + ". Save Settings saves the product too.");
  }
  const storeLookKey = (info) => (info.id ? "id|" + info.id : info.key);
  function storeOpen() {
    if (!settingsDraft) settingsDraft = structuredClone(siteNow());
    draftHistory.list = [];
    draftHistory.at = -1;
    draftRemember();
    let d = $("store-editor");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "store-editor";
      d.className = "store-editor";
      d.setAttribute("aria-labelledby", "se-title");
      d.innerHTML = `<div class="se-head"><h2 id="se-title">Edit The Storefront</h2><div class="seg" id="se-view" role="group" aria-label="Screen"></div><div class="seg" id="se-mode" role="group" aria-label="Mode"></div><div class="se-actions" id="se-actions"></div></div><div class="se-body"><div class="se-stage" id="se-stage"><iframe id="se-frame" src="/?siteEdit=1" title="Your storefront"></iframe></div><aside class="se-side" id="se-side"></aside></div>`;
      document.body.append(d);
      d.addEventListener("cancel", (e) => {
        e.preventDefault();
        storeClose();
      });
      addEventListener("resize", () => {
        if ($("store-editor")?.open) storeFit();
      });
    }
    storeSel = null;
    if (innerWidth <= 700) storeView = "phone";
    d.showModal();
    storeRefresh();
    requestAnimationFrame(storeFit);
    richFontsLoad();
  }
  function storeClose() {
    $("store-editor")?.close();
    storeSel = null;
    render();
  }
  function storeFit() {
    const st = $("se-stage"),
      f = $("se-frame");
    if (!st || !f) return;
    const w = st.clientWidth,
      h = st.clientHeight,
      fw = storeView === "phone" ? 390 : 1366,
      k = Math.min(1, w / fw);
    f.style.width = fw + "px";
    f.style.height = Math.round(h / k) + "px";
    f.style.transform = `scale(${k})`;
    f.style.marginLeft = Math.max(0, (w - fw * k) / 2) + "px";
  }
  function storeSend() {
    if (storeFrame) return;
    storeFrame = requestAnimationFrame(() => {
      storeFrame = 0;
      const f = $("se-frame");
      try {
        f?.contentWindow?.postMessage({ type: "kz-store-preview", site: settingsDraft, edit: storeMode === "edit" }, location.origin);
      } catch {}
    });
  }
  function storeRefresh() {
    if (!$("store-editor")?.open) return;
    const dirty = offersDirty();
    $("se-view").innerHTML = [
      ["desktop", "Computer"],
      ["phone", "Phone"],
    ]
      .map(([k, n]) => button(`<span class="fit-line">${n}</span>`, "store.view", k, "", `aria-pressed="${storeView === k}"`))
      .join("");
    $("se-mode").innerHTML = [
      ["edit", "Edit"],
      ["use", "Move Around"],
    ]
      .map(([k, n]) => button(`<span class="fit-line">${n}</span>`, "store.mode", k, "", `aria-pressed="${storeMode === k}"`))
      .join("");
    $("se-actions").innerHTML =
      historyBar() +
      button(dirty ? "Save settings" : "Saved", "settings.save", "", "primary", dirty ? "" : "disabled") +
      button("Done", "store.close", "", "secondary");
    historyButtons();
    offerView = storeView;
    if (!storeSel?.banner && offerEditing) {
      offerEditing = false;
      offerFreeSel = "";
      offerPreviewSend();
    }
    const side = $("se-side"),
      at = side.scrollTop,
      same = side.dataset.part === (storeSel?.banner ? storeSel.part : "");
    side.innerHTML = storeSide();
    side.dataset.part = storeSel?.banner ? storeSel.part : "";
    side.querySelectorAll(".rich-edit").forEach(richShowFont);
    fitLines($("store-editor"));
    {
      const fl = [...document.querySelectorAll("#se-view .fit-line,#se-mode .fit-line")],
        min = Math.min(...fl.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      fl.forEach((e) => (e.style.fontSize = min + "px"));
    }
    if (storeSel?.banner) {
      if (same) side.scrollTop = at;
      else requestAnimationFrame(() => offerJump(storeSel.part || "picture", false));
    }
    storeSend();
  }
  function storeSide() {
    if (storeSel?.banner)
      return `<div class="se-pick se-banner"><span class="eyebrow">Festival Banner</span><div id="offer-edit-bar">${offerEditBar()}</div><div id="offer-free-tools">${offerFreeTools()}</div><div id="offers-body">${offersBody()}</div></div>`;
    if (!storeSel)
      return `<p class="se-hint">${storeMode === "edit" ? "Tap any text on the page to change it. Hold and drag a text to move it." : "The page works as usual: open a product, the box or any part you want to edit, then switch back to Edit."}</p>`;
    if (storeSel.field) {
      const f = KezetuhSite.fields.find((v) => v.key === storeSel.field);
      if (!f) return "";
      settingsOpen.add(f.key);
      return `<div class="se-pick"><span class="eyebrow">${esc(f.group)}</span><div class="form-grid settings-grid">${f.kind === "part" ? `<div class="full part-style"><label>${esc(f.label)}</label>${settingsStyle(f)}<p class="field-note">${esc(f.note || "")}</p></div>` : settingsField(f)}</div><p class="field-note">The same setting is under Settings → ${esc((KezetuhSite.tabs.find((t) => t[0] === f.tab) || ["", "Storefront"])[1])} → ${esc(f.group)}.</p></div>`;
    }
    return `<div class="se-pick"><span class="eyebrow">Text On The Page</span>${storeTextControls(storeSel)}<p class="field-note">Kept under Settings → Storefront → Edit On The Page.</p></div>`;
  }
  /* The controls for a text without its own setting: its words (unless they follow the choices), font, colour, size, bold, italic,
   underline, alignment and position. Used beside the page and in Settings. */
  function storeTextControls(info) {
    const key = storeLookKey(info),
      l = (settingsDraft.storeLook || {})[key] || {},
      words = (settingsDraft.storeWords || {})[info.key],
      orig = info.font || "",
      size = l.s || 100,
      id = key.replace(/[^a-z0-9]/gi, "-"),
      lines = { left: "M4 6h16M4 10h10M4 14h16M4 18h10", center: "M4 6h16M7 10h10M4 14h16M7 18h10", right: "M4 6h16M10 10h10M4 14h16M10 18h10" },
      cmd = (c, face, name, on) =>
        `<button type="button" class="rich-tool" data-action="store.look" data-id="${esc(key)}::${c}" aria-label="${name}" title="${name}" aria-pressed="${!!on}">${face}</button>`;
    return `<div class="store-text" data-store-key="${esc(key)}">${info.dynamic ? `<p class="field-note">This text follows the choices (${esc(info.text)}), so its words stay automatic. Its look can change.</p>` : `<label for="sw-${id}">Words</label><input id="sw-${id}" data-store-words="${esc(info.key)}" value="${esc(words ?? info.text)}" maxlength="120"><p class="field-note">Original: ${esc(info.text)}</p>`}
    <div class="store-row"><label>Style</label><div class="rich-bar">${cmd("b", "<b>B</b>", "Bold", l.b)}${cmd("i", "<i>I</i>", "Italic", l.i)}${cmd("u", "<u>U</u>", "Underline", l.u)}<label class="rich-tool rich-colour" title="Colour" style="--pick:${esc(l.c || "#8a3b2f")}"><span aria-hidden="true">A</span><i></i><input type="color" data-store-colour="${esc(key)}" value="${esc(l.c || "#8a3b2f")}" aria-label="Colour"></label>${l.c ? button("Clear", "store.look", key + "::c-clear", "text-button") : ""}</div></div>
    <div class="store-row"><label for="sf-${id}">Font</label><select id="sf-${id}" data-store-font="${esc(key)}"><option value="">${esc(orig ? orig + " (Original)" : "Original")}</option>${Object.entries(
      KezetuhSite.fonts,
    )
      .filter(([n]) => n !== orig)
      .map(([n, v]) => `<option value="${esc(n)}" ${l.f === n ? "selected" : ""}>${esc(n)} · ${v.kind}</option>`)
      .join("")}</select></div>
    <div class="store-row"><label>Size</label><div class="size-step">${button("−", "store.look", key + "::s-5", "secondary", 'aria-label="Smaller"')}<output>${size}%</output>${button("+", "store.look", key + "::s+5", "secondary", 'aria-label="Larger"')}</div></div>
    <div class="store-row"><label>Alignment</label><div class="seg align-seg free-align">${button('<span class="fit-line">Original</span>', "store.look", key + "::a-", "", `aria-pressed="${!l.a}"`)}${["left", "center", "right"].map((a) => `<button type="button" data-action="store.look" data-id="${esc(key)}::a-${a}" aria-pressed="${l.a === a}" aria-label="${a === "center" ? "Centre" : a[0].toUpperCase() + a.slice(1)}">${richIcon(lines[a])}</button>`).join("")}</div></div>
    <div class="store-row"><label>Position</label><div class="move-step">${[
      [-4, 0, "Move Left", "M15 5l-7 7 7 7"],
      [0, -4, "Move Up", "M5 15l7-7 7 7"],
      [0, 4, "Move Down", "M5 9l7 7 7-7"],
      [4, 0, "Move Right", "M9 5l7 7-7 7"],
    ]
      .map(([x, y, n, d]) => button(richIcon(d), "store.look", key + "::m" + x + "," + y, "secondary", `aria-label="${n}" title="${n}"`))
      .join(
        "",
      )}<output>${l.x || l.y ? `${l.x > 0 ? "+" : ""}${l.x || 0} · ${l.y > 0 ? "+" : ""}${l.y || 0}` : "Original"}</output>${button("Reset", "store.look", key + "::m-reset", "secondary", l.x || l.y ? "" : "disabled")}</div></div>
    ${button("Back To Original", "store.look", key + "::all-" + (info.dynamic ? "" : info.key), "secondary")}</div>`;
  }
  /* Settings → Storefront → Edit On The Page: every text changed on the page, each with the same controls. */
  function storeChangedList() {
    const words = settingsDraft.storeWords || {},
      looks = settingsDraft.storeLook || {},
      keys = [...new Set([...Object.keys(words), ...Object.keys(looks)])];
    return `<div class="full store-changed"><p>${button("Open The Storefront Editor", "store.open", "", "primary")}</p><p class="field-note">Tap any text on your storefront to change its words or look, or hold and drag it to move it.</p>${
      keys.length
        ? keys
            .map((k) => {
              const idKey = k.startsWith("id|"),
                text = idKey ? "" : k.slice(k.indexOf("|") + 1);
              return `<details class="store-changed-item"><summary>${esc(idKey ? "Text in " + k.slice(3).replace(/-/g, " ") : text)}${words[k] ? ` → <b>${esc(words[k])}</b>` : ""}</summary>${storeTextControls({ key: idKey ? "" : k, id: idKey ? k.slice(3) : "", text: text || k.slice(3), dynamic: idKey, font: "" })}</details>`;
            })
            .join("")
        : '<p class="field-note">Nothing has been changed on the page yet.</p>'
    }</div>`;
  }
  /* Alignment: the design's own, or left, centre, right or justified. */
  function settingsAlign(field) {
    if (!field) return "";
    const v = settingsDraft[field.key] || "";
    const lines = {
      left: "M4 6h16M4 10h10M4 14h16M4 18h10",
      centre: "M4 6h16M7 10h10M4 14h16M7 18h10",
      right: "M4 6h16M10 10h10M4 14h16M10 18h10",
      justify: "M4 6h16M4 10h16M4 14h16M4 18h16",
    };
    return `<div class="setting-align"><label>Alignment</label><div class="seg align-seg" role="group" aria-label="${esc(field.label)}"><button type="button" data-action="settings.pick" data-id="${field.key}:" aria-pressed="${v === ""}"><span class="fit-line">Original</span></button>${[
      ["left", "Left"],
      ["centre", "Centre"],
      ["right", "Right"],
      ["justify", "Justify"],
    ]
      .map(
        ([k, name]) =>
          `<button type="button" data-action="settings.pick" data-id="${field.key}:${k}" aria-pressed="${v === k}" aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="${lines[k]}"/></svg></button>`,
      )
      .join("")}</div></div>`;
  }
  /* Position: move the wording freely, 4px a tap, from where the design puts it. */
  function settingsMove(field) {
    if (!field) return "";
    const [x, y] = String(settingsDraft[field.key] || "0,0")
        .split(",")
        .map(Number),
      arrow = (dx, dy, name, d) =>
        button(
          `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`,
          "settings.move",
          field.key + ":" + dx + ":" + dy,
          "secondary",
          `aria-label="${name}" title="${name}"`,
        );
    return `<div class="setting-move"><label>Position</label><div class="move-step">${arrow(-4, 0, "Move Left", "M15 5l-7 7 7 7")}${arrow(0, -4, "Move Up", "M5 15l7-7 7 7")}${arrow(0, 4, "Move Down", "M5 9l7 7 7-7")}${arrow(4, 0, "Move Right", "M9 5l7 7-7 7")}<output>${x || y ? `${x > 0 ? "+" : ""}${x} · ${y > 0 ? "+" : ""}${y}` : "Original"}</output>${button("Reset", "settings.move", field.key + ":reset", "secondary", x || y ? "" : "disabled")}</div></div>`;
  }
  /* Every font list: the design's own font first as "Georgia (Original)" (the original value), then the other fonts. */
  const fontOptions = (key, value) => {
    const orig = KezetuhSite.originalFonts[key] || "";
    return (
      `<option value="">${esc(orig ? orig + " (Original)" : "Original")}</option>` +
      Object.entries(KezetuhSite.fonts)
        .filter(([name]) => name !== orig)
        .map(([name, v]) => `<option value="${esc(name)}" ${value === name ? "selected" : ""}>${esc(name)} · ${v.kind}</option>`)
        .join("")
    );
  };
  /* Text size: − and + in 5% steps, from half to double the design's own size. */
  function settingsSize(field) {
    if (!field) return "";
    const v = Number(settingsDraft[field.key]) || 100;
    return `<div class="setting-size"><label>Size</label><div class="size-step" role="group" aria-label="${esc(field.label)}">${button("−", "settings.size", field.key + ":-5", "secondary", `aria-label="Smaller"${v <= 50 ? " disabled" : ""}`)}<output>${v}%</output>${button("+", "settings.size", field.key + ":5", "secondary", `aria-label="Larger"${v >= 200 ? " disabled" : ""}`)}</div></div>`;
  }
  function settingsStyle(f) {
    const of = (prefix) => KezetuhSite.fields.find((v) => v.key === prefix + f.key),
      font = of("font_"),
      tint = of("color_"),
      style = of("style_"),
      line = of("line_"),
      size = of("size_"),
      align = of("align_"),
      move = of("move_"),
      btnAlign = of("btnalign_"),
      btnDir = of("btndir_"),
      btnTilt = of("btntilt_");
    if (!font) return "";
    const colour = settingsDraft[tint.key],
      set = [font, tint, style, line, size, align, move, btnAlign, btnDir, btnTilt].some(
        (v) => v && !KezetuhSite.same(settingsDraft[v.key], v.original),
      );
    return `<details class="setting-style" ${set || settingsOpen.has(f.key) ? "open" : ""} data-style="${f.key}"><summary>Font & Style${set ? " · Changed" : ""}</summary><div class="setting-style-grid"><div><label for="s-${font.key}">Font</label><select id="s-${font.key}" data-setting="${font.key}">${fontOptions(font.key, settingsDraft[font.key])}</select></div><div><label for="s-${style.key}">Style</label><select id="s-${style.key}" data-setting="${style.key}"><option value="">Original</option>${Object.entries(
      KezetuhSite.styles,
    )
      .map(([key, v]) => `<option value="${key}" ${settingsDraft[style.key] === key ? "selected" : ""}>${v.name}</option>`)
      .join(
        "",
      )}</select></div><div><label for="s-${tint.key}">Colour</label><div class="colour-row"><span class="colour-well" style="--well-colour:${esc(colour || "#382019")}"><input id="s-${tint.key}" type="color" data-setting="${tint.key}" value="${esc(colour || "#382019")}"></span><span class="colour-hex">${colour ? esc(colour.toUpperCase()) : "Original"}</span>${colour ? button("Clear", "settings.reset", tint.key, "text-button setting-reset") : ""}</div></div><div><label class="check"><input type="checkbox" data-setting="${line.key}" ${settingsDraft[line.key] ? "checked" : ""}> Underline</label></div>${f.tab === "offer" && settingsDraft.offerFree?.on ? '<p class="field-note setting-free-note">In Free Design this wording’s size and place are set on the preview (drag it, or use Text Size under the preview).</p>' : settingsSize(size)}${settingsAlign(align)}${f.tab === "offer" && settingsDraft.offerFree?.on ? "" : settingsMove(move)}${settingsButtonText(btnAlign, btnDir, btnTilt)}</div></details>`;
  }
  const settingsOpen = new Set();
  document.addEventListener(
    "toggle",
    (e) => {
      const key = e.target.dataset?.style;
      if (key) {
        e.target.open ? settingsOpen.add(key) : settingsOpen.delete(key);
        if (e.target.open) fitLines(e.target);
      }
    },
    true,
  );
  /* B, I and U wrap the selected words in the box with their marks, or take the marks off again. */
  const settingsMarks = { b: "**", i: "*", u: "__" },
    settingsTools = (f) =>
      (f.marks && f.kind !== "list") || f.key === "ticker"
        ? `<span class="mark-tools" role="group" aria-label="Text style for selected words">${[
            ["b", "Bold", "<b>B</b>"],
            ["i", "Italic", "<i>I</i>"],
            ["u", "Underline", "<u>U</u>"],
          ]
            .map(
              ([key, name, face]) =>
                `<button type="button" class="mark" data-action="settings.mark" data-id="${f.key}:${key}" aria-label="${name}" title="${name} the selected words">${face}</button>`,
            )
            .join("")}</span>`
        : "";
  const settingsFont = (f) =>
    `<div class="setting-font"><label for="s-${f.key}">Font</label><select id="s-${f.key}" data-setting="${f.key}" data-kz-inline aria-label="${esc(f.label)}">${fontOptions(f.key, settingsDraft[f.key])}</select></div>`;
  function settingsSwatches(f) {
    const palette = f.kind === "palette",
      presets = palette ? KezetuhSite.palettes : KezetuhSite.tones,
      slotsKey = palette ? "themeSlots" : "toneSlots",
      value = settingsDraft[f.key],
      swatch = (id, name, colour) =>
        `<button type="button" class="swatch" data-action="settings.pick" data-id="${f.key}:${id}" aria-pressed="${value === id}"><i style="background:${esc(colour)}"></i>${esc(name)}</button>`,
      chosen = KezetuhSite.chosen(settingsDraft, f),
      weak = !palette && KezetuhSite.contrast(chosen) < 4.5;
    return `<div class="full"><label>${esc(f.label)}</label><div class="swatches" role="group" aria-label="${esc(f.label)}">${Object.entries(presets)
      .map(([id, p]) => swatch(id, p.name, p.main))
      .join(
        "",
      )}${settingsDraft[slotsKey].map((slot, i) => swatch("slot" + i, slot.name || "Colour " + (i + 1), slot.color)).join("")}</div>${f.note ? `<p class="field-note">${esc(f.note)}</p>` : ""}${weak ? '<p class="field-note negative">This colour is light for wording and may be hard to read on the cream background.</p>' : ""}</div>`;
  }
  function settingsSlots(f) {
    const slots = settingsDraft[f.key],
      target = f.key === "themeSlots" ? "palette" : "tone";
    return `<div class="full setting-slots"><label>${esc(f.label)} <span class="muted">${slots.length} of ${KezetuhSite.maxSlots}</span></label>${slots.map((slot, i) => `<div class="slot-row"><span class="colour-well" style="--well-colour:${esc(slot.color)}"><input type="color" value="${esc(slot.color)}" data-slot="${f.key}" data-index="${i}" data-part="color" aria-label="Colour ${i + 1}"></span><input type="text" value="${esc(slot.name)}" maxlength="24" placeholder="Name This Colour" data-slot="${f.key}" data-index="${i}" data-part="name" aria-label="Name of colour ${i + 1}">${button("Use", "settings.pick", target + ":slot" + i, "small")}${button("Remove", "settings.slotRemove", f.key + ":" + i, "text-button")}</div>`).join("")}${slots.length < KezetuhSite.maxSlots ? `<p>${button("+ Add your own colour", "settings.slotAdd", f.key, "small")}</p>` : '<p class="field-note">All seven places are used. Remove one to add another.</p>'}</div>`;
  }
  function settingsField(f) {
    const value = settingsDraft[f.key],
      partners = KezetuhSite.fields.filter((v) => v.partner === f.key),
      changed = !KezetuhSite.same(value, f.original) || partners.some((v) => !KezetuhSite.same(settingsDraft[v.key], v.original)),
      reset =
        f.tab === "offer"
          ? `<span class="setting-resets">${button("Reset To Last Saved", "settings.saved", f.key, "text-button setting-reset", offerUnsaved(f.key) ? "" : "hidden")}${changed ? button("Reset to original", "settings.reset", f.key, "text-button setting-reset") : ""}</span>`
          : changed
            ? button("Reset to original", "settings.reset", f.key, "text-button setting-reset")
            : "",
      note = f.note ? `<p class="field-note">${esc(f.note)}</p>` : "",
      id = "s-" + f.key,
      tools = settingsTools(f),
      head = `<div class="setting-head"><label for="${id}">${esc(f.label)}</label>${tools}</div>`,
      extra = note + settingsStyle(f) + reset;
    if (f.kind === "bool")
      return `<div class="full"><label class="check"><input type="checkbox" data-setting="${f.key}" ${value ? "checked" : ""}> ${esc(f.label)}</label>${note}</div>`;
    if (f.kind === "palette" || f.kind === "tone") return settingsSwatches(f);
    if (f.kind === "part") return `<div class="full part-style"><label>${esc(f.label)}</label>${settingsStyle(f)}${reset}</div>`;
    if (f.key === "storeWords") return storeChangedList();
    if (f.key === "storeLook") return "";
    if (f.kind === "words") {
      const rows = Object.entries(value || {});
      return `<div class="full word-setting">${note}<p>${button("Edit wording on the page", "settings.words", "", "secondary")}</p>${rows.length ? `<div class="word-list">${rows.map(([from, to]) => `<div class="word-row"><span><small>${esc((wordKinds[from.split("|")[0]] || "Text") + " · " + from.slice(from.indexOf("|") + 1))}</small><b>${esc(to)}</b></span>${button("Remove", "settings.wordRemove", from, "text-button")}</div>`).join("")}</div>` : '<p class="field-note">Nothing has been reworded yet.</p>'}</div>`;
    }
    if (f.kind === "delivery") {
      const rows = KezetuhSite.districts
        .map((name) => {
          const key = KezetuhSite.districtKey(name),
            v = value?.[key] || { available: true, chargeEnabled: name !== "Madurai", fee: null };
          return `<div class="delivery-rate-row"><strong>${esc(name)}</strong><label><input type="checkbox" data-delivery-field="${key}" data-part="available" ${v.available ? "checked" : ""}> Deliverable</label><label><input type="checkbox" data-delivery-field="${key}" data-part="chargeEnabled" ${v.chargeEnabled ? "checked" : ""}> Charge on</label><label class="delivery-fee"><span>Fee ₹</span><input type="number" min="0" max="100000" step="1" inputmode="numeric" placeholder="${name === "Madurai" ? "Free" : "Set fee"}" data-delivery-field="${key}" data-part="fee" value="${v.fee ?? ""}" ${v.chargeEnabled ? "" : "disabled"}></label></div>`;
        })
        .join("");
      return `<div class="full delivery-editor">${note}<p class="field-note">Deliverable across Tamil Nadu. Madurai delivery is free by default. For other districts, set a fee before confirming the total. You can pause delivery or switch each district’s fee on or off.</p><div class="delivery-rate-list">${rows}</div>${reset}</div>`;
    }
    if (f.kind === "slots") return settingsSlots(f);
    if (f.kind === "font")
      return `<div><label for="${id}">${esc(f.label.replace(/ Font$/, ""))}</label><select id="${id}" data-setting="${f.key}">${fontOptions(f.key, value)}</select>${settingsSize(partners.find((v) => v.kind === "scale"))}</div>`;
    if (f.kind === "choice")
      return `<div><label for="${id}">${esc(f.label)}</label><select id="${id}" data-setting="${f.key}">${Object.entries(f.options)
        .map(([key, label]) => `<option value="${key}" ${value === key ? "selected" : ""}>${esc(label)}</option>`)
        .join("")}</select>${note}</div>`;
    if (f.kind === "tint") {
      const shown = value || (f.follows === "main" ? KezetuhSite.colours(settingsDraft).main : f.follows);
      return `<div><label for="${id}">${esc(f.label)}</label><div class="colour-row"><span class="colour-well" style="--well-colour:${esc(shown)}"><input id="${id}" type="color" data-setting="${f.key}" value="${esc(shown)}"></span><span class="colour-hex">${value ? esc(String(value).toUpperCase()) : esc(f.followsLabel)}</span>${value ? button("Clear", "settings.reset", f.key, "text-button setting-reset") : ""}</div>${note}</div>`;
    }
    if (f.kind === "colour")
      return `<div><label for="${id}">${esc(f.label)}</label><div class="colour-row"><span class="colour-well" style="--well-colour:${esc(value)}"><input id="${id}" type="color" data-setting="${f.key}" value="${esc(value)}"></span><span class="colour-hex">${esc(String(value).toUpperCase())}</span></div>${note}${reset}</div>`;
    if (f.kind === "image")
      return `<div class="full setting-image"><label>${esc(f.label)}</label><div class="setting-image-row" data-photo-scope>${value ? `<img class="setting-thumb" src="${esc(imageUrl(value))}" alt="" decoding="async">` : '<span class="setting-thumb setting-thumb-empty">No Photo</span>'}<div class="setting-image-side"><div class="setting-image-buttons"><label for="${id}" class="secondary setting-pick">Choose photo</label>${value ? '<button type="button" class="secondary" data-photo-edit>Edit Photo</button>' : ""}</div><input id="${id}" type="file" accept="image/png,image/jpeg,image/webp" data-setting-file="${f.key}">${note}${reset}</div></div></div>`;
    if ((f.marks || f.key === "ticker") && ["text", "area", "rich", "list"].includes(f.kind))
      return `<div${["area", "rich"].includes(f.kind) ? ' class="full"' : ""}><div class="setting-head"><label for="${id}">${esc(f.label)}</label></div>${richBox(f, id, value)}${extra}</div>`;
    if (["area", "rich", "list"].includes(f.kind))
      return `<div${f.kind === "list" ? "" : ' class="full"'}>${head}<textarea id="${id}" data-setting="${f.key}" rows="${f.kind === "list" ? Math.min(9, Math.max(4, String(value).split("\n").length + 1)) : 3}">${esc(value)}</textarea>${extra}</div>`;
    return `<div>${head}<input id="${id}" data-setting="${f.key}" type="${f.kind === "number" ? "number" : f.kind === "email" ? "email" : f.kind === "date" ? "date" : "text"}" ${f.kind === "number" ? 'min="0" max="' + f.max + '" step="1" inputmode="numeric"' : ""} value="${esc(value)}">${extra}</div>`;
  }
  /* Section history stays scoped to one Settings group. */
  const settingsGroupHistory = new Map();
  const settingsGroupId = (group) => settingsTab + "::" + group;
  function settingsGroupFields(group) {
    return KezetuhSite.fields.filter((f) => f.tab === settingsTab && f.group === group);
  }
  function settingsGroupSnapshot(group, source = settingsDraft) {
    return JSON.stringify(
      Object.fromEntries(
        settingsGroupFields(group).map((f) => [f.key, source?.[f.key] === undefined ? { __kzMissing: true } : structuredClone(source[f.key])]),
      ),
    );
  }
  function settingsGroupHistoryFor(group) {
    const id = settingsGroupId(group);
    let h = settingsGroupHistory.get(id);
    if (!h) {
      h = { list: [settingsGroupSnapshot(group)], at: 0 };
      settingsGroupHistory.set(id, h);
    }
    return h;
  }
  function settingsGroupRefresh(group) {
    const box = [...document.querySelectorAll("[data-settings-actions]")].find((el) => el.dataset.settingsActions === group);
    if (!box) return;
    const h = settingsGroupHistoryFor(group),
      current = JSON.parse(settingsGroupSnapshot(group)),
      saved = siteNow(),
      defaults = KezetuhSite.defaults,
      dirty = Object.keys(current).some((k) => !KezetuhSite.same(current[k]?.__kzMissing ? undefined : current[k], saved[k])),
      original = Object.keys(current).some((k) => !KezetuhSite.same(current[k]?.__kzMissing ? undefined : current[k], defaults[k]));
    box.querySelector('[data-action="settings.groupUndo"]').disabled = h.at <= 0;
    box.querySelector('[data-action="settings.groupRedo"]').disabled = h.at >= h.list.length - 1;
    box.querySelector('[data-action="settings.groupReset"]').disabled = !dirty;
    box.querySelector('[data-action="settings.groupOriginal"]').disabled = !original;
    const status = box.querySelector(".settings-group-status");
    if (status) status.textContent = dirty ? "Unsaved changes" : "Saved";
  }
  function settingsGroupRemember(group) {
    if (!group || V() !== "settings" || group === "Edit On The Page") return;
    const h = settingsGroupHistoryFor(group),
      snap = settingsGroupSnapshot(group);
    if (h.list[h.at] !== snap) {
      h.list = h.list.slice(0, h.at + 1);
      h.list.push(snap);
      if (h.list.length > 100) h.list.shift();
      h.at = h.list.length - 1;
    }
    settingsGroupRefresh(group);
  }
  function settingsGroupMove(group, by) {
    const h = settingsGroupHistoryFor(group),
      to = h.at + by;
    if (to < 0 || to >= h.list.length) return;
    h.at = to;
    for (const [key, value] of Object.entries(JSON.parse(h.list[to])))
      if (value?.__kzMissing) delete settingsDraft[key];
      else settingsDraft[key] = value;
    render();
    toast(by < 0 ? "This section’s change was undone." : "This section’s change was redone.");
  }
  function settingsGroupRestore(group, toOriginal = false) {
    const fields = settingsGroupFields(group),
      saved = siteNow();
    for (const f of fields) {
      const value = toOriginal ? KezetuhSite.defaults[f.key] : saved[f.key];
      if (value === undefined) delete settingsDraft[f.key];
      else settingsDraft[f.key] = structuredClone(value);
    }
    settingsGroupRemember(group);
    render();
    toast(toOriginal ? "This section is back to its original settings." : "This section is back to its saved settings.");
  }
  function settingsGroupBar(group) {
    const h = settingsGroupHistoryFor(group),
      id = encodeURIComponent(group),
      fields = settingsGroupFields(group),
      saved = siteNow(),
      dirty = fields.some((f) => !KezetuhSite.same(settingsDraft[f.key], saved[f.key])),
      original = fields.some((f) => !KezetuhSite.same(settingsDraft[f.key], KezetuhSite.defaults[f.key]));
    return `<div class="settings-group-actions" data-settings-actions="${esc(group)}" role="toolbar" aria-label="${esc(group)} settings actions">${button(richIcon("M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"), "settings.groupUndo", id, "secondary", 'aria-label="Undo this section" title="Undo this section" ' + (h.at <= 0 ? "disabled" : ""))}${button(richIcon("M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"), "settings.groupRedo", id, "secondary", 'aria-label="Redo this section" title="Redo this section" ' + (h.at >= h.list.length - 1 ? "disabled" : ""))}${button("Reset", "settings.groupReset", id, "secondary", 'title="Reset this section to its last saved settings" ' + (!dirty ? "disabled" : ""))}${button("Original", "settings.groupOriginal", id, "secondary", 'title="Reset this section to its original settings" ' + (!original ? "disabled" : ""))}<span class="settings-group-status" aria-live="polite">${dirty ? "Unsaved changes" : "Saved"}</span></div>`;
  }
  /* Each group of settings as a panel; 'before' adds something above a field, 'keep' leaves fields out. */
  function settingsGroups(shown, before = () => "", keep = () => true, withActions = false) {
    const groups = [...new Set(shown.map((f) => f.group))],
      half = (f) => ["text", "phone", "email", "handle", "number", "list", "colour", "font", "tint", "choice"].includes(f.kind);
    return groups
      .map((group) => {
        const list = shown.filter((f) => f.group === group && keep(f)),
          hasActions = withActions && group !== "Edit On The Page";
        if (hasActions) settingsGroupHistoryFor(group);
        let open = false;
        const pairs = [],
          cells = list.map((f, k) => {
            const cell = settingsField(f);
            if (!half(f)) {
              open = false;
              return cell;
            }
            if (open) {
              open = false;
              return cell;
            }
            if (list[k + 1] && half(list[k + 1])) {
              open = true;
              pairs.push(k);
              return cell;
            }
            return cell.replace(/^<div( class="")?>/, '<div class="full">');
          });
        const tools = (c) => c.includes('class="mark-tools"');
        for (const k of pairs)
          for (const [one, other] of [
            [k, k + 1],
            [k + 1, k],
          ])
            if (tools(cells[other]) && !tools(cells[one]))
              cells[one] = cells[one].replace(/^<div(?: class="([^"]*)")?>/, (m, c) => `<div class="${c ? c + " " : ""}tall-head">`);
        const body = cells
          .map((cell, k) => {
            const f = list[k];
            if (!cell.trim()) return before(f);
            if (!withActions) return before(f) + cell;
            const full = /^<div class="full/.test(cell);
            return `<div class="settings-field${full ? " full" : ""}">${before(f)}${cell}</div>`;
          })
          .join("");
        return panel(esc(group), `<div class="form-grid settings-grid">${body}</div>`, hasActions ? settingsGroupBar(group) : "").replace(
          '<section class="panel">',
          `<section class="panel${hasActions ? " settings-panel" : ""}"${withActions ? ` data-settings-group="${esc(group)}"` : ""}>`,
        );
      })
      .join("");
  }
  /* Offers: the festival banner (wording, picture, layout, photos, live preview), the banner discount and every product's own
   discount. Banner values are site settings (settingsDraft); product discounts wait in offerDraft until Save Offers. */
  let offerDraft = {},
    offerView = innerWidth < 760 ? "phone" : "desktop",
    offerTimer = 0;
  /* The banner's height in the preview, remembered per size so the preview box starts at its final size and nothing below it moves. */
  const offerFrameHs = (() => {
    try {
      return { desktop: 470, phone: 600, ...JSON.parse(localStorage.getItem("kz-offer-frame-h2") || "{}") };
    } catch {
      return { desktop: 470, phone: 600 };
    }
  })();
  const offerFrameCap = () => Math.max(280, Math.min(560, innerHeight - 300));
  const offerSlotStyle = () => {
    const h = offerFrameHs[offerView];
    return offerView === "phone"
      ? `aspect-ratio:390/${h};width:${Math.round((390 * Math.min(h, offerFrameCap())) / h)}px;max-width:100%;margin-inline:auto`
      : `aspect-ratio:${offerDeskW}/${h}`;
  };
  /* The Computer preview shows the storefront at a laptop width: still the full desktop layout, and larger in the box. */
  const offerDeskW = 1200;
  const offerBase = (id) => {
    const d = pby(id)?.discount;
    return d ? { percent: Number(d.percent), from: d.from || "", to: d.to || "" } : null;
  };
  const offerOwn = (id) => (Object.hasOwn(offerDraft, id) ? offerDraft[id] : offerBase(id));
  const offerChanged = () => Object.fromEntries(Object.entries(offerDraft).filter(([id, d]) => pby(id) && !KezetuhSite.same(d, offerBase(id))));
  const offersDirty = () => settingsDirty() || Object.keys(offerChanged()).length > 0;
  /* Today's discount on a product with the page as it stands (unsaved changes included), and where it comes from. */
  function offerPct(p) {
    const C = KezetuhChoices,
      s = settingsDraft,
      day = C.today(),
      d = offerOwn(p.id);
    if (d && C.inRange(d.from, d.to, day)) return [d.percent, "Own"];
    const items = s.offerItems || [];
    return s.offerOn && Number(s.offerPercent) > 0 && C.inRange(s.offerFrom, s.offerTo, day) && (!items.length || items.includes(p.id))
      ? [Math.min(90, Number(s.offerPercent)), "Banner"]
      : [0, ""];
  }
  const offerIcon = (d) =>
    `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  /* Free Design (like a design app): the arrangement as a starting point, then every part placed by hand on the preview.
   Computer and phone each have their own layout; the one being designed follows the preview's Computer / Phone switch. */
  let offerFreeSel = "",
    historyTimer = 0,
    offerEditing = false,
    offerFrame = 0,
    storeFrame = 0;
  const offerHistory = { list: [], at: -1 },
    offerHistoryKeys = () => [
      ...new Set([
        ...KezetuhSite.fields.filter((f) => f.tab === "offer").map((f) => f.key),
        "offerTemplates",
        "offerTemplateGroups",
        "offerMyLayouts",
        "offerFree",
      ]),
    ];
  function offerSnapshot() {
    return JSON.stringify({
      values: Object.fromEntries(offerHistoryKeys().map((k) => [k, settingsDraft?.[k] === undefined ? { __offerMissing: true } : settingsDraft[k]])),
      disc: offerDraft || {},
    });
  }
  function offerRemember() {
    if (!settingsDraft) return;
    const snap = offerSnapshot(),
      h = offerHistory;
    if (h.list[h.at] === snap) return;
    h.list = h.list.slice(0, h.at + 1);
    h.list.push(snap);
    if (h.list.length > 100) h.list.shift();
    h.at = h.list.length - 1;
    offerHistoryButtons();
  }
  function offerHistoryGo(by) {
    const h = offerHistory,
      to = h.at + by;
    if (to < 0 || to >= h.list.length) return;
    h.at = to;
    const snap = JSON.parse(h.list[to]);
    for (const [k, v] of Object.entries(snap.values))
      if (v?.__offerMissing) delete settingsDraft[k];
      else settingsDraft[k] = v;
    offerDraft = snap.disc || {};
    offerFreeSel = "";
    render();
    offerHistoryButtons();
  }
  function offerOriginal() {
    for (const { key: k } of KezetuhSite.fields.filter((f) => f.tab === "offer"))
      if (k in KezetuhSite.defaults) settingsDraft[k] = structuredClone(KezetuhSite.defaults[k]);
    offerDraft = {};
    render();
    toast("Offer banner settings are back to their original design.");
  }
  const offerHistoryBar = () =>
    `<div class="history-bar offer-history-bar" role="group" aria-label="Offer banner changes">${button(richIcon("M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"), "offers.undo", "", "secondary", 'aria-label="Undo banner change" title="Undo banner change" data-offer-history="undo"')}${button(richIcon("M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"), "offers.redo", "", "secondary", 'aria-label="Redo banner change" title="Redo banner change" data-offer-history="redo"')}${button('<span class="fit-line">Reset</span>', "offers.original", "", "secondary", 'title="Restore saved offer banner settings"')}</div>`;
  const offerSendSoon = () => {
    if (!offerFrame)
      offerFrame = requestAnimationFrame(() => {
        offerFrame = 0;
        offerPreviewSend();
      });
  };
  /* The preview's own bar: Edit, or while editing Undo, Redo, Reset and a tick to finish. */
  const offerEditBar = () =>
    offerEditing
      ? `<div class="offer-edit-bar editing">${offerHistoryBar()}${button(richIcon("M5 12l5 5 9-11") + "<span>Done</span>", "offers.editDone", "", "primary offer-edit-done", 'title="Finish editing"')}</div>`
      : `<div class="offer-edit-bar">${button(richIcon("M4 20h4L19 9l-4-4L4 16zM14 6l4 4") + "<span>Edit Layout</span>", "offers.edit", "", "secondary offer-edit-go", 'title="Move, resize and turn the parts of the banner"')}<span class="field-note">Tap a part to go to its settings.</span></div>`;
  document.addEventListener("input", (e) => {
    if (!settingsDraft || !(["settings", "offers"].includes(V()) || $("store-editor")?.open) || e.target.closest?.("#word-dialog")) return;
    const group = V() === "settings" && !$("store-editor")?.open ? e.target.closest?.("[data-settings-group]")?.dataset.settingsGroup : "";
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => (group ? settingsGroupRemember(group) : draftRemember()), 500);
  });
  /* The highlight stays until another part is tapped or something else on the page is clicked. */
  document.addEventListener(
    "pointerdown",
    (e) => {
      const on = document.querySelector(".studio-flash,.studio-flash-out");
      if (on && !on.contains(e.target)) on.classList.remove("studio-flash", "studio-flash-out");
    },
    true,
  );
  /* Undo / Redo / Reset: every change to the draft is remembered (up to 100 steps); Reset goes back to what is saved, and can itself be undone. */
  const draftHistory = { list: [], at: -1 };
  const draftSnap = () => JSON.stringify({ site: settingsDraft, disc: typeof offerDraft === "undefined" ? {} : offerDraft });
  function draftRemember() {
    if (!settingsDraft) return;
    const snap = draftSnap(),
      h = draftHistory;
    if (h.list[h.at] !== snap) {
      h.list = h.list.slice(0, h.at + 1);
      h.list.push(snap);
      if (h.list.length > 100) h.list.shift();
      h.at = h.list.length - 1;
    }
    historyButtons();
    if (V() === "offers") offerRemember();
  }
  function draftGo(by) {
    const h = draftHistory,
      to = h.at + by;
    if (to < 0 || to >= h.list.length) return;
    h.at = to;
    const v = JSON.parse(h.list[to]);
    settingsDraft = v.site;
    offerDraft = v.disc || {};
    offerFreeSel = "";
    render();
    if ($("store-editor")?.open) storeRefresh();
    historyButtons();
  }
  const historyBar = () =>
    `<div class="history-bar" role="group" aria-label="Undo and redo">${button(richIcon("M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"), "draft.undo", "", "secondary", 'aria-label="Undo" title="Undo (Ctrl+Z)" data-history="undo"')}${button(richIcon("M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"), "draft.redo", "", "secondary", 'aria-label="Redo" title="Redo (Ctrl+Y)" data-history="redo"')}${button('<span class="fit-line">Reset</span>', "draft.reset", "", "secondary", 'title="Back to what is saved"')}</div>`;
  /* An Offers wording (with its look) differs from what was last saved. */
  function offerUnsaved(key) {
    if (!settingsDraft) return false;
    const saved = siteNow();
    return [key, ...KezetuhSite.fields.filter((f) => f.partner === key).map((f) => f.key)].some((k) => !KezetuhSite.same(settingsDraft[k], saved[k]));
  }
  function historyButtons() {
    document.querySelectorAll('[data-action="settings.saved"]').forEach((b) => (b.hidden = !offerUnsaved(b.dataset.id)));
    const h = draftHistory;
    document.querySelectorAll('[data-history="undo"]').forEach((b) => (b.disabled = h.at <= 0));
    document.querySelectorAll('[data-history="redo"]').forEach((b) => (b.disabled = h.at >= h.list.length - 1));
    offerHistoryButtons();
  }
  function offerHistoryButtons() {
    const h = offerHistory;
    document.querySelectorAll('[data-offer-history="undo"]').forEach((b) => (b.disabled = h.at <= 0));
    document.querySelectorAll('[data-offer-history="redo"]').forEach((b) => (b.disabled = h.at >= h.list.length - 1));
  }
  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || !["offers", "settings"].includes(V()) || e.target.closest?.("input,textarea,select,[contenteditable]")) return;
    const k = e.key.toLowerCase(),
      by = k === "z" && !e.shiftKey ? -1 : k === "y" || (k === "z" && e.shiftKey) ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    if (V() === "offers") offerHistoryGo(by);
    else if ($("store-editor")?.open) draftGo(by);
    else {
      const group = document.activeElement?.closest?.("[data-settings-group]")?.dataset.settingsGroup;
      if (group) settingsGroupMove(group, by);
    }
  });
  /* A tap on a part of the preview brings up that part's controls: scrolled into view and briefly highlighted. */
  /* In the storefront editor only its side scrolls (scrolling into view would also move the whole editor window). */
  function sideScroll(el, centre) {
    const side = el.closest("#se-side");
    if (!side) return false;
    const r = el.getBoundingClientRect(),
      sr = side.getBoundingClientRect(),
      gap = centre && r.height < sr.height ? (sr.height - r.height) / 2 : 12;
    side.scrollTo({
      top: side.scrollTop + r.top - sr.top - gap,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    return true;
  }
  function offerJump(key, focus) {
    const sel =
      {
        eyebrow: '[data-rich="offerEyebrow"]',
        title: '[data-rich="offerTitle"]',
        message: '[data-rich="offerMessage"]',
        button: '[data-rich="offerButton"]',
        chips: '[data-setting="offerPercent"]',
        panel: '[data-id^="offerPanel:"]',
        picture: ".festival-pick",
      }[key] || (/^pic\d$/.test(key) ? ".offer-pic-item:nth-of-type(" + (Number(key.slice(3)) + 1) + ")" : "");
    const target = sel && document.querySelector("#offers-body " + sel);
    if (!target) return;
    const box = target.closest(".rich-box,.offer-pic-item") || target.closest(".festival-pick,.offer-seg-field,.form-grid > div") || target;
    if (!sideScroll(box, true))
      box.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: box.offsetHeight > innerHeight * 0.7 ? "start" : "center",
      });
    document.querySelectorAll(".studio-flash,.studio-flash-out").forEach((x) => x.classList.remove("studio-flash", "studio-flash-out"));
    box.classList.add(parseFloat(getComputedStyle(box).borderTopWidth) > 0 ? "studio-flash" : "studio-flash-out");
    if (focus && target.matches(".rich-edit")) setTimeout(() => target.focus({ preventScroll: true }), 350);
  }
  const offerFreeNames = {
    eyebrow: "Small Heading",
    title: "Title",
    message: "Message",
    chips: "Discount Chips",
    button: "Button",
    panel: "Panel",
    pic0: "Photo 1",
    pic1: "Photo 2",
    pic2: "Photo 3",
    pic3: "Photo 4",
  };
  const offerFreeDev = () => (offerView === "phone" ? "phone" : "desk");
  function offerFreeRefresh() {
    const box = $("offer-free-tools");
    if (box) box.innerHTML = offerFreeTools();
    fitLines(box);
  }
  /* The pinned preview column scrolls on its own when it is taller than the window; picking a part brings the top of its options into sight. */
  function offerToolsReveal() {
    setTimeout(() => {
      const side = document.querySelector(".offers-side"),
        part = side?.querySelector(".free-part");
      if (!part) {
        const own = document.querySelector("#se-side .free-part");
        if (own) sideScroll(own, false);
        return;
      }
      const own = $("offer-free-tools");
      if (own && getComputedStyle(own).overflowY === "auto") {
        own.scrollTo({ top: Math.max(0, part.offsetTop - own.offsetTop - 8), behavior: "smooth" });
        return;
      }
      const pr = part.getBoundingClientRect(),
        pinned = getComputedStyle(side).position === "sticky",
        bottom = pinned ? side.getBoundingClientRect().bottom : innerHeight,
        by = pr.top - (bottom - 220);
      if (by > 0) (pinned ? side : window).scrollBy({ top: by, behavior: "smooth" });
    }, 180);
  }
  function offerSaveRefresh() {
    const dirty = offersDirty(),
      save = document.querySelector('#page-actions [data-action="offers.save"]');
    if (save) {
      save.disabled = !dirty;
      save.textContent = dirty ? "Save offers" : "Saved";
    }
    if ($("offers-side-save")) $("offers-side-save").innerHTML = offerSaveBar();
    historyButtons();
  }
  function offerFreeMeasure() {
    const f = $("offer-preview") || ($("store-editor")?.open && $("se-frame"));
    setTimeout(() => f?.contentWindow?.postMessage({ type: "kz-free-measure" }, location.origin), 200);
  }
  function offerFreeTools() {
    const fr = settingsDraft?.offerFree;
    if (!fr?.on || !offerEditing) return "";
    const dev = offerFreeDev(),
      lay = fr[dev],
      where = dev === "phone" ? "Phone" : "Computer";
    if (!lay) return `<div class="free-tools"><p class="field-note">Setting up the ${where.toLowerCase()} layout from the arrangement…</p></div>`;
    const it = offerFreeSel && lay.items[offerFreeSel],
      text = it && it.fs !== undefined,
      height = Math.round(100 / lay.ratio);
    const part = it
      ? `<div class="free-part"><div class="free-part-head"><b>${esc(offerFreeNames[offerFreeSel] || "Part")}</b><span class="free-part-actions">${button("More Options", "offers.free", "more", "secondary small", 'title="Words, font, colour and more for this part"')}${button("Done", "offers.free", "deselect", "secondary small")}</span></div>
    ${
      text
        ? `<div class="free-row"><label>Text Size</label><div class="size-step">${button("−", "offers.free", "fs:-1", "secondary", 'aria-label="Smaller"')}<output>${(Math.round(it.fs * 10) / 10).toFixed(1)}</output>${button("+", "offers.free", "fs:1", "secondary", 'aria-label="Larger"')}</div></div>
    <div class="free-row"><label>${offerFreeSel === "button" ? "Text In Button" : "Alignment"}</label><div class="seg align-seg free-align">${["left", "center", "right"].map((a) => `<button type="button" data-action="offers.free" data-id="a:${a}" aria-pressed="${it.a === a}" aria-label="${a === "center" ? "Centre" : a[0].toUpperCase() + a.slice(1)}">${richIcon({ left: "M4 6h16M4 10h10M4 14h16M4 18h10", center: "M4 6h16M7 10h10M4 14h16M7 18h10", right: "M4 6h16M10 10h10M4 14h16M10 18h10" }[a])}</button>`).join("")}</div></div>`
        : ""
    }
    ${
      offerFreeSel === "button"
        ? ((d) => `<div class="free-row"><label>Text Direction</label><div class="seg">${[
            ["", "Across"],
            ["up", "Up"],
            ["down", "Down"],
          ]
            .map(
              ([k, n]) =>
                `<button type="button" data-action="settings.pick" data-id="btndir_offerButton:${k}" aria-pressed="${d === k}"><span class="fit-line">${n}</span></button>`,
            )
            .join("")}</div></div>
    <div class="free-row"><label for="free-tilt">Text Tilt</label><div class="pe-slide"><input id="free-tilt" type="range" min="-45" max="45" step="1" value="${Number(settingsDraft.btntilt_offerButton) || 0}" data-setting="btntilt_offerButton"><output>${Number(settingsDraft.btntilt_offerButton) || 0}°</output></div></div>`)(
            settingsDraft.btndir_offerButton || "",
          )
        : ""
    }
    <div class="free-row"><label for="free-rot">${offerFreeSel === "button" ? "Rotate Button" : "Rotate"}</label><div class="pe-slide"><input id="free-rot" type="range" min="-180" max="180" step="1" value="${it.r || 0}" data-free-rot><output>${it.r || 0}°</output></div></div>
    <div class="free-row"><label>Layer</label><div class="seg">${button('<span class="fit-line">Back</span>', "offers.free", "z:-1", "", 'title="Send behind the other parts"')}${button('<span class="fit-line">Forward</span>', "offers.free", "z:1", "", 'title="Bring in front of the other parts"')}${button('<span class="fit-line">Straighten</span>', "offers.free", "r:0", "")}</div></div></div>`
      : `<p class="field-note free-hint">Tap any part of the banner above to select it, then drag to move it. The frame's right edge sets its width, the corner its size and the round knob turns it.</p>`;
    return `<div class="free-tools"><div class="free-head"><b>Designing The ${where} Layout</b><span class="field-note">${dev === "phone" ? "Switch the preview to Computer for the computer layout." : "Switch the preview to Phone for the phone layout."}</span></div>${part}
    <div class="free-row"><label for="free-height">Banner Height</label><div class="pe-slide"><input id="free-height" type="range" min="15" max="220" step="1" value="${height}" data-free-height><output>${height}%</output></div></div>
    <div class="seg free-actions">${button('<span class="fit-line">Save Layout</span>', "offers.layoutSave", "", "", 'title="Save this layout to My Layouts"')}${button('<span class="fit-line">Start Again</span>', "offers.free", "measure", "")}${button('<span class="fit-line">Arrangements</span>', "offers.free", "off", "", 'title="Back to the ready arrangements"')}</div></div>`;
  }
  function offerDesignMode() {
    const on = !!settingsDraft.offerFree?.on;
    return `<div class="full offer-seg-field"><label>Design</label><div class="seg" role="group" aria-label="Design">${button('<span class="fit-line">Ready Arrangements</span>', "offers.free", "off", "", `aria-pressed="${!on}"`)}${button('<span class="fit-line">Free Design</span>', "offers.free", "on", "", `aria-pressed="${on}"`)}</div><p class="field-note">${on ? "Place every part by hand on the preview. The picture, panel colour and wording colour below still apply." : "Pick an arrangement, or choose Free Design to place every part yourself."}</p></div>`;
  }
  /* Ready arrangements: each sets several layout choices at once; every one can still be changed on its own below. */
  const offerPresets = [
    [
      "centre",
      "Centred",
      { offerPlace: "behind", offerAlign: "centre", offerVAlign: "middle", offerPanel: "on", offerPicsSide: "below", offerPicsArrange: "row" },
    ],
    [
      "left",
      "Words Left",
      { offerPlace: "behind", offerAlign: "left", offerVAlign: "middle", offerPanel: "on", offerPicsSide: "right", offerPicsArrange: "fan" },
    ],
    [
      "right",
      "Words Right",
      { offerPlace: "behind", offerAlign: "right", offerVAlign: "middle", offerPanel: "on", offerPicsSide: "left", offerPicsArrange: "fan" },
    ],
    [
      "open",
      "No Panel",
      { offerPlace: "behind", offerAlign: "auto", offerVAlign: "bottom", offerPanel: "off", offerPicsSide: "below", offerPicsArrange: "row" },
    ],
    ["beside", "Picture Beside", { offerPlace: "left", offerAlign: "left", offerPicsSide: "below", offerPicsArrange: "row" }],
    ["above", "Picture Above", { offerPlace: "top", offerAlign: "centre", offerPicsSide: "below", offerPicsArrange: "row" }],
  ];
  /* A small drawing of an arrangement: the picture, the words (with their panel) and where the photos go. */
  function offerSketch(v) {
    const W = 120,
      H = 68,
      picture = (x, y, w, h) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c98f4e"/><circle cx="${x + w * 0.74}" cy="${y + h * 0.3}" r="${Math.min(w, h) * 0.13}" fill="#f3d9a6"/><path d="M${x} ${y + h}L${x + w * 0.34} ${y + h * 0.52}L${x + w * 0.58} ${y + h * 0.8}L${x + w * 0.8} ${y + h * 0.6}L${x + w} ${y + h}Z" fill="#9b5a2c"/>`;
    const place = v.offerPlace || "behind",
      align = ["left", "centre", "right"].includes(v.offerAlign) ? v.offerAlign : place === "left" || place === "right" ? "left" : "centre",
      side = v.offerPicsSide || "right",
      behind = place === "behind";
    let out = `<rect width="${W}" height="${H}" fill="#f6ecdf"/>`,
      area = { x: 0, y: 0, w: W, h: H };
    if (behind) out += picture(0, 0, W, H);
    else if (place === "left") {
      out += picture(0, 0, 50, H);
      area = { x: 50, y: 0, w: 70, h: H };
    } else if (place === "right") {
      out += picture(70, 0, 50, H);
      area = { x: 0, y: 0, w: 70, h: H };
    } else if (place === "top") {
      out += picture(0, 0, W, 28);
      area = { x: 0, y: 28, w: W, h: 40 };
    }
    const across = side === "left" || side === "right",
      bw = Math.min(40, area.w - (across ? 34 : 16)),
      bh = place === "top" ? 18 : 24,
      pw = across ? 20 : bw,
      ph = across ? bh : 9,
      gw = across ? bw + 4 + pw : bw,
      gh = across ? bh : bh + 4 + ph;
    const gx = align === "left" ? area.x + 8 : align === "right" ? area.x + area.w - gw - 8 : area.x + (area.w - gw) / 2,
      va = behind ? v.offerVAlign || "middle" : "middle",
      gy = va === "top" ? area.y + 7 : va === "bottom" ? area.y + area.h - gh - 7 : area.y + (area.h - gh) / 2;
    const wx = side === "left" ? gx + pw + 4 : gx,
      wy = side === "above" ? gy + ph + 4 : gy,
      px = side === "left" ? gx : side === "right" ? gx + bw + 4 : gx,
      py = side === "above" ? gy : side === "below" ? gy + bh + 4 : gy;
    const dark = behind,
      panel = behind && v.offerPanel !== "off",
      ink = dark ? "#fff8ec" : "#6b1f1a",
      lx = (w) => (align === "left" ? wx : align === "right" ? wx + bw - w : wx + (bw - w) / 2);
    if (panel) out += `<rect x="${gx - 4}" y="${gy - 4}" width="${gw + 8}" height="${gh + 8}" rx="4" fill="rgba(30,12,9,.55)"/>`;
    const rows =
      place === "top"
        ? [
            [0.4, 2, 0, "#e2b866"],
            [0.85, 4, 4, ink],
            [0.7, 2, 10, ink],
            [0.32, 3.5, 14, ink],
          ]
        : [
            [0.4, 2, 0, "#e2b866"],
            [0.9, 4.5, 4, ink],
            [0.6, 4.5, 10, ink],
            [0.75, 2, 17, ink],
            [0.36, 4, 20, ink],
          ];
    for (const [k, h, dy, c] of rows) out += `<rect x="${lx(bw * k)}" y="${wy + dy}" width="${bw * k}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
    const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#fffaf3" stroke="#8a5a3a" stroke-width=".6"/>`;
    out += across
      ? box(px, py + 2, pw * 0.45, pw * 0.45) + box(px + pw * 0.55, py + bh - 2 - pw * 0.45, pw * 0.45, pw * 0.45)
      : box(px + bw / 2 - 11, py, 9, ph) + box(px + bw / 2 + 2, py, 9, ph);
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${out}</svg>`;
  }
  /* The arrangement in use: Automatic words count as where they actually go, and the photo settings only count once photos are added. */
  function offerArrangement() {
    const s = settingsDraft,
      pics = (s.offerPics || []).length,
      place = s.offerPlace || "behind",
      own = !!s.offerImage,
      align = ["left", "centre", "right"].includes(s.offerAlign)
        ? s.offerAlign
        : (place === "behind" && !own && KezetuhSite.festivalAlign[s.offerFestival]) || (place === "left" || place === "right" ? "left" : "centre"),
      now = { ...s, offerAlign: align };
    return (
      offerPresets.find(([, , v]) =>
        Object.entries(v).every(
          ([k, x]) =>
            (!pics && /^offerPics/.test(k)) ||
            (place !== "behind" && ["offerVAlign", "offerPanel"].includes(k)) ||
            now[k] ===
              (k === "offerAlign"
                ? ["left", "centre", "right"].includes(x)
                  ? x
                  : (place === "behind" && !own && KezetuhSite.festivalAlign[s.offerFestival]) || "centre"
                : x),
        ),
      )?.[0] || ""
    );
  }
  function offerLayoutSketch(l) {
    const lay = l.desk || l.phone,
      H = Math.round(120 / lay.ratio),
      tpl =
        settingsDraft.offerFestival && settingsDraft.offerFestival !== "none"
          ? imageUrl("/assets/festivals/" + settingsDraft.offerFestival + ".webp")
          : "",
      sx = (v) => v * 1.2,
      sy = (v) => (v * H) / 100;
    const parts = Object.entries(lay.items)
      .sort((a, b) => (a[1].z || 0) - (b[1].z || 0))
      .map(([k, it]) =>
        k === "panel"
          ? `<rect x="${sx(it.x)}" y="${sy(it.y)}" width="${sx(it.w)}" height="${sy(it.h || 40)}" rx="3" fill="rgba(30,12,9,.5)"/>`
          : /^pic/.test(k)
            ? `<rect x="${sx(it.x)}" y="${sy(it.y)}" width="${sx(it.w)}" height="${sx(it.w)}" rx="2" fill="#fffaf3" stroke="#8a5a3a" stroke-width=".6" transform="rotate(${it.r || 0} ${sx(it.x + it.w / 2)} ${sy(it.y) + sx(it.w) / 2})"/>`
            : `<rect x="${sx(it.x)}" y="${sy(it.y)}" width="${sx(it.w) * (k === "button" ? 1 : 0.9)}" height="${Math.max(1.5, sx(it.fs || 2) * (k === "title" ? 1.1 : k === "button" ? 2 : 0.7))}" rx="1" fill="${k === "button" ? "#6b1f1a" : "#fff8ec"}" transform="rotate(${it.r || 0} ${sx(it.x + it.w / 2)} ${sy(it.y)})"/>`,
      )
      .join("");
    return `<svg viewBox="0 0 120 ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="120" height="${H}" fill="#c98f4e"/>${tpl ? `<image href="${esc(tpl)}" width="120" height="${H}" preserveAspectRatio="xMidYMid slice"/>` : ""}${parts}</svg>`;
  }
  function offerMyLayouts() {
    const list = settingsDraft.offerMyLayouts || [];
    if (!list.length) return "";
    return `<div class="full"><label>My Layouts</label><div class="festival-tiles arrangement-tiles">${list.map((l, i) => `<div class="festival-tile my-layout"><button type="button" class="my-layout-use" data-action="offers.layoutUse" data-id="${i}" aria-label="Use ${esc(l.name)}">${offerLayoutSketch(l)}<span class="fit-line">${esc(l.name)}</span></button>${button(richIcon("M6 6l12 12M18 6L6 18"), "offers.layoutDel", String(i), "secondary my-layout-del", `aria-label="Remove ${esc(l.name)}" title="Remove"`)}</div>`).join("")}</div><p class="field-note">Your saved layouts. Tap one to use it.</p></div>`;
  }
  function offerArrangements() {
    const now = offerArrangement();
    return `<div class="full"><label>Ready Arrangements</label><div class="festival-tiles arrangement-tiles">${offerPresets.map(([id, name, v]) => `<button type="button" class="festival-tile arrangement-tile" data-action="offers.preset" data-id="${id}" aria-pressed="${now === id}">${offerSketch(v)}<span class="fit-line">${esc(name)}</span></button>`).join("")}</div><p class="field-note">${now ? "Each part can still be changed on its own below." : "Your own arrangement. Pick one above to start again from it."}</p></div>`;
  }
  function festivalGroups() {
    return [
      ...new Set([
        ...Object.entries(KezetuhSite.festivals)
          .filter(([k]) => k !== "none")
          .map(([, v]) => v.replace(/ \d+$/, "")),
        ...(settingsDraft.offerTemplateGroups || []),
        ...(settingsDraft.offerTemplates || []).map((t) => t.group),
      ]),
    ];
  }
  function festivalTiles() {
    const value = settingsDraft.offerFestival || "none",
      versions = window.KezetuhImageVersions || {},
      groups = new Map(festivalGroups().map((n) => [n, []]));
    const tile = (key, face, label) =>
      '<button type="button" class="festival-tile" data-action="settings.pick" data-id="offerFestival:' +
      key +
      '" aria-pressed="' +
      (!settingsDraft.offerImage && value === key) +
      '">' +
      face +
      '<span class="fit-line">' +
      esc(label) +
      "</span></button>";
    const card = (content, id, label) =>
      '<div class="festival-template-card">' +
      content +
      button(
        richIcon("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"),
        "offers.templateDel",
        id,
        "secondary festival-template-remove",
        'aria-label="Remove banner ' + esc(label) + '" title="Remove banner"',
      ) +
      "</div>";
    const hidden = new Set(settingsDraft.offerHiddenBanners || []);
    for (const [key, name] of Object.entries(KezetuhSite.festivals)) {
      if (key === "none" || hidden.has(key) || !versions["/assets/festivals/" + key + ".webp"]) continue;
      const label = "Design " + (name.match(/\d+$/)?.[0] || "1"),
        face =
          '<button type="button" class="festival-tile" data-action="settings.pick" data-id="offerFestival:' +
          key +
          '" aria-pressed="' +
          (!settingsDraft.offerImage && value === key) +
          '"><img src="' +
          esc(imageUrl("/assets/festivals/" + key + ".webp")) +
          '" alt="" loading="lazy"><span class="fit-line">' +
          esc(label) +
          "</span></button>";
      groups.get(name.replace(/ \d+$/, "")).push(card(face, "builtin:" + key, name + " · " + label));
    }
    for (const t of settingsDraft.offerTemplates || []) {
      const face =
        '<button type="button" class="festival-tile" data-action="offers.templateUse" data-id="' +
        t.id +
        '" aria-pressed="' +
        (settingsDraft.offerImage === t.image) +
        '"><img src="' +
        esc(imageUrl(t.image)) +
        '" alt="" loading="lazy"><span class="fit-line">' +
        esc(t.name) +
        "</span></button>";
      groups.get(t.group).push(card(face, "custom:" + t.id, t.name));
    }
    const removed = Object.entries(KezetuhSite.festivals)
      .filter(([key]) => hidden.has(key))
      .map(
        ([key, name]) =>
          '<div class="festival-removed-card"><img src="' +
          esc(imageUrl("/assets/festivals/" + key + ".webp")) +
          '" alt="" loading="lazy"><span>' +
          esc(name) +
          "</span>" +
          button("Restore", "offers.templateRestore", key, "secondary small") +
          "</div>",
      )
      .join("");
    return (
      '<div class="full festival-pick"><label>Banner Templates</label><div class="actions">' +
      button("Add Group", "offers.groupNew", "", "secondary") +
      button("Add Template", "offers.templateNew", "", "secondary") +
      '</div><div class="festival-tiles">' +
      tile("none", '<span class="festival-none">No Picture</span>', "Words Only") +
      "</div>" +
      [...groups]
        .filter(([name, tiles]) => tiles.length || (settingsDraft.offerTemplateGroups || []).includes(name))
        .map(
          ([name, tiles]) =>
            '<div class="festival-group"><h3>' +
            esc(name) +
            '</h3><div class="festival-tiles">' +
            tiles.join("") +
            "</div>" +
            button("Add Template", "offers.templateNew", name, "secondary") +
            "</div>",
        )
        .join("") +
      (removed
        ? '<details class="festival-removed"><summary>Removed Banners (' +
          hidden.size +
          ')</summary><div class="festival-removed-list">' +
          removed +
          "</div></details>"
        : "") +
      '<p class="field-note">Use any design, or save your own picture and banner design into a group. Save Offers to keep your library.</p></div>'
    );
  }
  function templateForm(group) {
    openForm(
      "Add Banner Template",
      '<div class="form-grid"><div><label for="template-name">Template Name</label><input id="template-name" name="name" maxlength="40" required></div><div><label for="template-group">Group</label><select id="template-group" name="group" data-kz-inline>' +
        festivalGroups()
          .map((n) => "<option " + (n === group ? "selected" : "") + ">" + esc(n) + "</option>")
          .join("") +
        '</select></div><div class="full"><label for="template-file">Template Picture</label><input id="template-file" type="file" accept="image/png,image/jpeg,image/webp" data-frame="original"><p class="field-note">Upload a picture, or leave this empty to save the current banner picture. The current wording, colours and layout are saved with it.</p><img id="template-preview" style="max-width:100%;max-height:180px;object-fit:contain" alt="Template picture" hidden></div></div>',
      async (f) => {
        if (settingsBusy) throw Error("Wait for the picture upload to finish.");
        const image =
          $("template-preview").dataset.image ||
          settingsDraft.offerImage ||
          (settingsDraft.offerFestival !== "none" ? "/assets/festivals/" + settingsDraft.offerFestival + ".webp" : "");
        if (!image) throw Error("Upload a template picture first.");
        if ((settingsDraft.offerTemplates || []).length >= 60) throw Error("Save up to 60 templates.");
        const design = structuredClone(KezetuhSite.templateDesign(settingsDraft));
        design.offerImage = image;
        design.offerAlign = ["left", "centre", "right"].includes(design.offerAlign)
          ? design.offerAlign
          : KezetuhSite.festivalAlign[design.offerFestival] || "centre";
        design.offerInk = design.offerInk === "auto" ? KezetuhSite.festivalInk[design.offerFestival] || "light" : design.offerInk;
        settingsDraft.offerTemplates = [
          ...(settingsDraft.offerTemplates || []),
          { id: "template-" + crypto.randomUUID(), name: String(f.get("name")).trim(), group: String(f.get("group")), image, design },
        ];
        render();
      },
      "Add Template",
    );
    $("template-file").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      settingsBusy = true;
      $("save-button").disabled = true;
      try {
        const data = new FormData();
        data.append("file", file);
        const r = await fetch("/api/admin/upload", { method: "POST", body: data, signal: AbortSignal.timeout(60000) }),
          v = await r.json();
        if (!r.ok || !v.type?.startsWith("image/")) throw Error(v.error || "Choose an image.");
        const img = $("template-preview");
        img.src = v.url;
        img.dataset.image = v.url;
        img.hidden = false;
        $("form-error").textContent = "";
      } catch (err) {
        $("form-error").textContent = err.message;
      } finally {
        settingsBusy = false;
        $("save-button").disabled = false;
        e.target.value = "";
      }
    };
  }

  function offerSeg(key) {
    const f = KezetuhSite.fields.find((v) => v.key === key),
      value = settingsDraft[key];
    return `<div class="offer-seg-field"><label>${esc(f.label)}</label><div class="seg" role="group" aria-label="${esc(f.label)}">${Object.entries(
      f.options,
    )
      .map(
        ([v, l]) =>
          `<button type="button" data-action="settings.pick" data-id="${key}:${v}" aria-pressed="${value === v}"><span class="fit-line">${esc(l)}</span></button>`,
      )
      .join("")}</div>${f.note ? `<p class="field-note">${esc(f.note)}</p>` : ""}</div>`;
  }
  /* Photo size: Small, Medium or Large, or any size on the slider. */
  const offerPicPresets = { small: 96, medium: 132, large: 178 };
  function offerPicSize() {
    const own = Number(settingsDraft.offerPicPx) || 0,
      now = own || offerPicPresets[settingsDraft.offerPicsSize] || 132;
    return `<div class="full offer-seg-field"><label for="s-offerPicPx">Photo Size</label><div class="seg" role="group" aria-label="Photo size presets">${Object.entries(
      offerPicPresets,
    )
      .map(
        ([k, px]) =>
          `<button type="button" data-action="offers.picSize" data-id="${k}" aria-pressed="${now === px}"><span class="fit-line">${k[0].toUpperCase() + k.slice(1)}</span></button>`,
      )
      .join(
        "",
      )}</div><div class="pe-slide pic-size-slide"><input id="s-offerPicPx" type="range" min="40" max="320" step="2" value="${now}" data-setting="offerPicPx"><output id="pic-size-out">${now}px</output></div><p class="field-note">Each photo's width on a computer; phones show two thirds of it.</p></div>`;
  }
  /* A slider with its value beside it; Opacity also has "Suits The Picture" (the picture's own choice). */
  function offerRange(key, label, unit, auto) {
    const f = KezetuhSite.fields.find((v) => v.key === key),
      v = Number(settingsDraft[key]),
      own = v >= 0,
      shown = own ? v : auto;
    return `<div class="offer-seg-field"><label for="s-${key}">${esc(label)}</label><div class="pe-slide"><input id="s-${key}" type="range" min="${Math.max(0, f.min)}" max="${f.max}" step="1" value="${shown}" data-setting="${key}" data-unit="${unit}"><output data-range-out>${shown}${unit}</output>${auto !== undefined ? button('<span class="fit-line">Suits Picture</span>', "settings.reset", key, "secondary small", own ? "" : "disabled") : ""}</div></div>`;
  }
  function offerBoxControls() {
    const dark = settingsDraft.offerInk === "dark";
    return `<div class="full offer-box-controls"><h4>See-Through Box</h4><div class="offer-seg-grid">${settingsField(KezetuhSite.fields.find((v) => v.key === "offerPanelColour"))}${offerRange("offerPanelOpacity", "Opacity", "%", dark ? 82 : 52)}${offerRange("offerPanelBlur", "Blur", "px")}${offerRange("offerPanelRadius", "Corners", "px")}</div><p class="field-note">Switch Panel Behind Words off above to remove the box.</p></div>`;
  }
  const offerSegs = (keys) => `<div class="full offer-seg-grid">${keys.map(offerSeg).join("")}</div>`;
  function offerPicsField() {
    const pics = settingsDraft.offerPics || [],
      tool = (d, act, id, name, off) =>
        button(offerIcon(d), act, id, "secondary offer-pic-tool", `aria-label="${name}" title="${name}"${off ? " disabled" : ""}`);
    return `<div class="full offer-pics-edit">${pics.length ? `<div class="offer-pic-list">${pics.map((src, i) => `<div class="offer-pic-item" data-photo-scope><img src="${esc(imageUrl(src))}" alt="" decoding="async"><input type="file" accept="image/png,image/jpeg,image/webp" data-offer-pic="${i}" hidden><div class="offer-pic-tools">${tool("M15 5l-7 7 7 7", "offers.picMove", i + ":-1", "Move Earlier", !i)}${tool("M9 5l7 7-7 7", "offers.picMove", i + ":1", "Move Later", i === pics.length - 1)}<button type="button" class="secondary offer-pic-tool" data-photo-edit aria-label="Edit Photo" title="Edit Photo"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/></svg></button>${tool("M6 6l12 12M18 6L6 18", "offers.picRemove", i, "Remove Photo", false)}</div></div>`).join("")}</div>` : ""}${pics.length < 4 ? `<div class="offer-pic-add"><label for="offer-pic-file" class="secondary setting-pick">Upload Photo</label><input id="offer-pic-file" type="file" accept="image/png,image/jpeg,image/webp" data-offer-pic>${button("From Products", "offers.picProducts", "", "secondary")}</div>` : ""}<p class="field-note">Up to four photos, such as the bakes on offer. Upload your own or use the product photos.</p></div>`;
  }
  const offerPhoto = (p) => p.photo || window.KezetuhAssets?.[p.id]?.photo || "";
  function offerPhotoPicker() {
    const chosen = new Set(settingsDraft.offerPics || []);
    return `<div class="offer-photo-grid">${S().products
      .filter((p) => p.active && offerPhoto(p))
      .map(
        (p) =>
          `<button type="button" class="festival-tile offer-photo-pick" data-action="offers.picAdd" data-id="${esc(offerPhoto(p))}" ${chosen.has(offerPhoto(p)) ? 'aria-pressed="true" disabled' : ""}><img src="${esc(imageUrl(offerPhoto(p)))}" alt="" loading="lazy" decoding="async"><span class="fit-line">${esc(p.name)}</span></button>`,
      )
      .join("")}</div>`;
  }
  function offerPriceLine(p) {
    const [pct, from] = offerPct(p),
      price = Number(p.prices?.[0] || 0),
      size = esc(p.sizes?.[0] || "");
    return pct
      ? `${size} · <s>${money(price)}</s> <b>${money(KezetuhChoices.discounted(price, pct))}</b> <span class="pill" data-tone="pending">${pct}% Off · ${from}</span>`
      : `${size} · ${money(price)} <span class="muted">· No Discount Today</span>`;
  }
  function offerProducts() {
    const items = settingsDraft.offerItems || [],
      list = S().products.filter((p) => p.active),
      groups = [...new Set(list.map((p) => p.category))];
    const row = (p) => {
      const d = offerOwn(p.id),
        on = items.includes(p.id),
        banner = (!items.length || on) && Number(settingsDraft.offerPercent) > 0;
      return (
        `<div class="offer-prod" data-offer-row="${esc(p.id)}"><div class="offer-prod-head"><img src="${esc(imageUrl(offerPhoto(p)))}" alt="" loading="lazy" decoding="async"><div class="offer-prod-main"><b class="fit-line">${esc(p.name)}</b><span class="offer-prod-price">${offerPriceLine(p)}</span></div></div>` +
        `<label class="check offer-tick"><input type="checkbox" data-offer-tick="${esc(p.id)}" ${on ? "checked" : ""}> On Banner</label>` +
        `<div class="offer-prod-field"><label for="op-${esc(p.id)}">Own %</label><input id="op-${esc(p.id)}" type="number" min="0" max="90" step="1" inputmode="numeric" data-offer-pct="${esc(p.id)}" value="${d ? d.percent : ""}" placeholder="${banner ? "Banner" : "None"}"></div>` +
        `<div class="offer-prod-field"><label for="of-${esc(p.id)}">Starts</label><input id="of-${esc(p.id)}" type="date" data-offer-from="${esc(p.id)}" value="${esc(d?.from || "")}" ${d ? "" : "disabled"}></div>` +
        `<div class="offer-prod-field"><label for="ot-${esc(p.id)}">Ends</label><input id="ot-${esc(p.id)}" type="date" data-offer-to="${esc(p.id)}" value="${esc(d?.to || "")}" ${d ? "" : "disabled"}></div></div>`
      );
    };
    return (
      `<div class="offer-prod-tools"><span class="offer-prod-count">${items.length ? items.length + " On Banner" : "All Products On Banner"}</span>${button("Tick All", "offers.tickAll", "", "secondary small")}${button("Untick All", "offers.tickNone", "", "secondary small")}</div>` +
      `<p class="field-note offer-prod-note">Tick the products the banner leads to and takes its discount off. With none ticked, the banner discount covers every product. Own % replaces the banner discount for that product, between its own dates; 0 keeps it out of every discount.</p>` +
      `<div class="offer-prod-headrow" aria-hidden="true"><span>Product</span><span>Banner</span><span>Own %</span><span>Starts</span><span>Ends</span></div>` +
      groups
        .map(
          (g) =>
            `<div class="offer-prod-group"><h3>${esc(g)}</h3>${list
              .filter((p) => p.category === g)
              .map(row)
              .join("")}</div>`,
        )
        .join("")
    );
  }
  const offerViewButtons = () =>
    [
      ["desktop", "Computer"],
      ["phone", "Phone"],
    ]
      .map(([id, name]) => button(name, "offers.view", id, "", `aria-pressed="${offerView === id}"`))
      .join("");
  function offersBody() {
    const f = (key) => KezetuhSite.fields.find((v) => v.key === key),
      as = (group, keys) => keys.map((k) => ({ ...f(k), group }));
    return (
      (offersDirty() ? '<p class="hint">You have changes that are not saved yet.</p>' : "") +
      settingsGroups(as("Banner", ["offerOn", "offerFrom", "offerTo", "offerEyebrow", "offerTitle", "offerMessage", "offerButton", "offerBg"])) +
      panel(
        "Picture And Layout",
        `<div class="form-grid settings-grid">${offerDesignMode()}${settingsDraft.offerFree?.on ? "" : offerArrangements()}${offerMyLayouts()}${festivalTiles()}${settingsField(f("offerImage"))}${offerSegs(settingsDraft.offerFree?.on ? ["offerPanel", "offerInk", "offerFocus"] : ["offerPlace", "offerAlign", "offerVAlign", "offerPanel", "offerInk", "offerFocus", "offerHeight"])}${settingsDraft.offerPanel === "off" ? "" : offerBoxControls()}</div>`,
      ) +
      panel(
        "Photos In The Banner",
        `<div class="form-grid settings-grid">${offerPicsField()}${(settingsDraft.offerPics || []).length ? (settingsDraft.offerFree?.on ? offerSegs(["offerPicsShape"]) + '<p class="full field-note">In Free Design each photo is placed and sized on the preview: drag it, and drag its corner to resize.</p>' : offerSegs(["offerPicsSide", "offerPicsArrange", "offerPicsShape"]) + offerPicSize()) : '<p class="full field-note">Position, arrangement, shape and size appear here once a photo is added.</p>'}</div>`,
      ) +
      settingsGroups(as("Discount", ["offerPercent", "badgeWord", "badgeBg", "badgeText"])) +
      panel("Banner Products And Discounts", offerProducts()) +
      `<div class="settings-foot">${offerHistoryBar()}${button("Reset Offer Settings", "offers.original", "", "secondary")}</div>`
    );
  }
  function offersPage() {
    if (!settingsDraft) settingsDraft = structuredClone(siteNow());
    if (!$("offer-edit-bar")) offerEditing = false;
    if (draftHistory.at < 0) draftRemember();
    offerRemember();
    studioLook();
    const dirty = offersDirty();
    studioPageActions(
      button(dirty ? "Save offers" : "Saved", "offers.save", "", "primary", dirty ? "" : "disabled") +
        '<a class="secondary" href="/" target="_blank" rel="noopener">View storefront</a>',
    );
    return `<div class="offers-layout"><aside class="offers-side"><section class="panel offer-preview-panel"><div class="panel-head"><h2>Preview</h2><div class="seg seg-compact" id="offer-view" role="group" aria-label="Preview size">${offerViewButtons()}</div></div><div class="offer-stage ${offerView === "phone" ? "phone" : "desk"}"><div class="offer-stage-in"><div class="offer-stage-top"><div id="offer-edit-bar">${offerEditBar()}</div><div id="offer-preview-slot" class="offer-preview-slot" style="${offerSlotStyle()}"><iframe id="offer-preview" src="/?offerPreview=1" title="Banner preview" tabindex="-1"></iframe></div></div><div class="offer-stage-tools"><div id="offer-free-tools">${offerFreeTools()}</div></div></div></div><p class="field-note offer-stage-note">Shows your changes before they are saved, even while the banner is switched off.</p><div class="offers-side-save" id="offers-side-save">${offerSaveBar()}</div></section></aside><div id="offers-body">${offersBody()}</div></div>`;
  }
  /* Save beside the preview, so it is in reach wherever the page is scrolled to. */
  const offerSaveBar = () => {
    const dirty = offersDirty();
    return `${offerEditing ? "" : offerHistoryBar()}<span class="${dirty ? "offers-unsaved" : "muted"}">${dirty ? "Changes Not Saved" : "All Changes Saved"}</span>${button(dirty ? "Save offers" : "Saved", "offers.save", "", "primary", dirty ? "" : "disabled")}`;
  };
  /* After a change only the controls are drawn again; the preview frame stays loaded and is sent the new settings. */
  function offersRefresh() {
    if (!$("offer-view")) {
      render();
      return;
    }
    const t = document.createElement("template");
    t.innerHTML = offersPage();
    const next = t.content.getElementById("offers-body");
    keepImages($("offers-body"), next);
    $("offers-body").replaceWith(next);
    $("offer-view").innerHTML = offerViewButtons();
    $("offers-side-save").innerHTML = offerSaveBar();
    $("offer-edit-bar").innerHTML = offerEditBar();
    offerFreeRefresh();
  }
  function offerPreviewSend() {
    if (!settingsDraft) return;
    const msg = {
      type: "kz-offer-preview",
      site: settingsDraft,
      discounts: offerChanged(),
      freeEdit: !!settingsDraft.offerFree?.on,
      freeSel: offerFreeSel,
      layoutEdit: offerEditing,
    };
    for (const f of [$("offer-preview"), $("store-editor")?.open && $("se-frame")])
      if (f?.contentWindow)
        try {
          f.contentWindow.postMessage(msg, location.origin);
        } catch {}
  }
  function offerPreviewFit() {
    const slot = $("offer-preview-slot"),
      f = $("offer-preview");
    if (!slot || !f) return;
    const stage = slot.closest(".offer-stage");
    stage?.classList.toggle("phone", offerView === "phone");
    stage?.classList.toggle("desk", offerView !== "phone");
    const h = offerFrameHs[offerView];
    slot.style.cssText = offerSlotStyle();
    const w = slot.clientWidth,
      frameW = offerView === "phone" ? 390 : offerDeskW,
      scale = Math.min(1, w / frameW, offerView === "phone" ? offerFrameCap() / Math.max(h, 1) : 1);
    f.style.width = frameW + "px";
    f.style.height = h + "px";
    f.style.transform = `scale(${scale})`;
    f.style.marginLeft = Math.max(0, (w - frameW * scale) / 2) + "px";
    slot.classList.add("fitted");
  }
  /* Sized before the first paint, so nothing is seen at the wrong size and then corrected. */
  function offersAfterRender() {
    offerPreviewFit();
    fitLines(document.getElementById("main"));
    requestAnimationFrame(offerPreviewSend);
  }
  /* One-line labels: each shrinks 0.5px at a time (not below 10px) until it fits; labels in one row of buttons then share the smallest size. */
  function fitLines(scope) {
    const all = [...(scope?.querySelectorAll(".fit-line") || [])];
    all.forEach((e) => {
      e.style.fontSize = "";
      let size = parseFloat(getComputedStyle(e).fontSize);
      while (e.scrollWidth > e.clientWidth + 0.5 && size > 10) {
        size -= 0.5;
        e.style.fontSize = size + "px";
      }
    });
    for (const row of new Set(all.map((e) => e.closest(".seg")).filter(Boolean))) {
      const set = [...row.querySelectorAll(".fit-line")],
        min = Math.min(...set.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      set.forEach((e) => (e.style.fontSize = min + "px"));
    }
  }
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || !$("store-editor")?.open) return;
    const t = e.data?.type;
    if (t === "kz-store-ready") storeSend();
    else if (t === "kz-store-pick") {
      const was = storeSel?.banner;
      storeSel = e.data.info;
      if (was && storeSel.banner && $("se-side").dataset.part !== storeSel.part) {
        $("se-side").dataset.part = storeSel.part;
        offerJump(storeSel.part || "picture", false);
        return;
      }
      storeRefresh();
    } else if (t === "kz-store-type" && settingsDraft) storeTyped(e.data.info, false);
    else if (t === "kz-store-typed" && settingsDraft) storeTyped(e.data.info, true);
    else if (t === "kz-store-product") storeProductPatch(e.data.id, e.data.patch);
    else if (t === "kz-store-move" && settingsDraft) {
      const i = e.data.info,
        dx = Math.round(e.data.dx),
        dy = Math.round(e.data.dy);
      if (i.field) {
        const k = "move_" + i.field;
        if (KezetuhSite.fields.some((f) => f.key === k)) {
          const [x, y] = String(settingsDraft[k] || "0,0")
            .split(",")
            .map(Number);
          settingsDraft[k] = Math.max(-600, Math.min(600, x + dx)) + "," + Math.max(-600, Math.min(600, y + dy));
        }
      } else {
        const key = storeLookKey(i),
          looks = { ...(settingsDraft.storeLook || {}) },
          l = { ...(looks[key] || {}) };
        l.x = Math.max(-600, Math.min(600, (l.x || 0) + dx));
        l.y = Math.max(-600, Math.min(600, (l.y || 0) + dy));
        looks[key] = l;
        settingsDraft.storeLook = looks;
      }
      storeSel = i;
      storeRefresh();
    }
  });
  addEventListener("message", (e) => {
    if (e.origin !== location.origin) return;
    const t = e.data?.type;
    if (t === "kz-offer-ready") offerPreviewSend();
    else if (t === "kz-free-select") {
      offerFreeSel = e.data.key || "";
      offerFreeRefresh();
      if (offerFreeSel) offerToolsReveal();
    } else if ((t === "kz-offer-type" || t === "kz-offer-typed") && settingsDraft) {
      const el = $("offer-preview")?.contentDocument?.querySelector("[data-kz-typing]"),
        f = KezetuhSite.fields.find((v) => v.key === e.data.field);
      if (el && f) {
        let v = richRead(el);
        if (f.kind === "text") v = v.replace(/\n+/g, " ").trim();
        settingsDraft[f.key] = v;
        const box = document.querySelector('#offers-body [data-rich="' + f.key + '"]');
        if (box && document.activeElement !== box) box.innerHTML = KezetuhSite.rich(v);
        offerSaveRefresh();
        clearTimeout(historyTimer);
        historyTimer = setTimeout(draftRemember, 500);
      }
      if (t === "kz-offer-typed") offerPreviewSend();
    } else if (t === "kz-offer-pick" && $("store-editor")?.open) {
      offerJump(e.data.key, false);
    } else if (t === "kz-offer-pick") {
      if (!offerEditing)
        offerJump(
          e.data.key,
          !["eyebrow", "title", "message", "button"].includes(e.data.key),
        ); /* words are typed on the preview itself, so their field is shown without taking the cursor */
      else if (matchMedia("(min-width:1400px)").matches) offerJump(e.data.key, false);
    } else if (t === "kz-free-start" && settingsDraft) {
      settingsDraft.offerFree = { ...(settingsDraft.offerFree || {}), on: true, [e.data.dev]: e.data.layout };
      offerFreeSel = e.data.key || "";
      render();
      if (offerFreeSel) offerToolsReveal();
      toast("Now placed by hand. Pick a Ready Arrangement any time to go back to one.");
    } else if (t === "kz-free-change" && settingsDraft?.offerFree?.[e.data.dev]) {
      settingsDraft.offerFree[e.data.dev].items[e.data.key] = structuredClone(e.data.item);
      offerFreeSel = e.data.key;
      offerFreeRefresh();
      offerSaveRefresh();
      draftRemember();
    } else if (t === "kz-free-measured" && settingsDraft) {
      settingsDraft.offerFree = { ...(settingsDraft.offerFree || {}), on: true, [e.data.dev]: e.data.layout };
      offerFreeSel = "";
      render();
    } else if (t === "kz-offer-height" && Number(e.data.h) > 0) {
      const mode = e.data.w <= 500 ? "phone" : "desktop";
      if (offerFrameHs[mode] === Number(e.data.h)) return;
      offerFrameHs[mode] = Number(e.data.h);
      try {
        localStorage.setItem("kz-offer-frame-h2", JSON.stringify(offerFrameHs));
      } catch {}
      if (mode === offerView) offerPreviewFit();
    }
  });
  addEventListener("resize", () => {
    if (V() === "offers") {
      offerPreviewFit();
      fitLines($("main"));
    }
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if ((V() !== "offers" && !$("store-editor")?.open) || !settingsDraft?.offerFree?.on) return;
    const lay = settingsDraft.offerFree[offerFreeDev()];
    if (!lay) return;
    if (t.dataset.freeRot !== undefined && offerFreeSel && lay.items[offerFreeSel]) {
      lay.items[offerFreeSel].r = Number(t.value);
      t.nextElementSibling.textContent = t.value + "°";
    } else if (t.dataset.freeHeight !== undefined) {
      lay.ratio = Math.round((100 / Number(t.value)) * 1000) / 1000;
      t.nextElementSibling.textContent = t.value + "%";
    } else return;
    offerSaveRefresh();
    offerSendSoon();
  });
  document.addEventListener("input", (e) => {
    const out = e.target.parentElement?.querySelector?.("[data-range-out]");
    if (out && e.target.type === "range") out.textContent = e.target.value + (e.target.dataset.unit || "");
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!settingsDraft) return;
    if (t.dataset?.storeWords !== undefined) {
      const key = t.dataset.storeWords,
        orig = key.slice(key.indexOf("|") + 1),
        v = t.value.replace(/\s+/g, " ").trim(),
        w = { ...(settingsDraft.storeWords || {}) };
      if (v && v !== orig) w[key] = v;
      else delete w[key];
      settingsDraft.storeWords = w;
      storeSend();
      storeSaveState();
    } else if (t.closest?.("#store-editor") && t.dataset?.setting) storeSend();
  });
  document.addEventListener("input", (e) => {
    const t = e.target,
      key = t.dataset?.storeColour;
    if (key === undefined || !settingsDraft) return;
    const looks = { ...(settingsDraft.storeLook || {}) };
    looks[key] = { ...(looks[key] || {}), c: t.value };
    settingsDraft.storeLook = looks;
    t.closest(".rich-colour")?.style.setProperty("--pick", t.value);
    storeSend();
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!settingsDraft) return;
    const key = t.dataset?.storeColour ?? t.dataset?.storeFont;
    if (key === undefined) return;
    const looks = { ...(settingsDraft.storeLook || {}) },
      l = { ...(looks[key] || {}) };
    if (t.dataset.storeColour !== undefined) l.c = t.value;
    else if (t.value) l.f = t.value;
    else delete l.f;
    looks[key] = l;
    settingsDraft.storeLook = looks;
    if (t.value && t.dataset.storeFont !== undefined) richFontsLoad();
    render();
  });
  function storeSaveState() {
    const dirty = offersDirty();
    for (const save of document.querySelectorAll('#se-actions [data-action="settings.save"],#page-actions [data-action="settings.save"]')) {
      save.disabled = !dirty;
      save.textContent = dirty ? "Save settings" : "Saved";
    }
  }
  document.addEventListener("input", (e) => {
    if (/^s-btntilt_/.test(e.target.id || "")) {
      const v = Number(e.target.value);
      e.target.nextElementSibling.textContent = (v > 0 ? "+" : "") + v + "°";
    }
  });
  document.addEventListener("input", (e) => {
    if (V() === "offers" && e.target.id === "s-offerPicPx") {
      $("pic-size-out").textContent = e.target.value + "px";
      document
        .querySelectorAll('[data-action="offers.picSize"]')
        .forEach((b) => b.setAttribute("aria-pressed", String(offerPicPresets[b.dataset.id] === Number(e.target.value))));
    }
  });
  document.addEventListener("input", (e) => {
    if (V() !== "offers") return;
    const t = e.target,
      id = t.dataset?.offerPct || t.dataset?.offerFrom || t.dataset?.offerTo;
    if (id) {
      const cur = offerOwn(id);
      if (t.dataset.offerPct !== undefined)
        offerDraft[id] =
          t.value === "" ? null : { percent: Math.max(0, Math.min(90, Math.round(Number(t.value) || 0))), from: cur?.from || "", to: cur?.to || "" };
      else if (cur) offerDraft[id] = { ...cur, [t.dataset.offerFrom !== undefined ? "from" : "to"]: t.value };
      const p = pby(id),
        line = document.querySelector(`[data-offer-row="${CSS.escape(id)}"] .offer-prod-price`);
      if (p && line) line.innerHTML = offerPriceLine(p);
      const save = document.querySelector('#page-actions [data-action="offers.save"]'),
        dirty = offersDirty();
      if (save) {
        save.disabled = !dirty;
        save.textContent = dirty ? "Save offers" : "Saved";
      }
      if ($("offers-side-save")) $("offers-side-save").innerHTML = offerSaveBar();
      historyButtons();
    }
    if (t.closest?.("#offers-body,#offer-free-tools")) {
      offerSendSoon();
      if ($("store-editor")?.open) storeSend();
    }
  });
  document.addEventListener("change", (e) => {
    if (V() !== "offers") return;
    const t = e.target;
    if (t.dataset?.offerTick) {
      const items = new Set(settingsDraft.offerItems || []);
      t.checked ? items.add(t.dataset.offerTick) : items.delete(t.dataset.offerTick);
      settingsDraft.offerItems = [...items];
      render();
      return;
    }
    if (t.dataset?.offerPct || t.dataset?.offerFrom || t.dataset?.offerTo)
      setTimeout(() => {
        const id = document.activeElement?.id;
        render();
        if (id) document.getElementById(id)?.focus();
      }, 0);
  });
  document.addEventListener("change", async (e) => {
    if (!e.target.matches?.("[data-offer-pic]")) return;
    const file = e.target.files?.[0];
    if (!file) return;
    settingsBusy = true;
    notice("Uploading your photo…");
    try {
      const body = new FormData();
      body.append("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body, signal: AbortSignal.timeout(60000) }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (!d.type.startsWith("image/")) throw Error("Choose a PNG, JPEG or WebP image.");
      const at = e.target.dataset.offerPic,
        list = [...(settingsDraft.offerPics || [])];
      if (at !== "") list[Number(at)] = d.url;
      else list.push(d.url);
      settingsDraft.offerPics = list.slice(0, 4);
      notice("");
      toast(at !== "" ? "Photo updated. Press Save Offers to publish it." : "Photo added. Press Save Offers to publish it.");
      render();
    } catch (err) {
      notice(err.message);
    } finally {
      settingsBusy = false;
    }
  });
  async function storeAction(a, id) {
    if (a === "store.open") {
      storeOpen();
      return true;
    }
    if (a === "store.close") {
      storeClose();
      return true;
    }
    if (a === "store.view") {
      storeView = id;
      storeRefresh();
      requestAnimationFrame(storeFit);
      return true;
    }
    if (a === "store.mode") {
      storeMode = id;
      storeSel = null;
      storeRefresh();
      return true;
    }
    if (a === "store.look") {
      const [key, op] = id.split("::"),
        looks = { ...(settingsDraft.storeLook || {}) },
        l = { ...(looks[key] || {}) };
      if (op === "b" || op === "i" || op === "u") {
        if (l[op]) delete l[op];
        else l[op] = true;
      } else if (op === "c-clear") delete l.c;
      else if (op.startsWith("s")) {
        l.s = Math.max(50, Math.min(300, (l.s || 100) + Number(op.slice(1))));
        if (l.s === 100) delete l.s;
      } else if (op.startsWith("a-")) {
        const v = op.slice(2);
        if (v) l.a = v;
        else delete l.a;
      } else if (op === "m-reset") {
        delete l.x;
        delete l.y;
      } else if (op.startsWith("m")) {
        const [x, y] = op.slice(1).split(",").map(Number);
        l.x = (l.x || 0) + x;
        l.y = (l.y || 0) + y;
      } else if (op.startsWith("all-")) {
        delete looks[key];
        const wk = op.slice(4);
        if (wk) {
          const w = { ...(settingsDraft.storeWords || {}) };
          delete w[wk];
          settingsDraft.storeWords = w;
        }
        settingsDraft.storeLook = looks;
        render();
        return true;
      }
      for (const k of Object.keys(l)) if (!l[k]) delete l[k];
      if (Object.keys(l).length) looks[key] = l;
      else delete looks[key];
      settingsDraft.storeLook = looks;
      render();
      return true;
    }
    return false;
  }
  async function offersAction(a, id) {
    if (a === "offers.undo") {
      offerHistoryGo(-1);
      return true;
    }
    if (a === "offers.redo") {
      offerHistoryGo(1);
      return true;
    }
    if (a === "offers.original" || a === "offers.reset") {
      offerOriginal();
      return true;
    }
    if (a === "offers.groupNew") {
      openForm(
        "Add Template Group",
        field("name", "Group Name", "", "text", 'maxlength="40" required'),
        async (f) => {
          const name = String(f.get("name")).trim();
          if (!name) throw Error("Enter a group name.");
          if (festivalGroups().some((n) => n.toLowerCase() === name.toLowerCase())) throw Error("That group already exists. Add a template to it.");
          if ((settingsDraft.offerTemplateGroups || []).length >= 30) throw Error("Save up to 30 groups.");
          settingsDraft.offerTemplateGroups = [...(settingsDraft.offerTemplateGroups || []), name];
          render();
        },
        "Add Group",
      );
      return true;
    }
    if (a === "offers.templateNew") {
      templateForm(id);
      return true;
    }
    if (a === "offers.templateUse") {
      const t = (settingsDraft.offerTemplates || []).find((t) => t.id === id);
      if (t) {
        Object.assign(settingsDraft, KezetuhSite.templateDesign(KezetuhSite.defaults), t.design || {}, { offerImage: t.image });
        render();
      }
      return true;
    }
    if (a === "offers.templateDel") {
      if (id.startsWith("builtin:")) {
        const key = id.slice(8),
          name = KezetuhSite.festivals[key];
        if (name)
          openForm(
            "Remove Banner",
            "<p>Remove <strong>" +
              esc(name) +
              '</strong> from the banner choices?</p><p class="field-note">You can restore it later from Removed Banners. Save Offers to keep this change.</p>',
            async () => {
              settingsDraft.offerHiddenBanners = [...new Set([...(settingsDraft.offerHiddenBanners || []), key])];
              render();
              toast("Banner removed from the choices.");
            },
            "Remove Banner",
          );
        return true;
      }
      const templateId = id.startsWith("custom:") ? id.slice(7) : id,
        t = (settingsDraft.offerTemplates || []).find((t) => t.id === templateId);
      if (t)
        openForm(
          "Remove Banner Template",
          "<p>Remove <strong>" +
            esc(t.name) +
            '</strong> from this group?</p><p class="field-note">This only removes the saved template. It does not delete the uploaded picture from your library. Press Save Offers to keep this change.</p>',
          async () => {
            settingsDraft.offerTemplates = (settingsDraft.offerTemplates || []).filter((x) => x.id !== templateId);
            render();
            toast("Banner removed from its template group.");
          },
          "Remove Banner",
        );
      return true;
    }
    if (a === "offers.templateRestore") {
      settingsDraft.offerHiddenBanners = (settingsDraft.offerHiddenBanners || []).filter((key) => key !== id);
      render();
      toast("Banner restored to its group.");
      return true;
    }
    if (a === "offers.save") {
      if (settingsBusy) throw Error("Please wait for the photo upload to finish.");
      try {
        await mutate("offers.save", { values: settingsDraft, discounts: offerChanged() });
        settingsDraft = structuredClone(siteNow());
        offerDraft = {};
        draftHistory.list = [];
        draftHistory.at = -1;
        draftRemember();
        offerHistory.list = [];
        offerHistory.at = -1;
        offerRemember();
        notice("");
        toast("Offers saved.");
        render();
      } catch (err) {
        notice(err.message);
      }
      return true;
    }
    if (a === "offers.view") {
      offerView = id;
      offerFreeSel = "";
      $("offer-view").innerHTML = offerViewButtons();
      $("offer-preview-slot")?.classList.remove("fitted");
      offerPreviewFit();
      offerFreeRefresh();
      offerPreviewSend();
      if (settingsDraft.offerFree?.on && !settingsDraft.offerFree[offerFreeDev()]) {
        settingsDraft.offerFree.on = false;
        offerPreviewSend();
        offerFreeMeasure();
      }
      return true;
    }
    if (a === "offers.preset") {
      Object.assign(settingsDraft, offerPresets.find((p) => p[0] === id)[2]);
      render();
      return true;
    }
    if (a === "offers.picMove") {
      const [i, by] = id.split(":").map(Number),
        list = [...settingsDraft.offerPics],
        j = i + by;
      if (j >= 0 && j < list.length) {
        [list[i], list[j]] = [list[j], list[i]];
        settingsDraft.offerPics = list;
        render();
      }
      return true;
    }
    if (a === "offers.picRemove") {
      settingsDraft.offerPics = settingsDraft.offerPics.filter((_, k) => k !== Number(id));
      render();
      return true;
    }
    if (a === "offers.picProducts") {
      openForm("Choose A Photo", offerPhotoPicker(), null);
      requestAnimationFrame(() => fitLines($("form-fields")));
      return true;
    }
    if (a === "offers.picAdd") {
      if ((settingsDraft.offerPics || []).length < 4) settingsDraft.offerPics = [...(settingsDraft.offerPics || []), id];
      $("editor").close();
      render();
      return true;
    }
    if (a === "offers.edit") {
      offerEditing = true;
      offerFreeSel = "";
      $("offer-edit-bar").innerHTML = offerEditBar();
      offerSaveRefresh();
      historyButtons();
      offerFreeRefresh();
      offerPreviewSend();
      toast("Drag any part of the banner to move it. Press Done when finished.");
      return true;
    }
    if (a === "offers.editDone") {
      offerEditing = false;
      offerFreeSel = "";
      $("offer-edit-bar").innerHTML = offerEditBar();
      offerSaveRefresh();
      offerFreeRefresh();
      offerPreviewSend();
      return true;
    }
    if (a === "offers.free") {
      const fr = (settingsDraft.offerFree ||= { on: false }),
        dev = offerFreeDev(),
        lay = fr[dev],
        it = lay && offerFreeSel ? lay.items[offerFreeSel] : null,
        [cmd, arg] = id.split(":");
      if (cmd === "on") {
        if (fr[dev]) {
          fr.on = true;
          render();
        } else offerFreeMeasure();
        return true;
      }
      if (cmd === "off") {
        fr.on = false;
        offerFreeSel = "";
        render();
        return true;
      }
      if (cmd === "measure") {
        fr.on = false;
        offerFreeSel = "";
        offerPreviewSend();
        offerFreeMeasure();
        return true;
      }
      if (cmd === "deselect") {
        offerFreeSel = "";
        offerFreeRefresh();
        offerPreviewSend();
        return true;
      }
      if (cmd === "more") {
        if (offerFreeSel) {
          const k = { eyebrow: "offerEyebrow", title: "offerTitle", message: "offerMessage", button: "offerButton" }[offerFreeSel];
          if (k) settingsOpen.add(k);
          if (k) {
            const d = document.querySelector('[data-style="' + k + '"]');
            if (d) d.open = true;
          }
          offerJump(offerFreeSel, false);
        }
        return true;
      }
      if (it) {
        if (cmd === "fs" && it.fs !== undefined) it.fs = Math.max(0.3, Math.round(it.fs * (arg === "1" ? 1.08 : 1 / 1.08) * 100) / 100);
        else if (cmd === "a") it.a = arg;
        else if (cmd === "z") it.z = Math.max(0, Math.min(30, (it.z || 1) + Number(arg)));
        else if (cmd === "r") it.r = 0;
        offerFreeRefresh();
        offerSaveRefresh();
        offerPreviewSend();
      }
      return true;
    }
    if (a === "offers.layoutSave") {
      const fr = settingsDraft.offerFree || {};
      if (!fr.desk && !fr.phone) {
        toast("Move a part on the preview first.");
        return true;
      }
      openForm(
        "Save Layout",
        `<div class="form-grid"><div class="full"><label for="layout-name">Name</label><input id="layout-name" name="name" maxlength="30" value="${esc("My Layout " + ((settingsDraft.offerMyLayouts || []).length + 1))}" required><p class="field-note">Saved with the computer and phone layouts and the see-through box. Press Save Offers to keep it.</p></div></div>`,
        async (f) => {
          const look = {};
          for (const k of ["offerPanel", "offerInk", "offerPanelColour", "offerPanelOpacity", "offerPanelBlur", "offerPanelRadius"])
            look[k] = settingsDraft[k];
          settingsDraft.offerMyLayouts = [
            ...(settingsDraft.offerMyLayouts || []),
            {
              name:
                String(f.get("name") || "")
                  .trim()
                  .slice(0, 30) || "My Layout",
              ...(fr.desk ? { desk: structuredClone(fr.desk) } : {}),
              ...(fr.phone ? { phone: structuredClone(fr.phone) } : {}),
              look,
            },
          ].slice(-12);
          render();
        },
        "Save Layout",
      );
      return true;
    }
    if (a === "offers.layoutUse") {
      const l = (settingsDraft.offerMyLayouts || [])[Number(id)];
      if (!l) return true;
      settingsDraft.offerFree = {
        on: true,
        ...(l.desk ? { desk: structuredClone(l.desk) } : {}),
        ...(l.phone ? { phone: structuredClone(l.phone) } : {}),
      };
      Object.assign(settingsDraft, l.look || {});
      offerFreeSel = "";
      render();
      if (!settingsDraft.offerFree[offerFreeDev()]) offerFreeMeasure();
      return true;
    }
    if (a === "offers.layoutDel") {
      settingsDraft.offerMyLayouts = (settingsDraft.offerMyLayouts || []).filter((_, k) => k !== Number(id));
      render();
      return true;
    }
    if (a === "offers.picSize") {
      settingsDraft.offerPicsSize = id;
      settingsDraft.offerPicPx = 0;
      render();
      return true;
    }
    if (a === "offers.tickAll") {
      settingsDraft.offerItems = S().products.filter((p) => p.active).map((p) => p.id);
      render();
      return true;
    }
    if (a === "offers.tickNone") {
      settingsDraft.offerItems = [];
      render();
      return true;
    }
    if (a === "offers.reset") {
      for (const f of KezetuhSite.fields.filter((f) => f.tab === "offer")) settingsDraft[f.key] = structuredClone(KezetuhSite.defaults[f.key]);
      offerDraft = {};
      render();
      toast("Back to the originals. Press Save Offers to publish.");
      return true;
    }
    return false;
  }
  function settingsPage() {
    if (!settingsDraft) settingsDraft = structuredClone(siteNow());
    if ($("store-editor")?.open) return '<p class="hint">Editing your storefront…</p>';
    studioLook();
    if (settingsTab === "offer") settingsTab = "store";
    const dirty = settingsDirty();
    studioPageActions(
      button(dirty ? "Save settings" : "Saved", "settings.save", "", "primary", dirty ? "" : "disabled") +
        '<a class="secondary" href="/" target="_blank" rel="noopener">View storefront</a>',
    );
    const shown = KezetuhSite.fields.filter((f) => f.tab === settingsTab && !f.partner);
    return (
      `<div class="settings-top"><div class="filters filterbar" role="group" aria-label="Settings sections">${KezetuhSite.tabs
        .filter(([key]) => key !== "offer")
        .map(([key, label]) =>
          button(label, "settings.tab", key, "small" + (settingsTab === key ? " active" : ""), `aria-pressed="${settingsTab === key}"`),
        )
        .join("")}</div></div>` +
      (dirty
        ? '<p class="hint draft-status" role="status"><strong>Changes are not saved yet.</strong> Each section has its own Undo, Redo, Reset to saved, and Original controls.</p>'
        : '<p class="hint draft-status" role="status">All website settings are saved. Each section has its own editing controls. Preview opens a private review of the current version.</p>') +
      settingsGroups(
        shown,
        () => "",
        () => true,
        true,
      ) +
      (settingsTab === "studio" ? pinPanel() : "") +
      `<div class="settings-foot">${button("Reset everything", "settings.resetAll", "", "secondary danger")}</div>`
    );
  }
  function settingsRepaint() {
    const active = document.activeElement,
      key = active?.dataset?.setting,
      slot = active?.dataset?.slot,
      delivery = active?.dataset?.deliveryField,
      at = active?.selectionStart,
      find = key
        ? '[data-setting="' + key + '"]'
        : slot
          ? '[data-slot="' + slot + '"][data-index="' + active.dataset.index + '"][data-part="' + active.dataset.part + '"]'
          : delivery
            ? '[data-delivery-field="' + delivery + '"][data-part="' + active.dataset.part + '"]'
            : "";
    render();
    if (find) {
      const again = document.querySelector(find);
      if (again) {
        again.focus();
        try {
          again.setSelectionRange(at, at);
        } catch {}
      }
    }
  }
  document.addEventListener("input", (e) => {
    const t = e.target,
      key = t.dataset?.deliveryField,
      part = t.dataset?.part;
    if (!settingsDraft || !key || !part) return;
    const row = { ...(settingsDraft.deliveryRates?.[key] || {}) };
    if (part === "fee") row.fee = t.value === "" ? null : Number(t.value);
    else row[part] = t.checked;
    settingsDraft.deliveryRates = { ...(settingsDraft.deliveryRates || {}), [key]: row };
    if (part !== "fee") settingsRepaint();
    else if (!document.querySelector('#page-actions [data-action="settings.save"]:not([disabled])')) settingsRepaint();
  });
  document.addEventListener("input", (e) => {
    if (!settingsDraft) return;
    const slot = e.target.dataset?.slot;
    if (slot) {
      settingsDraft[slot][Number(e.target.dataset.index)][e.target.dataset.part] = e.target.value;
      if (e.target.dataset.part === "color") e.target.closest(".colour-well")?.style.setProperty("--well-colour", e.target.value);
      if (!document.querySelector('#page-actions [data-action="settings.save"]:not([disabled])')) settingsRepaint();
      return;
    }
    const key = e.target.dataset?.setting;
    if (!key) return;
    const f = KezetuhSite.fields.find((v) => v.key === key),
      was = settingsDirty();
    if (f.kind === "tilt" && e.target.nextElementSibling?.tagName === "OUTPUT") {
      const n = Number(e.target.value);
      e.target.nextElementSibling.textContent = (n > 0 ? "+" : "") + n + "°";
    }
    settingsDraft[key] =
      f.kind === "bool"
        ? e.target.checked
        : ["number", "px", "tilt", "range"].includes(f.kind)
          ? e.target.value === ""
            ? f.original
            : Number(e.target.value)
          : e.target.value;
    if (e.target.type === "color") e.target.closest(".colour-well")?.style.setProperty("--well-colour", e.target.value);
    if (was !== settingsDirty() || (["bool", "font", "style", "tint"].includes(f.kind) && e.target.type !== "color")) settingsRepaint();
    else if (f.kind === "colour") {
      const label = e.target.parentElement.querySelector(".colour-hex");
      if (label) label.textContent = e.target.value.toUpperCase();
    }
  });
  document.addEventListener("change", (e) => {
    if ((e.target.dataset?.setting || e.target.dataset?.slot) && settingsDraft && ["settings", "offers"].includes(V())) settingsRepaint();
  });
  document.addEventListener("change", async (e) => {
    const key = e.target.dataset?.settingFile,
      file = e.target.files?.[0];
    if (!key || !file) return;
    settingsBusy = true;
    notice("Uploading your photo…");
    try {
      const body = new FormData();
      body.append("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body, signal: AbortSignal.timeout(60000) }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (!d.type.startsWith("image/")) throw Error("Choose a PNG, JPEG or WebP image.");
      settingsDraft[key] = d.url;
      notice("");
      toast(V() === "offers" ? "Photo ready. Press Save Offers to publish it." : "Photo ready. Press Save Settings to publish it.");
      render();
    } catch (err) {
      notice(err.message);
    } finally {
      settingsBusy = false;
    }
  });
  async function settingsAction(a, id) {
    const original = (key) => structuredClone(KezetuhSite.defaults[key]);
    if (a === "settings.groupUndo" || a === "settings.groupRedo") {
      settingsGroupMove(decodeURIComponent(id), a === "settings.groupUndo" ? -1 : 1);
      return true;
    }
    if (a === "settings.groupReset" || a === "settings.groupOriginal") {
      settingsGroupRestore(decodeURIComponent(id), a === "settings.groupOriginal");
      return true;
    }
    if (a === "settings.tab") {
      settingsTab = id;
      render();
      scrollTo(0, 0);
      return true;
    }
    if (a === "settings.pinSet") {
      pinForm("set");
      return true;
    }
    if (a === "settings.pinChange") {
      pinForm("change");
      return true;
    }
    if (a === "settings.pinRemove") {
      pinForm("remove");
      return true;
    }
    if (a === "settings.pinLock") {
      await pinPost({ action: "lock" });
      pinInfo = null;
      await reload();
      return true;
    }
    if (a === "settings.words") {
      wordsStart();
      toast("Tap any wording to change it. Use Move Around to reach other pages, forms and dropdowns.");
      return true;
    }
    if (a === "settings.wordRemove") {
      delete settingsDraft.studioWords[id];
      render();
      return true;
    }
    if (a === "settings.move") {
      const [key, dx, dy] = id.split(":");
      if (dx === "reset") settingsDraft[key] = "0,0";
      else {
        const [x, y] = String(settingsDraft[key] || "0,0")
          .split(",")
          .map(Number);
        settingsDraft[key] = Math.max(-600, Math.min(600, x + Number(dx))) + "," + Math.max(-600, Math.min(600, y + Number(dy)));
      }
      settingsRepaint();
      return true;
    }
    if (a === "settings.size") {
      const [key, by] = id.split(":");
      settingsDraft[key] = Math.min(200, Math.max(50, (Number(settingsDraft[key]) || 100) + Number(by)));
      settingsRepaint();
      return true;
    }
    if (a === "settings.pick") {
      const [key, choice] = id.split(":");
      settingsDraft[key] = choice;
      if (key === "offerFestival") settingsDraft.offerImage = "";
      render();
      return true;
    }
    if (a === "settings.slotAdd") {
      if (settingsDraft[id].length < KezetuhSite.maxSlots) settingsDraft[id].push({ name: "", color: id === "themeSlots" ? "#8a3b2f" : "#3a2a22" });
      render();
      return true;
    }
    if (a === "settings.slotRemove") {
      const [key, index] = id.split(":"),
        at = Number(index);
      settingsDraft[key].splice(at, 1);
      for (const f of KezetuhSite.fields.filter((f) => f.kind === (key === "themeSlots" ? "palette" : "tone"))) {
        const target = f.key,
          chosen = /^slot\d$/.test(settingsDraft[target]) ? Number(settingsDraft[target].slice(4)) : -1;
        if (chosen === at) settingsDraft[target] = original(target);
        else if (chosen > at) settingsDraft[target] = "slot" + (chosen - 1);
      }
      render();
      return true;
    }
    if (a === "settings.saved") {
      const saved = siteNow();
      for (const k of [id, ...KezetuhSite.fields.filter((f) => f.partner === id).map((f) => f.key)]) settingsDraft[k] = structuredClone(saved[k]);
      render();
      toast("Back to the last saved version. Undo brings your change back.");
      return true;
    }
    if (a === "settings.reset") {
      settingsDraft[id] = original(id);
      for (const f of KezetuhSite.fields.filter((f) => f.partner === id)) settingsDraft[f.key] = original(f.key);
      settingsOpen.delete(id);
      render();
      return true;
    }
    if (a === "settings.mark") {
      const [key, kind] = id.split(":"),
        box = document.querySelector('[data-setting="' + key + '"]'),
        mark = settingsMarks[kind],
        from = box.selectionStart,
        to = box.selectionEnd,
        text = box.value;
      if (from === to) {
        toast("Select the words first, then tap B, I or U.");
        box.focus();
        return true;
      }
      const inside = text.slice(from, to),
        wrapped =
          text.slice(from - mark.length, from) === mark &&
          text.slice(to, to + mark.length) === mark &&
          (kind !== "i" || text.slice(from - 2, from) !== "**" || text.slice(from - 3, from) === "***");
      const next = wrapped
          ? text.slice(0, from - mark.length) + inside + text.slice(to + mark.length)
          : text.slice(0, from) + mark + inside + mark + text.slice(to),
        shift = wrapped ? -mark.length : mark.length;
      settingsDraft[key] = next;
      render();
      const again = document.querySelector('[data-setting="' + key + '"]');
      again.focus();
      try {
        again.setSelectionRange(from + shift, to + shift);
      } catch {}
      return true;
    }
    if (a === "settings.resetAll") {
      openForm(
        "Reset everything",
        `<p>This puts every setting on every Settings page back to the original: wording, photos, contact details, ordering rules, colours, your own colours and fonts.</p><p class="hint">Orders, products, prices, recipes and stock are not touched.</p>`,
        async () => {
          await mutate("site.save", { values: {} });
          settingsDraft = null;
          settingsGroupHistory.clear();
          render();
        },
        "Reset everything",
      );
      return true;
    }
    if (a === "settings.save") {
      if (settingsBusy) throw Error("Please wait for the photo upload to finish.");
      try {
        if (Object.keys(offerChanged()).length) {
          await mutate("offers.save", { values: settingsDraft, discounts: offerChanged() });
          offerDraft = {};
        } else await mutate("site.save", { values: settingsDraft });
        for (const [id, patch] of Object.entries(storeProducts)) {
          const p = pby(id);
          if (p) await mutate("product.save", { ...structuredClone(p), ...patch });
          delete storeProducts[id];
        }
        settingsDraft = structuredClone(siteNow());
        draftHistory.list = [];
        draftHistory.at = -1;
        settingsGroupHistory.clear();
        draftRemember();
        notice("");
        toast("Settings saved.");
        render();
      } catch (err) {
        notice(err.message);
      }
      return true;
    }
    return false;
  }
  /* Studio PIN: when the server says the Studio is locked, a keypad covers the page; the request is retried once the PIN is right. */
  let pinWait = null,
    pinInfo = null;
  const pinPost = async (body) => {
    const r = await fetch("/api/admin/pin", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    let d = {};
    try {
      d = await r.json();
    } catch {}
    if (!r.ok) throw Error(d.error || "Could not check the PIN.");
    return d;
  };
  function pinGate() {
    if (pinWait) return pinWait;
    pinWait = new Promise((done) => {
      const box = document.createElement("dialog");
      box.id = "pin-lock";
      box.innerHTML =
        '<div class="pin-card"><span class="pin-brand">Kezetuh</span><h2 id="pin-title">Enter Your PIN</h2><div class="pin-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="pin-note" role="status" aria-live="polite"></p><div class="pin-pad">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "del"]
          .map((k) =>
            k === ""
              ? "<span></span>"
              : '<button type="button" data-key="' + k + '"' + (k === "del" ? ' aria-label="Delete">&#9003;' : ">" + k) + "</button>",
          )
          .join("") +
        '</div><button type="button" class="text-button" id="pin-forgot">Forgot PIN?</button><a class="secondary" id="pin-out" href="/cdn-cgi/access/logout" hidden>Sign Out</a></div>';
      document.body.append(box);
      box.addEventListener("cancel", (e) => e.preventDefault());
      let typed = "",
        mode = "unlock",
        first = "",
        busy = false;
      const note = box.querySelector(".pin-note"),
        title = box.querySelector("#pin-title"),
        dots = [...box.querySelectorAll(".pin-dots i")],
        paint = () => dots.forEach((d, i) => d.classList.toggle("on", i < typed.length));
      const finish = () => {
        box.close();
        box.remove();
        pinWait = null;
        pinInfo = null;
        done();
      };
      const full = async () => {
        busy = true;
        try {
          if (mode === "unlock") {
            await pinPost({ action: "unlock", pin: typed });
            finish();
            return;
          }
          if (mode === "new") {
            first = typed;
            typed = "";
            mode = "again";
            title.textContent = "Type It Again";
            note.textContent = "";
            paint();
            return;
          }
          if (typed !== first) {
            typed = "";
            first = "";
            mode = "new";
            title.textContent = "Choose A New PIN";
            note.textContent = "Those two did not match. Start again.";
            paint();
            return;
          }
          await pinPost({ action: "set", pin: typed, reset: true });
          finish();
        } catch (err) {
          typed = "";
          paint();
          note.textContent = err.message;
          box.querySelector(".pin-card").classList.remove("shake");
          void box.offsetWidth;
          box.querySelector(".pin-card").classList.add("shake");
        } finally {
          busy = false;
        }
      };
      const press = (key) => {
        if (busy) return;
        if (key === "del") typed = typed.slice(0, -1);
        else if (typed.length < 4) typed += key;
        if (typed.length) note.textContent = note.textContent && mode !== "unlock" ? note.textContent : "";
        paint();
        if (typed.length === 4) full();
      };
      box.querySelector(".pin-pad").addEventListener("click", (e) => {
        const b = e.target.closest("[data-key]");
        if (b) press(b.dataset.key);
      });
      box.addEventListener("keydown", (e) => {
        if (/^\d$$/.test(e.key)) {
          e.preventDefault();
          press(e.key);
        } else if (e.key === "Backspace") {
          e.preventDefault();
          press("del");
        }
      });
      box.querySelector("#pin-forgot").onclick = async () => {
        let info = {};
        try {
          info = await (await fetch("/api/admin/pin", { credentials: "same-origin" })).json();
        } catch {}
        typed = "";
        paint();
        if (info.canReset) {
          mode = "new";
          title.textContent = "Choose A New PIN";
          note.textContent = "You have just signed in, so you can set a new PIN now.";
          box.querySelector("#pin-forgot").hidden = true;
        } else {
          note.textContent = "Sign out, then sign in again with your email code. For ten minutes after that you can set a new PIN here.";
          box.querySelector("#pin-out").hidden = false;
        }
      };
      box.showModal();
    });
    return pinWait;
  }
  function pinPanel() {
    if (!pinInfo) {
      pinInfo = { loading: true };
      api("/api/admin/pin")
        .then((d) => {
          pinInfo = d;
          if (location.hash === "#settings") render();
        })
        .catch(() => {
          pinInfo = { failed: true };
        });
    }
    const body = pinInfo.loading
      ? '<p class="field-note">Checking…</p>'
      : pinInfo.failed
        ? '<p class="field-note">Could not check the PIN just now. Refresh to try again.</p>'
        : '<p class="pin-state"><span class="pill ' +
          (pinInfo.set ? "positive" : "") +
          '">' +
          (pinInfo.set ? "PIN is on" : "No PIN yet") +
          '</span></p><div class="actions pin-actions">' +
          (pinInfo.set
            ? button("Change PIN", "settings.pinChange", "", "secondary") +
              button("Lock now", "settings.pinLock", "", "secondary") +
              button("Remove PIN", "settings.pinRemove", "", "secondary danger")
            : button("Set a PIN", "settings.pinSet", "", "primary")) +
          "</div>";
    return panel(
      "Studio PIN",
      '<p class="field-note">A 4-digit PIN asked when the Studio is opened, on top of the Cloudflare email code. Once entered, this device stays open for 12 hours or until the browser is closed.</p>' +
        body,
    );
  }
  const pinBox = (name, label) =>
    "<div" +
    (name === "current" ? ' class="full"' : "") +
    '><label for="pin-' +
    name +
    '">' +
    label +
    '</label><input id="pin-' +
    name +
    '" name="' +
    name +
    '" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="off" required></div>';
  function pinForm(kind) {
    const need = kind !== "set",
      fresh = kind !== "remove";
    openForm(
      kind === "remove" ? "Remove the PIN" : kind === "change" ? "Change the PIN" : "Set a PIN",
      '<div class="form-grid">' +
        (need ? pinBox("current", "Current PIN") : "") +
        (fresh ? pinBox("pin", "New PIN") + pinBox("again", "New PIN Again") : "") +
        "</div>" +
        (kind === "remove"
          ? '<p class="hint">The Studio will open without a PIN after this.</p>'
          : '<p class="hint">Use 4 digits you will remember. If you forget it, sign out and sign in again with your email code to set a new one.</p>'),
      async (f) => {
        const v = (k) => String(f.get(k) || "").trim();
        if (fresh) {
          if (!/^\d{4}$$/.test(v("pin"))) throw Error("Choose a PIN of exactly 4 digits.");
          if (v("pin") !== v("again")) throw Error("The two new PINs do not match.");
        }
        await pinPost(kind === "remove" ? { action: "remove", current: v("current") } : { action: "set", pin: v("pin"), current: v("current") });
        pinInfo = null;
        toast(kind === "remove" ? "PIN removed." : "PIN saved.");
        render();
      },
      kind === "remove" ? "Remove PIN" : "Save PIN",
    );
  }
  /* The Studio's own colours and fonts follow the settings. While the Settings page is open, unsaved choices are previewed. */
  function studioLook() {
    const look = KezetuhSite.studioLook(location.hash === "#settings" && settingsDraft ? settingsDraft : siteNow()),
      style = document.documentElement.style;
    for (const name of look.names) {
      if (look.vars[name]) style.setProperty(name, look.vars[name]);
      else style.removeProperty(name);
    }
    let link = document.getElementById("kz-studio-fonts");
    if (look.fontsUrl && !link) {
      link = document.createElement("link");
      link.id = "kz-studio-fonts";
      link.rel = "stylesheet";
      document.head.append(link);
    }
    if (link && link.getAttribute("href") !== look.fontsUrl) {
      if (look.fontsUrl) link.setAttribute("href", look.fontsUrl);
      else link.remove();
    }
    let sheet = document.getElementById("kz-studio-style");
    if (look.css && !sheet) {
      sheet = document.createElement("style");
      sheet.id = "kz-studio-style";
      document.head.append(sheet);
    }
    if (sheet && sheet.textContent !== look.css) sheet.textContent = look.css;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", look.vars["--wine"] || "#6c1e1f");
  }
  /* Studio wording: the owner can retype any button, title, label, menu item or note. The originals stay in the code;
   a saved list of "original -> shown as" is applied to the page after every redraw. Record data (table cells) is never touched. */
  const wordSel = "button,a,label,h1,h2,h3,h4,th,summary,legend,p,small,strong,.field-note,.hint,.eyebrow,.pill,.muted,.label",
    wordSkip = "td,script,style,textarea,select,.kz-cal,.kz-date,#word-dialog,#words-bar,#pin-lock,#toast,.word-list,.brand,.mobile-brandbar";
  const wordOrig = new WeakMap();
  let wordsEdit = false,
    wordsUse = false,
    wordsPass = false,
    wordsTimer = 0,
    wordsUsed = false;
  function wordsMap() {
    try {
      return siteNow().studioWords || {};
    } catch {
      return {};
    }
  }
  const wordsHistory = { list: [], at: -1 };
  function wordsRemember() {
    const snap = JSON.stringify(wordsMap()),
      h = wordsHistory;
    if (h.list[h.at] === snap) return;
    h.list = h.list.slice(0, h.at + 1);
    h.list.push(snap);
    if (h.list.length > 100) h.list.shift();
    h.at = h.list.length - 1;
  }
  async function wordsGo(by) {
    const h = wordsHistory,
      to = h.at + by;
    if (to < 0 || to >= h.list.length) return;
    h.at = to;
    const next = JSON.parse(h.list[to]);
    try {
      await mutate("site.save", { values: { ...siteNow(), studioWords: next } });
      if (settingsDraft) settingsDraft.studioWords = structuredClone(next);
      render();
      wordsApply();
      wordsBar();
      toast(by < 0 ? "Wording change undone." : "Wording change redone.");
    } catch (err) {
      notice(err.message);
    }
  }
  const wordKinds = {
    menu: "Menu",
    title: "Page Title",
    heading: "Heading",
    button: "Button",
    label: "Label",
    column: "Column",
    option: "Dropdown Choice",
    hint: "Box Hint",
    text: "Text",
  };
  function wordKind(el) {
    if (el.closest(".sidebar nav,#nav-dialog nav")) return "menu";
    if (el.closest(".kz-option,.kz-trigger")) return "option";
    const hit = el.closest("h1,h2,h3,h4,button,a,summary,label,legend,th");
    if (!hit) return "text";
    const tag = hit.tagName;
    return tag === "H1"
      ? "title"
      : /^H\d$/.test(tag)
        ? "heading"
        : tag === "TH"
          ? "column"
          : tag === "LABEL" || tag === "LEGEND"
            ? "label"
            : "button";
  }
  /* What each text was last changed to, so an undone change is recognised and the original put back. */
  const wordShown = new WeakMap();
  function wordsApply() {
    wordsBarPlace();
    const map = wordsMap();
    if (!wordsUsed && !Object.keys(map).length) return;
    wordsUsed = true;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode())) {
      const shown = node.nodeValue,
        text = shown.trim();
      if (!text) continue;
      const parent = node.parentElement;
      if (!parent || !parent.closest(wordSel) || parent.closest(wordSkip)) continue;
      let orig = wordOrig.get(node);
      const kind = wordKind(parent);
      if (orig !== undefined && text !== orig && text !== map[kind + "|" + orig] && text !== wordShown.get(node)) {
        wordOrig.delete(node);
        orig = undefined;
      }
      const base = orig ?? text,
        key = kind + "|" + base,
        want = Object.hasOwn(map, key) ? map[key] : undefined;
      if (want !== undefined) {
        wordOrig.set(node, base);
        wordShown.set(node, want);
        if (text !== want) node.nodeValue = shown.replace(text, want);
      } else if (orig !== undefined) {
        wordOrig.delete(node);
        wordShown.delete(node);
        if (text !== orig) node.nodeValue = shown.replace(text, orig);
      }
    }
    for (const box of document.querySelectorAll("input[placeholder],textarea[placeholder]")) {
      if (box.closest("#word-dialog")) continue;
      const shown = box.placeholder;
      let orig = box.dataset.wordOrig;
      if (orig !== undefined && shown !== orig && shown !== map["hint|" + orig]) {
        delete box.dataset.wordOrig;
        orig = undefined;
      }
      const base = orig ?? shown,
        want = map["hint|" + base];
      if (!base) continue;
      if (want !== undefined) {
        box.dataset.wordOrig = base;
        if (shown !== want) box.placeholder = want;
      } else if (orig !== undefined) {
        delete box.dataset.wordOrig;
        if (shown !== orig) box.placeholder = orig;
      }
    }
    wordsBarPlace();
  }
  new MutationObserver(() => {
    if (!wordsTimer)
      wordsTimer = setTimeout(() => {
        wordsTimer = 0;
        try {
          wordsApply();
        } catch {}
      }, 0);
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["open", "placeholder"] });
  /* The bar stays reachable over an open form: it moves into the topmost open dialog. */
  function wordsBarPlace() {
    const bar = document.getElementById("words-bar");
    if (!bar) return;
    const home = [...document.querySelectorAll("dialog[open]:not(#word-dialog)")].filter((d) => d.matches(":modal")).at(-1) || document.body;
    if (bar.parentElement !== home || bar.nextElementSibling) home.append(bar);
    if (home !== document.body) home.style.setProperty("--words-bar", bar.offsetHeight + "px");
  }
  function wordsBar() {
    const bar = document.getElementById("words-bar");
    if (!bar) return;
    const h = wordsHistory;
    bar.innerHTML =
      "<span>" +
      (wordsUse ? "Buttons work normally now." : "Tap any wording to change it.") +
      '</span><div><button type="button" class="secondary" id="words-undo" aria-label="Undo" title="Undo"' +
      (h.at <= 0 ? " disabled" : "") +
      ">" +
      richIcon("M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3") +
      '</button><button type="button" class="secondary" id="words-redo" aria-label="Redo" title="Redo"' +
      (h.at >= h.list.length - 1 ? " disabled" : "") +
      ">" +
      richIcon("M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3") +
      '</button><button type="button" class="secondary" id="words-mode">' +
      (wordsUse ? "Edit Wording" : "Move Around") +
      '</button><button type="button" class="secondary" id="words-done">Done</button></div>';
    bar.querySelector("#words-mode").onclick = () => {
      wordsUse = !wordsUse;
      document.body.classList.toggle("words-edit", !wordsUse);
      wordsBar();
    };
    bar.querySelector("#words-done").onclick = wordsStop;
    bar.querySelector("#words-undo").onclick = () => wordsGo(-1);
    bar.querySelector("#words-redo").onclick = () => wordsGo(1);
  }
  function wordsStart() {
    if (wordsEdit) return;
    wordsHistory.list = [];
    wordsHistory.at = -1;
    wordsRemember();
    wordsEdit = true;
    wordsUse = false;
    document.body.classList.add("words-edit");
    const bar = document.createElement("div");
    bar.id = "words-bar";
    document.body.append(bar);
    wordsBar();
    wordsBarPlace();
  }
  function wordsStop() {
    wordsEdit = false;
    document.body.classList.remove("words-edit");
    document.getElementById("words-bar")?.remove();
  }
  function wordsAsk(el, node) {
    const hint = !node,
      orig = hint ? (el.dataset.wordOrig ?? el.placeholder) : (wordOrig.get(node) ?? node.nodeValue.trim()),
      key = (hint ? "hint" : wordKind(node.parentElement)) + "|" + orig,
      map = wordsMap(),
      pressable = hint ? null : el.closest("button,a,summary");
    let box = document.getElementById("word-dialog");
    if (!box) {
      box = document.createElement("dialog");
      box.id = "word-dialog";
      box.innerHTML =
        '<span class="eyebrow">Studio Wording</span><h2>Change This Text</h2><p class="field-note">Original: <b id="word-orig"></b></p><label for="word-new">Show As</label><input id="word-new" maxlength="120" autocomplete="off"><div class="actions"><button type="button" class="secondary" id="word-cancel">Cancel</button><button type="button" class="secondary" id="word-reset">Use Original</button><button type="button" class="secondary" id="word-go">Press It Instead</button><button type="button" class="primary" id="word-save">Save</button></div>';
      document.body.append(box);
    }
    const input = box.querySelector("#word-new"),
      keep = async (value) => {
        const next = { ...wordsMap() };
        value = value.replace(/\s+/g, " ").trim();
        if (value && value !== orig) next[key] = value;
        else delete next[key];
        box.close();
        try {
          wordsRemember();
          await mutate("site.save", { values: { ...siteNow(), studioWords: next } });
          if (settingsDraft) settingsDraft.studioWords = structuredClone(next);
          wordsRemember();
          wordsBar();
          render();
          toast(value && value !== orig ? "Wording changed." : "Back to the original wording.");
        } catch (err) {
          notice(err.message);
        }
      };
    box.querySelector("#word-orig").textContent = orig;
    input.value = map[key] ?? orig;
    box.querySelector("#word-go").hidden = !pressable;
    box.querySelector("#word-reset").hidden = !Object.hasOwn(map, key);
    box.querySelector("#word-cancel").onclick = () => box.close();
    box.querySelector("#word-save").onclick = () => keep(input.value);
    box.querySelector("#word-reset").onclick = () => keep("");
    box.querySelector("#word-go").onclick = () => {
      box.close();
      wordsPass = true;
      try {
        pressable.click();
      } finally {
        wordsPass = false;
      }
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        keep(input.value);
      }
    };
    box.showModal();
    input.focus();
    input.select();
  }
  document.addEventListener(
    "click",
    (e) => {
      if (!wordsEdit || wordsUse || wordsPass || e.target.closest("#word-dialog,#words-bar")) return;
      const box = e.target.closest("input[placeholder],textarea[placeholder]");
      if (box && box.placeholder && !box.value) {
        e.preventDefault();
        e.stopPropagation();
        box.blur();
        wordsAsk(box, null);
        return;
      }
      /* a dropdown opens as usual so its choices can be tapped */
      if (e.target.closest(".kz-trigger")) return;
      const el = e.target.closest(wordSel + ",.kz-option");
      if (!el) return;
      if (el.closest(wordSkip)) {
        if (el.closest("td")) {
          e.preventDefault();
          e.stopPropagation();
          toast("That comes from your records. Change it where the record is edited.");
        }
        return;
      }
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node,
        found = null;
      while ((node = walk.nextNode())) {
        if (node.nodeValue.trim() && !node.parentElement.closest(wordSkip)) {
          found = node;
          break;
        }
      }
      if (!found) return;
      e.preventDefault();
      e.stopPropagation();
      wordsAsk(el, found);
    },
    true,
  );

  addEventListener("hashchange", () => {
    try {
      studioLook();
    } catch {}
  });
  return {
    render,
    /* The records version last drawn, so a refresh redraws only when something changed. */
    drawn: () => render.revision,
    /* The Studio wording (owner's own words for buttons and labels) is applied by the observer above, on every page. */
    wordsApply,
    /* Leaving these pages: the page's own buttons go; the next React page draws its own. */
    leave() { const pa = $('page-actions'); if (pa) pa.innerHTML = ''; }
  };
}
