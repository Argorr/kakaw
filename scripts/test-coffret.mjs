// Teste l'écrin du coffret à composer (accueil) dans un Firefox sans fenêtre piloté par WebDriver BiDi :
// vide avant d'arriver à l'écran, se remplit un bonbon à la fois, passe en 3×3 au choix « 9 pièces », pas de
// défilement horizontal. Captures à plusieurs largeurs.
// Usage : node test-coffret.mjs <port> <dossier des captures>
import { writeFileSync } from 'node:fs';

const port = process.argv[2] || '9333';
const outDir = process.argv[3] || '.';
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
  if (r.type === 'exception') throw new Error(r.exceptionDetails.text + ' @ ' + (await send('script.evaluate', { expression: 'location.href + " | " + document.title', target: { context }, awaitPromise: true })).result.value);
  return r.result.value;
};
const state = () =>
  evalJs(`(() => {
    const t = document.querySelector('box-fill');
    const shown = [...t.querySelectorAll('.box-promo__cell')].filter((c) => !c.hidden);
    return JSON.stringify({
      cols: getComputedStyle(t.querySelector('.box-promo__cells')).gridTemplateColumns.split(' ').length,
      shown: shown.length,
      filled: shown.filter((c) => c.classList.contains('is-filled')).length,
      texte: t.querySelector('.box-promo__count').textContent.replace(/\\s+/g, ' ').trim(),
      debordement: document.documentElement.scrollWidth - innerWidth,
    });
  })()`);
const shot = async (name) => {
  const { data } = await send('browsingContext.captureScreenshot', { context });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, 'base64'));
};

try {
for (const [width, height] of [[1440, 900], [1280, 800], [1920, 1080], [390, 844]]) {
  await send('browsingContext.setViewport', { context, viewport: { width, height } });
  await send('browsingContext.navigate', { context, url: `http://127.0.0.1:9292/?nocache=${Date.now()}`, wait: 'complete' });
  await sleep(500);
  // Bannière cookies de Shopify : masquée, elle n'apparaît que dans ce profil de test neuf
  await evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove()); 1`);
  console.log(`\n== ${width} px`);
  console.log('avant (haut de page) :', await state());
  await evalJs(`document.querySelector('.box-promo').scrollIntoView({ block: 'center' }); 1`);
  await sleep(900);
  console.log('en cours :', await state());
  await shot(`coffret-${width}-en-cours`);
  await sleep(3200);
  console.log('fin :', await state());
  await shot(`coffret-${width}-plein`);
  if (width === 1440) {
    await evalJs(`document.querySelector('.box-promo__size input[data-count="9"]').click(); 1`);
    await sleep(500);
    console.log('9 pièces, en cours :', await state());
    await sleep(1800);
    console.log('9 pièces, fin :', await state());
    await shot('coffret-1440-9-pieces');
    console.log('lien du bouton :', await evalJs(`document.querySelector('[data-box-cta]').getAttribute('href')`));
  }
}

} finally {
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
