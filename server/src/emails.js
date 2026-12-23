const PHT = globalThis.PHT;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT = "font-family:Geist,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MARK = `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="btn" width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;background:#0a0a0a;border-radius:9px;color:#ffffff;${FONT};font-size:18px;line-height:36px;font-weight:500">&#8600;</td></tr></table>`;

const shell = (preview, inner, foot) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><style>
@media (prefers-color-scheme:dark){.bg{background:#0a0a0a!important}.card{background:#171717!important}.t{color:#fafafa!important}.s{color:#a3a3a3!important}.line{border-color:#333!important}.btn{background:#fafafa!important;color:#0a0a0a!important}}
@media (max-width:480px){.pad{padding:24px 20px!important}}</style></head>
<body class="bg" style="margin:0;background:#f5f5f5"><div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#f5f5f5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="card" style="max-width:560px;background:#ffffff;border-radius:12px"><tr><td class="pad" style="padding:32px">${MARK}${inner}</td></tr>
<tr><td class="pad line s" style="padding:16px 32px 20px;border-top:1px solid #e5e5e5;${FONT};font-size:13px;line-height:20px;color:#737373">${foot}</td></tr></table></td></tr></table></body></html>`;
const h1 = t => `<h1 class="t" style="margin:24px 0 8px;${FONT};font-size:24px;line-height:30px;font-weight:500;letter-spacing:-.24px;color:#0a0a0a">${t}</h1>`;
const p = t => `<p class="s" style="margin:0 0 24px;${FONT};font-size:16px;line-height:24px;color:#737373">${t}</p>`;

export function codeEmail(code) {
  return {
    subject: `${code} is your Price History Tracker code`,
    html: shell('It works for 10 minutes.', h1('Your code') + p('Enter it in the extension to turn on email alerts. It works for 10 minutes.') +
      `<div class="t" style="${FONT};font-size:32px;line-height:40px;font-weight:500;letter-spacing:6px;color:#0a0a0a">${code}</div>`, 'Didn’t ask for this? You can ignore it. Nothing is turned on without the code.'),
    text: `Your code is ${code}\n\nEnter it in the extension to turn on email alerts. It works for 10 minutes.\n\nDidn't ask for this? You can ignore it. Nothing is turned on without the code.`
  };
}

export function alertEmail(a, stopOne, stopAll) {
  const m = v => PHT.money(v, a.currency), r = v => m(Math.round(v * 100) / 100).replace(/\.00$/, '');
  const drop = a.first && a.first > a.price ? a.first - a.price : 0, stock = a.kind === 'stock';
  const head = stock ? 'It’s back in stock' : drop ? `Down ${r(drop)} since you started tracking` : `It’s now ${m(a.price)}`;
  const why = [];
  if (!stock && a.target) why.push(`It reached your alert of ${m(a.target)} or less`);
  if (a.lowest && a.days > 0 && drop) why.push(`it’s the lowest price we’ve seen in ${a.days} ${a.days === 1 ? 'day' : 'days'}`);
  const line = why.length ? why.join(', and ').replace(/^i/, 'I') + '.' : `${a.store} has it for ${m(a.price)}.`;
  const short = a.title.length > 48 ? a.title.slice(0, 47).replace(/[\s,.;:–-]+$/, '') + '…' : a.title;
  const facts = [a.usual && ['Usual price', m(a.usual)], a.blackFriday && ['Black Friday', m(a.blackFriday)], ['Now', m(a.price)]].filter(Boolean);
  const F = `${FONT};`;
  const inner = h1(esc(head)) + p(esc(line)) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="line" style="border:1px solid #e5e5e5;border-radius:12px;border-collapse:separate"><tr>${a.image ? `<td width="88" style="padding:16px 0 16px 16px"><img src="${esc(a.image)}" width="88" height="88" alt="" style="display:block;width:88px;height:88px;object-fit:contain;border-radius:10px;background:#ffffff"></td>` : ''}
<td style="padding:16px"><div class="t" style="${F}font-size:14px;line-height:20px;font-weight:500;color:#0a0a0a">${esc(a.title)}</div><div class="s" style="${F}font-size:13px;line-height:18px;color:#737373;margin:4px 0">${esc(a.store)}</div><span class="t" style="${F}font-size:24px;line-height:30px;font-weight:500;color:#0a0a0a">${esc(m(a.price))}</span>${drop ? ` <span class="s" style="${F}font-size:14px;color:#737373;text-decoration:line-through">${esc(m(a.first))}</span>` : ''}</td></tr></table>` +
    (facts.length > 1 ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr>${facts.map(([k, v]) => `<td width="${Math.floor(100 / facts.length)}%" valign="top"><div class="s" style="${F}font-size:13px;line-height:18px;color:#737373">${k}</div><div class="t" style="${F}font-size:16px;line-height:24px;font-weight:500;color:#0a0a0a">${esc(v)}</div></td>`).join('')}</tr></table>` : '') +
    `<a href="${esc(a.url)}" class="btn" style="display:block;margin:24px 0;padding:12px 16px;border-radius:8px;background:#0a0a0a;color:#fafafa;text-align:center;text-decoration:none;${F}font-size:14px;line-height:20px;font-weight:500">Open on ${esc(a.store)}</a><div class="s" style="${F}font-size:13px;line-height:18px;color:#737373">Prices can change after we check. Look at the store’s price before you buy.</div>`;
  const link = (u, t) => `<a href="${esc(u)}" class="t" style="color:#0a0a0a;text-decoration:underline">${t}</a>`;
  return {
    subject: stock ? `Back in stock: ${short}` : `Now ${m(a.price)}: ${short}`,
    html: shell(line, inner, `You turned on email alerts for this item in Price History Tracker.<br>${link(stopOne, 'Stop emails for this item')} &nbsp; ${link(stopAll, 'Stop all emails')}`),
    text: `${head}\n${line}\n\n${a.title}\n${a.store}: ${m(a.price)}\n${facts.slice(0, -1).map(([k, v]) => `${k}: ${v}\n`).join('')}\nOpen it: ${a.url}\n\nPrices can change after we check. Look at the store's price before you buy.\n\nStop emails for this item: ${stopOne}\nStop all emails: ${stopAll}`
  };
}

export const page = (title, body, button) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f5f5;color:#0a0a0a;font:16px/24px -apple-system,"Segoe UI",Roboto,sans-serif}main{max-width:360px;margin:16px;padding:32px;background:#fff;border-radius:12px}h1{font-size:20px;line-height:28px;font-weight:500;margin:0 0 4px}p{margin:0;color:#737373}button{width:100%;height:44px;margin-top:24px;border:0;border-radius:8px;background:#0a0a0a;color:#fafafa;font:500 14px/20px inherit;font-family:inherit;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#0a0a0a;color:#fafafa}main{background:#171717}p{color:#a3a3a3}button{background:#fafafa;color:#0a0a0a}}</style><main><h1>${title}</h1><p>${body}</p>${button ? `<form method="post"><button>${button}</button></form>` : ''}</main></html>`;
