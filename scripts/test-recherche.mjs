// Teste la recherche dans un Firefox sans fenêtre piloté par WebDriver BiDi : page de résultats, recherche vide,
// et barre de l'en-tête (clic sur la loupe, frappe au clavier, suggestions, Échap).
// Usage : node test-recherche.mjs <port> <dossier des captures>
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
  await send('browsingContext.navigate', { context, url: `http://127.0.0.1:9292${path}`, wait: 'complete' });
  await sleep(700);
  await evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove());
    document.querySelectorAll('.reveal-pending').forEach((e) => e.classList.remove('reveal-pending')); 1`);
};
const shot = async (name, origin = 'viewport') => {
  await evalJs(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } scrollTo(0, 0); })()`);
  await sleep(800);
  const { data } = await send('browsingContext.captureScreenshot', { context, origin });
  writeFileSync(`${outDir}/${name}.png`, Buffer.from(data, 'base64'));
};
const type = (text) =>
  send('input.performActions', {
    context,
    actions: [{ type: 'key', id: 'k', actions: [...text].flatMap((c) => [{ type: 'keyDown', value: c }, { type: 'keyUp', value: c }]) }],
  });
const click = async (selector) => {
  const box = JSON.parse(await evalJs(`JSON.stringify(document.querySelector('${selector}').getBoundingClientRect())`));
  await send('input.performActions', {
    context,
    actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [
      { type: 'pointerMove', x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) },
      { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 } ] }],
  });
};

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await send('browsingContext.setViewport', { context, viewport: { width, height } });
    console.log(`\n== ${width} px`);

    await open(`/search?q=truffe&options%5Bprefix%5D=last&n=${Date.now()}`);
    console.log('page « truffe » :', await evalJs(`JSON.stringify({
      compte: document.querySelector('.main-search__count')?.textContent.trim(),
      produits: document.querySelectorAll('.main-search__products .product-card').length,
      contenus: document.querySelectorAll('.search-row').length,
      debordement: document.documentElement.scrollWidth - innerWidth })`));
    await shot(`recherche-${width}-truffe`, 'document');

    await open(`/search?q=zzqx&n=${Date.now()}`);
    console.log('page sans résultat :', await evalJs(`JSON.stringify({
      compte: document.querySelector('.main-search__count')?.textContent.trim(),
      raccourcis: document.querySelectorAll('.main-search__chip').length })`));

    await open(`/?n=${Date.now()}`);
    await click('.header-search__toggle');
    await sleep(300);
    console.log('loupe : panneau ouvert =', await evalJs(`!document.querySelector('.header-search__panel').hidden`),
      '| focus dans le champ =', await evalJs(`document.activeElement.id === 'HeaderSearchInput'`));
    await type('pra');
    await sleep(1800);
    console.log('suggestions « pra » :', await evalJs(`[...document.querySelectorAll('.predictive__item')].map((a) => a.textContent.trim().replace(/\\s+/g, ' ')).join(' | ')`));
    await shot(`recherche-${width}-suggestions`);
    await send('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value: '' }, { type: 'keyUp', value: '' }] }] });
    await sleep(200);
    console.log('Échap : panneau fermé =', await evalJs(`document.querySelector('.header-search__panel').hidden`),
      '| focus sur la loupe =', await evalJs(`document.activeElement.classList.contains('header-search__toggle')`));
  }
} finally {
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
