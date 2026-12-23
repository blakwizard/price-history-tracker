// Which stores we support, how to tell a product page from any other page,
// and how to give one product one address.
(function (root) {
  'use strict';
  const TLD_CURRENCY = {
    'com.ng': 'NGN', ng: 'NGN', 'co.uk': 'GBP', ca: 'CAD', 'com.au': 'AUD', in: 'INR', 'co.jp': 'JPY',
    de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR', nl: 'EUR', se: 'SEK', pl: 'PLN', 'com.br': 'BRL', 'com.mx': 'MXN',
    sg: 'SGD', ae: 'AED', sa: 'SAR', 'co.ke': 'KES', 'com.gh': 'GHS', ug: 'UGX', tn: 'TND', ma: 'MAD', dz: 'DZD',
    sn: 'XOF', ci: 'XOF', cm: 'XAF', 'com.my': 'MYR', 'co.th': 'THB', 'co.id': 'IDR', 'com.ph': 'PHP', vn: 'VND', 'com.tw': 'TWD'
  };

  // listed: tested and named in the UI. auto: a background check can read the page.
  const STORES = [
    { key: 'amazon', name: 'Amazon', listed: true, auto: true, product: /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/, link: (o, id) => `${o}/dp/${id}`, gap: 6000 },
    { key: 'ebay', name: 'eBay', listed: true, auto: true, product: /\/itm\/(?:[^/?]+\/)?(\d{9,})/, link: (o, id) => `${o}/itm/${id}`, gap: 8000 },
    { key: 'walmart', name: 'Walmart', listed: true, auto: true, product: /\/ip\/(?:[^/?]+\/)?(\d{5,})/, link: (o, id) => `${o}/ip/${id}`, gap: 6000 },
    { key: 'bestbuy', name: 'Best Buy', listed: true, auto: true, product: /\/(?:site\/.*\/(\d{5,})\.p|product\/[^?#]*)/, gap: 5000 },
    { key: 'flipkart', name: 'Flipkart', listed: true, auto: true, product: /\/p\/(itm[a-z0-9]+)/i, gap: 5000 },
    { key: 'jumia', name: 'Jumia', listed: true, auto: true, product: /-(\d{5,})\.html$/, gap: 4000 },
    { key: 'konga', name: 'Konga', listed: true, auto: false, product: /\/product\/[^?#]*?-?(\d{4,})\/?$/, gap: 4000 },
    { key: 'slot', name: 'Slot', listed: true, auto: true, optional: true, host: 'slot.ng', product: /\/products\/([^/?#]+)/, gap: 4000 }
  ];
  // Stores v1 could open. They keep working when the page describes its product, but we don't promise them.
  const OTHERS = {
    target: 'Target', alibaba: 'Alibaba', aliexpress: 'AliExpress', etsy: 'Etsy', overstock: 'Overstock', newegg: 'Newegg',
    costco: 'Costco', homedepot: 'Home Depot', lowes: 'Lowe’s', macys: 'Macy’s', kohls: 'Kohl’s', nordstrom: 'Nordstrom',
    zappos: 'Zappos', asos: 'ASOS', snapdeal: 'Snapdeal', myntra: 'Myntra', lazada: 'Lazada', shopee: 'Shopee'
  };
  const SUFFIXES = Object.keys(TLD_CURRENCY).concat('com').sort((a, b) => b.length - a.length);

  function splitHost(host) {
    host = String(host || '').toLowerCase().replace(/\.$/, '');
    for (const s of SUFFIXES) {
      if (host.endsWith('.' + s)) {
        const rest = host.slice(0, -(s.length + 1)).split('.');
        return { brand: rest[rest.length - 1], suffix: s };
      }
    }
    return { brand: '', suffix: '' };
  }

  function forUrl(url) {
    let u;
    try { u = new URL(url); } catch { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const { brand, suffix } = splitHost(u.hostname);
    const known = STORES.find(s => s.key === brand && (!s.host || u.hostname === s.host || u.hostname.endsWith('.' + s.host)));
    if (known) return Object.assign({ currency: TLD_CURRENCY[suffix] || 'USD' }, known);
    if (Object.prototype.hasOwnProperty.call(OTHERS, brand)) {
      return { key: brand, name: OTHERS[brand], listed: false, auto: true, gap: 6000, currency: TLD_CURRENCY[suffix] || 'USD' };
    }
    return null;
  }

  const JUNK = /^(utm_|_ga|gclid|fbclid|msclkid|mc_|ref$|ref_|tag$|psc$|qid$|sr$|keywords$|spm|scm|srsltid|affid|cmpid|intl$|lid$|marketplace$|srno$|otracker|fm$|iid$|ppt$|ppn$|ssid$|store$|pageUID$)/i;

  // One product, one address. Tracking links and search links end up the same.
  function canonical(url) {
    const store = forUrl(url);
    let u;
    try { u = new URL(url); } catch { return url; }
    u.hash = '';
    if (store && store.product) {
      const m = u.pathname.match(store.product);
      if (m && m[1] && store.link) return store.link(u.origin.replace('://m.', '://www.'), m[1]);
    }
    const keep = store && store.key === 'flipkart' ? ['pid'] : null;
    for (const k of [...u.searchParams.keys()]) {
      if (keep ? !keep.includes(k) : JUNK.test(k)) u.searchParams.delete(k);
    }
    if (store && (store.key === 'jumia' || store.key === 'konga' || store.key === 'slot')) u.search = '';
    return u.href.replace(/\/$/, '');
  }

  function isProductUrl(url) {
    const s = forUrl(url);
    if (!s) return false;
    if (!s.product) return null; // unknown shape: let the page decide
    try { return s.product.test(new URL(url).pathname); } catch { return false; }
  }

  // The product's own number in its address, when the store has one.
  function productId(url) {
    const s = forUrl(url);
    if (!s || !s.product) return null;
    try { const m = new URL(url).pathname.match(s.product); return (m && m[1]) || null; } catch { return null; }
  }

  root.PHT = Object.assign(root.PHT || {}, { STORES, forUrl, canonical, isProductUrl, productId });
})(globalThis);
