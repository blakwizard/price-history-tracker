// Runs on store pages. Reads the product, and shows a small badge on product pages only.
(() => {
  if (globalThis.__phtLoaded) return;
  globalThis.__phtLoaded = true;
  const PHT = globalThis.PHT;
  let firstUrl = PHT.canonical(location.href), at = location.href, host = null, hidden = false, run = 0;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const send = m => new Promise(r => { try { chrome.runtime.sendMessage(m, x => { void chrome.runtime.lastError; r(x && x.ok ? x.data : null); }); } catch { r(null); } });

  async function readNow() {
    const store = PHT.forUrl(location.href);
    // Some stores swap products without a full page load and leave the old product's data behind.
    // Then we read a fresh copy of the page instead.
    if (store && store.auto && PHT.canonical(location.href) !== firstUrl && PHT.isProductUrl(location.href) !== false) {
      try {
        const res = await fetch(location.href, { credentials: 'include' });
        if (res.ok) return PHT.readProduct(new DOMParser().parseFromString(await res.text(), 'text/html'), location.href);
      } catch { /* fall through */ }
      return { reason: 'price', store: store.name };
    }
    return PHT.readProduct(document, location.href);
  }

  async function readWithRetry(times) {
    let r;
    for (let i = 0; i < times; i++) { r = await readNow(); if (r.product || r.reason !== 'price') return r; await wait(900); }
    return r;
  }

  async function visit() {
    const mine = ++run;
    removeBadge();
    if (PHT.isProductUrl(location.href) === false) return;
    const r = await readWithRetry(6);
    if (mine !== run || !r.product) return;
    const d = await send({ type: 'seen', product: r.product });
    if (mine === run && d && d.badge && !hidden) showBadge(r.product, d.item);
  }

  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !m) return;
    if (m.type === 'read') { readWithRetry(3).then(reply); return true; }
    if (m.type === 'refresh') { visit(); }
  });

  let watcher = 0;
  function removeBadge() { clearInterval(watcher); if (host) host.remove(); host = null; }

  // Stores often keep a chat button or a cookie bar in this corner. Sit above whatever is there.
  function findRoom() {
    if (!host || document.hidden) return;
    const r = host.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight;
    if (!r.width) return;
    let bottom = 20;
    for (let turn = 0; turn < 4; turn++) {
      let top = null;
      for (const fx of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const fy of [0.05, 0.5, 0.95]) {
        for (const e of document.elementsFromPoint(W - 20 - r.width + r.width * fx, H - bottom - r.height + r.height * fy)) {
          if (e === host) continue;
          let f = e; // only things pinned to the window count, not the page behind
          while (f && f !== document.body && f !== document.documentElement && !/fixed|sticky/.test(getComputedStyle(f).position)) f = f.parentElement;
          if (!f || f === document.body || f === document.documentElement) continue;
          const b = e.getBoundingClientRect();
          if (b.height < H * 0.45 && b.top > H * 0.3) top = top === null ? b.top : Math.min(top, b.top);
        }
      }
      if (top === null) break;
      const next = Math.round(H - top + 12);
      if (next <= bottom) break;
      bottom = next;
    }
    if (bottom + r.height > H * 0.7) bottom = 20; // no sensible place above: stay put
    host.style.bottom = bottom + 'px';
  }

  function showBadge(p, item) {
    const H = globalThis.PHT;
    let title = 'Track this price', sub = `${H.money(p.price, p.currency)} today`, dot = '';
    if (item) {
      const s = H.summary(item);
      if (s.verdict === 'early') { title = 'Too early to say'; sub = `Day ${Math.min(s.days + 1, H.WAIT_DAYS)} of ${H.WAIT_DAYS}`; }
      else if (s.verdict === 'good') { title = 'Good price'; dot = '#16A34A'; sub = s.cur === s.low ? `Lowest in ${s.days} days` : `${H.money(s.usual - s.cur, item.currency)} below usual`; }
      else { title = s.verdict === 'high' ? 'Higher than usual' : 'Usual price'; dot = '#A3A3A3'; sub = s.cur > s.low ? `${H.money(s.cur - s.low, item.currency)} above its lowest` : `Hasn’t moved in ${s.days} days`; }
    }
    host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483000;transition:bottom .2s ease-out';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      :host{color-scheme:light dark}
      .w{position:relative;animation:in .22s cubic-bezier(.2,.8,.2,1)}
      @keyframes in{from{opacity:0;transform:translateY(8px)}}
      button{all:unset;box-sizing:border-box;cursor:pointer;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
      .b{display:flex;align-items:center;gap:10px;padding:8px 14px 8px 8px;background:#fff;color:#0a0a0a;border:1px solid #e5e5e5;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.12);transition:transform .15s ease-out}
      .b:active{transform:scale(.98)} button:focus-visible{outline:2px solid #0a0a0a;outline-offset:2px}
      .m{width:32px;height:32px;border-radius:8px;background:#0a0a0a;display:grid;place-items:center;flex:none}
      .t{font-size:14px;line-height:20px;font-weight:500;display:flex;align-items:center;gap:6px}.d{width:8px;height:8px;border-radius:50%}
      .s{font-size:13px;line-height:18px;color:#737373}
      .x{position:absolute;top:-8px;right:-8px;width:24px;height:24px;border-radius:50%;background:#fff;border:1px solid #e5e5e5;color:#525252;display:grid;place-items:center;opacity:0;transition:opacity .15s}
      .w:hover .x,.x:focus-visible{opacity:1}
      @media (prefers-color-scheme:dark){.b,.x{background:#262626;color:#fafafa;border-color:#404040}.s{color:#a3a3a3}.m{background:#fafafa}.m path{stroke:#0a0a0a!important}button:focus-visible{outline-color:#fafafa}}
      @media (prefers-reduced-motion:reduce){.w{animation:none}.b{transition:none}}
    </style><div class="w"><button class="b"><span class="m"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 7H10V12.5H15.5V18H20" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span><span class="t"></span><span class="s"></span></span></button><button class="x" aria-label="Hide"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>`;
    const t = root.querySelector('.t');
    if (dot) { const i = document.createElement('i'); i.className = 'd'; i.style.background = dot; t.append(i); }
    t.append(title);
    const sEl = root.querySelector('.s'); sEl.textContent = sub;
    root.querySelector('.b').addEventListener('click', async e => { if (e.isTrusted && !(await send({ type: 'openPopup' }))) sEl.textContent = 'Click the icon in your toolbar'; });
    root.querySelector('.x').addEventListener('click', () => { hidden = true; removeBadge(); });
    document.documentElement.append(host);
    findRoom();
    watcher = setInterval(findRoom, 1500); // chat buttons usually arrive late
  }

  // Stores that change page without reloading.
  setInterval(() => { if (location.href !== at) { const was = PHT.canonical(at); at = location.href; if (PHT.canonical(at) !== was) visit(); } }, 700);
  visit();
})();
