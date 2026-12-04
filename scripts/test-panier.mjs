// Teste le tiroir du panier dans un Firefox sans fenêtre piloté par WebDriver BiDi : ajout depuis une fiche produit
// (le tiroir s'ouvre), barre de livraison offerte, +/− et retrait dans le tiroir, Échap, clic sur le fond, ouverture
// par « Panier » dans l'en-tête, page panier (pas de tiroir, quantités toujours modifiables). Captures.
// Usage : node test-panier.mjs <port> <dossier des captures> [handle du produit]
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
const go = async (path) => {
  await send('browsingContext.navigate', { context, url: `${base}${path}${path.includes('?') ? '&' : '?'}nocache=${Date.now()}`, wait: 'complete' });
  await sleep(400);
  await evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove()); 1`);
};
const state = () =>
  evalJs(`(() => {
    const d = document.querySelector('.cart-drawer');
    const bar = d.querySelector('.shipping-bar');
    return JSON.stringify({
      ouvert: d.open,
      visible: d.open && Math.round(d.getBoundingClientRect().left) < innerWidth - 10,
      lignes: [...d.querySelectorAll('[data-line-key]')].map((l) => l.querySelector('.drawer-line__title').textContent.trim() + ' ×' + l.dataset.quantity),
      barre: bar ? bar.querySelector('.shipping-bar__text').textContent.trim() + ' | ' + bar.querySelector('.shipping-bar__fill').dataset.progress + ' %' : null,
      total: d.querySelector('.cart-drawer__row--total')?.textContent.replace(/\\s+/g, ' ').trim() || null,
      vide: !!d.querySelector('.cart-drawer__empty'),
      pastille: document.querySelector('[data-cart-count]').textContent.trim(),
      focus: document.activeElement.className || document.activeElement.tagName,
      defilementBloque: getComputedStyle(document.documentElement).overflow,
    });
  })()`);
const click = (selector) => evalJs(`document.querySelector(${JSON.stringify(selector)}).click(); 1`);
const key = (value) =>
  send('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] });

try {
  await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });
  await go('/');
  await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);

  // Produit simple, sans tirage ni abonnement, le moins cher : la barre doit rester en dessous du seuil.
  const handle =
    process.argv[4] ||
    (await evalJs(`fetch('/products.json?limit=250').then((r) => r.json()).then(({ products }) =>
      products.filter((p) => p.variants.length === 1 && p.variants[0].available && !/coffret|abonnement|edition/i.test(p.handle))
        .sort((a, b) => a.variants[0].price - b.variants[0].price)[0].handle)`));
  console.log('produit :', handle);

  await go(`/products/${handle}`);
  console.log('avant ajout :', await state());
  await click('[data-add-button]');
  await sleep(1400);
  console.log('après ajout :', await state());
  await shot('panier-1440-ajout');

  await click('.cart-drawer [data-cart-step="1"]');
  await sleep(1800);
  console.log('après + :', await state());
  await shot('panier-1440-plus');

  // Jusqu'au seuil : quantité tapée à la main.
  await evalJs(`(() => { const i = document.querySelector('.cart-drawer [data-cart-quantity]'); i.value = 21; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
  await sleep(1800);
  console.log('quantité 21 :', await state());
  await shot('panier-1440-offerte');

  await key(''); // Échap
  await sleep(700);
  console.log('après Échap :', await state());

  await click('[data-cart-drawer-open]');
  await sleep(700);
  console.log('clic sur Panier :', await state());
  await evalJs(`(() => { const d = document.querySelector('.cart-drawer'); d.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`);
  await sleep(700);
  console.log('clic sur le fond :', await state());

  for (const [width, height] of [[390, 844], [1920, 1080]]) {
    await send('browsingContext.setViewport', { context, viewport: { width, height } });
    await click('[data-cart-drawer-open]');
    await sleep(800);
    await shot(`panier-${width}`);
    await key('');
    await sleep(700);
  }
  await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });

  await click('[data-cart-drawer-open]');
  await sleep(700);
  await click('.cart-drawer [data-cart-remove]');
  await sleep(1800);
  console.log('après retrait :', await state());
  await shot('panier-1440-vide');

  // Page panier : le lien de l'en-tête y mène sans ouvrir le tiroir, et les quantités se modifient toujours.
  await key('');
  await evalJs(`fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ id: ${await evalJs(`fetch('/products/${handle}.js').then((r) => r.json()).then((p) => p.variants[0].id)`)}, quantity: 2 }] }) }).then(() => 1)`);
  await go('/cart');
  await click('[data-cart-drawer-open]');
  await sleep(600);
  console.log('page panier, clic sur Panier :', JSON.parse(await state()).ouvert, await evalJs('location.pathname'));
} catch (e) {
  console.error(e);
} finally {
  try {
    await go('/cart');
    console.log('page panier :', await evalJs(`document.querySelector('.cart-line [data-cart-quantity]')?.value + ' / ' + (document.querySelector('.cart-summary .shipping-bar__text')?.textContent.trim())`));
    await click('.cart-line [data-cart-step="1"]');
    await sleep(1800);
    console.log('page panier après + :', await evalJs(`document.querySelector('.cart-line [data-cart-quantity]').value + ' / ' + document.querySelector('.cart-summary .shipping-bar__text').textContent.trim() + ' / pastille ' + document.querySelector('[data-cart-count]').textContent + ' / tiroir ouvert ' + document.querySelector('.cart-drawer').open`));
    await shot('panier-page');
    await evalJs(`fetch('/cart/clear.js', { method: 'POST' }).then(() => 1)`);
  } catch (e) {
    console.error(e);
  }
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
