// Price History Tracker: email alerts.
// It confirms an email address, sends an alert the extension asks for, and stops when told to.
// It never visits stores and doesn't keep what people track.
import '../../ext/lib/stores.js';
import '../../ext/lib/history.js';
import { codeEmail, alertEmail, page } from './emails.js';

const PHT = globalThis.PHT;
const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
const LIMITS = { codesPerEmailHour: 3, codesPerIpHour: 8, triesPerCode: 5, triesPerIpHour: 40, alertsPerPersonDay: 25, allPerDay: 95 };
const EMAIL = /^[^\s@<>"',;:()[\]\\]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '86400' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } });
const fail = (error, status) => json({ error }, status);
const html = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } });

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function sign(secret, s) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s))).slice(0, 40);
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function sixDigits() { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294000000); return String(a[0] % 1000000).padStart(6, '0'); }

// ---------- Storage. Tables are made on first use, so there is nothing to set up by hand. ----------
let ready = null;
function setup(db) {
  ready = ready || (async () => {
    await db.batch([
      'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, made INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS keys (hash TEXT PRIMARY KEY, person TEXT NOT NULL, made INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS codes (email TEXT PRIMARY KEY, hash TEXT NOT NULL, until INTEGER NOT NULL, tries INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS muted (person TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (person, item))',
      'CREATE TABLE IF NOT EXISTS sent (id TEXT PRIMARY KEY, at INTEGER NOT NULL)',
      'CREATE TABLE IF NOT EXISTS counts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)'
    ].map(q => db.prepare(q)));
    await db.prepare('INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)').bind('secret', random(32)).run();
    return (await db.prepare('SELECT v FROM meta WHERE k = ?').bind('secret').first()).v;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// Adds one to a counter and says whether it is still within its limit.
async function within(db, key, max, ms) {
  const now = Date.now(), k = `${key}:${Math.floor(now / ms)}`;
  const r = await db.prepare('INSERT INTO counts (k, n, until) VALUES (?, 1, ?) ON CONFLICT (k) DO UPDATE SET n = n + 1 RETURNING n').bind(k, now + ms).first();
  return r.n <= max;
}

async function deliver(env, db, msg, id) {
  if (!(await within(db, 'all', LIMITS.allPerDay, DAY))) return 'full';
  const res = await fetch((env.RESEND_URL || 'https://api.resend.com') + '/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': id },
    body: JSON.stringify({ from: env.MAIL_FROM, reply_to: env.REPLY_TO || undefined, ...msg })
  });
  if (res.ok) return 'ok';
  console.error('Email service answered', res.status, (await res.text()).slice(0, 200));
  return 'error';
}

async function who(req, db) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([a-f0-9]{64})$/);
  if (!m) return null;
  return db.prepare('SELECT p.id, p.email FROM keys k JOIN people p ON p.id = k.person WHERE k.hash = ?').bind(await sha(m[1])).first();
}
async function forget(db, person) {
  await db.batch(['DELETE FROM keys WHERE person = ?', 'DELETE FROM muted WHERE person = ?', 'DELETE FROM people WHERE id = ?'].map(q => db.prepare(q).bind(person)));
}

const API = {
  async start({ body, db, env, secret, ip }) {
    const email = String(body.email || '').trim().toLowerCase();
    if (email.length > 254 || !EMAIL.test(email)) return fail('email', 400);
    if (!(await within(db, 'ip:' + (await sign(secret, ip)), LIMITS.codesPerIpHour, HOUR))) return fail('slow', 429);
    if (!(await within(db, 'em:' + (await sign(secret, email)), LIMITS.codesPerEmailHour, HOUR))) return fail('slow', 429);
    const code = sixDigits();
    await db.prepare('INSERT INTO codes (email, hash, until, tries) VALUES (?, ?, ?, 0) ON CONFLICT (email) DO UPDATE SET hash = excluded.hash, until = excluded.until, tries = 0')
      .bind(email, await sign(secret, email + code), Date.now() + 10 * MIN).run();
    const r = await deliver(env, db, { to: email, ...codeEmail(code) }, 'code-' + random(8));
    return r === 'ok' ? json({ ok: true }) : fail(r === 'full' ? 'full' : 'send', 503);
  },

  async verify({ body, db, secret, ip }) {
    const email = String(body.email || '').trim().toLowerCase(), code = String(body.code || '');
    if (!/^\d{6}$/.test(code) || !EMAIL.test(email)) return fail('code', 400);
    if (!(await within(db, 'try:' + (await sign(secret, ip)), LIMITS.triesPerIpHour, HOUR))) return fail('slow', 429);
    // Counting the try and reading the code happen together, so guesses can't be raced.
    const row = await db.prepare('UPDATE codes SET tries = tries + 1 WHERE email = ? RETURNING hash, until, tries').bind(email).first();
    if (!row || row.until < Date.now() || row.tries > LIMITS.triesPerCode) return fail('expired', 410);
    if (!same(row.hash, await sign(secret, email + code))) return fail('code', 400);
    const used = await db.prepare('DELETE FROM codes WHERE email = ? AND hash = ? RETURNING email').bind(email, row.hash).first();
    if (!used) return fail('expired', 410);
    await db.prepare('INSERT OR IGNORE INTO people (id, email, made) VALUES (?, ?, ?)').bind(random(12), email, Date.now()).run();
    const p = await db.prepare('SELECT id FROM people WHERE email = ?').bind(email).first();
    const key = random(32);
    await db.prepare('INSERT INTO keys (hash, person, made) VALUES (?, ?, ?)').bind(await sha(key), p.id, Date.now()).run();
    return json({ key });
  },

  async alert({ body, db, env, secret, me, origin }) {
    const a = clean(body);
    if (!a) return fail('alert', 400);
    const item = (await sha(a.url)).slice(0, 24);
    if (await db.prepare('SELECT 1 FROM muted WHERE person = ? AND item = ?').bind(me.id, item).first()) return json({ ok: true, muted: true });
    const id = await sha(me.id + a.id);
    if (await db.prepare('SELECT 1 FROM sent WHERE id = ?').bind(id).first()) return json({ ok: true, again: true });
    if (!(await within(db, 'person:' + me.id, LIMITS.alertsPerPersonDay, DAY))) return fail('slow', 429);
    const link = async scope => `${origin}/stop?p=${me.id}&s=${scope}&t=${await sign(secret, `stop:${me.id}:${scope}`)}`;
    const one = await link(item), all = await link('all');
    const r = await deliver(env, db, { to: me.email, ...alertEmail(a, one, all), headers: { 'List-Unsubscribe': `<${one}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }, id);
    if (r !== 'ok') return fail(r === 'full' ? 'full' : 'send', 503);
    await db.prepare('INSERT OR IGNORE INTO sent (id, at) VALUES (?, ?)').bind(id, Date.now()).run();
    return json({ ok: true });
  },

  async unmute({ body, db, me }) {
    await db.prepare('DELETE FROM muted WHERE person = ? AND item = ?').bind(me.id, (await sha(String(body.url || ''))).slice(0, 24)).run();
    return json({ ok: true });
  },
  async forget({ db, me }) { await forget(db, me.id); return json({ ok: true }); }
};
const OPEN = new Set(['start', 'verify']);

// The email is built here from checked facts. Callers can't choose its words or link anywhere but a store.
function clean(b) {
  const store = PHT.forUrl(b.url);
  const n = v => (typeof v === 'number' && isFinite(v) && v > 0 && v < 1e12 ? v : null);
  if (!store || !/^https:/.test(b.url) || b.url.length > 600 || !/^[A-Z]{3}$/.test(b.currency || '') || !n(b.price) || !/^[\w-]{8,64}$/.test(b.id || '')) return null;
  let image = null;
  try { const u = new URL(b.image); if (u.protocol === 'https:' && u.href.length < 800) image = u.href; } catch { /* no picture */ }
  return { id: b.id, kind: b.kind === 'stock' ? 'stock' : 'drop', url: new URL(b.url).href, store: store.name, currency: b.currency, image, title: String(b.title || 'Your item').replace(/\s+/g, ' ').trim().slice(0, 200),
    price: n(b.price), first: n(b.first), target: n(b.target), usual: n(b.usual), blackFriday: n(b.blackFriday), lowest: b.lowest === true, days: Number.isInteger(b.days) && b.days >= 0 && b.days < 9999 ? b.days : 0 };
}

async function stop(req, url, db, secret) {
  const p = url.searchParams.get('p') || '', s = url.searchParams.get('s') || '', t = url.searchParams.get('t') || '';
  if (!/^[a-f0-9]{24}$/.test(p) || !(s === 'all' || /^[a-f0-9]{24}$/.test(s)) || !same(t, await sign(secret, `stop:${p}:${s}`))) return html(page('This link doesn’t work', 'It may have been cut short. Try the link in a newer email, or turn emails off in the extension.'), 400);
  // Mail apps open links by themselves to check them, so opening the link only shows a button.
  if (req.method === 'GET') return html(page(s === 'all' ? 'Stop all emails?' : 'Stop emails for this item?', s === 'all' ? 'We’ll delete your email address. Your watchlist stays in your browser.' : 'You’ll still see its price in the extension.', s === 'all' ? 'Stop all emails' : 'Stop emails for this item'));
  if (s === 'all') await forget(db, p);
  else if (await db.prepare('SELECT 1 FROM people WHERE id = ?').bind(p).first()) await db.prepare('INSERT OR IGNORE INTO muted (person, item) VALUES (?, ?)').bind(p, s).run();
  return html(page('Done', s === 'all' ? 'We’ve deleted your email address. You won’t get any more emails.' : 'You won’t get more emails about this item.'));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      const secret = await setup(env.DB);
      if (url.pathname === '/stop' && (req.method === 'GET' || req.method === 'POST')) return await stop(req, url, env.DB, secret);
      const name = (url.pathname.match(/^\/v1\/([a-z]+)$/) || [])[1];
      if (!name || !Object.prototype.hasOwnProperty.call(API, name)) return fail('missing', 404);
      if (req.method !== 'POST') return fail('method', 405);
      const raw = await req.text();
      if (raw.length > 8000) return fail('size', 413);
      let body; try { body = JSON.parse(raw || '{}'); } catch { return fail('json', 400); }
      if (!body || typeof body !== 'object') return fail('json', 400);
      const me = OPEN.has(name) ? null : await who(req, env.DB);
      if (!OPEN.has(name) && !me) return fail('key', 401);
      return await API[name]({ body, db: env.DB, env, secret, me, origin: url.origin, ip: req.headers.get('cf-connecting-ip') || 'local' });
    } catch (e) { console.error(e && e.stack); return fail('server', 500); }
  },
  // Once a day: throw away old codes, counters and sent markers.
  async scheduled(_, env) {
    await setup(env.DB); const now = Date.now();
    await env.DB.batch([env.DB.prepare('DELETE FROM codes WHERE until < ?').bind(now), env.DB.prepare('DELETE FROM counts WHERE until < ?').bind(now), env.DB.prepare('DELETE FROM sent WHERE at < ?').bind(now - 7 * DAY)]);
  }
};
