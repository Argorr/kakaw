// Teste le sélecteur pays/langue de l'en-tête dans un Firefox sans fenêtre piloté par WebDriver BiDi : panneau,
// champs du formulaire, puis les adresses par langue (/en, /en-gb : prix en livres, bannière et barre du panier à 40 £).
// Limite : sous shopify theme dev, l'envoi du formulaire (/localization) et ?country= renvoient vers /password ;
// le changement de pays lui-même se teste sur l'aperçu du thème dans la vraie boutique.
// Usage : node test-marches.mjs <port> <dossier des captures>
import { writeFileSync } from 'node:fs';

const port = process.argv[2] || '9333';
const outDir = process.argv[3] || '.';
const base = 'http://127.0.0.1:9292';
const ws = new WebSocket(`ws://127.0.0.1:${port}/session`);
let id = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    msg.type === 'error' ? p.reject(new Error(msg.error + ': ' + msg.message)) : p.resolve(msg.result);
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await new Promise((r) => (ws.onopen = r));

await send('session.new', { capabilities: {} });
const { context } = await send('browsingContext.create', { type: 'tab' });
const evalJs = async (expression) => {
  const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: true });
  if (r.type === 'exception') throw new Error(r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (name) => {
  const { data } = await send('browsingContext.captureScreenshot', { context });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, 'base64'));
};
const cleanBanner = () => evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove()); 1`);
const state = () =>
  evalJs(`JSON.stringify({
    adresse: location.href.replace(location.origin, ''),
    titre: document.title,
    lang: document.documentElement.lang,
    bouton: document.querySelector('.header-locale__toggle')?.textContent.replace(/\\s+/g, ' ').trim(),
    banniere: document.querySelector('.announcement-bar')?.textContent.trim(),
    menu: [...document.querySelectorAll('.site-nav a')].slice(0, 3).map((a) => a.textContent.trim()),
    coffret: [...document.querySelectorAll('.box-promo__size-detail')].map((e) => e.textContent.trim()),
    abonnement: document.querySelector('a[href*="boite-du-mois"].btn')?.textContent.trim(),
  })`);

try {
  await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });
  await send('browsingContext.navigate', { context, url: `${base}/?nocache=${Date.now()}`, wait: 'complete' });
  await sleep(500);
  await cleanBanner();
  console.log('départ :', await state());
  await evalJs(`document.querySelector('.header-locale__toggle').click(); 1`);
  await sleep(300);
  await shot('marches-1440-panneau');
  await evalJs(`document.body.click(); 1`);
  await sleep(200);
  console.log('panneau fermé par un clic dehors :', await evalJs(`!document.querySelector('.header-locale').open`));

  console.log('formulaire :', await evalJs(`(() => { const f = document.querySelector('.header-locale__form'); return JSON.stringify({ action: f.getAttribute('action'), pays: [...f.country_code.options].map((o) => o.value + '=' + o.textContent.trim()), langues: [...f.language_code.options].map((o) => o.value) }); })()`));
  for (const chemin of ['/en', '/en-gb']) {
    await send('browsingContext.navigate', { context, url: `${base}${chemin}?nocache=${Date.now()}`, wait: 'complete' });
    await sleep(400);
    await cleanBanner();
    console.log(chemin, ':', await state());
  }
  await shot('marches-1440-gb');

  // Panier en livres : barre de livraison à 40 £.
  await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);
  const variant = await evalJs(`fetch('/products/bonbon-cacao-maya.js').then((r) => r.json()).then((p) => p.variants[0].id)`);
  await evalJs(`fetch((window.Shopify?.routes?.root || '/') + 'cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id: ${variant}, quantity: 3 }] }) }).then(() => 1)`);
  await evalJs(`document.dispatchEvent(new CustomEvent('cart:updated', { detail: { itemCount: 3, open: true } })); 1`);
  await sleep(1500);
  console.log('tiroir en livres :', await evalJs(`JSON.stringify({
    titre: document.querySelector('.cart-drawer__title').textContent.replace(/\\s+/g, ' ').trim(),
    barre: document.querySelector('.cart-drawer .shipping-bar__text')?.textContent.trim(),
    total: document.querySelector('.cart-drawer__row--total')?.textContent.replace(/\\s+/g, ' ').trim(),
    bouton: document.querySelector('.cart-drawer__checkout')?.textContent.trim(),
  })`));
  await shot('marches-1440-gb-panier');
  await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);
  await send('browsingContext.navigate', { context, url: `${base}/en-gb?nocache=${Date.now()}`, wait: 'complete' });
  await sleep(400);
  await cleanBanner();


  await send('browsingContext.setViewport', { context, viewport: { width: 390, height: 844 } });
  await send('browsingContext.navigate', { context, url: `${base}/?nocache=${Date.now()}`, wait: 'complete' });
  await sleep(500);
  await cleanBanner();
  await evalJs(`document.querySelector('.header-locale__toggle').click(); 1`);
  await sleep(300);
  await shot('marches-390-panneau');
  console.log('390 px, débordement :', await evalJs(`document.documentElement.scrollWidth - innerWidth`), 'panneau dans l\'écran :',
    await evalJs(`(() => { const r = document.querySelector('.header-locale__panel').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`));
} finally {
  try {
    await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });
    await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);
  } catch (e) {
    console.error(e);
  }
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
