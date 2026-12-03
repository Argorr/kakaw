// Capture les pages du journal (liste, filtre Recettes, une recette, un article) dans un Firefox sans fenêtre piloté
// par WebDriver BiDi, page entière, à plusieurs largeurs. Signale les erreurs Liquid et le défilement horizontal.
// Usage : node test-journal.mjs <port> <dossier des captures>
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

const pages = {
  liste: '/blogs/journal',
  recettes: '/blogs/journal/tagged/recettes',
  recette: '/blogs/journal/truffes-au-cacao-pur',
  article: '/blogs/journal/deguster-une-tablette-en-cinq-temps',
};
try {
  for (const [width, height] of [[1440, 900], [1920, 1080], [390, 844]]) {
    await send('browsingContext.setViewport', { context, viewport: { width, height } });
    for (const [name, path] of Object.entries(pages)) {
      await send('browsingContext.navigate', { context, url: `http://127.0.0.1:9292${path}?nocache=${Date.now()}`, wait: 'complete' });
      await sleep(800);
      // Bannière cookies du profil de test ; sections déjà affichées (sinon l'apparition au défilement les masque)
      await evalJs(`document.querySelectorAll('#shopify-pc__banner').forEach((e) => e.remove());
        document.querySelectorAll('.reveal-pending').forEach((e) => e.classList.remove('reveal-pending')); 1`);
      const info = JSON.parse(await evalJs(`JSON.stringify({
        titre: document.querySelector('h1')?.textContent.trim(),
        erreurs: (document.body.innerText.match(/Liquid (syntax )?error[^\\n]*/gi) || []).slice(0, 3),
        debordement: document.documentElement.scrollWidth - innerWidth,
        articles: document.querySelectorAll('.article-card').length,
        ingredients: document.querySelectorAll('.main-article__ingredients li').length,
        produits: document.querySelectorAll('.main-article__products .product-card').length,
      })`));
      console.log(width, name, JSON.stringify(info));
      // Descend jusqu'en bas pour charger les images différées (loading="lazy"), puis remonte
      await evalJs(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); })()`);
      await sleep(1200);
      console.log('  images non chargées :', await evalJs(`[...document.images].filter((i) => !i.complete || !i.naturalWidth).length`));
      const { data } = await send('browsingContext.captureScreenshot', { context, origin: 'document' });
      writeFileSync(`${outDir}/journal-${width}-${name}.png`, Buffer.from(data, 'base64'));
    }
  }
  const menu = await evalJs(`[...document.querySelectorAll('header a, footer a')].map((a) => a.textContent.trim()).filter((t) => /journal|recettes/i.test(t)).join(' | ')`);
  console.log('liens du menu :', menu);
} finally {
  await send('browser.close', {}).catch(() => {});
}
process.exit(0);
