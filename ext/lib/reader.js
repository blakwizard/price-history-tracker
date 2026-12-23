// Reads one product from a page. Structured data first, then a reader made for the store, then stop.
// It never guesses: no price is better than a wrong price.
(function (root) {
  'use strict';
  const SYMBOLS = [['US$', 'USD'], ['CA$', 'CAD'], ['C$', 'CAD'], ['AU$', 'AUD'], ['A$', 'AUD'], ['R$', 'BRL'], ['S$', 'SGD'], ['MX$', 'MXN'], ['NT$', 'TWD'],
    ['₦', 'NGN'], ['£', 'GBP'], ['€', 'EUR'], ['₹', 'INR'], ['¥', 'JPY'], ['₫', 'VND'], ['฿', 'THB'], ['₱', 'PHP'], ['zł', 'PLN'], ['KSh', 'KES'], ['GH₵', 'GHS']];
  const NO_CENTS = new Set(['JPY', 'VND', 'IDR', 'KRW', 'UGX', 'XOF', 'XAF', 'NGN']);

  // Takes the FIRST amount in a text. "₦4,500 - ₦5,200" is 4500, never 45005200.
  function parseMoney(text, currency) {
    if (typeof text === 'number') return text > 0 && isFinite(text) ? text : null;
    const m = String(text == null ? '' : text).replace(/[\u00a0\u202f\u2009]/g, ' ').match(/\d(?:[\d.,'’]|\s(?=\d{3}(?!\d)))*/);
    if (!m) return null;
    let n = m[0].replace(/[\s'’]/g, '').replace(/[.,]+$/, '');
    const dot = n.lastIndexOf('.'), comma = n.lastIndexOf(',');
    if (dot > -1 && comma > -1) {
      const dec = dot > comma ? '.' : ',';
      n = n.split(dec === '.' ? ',' : '.').join('');
      if (dec === ',') n = n.replace(',', '.');
    } else if (dot > -1 || comma > -1) {
      const sep = dot > -1 ? '.' : ',';
      const parts = n.split(sep);
      const last = parts[parts.length - 1];
      const thousands = parts.length > 2 || (last.length === 3 && parts[0] !== '0' && parts[0].length <= 3);
      if (thousands) n = parts.join('');
      else n = parts.join('.');
      if (!thousands && last.length > 2 && NO_CENTS.has(currency)) return null;
    }
    const v = Number(n);
    return v > 0 && isFinite(v) ? v : null;
  }

  const CODES = /(?:^|[^A-Za-z])(USD|NGN|GBP|EUR|CAD|AUD|INR|JPY|SEK|PLN|BRL|MXN|SGD|AED|SAR|KES|GHS|ZAR|EGP|TRY|CHF|CNY|HKD|NZD|NOK|DKK|MYR|THB|IDR|PHP|VND|TWD|KRW|ILS|UGX|XOF|XAF|MAD)(?![A-Za-z])/;
  function currencyIn(text) {
    const t = String(text || '');
    const code = t.match(CODES); // "NGN75,499.00" and "NGN 75,499.00"
    if (code) return code[1];
    const hit = SYMBOLS.find(([s]) => t.includes(s));
    return hit ? hit[1] : null;
  }

  // Machine-written prices always use a dot for decimals ("1299.000" is 1299), so they skip parseMoney's guessing.
  function dataPrice(v) {
    if (typeof v === 'number') return v > 0 ? v : null;
    const s = String(v == null ? '' : v).trim();
    if (/^\d+(\.\d+)?$/.test(s)) { const n = Number(s); return n > 0 ? n : null; }
    return parseMoney(s);
  }

  const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const typed = (n, t) => arr(n && n['@type']).some(x => String(x).replace(/^.*\//, '') === t);
  const text = v => (typeof v === 'string' ? decode(v).replace(/\s+/g, ' ').trim() : '');
  function decode(s) {
    return s.replace(/&(amp|quot|#0?39|#x27|lt|gt|nbsp);/g, (_, e) => ({ amp: '&', quot: '"', '#39': "'", '#039': "'", '#x27': "'", lt: '<', gt: '>', nbsp: ' ' }[e]));
  }

  // Every Product the page describes about itself. Products inside lists (search results, "you may also like") are skipped.
  function ldProducts(doc) {
    const found = [];
    const visit = (n, depth) => {
      if (!n || typeof n !== 'object' || depth > 6) return;
      if (Array.isArray(n)) { n.forEach(x => visit(x, depth + 1)); return; }
      if (typed(n, 'ItemList') || typed(n, 'BreadcrumbList')) return;
      if (typed(n, 'Product') || typed(n, 'ProductGroup')) { found.push(n); return; }
      visit(n['@graph'], depth + 1); visit(n.mainEntity, depth + 1);
    };
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      let j = null;
      try { j = JSON.parse(s.textContent); } catch {
        try { j = JSON.parse(s.textContent.replace(/[\u0000-\u001f]+/g, ' ')); } catch { /* broken data: skip it */ }
      }
      visit(j, 0);
    }
    return found;
  }

  function stockOf(v) {
    const s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!s) return null;
    if (/(outofstock|soldout|discontinued|unavailable|notavailable)/.test(s)) return false;
    return true;
  }

  function offerOf(p) {
    const offers = arr(p.offers).flatMap(o => (o && o.offers && !o.price && !o.lowPrice ? arr(o.offers) : [o])).filter(Boolean);
    let first = null;
    for (const o of offers) {
      const spec = arr(o.priceSpecification).find(s => s && s.price != null) || {};
      const price = dataPrice(o.price != null ? o.price : o.lowPrice != null ? o.lowPrice : spec.price);
      if (!price) continue;
      const r = { price, currency: String(o.priceCurrency || spec.priceCurrency || '').toUpperCase() || null, inStock: stockOf(o.availability) };
      if (r.inStock !== false) return r;
      first = first || r;
    }
    return first;
  }

  function imageOf(v, base) {
    for (const i of arr(v)) {
      const u = typeof i === 'string' ? i : i && (i.contentUrl || i.url);
      const one = Array.isArray(u) ? u[0] : u;
      if (typeof one === 'string' && one) { try { const a = new URL(one, base); if (/^https?:$/.test(a.protocol)) return a.href.replace(/^http:/, 'https:'); } catch { /* skip */ } }
    }
    return null;
  }

  const words = s => new Set(text(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2));
  function alike(a, b) {
    const A = words(a), B = words(b);
    if (!A.size || !B.size) return false;
    let n = 0; for (const w of A) if (B.has(w)) n++;
    return n / Math.min(A.size, B.size) >= 0.6;
  }

  function fromStructured(doc, url) {
    const list = ldProducts(doc).flatMap(p => (typed(p, 'ProductGroup') && !p.offers
      ? arr(p.hasVariant).map(v => Object.assign({ image: p.image }, v, { name: v.name || p.name })) : [p]));
    const good = list.map(p => ({ p, o: offerOf(p) })).filter(x => x.o && text(x.p.name));
    if (!good.length) return null;
    let pick = good[0];
    if (good.length > 1) {
      const here = root.PHT.canonical(url);
      const urlOf = x => { const u = x.p.url || (arr(x.p.offers)[0] || {}).url; try { return u ? root.PHT.canonical(new URL(u, url).href) : null; } catch { return null; } };
      const h1 = mainHeading(doc);
      pick = good.find(x => urlOf(x) === here) || (h1 && good.find(x => alike(text(x.p.name), h1)));
      if (!pick) return null; // several products and none is clearly this page
    }
    return { title: text(pick.p.name), price: pick.o.price, currency: pick.o.currency, inStock: pick.o.inStock, image: imageOf(pick.p.image, url), via: 'data' };
  }

  function mainHeading(doc) {
    for (const h of doc.querySelectorAll('h1')) { const t = text(h.textContent); if (t) return t; }
    return '';
  }

  const q = (doc, sels) => { for (const s of sels) for (const e of doc.querySelectorAll(s)) { const t = text(e.textContent); if (t) return t; } return ''; };

  const READERS = {
    amazon(doc, store) {
      const title = q(doc, ['#productTitle', '#title']);
      if (!title) return null;
      const areas = ['#corePriceDisplay_desktop_feature_div', '#corePrice_feature_div', '#corePriceDisplay_mobile_feature_div', '#apex_desktop', '#corePrice_desktop', '#booksHeaderSection', '#buybox', '#tp_price_block_total_price_ww'];
      let raw = '';
      for (const a of areas) {
        const el = doc.querySelector(a);
        if (!el) continue;
        for (const p of el.querySelectorAll('.priceToPay, .apexPriceToPay, .a-price:not(.a-text-price)')) {
          if (p.closest('.a-text-price, .basisPrice, #pricePerUnit, .pricePerUnit')) continue;
          const off = text((p.querySelector('.a-offscreen') || {}).textContent || '');
          if (/\d/.test(off)) { raw = off; break; }
          const whole = text((p.querySelector('.a-price-whole') || {}).textContent || '').replace(/[.,]\s*$/, '');
          if (whole) {
            const frac = text((p.querySelector('.a-price-fraction') || {}).textContent || '');
            const v = parseMoney(whole, 'JPY') || Number(whole.replace(/\D/g, ''));
            raw = `${text((p.querySelector('.a-price-symbol') || {}).textContent || '')}${v}${frac ? '.' + frac : ''}`;
            break;
          }
        }
        if (raw) break;
      }
      if (!raw) raw = q(doc, ['#price_inside_buybox', '#priceblock_ourprice', '#priceblock_dealprice', '#kindle-price']);
            const av = q(doc, ['#availability']).toLowerCase();
      const img = doc.querySelector('#landingImage, #imgBlkFront, #ebooksImgBlkFront');
      return { title, price: parseMoney(raw, store.currency), currency: currencyIn(raw) || store.currency,
        inStock: av ? !/(unavailable|out of stock)/.test(av) : null, image: img ? imageOf(img.getAttribute('data-old-hires') || img.getAttribute('src'), 'https://www.amazon.com') : null, via: 'store' };
    },
    walmart(doc) {
      const n = doc.querySelector('#__NEXT_DATA__');
      if (!n) return null;
      let p; try { p = JSON.parse(n.textContent).props.pageProps.initialData.data.product; } catch { return null; }
      if (!p || !p.name) return null;
      const c = (p.priceInfo && p.priceInfo.currentPrice) || {};
      return { id: String(p.usItemId || ''), title: text(p.name), price: dataPrice(c.price), currency: c.currencyUnit || 'USD',
        inStock: p.availabilityStatus ? p.availabilityStatus === 'IN_STOCK' : null, image: imageOf((p.imageInfo || {}).thumbnailUrl, 'https://www.walmart.com'), via: 'store' };
    },
    // Konga draws its price after the page loads, so this only works on the open page.
    konga(doc) {
      const h1 = [...doc.querySelectorAll('h1')].find(h => text(h.textContent));
      if (!h1) return null;
      const title = text(h1.textContent);
      const view = doc.defaultView;
      const struck = e => /line-through/.test(e.className) || !!e.closest('s,del') || !!(view && /line-through/.test(view.getComputedStyle(e).textDecorationLine));
      const after = [...doc.querySelectorAll('span,div,p,strong,b')].filter(e => (h1.compareDocumentPosition(e) & 4) && !e.children.length && /^\s*₦\s?\d/.test(e.textContent));
      const el = after.find(e => !struck(e));
      if (!el) return null;
      let box = el.parentElement; while (box && !box.contains(h1)) box = box.parentElement; // price must share a block with the title
      if (!box || box === doc.body) return null;
      const img = [...doc.images].find(i => text(i.alt) === title);
      const btns = [...box.querySelectorAll('button')].map(b => b.textContent).join(' ').toLowerCase();
      return { title, price: parseMoney(el.textContent, 'NGN'), currency: 'NGN', inStock: /out of stock|sold out/.test(btns) ? false : null, image: img ? imageOf(img.currentSrc || img.src, 'https://www.konga.com') : null, via: 'store' };
    }
  };

  // Returns { product } or { reason }: 'store' | 'page' | 'price'
  function readProduct(doc, url) {
    const PHT = root.PHT, store = PHT.forUrl(url);
    if (!store) return { reason: 'store' };
    if (PHT.isProductUrl(url) === false) return { reason: 'page', store: store.name };
    let r = null;
    if (store.key === 'amazon' || store.key === 'walmart') r = READERS[store.key](doc, store);
    if (!r || !r.price) { const s = fromStructured(doc, url); if (s) r = s; }
    if ((!r || !r.price) && READERS[store.key]) r = READERS[store.key](doc, store) || r;
    if (!r) return { reason: store.product ? 'price' : 'page', store: store.name };
    if (!r.price || !r.title) return { reason: 'price', store: store.name, title: r.title || null, inStock: r.inStock };
    return { product: {
      url: PHT.canonical(url), store: store.key, storeName: store.name, title: r.title.slice(0, 300), price: Math.round(r.price * 100) / 100,
      currency: /^[A-Z]{3}$/.test(r.currency || '') ? r.currency : store.currency, inStock: r.inStock !== false, image: r.image || null, id: r.id || null, via: r.via } };
  }

  root.PHT = Object.assign(root.PHT || {}, { readProduct, parseMoney, currencyIn, alike });
})(globalThis);
