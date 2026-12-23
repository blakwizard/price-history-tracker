importScripts('lib/stores.js', 'lib/reader.js', 'lib/history.js');
const PHT = globalThis.PHT;
const SLOT = { id: 'slot', matches: ['https://slot.ng/*', 'https://*.slot.ng/*'], js: ['lib/stores.js', 'lib/reader.js', 'lib/history.js', 'content.js'], runAt: 'document_idle' };

// ---------- Saved data. Every change goes through change(), one at a time, so nothing gets overwritten. ----------
let chain = Promise.resolve();
const locked = fn => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };

async function load() {
  const d = await chrome.storage.local.get(['v2', 'priceHistory']);
  if (d.v2) return d.v2;
  const { alertSettings } = await chrome.storage.sync.get(['alertSettings']);
  const settings = PHT.migrateSettings(alertSettings);
  const v2 = { settings, items: PHT.migrateItems(d.priceHistory, settings), waiting: [] };
  await chrome.storage.local.set({ v2 });
  return v2;
}
const change = fn => locked(async () => { const s = await load(); const r = await fn(s); await chrome.storage.local.set({ v2: s }); return r; });
const read = () => locked(load);

// ---------- Schedule ----------
async function schedule() {
  const { settings } = await read();
  const a = await chrome.alarms.get('checkPrices');
  if (!a || a.periodInMinutes !== settings.every) await chrome.alarms.create('checkPrices', { periodInMinutes: settings.every, delayInMinutes: a ? undefined : 2 });
}
async function keepSlotScript() {
  const on = await chrome.permissions.contains({ origins: SLOT.matches });
  const has = (await chrome.scripting.getRegisteredContentScripts({ ids: ['slot'] })).length > 0;
  if (on && !has) await chrome.scripting.registerContentScripts([SLOT]);
  if (!on && has) await chrome.scripting.unregisterContentScripts({ ids: ['slot'] });
}
chrome.runtime.onInstalled.addListener(() => { schedule(); keepSlotScript(); });
chrome.runtime.onStartup.addListener(() => { schedule(); keepSlotScript(); });
chrome.permissions.onAdded.addListener(keepSlotScript);
chrome.permissions.onRemoved.addListener(keepSlotScript);

chrome.alarms.onAlarm.addListener(a => {
  if (a.name === 'checkPrices') startRound();
  if (a.name === 'continue') runRound();
  if (a.name === 'quietEnd') flushWaiting();
});

// ---------- Checking prices ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function startRound() {
  const s = await read();
  const { queue = [] } = await chrome.storage.session.get('queue');
  const due = Object.values(s.items).filter(i => i.tracked && (PHT.forUrl(i.url) || {}).auto).sort((a, b) => a.triedAt - b.triedAt).map(i => i.url);
  await chrome.storage.session.set({ queue: [...new Set([...queue, ...due])] });
  return runRound();
}

let running = false;
async function runRound() {
  if (running) return;
  running = true;
  const until = Date.now() + 150000, last = {};
  try {
    for (;;) {
      const { queue = [] } = await chrome.storage.session.get('queue');
      if (!queue.length) break;
      if (Date.now() > until) { await chrome.alarms.create('continue', { delayInMinutes: 1 }); break; }
      // Take the item whose store has rested the longest, so one store is never hurried.
      const host = u => new URL(u).hostname;
      const ready = u => (last[host(u)] || 0) + (PHT.forUrl(u) || { gap: 6000 }).gap;
      const url = queue.reduce((a, b) => (ready(b) < ready(a) ? b : a));
      const wait = ready(url) - Date.now();
      if (wait > 0) await sleep(Math.min(wait, 10000));
      await chrome.storage.session.set({ queue: queue.filter(u => u !== url) });
      await checkOne(url);
      last[host(url)] = Date.now();
    }
  } finally {
    running = false;
    const { queue = [] } = await chrome.storage.session.get('queue');
    if (!queue.length) await chrome.offscreen.closeDocument().catch(() => {});
  }
}

async function fetchProduct(url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(url, { signal: ctl.signal, credentials: 'include', headers: { Accept: 'text/html' } });
    if (!res.ok) return { reason: res.status === 404 || res.status === 410 ? 'gone' : 'blocked' };
    const html = await res.text();
    await offscreen();
    return (await chrome.runtime.sendMessage({ to: 'offscreen', html, url: res.url || url })) || { reason: 'price' };
  } catch { return { reason: 'offline' }; } finally { clearTimeout(timer); }
}

let making = null;
async function offscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  making = making || chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['DOM_PARSER'], justification: 'Read the price from a product page without opening a tab' }).finally(() => { making = null; });
  await making;
}

async function checkOne(url) {
  const r = await fetchProduct(url);
  return change(async s => {
    const item = s.items[url];
    if (!item) return null;
    // The page may answer with another product (a redirect, or a store's "similar item"). Don't mix them up.
    if (r.product && r.product.url !== url) {
      const a = PHT.productId(url), b = PHT.productId(r.product.url);
      if (a && b ? a !== b : !PHT.alike(r.product.title, item.title)) { r.product = null; r.reason = 'gone'; }
    }
    if (!r.product) {
      if (r.reason === 'offline' && !navigator.onLine) return item;
      if (r.inStock === false) { item.inStock = false; item.triedAt = item.checkedAt = Date.now(); item.fails = 0; item.problem = null; return item; }
      PHT.applyFailure(item, r.reason);
      return item;
    }
    const out = PHT.applyReading(item, r.product);
    if (out.event && item.tracked) await tell(s, item, out);
    return item;
  });
}

// ---------- Notifications: one per change ----------
async function tell(s, item, out) {
  if (!s.settings.notify) return;
  if (out.event === 'stock' && !s.settings.stock) return;
  const m = x => PHT.money(x, item.currency);
  const sum = PHT.summary(item);
  const from = out.first > out.price ? out.first : out.prev;
  const note = out.event === 'stock'
    ? { title: `Back in stock at ${m(out.price)}`, message: `${item.title} at ${item.storeName}.` }
    : { title: from > out.price ? `Now ${m(out.price)}, down from ${m(from)}` : `Now ${m(out.price)}`, message: `${item.title} at ${item.storeName}.${sum.cur === sum.low && sum.moved ? ' The lowest since you started tracking.' : ''}` };
  note.url = item.url;
  if (PHT.inQuietHours(s.settings)) {
    s.waiting = (s.waiting || []).filter(w => w.url !== item.url).concat(note);
    const end = new Date(); end.setHours(s.settings.quietTo, 1, 0, 0); if (+end <= Date.now()) end.setDate(end.getDate() + 1);
    await chrome.alarms.create('quietEnd', { when: +end });
    return;
  }
  item.toldAt = Date.now();
  await show(note);
}
const show = n => chrome.notifications.create('item:' + n.url, { type: 'basic', iconUrl: 'icons/icon128.png', title: n.title, message: n.message, priority: 1 });
const flushWaiting = () => change(async s => {
  for (const n of s.waiting || []) { await show(n); if (s.items[n.url]) s.items[n.url].toldAt = Date.now(); }
  s.waiting = [];
});
chrome.notifications.onClicked.addListener(id => {
  if (id.startsWith('item:')) chrome.tabs.create({ url: id.slice(5) });
  chrome.notifications.clear(id);
});

// ---------- Messages from the popup and from store pages ----------
const HANDLERS = {
  state: () => read(),
  track: ({ product, alert }) => change(s => {
    const old = s.items[product.url];
    // Prices in two currencies can't share one history, so a change of currency starts a new one.
    if (old && old.currency === product.currency) { old.tracked = true; old.alert = alert; old.reachedAt = null; PHT.applyReading(old, product); return old; }
    return (s.items[product.url] = PHT.newItem(product, alert));
  }),
  untrack: ({ url }) => change(s => { if (s.items[url]) s.items[url].tracked = false; }),
  retrack: ({ url }) => change(s => { if (s.items[url]) s.items[url].tracked = true; }),
  alert: ({ url, alert }) => change(s => {
    const i = s.items[url]; if (!i) return null;
    i.alert = alert; i.reachedAt = i.points[i.points.length - 1].price <= PHT.targetOf(i) ? Date.now() : null; i.toldAt = null;
    return i;
  }),
  check: ({ url }) => checkOne(url),
  settings: async ({ patch }) => { const r = await change(s => Object.assign(s.settings, patch)); await schedule(); return r; },
  wipe: async () => { await locked(async () => { await chrome.storage.local.clear(); await chrome.storage.sync.clear(); await chrome.storage.session.clear(); await chrome.storage.local.set({ v2: { settings: Object.assign({}, PHT.DEFAULTS), items: {}, waiting: [] } }); }); await schedule(); },
  // A store page opened. If we track this product, its price is saved and the badge says what we know.
  seen: ({ product }) => change(s => {
    const i = s.items[product.url];
    if (i && i.tracked) PHT.applyReading(i, product);
    return { item: i && i.tracked ? i : null, badge: s.settings.badge !== false };
  }),
  openPopup: async () => { try { await chrome.action.openPopup(); return true; } catch { return false; } }
};
const FROM_PAGE = new Set(['seen', 'openPopup']);

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.to === 'offscreen' || !HANDLERS[m.type]) return;
  if (sender.id !== chrome.runtime.id) return;
  if (sender.tab && !(sender.url || '').startsWith(chrome.runtime.getURL(''))) {
    if (!FROM_PAGE.has(m.type)) return;
    // A page may only report on itself.
    if (m.type === 'seen' && PHT.canonical(sender.url) !== m.product.url && PHT.canonical(sender.tab.url || '') !== m.product.url) return;
  }
  Promise.resolve(HANDLERS[m.type](m)).then(r => reply({ ok: true, data: r }), e => reply({ ok: false, error: String(e && e.message) }));
  return true;
});
