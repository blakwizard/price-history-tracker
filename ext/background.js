importScripts('config.js', 'lib/stores.js', 'lib/reader.js', 'lib/history.js');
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
  if (a.name === 'outbox') sendOutbox();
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
  const item = await saveCheck(url, r);
  await sendOutbox();
  return item;
}
const saveCheck = (url, r) => change(async s => {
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

// ---------- Notifications: one per change ----------
async function tell(s, item, out) {
  queueEmail(s, item, out);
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
  if (await show(note)) item.toldAt = Date.now();
}
// Stays on screen until it's dismissed: people are often not looking when a price drops.
// The old one is cleared first, because replacing it would update it silently without popping up.
async function show(n) {
  const id = n.url ? 'item:' + n.url : 'hello';
  try {
    await chrome.notifications.clear(id);
    await chrome.notifications.create(id, { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title: n.title, message: n.message, priority: 2, requireInteraction: !!n.url });
    return true;
  } catch (e) { console.error('Notification failed', e); return false; } // never lose the price because of a notification
}
const flushWaiting = () => change(async s => {
  for (const n of s.waiting || []) { await show(n); if (s.items[n.url]) s.items[n.url].toldAt = Date.now(); }
  s.waiting = [];
});
chrome.notifications.onClicked.addListener(id => {
  if (id.startsWith('item:')) chrome.tabs.create({ url: id.slice(5) });
  chrome.notifications.clear(id);
});

// ---------- Email. The server only sends; prices are still checked here. ----------
const API = (self.PHT_CONFIG || {}).emailApi;
async function api(path, body, key) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(`${API}/v1/${path}`, { method: 'POST', signal: ctl.signal, credentials: 'omit', headers: Object.assign({ 'content-type': 'application/json' }, key && { authorization: `Bearer ${key}` }), body: JSON.stringify(body || {}) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? data : { error: data.error || 'server', status: res.status };
  } catch { return { error: 'offline' }; } finally { clearTimeout(timer); }
}

function queueEmail(s, item, out) {
  if (!API || !s.email || !item.email || (out.event === 'stock' && !s.settings.stock)) return;
  const sum = PHT.summary(item);
  s.outbox = (s.outbox || []).filter(m => m.body.url !== item.url).concat({ until: Date.now() + 6 * 36e5, body: {
    id: crypto.randomUUID(), kind: out.event === 'stock' ? 'stock' : 'drop', url: item.url, title: item.title, image: item.image, currency: item.currency, price: out.price, first: out.first,
    target: out.event === 'target' ? PHT.targetOf(item) : undefined, usual: sum.ready ? sum.usual : undefined, blackFriday: sum.blackFriday ? sum.blackFriday.price : undefined, lowest: sum.cur === sum.low && sum.moved, days: sum.days } });
}

let sending = false;
async function sendOutbox() {
  if (sending) return;
  sending = true;
  try {
    const { outbox = [], email } = await read();
    let left = false;
    for (const m of outbox) {
      const r = !email ? {} : m.until < Date.now() ? {} : await api('alert', m.body, email.key);
      const again = r.error && !['alert', 'key', 'size', 'json'].includes(r.error);
      left = left || again;
      await change(s => {
        if (!again) s.outbox = (s.outbox || []).filter(x => x.body.id !== m.body.id);
        const i = s.items[m.body.url];
        if (r.muted && i) i.email = false; // they pressed "Stop emails for this item"
        if (r.error === 'key' && s.email && s.email.key === email.key) dropEmail(s); // they pressed "Stop all emails"
      });
    }
    if (left) await chrome.alarms.create('outbox', { delayInMinutes: 15 });
  } finally { sending = false; }
}
function dropEmail(s) { s.email = null; s.outbox = []; for (const i of Object.values(s.items)) i.email = false; }

// ---------- Messages from the popup and from store pages ----------
const HANDLERS = {
  state: () => read(),
  track: ({ product, alert, email }) => change(s => {
    const old = s.items[product.url], mail = !!(email && s.email);
    // Prices in two currencies can't share one history, so a change of currency starts a new one.
    if (old && old.currency === product.currency) { old.tracked = true; old.alert = alert; old.reachedAt = null; PHT.applyReading(old, product); old.email = mail; return old; }
    return (s.items[product.url] = Object.assign(PHT.newItem(product, alert), { email: mail }));
  }),
  untrack: ({ url }) => change(s => { if (s.items[url]) s.items[url].tracked = false; }),
  retrack: ({ url }) => change(s => { if (s.items[url]) s.items[url].tracked = true; }),
  alert: ({ url, alert }) => change(s => {
    const i = s.items[url]; if (!i) return null;
    i.alert = alert; i.reachedAt = i.points[i.points.length - 1].price <= PHT.targetOf(i) ? Date.now() : null; i.toldAt = null;
    return i;
  }),
  check: ({ url }) => checkOne(url),
  settings: async ({ patch }) => { const r = await change(s => Object.assign(s.settings, patch)); await schedule(); if (patch.notify === true) await show({ title: 'Notifications are on', message: 'This is how we’ll tell you when a price hits your alert.' }); return r; },
  emailStart: async ({ address, next }) => {
    const r = await api('start', { email: address });
    if (!r.error) await change(s => { s.pending = { address, at: Date.now(), next: next || null }; });
    return r;
  },
  emailVerify: async ({ code }) => {
    const { pending, email: old } = await read();
    if (!pending) return { error: 'expired' };
    const r = await api('verify', { email: pending.address, code });
    if (r.error) return r;
    await change(s => { s.email = { address: pending.address, key: r.key }; s.pending = null; const i = s.items[pending.next]; if (i) i.email = true; });
    if (old && old.address !== pending.address) api('forget', {}, old.key);
    return { ok: true, next: pending.next };
  },
  emailCancel: () => change(s => { s.pending = null; }),
  emailItem: async ({ url, on }) => {
    const { email } = await read();
    if (on && email) { const r = await api('unmute', { url }, email.key); if (r.error === 'key') { await change(dropEmail); return r; } if (r.error) return r; }
    await change(s => { if (s.items[url]) s.items[url].email = !!on && !!s.email; if (!on) s.outbox = (s.outbox || []).filter(m => m.body.url !== url); });
    return { ok: true };
  },
  emailOff: async () => {
    const { email } = await read();
    const r = email ? await api('forget', {}, email.key) : {};
    if (r.error && r.error !== 'key') return r; // keep it here, so they can try again
    await change(dropEmail);
    return { ok: true };
  },
  wipe: async () => { const off = await HANDLERS.emailOff(); if (off.error) return off; await locked(async () => { await chrome.storage.local.clear(); await chrome.storage.sync.clear(); await chrome.storage.session.clear(); await chrome.storage.local.set({ v2: { settings: Object.assign({}, PHT.DEFAULTS), items: {}, waiting: [] } }); }); await schedule(); },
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
