/* The live Studio's product editor (sizes and prices, choices, pictures, quantity layouts, the photo framer),
   moved over word for word from the current Studio so every control behaves exactly as it does there.
   It writes its form as HTML into the Studio's React form dialog (#editor) through a small adapter.
   Generated once from the live manage.html; edit it like any other module from here on. */
import { flushSync } from 'react-dom';

export function createProductEditor(ctx) {
  const S = () => ctx.current()?.state;
  const toast = t => ctx.say(t);
  const mutate = (type, d) => ctx.mutate(type, d);
  const $ = id => document.getElementById(id),
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    rate = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 6 }).replace(/(\.\d)$/, m => m + '0');
  const imageUrl = src => window.KezetuhImageUrl?.(src) || src;
  const customSpec = p => { try { return window.KezetuhCustom?.spec(p) || null; } catch { return null; } };
  const richIcon = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const fdObject = f => Object.fromEntries(f.entries());
  const ICONS = new Set(['menu', 'close', 'refresh', 'bell', 'bell-off', 'external', 'overview', 'orders', 'stalls', 'production', 'recipes', 'ingredients', 'products', 'reports', 'finance', 'history', 'reminders', 'offers', 'empty']);
  const studioIcon = name => `<svg class="ui-icon" aria-hidden="true" focusable="false"><use href="#ui-${ICONS.has(name) ? name : 'empty'}"></use></svg>`;
  let uploadBusy = false;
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
  function swapOut(el, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    keepImages(el, t.content);
    el.replaceWith(t.content);
  }
  function fitLines(scope) {
    const all = [...(scope?.querySelectorAll('.fit-line') || [])];
    all.forEach(e => {
      e.style.fontSize = '';
      let size = parseFloat(getComputedStyle(e).fontSize);
      while (e.scrollWidth > e.clientWidth + 0.5 && size > 10) { size -= 0.5; e.style.fontSize = size + 'px'; }
    });
    for (const row of new Set(all.map(e => e.closest('.seg')).filter(Boolean))) {
      const set = [...row.querySelectorAll('.fit-line')], min = Math.min(...set.map(e => parseFloat(getComputedStyle(e).fontSize)));
      set.forEach(e => (e.style.fontSize = min + 'px'));
    }
  }
  function field(name, label, value = '', type = 'text', extra = '', full = false) {
    label = String(label).replace(/\((g|ml|each)\)/g, '(<span class="unit">$1</span>)');
    return `<div class="${full ? 'full' : ''}"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`;
  }
  function selectField(name, label, options, full = false) {
    return `<div class="${full ? 'full' : ''}"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}">${options}</select></div>`;
  }
  const textField = (name, label, v = '') => `<div class="full"><label for="f-${name}">${label}</label><textarea id="f-${name}" name="${name}">${esc(v)}</textarea></div>`;
  /* The live openForm(title, html, save, label), on the React dialog: drawn at once, so the code below can wire it straight away. */
  function openForm(title, html, save, label = 'Save') {
    flushSync(() => ctx.openForm({ title, html, save, label }));
    const editor = $('editor');
    if (!editor.open) editor.showModal();
    editor.scrollTop = 0;
    $('form-fields').scrollTop = 0;
  }

  /* ---- From the live Studio, unchanged except where it read the page-wide records (now S()). ---- */
  const sizeRow = (size, price, i) =>
    `<div class="size-edit-row"><div><label for="size-${i}">Size ${i + 1}</label><input id="size-${i}" class="size-name" value="${esc(size)}" required></div><div><label for="price-${i}">Price ₹</label><input id="price-${i}" class="size-price" type="number" min="0" step=".01" value="${price}" required></div><p class="field-note size-rate"></p></div>`;
  /* Repaints the per-gram or per-piece rate under each price, and the custom-amount summary, as the owner types. */
  function paintRates() {
    const rows = [...document.querySelectorAll("#size-lines .size-edit-row")],
      draft = {
        group: $("f-group")?.value,
        custom: $("f-custom")?.checked,
        pieceWeight: Number($("f-pieceWeight")?.value),
        sizes: rows.map((r) => r.querySelector(".size-name").value),
        prices: rows.map((r) => Number(r.querySelector(".size-price").value)),
      };
    rows.forEach((row, i) => {
      const r = window.KezetuhCustom?.rate(draft.sizes[i], draft.prices[i]);
      row.querySelector(".size-rate").textContent = r ? rate(r.value) + " per " + (r.unit === "g" ? "g" : "piece") : "";
    });
    const note = $("custom-note");
    if (!note || !window.KezetuhCustom) return;
    const limits = customSpec(draft),
      L = window.KezetuhCustom.label;
    note.textContent = !draft.custom
      ? "Customers can choose only the sizes listed above."
      : limits
        ? "Customers can ask for " +
          L(limits.unit, limits.min) +
          " to " +
          L(limits.unit, limits.max) +
          (limits.step > 1 ? " in steps of " + L(limits.unit, limits.step) : "") +
          ". The price uses the rate of the nearest smaller size, shown under each price, and never goes above the next size up."
        : "Custom amounts need at least two sizes written as weights (250 g, 1 kg) or counts (1 piece, Pack of 6).";
    /* Piece weight: offered only for products sold by weight. */
    const grams = draft.sizes.map((text) => window.KezetuhCustom.amount(text)).filter((size) => size?.unit === "g"),
      box = $("piece-weight"),
      pick = $("piece-size"),
      chosen = pick.value;
    box.hidden = !grams.length;
    pick.innerHTML =
      grams.map((size) => `<option value="${size.amount}">${L("g", size.amount)}</option>`).join("") + '<option value="custom">Custom (g)</option>';
    if ([...pick.options].some((o) => o.value === chosen)) pick.value = chosen;
    $("piece-grams").hidden = pick.value !== "custom";
    const weight = draft.pieceWeight,
      round1 = (n) => Math.round(n * 10) / 10;
    $("piece-note").textContent = !(weight > 0)
      ? "Leave empty if this product is not sold by the piece."
      : grams.map((size) => L("g", size.amount) + " is about " + round1(size.amount / weight) + " pieces").join(" · ") +
        (limits?.pieces ? ". Customers can order " + limits.pieces.min + " to " + limits.pieces.max + " pieces." : ".");
    const per = Number($("f-boxGrams")?.value) || 0;
    if ($("box-note"))
      $("box-note").textContent = !grams.length
        ? ""
        : grams
            .map((size) => {
              const n = per ? Math.max(1, Math.ceil(size.amount / per - 1e-9)) : 1;
              return L("g", size.amount) + " in " + n + (n === 1 ? " box" : " boxes");
            })
            .join(" · ") + (per ? "." : ". Empty puts each size in one box.");
  }
  function productForm(p) {
    const group = p?.group || "brownies";
    openForm(
      p ? "Edit website product" : "Add website product",
      `<div class="form-grid">${field("name", "Product name", p?.name || "", "text", "required")}${selectField("group", "Category", Kezetuh.groups.map((g) => `<option value="${g.id}" ${group === g.id ? "selected" : ""}>${g.name}</option>`).join(""))}${textField("description", "Description", p?.description)}<div class="full"><h3 class="section-label">Sizes & prices</h3><p class="field-note" id="combo-price-note" hidden>A Mixed box is priced from its pieces: each piece costs its share of the product it comes from.</p><div id="size-lines">${(p?.sizes || ["250 g", "500 g", "1 kg"]).map((size, i) => sizeRow(size, p?.prices[i] || 0, i)).join("")}</div><p class="field-note">Brownie boxes show the pieces worked out from the piece weight below (62.5 g a piece unless you change it), shared across boxes by the grams in one box. For Assorted boxes, use the Quantity tab below to set exact counts and layouts for each size.</p></div><div><label class="check"><input type="checkbox" name="active" ${p?.active !== false ? "checked" : ""}> Published on website</label></div><div><label class="check"><input type="checkbox" name="eggless" ${p?.eggless ? "checked" : ""}> Eggless option available</label></div><div class="full"><label class="check"><input type="checkbox" id="f-custom" name="custom" ${(p ? (p.custom ?? p.group !== "dream") : true) ? "checked" : ""}> Allow custom amounts</label><p class="field-note" id="custom-note"></p></div>${(() => {
        const choc = group === "chocolates";
        return `<div class="full cut-choice" id="cut-choice" ${["brownies", "chocolates"].includes(group) ? "" : "hidden"}><h3 class="section-label">How It Comes</h3><div class="cut-checks"><label class="check"><input type="checkbox" id="f-pieces" ${p?.pieces === false ? "" : "checked"}> <span id="cut-pieces-name">${choc ? "Bars" : "Cut Pieces"}</span></label><label class="check"><input type="checkbox" id="f-slab" ${p?.slab === false ? "" : "checked"}> <span id="cut-slab-name">${choc ? "Slabs" : "Whole Slab"}</span></label></div><p class="field-note">Untick one to stop offering it; the customer then gets the other without a choice. Keep at least one on.</p></div>`;
      })()}<div class="full" id="piece-weight"><label for="f-pieceWeight">One piece weighs (g)</label><input id="f-pieceWeight" name="pieceWeight" type="number" min="0" step="0.01" value="${p ? window.KezetuhCustom?.pieceWeight(p) || "" : ""}"><div class="piece-calc"><span>Or work it out:</span><input id="piece-count" type="number" min="1" step="1" aria-label="Number of pieces"><span>pieces in</span><select id="piece-size" aria-label="Size" data-kz-inline></select><input id="piece-grams" type="number" min="1" step="1" inputmode="numeric" placeholder="Grams" aria-label="Grams" hidden></div><p class="field-note" id="piece-note"></p><label for="f-boxGrams" class="box-grams-label">Grams in one box</label><input id="f-boxGrams" name="boxGrams" type="number" min="0" step="1" inputmode="numeric" placeholder="Each size in one box" value="${esc(p?.boxGrams || "")}"><p class="field-note" id="box-note"></p></div><div class="full image-editor discount-editor"><h3 class="section-label">Discount</h3><p class="field-note">Taken off every size and choice between the dates. Empty means none of its own (the banner discount still counts); 0 keeps it out of every discount.</p><div class="discount-fields"><div><label for="f-discount">Discount (%)</label><input id="f-discount" type="number" min="0" max="90" step="1" inputmode="numeric" value="${esc(p?.discount?.percent ?? "")}"></div><div><label for="f-discount-from">Starts</label><input id="f-discount-from" type="date" value="${esc(p?.discount?.from || "")}"></div><div><label for="f-discount-to">Ends</label><input id="f-discount-to" type="date" value="${esc(p?.discount?.to || "")}"></div></div></div>${((c) => `<div><label for="f-tint">Product accent colour</label><div class="colour-row"><span class="colour-well" style="--well-colour:${esc(c)}"><input id="f-tint" name="tint" type="color" value="${esc(c)}" oninput="this.parentElement.style.setProperty('--well-colour',this.value);this.parentElement.nextElementSibling.textContent=this.value.toUpperCase()"></span><span class="colour-hex">${esc(c.toUpperCase())}</span></div></div>`)(p?.tint || "#eac690")}<div class="full image-editor" data-photo-scope><h3 class="section-label">Product image</h3><img id="photo-preview" class="preview-img" decoding="async" src="${esc(imageUrl(p?.photo || "/assets/photos/brownies-0.webp"))}" alt="Product image preview"><input type="hidden" id="f-photo" name="photo" value="${esc(p?.photo || "/assets/photos/brownies-0.webp")}"><div class="setting-image-buttons"><label for="photo-file" class="secondary setting-pick">Choose Photo</label><button type="button" class="secondary" data-photo-edit>Edit Photo</button></div><input id="photo-file" type="file" accept="image/png,image/jpeg,image/webp" data-frame="square"><p class="field-note">PNG, JPEG or WebP · up to 20 MB. Use a well-lit photograph with the food near the centre; the editor opens so you can frame it square.</p></div><div id="choices-box"></div><div id="choice-photos-box"></div></div>`,
      async (f) => {
        if (uploadBusy) throw Error("Please wait for the image upload to finish.");
        return mutate("product.save", {
          ...fdObject(f),
          ...collectChoices(p),
          discount:
            ($("f-discount")?.value ?? "") !== ""
              ? { percent: Number($("f-discount").value), from: $("f-discount-from").value, to: $("f-discount-to").value }
              : null,
          id: p?.id,
          active: f.has("active"),
          eggless: f.has("eggless"),
          custom: f.has("custom"),
          ...(["brownies", "chocolates"].includes($("f-group").value) ? { pieces: $("f-pieces").checked, slab: $("f-slab").checked } : {}),
          sizes: [...document.querySelectorAll(".size-name")].map((i) => i.value),
          prices: [...document.querySelectorAll(".size-price")].map((i) => Number(i.value)),
        });
      },
      "Save to website",
    );
    $("photo-file").onchange = uploadPhoto;
    startChoices(p);
    renderChoices(p);
    comboPrices();
    $("f-group").addEventListener("change", () => {
      if (!p) choiceDraft.addins = window.KezetuhChoices.defaultChoices(draftProduct(p)).addins;
      renderChoices(p);
    });
    $("size-lines")?.addEventListener("change", () => renderChoices(p));
    $("form-fields").oninput = paintRates;
    $("form-fields").onchange = paintRates;
    paintRates();
    /* How it comes: one of the two stays on; the box shows only for brownies and chocolate. */
    for (const [id, other] of [
      ["f-pieces", "f-slab"],
      ["f-slab", "f-pieces"],
    ])
      $(id).addEventListener("change", () => {
        if (!$(id).checked && !$(other).checked) {
          $(other).checked = true;
          toast("Keep at least one of the two on.");
        }
      });
    $("f-group").addEventListener("change", () => {
      const g = $("f-group").value,
        choc = g === "chocolates";
      $("cut-choice").hidden = !["brownies", "chocolates"].includes(g);
      $("cut-pieces-name").textContent = choc ? "Bars" : "Cut Pieces";
      $("cut-slab-name").textContent = choc ? "Slabs" : "Whole Slab";
    });
    /* "9 pieces in 500 g" fills in the piece weight. */
    $("piece-count").oninput =
      $("piece-size").onchange =
      $("piece-grams").oninput =
        () => {
          const custom = $("piece-size").value === "custom";
          $("piece-grams").hidden = !custom;
          if (custom && document.activeElement === $("piece-size")) $("piece-grams").focus();
          const count = Number($("piece-count").value),
            size = custom ? Number($("piece-grams").value) : Number($("piece-size").value);
          if (count > 0 && size > 0) {
            $("f-pieceWeight").value = Math.round((size / count) * 100) / 100;
            paintRates();
          }
        };
    $("f-group").onchange = () => {
      if (p) return;
      const sizes = Kezetuh.groups.find((g) => g.id === $("f-group").value).sizes;
      $("size-lines").innerHTML = sizes.map((s, i) => sizeRow(s, 0, i)).join("");
      paintRates();
    };
  }
  /* ---- Choices and their pictures, in the product form ----
   Everything a customer can pick for a product (options, varieties, add-ins) and a picture for every choice.
   It is all saved with the product, and the storefront reads it from there, for new products too. */
  let choiceDraft = null;
  function choiceModes(dp) {
    const C = window.KezetuhChoices;
    if (C.isCombo(dp)) return dp.group === "brownies" ? [["quantity", "Quantity"]] : [];
    if (C.isMix(dp))
      return [
        ["pieceImages", "Pieces"],
        ["quantity", "Quantity"],
      ];
    if (C.ownOptions(dp)) return [];
    if (C.isBar(dp))
      return [
        ["photos", "Photo"],
        ["barImages", "Bar"],
        ["slabImages", "Slab"],
      ];
    if (dp.group === "brownies")
      return [
        ["photos", "Photo"],
        ["pieceImages", "Piece"],
        ["slabImages", "Slab"],
        ["quantity", "Quantity"],
      ];
    if (["cupcakes", "cookies"].includes(dp.group))
      return [
        ["photos", "Photo"],
        ["pieceImages", "Piece"],
      ];
    if (["cakes", "dream"].includes(dp.group))
      return [
        ["photos", "Photo"],
        ["sizeImages", "Sizes"],
      ];
    return [["photos", "Photo"]];
  }
  function formSizes(p) {
    const s = [...document.querySelectorAll(".size-name")].map((i) => i.value.trim()).filter(Boolean);
    return s.length ? s : p?.sizes || [];
  }
  function draftProduct(p) {
    const d = choiceDraft;
    return {
      ...(p || {}),
      id: p?.id || "new",
      group: $("f-group")?.value || p?.group || "brownies",
      name: $("f-name")?.value || p?.name || "",
      sizes: formSizes(p),
      quantityCorners: d.corners,
      eggless: $("f-eggless") ? $("f-eggless").checked : !!p?.eggless,
      photo: $("f-photo")?.value || p?.photo,
      combo: !!d.combo,
      comboOff: d.comboOff || [],
      mixed: !!d.mixed,
      mix: {
        ...(p?.mix || {}),
        on: !!d.mixOn && ($("f-group")?.value || p?.group || "brownies") === "brownies",
        flavours: d.mixFlavours,
        bases: d.mixBases,
        boxes: d.boxes,
        layouts: d.layouts,
      },
      pieceWeight: Number($("f-pieceWeight")?.value) || p?.pieceWeight,
      flavours: d.flavours.filter(Boolean).length ? d.flavours.filter(Boolean) : null,
      varieties: d.varieties.filter((v) => v.name),
      addins: d.addins.filter((a) => a.name),
      photos: d.photos,
      pieceImages: d.pieceImages,
      slabImages: d.slabImages,
      barImages: d.barImages,
      sizeImages: d.sizeImages,
    };
  }
  function startChoices(p) {
    const C = window.KezetuhChoices,
      base = p || { id: "new", group: $("f-group")?.value || "brownies", sizes: formSizes(p) };
    choiceDraft = {
      combo: p?.combo === true,
      comboOff: [...(p?.comboOff || [])],
      mixed: p?.mixed === true,
      corners: { pieces: C.cornerRadius(base, "pieces"), slab: C.cornerRadius(base, "slab") },
      boxes: structuredClone(p?.mix?.boxes || []),
      layouts: structuredClone(p?.mix?.layouts || {}),
      quantitySize: 0,
      mixOn: window.KezetuhChoices.isMix(p || { group: base.group, id: "new" }),
      flavours: [...(p?.flavours || [])],
      varieties: C.varietyList(base).map((v) => ({ ...v })),
      addins: (p ? C.addinList(p) : C.defaultChoices(base).addins).map((a) => ({ ...a })),
      photos: { ...(p?.photos || {}) },
      pieceImages: { ...(p?.pieceImages || {}) },
      slabImages: { ...(p?.slabImages || {}) },
      barImages: { ...(p?.barImages || {}) },
      sizeImages: { ...(p?.sizeImages || {}) },
      mode: "photos",
      mixFlavours: assortedStart(p, "flavours"),
      mixBases: assortedStart(p, "bases"),
    };
  }
  const assortedStart = (p, list) =>
    Array.isArray(p?.mix?.[list])
      ? p.mix[list].map((v) => ({ ...v }))
      : (list === "flavours" ? window.KezetuhChoices.toppings : window.KezetuhChoices.bases).map((name) => ({ name }));
  /* The Assorted box: its flavours and the brownies they are baked on, each switched on or off, renamed, removed or added. */
  function assortedHtml(d, mixSwitch = "") {
    const onBases = d.mixBases.filter((b) => !b.off && b.name.trim()).map((b) => b.name.trim()),
      pairs = (i, v) =>
        v.off || !onBases.length
          ? ""
          : `<div class="mix-pairs" role="group" aria-label="${esc(v.name || "This flavour")} comes on"><span class="mix-pairs-label">Comes On</span>${onBases.map((b) => `<button type="button" class="mix-pair" data-i="${i}" data-base="${esc(b)}" aria-pressed="${!(v.offBases || []).includes(b)}">${esc(b)}</button>`).join("")}</div>`,
      row = (list, i, v) =>
        `<div class="choice-row switch${v.off ? " is-off" : ""}" data-list="${list}" data-i="${i}"><label class="choice-on" title="Offered in the box"><input type="checkbox" class="choice-onbox" ${v.off ? "" : "checked"} aria-label="Offer ${esc(v.name || "this")}"></label><input class="choice-a" value="${esc(v.name)}" aria-label="Name" maxlength="40"><button type="button" class="secondary choice-remove" aria-label="Remove">×</button></div>${list === "mixFlavours" ? pairs(i, v) : ""}`;
    const block = (list, title, note, add) =>
      `<div class="choice-block"><h4>${title} <span class="muted">${d[list].filter((v) => !v.off).length} of ${d[list].length} on</span></h4><p class="field-note">${note}</p><div class="choice-heads switch"><span>On</span><span>Name</span></div>${d[list].map((v, i) => row(list, i, v)).join("")}<button type="button" class="secondary choice-add" data-list="${list}">${add}</button></div>`;
    return (
      `<div id="choices-box" class="full image-editor choices-editor"><h3 class="section-label">Assorted Box</h3>${mixSwitch}` +
      block(
        "mixFlavours",
        "Flavours",
        "Customers fill the box from the flavours switched on. Under each one, untick a brownie it should not come on. Give a new flavour its pictures below.",
        "Add Flavour",
      ) +
      block("mixBases", "Brownie Bases", "Each piece is baked on one of these; the first one switched on is the usual one.", "Add Base") +
      `<button type="button" class="secondary choice-add assorted-reset">Use Original List</button></div>`
    );
  }
  function comboHtml(dp, d, sw) {
    const kinds = KezetuhChoices.comboKinds({ ...dp, comboOff: [] }, S().products, true),
      on = kinds.filter((k) => !d.comboOff.includes(k.id)).length;
    return `<div id="choices-box" class="full image-editor choices-editor"><h3 class="section-label">Mixed Box</h3>${sw}<div class="choice-block"><h4>Pieces <span class="muted combo-count">${on} / ${kinds.length}</span></h4><p class="field-note">Customers fill the box from the pieces switched on. Tap one to switch it off. Each piece costs its share of the product it comes from, with its add-in. New ${esc(dp.category || "")} products join this list by themselves.</p>${
      kinds.length
        ? '<div class="combo-grid">' +
          ((rows) => {
            const html = (row) =>
                `<div class="combo-base"><span class="combo-name">${esc(row[0].name)}</span><div class="combo-chips">${row.map((k) => `<label class="combo-row combo-chip${d.comboOff.includes(k.id) ? " is-off" : ""}"><input type="checkbox" data-combo-id="${esc(k.id)}" ${d.comboOff.includes(k.id) ? "" : "checked"} aria-label="Offer ${esc(k.label)}"><span>${esc(k.addin || "Plain")}</span></label>`).join("")}</div></div>`,
              own = [...new Set(rows.filter((r) => r[0].variety).map((r) => r[0].product.id))];
            return (
              rows
                .filter((r) => !r[0].variety)
                .map(html)
                .join("") +
              own
                .map((id) => {
                  const list = rows.filter((r) => r[0].product.id === id && r[0].variety);
                  return `<details class="combo-group" open><summary>${esc(list[0][0].product.name)}</summary>${list.map(html).join("")}</details>`;
                })
                .join("")
            );
          })(Object.values(kinds.reduce((g, k) => ((g[k.product.id + "#" + k.variety] ??= []).push(k), g), {}))) +
          "</div>"
        : '<p class="field-note">Add other products to this category first.</p>'
    }</div></div>`;
  }
  function choicesHtml(p) {
    const dp = draftProduct(p),
      C = window.KezetuhChoices,
      d = choiceDraft,
      comboSwitch = ["cakes", "dream"].includes(dp.group)
        ? ""
        : `<label class="check mix-switch"><input type="checkbox" id="combo-on" ${d.combo ? "checked" : ""}> Mixed From This Category</label><p class="field-note">A box of pieces taken from the other ${esc(dp.category || "")} products, priced piece by piece. Leave it off for a normal product.</p>`,
      mixSwitch =
        dp.group === "brownies"
          ? `<label class="check mix-switch"><input type="checkbox" id="mix-on" ${d.mixOn ? "checked" : ""}> Assorted Box</label><p class="field-note">Customers fill the box piece by piece, choosing each piece's flavour and brownie. Switched off, it is sold with the choices below.</p>`
          : "";
    if (d.combo) return comboHtml(dp, d, comboSwitch);
    if (C.isMix(dp)) return assortedHtml(d, mixSwitch + comboSwitch);
    if (C.ownOptions(dp)) return '<div id="choices-box" hidden></div>';
    const fixed = (k) => ["nuts", "fruit"].includes(k),
      row = (list, i, a, b, label, number, off, keep) =>
        `<div class="choice-row${b === undefined ? "" : " two"}${list === "flavours" ? "" : " switch"}${off ? " is-off" : ""}" data-list="${list}" data-i="${i}">${list === "flavours" ? "" : `<label class="choice-on" title="Offered on the storefront"><input type="checkbox" class="choice-onbox" ${off ? "" : "checked"} aria-label="Offer ${esc(a || "this")}"></label>`}<input class="choice-a" value="${esc(a)}" aria-label="${list === "flavours" ? "Option" : "Name"}" maxlength="40">${b === undefined ? "" : `<input class="choice-b" value="${esc(b ?? "")}" aria-label="${esc(label)}" ${number ? 'type="number" min="0" step="1" inputmode="numeric"' : 'maxlength="16"'}>`}${keep ? `<span class="choice-fixed" title="Built in: untick it to stop offering it" aria-label="Built in">${richIcon("M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z")}</span>` : '<button type="button" class="secondary choice-remove" aria-label="Remove">×</button>'}</div>`;
    const block = (list, title, note, heads, rows, add) =>
      `<div class="choice-block"><h4>${title}</h4><p class="field-note">${note}</p>${rows.length ? `<div class="choice-heads${heads[1] ? " two" : ""}${list === "flavours" ? "" : " switch"}">${list === "flavours" ? "" : "<span>On</span>"}<span>${heads[0]}</span>${heads[1] ? `<span>${heads[1]}</span>` : ""}</div>` : ""}${rows.join("")}<button type="button" class="secondary choice-add" data-list="${list}">${add}</button></div>`;
    const unit = dp.group === "chocolates" ? "100 g" : dp.sizes.length && dp.sizes.every((s) => /\d\s*k?g\b/i.test(s)) ? "250 g" : "piece";
    return (
      `<div id="choices-box" class="full image-editor choices-editor"><h3 class="section-label">Choices</h3>${comboSwitch}${mixSwitch}` +
      block(
        "flavours",
        "Options",
        "Instead of Regular / Eggless, e.g. Milk, Dark.",
        ["Option"],
        d.flavours.map((f, i) => row("flavours", i, f)),
        "Add Option",
      ) +
      block(
        "varieties",
        "Varieties",
        "The first one is the original. Untick one to stop offering it without losing its pictures.",
        ["Name", "Button Text"],
        d.varieties.map((v, i) => row("varieties", i, v.name, v.chip, "Button text", false, v.off)),
        "Add Variety",
      ) +
      (dp.group === "brownies"
        ? `<div class="choice-block"><label class="check mix-switch"><input type="checkbox" id="mixed-on" ${d.mixed ? "checked" : ""}> Mixed Box</label><p class="field-note">Customers can share one box between Plain and the add-ins switched on below, so many pieces of each. Each add-in is charged for its share.</p></div>`
        : "") +
      block(
        "addins",
        "Add-Ins",
        `Extra ₹ per ${unit}; blank uses Settings. Nuts and Fruit & Nuts are built in: untick to stop offering them. Your own add-ins can be removed.`,
        ["Name", "Extra ₹"],
        d.addins.map((a, i) => row("addins", i, a.name, a.extra ?? "", "Extra price", true, a.off, fixed(a.key))),
        "Add Add-In",
      ) +
      `</div>`
    );
  }
  function cornersHtml(dp, kind) {
    if (dp.group !== "brownies") return "";
    const n = KezetuhChoices.cornerRadius(dp, kind);
    return (
      '<div class="corner-controls" data-corner-kind="' +
      kind +
      '"><label class="box-block-label">' +
      (kind === "slab" ? "Slab Corners" : "Piece Corners") +
      '</label><div class="choice-modes" role="group" aria-label="' +
      (kind === "slab" ? "Slab" : "Piece") +
      ' corners"><button type="button" class="secondary" data-corner="0" aria-pressed="' +
      (n === 0) +
      '">Sharp</button><button type="button" class="secondary" data-corner="' +
      (kind === "slab" ? 3 : 6) +
      '" aria-pressed="' +
      (n > 0) +
      '">Rounded</button></div><div class="corner-amount" ' +
      (n ? "" : "hidden") +
      '><label for="corner-radius">Rounding (%)</label><input id="corner-radius" type="number" min="0" max="25" step="0.1" value="' +
      n +
      '"></div><p class="field-note">Changes the top-down preview for every variety of this product.</p></div>'
    );
  }
  function wireCorners(p) {
    const box = document.querySelector(".corner-controls");
    if (!box) return;
    const d = choiceDraft,
      kind = box.dataset.cornerKind,
      paint = () => {
        const n = d.corners[kind];
        box.querySelector(".corner-amount").hidden = !n;
        box
          .querySelectorAll("[data-corner]")
          .forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.corner) === 0 ? n === 0 : n > 0)));
        document.querySelectorAll(".choice-grid .choice-photo img").forEach((img) => (img.style.borderRadius = n + "%"));
        const preview = $("box-preview");
        if (preview) preview.style.setProperty("--piece-corner", n + "%");
      };
    box.querySelectorAll("[data-corner]").forEach(
      (b) =>
        (b.onclick = () => {
          d.corners[kind] = Number(b.dataset.corner);
          $("corner-radius").value = d.corners[kind];
          paint();
        }),
    );
    $("corner-radius").oninput = (e) => {
      if (e.target.value !== "" && e.target.validity.valid) {
        d.corners[kind] = Number(e.target.value);
        paint();
      }
    };
    paint();
  }
  function picturesHtml(p) {
    const dp = draftProduct(p),
      C = window.KezetuhChoices,
      Q = window.KezetuhQuantity,
      modes = choiceModes(dp),
      d = choiceDraft;
    if (!modes.length) return '<div id="choice-photos-box" hidden></div>';
    if (!modes.some((m) => m[0] === d.mode)) d.mode = modes[0][0];
    if (d.mode === "quantity") return quantityEditor(p);
    const mixPairs = C.isMix(dp) ? C.mixFlavours(dp).flatMap((t) => C.basesFor(dp, t).map((b) => [C.mixKey(t, b), t, b])) : null;
    const list =
        mixPairs ||
        (d.mode === "photos" ? C.photoChoices(dp) : d.mode === "sizeImages" ? dp.sizes.map((s, i) => [String(i), s, ""]) : C.choiceKeys(dp)),
      two = list.some((c) => c[2]);
    const def = (k) =>
      mixPairs
        ? ((pr) => pr && C.toppingPhoto(pr[1], pr[2]))(mixPairs.find((x) => x[0] === k))
        : d.mode === "photos"
          ? C.defaultPhoto(dp, k)
          : d.mode === "pieceImages"
            ? Q?.defaults.piece(dp, k)
            : d.mode === "slabImages"
              ? Q?.defaults.slab(dp, k)
              : d.mode === "sizeImages"
                ? Q?.defaults.size(dp, Number(k))
                : Q?.defaults.bar(dp, k);
    const tabs =
      modes.length > 1
        ? `<div class="choice-modes" role="group" aria-label="Which pictures">${modes.map(([m, t]) => `<button type="button" class="secondary" data-mode="${m}" aria-pressed="${m === d.mode}">${t}</button>`).join("")}</div>`
        : "";
    const note = {
      photos: "Shown when a customer picks that choice.",
      pieceImages: "One piece, seen from above, for each choice.",
      slabImages: "The uncut slab for each choice.",
      barImages: "One bar, seen from above, for each choice.",
      sizeImages: "The cake at each size, shown on the storefront.",
    }[d.mode];
    const tiles = list
      .map(([k, first, second]) => {
        const own = d[d.mode][k] || "",
          src = own || def(k) || dp.photo || "/assets/photos/brownies-0.webp";
        return `<div class="choice-photo" data-key="${esc(k)}" data-photo-scope><img src="${esc(imageUrl(src))}" alt="${esc([first, second].filter(Boolean).join(" · "))}" decoding="async" loading="lazy"><span class="choice-photo-name"><strong class="fit-line">${esc(first)}</strong>${two ? `<span class="fit-line">${esc(second || " ")}</span>` : ""}</span><div class="choice-photo-actions"><label class="secondary choice-photo-pick">Change<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button type="button" class="secondary" data-photo-edit>Edit Photo</button><button type="button" class="secondary choice-photo-reset" ${own ? "" : "disabled"}>Use Original</button></div></div>`;
      })
      .join("");
    return `<div id="choice-photos-box" class="full image-editor choice-photos"><h3 class="section-label">Pictures For Each Choice</h3>${tabs}${["pieceImages", "slabImages"].includes(d.mode) ? cornersHtml(dp, d.mode === "slabImages" ? "slab" : "pieces") : ""}<p class="field-note">${note}</p>${list.length ? `<div class="choice-grid${two ? " two-line" : ""}">${tiles}</div>` : '<p class="field-note choice-empty">Add a variety or an add-in above to give it its own picture.</p>'}</div>`;
  }

  function quantityEditor(p) {
    const dp = draftProduct(p),
      d = choiceDraft,
      Q = KezetuhQuantity,
      C = KezetuhChoices,
      i = Math.min(d.quantitySize, dp.sizes.length - 1),
      l = Q.mixLayout(dp, i);
    d.quantitySize = i;
    const input = (key, label, min, max, step = 1) =>
      '<div><label for="box-' +
      key +
      '">' +
      label +
      '</label><input id="box-' +
      key +
      '" data-box-value="' +
      key +
      '" type="number" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" value="' +
      l[key] +
      '" required></div>';
    return (
      '<div id="choice-photos-box" class="full image-editor choice-photos box-editor"><h3 class="section-label">' +
      (C.isMix(dp) ? "Assorted Quantity" : "Quantity In The Box") +
      "</h3>" +
      (choiceModes(dp).length > 1
        ? '<div class="choice-modes" role="group" aria-label="Which pictures">' +
          choiceModes(dp)
            .map(
              ([m, t]) =>
                '<button type="button" class="secondary" data-mode="' + m + '" aria-pressed="' + (m === "quantity") + '">' + t + "</button>",
            )
            .join("") +
          "</div>"
        : "") +
      '<p class="field-note">Choose a box and arrange the brownies for each size. Save the product to publish these layouts.</p><div><label for="box-size">Size</label><select id="box-size" data-kz-inline>' +
      dp.sizes.map((n, k) => '<option value="' + k + '" ' + (k === i ? "selected" : "") + ">" + esc(n) + "</option>").join("") +
      '</select></div><div class="box-library"><label class="box-block-label">Box Type</label><input id="box-type" type="hidden" value="' +
      l.box +
      '"><div class="box-cards" role="group" aria-label="Box type">' +
      C.boxesFor(dp)
        .map(
          (b) =>
            '<button type="button" class="secondary box-choice" data-box-id="' +
            b.id +
            '" aria-pressed="' +
            (b.id === l.box) +
            '"><img src="' +
            esc(imageUrl(b.image)) +
            '" alt="" draggable="false"><span class="fit-line">' +
            esc(b.name) +
            "</span><small>" +
            (b.id.startsWith("box-") ? "Your Box" : "Default Box") +
            "</small></button>",
        )
        .join("") +
      '</div></div><div class="form-grid">' +
      input("count", "Total Pieces", 1, 144) +
      input("columns", "Columns", 1, 12) +
      input("rows", "Rows", 1, 12) +
      input("gap", "Gap (%)", 0, 10, 0.1) +
      "</div>" +
      cornersHtml(dp, "pieces") +
      '<div id="box-preview" class="quantity-preview box-studio-preview"></div><p id="box-layout-note" class="field-note" aria-live="polite"></p><details class="versions box-position"><summary>Position Brownies Inside Box</summary><div class="box-position-body"><p class="field-note">Drag Brownies To Move.<br>Arrows: 0.1% · Shift + Arrows: 1%.</p><div class="box-nudges" role="group" aria-label="Move brownie grid"><button type="button" class="secondary" data-nudge="left" aria-label="Move grid left">←</button><button type="button" class="secondary" data-nudge="up" aria-label="Move grid up">↑</button><button type="button" class="secondary" data-nudge="down" aria-label="Move grid down">↓</button><button type="button" class="secondary" data-nudge="right" aria-label="Move grid right">→</button></div><div class="form-grid">' +
      input("x", "From Left (%)", 0, 90, 0.1) +
      input("y", "From Top (%)", 0, 90, 0.1) +
      input("width", "Grid Width (%)", 10, 100, 0.1) +
      input("height", "Grid Height (%)", 10, 100, 0.1) +
      '</div><div class="actions"><button type="button" id="box-reset" class="secondary">Default Layout</button></div></div></details><details class="versions box-upload"><summary>Add A Box Picture</summary><div class="box-upload-body"><div><label for="box-name">Box Name</label><input id="box-name" maxlength="40" placeholder="My Gift Box"></div><div class="actions"><button type="button" id="box-upload-button" class="secondary">Upload Box</button><input id="box-upload" type="file" accept="image/png,image/jpeg,image/webp" data-frame="original" hidden></div><p class="field-note">Upload an empty box seen from above. The whole image is kept. Save the product to keep this box in the picture list.</p></div></details></div>'
    );
  }
  function wireQuantity(p) {
    const d = choiceDraft,
      preview = $("box-preview");
    if (!preview) return;
    const i = d.quantitySize,
      dp = () => draftProduct(p),
      layout = () => (d.layouts[i] ||= { ...KezetuhQuantity.mixLayout(dp(), i) });
    const paint = () => {
      const product = dp(),
        l = KezetuhQuantity.mixLayout(product, i);
      try {
        KezetuhChoices.cleanPackaging({ boxes: d.boxes, layouts: { [i]: l } }, product.sizes);
        KezetuhQuantity.render(preview, product, i, product.photo, {
          counts: KezetuhChoices.defaultMix(product, i),
          forceLayout: true,
          ...(KezetuhChoices.isCombo(product) ? { combo: KezetuhChoices.comboDefault(product, i, S().products), products: S().products } : {}),
        });
        preview.querySelectorAll(".mix-box-grid").forEach((g) => {
          g.tabIndex = 0;
          g.setAttribute("role", "group");
          g.setAttribute("aria-label", "Brownie grid. Drag or use arrow keys to move.");
          g.querySelectorAll("img").forEach((img) => (img.draggable = false));
        });
        $("box-layout-note").textContent =
          l.columns +
          " × " +
          l.rows +
          " = " +
          l.columns * l.rows +
          " spaces per box. " +
          l.count +
          " pieces use " +
          ((n) => n + (n === 1 ? " box." : " boxes."))(Math.ceil(l.count / (l.columns * l.rows)));
      } catch (e) {
        $("box-layout-note").textContent = e.message;
      }
    };
    $("box-size").onchange = (e) => {
      d.quantitySize = Number(e.target.value);
      renderPictures(p);
    };
    const selectBox = (id) => {
      Object.assign(layout(), { box: id }, KezetuhChoices.boxInside(dp(), id));
      $("box-type").value = id;
      document.querySelectorAll("[data-box-id]").forEach((b) => {
        const selected = b.dataset.boxId === id;
        b.setAttribute("aria-pressed", String(selected));
        b.querySelector("small").textContent = b.dataset.boxId.startsWith("box-") ? "Your Box" : "Default Box";
      });
      paint();
    };
    $("box-type").onchange = (e) => selectBox(e.target.value);
    document.querySelectorAll("[data-box-id]").forEach((b) => (b.onclick = () => selectBox(b.dataset.boxId)));
    $("box-upload-button").onclick = () => $("box-upload").click();
    const move = (x, y) => {
      const l = layout();
      l.x = Math.round(Math.max(0, Math.min(100 - l.width, x)) * 10) / 10;
      l.y = Math.round(Math.max(0, Math.min(100 - l.height, y)) * 10) / 10;
      for (const key of ["x", "y"]) $("box-" + key).value = l[key];
      preview.querySelectorAll(".mix-box-grid").forEach((g) => {
        g.style.left = l.x + "%";
        g.style.top = l.y + "%";
      });
    };
    const nudge = (dir, step = 0.1) => {
      const l = layout();
      move(l.x + (dir === "left" ? -step : dir === "right" ? step : 0), l.y + (dir === "up" ? -step : dir === "down" ? step : 0));
    };
    document.querySelectorAll("[data-nudge]").forEach((b) => (b.onclick = () => nudge(b.dataset.nudge)));
    preview.onkeydown = (e) => {
      if (!e.target.closest(".mix-box-grid") || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      nudge(e.key.slice(5).toLowerCase(), e.shiftKey ? 1 : 0.1);
    };
    let drag = null;
    preview.onpointerdown = (e) => {
      const grid = e.target.closest(".mix-box-grid");
      if (!grid || e.button !== 0) return;
      const r = grid.parentElement.getBoundingClientRect(),
        l = layout();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: l.x, top: l.y, width: r.width, height: r.height };
      grid.focus({ preventScroll: true });
      preview.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    preview.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      move(drag.left + ((e.clientX - drag.x) / drag.width) * 100, drag.top + ((e.clientY - drag.y) / drag.height) * 100);
    };
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      if (preview.hasPointerCapture(e.pointerId)) preview.releasePointerCapture(e.pointerId);
    };
    preview.onpointerup = endDrag;
    preview.onpointercancel = endDrag;
    preview.onlostpointercapture = () => {
      drag = null;
    };
    document.querySelectorAll("[data-box-value]").forEach(
      (el) =>
        (el.oninput = () => {
          layout()[el.dataset.boxValue] = Number(el.value);
          paint();
        }),
    );
    $("box-reset").onclick = () => {
      delete d.layouts[i];
      renderPictures(p);
    };
    $("box-upload").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const name = $("box-name").value.trim();
      if (!name) {
        $("form-error").textContent = "Name your box before uploading it.";
        e.target.value = "";
        return;
      }
      if (d.boxes.length >= 20) {
        $("form-error").textContent = "Save up to 20 custom boxes per product.";
        return;
      }
      uploadBusy = true;
      $("save-button").disabled = true;
      try {
        const f = new FormData();
        f.append("file", file);
        const r = await fetch("/api/admin/upload", { method: "POST", body: f, signal: AbortSignal.timeout(60000) }),
          res = await r.json();
        if (!r.ok || !res.type?.startsWith("image/")) throw Error(res.error || "Choose an image.");
        const img = new Image();
        img.src = res.url;
        await img.decode();
        const ratio = img.naturalWidth / img.naturalHeight;
        if (ratio < 0.25 || ratio > 4) throw Error("Choose a box picture between 1:4 and 4:1.");
        const id = "box-" + crypto.randomUUID();
        d.boxes.push({ id, name, image: res.url, ratio });
        layout().box = id;
        $("form-error").textContent = "";
        renderPictures(p);
      } catch (err) {
        $("form-error").textContent = err.message;
      } finally {
        uploadBusy = false;
        $("save-button").disabled = false;
        e.target.value = "";
      }
    };
    paint();
  }

  /* A lasting key for a new variety or add-in, from its first name; renaming later keeps the key, so its pictures stay with it. */
  function choiceKeyFor(name, taken) {
    const C = window.KezetuhChoices;
    let k = C.slug(name).split("-").filter(Boolean).slice(0, 3).join("-") || "choice";
    if (k === "slab") k = "slab-choice";
    let n = k,
      i = 2;
    while (taken.includes(n)) n = k + "-" + i++;
    return n;
  }
  function settleChoiceKeys() {
    const d = choiceDraft,
      taken = () => [...d.varieties.slice(1).map((v) => v.key), ...d.addins.map((a) => a.key)].filter(Boolean);
    d.varieties.forEach((v, i) => {
      if (i === 0) v.key = "";
      else if (!v.key && v.name) v.key = choiceKeyFor(v.name, taken());
    });
    d.addins.forEach((a) => {
      if (!a.key && a.name) a.key = choiceKeyFor(a.name, taken());
    });
  }
  function collectChoices(p) {
    const C = window.KezetuhChoices,
      d = choiceDraft;
    if (!d) return {};
    settleChoiceKeys();
    const pics = {
      ...(draftProduct(p).group === "brownies" ? { quantityCorners: d.corners } : {}),
      photos: d.photos,
      pieceImages: d.pieceImages,
      slabImages: d.slabImages,
      barImages: d.barImages,
      sizeImages: d.sizeImages,
    };
    const comboPart = { combo: !!d.combo, comboOff: d.comboOff || [] };
    const dp = draftProduct(p),
      clean = (list) =>
        d[list]
          .filter((v) => v.name.trim())
          .map((v) => ({ name: v.name.trim(), ...(v.off ? { off: true } : {}), ...(v.offBases?.length ? { offBases: v.offBases } : {}) })),
      mix =
        dp.group === "brownies"
          ? { mix: { on: !!d.mixOn, flavours: clean("mixFlavours"), bases: clean("mixBases"), boxes: d.boxes, layouts: d.layouts } }
          : {};
    if (d.combo) return { ...pics, ...mix, ...comboPart };
    if (C.isMix(dp) && !d.varieties.length && !d.addins.length) return { ...pics, ...mix, ...comboPart };
    if (p?.id === "cakes-4") return pics;
    const varieties = d.varieties
      .filter((v) => v.name.trim())
      .map((v) => ({ name: v.name.trim(), chip: (v.chip || v.name).trim(), key: v.key, ...(v.off ? { off: true } : {}) }));
    return {
      ...pics,
      ...mix,
      ...comboPart,
      ...(dp.group === "brownies" ? { mixed: !!d.mixed } : {}),
      flavours: d.flavours.map((f) => f.trim()).filter(Boolean),
      varieties: varieties.length > 1 ? varieties : [],
      addins: d.addins
        .filter((a) => a.name.trim())
        .map((a) => ({
          name: a.name.trim(),
          key: a.key,
          extra: a.extra == null || a.extra === "" || Number.isNaN(a.extra) ? null : a.extra,
          ...(a.off ? { off: true } : {}),
        })),
    };
  }
  function comboPrices() {
    const on = !!choiceDraft?.combo;
    document.querySelectorAll("#size-lines .size-price").forEach((i) => {
      const box = i.closest("div");
      if (box) box.hidden = on;
      i.required = !on;
      if (on && !(Number(i.value) > 0)) i.value = "0";
    });
    document.querySelectorAll("#size-lines .size-rate").forEach((n) => (n.hidden = on));
    $("size-lines")?.classList.toggle("combo-sizes", on);
    $("f-custom")?.closest(".full")?.classList.toggle("combo-hidden", on);
    $("cut-choice")?.classList.toggle("combo-hidden", on);
    const note = $("combo-price-note");
    if (note) note.hidden = !on;
  }
  function renderChoices(p) {
    const a = $("choices-box"),
      b = $("choice-photos-box");
    if (a) swapOut(a, choicesHtml(p));
    if (b) swapOut(b, picturesHtml(p));
    wireChoices(p);
    requestAnimationFrame(fitCombo);
  }
  /* Mixed piece names and chips stay on one line: the font steps down to 10px before anything is cut. */
  function fitCombo() {
    document.querySelectorAll(".combo-name,.combo-chip > span").forEach((e) => {
      e.style.fontSize = "";
      let f = parseFloat(getComputedStyle(e).fontSize);
      while (e.scrollWidth > e.clientWidth + 0.5 && f > 10) {
        f -= 0.5;
        e.style.fontSize = f + "px";
      }
    });
  }
  addEventListener("resize", () => requestAnimationFrame(fitCombo));
  function renderPictures(p) {
    const b = $("choice-photos-box");
    if (b) {
      swapOut(b, picturesHtml(p));
      wireChoices(p);
    }
  }
  function wireChoices(p) {
    const d = choiceDraft,
      box = $("choices-box"),
      pics = $("choice-photos-box");
    if (box && !box.hidden) {
      box.oninput = (e) => {
        const r = e.target.closest(".choice-row");
        if (!r || e.target.classList.contains("choice-onbox")) return;
        e.stopPropagation();
        const i = Number(r.dataset.i),
          a = r.querySelector(".choice-a").value,
          b = r.querySelector(".choice-b")?.value;
        if (r.dataset.list === "flavours") d.flavours[i] = a;
        else if (r.dataset.list === "varieties") Object.assign(d.varieties[i], { name: a, chip: b });
        else if (/^mix/.test(r.dataset.list)) d[r.dataset.list][i].name = a;
        else Object.assign(d.addins[i], { name: a, extra: b === "" ? null : Number(b) });
      };
      box.onchange = (e) => {
        if (e.target.id === "combo-on") {
          d.combo = e.target.checked;
          renderChoices(p);
          comboPrices();
          return;
        }
        if (e.target.dataset?.comboId !== undefined) {
          const id = e.target.dataset.comboId;
          d.comboOff = e.target.checked ? d.comboOff.filter((x) => x !== id) : [...d.comboOff, id];
          e.target.closest(".combo-row")?.classList.toggle("is-off", !e.target.checked);
          const h = $("choices-box").querySelector("h4 .combo-count");
          if (h) {
            const all = $("choices-box").querySelectorAll("[data-combo-id]");
            h.textContent = [...all].filter((x) => x.checked).length + " / " + all.length;
          }
          renderPictures(p);
          return;
        }
        if (e.target.id === "mixed-on") {
          d.mixed = e.target.checked;
          return;
        }
        if (e.target.id === "mix-on") {
          d.mixOn = e.target.checked;
          if (!d.mixOn && !d.addins.length)
            d.addins = [
              { name: "Nuts", key: "nuts", extra: null },
              { name: "Fruit & Nuts", key: "fruit", extra: null },
            ];
          renderChoices(p);
          return;
        }
        const r = e.target.closest(".choice-row");
        if (!r) return;
        e.stopPropagation();
        if (e.target.classList.contains("choice-onbox")) {
          const item = d[r.dataset.list][Number(r.dataset.i)];
          if (e.target.checked) delete item.off;
          else item.off = true;
          r.classList.toggle("is-off", !e.target.checked);
          if (/^mix/.test(r.dataset.list)) renderChoices(p);
          return;
        }
        settleChoiceKeys();
        renderPictures(p);
      };
      box.onclick = (e) => {
        const pair = e.target.closest(".mix-pair");
        if (pair) {
          const v = d.mixFlavours[Number(pair.dataset.i)],
            b = pair.dataset.base,
            off = new Set(v.offBases || []);
          if (off.has(b)) off.delete(b);
          else {
            const on = d.mixBases.filter((x) => !x.off && x.name.trim() && !off.has(x.name.trim()));
            if (on.length <= 1) {
              toast("Each flavour needs at least one brownie.");
              return;
            }
            off.add(b);
          }
          v.offBases = [...off];
          if (!v.offBases.length) delete v.offBases;
          renderChoices(p);
          return;
        }
        if (e.target.closest(".assorted-reset")) {
          d.mixFlavours = assortedStart(null, "flavours");
          d.mixBases = assortedStart(null, "bases");
          renderChoices(p);
          toast("Back to the list from Settings. Save the product to keep it.");
          return;
        }
        const add = e.target.closest(".choice-add"),
          rm = e.target.closest(".choice-remove");
        if (add) {
          const l = add.dataset.list;
          if (/^mix/.test(l)) d[l].push({ name: "" });
          else if (l === "flavours") d.flavours.push("");
          else if (l === "varieties") {
            if (!d.varieties.length) d.varieties.push({ name: ($("f-name")?.value || "").trim() || "Original", chip: "Original", key: "" });
            d.varieties.push({ name: "", chip: "", key: "" });
          } else d.addins.push({ name: "", key: "", extra: null });
          renderChoices(p);
          const rows = $("choices-box").querySelectorAll(`.choice-row[data-list="${l}"]`);
          rows[rows.length - 1]?.querySelector(".choice-a").focus();
        } else if (rm) {
          const r = rm.closest(".choice-row");
          d[r.dataset.list].splice(Number(r.dataset.i), 1);
          if (r.dataset.list === "varieties" && d.varieties.length === 1) d.varieties = [];
          settleChoiceKeys();
          renderChoices(p);
        }
      };
    }
    if (pics && !pics.hidden) {
      pics.querySelectorAll("[data-mode]").forEach(
        (b) =>
          (b.onclick = () => {
            d.mode = b.dataset.mode;
            renderPictures(p);
          }),
      );
      pics.querySelectorAll(".choice-photo").forEach((c) => {
        const k = c.dataset.key,
          img = c.querySelector("img"),
          reset = c.querySelector(".choice-photo-reset"),
          file = c.querySelector("input[type=file]"),
          map = d.mode;
        file.onchange = async () => {
          const pick = file.files[0];
          if (!pick) return;
          uploadBusy = true;
          $("save-button").disabled = true;
          $("form-error").textContent = "Uploading your image…";
          try {
            const f = new FormData();
            f.append("file", pick);
            const r = await fetch("/api/admin/upload", { method: "POST", body: f, signal: AbortSignal.timeout(60000) }),
              res = await r.json();
            if (!r.ok) throw Error(res.error);
            if (!res.type.startsWith("image/")) throw Error("Choose a PNG, JPEG or WebP image.");
            d[map][k] = res.url;
            img.src = res.url;
            reset.disabled = false;
            $("form-error").textContent = "";
            toast("Image ready. Save the product to publish it.");
          } catch (e) {
            $("form-error").textContent = e.message;
          } finally {
            uploadBusy = false;
            $("save-button").disabled = false;
            file.value = "";
          }
        };
        reset.onclick = () => {
          delete d[map][k];
          renderPictures(p);
        };
      });
    }
    wireQuantity(p);
    wireCorners(p);
    fitChoiceNames();
  }
  /* Each name line stays on one line: the font steps down 0.5px at a time (not below 10px) until it fits. */
  function fitChoiceNames() {
    requestAnimationFrame(() =>
      document.querySelectorAll(".choice-photo .fit-line,.box-choice .fit-line").forEach((e) => {
        e.style.fontSize = "";
        let size = parseFloat(getComputedStyle(e).fontSize);
        while (e.scrollWidth > e.clientWidth + 0.5 && size > 10) {
          size -= 0.5;
          e.style.fontSize = size + "px";
        }
      }),
    );
  }
  window.addEventListener("resize", () => {
    if (document.querySelector(".choice-photo")) fitChoiceNames();
  });
  /* Photo editor: every image chosen for upload in the Studio opens here first (frame, zoom, position, turn, straighten),
   and an Edit Photo button brings an image already in place back into it. The result goes on to the usual upload as a WebP. */
  const photoFrames = [
    ["original", "Original", 0],
    ["square", "Square", 1],
    ["wide", "4:3", 4 / 3],
    ["tall", "3:4", 3 / 4],
    ["banner", "16:9", 16 / 9],
  ];
  let photoEditing = null;
  function photoEditor() {
    let d = $("photo-editor");
    if (d) return d;
    d = document.createElement("dialog");
    d.id = "photo-editor";
    d.className = "photo-editor";
    d.setAttribute("aria-labelledby", "pe-title");
    const turn = (dir, name) =>
      `<button type="button" class="secondary pe-turn" data-pe="turn" data-by="${dir}" aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dir < 0 ? '<path d="M3 4v6h6"/><path d="M3.5 10A8.5 8.5 0 1 1 6 16.5"/>' : '<path d="M21 4v6h-6"/><path d="M20.5 10A8.5 8.5 0 1 0 18 16.5"/>'}</svg></button>`;
    const zoomBtn = (dir, name) =>
      `<button type="button" class="secondary pe-turn" data-pe="zoom" data-by="${dir}" aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6${dir > 0 ? "M11 8v6" : ""}"/></svg></button>`;
    d.innerHTML = `<div class="pe-head"><h2 id="pe-title">Edit Photo</h2><button type="button" class="icon pe-close" data-pe="cancel" aria-label="Close">${studioIcon("close")}</button></div>
    <div class="pe-stage" id="pe-stage"><canvas id="pe-canvas"></canvas></div><p class="field-note pe-hint">Drag to move. Pinch or scroll to zoom.</p>
    <div class="pe-field"><label>Frame</label><div class="seg" id="pe-frames" role="group" aria-label="Frame">${photoFrames.map(([id, name]) => `<button type="button" data-pe="frame" data-frame="${id}"><span class="fit-line">${name}</span></button>`).join("")}</div></div>
    <div class="pe-field pe-row"><label for="pe-zoom">Zoom</label><div class="pe-slide">${zoomBtn(-1, "Zoom Out")}${zoomBtn(1, "Zoom In")}<input id="pe-zoom" type="range" min="1" max="4" step="0.01" value="1"><output id="pe-zoom-out">100%</output></div></div>
    <div class="pe-field pe-row"><label for="pe-angle">Rotate</label><div class="pe-slide">${turn(-1, "Turn Left")}${turn(1, "Turn Right")}<input id="pe-angle" type="range" min="-45" max="45" step="0.5" value="0"><output id="pe-angle-out">0°</output></div></div>
    <div class="pe-actions"><button type="button" class="secondary" data-pe="reset">Reset</button><button type="button" class="secondary" data-pe="cancel">Cancel</button><button type="button" class="primary" data-pe="done">Use Photo</button></div>`;
    document.body.append(d);
    const c = $("pe-canvas"),
      pts = new Map();
    let drag = null,
      pinch = 0;
    d.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pe]");
      if (!b || !photoEditing) return;
      const t = photoEditing,
        act = b.dataset.pe;
      if (act === "cancel") photoClose(null);
      else if (act === "done") photoFinish();
      else if (act === "reset") {
        Object.assign(t, { turn: 0, angle: 0, zoom: 1, px: 0, py: 0, frame: t.start });
        photoLayout();
      } else if (act === "zoom") {
        const z = $("pe-zoom");
        z.value = Math.min(4, Math.max(1, Number(z.value) + Number(b.dataset.by) * 0.1));
        z.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (act === "turn") {
        t.turn = (t.turn + Number(b.dataset.by) + 4) % 4;
        t.px = t.py = 0;
        photoLayout();
      } else if (act === "frame") {
        t.frame = b.dataset.frame;
        photoLayout();
      }
    });
    d.addEventListener("cancel", (e) => {
      e.preventDefault();
      photoClose(null);
    });
    $("pe-zoom").oninput = (e) => {
      photoEditing.zoom = Number(e.target.value);
      photoDraw();
    };
    $("pe-angle").oninput = (e) => {
      photoEditing.angle = Number(e.target.value);
      photoDraw();
    };
    c.addEventListener("pointerdown", (e) => {
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) drag = [e.clientX, e.clientY];
      else {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
    });
    c.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId) || !photoEditing) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const t = photoEditing;
      if (pts.size > 1) {
        const [a, b] = [...pts.values()],
          dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) {
          t.zoom = Math.min(4, Math.max(1, (t.zoom * dist) / pinch));
          $("pe-zoom").value = t.zoom;
        }
        pinch = dist;
        photoDraw();
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag[0],
        dy = e.clientY - drag[1];
      drag = [e.clientX, e.clientY];
      const a = -photoAngle(t),
        s = photoScale(t);
      t.px -= (dx * Math.cos(a) - dy * Math.sin(a)) / s;
      t.py -= (dx * Math.sin(a) + dy * Math.cos(a)) / s;
      photoDraw();
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      drag = pts.size === 1 ? [...pts.values()][0] : null;
      pinch = 0;
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener(
      "wheel",
      (e) => {
        if (!photoEditing) return;
        e.preventDefault();
        const t = photoEditing;
        t.zoom = Math.min(4, Math.max(1, t.zoom * Math.exp(-e.deltaY / 500)));
        $("pe-zoom").value = t.zoom;
        photoDraw();
      },
      { passive: false },
    );
    addEventListener("resize", () => {
      if (photoEditing) photoLayout();
    });
    return d;
  }
  const photoAngle = (t) => ((t.turn * 90 + t.angle) * Math.PI) / 180;
  /* The frame's shape in the photo's own pixels: Original follows the photo (turned), the rest are fixed shapes. */
  function photoAspect(t) {
    const r = photoFrames.find((f) => f[0] === t.frame)[2];
    if (r) return r;
    const w = t.img.naturalWidth,
      h = t.img.naturalHeight;
    return t.turn % 2 ? h / w : w / h;
  }
  /* Smallest scale at which the turned photo still covers the whole frame, times the zoom. */
  function photoScale(t) {
    const a = photoAngle(t),
      cs = Math.abs(Math.cos(a)),
      sn = Math.abs(Math.sin(a)),
      w = t.img.naturalWidth,
      h = t.img.naturalHeight;
    return Math.max((t.fw * cs + t.fh * sn) / w, (t.fw * sn + t.fh * cs) / h) * t.zoom;
  }
  function photoClamp(t, s) {
    const a = photoAngle(t),
      cs = Math.abs(Math.cos(a)),
      sn = Math.abs(Math.sin(a)),
      ex = Math.max(0, t.img.naturalWidth / 2 - (t.fw * cs + t.fh * sn) / 2 / s),
      ey = Math.max(0, t.img.naturalHeight / 2 - (t.fw * sn + t.fh * cs) / 2 / s);
    t.px = Math.max(-ex, Math.min(ex, t.px));
    t.py = Math.max(-ey, Math.min(ey, t.py));
  }
  function photoPaint(ctx, t, w, h, s) {
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(photoAngle(t));
    ctx.scale(s, s);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(t.img, -t.img.naturalWidth / 2 - t.px, -t.img.naturalHeight / 2 - t.py);
    ctx.restore();
  }
  function photoLayout() {
    const t = photoEditing,
      stage = $("pe-stage"),
      c = $("pe-canvas"),
      ratio = photoAspect(t),
      pad = parseFloat(getComputedStyle(stage).paddingLeft) * 2,
      room = stage.clientWidth - pad,
      dlg = $("photo-editor"),
      dcs = getComputedStyle(dlg),
      other =
        [...dlg.children]
          .filter((x) => x !== stage)
          .reduce((n, x) => {
            const cs = getComputedStyle(x);
            return n + x.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
          }, 0) +
        parseFloat(dcs.paddingTop) +
        parseFloat(dcs.paddingBottom) +
        parseFloat(dcs.borderTopWidth) * 2,
      maxH = Math.max(140, Math.min(460, innerHeight - (innerWidth <= 700 ? 8 : 40) - other - pad));
    /* the photo area keeps one height whatever the frame, so the editor never jumps */ stage.style.height = Math.round(maxH + pad) + "px";
    let w = room,
      h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    t.fw = Math.round(w);
    t.fh = Math.round(h);
    const dpr = devicePixelRatio || 1;
    c.width = Math.round(t.fw * dpr);
    c.height = Math.round(t.fh * dpr);
    c.style.width = t.fw + "px";
    c.style.height = t.fh + "px";
    $("pe-zoom").value = t.zoom;
    $("pe-angle").value = t.angle;
    document.querySelectorAll("#pe-frames [data-frame]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.frame === t.frame)));
    fitLines($("pe-frames"));
    photoDraw();
  }
  function photoDraw() {
    const t = photoEditing;
    if (!t) return;
    const c = $("pe-canvas"),
      s = photoScale(t);
    photoClamp(t, s);
    const dpr = c.width / t.fw,
      ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    photoPaint(ctx, t, t.fw, t.fh, s);
    $("pe-zoom-out").textContent = Math.round(t.zoom * 100) + "%";
    $("pe-angle-out").textContent = (t.angle > 0 ? "+" : "") + t.angle + "°";
  }
  /* Full quality out: one photo pixel per output pixel at the frame's size, the longest side kept within 2400px. */
  function photoFinish() {
    const t = photoEditing,
      s = photoScale(t),
      k = Math.min(1 / s, 2400 / Math.max(t.fw, t.fh)),
      w = Math.round(t.fw * k),
      h = Math.round(t.fh * k),
      out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    photoPaint(out.getContext("2d"), t, w, h, s * k);
    out.toBlob(
      (blob) => {
        if (!blob) {
          photoClose(t.file);
          return;
        }
        photoClose(new File([blob], (t.file.name || "photo").replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" }));
      },
      "image/webp",
      0.92,
    );
  }
  function photoClose(result) {
    const t = photoEditing;
    photoEditing = null;
    $("photo-editor")?.close();
    URL.revokeObjectURL(t?.url || "");
    t?.done(result);
  }
  function photoEdit(file, frame = "original") {
    return new Promise((done) => {
      const d = photoEditor(),
        url = URL.createObjectURL(file),
        img = new Image();
      img.onload = () => {
        photoEditing = { file, url, img, done, turn: 0, angle: 0, zoom: 1, px: 0, py: 0, frame, start: frame };
        d.showModal();
        requestAnimationFrame(photoLayout);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        done(file);
      };
      img.src = url;
    });
  }
  /* Any image picked for upload goes through the editor; the edited photo is handed back to the same picker. */
  const photoHandOver = (input, file) => {
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dataset.edited = "1";
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  document.addEventListener(
    "change",
    (e) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "file" || !/image/.test(input.accept || "") || !input.files?.[0]) return;
      if (input.dataset.edited) {
        delete input.dataset.edited;
        return;
      }
      e.stopImmediatePropagation();
      photoEdit(input.files[0], input.dataset.frame || "original").then((out) => (out ? photoHandOver(input, out) : (input.value = "")));
    },
    true,
  );
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-photo-edit]");
    if (!b) return;
    e.preventDefault();
    const scope = b.closest("[data-photo-scope]"),
      img = scope?.querySelector("img"),
      input = scope?.querySelector("input[type=file]");
    if (!img?.src || !input) return;
    try {
      const r = await fetch(img.src);
      if (!r.ok) throw Error();
      const blob = await r.blob(),
        out = await photoEdit(new File([blob], "photo." + (blob.type.split("/")[1] || "webp"), { type: blob.type }));
      if (out) photoHandOver(input, out);
    } catch {
      toast("This photo could not be opened for editing.");
    }
  });
  async function uploadPhoto() {
    const file = $("photo-file").files[0];
    if (!file) return;
    uploadBusy = true;
    $("save-button").disabled = true;
    $("form-error").textContent = "Uploading your image…";
    try {
      const f = new FormData();
      f.append("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body: f, signal: AbortSignal.timeout(60000) }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (!d.type.startsWith("image/")) throw Error("Choose a PNG, JPEG or WebP image.");
      $("f-photo").value = d.url;
      $("photo-preview").src = d.url;
      $("form-error").textContent = "";
      toast("Image ready. Save the product to publish it.");
    } catch (e) {
      $("form-error").textContent = e.message;
    } finally {
      uploadBusy = false;
      $("save-button").disabled = false;
    }
  }
  return { productForm, busy: () => uploadBusy };
}
