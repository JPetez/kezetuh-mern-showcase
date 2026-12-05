/* Custom amounts: one set of rules shared by the storefront, the Studio and
   the server. A custom amount is priced at the per-gram (or per-piece) rate of
   the nearest listed size at or below it, and is recorded as that size scaled
   up, so 750 g is 1.5 x the 500 g size.

   A product sold by weight may also carry a piece weight (set by the owner in
   the product form). A customer can then ask for a number of pieces; that is
   turned into grams and priced the same way. */
(function (root) {
  /* "250 g" -> 250 g, "1 kg" -> 1000 g, "Pack of 6" -> 6 pieces, "Dozen" -> 12. */
  function amount(label) {
    const text = String(label).toLowerCase();
    let match;
    if ((match = text.match(/(\d+(?:\.\d+)?)\s*kg\b/))) return { unit: 'g', amount: Number(match[1]) * 1000 };
    if ((match = text.match(/(\d+(?:\.\d+)?)\s*g\b/))) return { unit: 'g', amount: Number(match[1]) };
    if (/dozen/.test(text)) return { unit: 'piece', amount: 12 };
    if ((match = text.match(/pack of\s*(\d+)/))) return { unit: 'piece', amount: Number(match[1]) };
    if ((match = text.match(/(\d+)\s*(?:pieces?|pcs?|bars?)\b/))) return { unit: 'piece', amount: Number(match[1]) };
    return null;
  }

  function label(unit, value) {
    if (unit === 'g') return value >= 1000 ? Math.round(value) / 1000 + ' kg' : Math.round(value) + ' g';
    return value + (value === 1 ? ' piece' : ' pieces');
  }

  /* Per-gram or per-piece rate of one listed size, for showing beside its price. */
  function rate(sizeLabel, price) {
    const size = amount(sizeLabel);
    if (!size || !size.amount || !(Number(price) > 0)) return null;
    return { unit: size.unit, value: Number(price) / size.amount };
  }

  /* The owner's piece weight in grams; brownies start from the box sizes on the menu (4, 8 and 16 pieces, 62.5 g each)
     until one is saved. A saved empty value (null) means not sold by the piece. */
  function pieceWeight(product) {
    if (product.pieceWeight === undefined) return product.group === 'brownies' ? 62.5 : 0;
    return Number(product.pieceWeight) || 0;
  }

  /* The limits for one product, or null when custom amounts do not apply:
     switched off, a single size, or sizes that are not weights or counts.
     `pieces` is present when a weight product has a piece weight. */
  function spec(product) {
    if (!product || product.custom === false || (product.custom == null && product.group === 'dream')) return null;
    /* The assorted box is built piece by piece to fill a listed box, so it has no custom amount. */
    if (root.KezetuhChoices?.isMix?.(product) || product.combo === true) return null;
    const sizes = product.sizes.map((text, index) => ({ index, price: Number(product.prices[index]), ...amount(text) }));
    if (sizes.length < 2 || sizes.some(size => !size.amount) || new Set(sizes.map(size => size.unit)).size !== 1) return null;
    sizes.sort((a, b) => a.amount - b.amount);
    const unit = sizes[0].unit, smallest = sizes[0].amount, largest = sizes.at(-1).amount;
    if (unit !== 'g') return { unit, sizes, step: 1, min: 1, max: largest * 4 };
    const limits = { unit, sizes, step: smallest < 100 ? 10 : 50, min: smallest, max: Math.max(largest * 3, 50000) };
    /* Chocolate is made as whole bars of 50, 100 and 200 g, so a custom weight goes up in 50 g steps, up to 5 kg. */
    if (chocolate(product)) Object.assign(limits, { step: 50, min: 50, max: 5000 });
    const weight = pieceWeight(product);
    if (weight > 0) {
      /* Piece orders start at a single piece, even below the smallest listed weight. */
      const min = 1, max = Math.floor(limits.max / weight + 1e-9);
      if (max >= min) limits.pieces = { weight, min, max };
    }
    return limits;
  }

  /* `byPieces` reads the value as a number of pieces of a weight product. */
  function quote(product, value, byPieces = false) {
    const limits = spec(product);
    if (!limits) throw Error('Custom amounts are not available for this product.');
    let wanted = Number(value), pieces = null;
    if (byPieces) {
      const range = limits.pieces;
      if (!range) throw Error('This product is not sold by the piece.');
      if (!Number.isInteger(wanted) || wanted < range.min || wanted > range.max) {
        throw Error('Choose between ' + range.min + ' and ' + range.max + ' pieces.');
      }
      pieces = wanted;
      wanted = pieces * range.weight;
    } else if (!Number.isFinite(wanted) || wanted < limits.min || wanted > limits.max ||
        Math.abs(wanted / limits.step - Math.round(wanted / limits.step)) > 1e-9) {
      throw Error('Choose between ' + label(limits.unit, limits.min) + ' and ' + label(limits.unit, limits.max) +
        (limits.step > 1 ? ', in steps of ' + label(limits.unit, limits.step) + '.' : '.'));
    }
    const base = [...limits.sizes].reverse().find(size => size.amount <= wanted + 1e-9) || limits.sizes[0];
    /* A custom amount never costs more than the next listed size up: 5 cupcakes are not dearer than a pack of 6. */
    const next = limits.sizes.find(size => size.amount > wanted + 1e-9);
    return {
      amount: Math.round(wanted * 100) / 100, unit: limits.unit, pieces, size: base.index, scale: wanted / base.amount,
      listed: pieces == null && base.amount === wanted, capped: !!next && Math.round(base.price / base.amount * wanted) > next.price, price: Math.min(Math.round(base.price / base.amount * wanted), next ? next.price : Infinity),
      label: pieces == null ? label(limits.unit, wanted) : label('piece', pieces) + ' · about ' + label('g', wanted),
      /* For a gram amount on a product with a piece weight: roughly how many pieces that is. */
      roughPieces: pieces == null && limits.pieces ? Math.round(wanted / limits.pieces.weight * 10) / 10 : null
    };
  }

  /* Brownies can also be ordered as one whole, uncut slab. Only the plain brownies (not the assorted box), and only in the
     listed 250 g, 500 g and 1 kg sizes: a slab is never a custom weight. With no size given, says whether the product offers slabs at all. */
  const slabWeights = [250, 500, 1000];
  function slab(product, size) {
    if (!product || product.group !== 'brownies' || product.slab === false || product.combo === true || root.KezetuhChoices?.isMix?.(product)) return false;
    const fits = text => { const a = amount(text); return !!a && a.unit === 'g' && slabWeights.includes(a.amount); };
    return size == null ? product.sizes.some(fits) : Number.isInteger(Number(size)) && fits(product.sizes[Number(size)] ?? '');
  }
  const slabLabel = text => text + ' · Whole Slab';

  /* Chocolate sold by weight (not the Bounty bars, which are sold by the bar). A weight is made of whole bars, largest first,
     or cast instead as a number of equal slabs (up to 20, none under 50 g). */
  const barWeights = [200, 100, 50];
  function chocolate(product) { return !!product && product.group === 'chocolates' && product.sizes.length > 0 && product.sizes.every(text => amount(text)?.unit === 'g'); }
  function barMix(grams) { let left = Math.round(Number(grams) || 0); return barWeights.map(weight => { const count = Math.floor(left / weight + 1e-9); left -= count * weight; return { grams: weight, count }; }).filter(bar => bar.count); }
  const barText = grams => { const mix = barMix(grams), count = mix.reduce((n, bar) => n + bar.count, 0); return count === 1 ? '1 bar' : mix.map(bar => bar.count + ' × ' + bar.grams + ' g').join(' + '); };
  const slabMax = grams => Math.max(1, Math.min(20, Math.floor((Number(grams) || 0) / 50)));
  const slabText = (grams, slabs) => { const n = Math.round(slabs); return n === 1 ? '1 slab' : n + ' slabs of ' + (Math.round(grams) % n ? 'about ' : '') + label('g', grams / n); };

  root.KezetuhCustom = { amount, label, rate, spec, quote, pieceWeight, slab, slabLabel, chocolate, barMix, barText, slabMax, slabText };
})(typeof globalThis !== 'undefined' ? globalThis : this);
