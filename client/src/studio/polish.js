/* The live Studio's finishing touches after every redraw, moved over line for line: one-line labels and
   sentences set slightly smaller instead of wrapping, buttons in a row sharing one size, figures sized to fit
   their cards, chip rows that never scroll sideways. They work on the page as drawn, so React draws first
   and these run straight after, before the page is shown. */
const studioNumberStyles = new WeakMap();
function studioFitNumbers(root = document) {
  const selectors = [".metric strong", ".balance", ".totals-grid b", ".stall-totals b", ".trend-row strong", ".bar-row strong", ".fit-number"].join(
    ",",
  );
  root.querySelectorAll(selectors).forEach((element) => {
    if (!element.getClientRects().length) return;
    if (element.parentElement.closest(".fit-number")) return;

    const previous = studioNumberStyles.get(element);
    if (previous) {
      for (const [property, value] of Object.entries(previous.styles)) {
        element.style.setProperty(property, value);
      }
      if (previous.tabindex === null) element.removeAttribute("tabindex");
      else element.setAttribute("tabindex", previous.tabindex);
      studioNumberStyles.delete(element);
    }

    element.classList.add("fit-number");
    element.removeAttribute("data-size");
    const computed = getComputedStyle(element);
    const base = parseFloat(computed.fontSize);
    const parent = element.parentElement;
    const style = getComputedStyle(parent);
    let available = parent.clientWidth - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0);
    if (parent.matches(".trend-row,.bar-row")) available *= 0.45;
    if (available <= 0) return;

    studioNumberStyles.set(element, {
      styles: Object.fromEntries(["display", "max-width", "overflow-x"].map((property) => [property, element.style.getPropertyValue(property)])),
      tabindex: element.getAttribute("tabindex"),
    });
    if (computed.display === "inline") element.style.display = "inline-block";
    element.style.maxWidth = `${available}px`;
    const steps = [36, 28, 20, 16, 14, 12].filter((size) => size <= base);
    for (const size of steps) {
      element.dataset.size = String(size);
      if (element.scrollWidth <= available) break;
    }

    // Exceptional figures remain fully readable at the minimum type size.
    if (element.scrollWidth > available) {
      element.style.overflowX = "auto";
      element.tabIndex = 0;
    }
  });
}

/* Shrinks a row of filter chips, one step at a time, until it no longer
 scrolls sideways. Rows that already fit are left at the normal size; a row
 that cannot fit at a readable size becomes two even rows instead. */
function studioFitChips() {
  document.querySelectorAll(".filters").forEach((row) => {
    row.removeAttribute("data-wrap");
    for (const name of ["--chip-font", "--chip-pad", "--chip-cols"]) row.style.removeProperty(name);
    const size = (font, pad) => {
      row.style.setProperty("--chip-font", font + "px");
      row.style.setProperty("--chip-pad", pad + "px");
    };
    for (const [font, pad] of [
      [13, 10],
      [12, 8],
      [11, 6],
    ]) {
      if (row.scrollWidth <= row.clientWidth) return;
      size(font, pad);
    }
    if (row.scrollWidth <= row.clientWidth) return;
    size(12, 4);
    row.style.setProperty("--chip-cols", Math.ceil(row.children.length / 2));
    row.setAttribute("data-wrap", "");
  });
}

/* A short line that spills onto a second line is set slightly smaller so it
 fits on one. Longer text keeps its size and wraps (see text-wrap above). */
const studioLineSelector =
  ":is(.workspace > header, #main, #form-fields) :is(h1,h2,h3,p,small,label,summary,.label,.muted,.field-note,.hint,.warning)";
function studioLineWidths(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  /* A box whose middle sits inside the current line belongs to it, whatever
   its font size; tight headings overlap a little from line to line. */
  const lines = [];
  let bottom = -Infinity;
  for (const rect of [...range.getClientRects()].filter((rect) => rect.width > 1).sort((a, b) => a.top - b.top)) {
    if ((rect.top + rect.bottom) / 2 >= bottom - 1) lines.push({ left: rect.left, right: rect.right });
    else {
      const line = lines.at(-1);
      line.left = Math.min(line.left, rect.left);
      line.right = Math.max(line.right, rect.right);
    }
    bottom = Math.max(bottom, rect.bottom);
  }
  return lines.map((line) => line.right - line.left);
}
function studioFitLines() {
  const phone = typeof matchMedia === "function" && matchMedia("(max-width:767px)").matches;
  document.querySelectorAll(studioLineSelector).forEach((element) => {
    if (element.dataset.fitted) {
      for (const name of ["fontSize", "textWrap", "textAlign", "textAlignLast"]) element.style[name] = "";
      delete element.dataset.fitted;
    }
    if (!element.offsetParent || element.querySelector("input,select,textarea,button,div,p,br,svg")) return;
    let lines = studioLineWidths(element);
    if (lines.length < 2) return;
    const base = parseFloat(getComputedStyle(element).fontSize);
    /* A sentence on two lines: set it smaller until it fits on one. Phones go
     further than wide screens, where a second line costs little. */
    if (lines.length === 2) {
      const floor = phone ? Math.max(10, base * 0.72) : Math.max(11, base - 3);
      for (let size = base - 0.5; size >= floor; size -= 0.5) {
        element.style.fontSize = size + "px";
        if (studioLineWidths(element).length === 1) {
          element.dataset.fitted = "1";
          return;
        }
      }
      element.style.fontSize = "";
    }
    /* A paragraph on a phone fills its box edge to edge; the size is nudged
     so the last line is full as well. */
    if (phone) {
      /* A paragraph fills its box edge to edge only when that needs little extra
       space between words; otherwise its lines are evened out instead. */
      const style = getComputedStyle(element);
      const box = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) || element.parentElement.clientWidth;
      const words = element.textContent.trim().split(/\s+/).length;
      let pick = null;
      for (let size = base; size >= Math.max(10, base - 1); size -= 0.25) {
        element.style.fontSize = size + "px";
        const now = studioLineWidths(element);
        if (now.length < 2) break;
        const gaps = Math.max(1, (words - now.length) / now.length);
        const slack = (width) => (box - width) / gaps <= size * 0.18;
        const body = slack(Math.min(...now.slice(0, -1)));
        if (body && slack(now.at(-1))) {
          pick = { size, last: true };
          break;
        }
        if (body && !pick) pick = { size, last: false };
      }
      element.style.fontSize = !pick || pick.size === base ? "" : pick.size + "px";
      if (pick) {
        element.style.textAlign = "justify";
        if (pick.last) element.style.textAlignLast = "justify";
      } else element.style.textWrap = "pretty";
      element.dataset.fitted = "1";
      return;
    }
    /* Wide screens: no lone stub on the last line (pretty keeps the lines full width; balance would shorten them all). */
    lines = studioLineWidths(element);
    if (lines.at(-1) < Math.max(...lines) * 0.3) {
      element.style.textWrap = "pretty";
      element.dataset.fitted = "1";
    }
  });
}

/* A button whose label wraps or runs into its edges is set smaller, one step
 at a time, so the label sits on one line with clear space either side. */
const studioButtonSelector =
  ":is(.workspace > header, #main, #form-fields, .dialog-actions) :is(.primary,.secondary,.danger,.ghost,.small):not(.icon)";
/* True when the label is on one line with at least 6px clear on each side. */
function studioButtonFits(control) {
  const lines = studioLineWidths(control);
  return lines.length < 2 && (lines[0] || 0) <= control.clientWidth - 12;
}
function studioFitButtons() {
  document.querySelectorAll(studioButtonSelector).forEach((control) => {
    if (control.dataset.fitted) {
      for (const name of ["fontSize", "paddingInline", "whiteSpace"]) control.style[name] = "";
      delete control.dataset.fitted;
    }
    if (!control.offsetParent || control.closest(".filters")) return;
    if (studioButtonFits(control)) return;
    control.dataset.fitted = "1";
    control.style.whiteSpace = "nowrap";
    for (const [font, pad] of [
      [13, 8],
      [12, 6],
      [11, 6],
      [10.5, 6],
    ]) {
      control.style.fontSize = font + "px";
      control.style.paddingInline = pad + "px";
      if (studioButtonFits(control)) return;
    }
    /* Too long for one line even when small: wrap at a readable size instead. */
    control.style.whiteSpace = "";
    control.style.fontSize = "12px";
    control.style.paddingInline = "8px";
  });
  /* Buttons that share a row share the smallest size any of them needed. */
  const rows = new Set(
    [...document.querySelectorAll(studioButtonSelector)].filter((control) => control.dataset.fitted).map((control) => control.parentElement),
  );
  rows.forEach((row) => {
    const controls = [...row.children].filter((control) => control.matches(studioButtonSelector));
    const smallest = controls
      .filter((control) => control.dataset.fitted)
      .reduce((a, b) => (parseFloat(a.style.fontSize) <= parseFloat(b.style.fontSize) ? a : b));
    controls.forEach((control) => {
      control.dataset.fitted = "1";
      for (const name of ["fontSize", "paddingInline", "whiteSpace"]) control.style[name] = smallest.style[name];
    });
  });
}

/* Cards in one row of figures keep matching label and note sizes. */
function studioMatchMetrics() {
  document.querySelectorAll(".metrics").forEach((row) => {
    for (const part of [".label", "small"]) {
      const items = [...row.querySelectorAll(".metric > " + part)];
      const sizes = items.filter((item) => item.style.fontSize).map((item) => parseFloat(item.style.fontSize));
      if (!sizes.length) continue;
      items.forEach((item) => {
        item.style.fontSize = Math.min(...sizes) + "px";
        item.dataset.fitted = "1";
        /* The size just changed, so never stretch here: wrapped notes are evened out. */
        item.style.textAlign = item.style.textAlignLast = "";
        item.style.textWrap = studioLineWidths(item).length > 1 ? "balance" : "";
      });
    }
  });
}

/* Rows of one list keep one text size: the smallest any single-line row needed. */
function studioMatchRows() {
  document.querySelectorAll(".timeline").forEach((list) => {
    const rows = [...list.querySelectorAll("p")].filter((row) => !row.style.textAlign && !row.style.textWrap);
    const sizes = rows.filter((row) => row.style.fontSize).map((row) => parseFloat(row.style.fontSize));
    if (!sizes.length) return;
    rows.forEach((row) => {
      row.style.fontSize = Math.min(...sizes) + "px";
      row.dataset.fitted = "1";
    });
  });
}

function studioPolishContent() {
  studioFitChips();
  studioFitButtons();
  studioFitLines();
  studioMatchMetrics();
  studioMatchRows();
  const main = document.getElementById("main");
  main.setAttribute("aria-busy", String(!!main.querySelector("[data-studio-skeleton]")));


  studioFitNumbers();
}
export { studioPolishContent as polish };
