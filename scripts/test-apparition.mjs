// Teste l'apparition au défilement et les grands titres de l'accueil dans un Firefox sans fenêtre piloté par
// WebDriver BiDi : sections sous l'écran masquées au chargement, révélées une à une en descendant, toutes visibles
// à la fin, aucune section masquée en haut de page. Captures des sections à plusieurs largeurs.
// Usage : node test-apparition.mjs <port> <dossier des captures>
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
const state = () =>
  evalJs(`JSON.stringify([...document.querySelectorAll('#main > .shopify-section > section')].map((s) =>
    s.className.split(' ')[0] + (s.classList.contains('reveal-pending') ? ' MASQUÉE' : '') +
    ' ' + Math.round(parseFloat(getComputedStyle(s.querySelector('.section-heading') || s).fontSize)) + 'px'))`);

try {
  for (const [width, height] of [[1440, 900], [1920, 1080], [1280, 800], [390, 844]]) {
    await send('browsingContext.setViewport', { context, viewport: { width, height } });
    await send('browsingContext.navigate', { context, url: `http://127.0.0.1:9292/?nocache=${Date.now()}`, wait: 'complete' });
    await sleep(400);
    await evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove()); 1`);
    console.log(`\n== ${width} px\nchargement :`, await state());
    const sections = await evalJs(`document.querySelectorAll('#main > .shopify-section > section').length`);
    for (let i = 1; i < sections; i++) {
      await evalJs(`window.scrollTo(0, document.querySelectorAll('#main > .shopify-section > section')[${i}].getBoundingClientRect().top + scrollY); 1`);
      if (width === 1440 && i === 3) {
        await sleep(250);
        const { data } = await send('browsingContext.captureScreenshot', { context });
        writeFileSync(`${outDir}/apparition-en-cours.png`, Buffer.from(data, 'base64'));
      }
      await sleep(1400);
      const { data } = await send('browsingContext.captureScreenshot', { context });
      writeFileSync(`${outDir}/titres-${width}-${i}.png`, Buffer.from(data, 'base64'));
    }
    console.log('fin :', await state());
    console.log('débordement :', await evalJs('document.documentElement.scrollWidth - innerWidth'));
  }
} finally {
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
