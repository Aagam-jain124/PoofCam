// Frosted-glass control bar. Built with DOM calls only (meeting sites forbid innerHTML).
(() => {
const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.bar,.guide{position:fixed;z-index:2147483647;color:#fff;font:12px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none;
  background:linear-gradient(135deg,rgba(255,255,255,.17),rgba(255,255,255,.05) 45%,rgba(120,100,255,.10)),rgba(16,14,30,.42);
  -webkit-backdrop-filter:blur(22px) saturate(170%);backdrop-filter:blur(22px) saturate(170%);
  border:1px solid rgba(255,255,255,.22);box-shadow:0 18px 50px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.28),inset 0 -1px 0 rgba(255,255,255,.07);text-shadow:0 1px 2px rgba(0,0,0,.45)}
.bar{left:50%;top:10px;transform:translateX(-50%);border-radius:24px;padding:10px;width:min(626px,96vw)}
.head{display:flex;gap:6px;align-items:center;cursor:move}
.title{flex:1;font-weight:600;padding-left:6px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.08);transition:background .15s,transform .15s,box-shadow .15s}
button:hover{background:rgba(255,255,255,.2)}
button:focus-visible{outline:2px solid #9fe8ff;outline-offset:1px}
.tool{width:32px;height:32px;border-radius:11px}
.tool.off{opacity:.45}
.tool.wait{width:auto;padding:0 10px}
.tabs{display:flex;gap:4px;margin:9px 0 8px;padding:3px;border-radius:14px;background:rgba(0,0,0,.2)}
.tabs button{flex:1;padding:6px;border-radius:11px;border-color:transparent;background:none;font-weight:600}
.tabs button.sel{background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}
.grid{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}
.fx{flex-direction:column;gap:4px;height:86px;border-radius:15px;padding:4px 2px;text-align:center}
.fx:hover{transform:translateY(-2px)}
.fx span{font-size:10px;line-height:1.1}
.fx i{display:flex;height:19px;opacity:.85;color:#bfeeff}
.fx.on{background:linear-gradient(150deg,rgba(130,230,255,.55),rgba(170,110,255,.5));border-color:rgba(255,255,255,.65);box-shadow:0 0 18px rgba(140,180,255,.65),inset 0 1px 0 rgba(255,255,255,.5)}
.extras{display:flex;gap:6px;margin-top:8px;align-items:center}
.extras:empty{display:none}
input[type=text]{flex:1;font:inherit;color:#fff;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:7px 10px}
.pill{padding:7px 12px;border-radius:10px}
.teach{padding:4px 9px;border-radius:9px;font-size:11px;margin-left:auto;flex:none}
canvas.mini{width:44px;height:34px;flex:none}
.hidden .extras{display:none}
.timers{display:flex;gap:5px;margin-top:8px}
.timers button{flex:1;font-size:11px}
.timers .on{border-color:rgba(255,255,255,.65);background:rgba(140,180,255,.35)}
.chip i{font-style:normal;color:#ffe08a;font-weight:600}
.layers{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.layers:empty{display:none}
.chip{padding:5px 10px;border-radius:10px;font-size:11px;gap:5px}
.chip b{color:#bfeeff;font-weight:600}
.memes p{margin:8px 0}
.memes .line{display:flex;gap:6px;margin:8px 0;flex-wrap:wrap}
.thumbs{max-height:220px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px;margin:8px 0}
.thumbs canvas{width:100%;border-radius:10px;cursor:pointer;border:1px solid rgba(255,255,255,.3)}
.memes small{opacity:.75}
.panel label{display:grid;grid-template-columns:150px 1fr;gap:10px;align-items:center;margin:8px 0}
.panel input[type=range]{width:100%;accent-color:#8fb8ff}
.wizard{padding:12px;border-radius:14px;background:rgba(255,255,255,.09);margin:10px 0}
.wizard p{margin:0 0 10px;font-size:13px}
.wizard div{display:flex;gap:8px;align-items:center}
.hidden .layers{display:none}
.hidden .timers{display:none}
.hud{display:none;align-items:center;gap:10px;margin-top:8px;padding:6px 12px;border-radius:13px;background:rgba(0,0,0,.24)}
.hud.show{display:flex}
.track{flex:1;height:6px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden}
.fill{height:100%;width:0;background:linear-gradient(90deg,#7ee8ff,#b58cff)}
.guide{display:none;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:24px;padding:14px;width:min(640px,94vw);max-height:84vh;overflow:auto}
.guide.show{display:block}
.guide h2{font-size:14px;margin:0 0 10px;display:flex;justify-content:space-between;align-items:center}
.list{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:6px}
.row{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.09)}
.row .g{width:58px;display:flex;justify-content:center}
.row b{display:block}
.row small{opacity:.75;font-size:11px}
.hidden .tabs,.hidden .grid,.hidden .hud,.hidden .extra{display:none}
.bar.hidden{width:auto}
@media(max-width:620px){.grid{grid-template-columns:repeat(4,1fr)}.bar{max-height:80vh;overflow:auto}}
`;
let host;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
function mount() {
  if (!document.body) return addEventListener('DOMContentLoaded', mount, { once: true });
  if (host?.isConnected) return;
  const P = window.Poofcam, S = P.state, I = window.__poofIcons, G = window.__poofGestures.LIST;
  const gestureOf = Object.fromEntries(G.map(([g, fx, how]) => [fx, { g, how }])), byId = Object.fromEntries(P.EFFECTS.map((e) => [e.id, e]));
  host = el('div'); const root = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet];
  const bar = el('div', 'bar'), head = el('div', 'head'), title = el('div', 'title'), tabs = el('div', 'tabs'), grid = el('div', 'grid'), guide = el('div', 'guide');
  const tool = (name, tip, fn, cls = 'tool extra') => { const b = el('button', cls); b.title = tip; b.setAttribute('aria-label', tip); b.append(I.icon(name, 18)); b.onclick = () => fn(b); head.append(b); return b; };
  head.append(title);
  tool('hand', 'Gestures on / off', (b) => { S.gestures = !S.gestures; S.hud = null; b.classList.toggle('off', !S.gestures); });
  tool('room', 'Scan room: step out of view and the empty room is saved after 5 seconds', (b) => {
    let n = 5; b.classList.add('wait'); b.onclick = null;
    const id = setInterval(() => { if (n) b.textContent = `Step out… ${n--}`; else { P.captureRoom(); clearInterval(id); b.textContent = 'Room saved'; } }, 1000);
  });
  tool('camera', 'Save a snapshot', () => P.output()?.toBlob((blob) => { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'poofcam.png'; a.click(); }));
  tool('guide', 'All gestures', () => { memes.classList.remove('show'); guide.classList.toggle('show'); });
  tool('tune', 'Calibrate effects and gestures', () => { guide.classList.remove('show'); memes.classList.remove('show'); panel.classList.toggle('show'); });
  tool('meme', 'Meme pop-up: add your pictures', () => { guide.classList.remove('show'); panel.classList.remove('show'); memes.classList.toggle('show'); });
  tool('eye', 'Hide / show the bar (Alt+H)', () => bar.classList.toggle('hidden'), 'tool');

  const buttons = P.EFFECTS.map((fx) => {
    const b = el('button', 'fx'), badge = el('i'); b.dataset.id = fx.id; const g = gestureOf[fx.id]; b.title = g ? `${fx.name}. Gesture: ${g.how}` : fx.name;
    if (g) badge.append(I.gesture(g.g, 19)); b.append(I.icon(fx.id, 26), el('span', '', fx.name), badge);
    b.onclick = () => { if (fx.id === 'meme' && !window.__poofMemes.items.length) memes.classList.add('show'); else P.toggle(fx.id); }; return b;
  });
  let tab = 'vanish';
  const tabButtons = [['vanish', 'Vanish'], ['powers', 'Powers'], ['worlds', 'Worlds'], ['comedy', 'Comedy'], ['tools', 'Tools']].map(([id, label]) => {
    const b = el('button', '', label); b.onclick = () => show(id); b.dataset.tab = id; tabs.append(b); return b;
  });
  const show = (id) => {
    tab = id; tabButtons.forEach((b) => b.classList.toggle('sel', b.dataset.tab === id));
    grid.replaceChildren(...(id === 'tools' ? tools : buttons.filter((b) => byId[b.dataset.id].tab === id)));
    options();
  };

  // everyday tools (no gestures, so they never switch by accident)
  const extras = el('div', 'extras'), save = (k, v) => { try { localStorage.setItem('poofcam.' + k, JSON.stringify(v)); } catch {} };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('poofcam.' + k)) ?? d; } catch { return d; } };
  S.tag = load('tag', ''); window.__poofGestures.teach(load('taught', {}));
  const tools = P.TOOLS.map(([id, name]) => {
    const b = el('button', 'fx'); b.dataset.id = id; b.title = name; b.append(I.icon(id, 26), el('span', '', name));
    b.onclick = () => { S.tools[id] = !S.tools[id]; b.classList.toggle('on', S.tools[id]); options(); };
    return b;
  });
  const options = () => {
    extras.replaceChildren();
    if (tab !== 'tools') return;
    if (S.tools.tag) {
      const input = el('input'); input.type = 'text'; input.placeholder = 'Your name'; input.maxLength = 40; input.value = S.tag;
      input.oninput = () => { S.tag = input.value; save('tag', S.tag); };
      input.onkeydown = (e) => e.stopPropagation();  // keep meeting shortcuts from firing while typing
      extras.append(input);
    }
    if (S.tools.backdrop) {
      const pick = el('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.style.display = 'none';
      pick.onchange = async () => { if (pick.files[0]) S.backdrop = await createImageBitmap(pick.files[0]); };
      const b = el('button', 'pill', 'Choose your own picture'); b.onclick = () => pick.click(); extras.append(b, pick);
    }
  };
  const hud = el('div', 'hud'), mini = el('canvas', 'mini'), hudIcon = el('span'), hudName = el('b'), meter = el('div', 'track'), fill = el('div', 'fill');
  mini.width = 88; mini.height = 68;
  // a private preview of what the tracker sees
  const skeleton = (h) => {
    const c = mini.getContext('2d'); c.clearRect(0, 0, 88, 68); if (!h) return;
    const xs = h.p.map((q) => q.x), ys = h.p.map((q) => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys), k = Math.min(76 / (Math.max(...xs) - x0 || 1), 58 / (Math.max(...ys) - y0 || 1));
    const at = (i) => [6 + (Math.max(...xs) - h.p[i].x) * k, 5 + (h.p[i].y - y0) * k];  // mirrored, like your self view
    c.strokeStyle = '#8fe3ff'; c.lineWidth = 3; c.lineCap = 'round';
    for (const chain of [[0,1,2,3,4], [0,5,6,7,8], [9,10,11,12], [13,14,15,16], [0,17,18,19,20], [5,9,13,17]]) { c.beginPath(); chain.forEach((i, n) => c[n ? 'lineTo' : 'moveTo'](...at(i))); c.stroke(); }
  };
  meter.append(fill); hud.append(mini, hudIcon, hudName, meter);
  let shownGesture = null;
  setInterval(() => {
    const h = S.hud && performance.now() - S.hud.at < 700 ? S.hud : null, seen = S.gestures && S.seen;
    hud.classList.toggle('show', !!(h || seen)); skeleton(seen);
    if (!h) { shownGesture = null; hudIcon.replaceChildren(); hudName.textContent = 'Hand seen'; fill.style.width = '0'; return; }
    if (h.gesture !== shownGesture) { shownGesture = h.gesture; hudIcon.replaceChildren(I.gesture(h.gesture, 22)); hudName.textContent = byId[h.effect].name; }
    fill.style.width = `${Math.round(h.progress * 100)}%`;
  }, 80);

  const gh = el('h2', '', 'Gestures · hold for a second, repeat to turn off'), close = el('button', 'tool', '✕'); close.onclick = () => guide.classList.remove('show'); gh.append(close);
  const list = el('div', 'list');
  let busy = false;
  const oneHanded = ['crossed','v','up','ok','fist','like','palm','right','pinky','rock','down','dislike','left','shaka','vulcan','ily','gun','three','pair'];
  // comedy effects have no built-in pose: you can record one
  const rows = [...G, ...P.EFFECTS.filter((e) => !gestureOf[e.id]).map((e) => [null, e.id, 'Record your own pose'])];
  for (const [g, fx, how] of rows) {
    const row = el('div', 'row'), art = el('div', 'g'), text = el('div');
    art.append(g ? I.gesture(g, 30) : I.icon(fx, 26)); text.append(el('b', '', byId[fx].name), el('small', '', how)); row.append(art, text); list.append(row);
    const key = g || fx;
    if (g && !oneHanded.includes(g)) continue;
    const t = el('button', 'teach'), label = () => { t.textContent = load('taught', {})[key] ? 'Forget mine' : 'Teach mine'; };
    t.title = 'Record your own hand pose for this effect';
    t.onclick = () => {
      const all = load('taught', {});
      if (all[key]) { delete all[key]; save('taught', all); window.__poofGestures.teach(all); return label(); }
      if (S.teaching || busy) return;
      busy = true; let n = 3;
      const id = setInterval(() => {
        if (n) { t.textContent = `Get ready ${n--}`; return; }
        clearInterval(id); const samples = []; t.textContent = 'Hold it…';
        const done = (ok) => {
          clearTimeout(stop); S.teaching = null; busy = false;
          if (!ok) { t.textContent = 'No hand seen'; return setTimeout(label, 1600); }
          const now = load('taught', {}); now[key] = samples; save('taught', now); window.__poofGestures.teach(now); label();
        };
        const stop = setTimeout(() => done(samples.length >= 6), 6000);
        S.teaching = (hands) => { if (hands[0]) samples.push(window.__poofGestures.features(hands[0]).map((v) => +v.toFixed(3))); if (samples.length >= 20) done(true); };
      }, 800);
    };
    label(); row.append(t);
  }
  guide.append(gh, list);

  const layers = el('div', 'layers');
  S.variant = load('variant', {}); Object.assign(S.cal, load('cal', {}));
  const chips = () => {
    layers.replaceChildren();
    for (const id of [...S.combo, ...(S.active ? [S.active] : [])]) {
      const names = P.variants[id], chip = el('button', 'chip', byId[id].name), end = S.ends.get(id);
      if (end) chip.append(el('i', '', `${Math.max(0, Math.ceil((end - performance.now()) / 1000))}s`));
      if (names) { chip.append(el('b', '', names[S.variant[id] || 0] + ' ›')); chip.title = 'Next style'; chip.onclick = () => { S.variant[id] = ((S.variant[id] || 0) + 1) % names.length; save('variant', S.variant); chips(); }; }
      layers.append(chip);
    }
    for (const [id, at] of S.pending) {
      const chip = el('button', 'chip', `${byId[id].name} in ${Math.max(1, Math.ceil((at - performance.now()) / 1000))}s`);
      chip.title = 'Cancel'; chip.onclick = () => P.toggle(id); layers.append(chip);
    }
    if (S.combo.length > 1) { const c = el('button', 'chip', 'Clear all'); c.onclick = P.clearAll; layers.append(c); }
  };
  let last = null;
  const paint = () => {
    const cur = byId[S.active];
    const names = [...S.combo.map((i) => byId[i].name), ...(cur ? [cur.name] : [])];
    title.textContent = S.error ? 'Poofcam: effects failed to load' : !S.ready ? 'Poofcam · loading…' : names.length ? names.join(' + ') : 'Poofcam · pick up to 4 and combine';
    chips();
    title.title = S.error || '';
    buttons.forEach((b) => b.classList.toggle('on', b.dataset.id === S.active || S.combo.includes(b.dataset.id) || S.pending.has(b.dataset.id)));
    const newest = cur ? S.active : S.combo.at(-1);
    if (newest && newest !== last && byId[newest].tab !== tab) show(byId[newest].tab);
    last = newest;
  };
  S.listeners.add(paint); show(tab); paint();
  // keep the countdowns on the chips moving
  let counted = '';
  setInterval(() => {
    const t = [...S.ends, ...S.pending].map(([id, at]) => id + Math.ceil((at - performance.now()) / 1000)).join();
    if (t !== counted) { counted = t; chips(); }
  }, 200);
  head.onpointerdown = (e) => {
    if (e.composedPath().some((n) => n.tagName === 'BUTTON')) return;
    const r = bar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (m) => Object.assign(bar.style, { left: `${m.clientX - dx}px`, top: `${m.clientY - dy}px`, transform: 'none' });
    addEventListener('pointermove', move); addEventListener('pointerup', () => removeEventListener('pointermove', move), { once: true });
  };
  addEventListener('keydown', (e) => { if (e.altKey && e.code === 'KeyH') bar.classList.toggle('hidden'); if (e.key === 'Escape') { guide.classList.remove('show'); panel.classList.remove('show'); memes.classList.remove('show'); } });
  const panel = el('div', 'guide panel'), ph = el('h2', '', 'Calibrate'), px = el('button', 'tool', '✕'); px.onclick = () => panel.classList.remove('show'); ph.append(px);
  const wizard = el('div', 'wizard'), words = el('p'), acts = el('div'); wizard.append(words, acts);
  const button = (label, fn) => { const b = el('button', 'pill', label); b.onclick = fn; return b; };
  const say = (text, ...b) => { words.textContent = text; acts.replaceChildren(...b); };
  let timer = null;
  const countdown = (n, text, then) => { clearInterval(timer); say(`${text} ${n}`); timer = setInterval(() => { if (--n) say(`${text} ${n}`); else { clearInterval(timer); then(); } }, 1000); };
  const start = () => say('Three quick steps: your room, your face, your hands. Use your usual seat and lighting.', button('Start', room));
  const room = () => say('Step 1 of 3. You will leave the picture so the empty room can be saved.', button('Ready, I will step out', () => countdown(6, 'Move out of the picture…', () => { P.captureRoom(); face(); })), button('Skip', face));
  const face = () => say('Step 2 of 3. Sit how you normally sit and look at the camera.', button('I am seated', () => { S.calibrating = true; countdown(4, 'Hold still…', () => { const ok = P.captureFace(); S.calibrating = false; if (ok) hands(); else say('No face found. Add some light and face the camera.', button('Try again', face), button('Skip', hands)); }); }), button('Skip', hands));
  const hands = () => say('Step 3 of 3. Open the gesture list and press "Teach mine" for each pose you want. Your own version is then recognised first.', button('Open gesture list', () => { panel.classList.remove('show'); guide.classList.add('show'); start(); }), button('Done', () => { panel.classList.remove('show'); start(); }));
  start();
  const slider = (label, key, min, max, step) => {
    const row = el('label'), input = el('input'); input.type = 'range'; Object.assign(input, { min, max, step }); input.value = S.cal[key];
    input.oninput = () => { S.cal[key] = +input.value; save('cal', S.cal); };
    row.append(el('span', '', label), input); return row;
  };
  const reset = button('Reset everything', () => { Object.assign(S.cal, { hold: 850, size: 1, lift: 0, edge: 0 }); S.home = null; ['cal', 'taught', 'variant'].forEach((k) => save(k, {})); window.__poofGestures.teach({}); panel.querySelectorAll('input').forEach((i, n) => { i.value = S.cal[['size', 'lift', 'edge', 'hold'][n]]; }); });
  const lock = button('', () => P.lockCamera(!S.locked).catch(() => { lock.textContent = 'This camera refused the lock'; }));
  const lockState = () => { lock.style.display = P.canLock() ? '' : 'none'; lock.textContent = S.locked ? 'Camera exposure locked. Tap to unlock' : 'Lock camera exposure'; };
  S.listeners.add(lockState); lockState();
  panel.append(ph, wizard, lock, slider('Effect size', 'size', .6, 1.6, .05), slider('Effect height', 'lift', -.5, .5, .02), slider('Outline: looser ↔ tighter', 'edge', -.2, .25, .01), slider('Gesture hold time', 'hold', 400, 1500, 50), reset);
  // ---------- meme pop-up ----------
  const M = window.__poofMemes, memes = el('div', 'guide memes'), mh = el('h2', '', 'Meme pop-up'), mx = el('button', 'tool', '✕'); mx.onclick = () => memes.classList.remove('show'); mh.append(mx);
  const line = (...kids) => { const d = el('div', 'line'); d.append(...kids); return d; };
  const link = el('input'); link.type = 'text'; link.placeholder = 'Public Pinterest board or profile link';
  link.onkeydown = link.onkeyup = link.onkeypress = (e) => { e.stopPropagation(); if (e.type === 'keydown' && e.key === 'Enter') M.fromBoard(link.value.trim()); };
  const chooser = (folder) => { const i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.webkitdirectory = folder; i.style.display = 'none'; i.onchange = async () => { await M.add(i.files); i.value = ''; }; return i; };
  const folder = chooser(true), files = chooser(false), side = button('', () => M.flip()), status = el('p'), thumbs = el('div', 'thumbs');
  let drawn = null;
  const memeState = () => {
    status.textContent = M.note; side.textContent = `Shows on my ${M.side}`;
    if (M.board && !link.value) link.value = M.board;
    if (drawn === M.items) return;
    drawn = M.items;
    const list = M.items.map((item, n) => { const c = el('canvas'); c.width = c.height = 128; c.title = 'Show this one'; c.onclick = () => M.show(n); return c; });
    thumbs.replaceChildren(...list);
    // previews are drawn a few at a time so a large board does not stall the call
    const draw = async (n) => {
      try { const img = await M.thumb(n), k = Math.max(128 / img.width, 128 / img.height); list[n].getContext('2d').drawImage(img, 64 - img.width * k / 2, 64 - img.height * k / 2, img.width * k, img.height * k); img.close(); } catch {}
    };
    (async () => { for (let n = 0; n < list.length && drawn === M.items; n += 8) await Promise.all(list.slice(n, n + 8).map((_, i) => draw(n + i))); })();
  };
  memes.append(mh, el('p', '', 'Call someone over with your hand (curl your fingers in twice) and the next meme pops up beside your head. Click a picture to show that one now.'),
    line(link, button('Load board', () => M.fromBoard(link.value.trim()))),
    line(button('Choose a folder', () => folder.click()), button('Add pictures', () => files.click()), side, button('Remove all', () => M.clear()), folder, files),
    status, thumbs, el('small', '', 'Writing on a meme looks mirrored in your own preview. Other people see it the right way round.'));
  M.listeners.add(memeState); memeState(); M.load();
  // ---------- timers ----------
  const timers = el('div', 'timers');
  Object.assign(S.timer, load('timer', {}));
  const cycle = (key, steps, label, tip) => {
    const b = el('button', 'pill', label(S.timer[key])); b.title = tip;
    b.onclick = () => { S.timer[key] = steps[(steps.indexOf(S.timer[key]) + 1) % steps.length]; b.textContent = label(S.timer[key]); b.classList.toggle('on', !!S.timer[key]); save('timer', S.timer); };
    b.classList.toggle('on', !!S.timer[key]); return b;
  };
  timers.append(cycle('delay', [0, 3, 5, 10], (v) => (v ? `Start in ${v}s` : 'Start now'), 'Wait before an effect starts'),
    cycle('off', [0, 5, 10, 30, 60], (v) => (v ? `Stop after ${v}s` : 'Stay on'), 'Turn each effect off by itself'));
  bar.append(head, tabs, grid, extras, timers, layers, hud); root.append(bar, guide, panel, memes); document.body.append(host);
}
window.PoofcamUI = { mount };
})();
