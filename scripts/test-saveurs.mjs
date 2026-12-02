// Teste le bandeau des saveurs dans un Firefox sans fenêtre piloté par WebDriver BiDi.
// Usage : node test-saveurs.mjs <port>
const port = process.argv[2] || '9333';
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
const tree = await send('browsingContext.getTree', {});
const context = tree.contexts[0].context;
await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });
await send('browsingContext.navigate', { context, url: 'http://127.0.0.1:9292/', wait: 'complete' });
const evalJs = async (expression) =>
  (await send('script.evaluate', { expression, target: { context }, awaitPromise: true })).result.value;

await evalJs(`document.querySelector('flavors-strip').scrollIntoView({block:'center'}); 1`);
await sleep(800);
const pos = () => evalJs(`(() => { const t = document.querySelector('[data-flavors-track]').style.transform; return t; })()`);
const box = JSON.parse(await evalJs(`JSON.stringify(document.querySelector('flavors-strip').getBoundingClientRect())`));
console.log('bandeau', Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height));

// 1. Défilement automatique (souris hors du bandeau)
const a = await pos();
await sleep(2000);
const b = await pos();
console.log('auto : ', a, '->', b);

// 2. Arrêt au survol
const y = Math.round(box.y + box.height / 3);
await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x: 700, y, duration: 0 }] }] });
await sleep(300);
const c = await pos();
await sleep(1500);
const d = await pos();
console.log('survol : ', c, '->', d);

// 3. Glisser de 300 px vers la gauche
const urlBefore = await evalJs('location.pathname');
await send('input.performActions', {
  context,
  actions: [{
    type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' },
    actions: [
      { type: 'pointerMove', x: 900, y, duration: 0 },
      { type: 'pointerDown', button: 0 },
      { type: 'pointerMove', x: 800, y, duration: 150 },
      { type: 'pointerMove', x: 600, y, duration: 250 },
      { type: 'pointerUp', button: 0 },
    ],
  }],
});
await sleep(500);
const e = await pos();
const urlAfter = await evalJs('location.pathname');
console.log('glisser : ', d, '->', e, '| page', urlBefore, '->', urlAfter);

// 3b. Souris sortie du bandeau après le glisser : le défilement doit reprendre
await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x: 600, y: Math.max(5, Math.round(box.y) - 60), duration: 100 }] }] });
await sleep(200);
const f = await pos();
await sleep(1500);
const g = await pos();
console.log('sortie après glisser : ', f, '->', g);

// 3c. Glisser lâché hors du bandeau (au-dessus) : doit reprendre aussi
await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [
  { type: 'pointerMove', x: 900, y, duration: 0 }, { type: 'pointerDown', button: 0 },
  { type: 'pointerMove', x: 700, y, duration: 150 }, { type: 'pointerMove', x: 600, y: Math.max(5, Math.round(box.y) - 60), duration: 150 },
  { type: 'pointerUp', button: 0 } ] }] });
await sleep(200);
const h = await pos();
await sleep(1500);
const i = await pos();
console.log('lâché dehors : ', h, '->', i);

// 4. Simple clic sur un bonbon : doit ouvrir sa fiche
await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x: 700, y, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] });
await sleep(2500);
console.log('clic : page', await evalJs('location.pathname'));

await send('browser.close', {});
process.exit(0);
