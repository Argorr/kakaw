// Section « Du journal » : accueil (3 derniers articles) et fiches produit (articles qui citent le produit,
// section absente sinon). Captures de la section à 1440 px et 390 px.
// Usage : node test-journal-boutique.mjs <port> <dossier des captures>
import { writeFileSync } from 'node:fs';

const [port = '9333', outDir = '.'] = process.argv.slice(2);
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

const pages = [
  ['accueil', '/'],
  ['tablette-noir-70', '/products/tablette-noir-70-perou'],
  ['truffes', '/products/truffes-cacao-pur'],
  ['sans-article', '/products/coffret-a-composer'],
];

try {
  for (const width of [1440, 390]) {
    await send('browsingContext.setViewport', { context, viewport: { width, height: 900 } });
    for (const [name, path] of pages) {
      await send('browsingContext.navigate', { context, url: `http://127.0.0.1:9292${path}?n=${Date.now()}`, wait: 'complete' });
      await sleep(800);
      const info = await evalJs(`(() => {
        document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove());
        document.querySelectorAll('.reveal-pending').forEach((e) => e.classList.remove('reveal-pending'));
        const s = document.querySelector('.journal-articles');
        if (!s) return 'section absente';
        s.scrollIntoView({ block: 'start' });
        s.querySelectorAll('img').forEach((i) => (i.loading = 'eager'));
        return [...s.querySelectorAll('.article-card__title')].map((t) => t.textContent.trim()).join(' | ');
      })()`);
      if (width === 1440) console.log(`${name} : ${info}`);
      if (info === 'section absente') continue;
      await sleep(1500);
      const { data } = await send('browsingContext.captureScreenshot', { context });
      writeFileSync(`${outDir}/journal-${name}-${width}.png`, Buffer.from(data, 'base64'));
    }
  }
} finally {
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
