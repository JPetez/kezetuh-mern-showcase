/* Phone-width text fitting for the storefront.
   A sentence that spills onto a second line is set smaller until it fits on
   one. Text too long for that is a paragraph: it is set to fill its box edge
   to edge, with the size nudged so the last line is full as well. */
(() => {
  const selector = 'h2,h3,h4,p,label,small,.handnote,.ribbon,.pack-note,.cart-meta,.menu-footnote,.checkout-note,.stage-bottom span,.stage-top span,.section-heading p,.listing-heading p';
  const skip = 'input,select,textarea,div,p,svg,img';
  const phone = matchMedia('(max-width:700px)');
  const styles = ['fontSize', 'textAlign', 'textAlignLast', 'textWrap'];

  /* A box whose middle sits inside the current line belongs to it, whatever
     its font size; tight headings overlap a little from line to line. */
  function lineWidths(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    const lines = [];
    let bottom = -Infinity;
    for (const rect of [...range.getClientRects()].filter(rect => rect.width > 1).sort((a, b) => a.top - b.top)) {
      if ((rect.top + rect.bottom) / 2 >= bottom - 1) lines.push({ left: rect.left, right: rect.right });
      else {
        const line = lines.at(-1);
        line.left = Math.min(line.left, rect.left);
        line.right = Math.max(line.right, rect.right);
      }
      bottom = Math.max(bottom, rect.bottom);
    }
    return lines.map(line => line.right - line.left);
  }

  /* The big page heading keeps exactly the lines it was written with, at any
     width: it is set smaller if a line would otherwise spill over. */
  function fitHeading() {
    document.querySelectorAll('h1').forEach(heading => {
      heading.style.fontSize = '';
      if (!heading.offsetParent) return;
      const wanted = heading.querySelectorAll('br').length + 1;
      const base = parseFloat(getComputedStyle(heading).fontSize);
      for (let size = base; size >= base * 0.7 && lineWidths(heading).length > wanted; size -= 1) heading.style.fontSize = (size - 1) + 'px';
    });
  }

  /* A product name in a menu card stays on one line at any width, so every card in a row is the same height. */
  function fitNames() {
    document.querySelectorAll('.product h3, .product h4').forEach(name => {
      if (name.dataset.named) { name.style.fontSize = ''; delete name.dataset.named; }
      if (phone.matches || !name.offsetParent || lineWidths(name).length < 2) return;
      const base = parseFloat(getComputedStyle(name).fontSize);
      name.dataset.named = '1';
      for (let size = base - 0.5; size >= base * 0.72 && lineWidths(name).length > 1; size -= 0.5) name.style.fontSize = size + 'px';
    });
  }

  function fit() {
    document.documentElement.classList.add('kz-fitting');
    fitHeading();
    fitNames();
    document.querySelectorAll(selector).forEach(element => {
      if (element.dataset.fitted) {
        for (const name of styles) element.style[name] = '';
        delete element.dataset.fitted;
      }
      if (element.closest('.offer-banner.free-d,.offer-banner.free-p')) return;
      if (!phone.matches || !element.offsetParent || element.closest('.ticker,dialog:not([open])') || element.querySelector(skip)) return;
      /* Lines broken on purpose with a visible <br> are left exactly as written. */
      if ([...element.querySelectorAll('br')].some(br => getComputedStyle(br).display !== 'none')) return;
      if (lineWidths(element).length < 2) return;
      const base = parseFloat(getComputedStyle(element).fontSize);
      element.dataset.fitted = '1';
      if (lineWidths(element).length === 2) {
        for (let size = base - 0.5; size >= Math.max(10, base * 0.72); size -= 0.5) {
          element.style.fontSize = size + 'px';
          if (lineWidths(element).length === 1) return;
        }
      }
      /* A paragraph fills its box edge to edge only when that needs little extra
         space between words; otherwise its lines are evened out instead. */
      const style = getComputedStyle(element);
      const box = (element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) || element.parentElement.clientWidth;
      const words = element.textContent.trim().split(/\s+/).length;
      let pick = null;
      for (let size = base; size >= Math.max(10, base - 1); size -= 0.25) {
        element.style.fontSize = size + 'px';
        const now = lineWidths(element);
        if (now.length < 2) break;
        const gaps = Math.max(1, (words - now.length) / now.length);
        const slack = width => (box - width) / gaps <= size * 0.18;
        const body = slack(Math.min(...now.slice(0, -1)));
        if (body && slack(now.at(-1))) { pick = { size, last: true }; break; }
        if (body && !pick) pick = { size, last: false };
      }
      element.style.fontSize = !pick || pick.size === base ? '' : pick.size + 'px';
      if (pick) {
        element.style.textAlign = 'justify';
        if (pick.last) element.style.textAlignLast = 'justify';
      } else element.style.textWrap = 'pretty';
    });
    void document.documentElement.offsetWidth;
    document.documentElement.classList.remove('kz-fitting');
  }

  let frame = 0;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; fit(); }); };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('load', schedule);
  if (document.fonts?.ready) document.fonts.ready.then(schedule);
  schedule();
})();
