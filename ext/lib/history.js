// Everything we work out from saved prices: the usual price, the verdict, the alert, and moving v1 data over.
(function (root) {
  'use strict';
  const DAY = 864e5, WAIT_DAYS = 14;

  // Price that held at the middle of all tracked time, so a short sale doesn't move it.
  function usualPrice(points, now) {
    if (!points.length) return null;
    const spans = points.map((p, i) => ({ price: p.price, ms: Math.max(0, (points[i + 1] ? points[i + 1].t : now) - p.t) }));
    const total = spans.reduce((a, s) => a + s.ms, 0);
    if (!total) return points[points.length - 1].price;
    spans.sort((a, b) => a.price - b.price);
    let run = 0;
    for (const s of spans) { run += s.ms; if (run >= total / 2) return s.price; }
    return spans[spans.length - 1].price;
  }

  function blackFriday(year) {
    const d = new Date(year, 10, 1);
    const firstThu = 1 + ((4 - d.getDay() + 7) % 7);
    return new Date(year, 10, firstThu + 22); // the day after the fourth Thursday
  }

  function priceAt(points, t) {
    let p = null;
    for (const x of points) { if (x.t <= t) p = x; else break; }
    return p ? p.price : null;
  }

  function summary(item, now = Date.now()) {
    const pts = item.points, cur = pts[pts.length - 1].price, start = pts[0].t;
    const days = Math.max(0, Math.floor((now - start) / DAY));
    const prices = pts.map(p => p.price), low = Math.min(...prices, item.low || Infinity), high = Math.max(...prices, item.high || 0);
    const usual = usualPrice(pts, now);
    const s = { cur, days, low, high, usual, start, ready: days >= WAIT_DAYS, moved: low !== high };
    s.diff = usual ? (cur - usual) / usual : 0;
    s.verdict = !s.ready ? 'early' : (s.diff <= -0.05 || (cur === low && cur < usual)) ? 'good' : s.diff >= 0.05 ? 'high' : 'usual';
    // Only mention Black Friday if we were tracking then.
    const d = new Date(now);
    for (const y of [d.getFullYear(), d.getFullYear() - 1]) {
      const bf = +blackFriday(y);
      if (bf + DAY < now && now - bf < 180 * DAY && start <= bf + DAY / 2) {
        // The lowest price at any time that day.
        const that = pts.filter(p => p.t > bf && p.t < bf + DAY).map(p => p.price), open = priceAt(pts, bf);
        if (open) that.push(open);
        if (that.length) { s.blackFriday = { t: bf, price: Math.min(...that) }; break; }
      }
    }
    return s;
  }

  function targetOf(item) {
    const a = item.alert;
    if (!a) return null;
    return a.type === 'price' ? a.price : Math.round(a.base * (1 - a.pct / 100) * 100) / 100;
  }

  // Adds a reading and says what is worth telling the person. At most one thing.
  function applyReading(item, r, now = Date.now()) {
    const last = item.points[item.points.length - 1];
    item.triedAt = now;
    if (r.currency && r.currency !== item.currency) {
      if (item.legacy) { item.currency = r.currency; } // v1 often saved the wrong currency
      else { item.fails = (item.fails || 0) + 1; item.problem = 'currency'; return { event: null }; }
    }
    if (item.legacy) {
      // v1 could save prices that were never real, like 45005200 for "4,500 - 5,200". Drop those points only.
      const ok = item.points.filter(p => p.price < r.price * 10 && p.price > r.price / 10);
      item.points = ok.length ? ok : [{ t: now, price: r.price }];
      if (!ok.length) { item.alert && item.alert.type === 'percent' && (item.alert.base = r.price); }
      item.low = item.high = undefined;
      delete item.legacy;
    }
    const wasStock = item.inStock, prev = item.points[item.points.length - 1].price;
    item.checkedAt = now; item.fails = 0; item.problem = null;
    item.inStock = r.inStock !== false;
    if (r.image) item.image = r.image;
    if (r.title) item.title = r.title;
    if (r.price !== prev) item.points.push({ t: Math.max(now, last ? last.t : 0), price: r.price });
    if (item.points.length > 500) {
      const all = item.points.map(p => p.price);
      item.low = Math.min(...all, item.low || Infinity); item.high = Math.max(...all, item.high || 0);
      item.points = item.points.slice(-500);
    }
    const target = targetOf(item);
    let event = null;
    if (target && r.price > target) item.reachedAt = null; // back above: the alert can go off again
    if (target && r.price <= target && !item.reachedAt) { item.reachedAt = now; event = 'target'; }
    else if (wasStock === false && item.inStock) event = 'stock';
    return { event, prev, price: r.price, first: item.points[0].price };
  }

  function applyFailure(item, why, now = Date.now()) {
    item.triedAt = now; item.fails = (item.fails || 0) + 1; item.problem = why || 'price';
  }

  function newItem(p, alert, now = Date.now()) {
    return { url: p.url, store: p.store, storeName: p.storeName, title: p.title, image: p.image, currency: p.currency, inStock: p.inStock,
      points: [{ t: now, price: p.price }], alert, reachedAt: null, tracked: true, addedAt: now, checkedAt: now, triedAt: now, fails: 0, problem: null };
  }

  const DEFAULTS = { pct: 10, notify: true, stock: true, quiet: false, quietFrom: 22, quietTo: 8, every: 60 };

  function migrateSettings(v1) {
    if (!v1) return Object.assign({}, DEFAULTS);
    return { pct: Math.min(90, Math.max(1, Number(v1.priceDropThreshold) || 10)), notify: v1.notificationsEnabled !== false, stock: v1.stockAlertEnabled !== false,
      quiet: !!v1.silentHoursEnabled, quietFrom: Number.isFinite(v1.silentHoursStart) ? v1.silentHoursStart : 22, quietTo: Number.isFinite(v1.silentHoursEnd) ? v1.silentHoursEnd : 8,
      every: Math.max(60, Number(v1.checkFrequency) || 60) };
  }

  // v1 priceHistory -> v2 items. Nothing is thrown away here; odd prices are cleaned on the first good reading.
  function migrateItems(priceHistory, settings, now = Date.now()) {
    const out = {};
    for (const [key, o] of Object.entries(priceHistory || {})) {
      if (!o || !Array.isArray(o.pricePoints)) continue;
      const url = root.PHT.canonical(o.url || key), store = root.PHT.forUrl(url);
      const points = o.pricePoints.filter(p => p && p.price > 0 && p.timestamp).map(p => ({ t: p.timestamp, price: p.price })).sort((a, b) => a.t - b.t)
        .filter((p, i, a) => !i || p.price !== a[i - 1].price);
      if (!points.length) continue;
      const cur = points[points.length - 1].price;
      const item = { url, store: store ? store.key : null, storeName: store ? store.name : o.domain || '', title: String(o.title || '').trim() || 'Product', image: null, currency: o.currency || 'USD',
        inStock: o.inStock !== false, points, alert: o.targetPrice > 0 ? { type: 'price', price: o.targetPrice } : { type: 'percent', pct: settings.pct, base: cur }, reachedAt: null,
        tracked: o.tracked !== false, addedAt: o.firstSeen || points[0].t, checkedAt: o.lastChecked || points[points.length - 1].t, triedAt: o.lastChecked || 0, fails: 0, problem: null, legacy: true };
      if (item.alert.type === 'price' && cur <= item.alert.price) item.reachedAt = item.checkedAt;
      const same = out[url];
      if (same) {
        const newer = same.checkedAt >= item.checkedAt ? same : item, older = newer === same ? item : same;
        newer.points = newer.points.concat(older.points).sort((a, b) => a.t - b.t).filter((p, i, a) => !i || p.price !== a[i - 1].price);
        newer.tracked = newer.tracked || older.tracked;
        if (older.alert.type === 'price' && newer.alert.type !== 'price') newer.alert = older.alert;
        out[url] = newer;
      } else out[url] = item;
    }
    return out;
  }

  function inQuietHours(s, date = new Date()) {
    if (!s.quiet || s.quietFrom === s.quietTo) return false;
    const h = date.getHours();
    return s.quietFrom < s.quietTo ? h >= s.quietFrom && h < s.quietTo : h >= s.quietFrom || h < s.quietTo;
  }

  function money(v, currency, compact) {
    const whole = Number.isInteger(v) && !['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'SGD'].includes(currency);
    const opt = { style: 'currency', currency, currencyDisplay: 'narrowSymbol' };
    if (compact) Object.assign(opt, v >= 10000 ? { notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 } : { minimumFractionDigits: 0, maximumFractionDigits: v % 1 ? 2 : 0 });
    else if (whole) Object.assign(opt, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    try { return new Intl.NumberFormat('en', opt).format(v).replace(/K$/, 'k'); } catch { return `${currency} ${v}`; }
  }

  root.PHT = Object.assign(root.PHT || {}, { DAY, WAIT_DAYS, DEFAULTS, usualPrice, blackFriday, summary, targetOf, applyReading, applyFailure, newItem, migrateSettings, migrateItems, inQuietHours, money });
})(globalThis);
