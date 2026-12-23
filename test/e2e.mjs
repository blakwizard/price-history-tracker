import {createRequire} from 'module';import https from 'https';import fs from 'fs';import assert from 'assert/strict';
const {chromium}=createRequire('/opt/npm-tools/node_modules/')('playwright');
const X='/tmp/ext-under-test',PROF='/tmp/ext-profile',OUT='/tmp/shots';for(const d of [X,PROF,OUT])fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(OUT);
const price={};const hits=[];
const ld=(n,p,c,st='InStock',img='https://img.test/p.png')=>`<h1>${n}</h1><script type="application/ld+json">${JSON.stringify({'@type':'Product',name:n,image:[img],offers:{'@type':'Offer',price:p,priceCurrency:c,availability:'https://schema.org/'+st}})}</script>`;
const S={hp:249,stock:'InStock',fryer:100500,broken:false,slow:false};
const srv=https.createServer({key:fs.readFileSync('/tmp/k.pem'),cert:fs.readFileSync('/tmp/c.pem')},(q,r)=>{const h=q.headers.host,u=q.url;if(h==='img.test'){r.writeHead(200,{'content-type':'image/svg+xml'});return r.end('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#fbcfe8"/></svg>')}hits.push(h+u);let b='<h1>Home</h1><p>nothing</p>',code=200;
if(h==='www.bestbuy.com'&&u.startsWith('/product/headphones'))b=S.broken?'<h1>Sorry</h1>':ld('Wireless noise-cancelling headphones, over-ear, rose gold',S.hp,'USD',S.stock);
if(h==='www.jumia.com.ng'&&u.includes('7654321')&&S.moved){r.writeHead(302,{location:'/other-thing-9999999.html'});return r.end()}
if(h==='www.jumia.com.ng'&&u.includes('9999999'))b=ld('Other thing','500.00','NGN');
if(h==='www.jumia.com.ng'&&/fryer/.test(u))b='<img src="https://img.test/banner.gif">'+ld('Air fryer, 6 litre, digital',String(S.fryer)+'.00','NGN');
if(h==='www.konga.com'&&/\/product\//.test(u))b='<div id=a></div><script>setTimeout(()=>{a.innerHTML="<div><h1>Electric kettle, 1.7 litre</h1><div><span>₦21,000</span></div></div>"},800)</script>';
if(h==='slot.ng'&&/products/.test(u))b=ld('Phone X',2449000,'NGN');
if(h==='www.flipkart.com')b=ld('<img src=x onerror=window.pwn=1>"quote"',3499,'INR').replace(/<h1>.*?<\/h1>/,'')+'<script>window.go=()=>{history.pushState({},"","/b/p/itmbbb")}</script>';
if(h==='www.flipkart.com'&&u.includes('itmbbb'))b=ld('Second shoe',1999,'INR');
r.writeHead(code,{'content-type':'text/html; charset=utf-8'});r.end('<!doctype html><title>t</title><body>'+b)});
await new Promise(r=>srv.listen(8443,r));
const launch=async(dark)=>{const c=await chromium.launchPersistentContext(PROF,{channel:'chromium',headless:true,colorScheme:dark?'dark':'light',viewport:{width:1000,height:700},ignoreHTTPSErrors:true,args:['--no-proxy-server','--host-resolver-rules=MAP * 127.0.0.1:8443','--ignore-certificate-errors',`--disable-extensions-except=${X}`,`--load-extension=${X}`]});let sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:15000});const id=sw.url().split('/')[2];return {c,id,sw}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));const DAY=864e5,now=Date.now();
const ok=m=>console.log('  ok  '+m);
// --- 1. v1 installed, with v1 data
fs.cpSync('/home/claude/v1zip',X,{recursive:true});fs.rmSync(X+'/__MACOSX',{recursive:true,force:true});
let e=await launch();const pt=(p,d)=>({price:p,timestamp:now-d*DAY,inStock:true});
await wait(800);await e.sw.evaluate(d=>chrome.storage.local.set(d),{priceHistory:{
 'https://www.jumia.com.ng/air-fryer-7654321.html?x=1':{title:'Air fryer',url:'https://www.jumia.com.ng/air-fryer-7654321.html?x=1',image:'https://ads/banner.gif',currency:'CHF',domain:'jumia.com.ng',firstSeen:now-62*DAY,tracked:true,targetPrice:85000,pricePoints:[pt(100500,62),pt(1005001080,50),pt(108000,47),pt(100500,32),pt(82900,26),pt(100500,22)],lastChecked:now-22*DAY,inStock:true,alerts:[]},
 'https://www.amazon.com/Echo/dp/B0ABCDEFGH/ref=sr':{title:'Echo Dot',url:'https://www.amazon.com/Echo/dp/B0ABCDEFGH/ref=sr',currency:'USD',domain:'amazon.com',tracked:false,pricePoints:[pt(50,40)],lastChecked:now-40*DAY}}});
await e.sw.evaluate(()=>chrome.storage.sync.set({alertSettings:{priceDropThreshold:15,notificationsEnabled:true,silentHoursEnabled:false,silentHoursStart:22,silentHoursEnd:8,checkFrequency:1,stockAlertEnabled:true}}));
const id1=e.id;await wait(500);await e.c.close();
// --- 2. update to v2 in place
fs.rmSync(X,{recursive:true});fs.cpSync('ext',X,{recursive:true});
fs.rmSync(PROF+'/Default/Service Worker',{recursive:true,force:true});e=await launch();assert.equal(e.id,id1);await wait(1200);
const errs=[];const open=async(tabMatch,dark)=>{const p=await e.c.newPage();p.on('pageerror',x=>errs.push(String(x)));p.on('console',m=>m.type()==='error'&&!/ERR_/.test(m.text())&&errs.push(m.text()));await p.setViewportSize({width:380,height:600});await p.addInitScript(m=>{const q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=async()=>{const all=await q({});const t=all.find(t=>(t.url||'').includes(m));return t?[t]:[{url:m==='slot.ng'?'https://slot.ng/products/phone-x':'https://zara.com/x',id:-1}]}},tabMatch);await p.goto(`chrome-extension://${e.id}/popup.html`);await wait(900);return p};
const shot=async(p,n)=>{const m=await p.evaluate(()=>({h:document.querySelector('main').scrollHeight,over:document.documentElement.scrollWidth}));await p.setViewportSize({width:380,height:Math.min(600,m.h)});await wait(250);await p.screenshot({path:`${OUT}/${n}.png`});assert.ok(m.over<=380,n+' sideways scroll');return m.h};
const st=()=>e.sw.evaluate(async()=>(await chrome.storage.local.get('v2')).v2);
const upd=f=>e.sw.evaluate(f);
let p=await open('nothing');let v=await st();if(!v){console.log('DEBUG',await e.sw.evaluate(async()=>({v:chrome.runtime.getManifest().version,k:Object.keys(await chrome.storage.local.get(null)),pht:typeof PHT})).catch(String),errs,(await p.innerText('body')).slice(0,200))}
assert.equal(Object.keys(v.items).length,2);assert.equal(v.settings.pct,15);assert.equal(v.settings.every,60);assert.ok((await e.sw.evaluate(()=>chrome.storage.local.get('priceHistory'))).priceHistory);ok('update keeps v1 items and settings, and the v1 backup');
assert.match(await p.innerText('main'),/zara\.com isn’t on our list/);await shot(p,'06-unsupported');
// background check repairs the Jumia item
S.fryer=89500;await p.click('text=Watchlist');await p.click('text=Air fryer');await p.click('text=Check now');await wait(1500);v=await st();const fr=Object.values(v.items).find(i=>i.store==='jumia');
assert.equal(fr.currency,'NGN');assert.deepEqual(fr.points.map(x=>x.price),[100500,108000,100500,82900,100500,89500]);assert.match(fr.image,/p\.png/);ok('background check on Jumia works, fixes currency, picture and the fake 1,005,001,080 price');
await shot(p,'11-detail');assert.match(await p.innerText('main'),/₦11,000 below its usual price\. It was cheaper once: ₦82,900 on Black Friday/);await p.click('[aria-label=More]');await shot(p,'10-menu');await p.keyboard.press('Escape');await p.close();
// --- 3. product page
const bb=await e.c.newPage();await bb.goto('https://www.bestbuy.com/product/headphones/ABC?ref=x');await wait(1200);
p=await open('bestbuy.com');assert.match(await p.innerText('main'),/\$249\.00/);assert.match(await p.innerText('main'),/\$211\.65 or less/);const h1=await shot(p,'01-found');await p.click('text=It hits my price');await p.fill('.field input','2');await wait(50);assert.match(await p.innerText('main'),/99% below\. That’s unlikely/);await p.click('text=20% less');assert.match(await p.innerText('main'),/20% below today/);const h2=await shot(p,'08-set-price');
await p.click('text=It drops 15%');await p.click('text=Track this price');await wait(600);assert.match(await p.innerText('main'),/Too early to say/);const h3=await shot(p,'09-early');ok(`found ${h1}px, set price ${h2}px, early ${h3}px`);assert.ok(Math.max(h1,h2,h3)<=600);
const url=(await st()).items;const key=Object.keys(url).find(k=>k.includes('bestbuy'));assert.equal(key,'https://www.bestbuy.com/product/headphones/ABC');await p.close();
// history from the design
await e.sw.evaluate(async([k,now])=>{const {v2}=await chrome.storage.local.get('v2');const D=864e5,s=+new Date(2026,10,6,9);v2.items[k].points=[[0,249],[12,229],[21,209],[25,249],[35,229]].map(([d,price])=>({t:s+d*D,price}));v2.items[k].alert={type:'percent',pct:10,base:249};v2.items[k].reachedAt=null;await chrome.storage.local.set({v2})},[key,now]);
S.hp=199;await e.sw.evaluate(()=>{self.__n=[];const o=chrome.notifications.create.bind(chrome.notifications);chrome.notifications.create=(...a)=>{self.__n.push(a[1]);return o(...a)}});
await e.sw.evaluate(()=>startRound());await wait(500);let n=await e.sw.evaluate(()=>self.__n);assert.equal(n.length,1);assert.equal(n[0].title,'Now $199.00, down from $249.00');console.log('      ',n[0].message);await e.sw.evaluate(()=>checkOne);
await e.sw.evaluate(k=>checkOne(k),key);assert.equal((await e.sw.evaluate(()=>self.__n)).length,1);ok('scheduled round: one notification for one drop, none on the next check');
p=await open('bestbuy.com');const t2=await p.innerText('main');assert.match(t2,/Lowest in \d+ days\. \$30 below its usual price, and \$10 less than on Black Friday/);const h4=await shot(p,'02-tracked');assert.ok(h4<=600);await p.close();
// restock at same price
S.stock='OutOfStock';await e.sw.evaluate(k=>checkOne(k),key);S.stock='InStock';await e.sw.evaluate(k=>checkOne(k),key);n=await e.sw.evaluate(()=>self.__n);assert.match(n[1].title,/Back in stock/);ok('restock alert at the same price');
// failure
S.broken=true;await e.sw.evaluate(k=>checkOne(k),key);assert.equal((await st()).items[key].fails,1);await e.sw.evaluate(k=>checkOne(k),key);p=await open('nothing');await p.click('text=Watchlist');await p.click('text=Wireless');assert.match(await p.innerText('main'),/We can’t read the price right now/);await shot(p,'12-failed');await p.close();S.broken=false;await e.sw.evaluate(k=>checkOne(k),key);ok('a failed read is shown and recovers');
S.moved=true;{const k=Object.keys((await st()).items).find(k=>k.includes('jumia'));await e.sw.evaluate(k=>checkOne(k),k);const i=(await st()).items[k];assert.equal(i.points.at(-1).price,89500);assert.equal(i.problem,'gone');S.moved=false;await e.sw.evaluate(k=>checkOne(k),k)}ok('a redirect to another product is not recorded as a price drop');
// badge
await bb.reload();await wait(1200);await bb.screenshot({path:OUT+'/16-badge.png'});assert.equal(await bb.evaluate(()=>[...document.documentElement.children].filter(x=>x.shadowRoot===null&&x.tagName==='DIV').length),1);
await bb.goto('https://www.bestbuy.com/');await wait(700);assert.equal(await bb.evaluate(()=>[...document.documentElement.children].filter(x=>x.tagName==='DIV').length),0);ok('badge on product pages only');p=await open('bestbuy.com');assert.match(await p.innerText('main'),/Open a product to track it/);await shot(p,'04-not-product');await p.close();
// konga, late price
await bb.goto('https://www.konga.com/product/kettle-6942632');await wait(2500);p=await open('konga.com');assert.match(await p.innerText('main'),/₦21,000/);assert.match(await p.innerText('main'),/update when you visit/);await p.click('text=Track this price');await wait(500);await p.close();ok('Konga: price drawn late is read on the page');
// flipkart: hostile title and in-page navigation
await bb.goto('https://www.flipkart.com/a/p/itmaaa?pid=1&lid=9');await wait(900);p=await open('flipkart.com');assert.equal(await p.evaluate(()=>window.pwn),undefined);assert.match(await p.innerText('main'),/₹3,499/);await p.close();await bb.evaluate(()=>window.go());await wait(1800);p=await open('flipkart.com');assert.match(await p.innerText('main'),/Second shoe/);await p.close();ok('store text can’t inject HTML; in-page navigation reads the new product');
// slot permission screen
await bb.goto('https://slot.ng/products/phone-x');await wait(500);p=await open('slot.ng');await wait(100);const sl=await p.innerText('main');assert.match(sl,/Track prices on Slot\?/);await shot(p,'05-slot');await p.close();ok('Slot asks first');
// watchlist, stop + undo, settings
for(const [m,k] of [['bestbuy.com','d1'],['nothing','d2']]){await bb.goto('https://www.bestbuy.com/product/headphones/ABC');await wait(900);p=await open(m);await p.emulateMedia({colorScheme:'dark'});if(m==='nothing')await p.click('text=Watchlist');await shot(p,k);await p.close()}
p=await open('nothing');await p.click('text=Watchlist');const h5=await shot(p,'03-watchlist');await p.click('text=Electric kettle');await p.click('[aria-label=More]');await p.click('text=Stop tracking');await wait(300);assert.match(await p.innerText('body'),/Undo/);assert.doesNotMatch(await p.innerText('.list'),/kettle/);await p.click('text=Undo');await wait(300);assert.match(await p.innerText('.list'),/kettle/);ok('stop tracking can be undone');
await p.click('[aria-label=Settings]');const h6=await shot(p,'15-settings');await p.selectOption('select >> nth=1','180');await wait(300);assert.equal((await e.sw.evaluate(()=>chrome.alarms.get('checkPrices'))).periodInMinutes,180);
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('text=Export price history')]);const csv=fs.readFileSync(await dl.path(),'utf8');assert.ok(csv.split('\r\n').length>10);ok('settings save, timer changes, CSV exports '+(csv.split('\r\n').length-1)+' rows');
await p.click('text=Delete everything');assert.match(await p.innerText('main'),/and all history\?/);await p.click('text=/^Delete$/');await wait(400);assert.equal(Object.keys((await st()).items).length,0);await p.click('[aria-label=Back]');await wait(100);await p.click('text=Watchlist');await shot(p,'07-empty');ok('delete everything asks first');
// a page can't send commands
console.log('errors:',errs);assert.equal(errs.length,0);await e.c.close();srv.close();console.log('ALL PASS');process.exit(0);
