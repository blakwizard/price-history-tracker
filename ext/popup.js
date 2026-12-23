(() => {
  'use strict';
  const { money, summary, targetOf, WAIT_DAYS, DAY } = PHT, CFG = globalThis.PHT_CONFIG;
  const app = document.getElementById('app');
  const S = { tab: null, page: { reason: 'loading' }, v2: null, view: 'page', open: null, back: 'list', menu: false, busy: false, undo: null, wipe: false };

  // ---------- Small helpers ----------
  const P = {
    settings: '<path d="M20.8239 6.28479L21.3175 7.14139C21.6674 7.74864 21.8423 8.05227 21.8084 8.37549C21.7744 8.69871 21.5402 8.95918 21.0718 9.48012L20.0407 10.6328C19.7888 10.9518 19.6098 11.5078 19.6098 12.0077C19.6098 12.5078 19.7887 13.0636 20.0407 13.3827L21.0718 14.5354C21.5402 15.0564 21.7744 15.3168 21.8084 15.6401C21.8423 15.9633 21.6674 16.2669 21.3175 16.8741L20.8239 17.7307C20.4506 18.3785 20.264 18.7025 19.9464 18.8316C19.6288 18.9608 19.2696 18.8589 18.5513 18.655L17.3311 18.3113C16.8724 18.2055 16.3912 18.2656 15.9724 18.4808L15.6356 18.6752C15.2765 18.9052 15.0004 19.2442 14.8476 19.6428L14.5136 20.6403C14.294 21.3003 14.1842 21.6303 13.9228 21.8191C13.6615 22.0078 13.3143 22.0078 12.6199 22.0078H11.5051C10.8108 22.0078 10.4636 22.0078 10.2022 21.8191C9.94085 21.6303 9.83106 21.3003 9.61149 20.6403L9.2775 19.6428C9.12464 19.2442 8.84851 18.9052 8.4895 18.6752L8.15267 18.4808C7.73387 18.2656 7.25263 18.2055 6.79394 18.3113L5.57377 18.655C4.85542 18.8589 4.49625 18.9608 4.17867 18.8316C3.86109 18.7025 3.67443 18.3785 3.30114 17.7307L2.80757 16.8741C2.45766 16.2669 2.2827 15.9633 2.31666 15.6401C2.35062 15.3168 2.58483 15.0564 3.05326 14.5354L4.08433 13.3827C4.33636 13.0636 4.51521 12.5078 4.51521 12.0077C4.51521 11.5078 4.3363 10.9518 4.0843 10.6328L3.05326 9.48012C2.58483 8.95918 2.35061 8.69871 2.31666 8.37549C2.2827 8.05227 2.45766 7.74864 2.80757 7.14139L3.30115 6.28479C3.67445 5.63696 3.86109 5.31305 4.17867 5.18388C4.49625 5.05472 4.85541 5.15664 5.57375 5.36048L6.79398 5.70418C7.25259 5.80994 7.73374 5.74994 8.15249 5.53479L8.48937 5.34042C8.84845 5.11043 9.12465 4.77133 9.27753 4.37274L9.61149 3.37536C9.83106 2.71534 9.94085 2.38533 10.2022 2.19657C10.4636 2.00781 10.8108 2.00781 11.5051 2.00781H12.6199C13.3143 2.00781 13.6615 2.00781 13.9228 2.19657C14.1842 2.38533 14.294 2.71534 14.5136 3.37536L14.8475 4.37274C15.0004 4.77133 15.2766 5.11043 15.6357 5.34042L15.9726 5.53479C16.3913 5.74994 16.8725 5.80994 17.3311 5.70418L18.5513 5.36048C19.2696 5.15664 19.6288 5.05472 19.9464 5.18388C20.264 5.31305 20.4506 5.63696 20.8239 6.28479Z"/><circle cx="12.02" cy="12" r="3.5"/>',
    more: '<path d="M12 12h.01M18 12h.01M6 12h.01" stroke-width="2.5"/>',
    down: '<path d="M12 20V4"/><path d="M17 15s-3.68 5-5 5-5-5-5-5"/>',
    bell: '<path d="M4.475 9.5C4.475 5.358 7.844 2 12 2s7.525 3.358 7.525 7.5c0 1.072.062 2.08.69 3.003.478.697 1.124 1.41 1.255 2.267.213 1.394-.738 2.361-1.902 2.843-4.463 1.85-10.673 1.85-15.136 0-1.164-.482-2.115-1.45-1.902-2.843.13-.857.777-1.57 1.256-2.267.627-.924.689-1.931.689-3.003Z"/><path d="M8 19c.458 1.725 2.076 3 4 3s3.542-1.275 4-3"/>',
    ext: '<path d="M17 7L6 18"/><path d="M11 6.13s5.63-.475 6.49.38c.855.855.38 6.49.38 6.49"/>',
    back: '<path d="M4 12h16"/><path d="M9 17s-5-3.68-5-5 5-5 5-5"/>',
    refresh: '<path d="M20.5 5.5H19.4C17.6 3.4 15 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10"/><path d="M21 2v3.5h-3.5" />',
    alert: '<path d="M5.32 9.683C8.42 4.227 9.97 1.5 12 1.5s3.58 2.727 6.68 8.183l.387.68c2.577 4.533 3.866 6.8 2.701 8.469C20.603 20.5 17.745 20.5 12.028 20.5h-.056c-5.717 0-8.575 0-9.74-1.668-1.165-1.67.124-3.936 2.7-8.47l.388-.679Z" transform="translate(0 1)"/><path d="M12 9v4M12 16.5h.01"/>',
    mail: '<path d="M2 6l6.913 3.917c2.549 1.444 3.625 1.444 6.174 0L22 6"/><path d="M2.016 13.476c.065 3.065.098 4.598 1.229 5.733 1.131 1.136 2.705 1.175 5.854 1.254 1.94.05 3.862.05 5.802 0 3.149-.079 4.723-.118 5.854-1.254 1.131-1.135 1.164-2.668 1.23-5.733.02-.986.02-1.966 0-2.952-.066-3.065-.099-4.598-1.23-5.733-1.131-1.136-2.705-1.175-5.854-1.254a115 115 0 0 0-5.802 0c-3.149.079-4.723.118-5.854 1.254-1.131 1.135-1.164 2.668-1.23 5.733-.02.986-.02 1.966 0 2.952Z"/>', tick: '<path d="M5 14l3.5 3.5L19 6.5"/>', tag: '<path d="M4 7h6v5.5h5.5V18H20"/>'
  };
  const NS = 'http://www.w3.org/2000/svg';
  function icon(k, size = 16, w = 1.5) {
    const s = document.createElementNS(NS, 'svg');
    for (const [a, v] of Object.entries({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(a, v);
    s.innerHTML = P[k]; // fixed strings from the list above
    return s;
  }
  // Everything from a store goes in as text, never as HTML.
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (['checked', 'value', 'disabled', 'selected'].includes(k)) e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kids.flat().filter(x => x != null && x !== false));
    return e;
  }
  const ask = (type, data) => new Promise((ok, no) => chrome.runtime.sendMessage(Object.assign({ type }, data), r => { const e = chrome.runtime.lastError; e || !r || !r.ok ? no(new Error(e ? e.message : r && r.error)) : ok(r.data); }));
  const go = url => chrome.tabs.create({ url });
  const say = t => { document.getElementById('live').textContent = t; };
  const items = () => Object.values(S.v2.items).filter(i => i.tracked);
  const lastPrice = i => i.points[i.points.length - 1].price;
  const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const mailOn = i => !!CFG.emailApi && auto(i); // visit-only items can't be emailed: nobody is checking them
  const mask = a => { const [n, d] = a.split('@'); return `${n.slice(0, 2)}•••••@${d}`; };
  const visitLine = name => `${name} only shows its price when the page is open, so we update it when you visit.`;
  const auto = i => !!(PHT.forUrl(i.url) || {}).auto;
  const stuck = i => i.fails >= 2;
  const domain = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  function ago(t) {
    const m = Math.floor((Date.now() - t) / 6e4);
    if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; if (m < 1440) return `${Math.floor(m / 60)} h ago`;
    const d = Math.floor(m / 1440); return d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : day(t);
  }
  // " · next in 53 min", so it's clear the checks carry on by themselves.
  function soon() {
    const m = S.next ? Math.ceil((S.next - Date.now()) / 6e4) : 0;
    return m < 1 ? '' : m < 60 ? ` · next in ${m} min` : ` · next in ${Math.round(m / 60)} h`;
  }
  const old = t => { const d = Math.max(1, Math.floor((Date.now() - t) / DAY)); return Date.now() - t < DAY ? 'Today’s last price' : `${d} ${d === 1 ? 'day' : 'days'} old`; };
  const sym = c => (money(1, c).replace(/[\d.,\s]/g, '') || c);
  function request() {
    const d = S.tab ? domain(S.tab.url) : '';
    go(`mailto:${CFG.supportEmail}?subject=${encodeURIComponent('Store request' + (d && !PHT.forUrl(S.tab.url) ? ': ' + d : ''))}&body=${encodeURIComponent('Please add this store to Price History Tracker: ')}`);
  }

  // ---------- Shared pieces ----------
  function top() {
    const tab = (id, label, n) => h('button', { class: 'tab', role: 'tab', 'aria-selected': String(S.view === id), onclick: () => show(id) }, label, n != null && h('span', null, String(n)));
    return h('header', null, h('span', { class: 'mark' }, icon('tag', 18, 2.2)), h('div', { class: 'grow' }, h('div', { class: 'tabs', role: 'tablist' }, tab('page', 'This page'), tab('list', 'Watchlist', items().length))),
      h('button', { class: 'ib', 'aria-label': 'Settings', onclick: () => { S.back = S.view; show('settings'); } }, icon('settings')));
  }
  const sub = (title, onback, right) => h('header', null, h('button', { class: 'ib', 'aria-label': 'Back', onclick: onback }, icon('back')), h('div', { class: 'grow med' }, title), right);
  function pic(src, size) {
    const blank = () => h('span', { class: 'img', style: `width:${size}px;height:${size}px` }, icon('tag', Math.round(size / 2.4)));
    if (!src) return blank();
    const i = h('img', { class: 'img', src, alt: '', width: size, height: size, referrerpolicy: 'no-referrer', style: size > 50 ? 'border-radius:12px' : '' });
    i.addEventListener('error', () => i.replaceWith(blank()));
    return i;
  }
  const stock = p => `${p.storeName} · ${p.inStock === false ? 'Out of stock' : 'In stock'}`;
  const prod = (p, size, right, meta) => h('div', { class: 'prod' }, pic(p.image, size), h('div', { class: 'grow' }, h('div', { class: 'med two', title: p.title }, p.title), h('div', { class: 'cap c2', style: 'margin-top:3px' }, meta || stock(p))), right);
  const big = (v, c) => { const t = money(v, c); return h('span', { class: 'big' + (t.length > 11 ? ' l' : '') }, t); };
  const chips = () => h('div', { class: 'chips' }, PHT.STORES.filter(s => s.listed).map(s => h('span', { class: 'chip' }, s.name)));

  function menu(item) {
    const wrap = h('div', { class: 'menuwrap' });
    const close = () => { S.menu = false; draw(); };
    const b = h('button', { class: 'ib', 'aria-label': 'More', 'aria-expanded': String(S.menu), onclick: e => { e.stopPropagation(); S.menu = !S.menu; draw(); const m = app.querySelector('.menu button'); if (m && S.menu) m.focus(); } }, icon('more'));
    wrap.append(b);
    if (S.menu) wrap.append(h('div', { class: 'menu', role: 'menu', onkeydown: e => {
      const all = [...e.currentTarget.children], i = all.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); all[(i + all.length - 1) % all.length].focus(); }
    } },
      h('button', { role: 'menuitem', onclick: () => go(item.url) }, `Open on ${item.storeName}`, h('span', { style: 'color:var(--icon)' }, icon('ext'))),
      h('button', { role: 'menuitem', onclick: () => { exportCsv([item]); close(); } }, 'Export price history'),
      h('button', { role: 'menuitem', class: 'danger', onclick: () => stop(item) }, 'Stop tracking')));
    return wrap;
  }

  function reason(i, s) {
    const m = v => money(Math.round(v * 100) / 100, i.currency).replace(/\.00$/, ''), parts = [];
    if (s.verdict === 'early') {
      const d = s.days < 1 ? 'We started tracking this today' : `We’ve tracked this for ${s.days} ${s.days === 1 ? 'day' : 'days'}`;
      const mv = s.days < 1 ? '' : s.moved ? ` and it’s been between ${m(s.low)} and ${m(s.high)}` : ' and the price hasn’t moved';
      return `${d}${mv}. We need about two weeks before we can call it good or bad.`;
    }
    const bf = s.blackFriday, below = s.usual - s.cur;
    if (s.verdict === 'good') {
      const isLow = s.cur === s.low;
      parts.push(isLow ? `Lowest in ${s.days} days. ${m(below)} below its usual price` : `${m(below)} below its usual price`);
      if (bf && bf.price > s.cur) parts[0] += `, and ${m(bf.price - s.cur)} less than on Black Friday`;
      parts[0] += '.';
      if (!isLow) parts.push(bf && bf.price === s.low ? `It was cheaper once: ${m(s.low)} on Black Friday.` : `It has been as low as ${m(s.low)}.`);
    } else if (s.verdict === 'high') parts.push(`${m(-below)} above its usual price of ${m(s.usual)}. It has been as low as ${m(s.low)}, so it may be worth waiting.`);
    else parts.push(s.moved ? `Close to what it usually costs. It has been as low as ${m(s.low)}.` : `It hasn’t moved from ${m(s.cur)} in ${s.days} days.`);
    return parts.join(' ');
  }
  function pill(s) {
    if (s.verdict === 'good') return h('span', { class: 'pill good' }, icon('down', 14), 'Good price');
    return h('span', { class: 'pill' }, { early: 'Too early to say', high: 'Higher than usual', usual: 'Usual price' }[s.verdict]);
  }

  // A stepped line: a price stays the same until it changes.
  function chart(i, s) {
    const W = 348, H = 128, T = 12, B = 92, now = Math.max(Date.now(), i.points[i.points.length - 1].t);
    const pts = i.points, lo = Math.min(...pts.map(p => p.price)), hi = Math.max(...pts.map(p => p.price)), c = v => money(v, i.currency, true);
    const names = [hi, s.usual, lo].map(c), left = Math.max(...names.map(n => n.length)) * 7 + 12, right = W - 6;
    const x = t => left + (now === s.start ? 0 : (t - s.start) / (now - s.start)) * (right - left), y = v => (hi === lo ? (T + B) / 2 : T + (hi - v) / (hi - lo) * (B - T));
    const el = (n, a, txt) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (txt) e.textContent = txt; return e; };
    const svg = el('svg', { class: 'chart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Price since ${day(s.start)}. Lowest ${c(lo)}, usual ${c(s.usual)}, highest ${c(hi)}, now ${c(s.cur)}.` });
    const ys = [];
    for (const v of [...new Set([hi, lo, s.usual])]) { const yy = y(v); if (ys.every(o => Math.abs(o - yy) > 15)) { ys.push(yy); svg.append(el('text', { x: 0, y: yy + 4 }, c(v))); } }
    if (hi !== lo) svg.append(el('line', { x1: left, x2: right, y1: y(s.usual), y2: y(s.usual), stroke: 'var(--ref)', 'stroke-dasharray': '3 3' }));
    let d = `M${x(pts[0].t)} ${y(pts[0].price)}`;
    pts.forEach((p, k) => { if (k) d += `V${y(p.price)}`; d += `H${k < pts.length - 1 ? x(pts[k + 1].t) : right}`; });
    svg.append(el('path', { d, fill: 'none', stroke: 'var(--line)', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
    // Labels only where they won't sit on the line.
    const priceNear = (a, b) => pts.filter((p, k) => x(p.t) < b && (k === pts.length - 1 ? right : x(pts[k + 1].t)) > a).map(p => y(p.price));
    const fits = (cx, w, y1, y2) => { const a = cx - w / 2, b = cx + w / 2; if (a < left || b > right) return false; const v = priceNear(a, b); return v.every(k => k < y1 - 1 || k > y2 + 1) && !(Math.min(...v) < y1 && Math.max(...v) > y2); };
    if (hi !== lo) for (let cx = right - 24; cx > left + 20; cx -= 6) { const yy = y(s.usual); if (fits(cx, 40, yy - 18, yy - 4)) { svg.append(el('text', { x: cx, y: yy - 7, 'text-anchor': 'middle' }, 'Usual')); break; } }
    if (s.blackFriday && s.blackFriday.price < s.usual) { const cx = x(s.blackFriday.t + DAY), yy = y(s.blackFriday.price), t = s.blackFriday.price === lo ? 'Black Friday' : `Black Friday ${c(s.blackFriday.price)}`, w = t.length * 6.6; if (yy + 18 < 104 + 4 && fits(cx, w, yy + 4, yy + 18)) svg.append(el('text', { x: cx, y: yy + 16, 'text-anchor': 'middle' }, t)); }
    svg.append(el('circle', { cx: right - 1, cy: y(s.cur), r: 6, fill: s.verdict === 'good' ? 'var(--good-solid)' : 'var(--line)', stroke: 'var(--surface)', 'stroke-width': 2 }));
    svg.append(el('text', { x: left, y: 124 }, day(s.start)), el('text', { x: right, y: 124, 'text-anchor': 'end' }, 'Today'));
    return svg;
  }

  function alertRow(i) {
    const t = targetOf(i), cur = lastPrice(i), m = v => money(v, i.currency);
    const under = i.reachedAt ? `Reached ${day(i.reachedAt)}${i.toldAt ? ', and we told you' : ''}` : cur > t ? `${m(Math.round((cur - t) * 100) / 100)} to go` : 'Already there';
    return h('div', { class: 'card' }, h('div', { class: 'row' }, icon('bell', 20), h('div', { class: 'grow' }, h('div', { class: 'med' }, `Alert at ${m(t)} or less`), h('div', { class: 'cap c2' }, under)), h('button', { class: 'sm', onclick: () => { S.open = i.url; S.back = S.view; show('alert'); } }, 'Edit')),
      mailOn(i) && h('label', { class: 'row', style: 'cursor:pointer' }, icon('mail', 20), h('div', { class: 'grow' }, h('div', { class: 'med' }, 'Email alerts'), h('div', { class: 'cap c2 one' }, i.email && S.v2.email ? `To ${mask(S.v2.email.address)}` : 'Also reach me by email')),
        h('input', { type: 'checkbox', role: 'switch', class: 'sw', checked: !!i.email, onchange: async e => {
          const on = e.target.checked;
          if (on && !S.v2.email) return askEmail(i.url);
          const r = await ask('emailItem', { url: i.url, on }); await refresh();
          if (r.error === 'key') return askEmail(i.url);
          say(r.error ? 'Couldn’t change that. Check your connection' : on ? 'Email alerts on' : 'Email alerts off');
        } })));
  }
  const clear = m => { m.error = ''; const a = app.querySelector('[role=alert]'); if (a) a.remove(); };
  function askEmail(next) { S.mail = { next: next || null, address: '', error: '', from: S.view === 'email' ? S.mail.from : S.view }; show('email'); }
  const WHY = { email: 'That doesn’t look like an email address.', slow: 'Too many tries. Wait an hour, then try again.', full: 'We’ve sent all the emails we can today. Try again tomorrow.', code: 'That code isn’t right. Check the latest email.', expired: 'That code has expired. Send a new one.', offline: 'We couldn’t connect. Check your internet and try again.' };
  const why = r => WHY[r.error] || 'Something went wrong on our side. Try again in a minute.';

  function checkFoot(i) {
    const can = auto(i);
    return h('footer', null, h('span', { class: 'cap c2 grow' }, can ? `Checked ${ago(i.checkedAt)}` : `Updated ${ago(i.checkedAt)}, when you visited`),
      can ? h('button', { class: 'lk', disabled: S.busy, onclick: () => check(i) }, h('span', { class: S.busy ? 'spin' : '' }, icon('refresh', 14)), S.busy ? 'Checking' : 'Check now') : h('button', { class: 'lk', onclick: () => go(i.url) }, 'Open page', icon('ext', 14)));
  }

  function tracked(i, withOpen) {
    const s = summary(i), b = h('div', { class: 'body' }), full = withOpen ? null : menu(i);
    b.append(prod(i, 48, full, stuck(i) ? i.storeName : undefined));
    if (stuck(i)) {
      const why = i.problem === 'gone' ? `${i.storeName} says this page no longer exists.` : i.problem === 'currency' ? `${i.storeName} is showing this price in another currency, so we can’t compare it.` : i.problem === 'blocked' ? `${i.storeName} didn’t let us open the page.` : `${i.storeName} may have changed the page, or the item is gone.`;
      b.append(h('div', null, h('div', { class: 'pline' }, big(s.cur, i.currency), h('span', { class: 'pill warn' }, old(i.checkedAt))), h('div', { class: 'c2' }, `This is the last price we read, on ${day(i.checkedAt)}.`)),
        h('div', { class: 'note' }, icon('alert', 20), h('div', null, h('div', { class: 'med' }, 'We can’t read the price right now'), h('div', { class: 'cap' }, `${why} Open it and we’ll try again. Your price history is safe.`))),
        h('div', { class: 'opts' }, h('button', { class: 'btn p', onclick: () => go(i.url) }, `Open on ${i.storeName}`, icon('ext')), h('button', { class: 'btn s', onclick: () => stop(i) }, 'Stop tracking')));
      return [h('div', { class: 'scroll' }, b), auto(i) && h('footer', null, h('span', { class: 'cap c2 grow' }, `Last tried ${ago(i.triedAt)}`), h('button', { class: 'lk', disabled: S.busy, onclick: () => check(i) }, h('span', { class: S.busy ? 'spin' : '' }, icon('refresh', 14)), S.busy ? 'Trying' : 'Try again'))];
    }
    b.append(h('div', null, h('div', { class: 'pline' }, big(s.cur, i.currency), pill(s)), h('div', { class: 'c2' }, reason(i, s))));
    if (s.verdict === 'early') {
      const n = Math.min(s.days + 1, WAIT_DAYS);
      b.append(h('div', null, h('div', { class: 'days', 'aria-hidden': 'true' }, Array.from({ length: WAIT_DAYS }, (_, k) => h('i', { class: k < n ? 'on' : '' }))), h('div', { class: 'between cap c2' }, h('span', null, `Day ${n} of ${WAIT_DAYS}`), h('span', null, `First verdict around ${day(s.start + WAIT_DAYS * DAY)}`))));
    } else b.append(chart(i, s));
    b.append(alertRow(i));
    if (!auto(i)) b.append(h('div', { class: 'cap c2 info' }, visitLine(i.storeName)));
    if (withOpen) b.append(h('button', { class: 'btn p', onclick: () => go(i.url) }, `Open on ${i.storeName}`, icon('ext')));
    return [h('div', { class: 'scroll' }, b), checkFoot(i)];
  }

  // The two alert choices, used when tracking and when editing.
  function chooser(price, currency, start) {
    const box = h('div', { class: 'opts', role: 'radiogroup', 'aria-label': 'Tell me when' }), out = { box, ontype: null };
    const st = Object.assign({ type: 'percent', text: '' }, start), pct = S.v2.settings.pct, r2 = v => Math.round(v * 100) / 100;
    const whole = !['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'SGD'].includes(currency), nice = v => (whole ? Math.round(v) : r2(v));
    const val = () => PHT.parseMoney(st.text, currency), typed = v => (whole || Number.isInteger(v) ? String(v) : v.toFixed(2));
    function hint() { const v = val(); if (!v) return 'Type a price'; if (v >= price) return 'Not below today’s price'; const p = Math.round((1 - v / price) * 100); return p > 60 ? `${p}% below. That’s unlikely` : p < 1 ? 'Just below today' : `${p}% below today`; }
    function redraw(focus) {
      const on = st.type === 'price', base = st.base || price;
      const radio = (type, label, right, extra) => h('div', { class: 'opt' + (st.type === type ? ' on' : '') }, h('label', null, h('input', { type: 'radio', name: 'alert', checked: st.type === type, onchange: () => { st.type = type; redraw(type === 'price'); } }), h('span', { class: 'grow med' }, label), h('span', { class: 'cap c2 r' }, right)), extra);
      const input = on && h('input', { inputmode: 'decimal', 'aria-label': 'Your price', value: st.text, placeholder: typed(nice(price * 0.8)), oninput: e => { st.text = e.target.value; box.querySelector('.opt.on .r').textContent = hint(); picks(); } });
      const pk = on && h('div', { class: 'picks' }, [5, 10, 20].map(n => h('button', { class: 'pick', 'data-n': n, onclick: () => { st.text = typed(nice(price * (1 - n / 100))); input.value = st.text; box.querySelector('.opt.on .r').textContent = hint(); picks(); } }, `${n}% less`)));
      const picks = () => { for (const b of pk.children) b.classList.toggle('on', val() === nice(price * (1 - b.dataset.n / 100))); };
      box.replaceChildren(radio('percent', `It drops ${st.pct || pct}%`, `${money(r2(base * (1 - (st.pct || pct) / 100)), currency)} or less`), radio('price', 'It hits my price', on ? hint() : 'Set a price', on && h('div', { class: 'more' }, h('div', { class: 'field' }, h('span', { class: 'c2' }, sym(currency)), input), pk)));
      if (out.ontype) out.ontype(st.type);
      if (on) { picks(); if (focus) { input.focus(); input.select(); } }
    }
    redraw();
    return Object.assign(out, { get: () => { if (st.type === 'percent') return { type: 'percent', pct: st.pct || pct, base: st.base || price }; const v = val(); if (v && v < price * 10) return { type: 'price', price: r2(v) }; box.querySelector('.field input').focus(); say('Type a price first'); return null; } });
  }

  // ---------- Screens ----------
  const V = {
    email() {
      const m = S.mail, input = h('input', { type: 'email', autocomplete: 'email', 'aria-label': 'Email', value: m.address, 'aria-invalid': m.error ? 'true' : null, oninput: e => { m.address = e.target.value; clear(m); } });
      const go2 = async () => { m.address = input.value.trim(); if (!input.checkValidity() || !m.address) { m.error = WHY.email; return draw(); } m.busy = true; draw(); const r = await ask('emailStart', { address: m.address, next: m.next }); m.busy = false; if (r.error) { m.error = why(r); return draw(); } m.error = ''; m.code = ''; S.v2 = await ask('state'); show('code'); };
      queueMicrotask(() => { const f = app.querySelector('input[type=email]'); if (f && !m.busy) f.focus(); });
      return [sub('Email alerts', () => show(m.from)), h('form', { class: 'body g20 scroll', novalidate: true, onsubmit: e => { e.preventDefault(); if (!m.busy) go2(); } }, h('div', null, h('h1', null, 'Where should we email you?'), h('div', { class: 'c2', style: 'margin-top:4px' }, 'We’ll send one email when a price you track hits your alert. No newsletters.')),
        h('div', null, h('div', { class: 'med', style: 'margin-bottom:8px' }, 'Email'), h('div', { class: 'field' }, input), m.error && h('div', { class: 'cap danger', role: 'alert', style: 'margin-top:6px' }, m.error)),
        h('button', { class: 'btn p', disabled: !!m.busy }, m.busy ? 'Sending' : 'Send me a code'),
        h('div', { class: 'info' }, h('div', { class: 'med', style: 'margin-bottom:4px' }, 'What leaves your browser'), h('div', { class: 'cap c2' }, 'Your email, and the items you turn email on for. Everything else stays on this computer. You can delete it any time in Settings.')),
        h('div', { class: 'cap c2' }, 'Prices are checked while Chrome is open on your computer.'))];
    },
    code() {
      const m = S.mail, pend = S.v2.pending;
      if (!pend) { S.view = 'email'; return V.email(); }
      const left = Math.max(0, Math.ceil((pend.at + 6e4 - Date.now()) / 1000));
      const boxes = h('div', { class: 'code', 'aria-hidden': 'true' }, Array.from({ length: 6 }, (_, k) => h('span', { class: k === Math.min((m.code || '').length, 5) ? 'on' : '' }, (m.code || '')[k] || '')));
      const submit = async () => { if ((m.code || '').length < 6 || m.busy) return; m.busy = true; draw(); const r = await ask('emailVerify', { code: m.code }); m.busy = false; if (r.error) { m.error = why(r); m.code = ''; return draw(); } S.mail = null; S.v2 = await ask('state'); say('Email alerts are on'); if (r.next && S.v2.items[r.next]) { S.open = r.next; show(S.page.product && S.page.product.url === r.next ? 'page' : 'item'); } else show('settings'); };
      const input = h('input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', 'aria-label': '6-digit code', value: m.code || '', oninput: e => { m.code = e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); clear(m); [...boxes.children].forEach((b, k) => { b.textContent = m.code[k] || ''; b.className = k === Math.min(m.code.length, 5) ? 'on' : ''; }); if (m.code.length === 6) submit(); } });
      queueMicrotask(() => { const f = app.querySelector('.codebox input'); if (f && !m.busy) f.focus(); });
      const resend = h('button', { type: 'button', class: 'lk', disabled: left > 0, onclick: async () => { const r = await ask('emailStart', { address: pend.address, next: pend.next }); m.error = r.error ? why(r) : ''; S.v2 = await ask('state'); draw(); } }, left ? `Send a new code in 0:${String(left).padStart(2, '0')}` : 'Send a new code');
      if (left) { const t = setInterval(() => { const n = Math.ceil((pend.at + 6e4 - Date.now()) / 1000); resend.disabled = n > 0; resend.textContent = n > 0 ? `Send a new code in 0:${String(n).padStart(2, '0')}` : 'Send a new code'; if (n <= 0 || !document.contains(resend)) clearInterval(t); }, 1000); }
      const change = () => { ask('emailCancel'); S.v2.pending = null; m.address = pend.address; m.next = pend.next; m.error = ''; show('email'); };
      return [sub('Email alerts', change), h('form', { class: 'body g20', onsubmit: e => { e.preventDefault(); submit(); } }, h('div', null, h('h1', null, 'Enter the 6-digit code'), h('div', { class: 'c2', style: 'margin-top:4px;overflow-wrap:anywhere' }, `We sent it to ${pend.address}. It works for 10 minutes. If you can’t find it, check your spam folder.`)),
        h('div', null, h('div', { class: 'codebox' }, boxes, input), m.error && h('div', { class: 'cap danger', role: 'alert', style: 'margin-top:6px' }, m.error)), h('button', { class: 'btn p', disabled: !!m.busy }, m.busy ? 'Checking' : 'Turn on email alerts'),
        h('div', { class: 'between' }, resend, h('button', { type: 'button', class: 'lk', onclick: change }, 'Change email')))];
    },
    page() {
      const p = S.page, url = S.tab && S.tab.url, item = p.product ? S.v2.items[p.product.url] : url ? S.v2.items[PHT.canonical(url)] : null;
      if (p.reason === 'loading') return [top(), h('div', { class: 'load' }, h('span', { class: 'spin' }, icon('refresh', 20)))];
      if (item && item.tracked) return [top(), ...tracked(item, false)];
      if (p.product) return [top(), ...found(p.product)];
      return [top(), ...(S.needs ? access(S.needs) : p.reason === 'store' ? unsupported() : p.reason === 'price' ? unread() : notProduct())];
    },
    list() {
      const all = items();
      if (!all.length) return [top(), h('div', { class: 'body g20' }, h('div', { style: 'padding-top:8px' }, h('h1', null, 'Nothing tracked yet'), h('div', { class: 'c2', style: 'margin-top:4px' }, 'Open a product on any of these stores, click the extension, then press Track this price.')), chips()), h('footer', null, h('span', { class: 'cap c2 grow' }, 'Shop somewhere else?'), h('button', { class: 'lk', onclick: request }, 'Request a store'))];
      const rows = all.map(i => ({ i, s: summary(i) })), good = rows.filter(r => r.s.verdict === 'good' && !stuck(r.i) && r.i.inStock).sort((a, b) => a.s.diff - b.s.diff), rest = rows.filter(r => !good.includes(r)).sort((a, b) => a.s.diff - b.s.diff);
      const l = h('div', { class: 'list scroll' });
      if (good.length) l.append(group('Good price now', 'vs usual price'), ...good.map(row));
      if (rest.length) l.append(group('Watching', good.length ? '' : 'vs usual price'), ...rest.map(row));
      const newest = Math.max(0, ...all.filter(auto).map(i => i.triedAt));
      return [top(), l, h('footer', null, h('span', { class: 'cap c2 grow' }, newest ? `Checked ${ago(newest)}${soon()}` : 'Updates when you visit'), h('button', { class: 'lk', onclick: request }, 'Request a store'))];
    },
    item() {
      const i = S.v2.items[S.open];
      if (!i || !i.tracked) { S.view = 'list'; return V.list(); }
      return [sub('Watchlist', () => show('list'), menu(i)), ...tracked(i, true)];
    },
    alert() {
      const i = S.v2.items[S.open], cur = lastPrice(i), a = i.alert, c = chooser(cur, i.currency, a.type === 'price' ? { type: 'price', text: String(a.price) } : { type: 'percent', pct: a.pct, base: a.base });
      return [sub('Edit alert', () => show(S.back)), h('div', { class: 'body scroll' }, prod(i, 48), h('div', null, big(cur, i.currency), h('div', { class: 'med', style: 'margin:16px 0 8px' }, 'Tell me when'), c.box),
        h('button', { class: 'btn p', onclick: async () => { const x = c.get(); if (!x) return; await ask('alert', { url: i.url, alert: x }); await refresh(); say('Alert saved'); show(S.back); } }, 'Save alert'))];
    },
    settings() {
      const s = S.v2.settings, save = patch => ask('settings', { patch }).then(refresh);
      const row = (label, right) => h('label', { class: 'set' }, h('span', { class: 'grow' }, label), right);
      const sw = (k, on) => h('input', { type: 'checkbox', role: 'switch', class: 'sw', checked: on, onchange: e => save({ [k]: e.target.checked }) });
      const pick = (k, opts, v) => h('select', { onchange: e => save({ [k]: Number(e.target.value) }) }, (opts.some(o => o[0] === v) ? opts : [[v, k === 'pct' ? `${v}%` : `Every ${v} min`], ...opts]).map(([a, b]) => h('option', { value: a, selected: a === v }, b)));
      const n = Object.keys(S.v2.items).length, any = items().length;
      return [sub('Settings', () => { S.wipe = false; show(S.back === 'settings' ? 'page' : S.back); }), h('div', { class: 'list scroll' },
        group('Alerts'), row('Tell me when a price drops', pick('pct', [5, 10, 15, 20, 30].map(x => [x, `${x}%`]), s.pct)), row('Chrome notifications', sw('notify', s.notify)), row('Back in stock', sw('stock', s.stock)), row('Quiet hours, 10 pm to 8 am'.replace('10 pm', clock(s.quietFrom)).replace('8 am', clock(s.quietTo)), sw('quiet', s.quiet)),
        CFG.emailApi && group('Email'), CFG.emailApi && (S.v2.email ? h('div', { class: 'set' }, h('span', { class: 'grow one' }, mask(S.v2.email.address)), h('button', { class: 'lk', onclick: () => askEmail() }, 'Change'), h('button', { class: 'lk danger', onclick: async e => { e.currentTarget.disabled = true; const r = await ask('emailOff'); S.wipeError = r.error ? why(r) : ''; await refresh(); say(r.error ? S.wipeError : 'Your email was deleted'); } }, 'Remove')) : h('button', { class: 'set', onclick: () => askEmail() }, h('span', { class: 'grow' }, 'Email alerts'), h('span', { class: 'c2' }, 'Add email'))),
        S.wipeError && h('div', { class: 'cap danger', role: 'alert', style: 'padding:0 16px 8px' }, S.wipeError),
        group('Checking'), row('Check prices', pick('every', [[60, 'Every hour'], [180, 'Every 3 hours'], [360, 'Every 6 hours'], [720, 'Every 12 hours'], [1440, 'Once a day']], s.every)), row('Badge on product pages', sw('badge', s.badge !== false)),
        h('button', { class: 'set', onclick: () => show('stores') }, h('span', { class: 'grow' }, 'Stores'), h('span', { class: 'c2' }, `${PHT.STORES.filter(x => x.listed).length} stores`)),
        group('Your data'), h('button', { class: 'set', disabled: !any, onclick: () => exportCsv(items()) }, h('span', { class: 'grow' }, 'Export price history'), h('span', { class: 'c2' }, 'CSV')),
        S.wipe ? h('div', { class: 'set' }, h('span', { class: 'grow cap' }, `Delete ${n} ${n === 1 ? 'item' : 'items'} and all history?`), h('button', { class: 'sm', onclick: () => { S.wipe = false; draw(); } }, 'Keep'), h('button', { class: 'sm danger', onclick: async () => { const r = await ask('wipe'); S.wipe = false; S.wipeError = r && r.error ? why(r) + ' Nothing was deleted.' : ''; await refresh(); say(S.wipeError || 'Everything was deleted'); } }, 'Delete'))
          : h('button', { class: 'set danger', onclick: () => { S.wipe = true; draw(); } }, 'Delete everything')),
      h('footer', null, h('span', { class: 'cap c2 grow' }, `Version ${chrome.runtime.getManifest().version}`), h('button', { class: 'lk', onclick: () => go(CFG.privacyUrl) }, 'Privacy'), h('button', { class: 'lk', onclick: () => go('mailto:' + CFG.supportEmail) }, 'Help'))];
    },
    stores() {
      return [sub('Stores', () => show('settings')), h('div', { class: 'list scroll' }, group('Checks automatically'), PHT.STORES.filter(s => s.auto).map(s => h('div', { class: 'set' }, s.name)), group('Updates when you visit'), PHT.STORES.filter(s => !s.auto).map(s => h('div', { class: 'set' }, s.name))), h('footer', null, h('span', { class: 'cap c2 grow' }, 'Shop somewhere else?'), h('button', { class: 'lk', onclick: request }, 'Request a store'))];
    }
  };
  const clock = n => `${n % 12 || 12} ${n < 12 ? 'am' : 'pm'}`;
  const group = (a, b) => h('div', { class: 'grp cap c2' }, h('span', { class: 'grow' }, a), b);

  function row({ i, s }) {
    let meta = `${i.storeName} · ${auto(i) ? ago(i.checkedAt) : 'Updates when you visit'}`, cls = 'c2', end, ecls = 'c2';
    const p = Math.round(Math.abs(s.diff) * 100);
    if (stuck(i)) { meta = `${i.storeName} · Couldn’t read the price`; cls = 'warn'; end = old(i.checkedAt); }
    else if (!i.inStock) { meta = `${i.storeName} · Out of stock`; end = ''; }
    if (end === undefined) { if (s.verdict === 'early') end = `Day ${Math.min(s.days + 1, WAIT_DAYS)} of ${WAIT_DAYS}`; else if (p < 1) end = 'Usual price'; else { end = `${p}% ${s.diff < 0 ? 'lower' : 'higher'}`; if (s.verdict === 'good') ecls = 'good'; } }
    return h('button', { class: 'item', onclick: () => { S.open = i.url; S.menu = false; show('item'); } }, pic(i.image, 44), h('span', { class: 'grow' }, h('span', { class: 'med one', style: 'display:block' }, i.title), h('span', { class: `cap one ${cls}`, style: 'display:block;margin-top:2px' }, meta)), h('span', { class: 'end' }, h('span', { class: 'med', style: 'display:block' }, money(s.cur, i.currency)), h('span', { class: `cap ${ecls}`, style: 'display:block;margin-top:2px' }, end)));
  }

  function found(p) {
    const past = S.v2.items[p.url], before = past && past.currency === p.currency ? past : null, can = !!(PHT.forUrl(p.url) || {}).auto, mail = CFG.emailApi && can && h('input', { type: 'checkbox', role: 'switch', class: 'sw', checked: !!(S.v2.email && before && before.email) }), c = chooser(p.price, p.currency);
    // With the price field open there's no room for the email row, so it moves to after tracking.
    const mailRow = mail && h('label', { class: 'row info mailrow' }, icon('mail', 20), h('div', { class: 'grow' }, h('div', { class: 'med' }, 'Email me too'), h('div', { class: 'cap c2 one' }, S.v2.email ? `To ${mask(S.v2.email.address)}` : 'For when you’re away from your laptop')), mail);
    const under = h('div', { class: 'cap c2 center' });
    c.ontype = t => { const own = t === 'price'; if (mailRow) mailRow.style.display = own ? 'none' : ''; under.textContent = !can ? visitLine(p.storeName) : own && mailRow ? 'You can add email alerts after' : `Checked ${every()} while Chrome is open`; };
    c.ontype('percent');
    return [h('div', { class: 'body scroll' }, prod(p, 64), h('div', null, big(p.price, p.currency), h('div', { class: 'cap c2', style: 'margin-top:4px' }, before ? `You tracked this before. Your history since ${day(before.points[0].t)} is still here.` : 'No price history yet. We start recording when you track it, and need about two weeks to say if a price is good.')),
      h('div', null, h('div', { class: 'med', style: 'margin-bottom:8px' }, can ? 'Tell me when' : 'What price are you waiting for?'), c.box),
      mailRow,
      h('button', { class: 'btn p', onclick: async e => { const a = c.get(); if (!a) return; e.currentTarget.disabled = true; if (S.undo) { clearTimeout(S.undo.timer); S.undo = null; } const want = !!(mail && mail.checked && a.type === 'percent'), has = !!S.v2.email; await ask('track', { product: p, alert: a, email: want }); say('Now tracking'); await refresh(); poke(); if (want && !has) askEmail(p.url); } }, 'Track this price'),
      under)];
  }
  const every = () => ({ 60: 'every hour', 1440: 'once a day' }[S.v2.settings.every] || `every ${Math.round(S.v2.settings.every / 60)} hours`);

  function notProduct() {
    const st = S.tab && PHT.forUrl(S.tab.url), good = items().map(i => ({ i, s: summary(i) })).filter(r => r.s.verdict === 'good' && !stuck(r.i)).slice(0, 2);
    return [h('div', { class: 'scroll' }, h('div', { class: 'body' }, h('div', { class: 'shape', 'aria-hidden': 'true' }, h('b', { style: 'width:84px;height:84px;border-radius:8px' }), h('div', { style: 'display:flex;flex-direction:column;gap:8px;align-items:flex-start' }, h('i', { class: 'd', style: 'width:130px;height:8px' }), h('i', { style: 'width:90px;height:8px' }), h('span', null, '$249.00'), h('i', { class: 'd', style: 'width:110px;height:18px' }))),
      h('div', null, h('h1', null, 'Open a product to track it'), h('div', { class: 'c2', style: 'margin-top:4px' }, `You’re on ${st ? st.name : 'a store'}, but this isn’t a product page. Open an item so you can see its price and the Add to cart button, then come back here.`))),
      good.length ? h('div', { class: 'list', style: 'border-top:1px solid var(--hairline)' }, group('Good price now', 'vs usual price'), good.map(row)) : null)];
  }
  function unread() {
    const st = PHT.forUrl(S.tab.url);
    return [h('div', { class: 'body g20' }, h('div', null, h('h1', null, 'We can’t read this price'), h('div', { class: 'c2', style: 'margin-top:4px' }, `This looks like a product on ${st.name}, but we couldn’t find a price we trust. It may be out of stock, or you may need to pick a size or colour first.`)), h('button', { class: 'btn p', onclick: () => { S.page = { reason: 'loading' }; draw(); readPage(); } }, 'Try again'))];
  }
  function unsupported() {
    const web = S.tab && /^https?:/.test(S.tab.url || ''), d = web ? domain(S.tab.url) : '';
    return [h('div', { class: 'body g20' }, h('div', null, h('h1', null, web ? 'We can’t track this store yet' : 'Open a store to start'), h('div', { class: 'c2', style: 'margin-top:4px;overflow-wrap:anywhere' }, web ? `${d} isn’t on our list. Ask for it and we’ll look at adding it in a later update.` : 'Go to a product on one of these stores, then click the extension again.')), web && h('button', { class: 'btn p', onclick: request }, 'Request this store'), h('div', null, h('div', { class: 'cap c2' }, 'Works on'), chips()))];
  }
  function access(st) {
    const li = t => h('div', null, icon('tick', 18), h('span', null, t));
    return [h('div', { class: 'body g20' }, h('div', null, h('h1', null, `Track prices on ${st.name}?`), h('div', { class: 'c2', style: 'margin-top:4px' }, `${st.name} is new in this version, so Chrome will ask you to allow it first.`)), h('div', { class: 'card ticks' }, li('Reads the name, price and stock on product pages'), li(`Checks the items you track ${every()}`), li('Doesn’t read your cart, account or payments')),
      h('div', { class: 'opts' }, h('button', { class: 'btn p', onclick: async () => { if (await chrome.permissions.request({ origins: [`https://${st.host}/*`, `https://*.${st.host}/*`] })) { S.needs = null; S.page = { reason: 'loading' }; draw(); readPage(); } } }, `Allow on ${st.host}`), h('button', { class: 'btn t', onclick: () => show('list') }, 'Not now')))];
  }

  // ---------- Actions ----------
  async function check(i) {
    S.busy = true; draw();
    try { await ask('check', { url: i.url }); } catch { /* the item keeps its last state */ }
    S.busy = false; await refresh(); const n = S.v2.items[i.url]; say(n.fails ? 'Couldn’t read the price' : 'Price checked');
  }
  async function stop(i) {
    S.menu = false; await ask('untrack', { url: i.url }); clearTimeout(S.undo && S.undo.timer);
    S.undo = { url: i.url, timer: setTimeout(() => { S.undo = null; draw(); }, 7000) };
    if (S.view === 'item') S.view = 'list';
    await refresh(); say('Stopped tracking'); poke();
  }
  async function undo() { const u = S.undo; clearTimeout(u.timer); S.undo = null; await ask('retrack', { url: u.url }); await refresh(); poke(); }
  const poke = () => { if (S.tab && S.tab.id > 0) chrome.tabs.sendMessage(S.tab.id, { type: 'refresh' }, () => void chrome.runtime.lastError); };

  function exportCsv(list) {
    // A leading = + - @ would run as a formula in a spreadsheet, so those cells get a quote mark first.
    const cell = v => { let t = String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    const rows = [['Product', 'Store', 'Date', 'Price', 'Currency', 'Link']];
    for (const i of list) for (const p of i.points) rows.push([i.title, i.storeName, new Date(p.t).toISOString().slice(0, 16).replace('T', ' '), p.price, i.currency, i.url]);
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })), download: `price-history-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); say('Exported');
  }

  // ---------- Running ----------
  function draw() {
    const sc = app.querySelector('.scroll'), y = sc ? sc.scrollTop : 0, same = app.dataset.view === S.view;
    app.replaceChildren(...V[S.view]().flat().filter(Boolean));
    if (S.undo) app.append(h('div', { class: 'toast' }, h('span', null, 'Stopped tracking'), h('button', { class: 'lk', onclick: undo }, 'Undo')));
    app.dataset.view = S.view;
    const n = app.querySelector('.scroll'); if (n && same) n.scrollTop = y;
  }
  function show(v) { S.view = v; S.menu = false; draw(); }
  async function refresh() { S.v2 = await ask('state'); await timer(); draw(); }
  async function timer() { const a = await chrome.alarms.get('checkPrices'); S.next = a ? a.scheduledTime : 0; }

  async function readPage() {
    const t = S.tab, st = t && PHT.forUrl(t.url || '');
    S.needs = null;
    if (!st) { S.page = { reason: 'store' }; return draw(); }
    if (st.optional && !(await chrome.permissions.contains({ origins: [`https://${st.host}/*`] }))) { S.needs = st; S.page = { reason: 'access' }; return draw(); }
    const get = () => new Promise(r => !(t.id > 0) ? r(null) : chrome.tabs.sendMessage(t.id, { type: 'read' }, x => r(chrome.runtime.lastError ? null : x)));
    let r = await get();
    if (!r) { // the tab was open before the extension was installed or updated
      try { await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['lib/stores.js', 'lib/reader.js', 'lib/history.js', 'content.js'] }); r = await get(); } catch { /* not allowed here */ }
    }
    S.page = r || { reason: PHT.isProductUrl(t.url) ? 'price' : 'page' };
    if (S.page.product) { const i = S.v2.items[S.page.product.url]; if (i && i.tracked) S.v2 = await ask('state'); }
    if (S.view === 'page') draw();
  }

  document.addEventListener('click', e => { if (S.menu && !e.target.closest('.menuwrap')) { S.menu = false; draw(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.menu) { e.preventDefault(); S.menu = false; draw(); const b = app.querySelector('[aria-label=More]'); if (b) b.focus(); } });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.v2 && S.v2 && c.v2.newValue && !['alert', 'settings', 'email', 'code'].includes(S.view) && !(S.view === 'page' && app.querySelector('.opts input'))) { S.v2 = c.v2.newValue; draw(); } });

  (async () => {
    const [[tab], v2] = await Promise.all([chrome.tabs.query({ active: true, currentWindow: true }), ask('state')]);
    S.tab = tab || null; S.v2 = v2; await timer();
    // Chrome closes the popup when people go to read the code. Pick up where they left off.
    if (v2.pending && Date.now() - v2.pending.at < 6e5) { S.mail = { next: v2.pending.next, address: v2.pending.address, code: '', error: '', from: 'page' }; S.view = 'code'; }
    draw(); readPage();
  })();
})();
