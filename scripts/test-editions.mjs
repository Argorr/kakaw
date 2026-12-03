// Relève l'état des éditions éphémères dans un Firefox sans fenêtre piloté par WebDriver BiDi : compte à rebours
// de l'accueil et de la page des éditions, fiche produit (achat ou « Édition terminée »). Captures en option.
// Usage : node test-editions.mjs <port> <dossier des captures> <suffixe des captures>
import { writeFileSync } from 'node:fs';

const [port = '9333', outDir = '.', tag = 'etat'] = process.argv.slice(2);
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
  const p = msg.id && pending.get(msg.id);
  if (!p) return;
  pending.delete(msg.id);
  msg.type === 'error' ? p.reject(new Error(msg.error + ': ' + msg.message)) : p.resolve(msg.result);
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
const open = async (path) => {
  await send('browsingContext.navigate', { context, url: `http://127.0.0.1:9292${path}${path.includes('?') ? '&' : '?'}n=${Date.now()}`, wait: 'complete' });
  await sleep(900);
  await evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove());
    document.querySelectorAll('.reveal-pending').forEach((e) => e.classList.remove('reveal-pending')); 1`);
};
const countdown = `(() => { const c = document.querySelector('[data-countdown]'); return c ? c.dataset.countdown + (c.hidden ? ' (masqué)' : ' : ' + [...c.querySelectorAll('[data-unit]')].map((u) => u.textContent).join(' ')) : 'aucun'; })()`;

try {
  await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });
  await open('/');
  console.log('accueil : section éditions =', await evalJs(`!!document.querySelector('.limited-editions')`),
    '| cartes =', await evalJs(`document.querySelectorAll('.limited-editions__grid > li').length`),
    '| compte à rebours =', await evalJs(countdown));

  await open('/collections/editions-ephemeres');
  console.log('page des éditions : éditions =', await evalJs(`document.querySelectorAll('.main-editions__list > li:not(.main-editions__empty)').length`),
    '| message vide =', await evalJs(`!!document.querySelector('.main-editions__empty')`),
    '| compte à rebours =', await evalJs(countdown));
  const { data: d1 } = await send('browsingContext.captureScreenshot', { context });
  writeFileSync(`${outDir}/editions-page-${tag}.png`, Buffer.from(d1, 'base64'));

  await open('/products/edition-plume-de-cacao');
  console.log('fiche Plume : bouton d’achat =', await evalJs(`!!document.querySelector('[data-product-form] [type="submit"], [data-product-form] button[name="add"]')`),
    '| bloc terminé =', await evalJs(`document.querySelector('.edition-ended')?.innerText.replace(/\\s+/g, ' ') || 'non'`));
  await evalJs(`document.querySelector('.edition-ended, [data-product-form]')?.scrollIntoView({ block: 'center' }); 1`);
  await sleep(500);
  const { data: d2 } = await send('browsingContext.captureScreenshot', { context });
  writeFileSync(`${outDir}/editions-fiche-${tag}.png`, Buffer.from(d2, 'base64'));
} finally {
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
