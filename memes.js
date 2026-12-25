// Meme pop-up: your own pictures, shown beside your head.
(() => {
const SHOW = 5, KEEP = 6;
const M = { items: [], i: -1, at: 0, img: null, side: 'right', board: '', note: '', busy: false, listeners: new Set() };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const say = (note) => { M.note = note; M.listeners.forEach((f) => f()); };
// storage and downloads live in the extension, which the page reaches through this hook
const ask = async (req) => {
  if (!window.__poofStore) throw new Error('Not available on this page');
  const r = await window.__poofStore(req);
  if (!r || r.error) throw new Error(r?.error || 'The extension did not answer. Reload the page.');
  return r;
};
// decoded by hand: strict pages refuse to fetch data: addresses
const bitmap = (url, options) => {
  const comma = url.indexOf(','), bytes = Uint8Array.from(atob(url.slice(comma + 1)), (c) => c.charCodeAt(0));
  return createImageBitmap(new Blob([bytes], { type: url.slice(5, url.indexOf(';')) }), options);
};
M.thumb = (n) => bitmap(M.items[n].thumb, { resizeWidth: 128 });
// full pictures are decoded when needed, and only a few are kept
const cache = new Map();
async function picture(id) {
  if (!cache.has(id)) {
    const loading = ask({ op: 'get', id }).then((r) => bitmap(r.data));
    loading.catch(() => cache.delete(id));
    cache.set(id, loading);
    if (cache.size > KEEP) { const [old, p] = cache.entries().next().value; cache.delete(old); p.then((b) => b !== M.img && b.close(), () => {}); }
  }
  return cache.get(id);
}
const ahead = () => { const n = M.items[(M.i + 1) % M.items.length]; if (n) picture(n.id).catch(() => {}); };
function use(r) {
  Object.assign(M, { items: r.items, i: -1, at: 0, img: null, side: r.side, board: r.board });
  cache.clear(); ahead();
}
const count = () => (M.items.length ? `${M.items.length} memes ready` : 'No memes yet');
// one long job at a time
const guard = (fn) => async (...a) => {
  if (M.busy) return say('Still loading, please wait');
  M.busy = true;
  try { await fn(...a); } catch (e) { say(e.message); }
  M.busy = false;
};
M.load = guard(async () => { use(await ask({ op: 'load' })); say(count()); });
M.fromBoard = guard(async (link) => {
  say('Reading the board…');
  const { found, note } = await ask({ op: 'list', link }), added = [];
  for (let i = 0; i < found.length; i += 8) {
    say(`Downloading ${i} of ${found.length}…`);
    added.push(...(await ask({ op: 'pins', list: found.slice(i, i + 8) })).added);
  }
  if (!added.length) return say('None of the pictures could be downloaded. Your old memes are unchanged.');
  use(await ask({ op: 'commit', added, board: link }));
  const missed = found.length - added.length;
  say([`${added.length} of ${found.length} pictures loaded`, missed ? `${missed} would not download` : '', note].filter(Boolean).join('. '));
});
const shrink = (img, max, type) => {
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL(type, .85);
};
M.add = guard(async (files) => {
  const pictures = [...files].filter((f) => f.type.startsWith('image/')), added = [];
  for (const f of pictures.slice(0, 500)) {
    say(`Adding ${added.length + 1} of ${pictures.length}…`);
    try { const b = await createImageBitmap(f); added.push(...(await ask({ op: 'put', data: shrink(b, 720, 'image/webp'), thumb: shrink(b, 160, 'image/webp') })).added); b.close(); } catch {}
  }
  if (!added.length) return say('No pictures found there');
  use(await ask({ op: 'commit', added, keep: true }));
  const missed = pictures.length - added.length;
  say(count() + (missed ? `. ${missed} could not be read` : ''));
});
M.clear = guard(async () => { use(await ask({ op: 'commit', added: [] })); say(count()); });
M.flip = async () => { M.side = M.side === 'right' ? 'left' : 'right'; say(M.note); try { await ask({ op: 'side', side: M.side }); } catch (e) { say(e.message); } };

let wanted = 0;
M.show = (n) => {
  if (!M.items.length) { say('Add some memes first'); return false; }
  M.i = n ?? (M.i + 1) % M.items.length;
  const ticket = ++wanted;
  picture(M.items[M.i].id).then((img) => { if (ticket === wanted) { M.img = img; M.at = performance.now(); ahead(); } }, (e) => say(e.message));
  return true;
};
M.visible = () => M.at > 0 && performance.now() - M.at < SHOW * 1000;
// f: your face in the outgoing picture. "right" means your right, which is the left of what others receive.
M.draw = (x, W, H, f) => {
  const img = M.img; if (!img?.width || !M.visible()) return;
  const age = (performance.now() - M.at) / 1000, pad = W * .02, mine = M.side === 'right';
  const edge = mine ? f.x - f.w * .3 : f.x + f.w * 1.3, space = (mine ? edge : W - edge) - pad * 2;
  const k = Math.min(clamp(space, W * .24, W * .4) / img.width, clamp(f.h * 2.4, H * .35, H * .62) / img.height);
  const w = img.width * k, h = img.height * k;
  const X = clamp(mine ? edge - pad - w : edge + pad, pad, W - w - pad), Y = clamp(f.y + f.h * .45 - h / 2, pad, H - h - pad);
  const t = Math.min(1, age / .28), pop = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, b = W * .007;
  x.save(); x.globalAlpha = clamp((SHOW - age) / .4, 0, 1);
  x.translate(X + w / 2, Y + h / 2); x.rotate((mine ? -1 : 1) * .045); x.scale(pop, pop);
  x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = W / 50; x.shadowOffsetY = W / 160;
  x.fillStyle = '#fff'; x.fillRect(-w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2);
  x.shadowColor = 'transparent'; x.drawImage(img, -w / 2, -h / 2, w, h); x.restore();
};
window.__poofMemes = M;
})();
