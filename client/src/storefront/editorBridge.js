/* The Studio's preview tools, loaded only when the storefront runs inside a Studio frame:
   Edit The Storefront (?siteEdit=1: tap a text to edit it, hold and drag to move it) and the offer banner
   editor (?offerPreview=1: Free Design dragging, sizing, turning, typing). Moved over from the live
   storefront line for line; it talks to the Studio with the same messages, so the Studio is unchanged. */
export function startEditor(api) {
  const $ = (id) => document.getElementById(id), site = api.site;
  const offerMode = new URLSearchParams(location.search).has("offerPreview");
  if ((offerMode || new URLSearchParams(location.search).has("siteEdit")) && window.parent !== window) {
    if (offerMode) {
      document.documentElement.classList.add("offer-preview");
      window.KezetuhOfferForce = true;
    }
    const saved = api.products.map((p) => [p, p.discount]);
    addEventListener("message", (e) => {
      if (e.origin !== location.origin || e.data?.type !== "kz-offer-preview" || free.drag || free.typing) return;
      const next = KezetuhSite.merge(e.data.site);
      for (const k of Object.keys(site)) delete site[k];
      Object.assign(site, next);
      KezetuhSite.useLists(site);
      api.notifySite();
      for (const [p, d] of saved) p.discount = Object.hasOwn(e.data.discounts || {}, p.id) ? e.data.discounts[p.id] : d;
      KezetuhSite.paint(site);
      free.layoutEdit = !!e.data.layoutEdit;
      free.on = !!e.data.freeEdit && !!site.offerFree?.on;
      if (e.data.freeSel !== undefined) free.sel = e.data.freeSel;
      document.documentElement.classList.toggle("free-editing", free.on && free.layoutEdit);
      document.documentElement.classList.toggle("layout-editing", free.layoutEdit);
      requestAnimationFrame(() => {
        freeFrame();
        freeButtonRoom();
        if (offerMode) document.documentElement.classList.add("offer-preview-ready");
      });
    });
    /* Words set to the left or right of a button that is only as wide as they are would not move, so the button is given room (and keeps its other edge). */
    function freeButtonRoom() {
      if (!free.on || !free.layoutEdit || free.sel !== "button") return;
      const el = fcard()?.querySelector('[data-free="button"]'),
        words = el?.querySelector(".btn-words"),
        it = freeItem("button");
      if (!words || !it || !it.a || it.a === "center") return;
      const cs = getComputedStyle(el),
        room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (cs.writingMode !== "horizontal-tb" || getComputedStyle(words).writingMode !== "horizontal-tb" || words.getBoundingClientRect().width < room - 6)
        return;
      const add = Math.min(96 - it.w, it.w * 0.45);
      if (add < 1) return;
      it.w += add;
      if (it.a === "right") it.x = Math.max(0, it.x - add);
      freeApply("button", freeRound(it));
      requestAnimationFrame(freeFrame);
      parent.postMessage({ type: "kz-free-change", dev: freeDev(), key: "button", item: it }, location.origin);
    }
    addEventListener("message", (e) => {
      if (e.origin === location.origin && e.data?.type === "kz-free-measure")
        parent.postMessage({ type: "kz-free-measured", dev: freeDev(), layout: freeMeasure() }, location.origin);
    });
    /* Studio preview, Free Design: drag a part to move it; the frame's right edge sets its width, the corner its size, the round knob
    turns it (the panel also has a bottom edge for its height). Each finished change goes back to the Studio. */
    const free = { on: false, sel: "", drag: null, frame: null },
      freeDev = () => (innerWidth <= 760 ? "phone" : "desk"),
      fp = () => (freeDev() === "desk" ? "d" : "p"),
      fcard = () => $("offer-banner").querySelector(".offer-card");
    const freeItem = (key) => {
      const lay = site.offerFree?.[freeDev()];
      if (!lay) return null;
      lay.items ||= {};
      return (lay.items[key] ||= KezetuhSite.freeDefault(key, fp()));
    };
    const freeRound = (it) => {
      for (const k of ["x", "y", "w", "h", "fs"]) if (it[k] !== undefined) it[k] = Math.round(it[k] * 100) / 100;
      return it;
    };
    function freeApply(key, it) {
      const el = fcard()?.querySelector('[data-free="' + key + '"]'),
        p = fp();
      if (!el) return;
      for (const k of ["x", "y", "w", "h", "r", "z", "fs"]) if (it[k] !== undefined) el.style.setProperty("--" + p + k, it[k]);
      freeFrame();
    }
    function freeFrame() {
      const c = fcard(),
        el = free.on && free.layoutEdit && free.sel && c?.querySelector('[data-free="' + free.sel + '"]');
      if (!el) {
        free.frame?.remove();
        free.frame = null;
        return;
      }
      if (!free.frame || free.frame.dataset.key !== free.sel) {
        free.frame?.remove();
        free.frame = document.createElement("div");
        free.frame.className = "free-frame";
        free.frame.dataset.key = free.sel;
        free.frame.innerHTML = '<i data-h="e"></i><i data-h="se"></i><i data-h="rot"></i>' + (free.sel === "panel" ? '<i data-h="s"></i>' : "");
        c.append(free.frame);
      }
      const cr = c.getBoundingClientRect(),
        er = el.getBoundingClientRect(),
        cx = er.left + er.width / 2 - cr.left - c.clientLeft,
        cy =
          er.top +
          er.height / 2 -
          cr.top -
          c.clientTop; /* placed from the part's real centre (turning keeps the centre), so a shifted part is framed exactly */
      free.frame.style.cssText =
        "left:" +
        (cx - el.offsetWidth / 2) +
        "px;top:" +
        (cy - el.offsetHeight / 2) +
        "px;width:" +
        el.offsetWidth +
        "px;height:" +
        el.offsetHeight +
        "px;rotate:" +
        getComputedStyle(el).rotate;
    }
    function freeGuides(list) {
      const c = fcard();
      c?.querySelectorAll(".free-guide").forEach((g) => g.remove());
      for (const g of list) {
        const d = document.createElement("div");
        d.className = "free-guide";
        d.style.cssText = g === "v" ? "left:50%;top:0;bottom:0;width:1px" : "top:50%;left:0;right:0;height:1px";
        c.append(d);
      }
    }
    addEventListener("transitionend", (e) => {
      if (free.frame && e.target.closest?.("[data-free]")) freeFrame();
    }); /* the frame settles on a part once it has glided into place */
    function freeSelect(key) {
      free.sel = key;
      freeFrame();
      parent.postMessage({ type: "kz-free-select", key, dev: freeDev() }, location.origin);
    }
    /* Any part can be held and moved at any time. A press that moves more than a few pixels is a drag (the first one turns the
    arrangement into a hand-placed layout, measured as it looks); a press that does not move is a tap, which opens the part's controls. */
    $("offer-banner").addEventListener(
      "pointerdown",
      (e) => {
        if (e.target.closest?.("[data-kz-typing]")) return;
        const h = e.target.closest(".free-frame i")?.dataset.h,
          el = e.target.closest("[data-free]"),
          key = h ? free.sel : el?.dataset.free || (e.target.closest(".offer-chips") ? "chips" : "");
        e.preventDefault();
        e.stopPropagation();
        free.press = { key, h, x0: e.clientX, y0: e.clientY, tapOnly: !free.layoutEdit };
      },
      true,
    );
    function freeStart(key) {
      if (free.on && site.offerFree?.[freeDev()]) return;
      const layout = freeMeasure();
      site.offerFree = { ...(site.offerFree || {}), on: true, [freeDev()]: layout };
      KezetuhSite.paintOffer(site, document);
      free.on = true;
      document.documentElement.classList.add("free-editing");
      parent.postMessage({ type: "kz-free-start", dev: freeDev(), layout, key }, location.origin);
    }
    function freeBegin() {
      const p = free.press;
      if (!p?.key || p.key === "picture") return false;
      freeStart(p.key);
      if (p.key !== free.sel) freeSelect(p.key);
      document.documentElement.classList.add("free-dragging");
      const c = fcard().getBoundingClientRect(),
        it = freeItem(p.key);
      free.drag = {
        key: p.key,
        h: p.h || "move",
        x0: p.x0,
        y0: p.y0,
        start: { ...it },
        cw: c.width,
        ch: c.height,
        el: fcard().querySelector('[data-free="' + p.key + '"]'),
      };
      return true;
    }
    addEventListener("pointermove", (e) => {
      if (free.press?.tapOnly) return;
      if (free.press && !free.drag) {
        if (Math.hypot(e.clientX - free.press.x0, e.clientY - free.press.y0) < 5) return;
        if (!freeBegin()) {
          free.press = null;
          return;
        }
      }
      const d = free.drag;
      if (!d) return;
      const it = freeItem(d.key),
        s = d.start,
        dx = ((e.clientX - d.x0) / d.cw) * 100,
        dy = ((e.clientY - d.y0) / d.ch) * 100,
        lines = [];
      if (d.h === "move") {
        it.x = s.x + dx;
        it.y = s.y + dy;
        const w = (d.el.offsetWidth / d.cw) * 100,
          h = (d.el.offsetHeight / d.ch) * 100;
        if (Math.abs(it.x + w / 2 - 50) < 1.2) {
          it.x = 50 - w / 2;
          lines.push("v");
        }
        if (Math.abs(it.y + h / 2 - 50) < 2) {
          it.y = 50 - h / 2;
          lines.push("h");
        }
      } else if (d.h === "e") it.w = Math.max(2, s.w + dx);
      else if (d.h === "s") it.h = Math.max(2, (s.h || 40) + dy);
      else if (d.h === "se") {
        if (d.key === "panel") {
          it.w = Math.max(2, s.w + dx);
          it.h = Math.max(2, (s.h || 40) + dy);
        } else {
          const k = Math.max(0.1, (s.w + dx) / s.w);
          it.w = s.w * k;
          if (s.fs) it.fs = Math.max(0.3, s.fs * k);
        }
      } else if (d.h === "rot") {
        const r = d.el.getBoundingClientRect();
        let a = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI + 90;
        if (a > 180) a -= 360;
        for (const t of [0, 90, -90, 180, -180]) if (Math.abs(a - t) < 4) a = t;
        it.r = Math.round(a);
      }
      freeApply(d.key, freeRound(it));
      freeGuides(lines);
    });
    const typeKeys = { eyebrow: "offerEyebrow", title: "offerTitle", message: "offerMessage", button: "offerButton" };
    function offerType(key, e) {
      const el = fcard()?.querySelector('[data-free="' + key + '"]');
      if (!el) return;
      const t = el.querySelector(":scope > .btn-words") || el;
      free.typing = { el: t, field: typeKeys[key] };
      t.setAttribute("data-kz-typing", "");
      t.contentEditable = "true";
      t.spellcheck = false;
      t.focus();
      const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (r && t.contains(r.startContainer)) {
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }
    }
    document.addEventListener(
      "input",
      (e) => {
        const t = free.typing;
        if (t && t.el.contains(e.target)) parent.postMessage({ type: "kz-offer-type", field: t.field }, location.origin);
      },
      true,
    );
    document.addEventListener(
      "keydown",
      (e) => {
        const t = free.typing;
        if (t && (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey))) {
          e.preventDefault();
          t.el.blur();
        }
      },
      true,
    );
    document.addEventListener(
      "focusout",
      (e) => {
        const t = free.typing;
        if (!t || e.target !== t.el) return;
        free.typing = null;
        t.el.removeAttribute("data-kz-typing");
        t.el.removeAttribute("contenteditable");
        parent.postMessage({ type: "kz-offer-typed", field: t.field }, location.origin);
      },
      true,
    );
    addEventListener("pointerup", (e) => {
      const d = free.drag,
        p = free.press;
      free.press = null;
      document.documentElement.classList.remove("free-dragging");
      if (d) {
        free.drag = null;
        freeGuides([]);
        parent.postMessage({ type: "kz-free-change", dev: freeDev(), key: d.key, item: freeItem(d.key) }, location.origin);
        return;
      }
      if (!p) return;
      if (free.layoutEdit && p.key && p.key !== "picture") {
        freeStart(p.key);
        freeSelect(p.key);
      }
      parent.postMessage({ type: "kz-offer-pick", key: p.key || "picture" }, location.origin);
      if (!free.layoutEdit && offerMode && typeKeys[p.key]) offerType(p.key, e);
    });
    addEventListener("resize", () => requestAnimationFrame(freeFrame));
    /* Free Design starts from the arrangement as it looks: every part's place and size measured from the banner as it is drawn. */
    function freeMeasure() {
      const keep = site.offerFree;
      site.offerFree = { on: false };
      KezetuhSite.paintOffer(site, document);
      const box = $("offer-banner"),
        c = fcard(),
        cr = c.getBoundingClientRect(),
        items = {},
        al = box.classList.contains("align-centre") ? "center" : box.classList.contains("align-right") ? "right" : "left";
      const add = (key, el, extra = {}) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        items[key] = { x: ((r.left - cr.left) / cr.width) * 100, y: ((r.top - cr.top) / cr.height) * 100, w: (r.width / cr.width) * 100, r: 0, z: 1, ...extra };
        freeRound(items[key]);
      };
      if (box.classList.contains("behind") && box.classList.contains("panel-on")) {
        const b = box.querySelector(".offer-body");
        add("panel", b, { z: 1, h: (b.getBoundingClientRect().height / cr.height) * 100 });
      }
      [...box.querySelectorAll(".offer-pic")].forEach((el, i) => add("pic" + i, el, { z: 3 + i }));
      for (const [key, sel] of [
        ["eyebrow", ".offer-eyebrow"],
        ["title", ".offer-title"],
        ["message", ".offer-message"],
        ["chips", ".offer-chips"],
        ["button", ".offer-button"],
      ]) {
        const el = box.querySelector(sel);
        if (!el) continue;
        const cs = getComputedStyle(el),
          ta = cs.textAlign,
          sized = key === "chips" ? el.firstElementChild || el : el,
          fcs = getComputedStyle(sized),
          a = key === "button" ? "center" : key === "chips" ? al : ta === "center" ? "center" : ta === "right" || ta === "end" ? "right" : "left";
        add(key, el, { z: 10, fs: ((parseFloat(fcs.fontSize) * (parseFloat(cs.zoom) || 1)) / cr.width) * 100, a });
        if (items[key] && key !== "button") {
          const spare = Math.min(6, (24 / cr.width) * 100);
          items[key].w += spare;
          if (a === "center") items[key].x -= spare / 2;
          else if (a === "right") items[key].x -= spare;
          freeRound(items[key]);
        }
      }
      const layout = { ratio: Math.round((cr.width / cr.height) * 1000) / 1000, items };
      site.offerFree = keep;
      KezetuhSite.paintOffer(site, document);
      return layout;
    }

    if (offerMode) {
      let lastHeight = "";
      const tell = () => {
        const h = Math.ceil($("offer-banner").getBoundingClientRect().bottom + scrollY),
          key = innerWidth + ":" + h;
        if (lastHeight === key) return;
        lastHeight = key;
        parent.postMessage({ type: "kz-offer-height", w: innerWidth, h }, location.origin);
      };
      new ResizeObserver(tell).observe($("offer-banner"));
      addEventListener("load", tell);
      parent.postMessage({ type: "kz-offer-ready" }, location.origin);
    }
  }
  /* Studio: Edit The Storefront (/?siteEdit=1 in a frame). Edit: a tap on a text opens its controls in the Studio, a held drag moves
   it (no links or buttons fire). Move Around: the page works as usual. */
  if (new URLSearchParams(location.search).has("siteEdit") && window.parent !== window) {
    const se = { edit: true, press: null, drag: null, hover: null, picked: null };
    document.documentElement.classList.add("site-editing");
    const fieldsW = KezetuhSite.fields.filter((f) => f.kind === "font" && f.partner && !f.studio && f.where),
      dynamicIds = [
        "pack-note",
        "pack-caption",
        "detail-price",
        "detail-name",
        "detail-description",
        "category-title",
        "category-subtitle",
        "slab-n",
        "cart-total",
        "form-total",
        "custom-estimate",
        "floating-box",
      ];
    const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
    const whole = "button,a,label,legend,summary,h1,h2,h3,h4,p,li",
      textBox = (t) => {
        let el = t?.nodeType === 3 ? t.parentElement : t;
        while (el && el !== document.body && !hasText(el) && !(el.matches(whole) && el.textContent.trim()) && !fieldsW.some((f) => el.matches(f.where)))
          el = el.parentElement;
        return el && el !== document.body ? el : null;
      };
    const first = (f) => String(f).split(",")[0].replace(/["']/g, "").trim();
    function describe(el) {
      let best = null,
        box = null;
      for (const f of fieldsW) {
        const m = el.closest(f.where);
        if (m && (!box || box.contains(m))) {
          best = f;
          box = m;
        }
      }
      const part = el.closest("#offer-banner") ? el.closest("[data-free]")?.dataset.free || (el.closest(".offer-chips") ? "chips" : "picture") : "";
      if (best) return { info: { field: best.partner, label: best.label, ...(part ? { banner: true, part } : {}) }, box };
      const tw = document.createTreeWalker(el, 4);
      let node;
      while ((node = tw.nextNode()) && !node.nodeValue.trim());
      const text = node ? KezetuhSite.storeOrigOf(node) : "",
        kind = KezetuhSite.storeKind(node?.parentElement || el),
        dynamic = dynamicIds.includes(el.id) || !!el.closest("#products,.cart-item,#detail-name,#detail-description");
      return {
        info: {
          key: kind + "|" + text,
          text,
          id: el.id || "",
          font: first(getComputedStyle(el).fontFamily),
          dynamic: dynamic || !!part,
          ...(part ? { banner: true, part } : {}),
        },
        box: el,
      };
    }
    const mark = (attr, el) => {
      document.querySelectorAll("[" + attr + "]").forEach((x) => x.removeAttribute(attr));
      el?.setAttribute(attr, "");
    };
    document.addEventListener(
      "pointerover",
      (e) => {
        if (!se.edit || se.drag || bannerLayout(e)) return;
        const el = textBox(e.target);
        mark("data-kz-hover", el ? describe(el).box : null);
      },
      true,
    );
    const bannerLayout = (e) => document.documentElement.classList.contains("layout-editing") && e.target.closest?.("#offer-banner");
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!se.edit || e.target.closest?.("[data-kz-typing]") || bannerLayout(e)) return;
        const el = textBox(e.target);
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        const d = describe(el),
          tr = getComputedStyle(d.box).translate.split(" ").map(parseFloat);
        se.press = { ...d, x0: e.clientX, y0: e.clientY, tx: tr[0] || 0, ty: tr[1] || 0 };
      },
      true,
    );
    addEventListener("pointermove", (e) => {
      const p = se.press;
      if (!p || p.box.closest("#offer-banner")) return;
      const dx = e.clientX - p.x0,
        dy = e.clientY - p.y0;
      if (!se.drag && Math.hypot(dx, dy) < 5) return;
      if (!se.drag) document.documentElement.classList.add("free-dragging");
      se.drag = true;
      p.box.style.setProperty("translate", p.tx + dx + "px " + (p.ty + dy) + "px", "important");
    });
    addEventListener("pointerup", (e) => {
      const p = se.press;
      se.press = null;
      document.documentElement.classList.remove("free-dragging");
      if (!p) return;
      mark("data-kz-picked", p.box);
      if (se.drag) {
        se.drag = false;
        parent.postMessage({ type: "kz-store-move", info: p.info, dx: e.clientX - p.x0, dy: e.clientY - p.y0 }, location.origin);
      } else {
        parent.postMessage({ type: "kz-store-pick", info: p.info }, location.origin);
        seType(p, e);
      }
    });
    /* Typing on the page: a tapped text can be typed into where it stands. Its words go to the setting it belongs to (a wording, the
    banner, a product's name or description, or the pieces in a size), so the Studio's own fields follow. */
    const productText = (box) =>
      ({ "detail-name": "name", "detail-description": "description", "pack-note": "pieces", "pack-caption": "pieces" })[box.id] || "";
    function seType(p, e) {
      seStop();
      const t = p.box.querySelector(":scope > :is(.btn-words,.kz-lead)") || p.box,
        prod = productText(p.box);
      if (p.info.dynamic && !prod) return;
      se.typing = { el: t, info: p.info, prod };
      t.setAttribute("data-kz-typing", "");
      t.contentEditable = p.info.field ? "true" : "plaintext-only";
      t.spellcheck = false;
      t.focus();
      const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (r && t.contains(r.startContainer)) {
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }
    }
    function seStop() {
      const t = se.typing;
      if (!t) return;
      se.typing = null;
      t.el.removeAttribute("data-kz-typing");
      t.el.removeAttribute("contenteditable");
      if (!t.prod) {
        parent.postMessage({ type: "kz-store-typed", info: t.info }, location.origin);
        return;
      }
      const selected = api.selected(), size = api.size(), customAmount = api.customAmount();
      if (!selected) return;
      const text = t.el.textContent.replace(/\s+/g, " ").trim();
      let patch = null;
      if (t.prod === "name" && text && text !== selected.name) patch = { name: text.slice(0, 80) };
      else if (t.prod === "description" && text !== selected.description) patch = { description: text.slice(0, 1000) };
      else if (t.prod === "pieces") {
        const n = Number(text.match(/(\d+)\s*pieces?/i)?.[1]),
          g = window.KezetuhCustom?.amount(selected.sizes[size]);
        if (n > 0 && g?.unit === "g" && !customAmount) {
          const w = Math.round((g.amount / n) * 100) / 100;
          if (w !== Number(selected.pieceWeight)) patch = { pieceWeight: w };
        }
      }
      if (patch) {
        api.patchSelected(patch);
        parent.postMessage({ type: "kz-store-product", id: selected.id, patch }, location.origin);
      }
      api.notifySite();
    }
    document.addEventListener(
      "input",
      (e) => {
        const t = se.typing;
        if (!t || t.prod || !t.el.contains(e.target)) return;
        parent.postMessage({ type: "kz-store-type", info: t.info }, location.origin);
      },
      true,
    );
    document.addEventListener(
      "keydown",
      (e) => {
        const t = se.typing;
        if (!t) return;
        if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
          e.preventDefault();
          t.el.blur();
        }
      },
      true,
    );
    document.addEventListener(
      "focusout",
      (e) => {
        if (se.typing && e.target === se.typing.el) seStop();
      },
      true,
    );
    document.addEventListener(
      "click",
      (e) => {
        if (se.edit) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true,
    );
    addEventListener("message", (e) => {
      if (e.origin !== location.origin || e.data?.type !== "kz-store-preview" || se.press || se.typing) return;
      const next = KezetuhSite.merge(e.data.site);
      for (const k of Object.keys(site)) delete site[k];
      Object.assign(site, next);
      KezetuhSite.useLists(site);
      KezetuhSite.paint(site);
      KezetuhSite.paintOffer(site, document);
      api.notifySite();
      api.storeRun();
      se.edit = !!e.data.edit;
      document.documentElement.classList.toggle("site-editing", se.edit);
      if (!se.edit) {
        mark("data-kz-hover", null);
        mark("data-kz-picked", null);
      }
    });
    parent.postMessage({ type: "kz-store-ready" }, location.origin);
  }
}
