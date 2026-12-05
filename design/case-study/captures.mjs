// Captures pour l étude de cas Kakaw. Usage : [BASE=<adresse> MDP=<mot de passe>] node captures.mjs <port> <dossier> [jobs séparés par des virgules]. Par défaut : theme dev (127.0.0.1:9292). Puis captures-jpg.ps1 <dossier png> shots
import { writeFileSync } from 'node:fs';
const port = process.argv[2] || '9333';
const outDir = process.argv[3] || '.';
const only = process.argv[4];
const base = process.env.BASE || 'http://127.0.0.1:9292';
const ws = new WebSocket(`ws://127.0.0.1:${port}/session`);
let id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id; pending.set(n, { resolve, reject });
  ws.send(JSON.stringify({ id: n, method, params }));
});
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id);
    msg.type === 'error' ? p.reject(new Error(msg.error + ': ' + msg.message)) : p.resolve(msg.result); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await new Promise((r) => (ws.onopen = r));
await send('session.new', { capabilities: {} });
const { context } = await send('browsingContext.create', { type: 'tab' });
const evalJs = async (expression) => {
  const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: true });
  if (r.type === 'exception') throw new Error(r.exceptionDetails.text + ' in ' + expression.slice(0, 80));
  return r.result.value;
};
const go = async (path, w, h) => {
  await send('browsingContext.setViewport', { context, viewport: { width: w, height: h } });
  await send('browsingContext.navigate', { context, url: `${base}${path}${path.includes('?') ? '&' : '?'}nocache=${Date.now()}`, wait: 'complete' });
  await sleep(5000);
  await evalJs(`document.querySelectorAll('#shopify-pc__banner, #preview-bar-iframe, #PBarNextFrameWrapper').forEach((e) => e.remove()); document.querySelectorAll('.reveal-pending').forEach((s) => s.classList.remove('reveal-pending')); 1`);
};
const save = (name, data) => { writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, 'base64')); console.log('ok', name); };
const shotViewport = async (name) => save(name, (await send('browsingContext.captureScreenshot', { context })).data);
// Section entière : on la fait défiler en haut de l'écran (les animations au défilement se déclenchent), puis découpe.
const shotEl = async (name, selector, wait = 1200) => {
  await evalJs(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); window.scrollTo(0, e.getBoundingClientRect().top + scrollY); return 1; })()`);
  await sleep(wait);
  const r = JSON.parse(await evalJs(`JSON.stringify((() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: 0, y: b.top + scrollY, width: document.documentElement.clientWidth, height: b.height }; })())`));
  save(name, (await send('browsingContext.captureScreenshot', { context, origin: 'document', clip: { type: 'box', ...r } })).data);
};

const jobs = {
  async login() {
    if (!process.env.MDP) return;
    await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });
    await send('browsingContext.navigate', { context, url: base + '/password', wait: 'complete' });
    await evalJs(`(() => { const i = document.querySelector('input[type=password]'); i.value = ${JSON.stringify(process.env.MDP)}; i.form.submit(); return 1; })()`);
    await sleep(3000);
    console.log('après mot de passe :', await evalJs('location.pathname'));
  },
  async home() {
    await go('/', 1440, 860); await shotViewport('home-hero');
    await shotEl('flavors', '[id$="__flavors"]');
    await shotEl('best-sellers', '[id$="__best_sellers"]');
    await shotEl('editions', '[id$="__editions"]');
    await shotEl('box-promo', '[id$="__box"]', 4500);
    await shotEl('story', '[id$="__story"]');
    await shotEl('journal', '[id$="__journal"]');
    await shotEl('subscription', '[id$="__subscription"]');
  },
  async product() {
    await go('/products/bonbon-cacao-maya', 1440, 1000); await shotViewport('product');
    await shotEl('product-details', '.main-product');
  },
  async box() {
    await go('/products/coffret-a-composer', 1440, 1000);
    await evalJs(`(async () => { const b = [...document.querySelectorAll('[data-add]')]; for (const i of [0, 0, 2, 4, 5, 7]) { b[i].click(); await new Promise((r) => setTimeout(r, 150)); } return 1; })()`);
    await sleep(800); await shotViewport('box-builder');
  },
  async sub() { await go('/products/boite-du-mois', 1440, 1000); await shotViewport('subscription-product'); },
  async editions() { await go('/collections/editions', 1440, 1000); await shotViewport('editions-page'); },
  async journal() {
    await go('/blogs/journal', 1440, 1000); await shotViewport('journal-blog');
    await go('/blogs/journal/chocolat-chaud-a-l-ancienne', 1440, 1000); await shotViewport('recipe');
  },
  async cart() {
    await go('/', 1440, 900);
    await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);
    for (const h of ['bonbon-cacao-maya', 'tablette-noir-70-perou']) {
      await evalJs(`fetch('/products/${h}.js').then((r) => r.json()).then((p) => fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id: p.variants[0].id, quantity: ${h.startsWith('bonbon') ? 4 : 2} }] }) })).then(() => 1)`);
    }
    await go('/en-gb', 1440, 900);
    await evalJs(`document.querySelector('[data-cart-drawer-open]').click(); 1`);
    await sleep(1500); await shotViewport('cart-drawer');
  },
  async gb() {
    await go('/en-gb', 1440, 860);
    await evalJs(`document.querySelector('.header-locale__toggle').click(); 1`);
    await sleep(500); await shotViewport('home-en-gb');
    await go('/en-gb/products/coffret-a-composer', 1440, 1000); await shotViewport('box-builder-gb');
  },
  async phone() {
    await go('/en-gb', 390, 844); await shotViewport('home-phone');
    await go('/en-gb/products/bonbon-cacao-maya', 390, 844); await shotViewport('product-phone');
    await evalJs(`document.querySelector('[data-cart-drawer-open]').click(); 1`);
    await sleep(1500); await shotViewport('cart-phone');
    await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);
  },
};
try {
  for (const [k, f] of Object.entries(jobs)) if (!only || only.split(',').includes(k)) { try { await f(); } catch (e) { console.log('ÉCHEC', k, e.message); } }
} finally { await send('browser.close').catch(() => {}); ws.close(); }
