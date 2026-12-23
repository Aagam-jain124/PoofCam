// Floating control bar. Built with DOM calls only (meeting sites forbid innerHTML).
(() => {
const CSS = `
:host{all:initial}
.bar{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147483647;background:rgba(10,10,12,.93);color:#fff;border-radius:20px;padding:10px 12px;font:12px system-ui,sans-serif;box-shadow:0 10px 40px #0008;width:max-content;max-width:94vw;user-select:none}
.head{display:flex;gap:8px;align-items:center;cursor:move}
.title{flex:1;font-weight:600;min-width:180px}
.grid{display:grid;grid-template-columns:repeat(11,minmax(0,64px));gap:4px;margin-top:8px}
button{all:unset;cursor:pointer;text-align:center;border-radius:12px;padding:6px 8px;background:#ffffff12;box-sizing:border-box}
button:hover,button:focus-visible{background:#ffffff30}
button.on{background:#fff;color:#000}
.grid b{display:block;font-size:18px;font-weight:400}
.grid span{display:block;font-size:9.5px;line-height:1.15;margin-top:2px;overflow-wrap:anywhere}
.hidden .grid,.hidden .extra{display:none}
.hidden .title{min-width:0}
@media(max-width:760px){.grid{grid-template-columns:repeat(5,minmax(0,64px))}.bar{max-height:80vh;overflow:auto}}
`;
let host;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
function mount() {
  if (!document.body) return addEventListener('DOMContentLoaded', mount, { once: true });
  if (host?.isConnected) return;
  const P = window.Poofcam, S = P.state;
  host = el('div'); const root = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet];
  const bar = el('div', 'bar'), head = el('div', 'head'), title = el('div', 'title'), grid = el('div', 'grid');
  const tool = (label, tip, fn, cls = 'extra') => { const b = el('button', cls, label); b.title = tip; b.onclick = () => fn(b); head.append(b); return b; };
  head.append(title);
  tool('✋ Gestures on', 'Finger snap: vanish · Fist: orb · Open palm: shields · V: clones · Crossed fingers: black hole', (b) => { S.gestures = !S.gestures; b.textContent = S.gestures ? '✋ Gestures on' : '✋ Gestures off'; });
  tool('🖼 Scan room', 'Step out of view; the empty room is captured after 5 seconds', (b) => {
    let n = 5; const id = setInterval(() => { b.textContent = n ? `Step out… ${n--}` : (P.captureRoom(), clearInterval(id), '✅ Room saved'); }, 1000);
  });
  tool('📷', 'Save a snapshot', () => P.output()?.toBlob((blob) => { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'poofcam.png'; a.click(); }));
  tool('👁', 'Hide / show the bar (Alt+H)', () => bar.classList.toggle('hidden'), '');
  const buttons = P.EFFECTS.map((fx) => {
    const b = el('button'); b.dataset.id = fx.id; b.title = fx.name; b.append(el('b', '', fx.icon), el('span', '', fx.name));
    b.onclick = () => P.toggle(fx.id); grid.append(b); return b;
  });
  const paint = () => {
    const cur = P.EFFECTS.find((e) => e.id === S.active);
    title.textContent = S.error ? 'Poofcam: effects failed to load' : !S.ready ? 'Poofcam: loading…' : cur ? `${cur.name} · press again to turn off` : 'Poofcam · ready';
    title.title = S.error || '';
    buttons.forEach((b) => b.classList.toggle('on', b.dataset.id === S.active));
  };
  S.listeners.add(paint); paint();
  head.onpointerdown = (e) => {
    if (e.target.tagName === 'BUTTON') return;
    const r = bar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (m) => Object.assign(bar.style, { left: `${m.clientX - dx}px`, top: `${m.clientY - dy}px`, transform: 'none' });
    addEventListener('pointermove', move); addEventListener('pointerup', () => removeEventListener('pointermove', move), { once: true });
  };
  addEventListener('keydown', (e) => { if (e.altKey && e.code === 'KeyH') bar.classList.toggle('hidden'); });
  bar.append(head, grid); root.append(bar); document.body.append(host);
}
window.PoofcamUI = { mount };
})();
